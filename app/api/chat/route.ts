import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";

type Actor = NonNullable<Awaited<ReturnType<typeof actor>>>;
const allowed = ["pending", "reviewing", "interview", "accepted"];
const activeStatuses = ["pending", "reviewing", "interview", "accepted"] as const;
function eligible(user: Actor) { return user.role === "JOB_SEEKER" || (user.role === "EMPLOYER" && user.emailVerified && user.phoneVerified); }
function scope(user: Actor): Prisma.JobApplicationWhereInput {
  return {
    jobId: { lt: 0 }, user: { isActive: true, role: "JOB_SEEKER" },
    ...(user.role === "JOB_SEEKER" ? { userId: user.id } : {}),
    employerJob: { employer: { verificationStatus: "VERIFIED", ...(user.role === "EMPLOYER" ? { userId: user.id } : {}), user: { isActive: true, role: "EMPLOYER", emailVerified: true, phoneVerified: true } } },
  };
}
const select = {
  userId: true, jobId: true, title: true, status: true,
  user: { select: { name: true } },
  employerJob: { select: { employer: { select: { userId: true, businessName: true } } } },
} satisfies Prisma.JobApplicationSelect;
function other(user: Actor, app: { userId: string; employerJob: { employer: { userId: string } } | null }) { return user.role === "EMPLOYER" ? app.userId : app.employerJob?.employer.userId; }
async function blocked(db: Prisma.TransactionClient, me: string, peer: string) {
  return db.vexaChatBlock.findMany({ where: { OR: [{ blockerId: me, blockedId: peer }, { blockerId: peer, blockedId: me }] }, select: { blockerId: true } });
}
async function notify(db: Prisma.TransactionClient, ids: string[], event: { kind: "changed" } | { kind: "typing"; id: string } = { kind: "changed" }) {
  const payload = JSON.stringify({ to: [...new Set(ids)], ...event });
  await db.$queryRaw`SELECT pg_notify('vexa_chat_events', ${payload})::text AS notified`;
}
const uuid = z.string().uuid();
const base = { actorId: uuid };
const schema = z.discriminatedUnion("action", [
  z.object({ ...base, action: z.literal("open"), seekerId: uuid, jobId: z.number().int().min(-2147483647).max(-1) }).strict(),
  z.object({ ...base, action: z.literal("send"), conversationId: uuid, clientId: uuid, text: z.string().trim().min(1).max(2000) }).strict(),
  z.object({ ...base, action: z.literal("presence"), visible: z.boolean() }).strict(),
  z.object({ ...base, action: z.literal("typing"), conversationId: uuid }).strict(),
  z.object({ ...base, action: z.literal("delivered"), conversationId: uuid, ids: z.array(uuid).min(1).max(100) }).strict(),
  z.object({ ...base, action: z.literal("read"), conversationId: uuid, ids: z.array(uuid).min(1).max(100) }).strict(),
  z.object({ ...base, action: z.literal("block"), conversationId: uuid }).strict(),
  z.object({ ...base, action: z.literal("unblock"), conversationId: uuid }).strict(),
  z.object({ ...base, action: z.literal("report"), conversationId: uuid, reason: z.string().trim().min(5).max(500) }).strict(),
]);
function json(data: unknown, status = 200) { return NextResponse.json(data, { status, headers: privateHeaders }); }
export async function GET(request: NextRequest) {
  try {
    const user = await actor(request);
    if (!user) return reply("UNAUTHENTICATED", 401);
    if (!eligible(user)) return reply("FORBIDDEN", 403);
    if (request.nextUrl.searchParams.get("unread") === "1") {
      const unread = await prisma.vexaMessage.count({where:{senderId:{not:user.id},readAt:null,conversation:{application:scope(user)}}});
      return json({actorId:user.id,unread});
    }
    const id = request.nextUrl.searchParams.get("id");
    if (!id) {
      const apps = await prisma.jobApplication.findMany({ where: { AND: [scope(user), { OR: [{ status: { in: [...activeStatuses] } }, { conversation: { isNot: null } }] }] }, orderBy: { updatedAt: "desc" }, take: 100,
        select: { ...select, conversation: { select: { id: true, updatedAt: true, messages: { take: 1, orderBy: [{ createdAt: "desc" }, { id: "desc" }], select: { text: true, createdAt: true } }, _count: { select: { messages: { where: { senderId: { not: user.id }, readAt: null } } } } } } } });
      const items = apps.map(a => ({ peerId: other(user,a) ?? null, seekerId: a.userId, jobId: a.jobId, title: a.title, status: a.status, name: user.role === "EMPLOYER" ? a.user.name : a.employerJob?.employer.businessName ?? "", conversationId: a.conversation?.id ?? null, last: a.conversation?.messages[0]?.text ?? "", updatedAt: a.conversation?.updatedAt.toISOString() ?? "", unread: a.conversation?._count.messages ?? 0 }));
      items.sort((a,b) => b.updatedAt.localeCompare(a.updatedAt));
      const privacy = await prisma.user.findUnique({where:{id:user.id},select:{chatPresenceVisible:true}});
      return json({ actorId: user.id, items, presenceVisible: privacy?.chatPresenceVisible ?? false });
    }
    if (!uuid.safeParse(id).success) return reply("INVALID_DATA",400);
    const c = await prisma.vexaConversation.findFirst({ where: { id, application: scope(user) }, select: { id: true, application: { select } } });
    if (!c) return reply("NOT_FOUND",404);
    const peer = other(user,c.application); if (!peer) return reply("NOT_FOUND",404);
    const before = request.nextUrl.searchParams.get("before");
    let earlier: Prisma.VexaMessageWhereInput = {};
    if (before) {
      if (!uuid.safeParse(before).success) return reply("INVALID_DATA",400);
      const cursor = await prisma.vexaMessage.findFirst({ where: { id: before, conversationId: id }, select: { id: true, createdAt: true } });
      if (!cursor) return reply("NOT_FOUND",404);
      earlier = { OR: [{ createdAt: { lt: cursor.createdAt } }, { createdAt: cursor.createdAt, id: { lt: cursor.id } }] };
    }
    const [blocks, rows] = await Promise.all([blocked(prisma,user.id,peer), prisma.vexaMessage.findMany({ where: { conversationId: id, ...earlier }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 101, select: { id: true, senderId: true, text: true, createdAt: true, readAt: true, deliveredAt: true } })]);
    const presence = !blocks.length && allowed.includes(c.application.status) ? await prisma.user.findFirst({where:{id:peer,chatPresenceVisible:true,isActive:true},select:{chatLastSeenAt:true}}) : null;
    return json({ lastSeen:presence?.chatLastSeenAt ?? null, actorId: user.id, id, peerId: peer, name: user.role === "EMPLOYER" ? c.application.user.name : c.application.employerJob?.employer.businessName, title: c.application.title, canSend: allowed.includes(c.application.status) && !blocks.length, blockedByMe: blocks.some(b=>b.blockerId===user.id), messages: rows.slice(0,100).reverse(), hasMore: rows.length > 100 });
  } catch { return reply("SERVER_ERROR",500); }
}
export async function POST(request: NextRequest) {
  if (!sameOrigin(request) || !request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) return reply("FORBIDDEN",403);
  if (Number(request.headers.get("content-length") || 0)>50000) return reply("INVALID_DATA",413);
  const raw = await request.text().catch(()=>""); if (Buffer.byteLength(raw)>50000) return reply("INVALID_DATA",413);
  let input: unknown; try { input=JSON.parse(raw); } catch { return reply("INVALID_DATA",400); }
  const parsed=schema.safeParse(input); if(!parsed.success)return reply("INVALID_DATA",400); const b=parsed.data;
  try { return await prisma.$transaction(async tx => {
    const user=await actor(request,tx); if(!user)return reply("UNAUTHENTICATED",401); if(!eligible(user))return reply("FORBIDDEN",403); if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);
    if(b.action==="presence") {
      await tx.user.update({where:{id:user.id},data:{chatPresenceVisible:b.visible,chatLastSeenAt:b.visible?new Date():null}});
      return reply("OK");
    }
    if(b.action==="open") {
      const app=await tx.jobApplication.findFirst({ where:{ AND:[scope(user),{ userId:b.seekerId, jobId:b.jobId }] },select:{...select, conversation:{select:{id:true}}} });
      if(!app)return reply("NOT_FOUND",404);
      if(app.conversation)return json({id:app.conversation.id});
      const peer=other(user,app); if(!peer||!allowed.includes(app.status)||(await blocked(tx,user.id,peer)).length)return reply("CHAT_CLOSED",403);
      const c=await tx.vexaConversation.create({data:{seekerId:app.userId,jobId:app.jobId},select:{id:true}});await notify(tx,[user.id,peer]);return json(c,201);
    }
    const c=await tx.vexaConversation.findFirst({where:{id:b.conversationId,application:scope(user)},select:{id:true,application:{select}}});if(!c)return reply("NOT_FOUND",404);
    const peer=other(user,c.application);if(!peer)return reply("NOT_FOUND",404);
    if(b.action==="typing") {
      if(!allowed.includes(c.application.status)||(await blocked(tx,user.id,peer)).length)return reply("CHAT_CLOSED",403);
      await notify(tx,[peer],{kind:"typing",id:c.id});return reply("OK");
    }
    if(b.action==="send"){
      const existing=await tx.vexaMessage.findUnique({where:{conversationId_senderId_clientId:{conversationId:c.id,senderId:user.id,clientId:b.clientId}},select:{id:true}});if(existing)return json(existing);
      if(!allowed.includes(c.application.status)||(await blocked(tx,user.id,peer)).length)return reply("CHAT_CLOSED",403);
      const now=new Date();const count=await tx.vexaMessage.count({where:{senderId:user.id,createdAt:{gte:new Date(now.getTime()-60000)}}});if(count>=30)return reply("RATE_LIMIT",429);
      const daily=await tx.vexaMessage.count({where:{senderId:user.id,createdAt:{gte:new Date(now.getTime()-86400000)}}});if(daily>=500)return reply("RATE_LIMIT",429);
      const message=await tx.vexaMessage.create({data:{conversationId:c.id,senderId:user.id,clientId:b.clientId,text:b.text},select:{id:true}});await tx.vexaConversation.update({where:{id:c.id},data:{updatedAt:now}});await notify(tx,[user.id,peer]);return json(message,201);
    }
    if(b.action==="read" || b.action==="delivered") {
      const now=new Date();
      const delivered=await tx.vexaMessage.updateMany({where:{conversationId:c.id,id:{in:b.ids},senderId:{not:user.id},deliveredAt:null},data:{deliveredAt:now}});
      const read=b.action==="read"?await tx.vexaMessage.updateMany({where:{conversationId:c.id,id:{in:b.ids},senderId:{not:user.id},readAt:null},data:{readAt:now}}):{count:0};
      if(delivered.count||read.count)await notify(tx,[user.id,peer]);
      return reply("OK");
    }
    else if(b.action==="block") {
      await tx.vexaChatBlock.upsert({where:{blockerId_blockedId:{blockerId:user.id,blockedId:peer}},create:{blockerId:user.id,blockedId:peer},update:{}});
      await tx.vexaFollow.deleteMany({where:{OR:[{followerId:user.id,targetId:peer},{followerId:peer,targetId:user.id}]}});
      await tx.vexaFriend.deleteMany({where:{pairKey:[user.id,peer].sort().join(":")}});
    }
    else if(b.action==="unblock")await tx.vexaChatBlock.deleteMany({where:{blockerId:user.id,blockedId:peer}});
    else if(b.action==="report")await tx.vexaChatReport.upsert({where:{conversationId_reporterId:{conversationId:c.id,reporterId:user.id}},create:{conversationId:c.id,reporterId:user.id,reason:b.reason},update:{}});
    if(b.action==="block"||b.action==="unblock")await notify(tx,[user.id,peer]);
    return reply("OK");
  },{isolationLevel:"Serializable"}); } catch(e) {return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
