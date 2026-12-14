import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { Prisma } from "../../../generated/prisma/client";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { privateHeaders, sameOrigin } from "../../../lib/employer-verification";


const registerSchema = z.object({
  name: z.string().trim().min(3).max(100),
  phone: z.string().trim().regex(/^01[0125][0-9]{8}$/),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(8)
    .refine((v) => Buffer.byteLength(v, "utf8") <= 72),
  governorate: z.string().trim().min(1).max(100),
  city: z.string().max(100).optional(),
  qualification: z.string().max(100).optional(),
  category: z.string().max(100).optional(),
  experience: z.string().max(100).optional(),
  workType: z.string().max(100).optional(),
  expectedSalary: z.coerce.number()
    .int().nonnegative().max(2147483647).optional(),
});

export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ message: "Invalid request" }, { status: 403, headers: privateHeaders });
  }
  const body = await request.json().catch(() => null);
  const result = registerSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { message: "Invalid registration data" },
      { status: 400 }
    );
  }

  try {
    const data = result.data;
    const passwordHash = await bcrypt.hash(data.password, 12);

    const user = await prisma.user.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email,
        passwordHash,
        role: "JOB_SEEKER",
        profile: {
          create: {
            governorate: data.governorate,
            city: data.city,
            qualification: data.qualification,
            category: data.category,
            experience: data.experience,
            workType: data.workType,
            expectedSalary: data.expectedSalary,
          },
        },
      },
      select: {
        id: true,
        name: true,
        role: true,
      },
    });

    return NextResponse.json(
      { message: "Account created successfully", user },
      { status: 201 }
    );
  } catch (error) {
    console.error("REGISTER_ERROR:",
      error instanceof Error ? error.name : "Unknown error",
      error instanceof Prisma.PrismaClientKnownRequestError
        ? error.code : ""
    );

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { message: "Phone or email already registered" },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { message: "Registration failed" },
      { status: 500 }
    );
  }
}
