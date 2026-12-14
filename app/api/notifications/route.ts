import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";
import { prisma } from "../../../lib/prisma";

const action = z.discriminatedUnion("action", [
  z.object({ action: z.literal("markRead"), id: z.string().uuid() }).strict(),
  z.object({ action: z.literal("markAllRead") }).strict(),
]);

export async function GET(request: NextRequest) {
  try {
    return await prisma.$transaction(async tx => {
      const user = await actor(request, tx);
      if (!user) return reply("UNAUTHENTICATED", 401);

      const where = { userId: user.id };
      const notifications = await tx.vexaNotification.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 30,
        select: { id: true, type: true, title: true, body: true, link: true, readAt: true, createdAt: true },
      });
      const unreadCount = await tx.vexaNotification.count({ where: { ...where, readAt: null } });
      return NextResponse.json({ actorId: user.id, notifications, unreadCount }, { headers: privateHeaders });
    }, { isolationLevel: "Serializable" });
  } catch {
    return reply("SERVER_ERROR", 500);
  }
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return reply("FORBIDDEN", 403);
  }
  if (Number(request.headers.get("content-length")) > 1024) return reply("INVALID_DATA", 413);
  const raw = await request.text().catch(() => "");
  if (Buffer.byteLength(raw) > 1024) return reply("INVALID_DATA", 413);
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return reply("INVALID_DATA", 400); }
  const parsed = action.safeParse(value);
  if (!parsed.success) return reply("INVALID_DATA", 400);

  try {
    return await prisma.$transaction(async tx => {
      const user = await actor(request, tx);
      if (!user) return reply("UNAUTHENTICATED", 401);
      const actorId = request.headers.get("x-actor-id");
      if (actorId !== null && actorId !== user.id) return reply("ACCOUNT_CHANGED", 409);

      const where = { userId: user.id, readAt: null };
      await tx.vexaNotification.updateMany({
        where: parsed.data.action === "markRead" ? { ...where, id: parsed.data.id } : where,
        data: { readAt: new Date() },
      });
      return reply("OK");
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    return conflict(error) ? reply("RETRY", 409) : reply("SERVER_ERROR", 500);
  }
}
