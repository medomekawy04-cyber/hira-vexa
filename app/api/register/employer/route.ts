import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { governorates } from "../../../../data/jobs";
import bcrypt from "bcryptjs";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(3).max(100),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: z.string().trim().regex(/^01[0125][0-9]{8}$/),
  password: z.string().min(8).max(72).refine(v => Buffer.byteLength(v, "utf8") <= 72),
  businessName: z.string().trim().min(2).max(150),
  businessType: z.enum(["COMPANY", "SHOP", "RESTAURANT", "WORKSHOP", "FACTORY", "INDIVIDUAL", "OTHER"]),
  industry: z.string().trim().min(2).max(100),
  governorate: z.string().trim().refine(v => governorates.some(g => g === v)),
  city: z.string().trim().min(1).max(100),
  address: z.string().trim().max(250).optional(),
}).strict();
const headers = { "Cache-Control": "private, no-store" };
function reply(message: string, status: number) {
  return NextResponse.json({ message }, { status, headers });
}
export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site" || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN", 403);
  const origin = request.headers.get("origin");
  if (origin) {
    try { if (new URL(origin).host !== request.headers.get("host")) return reply("FORBIDDEN", 403); }
    catch { return reply("FORBIDDEN", 403); }
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply("INVALID_DATA", 400);
  const { name, email, phone, password, ...business } = parsed.data;
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
      data: {
        name, email, phone, passwordHash, role: "EMPLOYER",
        employerProfile: { create: { ...business, address: business.address || null } },
      },
      select: { id: true, name: true, role: true },
    });
    return NextResponse.json({ user }, { status: 201, headers });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") return reply("DUPLICATE_ACCOUNT", 409);
    console.error("EMPLOYER_REGISTER_ERROR", error instanceof Error ? error.name : "Unknown");
    return reply("SERVER_ERROR", 500);
  }
}