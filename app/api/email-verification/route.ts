import { NextRequest, NextResponse } from "next/server";
import { createHash, createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "../../../lib/prisma";
import { z } from "zod";

const headers = { "Cache-Control": "private, no-store" };
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("send"), userId: z.string().uuid() }),
  z.object({ action: z.literal("verify"), userId: z.string().uuid(), code: z.string().regex(/^\d{6}$/) }),
]);
function reply(message: string, status = 200) {
  return NextResponse.json({ message }, { status, headers });
}
function digest(secret: string, userId: string, email: string, code: string) {
  return createHmac("sha256", secret).update(JSON.stringify([userId, email, code])).digest("hex");
}
async function currentUser(request: NextRequest) {
  const token = request.cookies.get("vexa_session")?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: createHash("sha256").update(token).digest("hex") },
    select: { expiresAt: true, user: { select: { id: true, email: true, emailVerified: true, isActive: true } } },
  });
  return session && session.expiresAt > new Date() && session.user.isActive ? session.user : null;
}
export async function GET(request: NextRequest) {
  try {
    const user = await currentUser(request);
    if (!user) return reply("UNAUTHORIZED", 401);
    return NextResponse.json({ userId: user.id, emailVerified: user.emailVerified, hasEmail: !!user.email }, { headers });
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
    if (user.emailVerified) return reply("VERIFIED");
    if (!user.email) return reply("NO_EMAIL", 400);
    const email = user.email;
    const secret = process.env.VEXA_EMAIL_OTP_SECRET;
    if (!secret || secret.length < 32) return reply("NOT_CONFIGURED", 503);
    if (action.action === "send") {
      const apiKey = process.env.RESEND_API_KEY;
      const from = process.env.VEXA_EMAIL_FROM;
      if (!apiKey || !from) return reply("NOT_CONFIGURED", 503);
      const code = randomInt(0, 1000000).toString().padStart(6, "0");
      const now = new Date();
      const reserved = await prisma.$transaction(async (tx) => {
        const fresh = await tx.user.findUnique({ where: { id: user.id }, select: { email: true, emailVerified: true, isActive: true } });
        if (!fresh?.isActive || fresh.email !== email || fresh.emailVerified) return false;
        const old = await tx.emailVerification.findUnique({ where: { userId: user.id } });
        if (old && now.getTime() - old.lastSentAt.getTime() < 60000) return false;
        const sameWindow = !!old && now.getTime() - old.windowStartedAt.getTime() < 86400000;
        if (sameWindow && old && old.sendCount >= 5) return false;
        const values = { email, codeHash: digest(secret, user.id, email, code), expiresAt: new Date(now.getTime() + 300000), attempts: 0, lastSentAt: now, windowStartedAt: sameWindow && old ? old.windowStartedAt : now, sendCount: sameWindow && old ? old.sendCount + 1 : 1 };
        await tx.emailVerification.upsert({ where: { userId: user.id }, create: { userId: user.id, ...values }, update: values });
        return true;
      }, { isolationLevel: "Serializable" });
      if (!reserved) return reply("WAIT_OR_LIMIT", 429);
      // Do not log the OTP or the provider response (may contain personal data).
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: [email], subject: "Hire Vexa - رمز تأكيد البريد الإلكتروني", text: `رمز تأكيد بريدك الإلكتروني في Hire Vexa هو: ${code}\nصالح لمدة 5 دقائق. لا تشاركه مع أي شخص. إذا لم تطلب الرمز، تجاهل الرسالة.` }),
        signal: AbortSignal.timeout(10000),
      });
      if (!sent.ok) return reply("DELIVERY_FAILED", 502);
      return reply("SENT");
    }
    const code = action.code;
    const result = await prisma.$transaction(async (tx) => {
      const fresh = await tx.user.findUnique({ where: { id: user.id }, select: { email: true, emailVerified: true, isActive: true } });
      if (!fresh?.isActive || fresh.email !== email) return "INVALID_CODE";
      if (fresh.emailVerified) return "VERIFIED";
      const row = await tx.emailVerification.findUnique({ where: { userId: user.id } });
      if (!row || row.email !== email || row.expiresAt <= new Date() || row.attempts >= 5) return "INVALID_CODE";
      const matches = timingSafeEqual(Buffer.from(row.codeHash, "hex"), Buffer.from(digest(secret, user.id, email, code), "hex"));
      if (!matches) {
        await tx.emailVerification.update({ where: { userId: user.id }, data: { attempts: { increment: 1 } } });
        return "INVALID_CODE";
      }
      await tx.user.update({ where: { id: user.id }, data: { emailVerified: true } });
      // Invalidate the code but preserve the send limits.
      await tx.emailVerification.update({ where: { userId: user.id }, data: { expiresAt: new Date(), attempts: 5 } });
      return "VERIFIED";
    }, { isolationLevel: "Serializable" });
    return reply(result, result === "VERIFIED" ? 200 : 400);
  } catch (error) {
    const code = typeof error === "object" && error !== null && "code" in error ? error.code : null;
    if (code === "P2034" || code === "P2002") return reply("RETRY", 409);
    console.error("EMAIL_VERIFICATION_ERROR", error instanceof Error ? error.name : "Unknown");
    return reply("SERVER_ERROR", 500);
  }
}