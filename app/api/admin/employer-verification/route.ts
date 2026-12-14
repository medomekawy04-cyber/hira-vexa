import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { actor, reply, sameOrigin, privateHeaders, openDocument, conflict } from "../../../../lib/employer-verification";
import { boundedText } from "../../../../lib/vexa-ads";

const input = z.object({ id: z.string().uuid(), decision: z.enum(["VERIFIED", "NEEDS_INFO", "REJECTED"]), reason: z.string().trim().max(500) }).refine(v => v.decision === "VERIFIED" || v.reason.length >= 5);
export async function GET(request: NextRequest) {
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHORIZED", 401);
    if (user.role !== "ADMIN" || !user.emailVerified) return reply("FORBIDDEN", 403);
    const id = request.nextUrl.searchParams.get("document");
    if (id !== null) {
      if (!z.string().uuid().safeParse(id).success) return reply("INVALID_INPUT", 400);
      return await prisma.$transaction(async tx => {
        const admin = await actor(request, tx);
        if (!admin || admin.role !== "ADMIN" || !admin.emailVerified || admin.id !== user.id) return reply("FORBIDDEN", 403);
        const row = await tx.employerVerification.findFirst({ where: { id, employer: { verificationStatus: "PENDING" } }, select: { encryptedDocument: true } });
        if (!row) return reply("NOT_FOUND", 404);
        const bytes = openDocument(row.encryptedDocument, id);
        await tx.vexaAdminAudit.create({data:{adminId:admin.id,action:"verificationDocumentAccess",targetId:id,reason:"Document accessed for pending verification"}});
        return new NextResponse(bytes, { headers: { ...privateHeaders, "Content-Type": "image/jpeg", "Content-Disposition": 'attachment; filename="verification.jpg"', "Content-Security-Policy": "default-src 'none'; sandbox" } });
      }, {isolationLevel:"Serializable"});
    }
    const items = await prisma.employerVerification.findMany({ where: { employer: { verificationStatus: "PENDING" } }, orderBy: { submittedAt: "asc" }, take: 50, select: { id: true, submittedAt: true, employer: { select: { businessName: true, businessType: true, industry: true, governorate: true, city: true, user: { select: { emailVerified: true, phoneVerified: true } } } } } });
    return NextResponse.json({ items }, { headers: privateHeaders });
  } catch { return reply("SERVER_ERROR", 500); }
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.startsWith("application/json")) return reply("FORBIDDEN", 403);
  const session = await actor(request).catch(() => null);
  if (!session || session.role !== "ADMIN" || !session.emailVerified) return reply("FORBIDDEN", 403);
  const raw = await boundedText(request,8192).catch(() => null);
  if (!raw) return reply("INVALID_INPUT", 400);
  let body:unknown; try {body=JSON.parse(raw);} catch {return reply("INVALID_INPUT",400);}
  const parsed = input.safeParse(body);
  if (!parsed.success) return reply("INVALID_INPUT", 400);
  const data = parsed.data;
  try {
    const result = await prisma.$transaction(async tx => {
      const user = await actor(request, tx);
      if (!user || user.role !== "ADMIN" || !user.emailVerified || user.id !== session.id) return "FORBIDDEN";
      const row = await tx.employerVerification.findUnique({ where: { id: data.id }, select: { employerId: true, employer: { select: { verificationStatus: true, user: { select: { role: true, isActive: true, emailVerified: true, phoneVerified: true } } } } } });
      if (!row || row.employer.verificationStatus !== "PENDING") return "NOT_PENDING";
      const owner = row.employer.user;
      if (data.decision === "VERIFIED" && (!owner.isActive || owner.role !== "EMPLOYER" || !owner.emailVerified || !owner.phoneVerified)) return "CONTACTS_REQUIRED";
      await tx.employerVerification.update({ where: { id: data.id }, data: { reason: data.decision === "VERIFIED" ? null : data.reason, reviewedAt: new Date(), reviewerId: user.id } });
      await tx.employerProfile.update({ where: { id: row.employerId }, data: { verificationStatus: data.decision } });
      await tx.vexaAdminAudit.create({data:{adminId:user.id,action:`verification:${data.decision}`,targetId:row.employerId,reason:data.reason||"Approved after review"}});
      return "REVIEWED";
    }, { isolationLevel: "Serializable" });
    return reply(result, result === "REVIEWED" ? 200 : result === "FORBIDDEN" ? 403 : 409);
  } catch (error) { if (conflict(error)) return reply("RETRY", 409); return reply("SERVER_ERROR", 500); }
}