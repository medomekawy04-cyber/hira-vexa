import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { jobs } from "../../../data/jobs";
import { liveJob } from "../../../lib/public-jobs";

const headers = { "Cache-Control": "private, no-store" };
const bodySchema = z.object({
  jobId: z.number().int().min(-2147483647).max(2147483647).refine(n=>n!==0),
  saved: z.boolean(),
});

async function userId(request: NextRequest) {
  const token = request.cookies.get("vexa_session")?.value;
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: { userId: true, expiresAt: true, user: { select: { isActive: true } } },
  });
  if (!session || session.expiresAt <= new Date() || !session.user.isActive) return null;
  return session.userId;
}

async function savedIds(id: string) {
  const rows = await prisma.savedJob.findMany({
    where: { userId: id },
    select: { jobId: true },
    orderBy: { createdAt: "desc" },
  });
  return rows.map((row) => row.jobId);
}

export async function GET(request: NextRequest) {
  try {
    const id = await userId(request);
    if (!id) return NextResponse.json({ message: "Login required" }, { status: 401, headers });
    return NextResponse.json({ ids: await savedIds(id) }, { headers });
  } catch (error) {
    console.error("SAVED_JOBS_ERROR:", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ message: "Server error" }, { status: 500, headers });
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ message: "Invalid request" }, { status: 403, headers });
  }
  if (origin) {
    try {
      if (new URL(origin).host !== request.headers.get("host")) {
        return NextResponse.json({ message: "Invalid origin" }, { status: 403, headers });
      }
    } catch {
      return NextResponse.json({ message: "Invalid origin" }, { status: 403, headers });
    }
  }
  try {
    const id = await userId(request);
    if (!id) return NextResponse.json({ message: "Login required" }, { status: 401, headers });
    const result = bodySchema.safeParse(await request.json().catch(() => null));
    if (!result.success) return NextResponse.json({ message: "Invalid data" }, { status: 400, headers });
    const { jobId, saved } = result.data;
    if (saved && !(jobId < 0 ? await liveJob(jobId) : process.env.NODE_ENV === "development" && jobs.some(job => job.id === jobId))) {
      return NextResponse.json({ message: "Job not found" }, { status: 404, headers });
    }
    if (saved) {
      await prisma.savedJob.upsert({
        where: { userId_jobId: { userId: id, jobId } },
        create: { userId: id, jobId },
        update: {},
      });
    } else {
      await prisma.savedJob.deleteMany({ where: { userId: id, jobId } });
    }
    return NextResponse.json({ ids: await savedIds(id) }, { headers });
  } catch (error) {
    console.error("SAVE_JOB_ERROR:", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ message: "Server error" }, { status: 500, headers });
  }
}