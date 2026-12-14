import { NextRequest } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { actor, openDocument, reply } from "../../../../lib/employer-verification";
import { applicationCvContext, cvResponse } from "../../../../lib/cv";

const query = z.object({ userId: z.uuid(), jobId: z.coerce.number().int().min(-2147483647).max(2147483647).refine(id => id !== 0) });

export async function GET(request: NextRequest) {
  try {
    const viewer = await actor(request);
    if (!viewer) return reply("UNAUTHENTICATED", 401);
    const parsed = query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) return reply("INVALID_DATA", 400);
    const { userId, jobId } = parsed.data;
    const owner = viewer.role === "JOB_SEEKER" && viewer.id === userId;
    const employer = viewer.role === "EMPLOYER" && viewer.emailVerified && viewer.phoneVerified;
    if (!owner && !employer) return reply("NOT_FOUND", 404);

    const cv = await prisma.applicationCv.findFirst({
      where: {
        userId, jobId,
        ...(owner ? {} : {
          application: {
            user: { isActive: true, role: "JOB_SEEKER" },
            employerJob: { employer: {
              userId: viewer.id, verificationStatus: "VERIFIED",
              user: { isActive: true, role: "EMPLOYER", emailVerified: true, phoneVerified: true },
            } },
          },
        }),
      },
      select: { name: true, document: true },
    });
    if (!cv) return reply("NOT_FOUND", 404);
    return cvResponse(openDocument(cv.document, applicationCvContext(userId, jobId)), cv.name, true);
  } catch { return reply("SERVER_ERROR", 500); }
}
