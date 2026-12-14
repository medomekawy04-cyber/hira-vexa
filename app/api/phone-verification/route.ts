import { NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { prisma } from "../../../lib/prisma";
import { z } from "zod";

const headers = { "Cache-Control": "private, no-store" };
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), userId: z.string().uuid() }),
  z.object({ action: z.literal("verify"), userId: z.string().uuid(), code: z.string().regex(/^\d{6}$/) }),
]);
const phonePattern = /^01[0125][0-9]{8}$/;
function reply(message: string, status = 200) {
  return NextResponse.json({ message }, { status, headers });
}
function tokenHash(request: NextRequest) {
  const token = request.cookies.get("vexa_session")?.value;
  return token ? createHash("sha256").update(token).digest("hex") : null;
}
async function currentUser(request: NextRequest) {
  const hash = tokenHash(request);
  if (!hash) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hash },
    select: { expiresAt: true, user: { select: { id: true, phone: true, phoneVerified: true, emailVerified: true, isActive: true } } },
  });
  return session && session.expiresAt > new Date() && session.user.isActive ? session.user : null;
}
function config() {
  const clientId = process.env.SMSMISR_CLIENT_ID?.trim();
  const apiKey = process.env.SMSMISR_API_KEY?.trim();
  const sender = process.env.SMSMISR_SENDER?.trim();
  const templateCode = process.env.SMSMISR_TEMPLATE_CODE?.trim() || "sys-ar";
  const secret = process.env.VEXA_PHONE_OTP_SECRET;
  if (process.env.VEXA_SMS_ENABLED !== "true" || !clientId || clientId.toLowerCase() === "sandbox" || !apiKey || /^sbx_/i.test(apiKey) || !sender || sender.length > 11 || !secret || secret.length < 32) return null;
  return { clientId, apiKey, sender, templateCode, secret };
}
function digest(secret: string, userId: string, phone: string, requestId: string, code: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["phone-otp-v1", userId, phone, requestId, code])).digest("hex");
}
async function sendOtp(c: NonNullable<ReturnType<typeof config>>, to: string, code: string, requestId: string) {
  const response = await fetch("https://api.smsmisr.com/api/v2/otp", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-Client-Id": c.clientId, Authorization: `Bearer ${c.apiKey}`, "Idempotency-Key": requestId },
    body: JSON.stringify({ sender: c.sender, to, templateCode: c.templateCode, code }),
    signal: AbortSignal.timeout(20000), cache: "no-store", redirect: "error",
  });
  const data = await response.json().catch(() => null) as { ok?: boolean; data?: { id?: string }; error?: unknown } | null;
  const id = data?.data?.id;
  if (response.headers.has("X-Sandbox") || response.status !== 202 || data?.ok !== true || typeof id !== "string" || !id || id.length > 128) return null;
  return id;
}
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser(request);
    if (!user) return reply("UNAUTHORIZED", 401);
    return NextResponse.json({ userId: user.id, phoneVerified: user.phoneVerified, hasPhone: phonePattern.test(user.phone) }, { headers });
  } catch { return reply("SERVER_ERROR", 500); }
}
export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN", 403);
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== request.headers.get("host")) return reply("FORBIDDEN", 403); }
    catch { return reply("FORBIDDEN", 403); }
  }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply("INVALID_INPUT", 400);
  const action = parsed.data;
  try {
    const user = await currentUser(request);
    if (!user || user.id !== action.userId) return reply("UNAUTHORIZED", 401);
    if (user.phoneVerified) return reply("VERIFIED");
    if (!user.emailVerified) return reply("VERIFY_EMAIL_FIRST", 403);
    if (!phonePattern.test(user.phone)) return reply("NO_PHONE", 400);
    const c = config();
    if (!c) return reply("NOT_CONFIGURED", 503);
    const phone = user.phone;
    const to = `+20${phone.slice(1)}`;
    if (action.action === "send") {
      const now = new Date();
      const requestId = randomUUID();
      const code = randomInt(0, 1000000).toString().padStart(6, "0");
      const codeHash = digest(c.secret, user.id, phone, requestId, code);
      const reserved = await prisma.$transaction(async (tx) => {
        const fresh = await tx.user.findUnique({ where: { id: user.id }, select: { phone: true, phoneVerified: true, emailVerified: true, isActive: true } });
        if (!fresh?.isActive || !fresh.emailVerified || fresh.phone !== phone || fresh.phoneVerified) return false;
        const old = await tx.phoneVerification.findUnique({ where: { userId: user.id } });
        if (old && now.getTime() - old.lastSentAt.getTime() < 60000) return false;
        const sameWindow = !!old && now.getTime() - old.windowStartedAt.getTime() < 86400000;
        if (sameWindow && old && old.sendCount >= 5) return false;
        const values = { phone, requestId, verificationSid: null, codeHash: null, expiresAt: new Date(now.getTime() + 300000), attempts: 0, lastSentAt: now, windowStartedAt: sameWindow && old ? old.windowStartedAt : now, sendCount: sameWindow && old ? old.sendCount + 1 : 1 };
        await tx.phoneVerification.upsert({ where: { userId: user.id }, create: { userId: user.id, ...values }, update: values });
        return true;
      }, { isolationLevel: "Serializable" });
      if (!reserved) return reply("WAIT_OR_LIMIT", 429);
      // Do not log the OTP, credentials, phone or provider response.
      const id = await sendOtp(c, to, code, requestId).catch(() => null);
      if (!id) return reply("DELIVERY_FAILED", 502);
      // A 202 is acceptance, not proof of delivery or phone ownership.
      const saved = await prisma.phoneVerification.updateMany({ where: { userId: user.id, requestId, expiresAt: { gt: new Date() } }, data: { verificationSid: id, codeHash } });
      return saved.count === 1 ? reply("SENT") : reply("RETRY", 409);
    }
    const result = await prisma.$transaction(async (tx) => {
      const hash = tokenHash(request);
      if (!hash) return "UNAUTHORIZED";
      const session = await tx.session.findUnique({ where: { tokenHash: hash }, select: { userId: true, expiresAt: true } });
      if (!session || session.userId !== user.id || session.expiresAt <= new Date()) return "UNAUTHORIZED";
      const fresh = await tx.user.findUnique({ where: { id: user.id }, select: { phone: true, phoneVerified: true, emailVerified: true, isActive: true } });
      if (!fresh?.isActive || !fresh.emailVerified || fresh.phone !== phone) return "INVALID_CODE";
      if (fresh.phoneVerified) return "VERIFIED";
      const pending = await tx.phoneVerification.findUnique({ where: { userId: user.id } });
      if (!pending || pending.phone !== phone || !pending.verificationSid || !pending.codeHash || !/^[a-f0-9]{64}$/.test(pending.codeHash) || pending.expiresAt <= new Date() || pending.attempts >= 5) return "INVALID_CODE";
      const expected = digest(c.secret, user.id, phone, pending.requestId, action.code);
      const matches = timingSafeEqual(Buffer.from(pending.codeHash, "hex"), Buffer.from(expected, "hex"));
      if (!matches) {
        await tx.phoneVerification.update({ where: { userId: user.id }, data: { attempts: { increment: 1 } } });
        return "INVALID_CODE";
      }
      await tx.user.update({ where: { id: user.id }, data: { phoneVerified: true } });
      await tx.phoneVerification.update({ where: { userId: user.id }, data: { verificationSid: null, codeHash: null, expiresAt: new Date(), attempts: 5 } });
      return "VERIFIED";
    }, { isolationLevel: "Serializable" });
    return reply(result, result === "VERIFIED" ? 200 : result === "UNAUTHORIZED" ? 401 : 400);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2034" || code === "P2002") return reply("RETRY", 409);
    console.error("PHONE_VERIFICATION_ERROR", error instanceof Error ? error.name : "Unknown");
    return reply("SERVER_ERROR", 500);
  }
}