import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { afterLogin } from "../../../lib/auth-policy";
import { accessSelect, SESSION_COOKIE } from "../../../lib/auth-session";
import { privateHeaders, sameOrigin } from "../../../lib/employer-verification";

const loginSchema = z.object({
  identifier: z.string().trim().max(254).refine(
      (v) => /^01[0125][0-9]{8}$/.test(v) ||
      z.string().email().safeParse(v).success
    ),
  password: z.string().min(8)
    .refine((v) => Buffer.byteLength(v, "utf8") <= 72),
  next: z.string().optional(),
});

export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json({ message: "Invalid request" }, { status: 403, headers: privateHeaders });
  }
  const body = await request.json().catch(() => null);
  const result = loginSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { message: "Invalid login data" },
      { status: 400, headers: privateHeaders }
    );
  }

  try {
    const user = await prisma.user.findUnique({
      where: result.data.identifier.includes("@")
      ? { email: result.data.identifier.toLowerCase() }
      : { phone: result.data.identifier },
      select: { id: true, isActive: true, passwordHash: true, email: true, phone: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401, headers: privateHeaders }
      );
    }

    const valid = await bcrypt.compare(
      result.data.password,
      user.passwordHash
    );

    if (!valid) {
      return NextResponse.json(
        { message: "Invalid credentials" },
        { status: 401, headers: privateHeaders }
      );
    }

    const token = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    );

    const created = await prisma.$transaction(async (tx) => {
      const fresh = await tx.user.findUnique({ where: { id: user.id }, select: { ...accessSelect, name: true, passwordHash: true, email: true, phone: true } });
      if (!fresh?.isActive || fresh.passwordHash !== user.passwordHash || fresh.email !== user.email || fresh.phone !== user.phone) return null;
      const previousToken = request.cookies.get(SESSION_COOKIE)?.value;
      if (previousToken && /^[a-f0-9]{64}$/.test(previousToken)) {
        await tx.session.deleteMany({ where: { tokenHash: createHash("sha256").update(previousToken).digest("hex") } });
      }
      await tx.session.create({ data: { userId: user.id, tokenHash, expiresAt } });
      return { id: fresh.id, name: fresh.name, role: fresh.role, redirectTo: afterLogin(result.data.next, fresh) };
    }, { isolationLevel: "Serializable" });
    if (!created) return NextResponse.json({ message: "Invalid credentials" }, { status: 401, headers: privateHeaders });

    const response = NextResponse.json({
      message: "Login successful",
      user: {
        id: created.id,
        name: created.name,
        role: created.role,
      },
      redirectTo: created.redirectTo,
    }, { headers: privateHeaders });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });

    return response;

  } catch (error) {
    console.error(
      "LOGIN_ERROR:",
      error instanceof Error ? error.name : "Unknown error"
    );

    return NextResponse.json(
      { message: "Login failed" },
      { status: 500, headers: privateHeaders }
    );
  }
}
