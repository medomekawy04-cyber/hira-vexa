import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";

const password = z.string().min(8).max(72).refine(v => Buffer.byteLength(v, "utf8") <= 72);
const schema = z.object({ userId: z.string().uuid(), currentPassword: password, newPassword: password });
const headers = { "Cache-Control": "private, no-store" };
function reply(message: string, status = 200) { return NextResponse.json({ message }, { status, headers }); }
// Development/single-process guard; replace with shared rate limiting before deployment.
const globalRate = globalThis as typeof globalThis & { vexaPasswordChanges?: Map<string, { until: number; count: number }> };
const attempts = globalRate.vexaPasswordChanges ??= new Map();
function allow(id: string) {
  const now = Date.now();
  const old = attempts.get(id);
  if (old && old.until > now) {
    if (old.count >= 5) return false;
    old.count++;
    return true;
  }
  if (attempts.size >= 10000) {
    for (const [key, value] of attempts) if (value.until <= now) attempts.delete(key);
    if (attempts.size >= 10000) return false;
  }
  attempts.set(id, { until: now + 15 * 60 * 1000, count: 1 });
  return true;
}
export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN", 403);
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== request.headers.get("host")) return reply("FORBIDDEN", 403); }
    catch { return reply("FORBIDDEN", 403); }
  }
  const token = request.cookies.get("vexa_session")?.value;
  if (!token) return reply("UNAUTHORIZED", 401);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply("INVALID_INPUT", 400);
  const data = parsed.data;
  if (data.currentPassword === data.newPassword) return reply("SAME_PASSWORD", 400);
  const tokenHash = createHash("sha256").update(token).digest("hex");
  try {
    const session = await prisma.session.findUnique({ where: { tokenHash }, select: { expiresAt: true, user: { select: { id: true, isActive: true, passwordHash: true } } } });
    if (!session || session.expiresAt <= new Date() || !session.user.isActive || session.user.id !== data.userId) return reply("UNAUTHORIZED", 401);
    if (!allow(session.user.id)) return reply("RATE_LIMIT", 429);
    if (!(await bcrypt.compare(data.currentPassword, session.user.passwordHash))) return reply("WRONG_PASSWORD", 400);
    const newHash = await bcrypt.hash(data.newPassword, 12);
    const changed = await prisma.$transaction(async tx => {
      const freshSession = await tx.session.findUnique({ where: { tokenHash }, select: { userId: true, expiresAt: true } });
      if (!freshSession || freshSession.userId !== data.userId || freshSession.expiresAt <= new Date()) return false;
      const updated = await tx.user.updateMany({ where: { id: data.userId, isActive: true, passwordHash: session.user.passwordHash }, data: { passwordHash: newHash } });
      if (updated.count !== 1) return false;
      await tx.session.deleteMany({ where: { userId: data.userId } });
      return true;
    }, { isolationLevel: "Serializable" });
    if (!changed) return reply("UNAUTHORIZED", 401);
    attempts.delete(data.userId);
    const response = reply("CHANGED");
    response.cookies.set("vexa_session", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") return reply("RETRY", 409);
    return reply("SERVER_ERROR", 500);
  }
}