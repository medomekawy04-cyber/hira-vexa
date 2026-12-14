import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";

const headers = { "Cache-Control": "private, no-store" };

const schema = z.object({
  name: z.string().trim().min(3).max(100),
  governorate: z.string().trim().min(1).max(100),
  city: z.string().trim().min(1).max(100),
  qualification: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(100),
  experience: z.string().trim().min(1).max(100),
  workType: z.string().trim().max(100),
  expectedSalary: z.union([
    z.literal(""),
    z.string().regex(/^\d+$/).transform(Number)
      .pipe(z.number().int().min(0).max(2147483647)),
  ]).transform((v) => v === "" ? null : v),
});

export async function PATCH(request: NextRequest) {
  if (
    !request.headers.get("content-type")?.toLowerCase().startsWith("application/json") ||
    request.headers.get("sec-fetch-site") === "cross-site"
  ) {
    return NextResponse.json({ message: "Invalid request" }, { status: 403, headers });
  }

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== request.headers.get("host")) {
        return NextResponse.json({ message: "Invalid origin" }, { status: 403, headers });
      }
    } catch {
      return NextResponse.json({ message: "Invalid origin" }, { status: 403, headers });
    }
  }

  const token = request.cookies.get("vexa_session")?.value;
  if (!token) {
    return NextResponse.json({ message: "Not authenticated" }, { status: 401, headers });
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      select: {
        expiresAt: true,
        user: { select: { id: true, isActive: true, role: true } },
      },
    });

    if (!session || session.expiresAt <= new Date() || !session.user.isActive) {
      return NextResponse.json({ message: "Session expired" }, { status: 401, headers });
    }

    if (session.user.role !== "JOB_SEEKER") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403, headers });
    }

    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ message: "Invalid profile data" }, { status: 400, headers });
    }

    const { name, ...professional } = parsed.data;
    const user = await prisma.user.update({
      where: { id: session.user.id, isActive: true, role: "JOB_SEEKER" },
      data: {
        name,
        profile: {
          upsert: { create: professional, update: professional },
        },
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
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
    });

    return NextResponse.json({ user }, { headers });
  } catch (error) {
    console.error("PROFILE_UPDATE_ERROR:", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ message: "Profile update failed" }, { status: 500, headers });
  }
}