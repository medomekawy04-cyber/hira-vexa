import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";

const uuid = z.string().uuid();
const kind = z.enum(["EXPERIENCE", "SKILL", "GOAL", "CERTIFICATE", "ACHIEVEMENT", "INTERVIEW"]);
const date = z.string().refine(v => {
  if (!v) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < "1900-01-01" || v > "2100-12-31") return false;
  const d = new Date(v + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
});
const fields = z.object({
  kind, title: z.string().trim().min(1).max(120), organization: z.string().trim().max(120), detail: z.string().trim().max(2000),
  startDate: date, endDate: date, targetDate: date, progress: z.number().int().min(0).max(100), level: z.number().int().min(0).max(5), includeInCv: z.boolean(),
}).strict().refine(v => (!v.endDate || (!!v.startDate && v.endDate >= v.startDate)) && (v.kind !== "SKILL" || v.level >= 1) && (v.kind !== "EXPERIENCE" || !!v.startDate));
const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), actorId: uuid, entry: fields }).strict(),
  z.object({ action: z.literal("update"), actorId: uuid, id: uuid, entry: fields, version: z.string().max(40) }).strict(),
  z.object({ action: z.literal("delete"), actorId: uuid, id: uuid, version: z.string().max(40) }).strict(),
]);
function normalize(v: z.infer<typeof fields>) {
  const dated = ["EXPERIENCE", "CERTIFICATE", "ACHIEVEMENT"].includes(v.kind);
  const cv = !["GOAL", "INTERVIEW"].includes(v.kind);
  return { ...v, organization: dated ? v.organization : "", startDate: dated ? v.startDate : "", endDate: v.kind === "EXPERIENCE" ? v.endDate : "", targetDate: ["GOAL", "INTERVIEW"].includes(v.kind) ? v.targetDate : "", progress: v.kind === "GOAL" ? v.progress : 0, level: v.kind === "SKILL" ? v.level : 0, includeInCv: cv && v.includeInCv };
}
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: privateHeaders });
export async function GET(request: NextRequest) {
  try {
    return await prisma.$transaction(async db => {
      const user = await actor(request, db);
      if (!user) return reply("UNAUTHENTICATED", 401);
      if (user.role !== "JOB_SEEKER") return reply("FORBIDDEN", 403);
      const me = await db.user.findUnique({ where: { id: user.id }, select: { id: true, name: true, profile: { select: { category: true, qualification: true, governorate: true } } } });
      const items = await db.vexaCareerEntry.findMany({ where: { userId: user.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 300, select: { id:true, kind:true, title:true, organization:true, detail:true, startDate:true, endDate:true, targetDate:true, progress:true, level:true, includeInCv:true, updatedAt:true } });
      return json({ me, items });
    }, { isolationLevel: "RepeatableRead" });
  } catch (e) { console.error("CAREER_READ", e instanceof Error ? e.name : "Unknown"); return reply("SERVER_ERROR", 500); }
}
async function readBody(request: NextRequest) {
  const max = 24_000;
  if (!request.body || Number(request.headers.get("content-length") || 0) > max) return null;
  const reader = request.body.getReader(); const chunks: Uint8Array[] = []; let size = 0;
  try { while (true) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > max) { await reader.cancel(); return null; } chunks.push(value); } }
  finally { reader.releaseLock(); }
  return Buffer.concat(chunks).toString("utf8");
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN", 403);
  try {
    const raw = await readBody(request); if (!raw) return reply("INVALID_DATA", 413);
    let body: unknown; try { body = JSON.parse(raw); } catch { return reply("INVALID_DATA", 400); }
    const p = input.safeParse(body); if (!p.success) return reply("INVALID_DATA", 400); const b = p.data;
    return await prisma.$transaction(async db => {
      const user = await actor(request, db); if (!user) return reply("UNAUTHENTICATED", 401);
      if (user.role !== "JOB_SEEKER") return reply("FORBIDDEN", 403);
      if (user.id !== b.actorId) return reply("ACCOUNT_CHANGED", 409);
      if (b.action === "create") {
        if (await db.vexaCareerEntry.count({ where: { userId: user.id } }) >= 300) return reply("LIMIT", 429);
        const item = await db.vexaCareerEntry.create({ data: { userId: user.id, ...normalize(b.entry) }, select: { id: true } });
        return json(item, 201);
      }
      const old = await db.vexaCareerEntry.findFirst({ where: { id: b.id, userId: user.id }, select: { updatedAt:true } });
      if (!old) return reply("NOT_FOUND", 404);
      if (old.updatedAt.toISOString() !== b.version) return reply("RETRY", 409);
      const where = { id: b.id, userId: user.id, updatedAt: old.updatedAt };
      const result = b.action === "delete" ? await db.vexaCareerEntry.deleteMany({ where }) : await db.vexaCareerEntry.updateMany({ where, data: normalize(b.entry) });
      return result.count === 1 ? reply("OK") : reply("RETRY", 409);
    }, { isolationLevel: "Serializable" });
  } catch (e) { return reply(conflict(e) ? "RETRY" : "SERVER_ERROR", conflict(e) ? 409 : 500); }
}
