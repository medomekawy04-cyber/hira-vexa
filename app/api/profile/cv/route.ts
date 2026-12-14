import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { actor, openDocument, privateHeaders, reply, sameOrigin, seal } from "../../../../lib/employer-verification";
import { CvUploadError, cvMetadata, cvResponse, profileCvContext, readCv } from "../../../../lib/cv";

export async function GET(request: NextRequest) {
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHENTICATED", 401);
    if (user.role !== "JOB_SEEKER") return reply("FORBIDDEN", 403);
    const format = request.nextUrl.searchParams.get("format");
    if (!format) {
      const cv = await prisma.profileCv.findUnique({ where: { userId: user.id }, select: cvMetadata });
      return NextResponse.json({ userId: user.id, cv }, { headers: privateHeaders });
    }
    if (format !== "preview" && format !== "download") return reply("INVALID_DATA", 400);
    const cv = await prisma.profileCv.findUnique({ where: { userId: user.id }, select: { name: true, document: true } });
    if (!cv) return reply("NOT_FOUND", 404);
    return cvResponse(openDocument(cv.document, profileCvContext(user.id)), cv.name, format === "download");
  } catch { return reply("SERVER_ERROR", 500); }
}

export async function PUT(request: NextRequest) {
  if (!sameOrigin(request)) return reply("FORBIDDEN", 403);
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHENTICATED", 401);
    if (user.role !== "JOB_SEEKER" || user.id !== request.headers.get("x-actor-id")) return reply("FORBIDDEN", 403);
    const { name, size, bytes } = await readCv(request);
    const data = { name, size, version: randomUUID(), document: seal(bytes, profileCvContext(user.id)) };
    const cv = await prisma.profileCv.upsert({
      where: { userId: user.id },
      create: { userId: user.id, ...data },
      update: data,
      select: cvMetadata,
    });
    return NextResponse.json({ userId: user.id, cv }, { headers: privateHeaders });
  } catch (error) {
    return error instanceof CvUploadError ? reply(error.message, error.status) : reply("SERVER_ERROR", 500);
  }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return reply("FORBIDDEN", 403);
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHENTICATED", 401);
    if (user.role !== "JOB_SEEKER" || user.id !== request.headers.get("x-actor-id")) return reply("FORBIDDEN", 403);
    await prisma.profileCv.deleteMany({ where: { userId: user.id } });
    return new Response(null, { status: 204, headers: privateHeaders });
  } catch { return reply("SERVER_ERROR", 500); }
}
