import { after, NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";

const email = z.string().trim().toLowerCase().email().max(254);
const userId = z.string().uuid();
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), userId, email, password: z.string().min(8).max(72).refine(v => Buffer.byteLength(v, "utf8") <= 72) }),
  z.object({ action: z.literal("verify"), userId, email, code: z.string().regex(/^\d{6}$/) }),
]);
const headers = { "Cache-Control": "private, no-store" };
function reply(message: string, status = 200) { return NextResponse.json({ message }, { status, headers }); }
function digest(secret: string, id: string, address: string, requestId: string, sessionHash: string, passwordHash: string, code: string) {
  return createHmac("sha256", secret).update(JSON.stringify(["email-change-v1", id, address, requestId, sessionHash, passwordHash, code])).digest("hex");
}
async function deliver(apiKey: string, from: string, to: string, subject: string, text: string, id: string) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": id },
    body: JSON.stringify({ from, to: [to], subject, text }), signal: AbortSignal.timeout(10000), redirect: "error", cache: "no-store",
  });
  return response.ok;
}
export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN", 403);
  const origin = request.headers.get("origin");
  if (origin) { try { if (new URL(origin).host !== request.headers.get("host")) return reply("FORBIDDEN", 403); } catch { return reply("FORBIDDEN", 403); } }
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply("INVALID_INPUT", 400);
  const action = parsed.data;
  const token = request.cookies.get("vexa_session")?.value;
  if (!token) return reply("UNAUTHORIZED", 401);
  const sessionHash = createHash("sha256").update(token).digest("hex");
  const secret = process.env.VEXA_EMAIL_OTP_SECRET;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.VEXA_EMAIL_FROM;
  if (!secret || secret.length < 32 || !apiKey || !from) return reply("NOT_CONFIGURED", 503);
  try {
    if (action.action === "send") {
      const requestId = randomUUID();
      // Reserve a rate-limit slot before bcrypt, including incorrect password attempts.
      const reservation = await prisma.$transaction(async tx => {
        const session = await tx.session.findUnique({ where: { tokenHash: sessionHash }, select: { expiresAt: true, user: { select: { id: true, email: true, passwordHash: true, isActive: true } } } });
        if (!session || session.expiresAt <= new Date() || !session.user.isActive || session.user.id !== action.userId) return { kind: "UNAUTHORIZED" as const };
        const user = session.user;
        if (user.email === action.email) return { kind: "SAME_EMAIL" as const };
        const now = new Date();
        const old = await tx.emailChange.findUnique({ where: { userId: user.id } });
        const sameWindow = !!old && now.getTime() - old.windowStartedAt.getTime() < 86400000;
        if (old && (now.getTime() - old.lastSentAt.getTime() < 60000 || (sameWindow && old.sendCount >= 5))) return { kind: "WAIT_OR_LIMIT" as const };
        const values = { email: action.email, requestId, sessionHash, codeHash: "", expiresAt: now, attempts: 0, lastSentAt: now, windowStartedAt: sameWindow && old ? old.windowStartedAt : now, sendCount: sameWindow && old ? old.sendCount + 1 : 1 };
        await tx.emailChange.upsert({ where: { userId: user.id }, create: { userId: user.id, ...values }, update: values });
        return { kind: "RESERVED" as const, user };
      }, { isolationLevel: "Serializable" });
      if (reservation.kind !== "RESERVED") return reply(reservation.kind, reservation.kind === "UNAUTHORIZED" ? 401 : reservation.kind === "WAIT_OR_LIMIT" ? 429 : 400);
      const user = reservation.user;
      if (!await bcrypt.compare(action.password, user.passwordHash)) return reply("BAD_PASSWORD", 400);
      if (await prisma.user.findUnique({ where: { email: action.email }, select: { id: true } })) return reply("EMAIL_UNAVAILABLE", 409);
      const code = randomInt(0, 1000000).toString().padStart(6, "0");
      const hash = digest(secret, user.id, action.email, requestId, sessionHash, user.passwordHash, code);
      const sent = await deliver(apiKey, from, action.email, "Hire Vexa - تأكيد البريد الجديد", `رمز تغيير بريدك الإلكتروني: ${code}\nصالح لمدة 5 دقائق. لا تشاركه مع أي شخص. إذا لم تطلب تغيير البريد فتجاهل الرسالة.`, `email-change/${requestId}`).catch(() => false);
      if (!sent) return reply("DELIVERY_FAILED", 502);
      const saved = await prisma.emailChange.updateMany({ where: { userId: user.id, requestId, sessionHash }, data: { codeHash: hash, expiresAt: new Date(Date.now() + 300000) } });
      return saved.count === 1 ? reply("SENT") : reply("RETRY", 409);
    }
    const result = await prisma.$transaction(async tx => {
      const session = await tx.session.findUnique({ where: { tokenHash: sessionHash }, select: { expiresAt: true, user: { select: { id: true, email: true, passwordHash: true, isActive: true } } } });
      if (!session || session.expiresAt <= new Date() || !session.user.isActive || session.user.id !== action.userId) return { kind: "UNAUTHORIZED" as const };
      const user = session.user;
      const pending = await tx.emailChange.findUnique({ where: { userId: user.id } });
      if (!pending || pending.email !== action.email || pending.sessionHash !== sessionHash || !pending.codeHash || pending.expiresAt <= new Date() || pending.attempts >= 5) return { kind: "INVALID_CODE" as const };
      const actual = Buffer.from(pending.codeHash, "hex");
      const expected = Buffer.from(digest(secret, user.id, action.email, pending.requestId, sessionHash, user.passwordHash, action.code), "hex");
      if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
        await tx.emailChange.update({ where: { userId: user.id }, data: { attempts: { increment: 1 } } });
        return { kind: "INVALID_CODE" as const };
      }
      if (await tx.user.findUnique({ where: { email: action.email }, select: { id: true } })) return { kind: "EMAIL_UNAVAILABLE" as const };
      await tx.user.update({ where: { id: user.id }, data: { email: action.email, emailVerified: true } });
      await tx.session.deleteMany({ where: { userId: user.id } });
      await tx.emailVerification.updateMany({ where: { userId: user.id }, data: { codeHash: "", expiresAt: new Date(), attempts: 5 } });
      await tx.passwordReset.updateMany({ where: { userId: user.id }, data: { codeHash: "", expiresAt: new Date(), attempts: 5 } });
      await tx.phoneVerification.updateMany({ where: { userId: user.id }, data: { codeHash: null, verificationSid: null, expiresAt: new Date(), attempts: 5 } });
      await tx.emailChange.update({ where: { userId: user.id }, data: { codeHash: "", expiresAt: new Date(), attempts: 5 } });
      return { kind: "CHANGED" as const, oldEmail: user.email, requestId: pending.requestId };
    }, { isolationLevel: "Serializable" });
    if (result.kind !== "CHANGED") return reply(result.kind, result.kind === "UNAUTHORIZED" ? 401 : result.kind === "EMAIL_UNAVAILABLE" ? 409 : 400);
    if (result.oldEmail) {
      const oldEmail = result.oldEmail;
      after(async () => { try { if (!await deliver(apiKey, from, oldEmail, "Hire Vexa - تنبيه أمان", "تم تغيير البريد الإلكتروني لحسابك. إذا لم تقم بهذا الإجراء، تواصل مع الدعم فورًا.", `email-change-notice/${result.requestId}`)) console.error("EMAIL_CHANGE_NOTICE_FAILED"); } catch { console.error("EMAIL_CHANGE_NOTICE_FAILED"); } });
    }
    const response = reply("CHANGED");
    response.cookies.set("vexa_session", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 0 });
    return response;
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2002" || code === "P2034") return reply("RETRY", 409);
    console.error("EMAIL_CHANGE_ERROR", error instanceof Error ? error.name : "Unknown");
    return reply("SERVER_ERROR", 500);
  }
}