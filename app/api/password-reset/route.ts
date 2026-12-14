import { after, NextResponse } from "next/server";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";

const email = z.string().trim().toLowerCase().email().max(254);
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), email }),
  z.object({ action: z.literal("reset"), email, code: z.string().regex(/^\d{6}$/), password: z.string().min(8).max(72).refine(v => Buffer.byteLength(v, "utf8") <= 72) }),
]);
const headers = { "Cache-Control": "private, no-store" };
function reply(message: string, status = 200) {
  return NextResponse.json({ message }, { status, headers });
}
function digest(secret: string, userId: string, address: string, requestId: string, passwordHash: string, code: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["password-reset-v1", userId, address, requestId, passwordHash, code])).digest("hex");
}
function conflict(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error.code === "P2034" || error.code === "P2002");
}
async function sendReset(address: string, secret: string, apiKey: string, from: string) {
  const code = randomInt(0, 1000000).toString().padStart(6, "0");
  const requestId = randomUUID();
  const reserved = await prisma.$transaction(async tx => {
    const user = await tx.user.findUnique({ where: { email: address }, select: { id: true, email: true, emailVerified: true, isActive: true, passwordHash: true } });
    if (!user?.isActive || !user.emailVerified || user.email !== address) return false;
    const now = new Date();
    const old = await tx.passwordReset.findUnique({ where: { userId: user.id } });
    if (old && now.getTime() - old.lastSentAt.getTime() < 60000) return false;
    const sameWindow = !!old && now.getTime() - old.windowStartedAt.getTime() < 86400000;
    if (sameWindow && old && old.sendCount >= 5) return false;
    const values = { email: address, requestId, codeHash: digest(secret, user.id, address, requestId, user.passwordHash, code), expiresAt: new Date(now.getTime() + 300000), attempts: 0, lastSentAt: now, windowStartedAt: sameWindow && old ? old.windowStartedAt : now, sendCount: sameWindow && old ? old.sendCount + 1 : 1 };
    await tx.passwordReset.upsert({ where: { userId: user.id }, create: { userId: user.id, ...values }, update: values });
    return true;
  }, { isolationLevel: "Serializable" });
  if (!reserved) return;
  const sent = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": `password-reset/${requestId}` },
    body: JSON.stringify({ from, to: [address], subject: "Hire Vexa - استعادة كلمة المرور", text: `رمز استعادة كلمة المرور: ${code}\nصالح لمدة 5 دقائق. لا تشاركه مع أي شخص. إذا لم تطلبه، تجاهل الرسالة.` }),
    signal: AbortSignal.timeout(10000), redirect: "error", cache: "no-store",
  });
  if (!sent.ok) console.error("PASSWORD_RESET_DELIVERY_FAILED", sent.status);
}

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN", 403);
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== request.headers.get("host")) return reply("FORBIDDEN", 403); }
    catch { return reply("FORBIDDEN", 403); }
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply("INVALID_INPUT", 400);
  const action = parsed.data;
  const secret = process.env.VEXA_EMAIL_OTP_SECRET;
  if (!secret || secret.length < 32) return reply("NOT_CONFIGURED", 503);
  if (action.action === "send") {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.VEXA_EMAIL_FROM;
    if (!apiKey || !from) return reply("NOT_CONFIGURED", 503);
    // Respond identically before account lookup and delivery. The code is never returned to the client.
    after(async () => {
      try { await sendReset(action.email, secret, apiKey, from); }
      catch (error) { if (!conflict(error)) console.error("PASSWORD_RESET_SEND_ERROR", error instanceof Error ? error.name : "Unknown"); }
    });
    return reply("REQUESTED");
  }
  try {
    const success = await prisma.$transaction(async tx => {
      const user = await tx.user.findUnique({ where: { email: action.email }, select: { id: true, email: true, emailVerified: true, isActive: true, passwordHash: true } });
      if (!user?.isActive || !user.emailVerified || user.email !== action.email) return false;
      const row = await tx.passwordReset.findUnique({ where: { userId: user.id } });
      if (!row || row.email !== action.email || row.expiresAt <= new Date() || row.attempts >= 5) return false;
      const actual = Buffer.from(row.codeHash, "hex");
      const expected = Buffer.from(digest(secret, user.id, action.email, row.requestId, user.passwordHash, action.code), "hex");
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        await tx.passwordReset.update({ where: { userId: user.id }, data: { attempts: { increment: 1 } } });
        return false;
      }
      const passwordHash = await bcrypt.hash(action.password, 12);
      if (row.expiresAt <= new Date()) return false;
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.passwordReset.update({ where: { userId: user.id }, data: { codeHash: "", expiresAt: new Date(), attempts: 5 } });
      return true;
    }, { isolationLevel: "Serializable", timeout: 10000 });
    return reply(success ? "RESET" : "INVALID_CODE", success ? 200 : 400);
  } catch (error) {
    if (conflict(error)) return reply("RETRY", 409);
    console.error("PASSWORD_RESET_ERROR", error instanceof Error ? error.name : "Unknown");
    return reply("SERVER_ERROR", 500);
  }
}