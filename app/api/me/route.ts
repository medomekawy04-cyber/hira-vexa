import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "../../../lib/prisma";

export async function GET(request: NextRequest) {
  const headers = { "Cache-Control": "private, no-store" };
  const token = request.cookies.get("vexa_session")?.value;

  if (!token) {
    return NextResponse.json(
      { message: "Not authenticated" },
      { status: 401, headers }
    );
  }

  try {
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const session = await prisma.session.findUnique({
      where: { tokenHash },
      select: {
        expiresAt: true,
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            role: true,
            isActive: true,
            phoneVerified: true,
            emailVerified: true,
            employerProfile: { select: { id: true, businessName: true, businessType: true, industry: true, governorate: true, city: true, address: true, verificationStatus: true } },
            profile: {
              select: {
                governorate: true,
                city: true,
                qualification: true,
                category: true,
                experience: true,
                workType: true,
                expectedSalary: true,
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.expiresAt <= new Date() ||
      !session.user.isActive
    ) {
      return NextResponse.json(
        { message: "Session expired" },
        { status: 401, headers }
      );
    }

    const { employerProfile, ...user } = session.user;
    let companyStats;
    if (user.role === "EMPLOYER" && employerProfile && request.nextUrl.searchParams.get("include") === "companyStats") {
      const employerId = employerProfile.id;
      const applicationsScope = { employerJob: { employerId } };
      const [publishedJobs, applications, interviews] = await prisma.$transaction([
        prisma.employerJob.count({ where: { employerId, status: "PUBLISHED" } }),
        prisma.jobApplication.count({ where: applicationsScope }),
        prisma.jobApplication.count({ where: { ...applicationsScope, status: "interview" } }),
      ], { isolationLevel: "Serializable" });
      companyStats = { publishedJobs, applications, interviews };
    }

    return NextResponse.json({ user: { ...user, employerProfile }, companyStats }, { headers });

  } catch {
    return NextResponse.json(
      { message: "Server error" },
      { status: 500, headers }
    );
  }
}
