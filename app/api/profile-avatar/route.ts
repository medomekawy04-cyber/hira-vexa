import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { prisma } from "../../../lib/prisma";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const MAX_INPUT = 5 * 1024 * 1024;
const MAX_OUTPUT = 512 * 1024;
const formats = new Map([["image/jpeg", "jpeg"], ["image/png", "png"], ["image/webp", "webp"]]);

function errorResponse(message: string, status: number) {
  return NextResponse.json({ message }, { status, headers });
}

async function currentUserId(request: NextRequest) {
  const token = request.cookies.get("vexa_session")?.value;
  if (!token) return null;
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    select: { userId: true, expiresAt: true, user: { select: { isActive: true } } },
  });
  return session && session.expiresAt > new Date() && session.user.isActive ? session.userId : null;
}

function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  if (!origin) return true;
  try { return new URL(origin).host === request.headers.get("host"); }
  catch { return false; }
}

async function readImage(request: NextRequest) {
  if (Number(request.headers.get("content-length") || 0) > MAX_INPUT) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_INPUT) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return size ? Buffer.concat(chunks) : null;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await currentUserId(request);
    if (!userId) return errorResponse("Login required", 401);
    const avatar = await prisma.userAvatar.findUnique({ where: { userId }, select: { image: true } });
    if (!avatar) return new NextResponse(null, { status: 204, headers });
    return new NextResponse(new Uint8Array(avatar.image), {
      headers: { ...headers, "Content-Type": "image/webp", "Content-Disposition": "inline" },
    });
  } catch (error) {
    console.error("AVATAR_READ_ERROR", error instanceof Error ? error.name : "Unknown");
    return errorResponse("Server error", 500);
  }
}

export async function PUT(request: NextRequest) {
  if (!sameOrigin(request)) return errorResponse("Invalid origin", 403);
  const format = formats.get(request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "");
  if (!format) return errorResponse("Unsupported image type", 415);
  try {
    const userId = await currentUserId(request);
    if (!userId) return errorResponse("Login required", 401);
    const raw = await readImage(request);
    if (!raw) return errorResponse("Empty or oversized image", 413);
    let image: Buffer;
    try {
      const pipeline = sharp(raw, { limitInputPixels: 25_000_000, failOn: "error" });
      const info = await pipeline.metadata();
      if (info.format !== format || (info.pages ?? 1) > 1) return errorResponse("Invalid image", 415);
      image = await pipeline.rotate().resize(512, 512, { fit: "cover" }).webp({ quality: 82 }).toBuffer();
    } catch { return errorResponse("Invalid image", 400); }
    if (image.byteLength > MAX_OUTPUT) return errorResponse("Image too large", 413);
    await prisma.userAvatar.upsert({ where: { userId }, create: { userId, image: new Uint8Array(image) }, update: { image: new Uint8Array(image) } });
    return NextResponse.json({ ok: true }, { headers });
  } catch (error) {
    console.error("AVATAR_WRITE_ERROR", error instanceof Error ? error.name : "Unknown");
    return errorResponse("Server error", 500);
  }
}

export async function DELETE(request: NextRequest) {
  if (!sameOrigin(request)) return errorResponse("Invalid origin", 403);
  try {
    const userId = await currentUserId(request);
    if (!userId) return errorResponse("Login required", 401);
    await prisma.userAvatar.deleteMany({ where: { userId } });
    return new NextResponse(null, { status: 204, headers });
  } catch (error) {
    console.error("AVATAR_DELETE_ERROR", error instanceof Error ? error.name : "Unknown");
    return errorResponse("Server error", 500);
  }
}