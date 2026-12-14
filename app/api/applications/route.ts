import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { jobs } from "../../../data/jobs";
import { actor, conflict, openDocument, privateHeaders, reply, sameOrigin, seal } from "../../../lib/employer-verification";
import { liveJob } from "../../../lib/public-jobs";
import { applicationCvContext, CvUploadError, profileCvContext, readCv } from "../../../lib/cv";

const input = z.object({
  jobId: z.number().int().min(-2147483647).max(2147483647).refine(id => id !== 0),
  action: z.enum(["apply", "withdraw"]),
  userId: z.string().min(1).max(100),
  cvVersion: z.uuid().optional(),
}).strict();

async function list(userId: string) {
  const rows = await prisma.jobApplication.findMany({
    where: { userId }, orderBy: { createdAt: "desc" },
    select: { jobId: true, title: true, company: true, status: true, createdAt: true, interviewAt: true, interviewNote: true, cv: { select: { name: true } } },
  });
  return NextResponse.json({
    userId, applications: rows.map(({ createdAt, ...row }) => ({ ...row, date: createdAt.toISOString() })),
  }, { headers: privateHeaders });
}

export async function GET(request: NextRequest) {
  try {
    const user = await actor(request);
    if (!user) return reply("Login required", 401);
    if (user.role !== "JOB_SEEKER") return reply("Forbidden", 403);
    return await list(user.id);
  } catch { return reply("Server error", 500); }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return reply("Forbidden", 403);
  const type = request.headers.get("content-type")?.toLowerCase();
  const uploading = type === "application/pdf";
  if (!uploading && !type?.startsWith("application/json")) return reply("Forbidden", 403);
  try {
    const user = await actor(request);
    if (!user) return reply("Login required", 401);
    if (user.role !== "JOB_SEEKER") return reply("Forbidden", 403);
    const parsed = input.safeParse(uploading
      ? { jobId: Number(request.nextUrl.searchParams.get("jobId")), action: "apply", userId: request.headers.get("x-actor-id") }
      : await request.json().catch(() => null));
    if (!parsed.success) return reply("Invalid data", 400);
    const { jobId, action, userId, cvVersion } = parsed.data;
    if (user.id !== userId) return reply("Account changed", 409);
    if ((uploading || cvVersion) && (action !== "apply" || jobId > 0)) return reply("Invalid data", 400);
    const upload = uploading ? await readCv(request) : null;

    const result = await prisma.$transaction(async tx => {
      const current = await actor(request, tx);
      if (current?.id !== userId || current.role !== "JOB_SEEKER") return { code: 401, message: "Login required" };
      if (action === "withdraw") {
        await tx.jobApplication.updateMany({
          where: { userId, jobId, status: { in: ["pending", "reviewing", "interview"] } },
          data: { status: "withdrawn", interviewAt: null, interviewNote: null },
        });
        return { code: 200, message: "OK" };
      }

      const where = { userId_jobId: { userId, jobId } };
      const live = jobId < 0 ? await liveJob(jobId, tx) : null;
      const demo = jobId > 0 && process.env.NODE_ENV === "development" ? jobs.find(job => job.id === jobId) : null;
      if (!live && !demo) return { code: 404, message: "Job unavailable" };
      if (await tx.jobApplication.findUnique({ where, select: { jobId: true } })) return { code: 200, message: "OK" };

      const context = applicationCvContext(userId, jobId);
      let cv = upload ? { name: upload.name, document: seal(upload.bytes, context) } : undefined;
      if (cvVersion) {
        const saved = await tx.profileCv.findUnique({ where: { userId, version: cvVersion }, select: { name: true, document: true } });
        if (!saved) return { code: 409, message: "CV_CHANGED" };
        cv = { name: saved.name, document: seal(openDocument(saved.document, profileCvContext(userId)), context) };
      }
      const job = live
        ? { title: live.title, company: live.employer.businessName, employerJobId: live.id }
        : { title: demo!.title, company: demo!.company };
      await tx.jobApplication.create({ data: { userId, jobId, ...job, cv: cv && { create: cv } } });
      return { code: 200, message: "OK" };
    }, { isolationLevel: "Serializable" });
    if (result.code !== 200) return reply(result.message, result.code);
    return await list(userId);
  } catch (error) {
    if (error instanceof CvUploadError) return reply(error.message, error.status);
    return reply(conflict(error) ? "Retry" : "Server error", conflict(error) ? 409 : 500);
  }
}
