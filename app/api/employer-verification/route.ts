import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { prisma } from "../../../lib/prisma";
import { actor, reply, sameOrigin, privateHeaders, seal, conflict } from "../../../lib/employer-verification";

export async function GET(request: NextRequest) {
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHORIZED", 401);
    if (user.role !== "EMPLOYER") return reply("FORBIDDEN", 403);
    const profile = await prisma.employerProfile.findUnique({ where: { userId: user.id }, select: { businessType: true, verificationStatus: true, verification: { select: { id: true, submittedAt: true, reason: true } } } });
    if (!profile) return reply("NOT_FOUND", 404);
    return NextResponse.json({ userId: user.id, ...profile, emailVerified: user.emailVerified, phoneVerified: user.phoneVerified }, { headers: privateHeaders });
  } catch { return reply("SERVER_ERROR", 500); }
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.startsWith("multipart/form-data;")) return reply("FORBIDDEN", 403);
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHORIZED", 401);
    if (user.role !== "EMPLOYER" || !user.emailVerified) return reply("VERIFY_EMAIL_FIRST", 403);
    const size = Number(request.headers.get("content-length"));
    if (!Number.isFinite(size) || size <= 0 || size > 6 * 1024 * 1024) return reply("FILE_TOO_LARGE", 413);
    const form = await request.formData();
    if (form.get("userId") !== user.id) return reply("FORBIDDEN", 403);
    const file = form.get("document");
    if (!(file instanceof File) || file.size < 1 || file.size > 5 * 1024 * 1024 || !["image/jpeg", "image/png"].includes(file.type)) return reply("INVALID_FILE", 400);
    const image = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 24000000, failOn: "error" });
    const bytes = await image.metadata().then(async meta => {
      if (!["jpeg", "png"].includes(meta.format ?? "") || (meta.pages ?? 1) !== 1) throw new Error("Invalid image");
      return image.rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
    }).catch(() => null);
    if (!bytes) return reply("INVALID_FILE", 400);
    const id = randomUUID();
    const encrypted = seal(bytes, id);
    const result = await prisma.$transaction(async tx => {
      const fresh = await actor(request, tx);
      if (!fresh || fresh.id !== user.id || fresh.role !== "EMPLOYER" || !fresh.emailVerified) return "FORBIDDEN";
      const profile = await tx.employerProfile.findUnique({ where: { userId: user.id }, select: { id: true, verificationStatus: true, verification: { select: { submittedAt: true } } } });
      if (!profile || !["NOT_SUBMITTED", "REJECTED", "NEEDS_INFO"].includes(profile.verificationStatus)) return "NOT_ALLOWED";
      if (profile.verification && Date.now() - profile.verification.submittedAt.getTime() < 60000) return "WAIT";
      await tx.employerVerification.deleteMany({ where: { employerId: profile.id } });
      await tx.employerVerification.create({ data: { id, employerId: profile.id, encryptedDocument: encrypted } });
      await tx.employerProfile.update({ where: { id: profile.id }, data: { verificationStatus: "PENDING" } });
      return "SUBMITTED";
    }, { isolationLevel: "Serializable" });
    return reply(result, result === "SUBMITTED" ? 201 : result === "WAIT" ? 429 : result === "FORBIDDEN" ? 403 : 409);
  } catch (error) { if (conflict(error)) return reply("RETRY", 409); return reply("SERVER_ERROR", 500); }
}