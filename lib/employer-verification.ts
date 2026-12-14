import { createHash, createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "../generated/prisma/client";
import { prisma } from "./prisma";

export const privateHeaders = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
export function reply(message: string, status = 200) { return NextResponse.json({ message }, { status, headers: privateHeaders }); }
export function sameOrigin(request: NextRequest) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return false;
  const origin = request.headers.get("origin");
  try { return !origin || new URL(origin).host === request.headers.get("host"); } catch { return false; }
}
export async function actor(request: NextRequest, db: Pick<Prisma.TransactionClient, "session"> = prisma) {
  const token = request.cookies.get("vexa_session")?.value;
  if (!token) return null;
  const session = await db.session.findUnique({ where: { tokenHash: createHash("sha256").update(token).digest("hex") }, select: { expiresAt: true, user: { select: { id: true, role: true, isActive: true, emailVerified: true, phoneVerified: true } } } });
  return session && session.expiresAt > new Date() && session.user.isActive ? session.user : null;
}
function documentKey() {
  const key = process.env.VEXA_DOCUMENT_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) throw new Error("Document key not configured");
  return Buffer.from(key, "hex");
}
export function seal(bytes: Uint8Array, id: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", documentKey(), iv);
  cipher.setAAD(Buffer.from(id));
  const encrypted = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return new Uint8Array(Buffer.concat([iv, cipher.getAuthTag(), encrypted]));
}
export function openDocument(bytes: Uint8Array, id: string) {
  const data = Buffer.from(bytes);
  const decipher = createDecipheriv("aes-256-gcm", documentKey(), data.subarray(0, 12));
  decipher.setAAD(Buffer.from(id));
  decipher.setAuthTag(data.subarray(12, 28));
  return new Uint8Array(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]));
}
export function conflict(error: unknown) { return typeof error === "object" && error !== null && "code" in error && (error.code === "P2034" || error.code === "P2002"); }