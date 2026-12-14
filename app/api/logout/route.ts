import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { prisma } from "../../../lib/prisma";

const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site" ||
      !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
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
  try {
    const token = request.cookies.get("vexa_session")?.value;
    if (token) {
      const tokenHash = createHash("sha256").update(token).digest("hex");
      await prisma.session.deleteMany({ where: { tokenHash } });
    }
    const response = NextResponse.json({ message: "Logged out" }, { headers });
    response.cookies.set("vexa_session", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (error) {
    console.error("LOGOUT_ERROR:", error instanceof Error ? error.name : "Unknown error");
    return NextResponse.json({ message: "Logout failed" }, { status: 500, headers });
  }
}