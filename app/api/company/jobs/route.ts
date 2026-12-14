import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../../lib/employer-verification";
import { categories, governorates } from "../../../../data/jobs";

import { entitlements, effectiveJobLimit } from "../../../../lib/vexa-billing";
const dataSchema = z.object({
  title: z.string().trim().min(3).max(150),
  category: z.string().refine(v => categories.includes(v)),
  governorate: z.string().refine(v => governorates.includes(v)),
  city: z.string().trim().min(1).max(100),
  workType: z.enum(["دوام كامل", "دوام جزئي", "عن بعد"]),
  salaryMin: z.number().int().min(1).max(10000000).nullable(),
  salaryMax: z.number().int().min(1).max(10000000).nullable(),
  vacancies: z.number().int().min(1).max(1000),
  description: z.string().trim().min(10).max(5000),
  requirements: z.string().trim().min(3).max(3000),
  workHours: z.string().trim().max(200).nullable(),
  daysOff: z.string().trim().max(200).nullable(),
}).strict().refine(v => (v.salaryMin === null && v.salaryMax === null) || (v.salaryMin !== null && (v.salaryMax === null || v.salaryMax >= v.salaryMin)));
const id = z.string().uuid();
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), data: dataSchema }).strict(),
  z.object({ action: z.literal("update"), id, data: dataSchema }).strict(),
  z.object({ action: z.literal("publish"), id }).strict(),
  z.object({ action: z.literal("close"), id }).strict(),
  z.object({ action: z.literal("delete"), id }).strict(),
]);
function monthKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit" }).formatToParts(date);
  return `${parts.find(p => p.type === "year")?.value}-${parts.find(p => p.type === "month")?.value}`;
}
export async function GET(request: NextRequest) {
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHENTICATED", 401);
    if (user.role !== "EMPLOYER") return reply("FORBIDDEN", 403);
    const employer = await prisma.employerProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});
    if (!employer) return reply("FORBIDDEN",403);
    const [jobs, used] = await Promise.all([
      prisma.employerJob.findMany({where:{employerId:employer.id},orderBy:{updatedAt:"desc"}}),
      prisma.employerJob.count({where:{employerId:employer.id,publicationMonth:monthKey()}}),
    ]);
    const membership = await entitlements(prisma,user.id,user.role);
    return NextResponse.json({jobs,used,limit:effectiveJobLimit(used,membership.jobLimit,membership.credits),baseLimit:membership.jobLimit,credits:membership.credits,canPublish:employer.verificationStatus === "VERIFIED" && user.emailVerified && user.phoneVerified},{headers:privateHeaders});
  } catch { return reply("SERVER_ERROR",500); }
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN",403);
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 100000) return reply("INVALID_DATA",413);
  const raw = await request.text().catch(() => "");
  if (Buffer.byteLength(raw,"utf8") > 100000) return reply("INVALID_DATA",413);
  let input: unknown;
  try { input = JSON.parse(raw); } catch { return reply("INVALID_DATA",400); }
  const parsed = actionSchema.safeParse(input);
  if (!parsed.success) return reply("INVALID_DATA",400);
  const body = parsed.data;
  try {
    return await prisma.$transaction(async tx => {
      const user = await actor(request,tx);
      if (!user) return reply("UNAUTHENTICATED",401);
      if (user.role !== "EMPLOYER") return reply("FORBIDDEN",403);
      const employer = await tx.employerProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});
      if (!employer) return reply("FORBIDDEN",403);
      const canPublish = employer.verificationStatus === "VERIFIED" && user.emailVerified && user.phoneVerified;
      if (body.action === "create") {
        if (await tx.employerJob.count({where:{employerId:employer.id,status:"DRAFT"}}) >= 50) return reply("DRAFT_LIMIT",409);
        const job = await tx.employerJob.create({data:{employerId:employer.id,...body.data},select:{id:true}});
        return NextResponse.json({job},{status:201,headers:privateHeaders});
      }
      const job = await tx.employerJob.findFirst({where:{id:body.id,employerId:employer.id}});
      if (!job) return reply("NOT_FOUND",404);
      if (body.action === "update") {
        if (job.status === "CLOSED") return reply("INVALID_STATE",409);
        if (job.status === "PUBLISHED" && !canPublish) return reply("VERIFICATION_REQUIRED",403);
        await tx.employerJob.update({where:{id:job.id},data:body.data});
      } else if (body.action === "publish") {
        if (!canPublish) return reply("VERIFICATION_REQUIRED",403);
        if (job.status !== "DRAFT" || job.publishedAt) return reply("INVALID_STATE",409);
        const now = new Date(); const month = monthKey(now);
        const used = await tx.employerJob.count({where:{employerId:employer.id,publicationMonth:month}});
        const membership = await entitlements(tx,user.id,user.role,now);
        if (used >= membership.jobLimit) {
          if (membership.credits <= 0) return reply("MONTHLY_LIMIT",409);
          const credit=await tx.vexaBillingOrder.findFirst({where:{userId:user.id,sku:"EXTRA_JOB",status:"TEST_COMPLETED",consumedAt:null},orderBy:[{createdAt:"asc"},{id:"asc"}],select:{id:true}});
          if(!credit)return reply("MONTHLY_LIMIT",409);
          const consumed=await tx.vexaBillingOrder.updateMany({where:{id:credit.id,userId:user.id,consumedAt:null,status:"TEST_COMPLETED"},data:{consumedAt:now,consumedJobId:job.id}});
          if(consumed.count!==1)return reply("RETRY",409);
        }
        await tx.employerJob.update({where:{id:job.id},data:{status:"PUBLISHED",publishedAt:now,publicationMonth:month}});
      } else if (body.action === "close") {
        if (job.status !== "PUBLISHED") return reply("INVALID_STATE",409);
        await tx.employerJob.update({where:{id:job.id},data:{status:"CLOSED"}});
      } else {
        if (job.status !== "DRAFT" || job.publishedAt) return reply("INVALID_STATE",409);
        await tx.employerJob.delete({where:{id:job.id}});
      }
      return reply("OK");
    },{isolationLevel:"Serializable"});
  } catch(error) { return reply(conflict(error)?"RETRY":"SERVER_ERROR",conflict(error)?409:500); }
}