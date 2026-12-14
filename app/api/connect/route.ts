import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";

const eligible: Prisma.UserWhereInput = { isActive: true, OR: [ { role: "JOB_SEEKER" }, { role: "EMPLOYER", emailVerified: true, phoneVerified: true, employerProfile: { verificationStatus: "VERIFIED" } } ] };
const uuid = z.string().uuid();
const modes = z.enum(["discover","friends","following","followers","requests","blocked"]);
const actions = z.enum(["follow","unfollow","acceptFollow","rejectFollow","removeFollower","friend","acceptFriend","rejectFriend","removeFriend","block","unblock","report"]);
const input = z.discriminatedUnion("kind", [
  z.object({kind:z.literal("settings"),actorId:uuid,discoverable:z.boolean(),privateProfile:z.boolean()}).strict(),
  z.object({kind:z.literal("relationship"),actorId:uuid,targetId:uuid,action:actions,reason:z.string().trim().min(5).max(500).optional()}).strict(),
]);
function noBlocks(me:string):Prisma.UserWhereInput {return {chatBlocksMade:{none:{blockedId:me}},chatBlocksReceived:{none:{blockerId:me}}};}
function pair(a:string,b:string){return [a,b].sort().join(":");}
function json(data:unknown){return NextResponse.json(data,{headers:privateHeaders});}
function relation(me:string):Prisma.UserWhereInput {return {OR:[{socialFollowers:{some:{followerId:me}}},{socialFollowing:{some:{targetId:me}}},{socialFriendsSent:{some:{recipientId:me}}},{socialFriendsReceived:{some:{requesterId:me}}}]};}
export async function GET(request:NextRequest){try{
  const user=await actor(request); if(!user)return reply("UNAUTHENTICATED",401);
  const me=await prisma.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true,role:true,socialDiscoverable:true,socialPrivate:true,profile:{select:{governorate:true,category:true}}}});
  if(!me)return reply("FORBIDDEN",403);
  const parsed=modes.safeParse(request.nextUrl.searchParams.get("mode")||"discover");if(!parsed.success)return reply("INVALID_DATA",400);
  const mode=parsed.data;const q=(request.nextUrl.searchParams.get("q")||"").trim().slice(0,100);
  const otherId=request.nextUrl.searchParams.get("id");if(otherId&&!uuid.safeParse(otherId).success)return reply("INVALID_DATA",400);
  const scope:Prisma.UserWhereInput[]=[eligible,{id:{not:me.id}}];
  if(mode==="blocked")scope.push({chatBlocksReceived:{some:{blockerId:me.id}}});else scope.push(noBlocks(me.id));
  if(otherId){scope.push({id:otherId},{OR:[{socialDiscoverable:true},relation(me.id)]});}
  else if(mode==="discover")scope.push({socialDiscoverable:true});
  else if(mode==="friends")scope.push({OR:[{socialFriendsSent:{some:{recipientId:me.id,accepted:true}}},{socialFriendsReceived:{some:{requesterId:me.id,accepted:true}}}]});
  else if(mode==="following")scope.push({socialFollowers:{some:{followerId:me.id,...(request.nextUrl.searchParams.get("accepted")==="1"?{accepted:true}:{})}}});
  else if(mode==="followers")scope.push({socialFollowing:{some:{targetId:me.id,accepted:true}}});
  else if(mode==="requests")scope.push({OR:[{socialFollowing:{some:{targetId:me.id,accepted:false}}},{socialFriendsSent:{some:{recipientId:me.id,accepted:false}}},{socialFriendsReceived:{some:{requesterId:me.id,accepted:false}}}]});
  if(q)scope.push({OR:[{role:"JOB_SEEKER",name:{contains:q,mode:"insensitive"}},{role:"EMPLOYER",employerProfile:{businessName:{contains:q,mode:"insensitive"}}},{role:"JOB_SEEKER",socialPrivate:false,profile:{category:{contains:q,mode:"insensitive"}}},{role:"EMPLOYER",socialPrivate:false,employerProfile:{industry:{contains:q,mode:"insensitive"}}}]});
  const page=Math.max(0,Math.min(1000,Number.parseInt(request.nextUrl.searchParams.get("page")||"0",10)||0));
  const rows=await prisma.user.findMany({where:{AND:scope},orderBy:[{createdAt:"desc"},{id:"asc"}],skip:otherId?0:page*40,take:41,select:{id:true,name:true,role:true,socialDiscoverable:true,socialPrivate:true,publicProfile:{select:{showAvatar:true}},profile:{select:{category:true,governorate:true,qualification:true,experience:true}},employerProfile:{select:{businessName:true,industry:true,governorate:true,businessType:true}},socialFollowers:{where:{followerId:me.id},select:{accepted:true}},socialFollowing:{where:{targetId:me.id},select:{accepted:true}},socialFriendsSent:{where:{recipientId:me.id},select:{accepted:true}},socialFriendsReceived:{where:{requesterId:me.id},select:{accepted:true}},_count:{select:{socialFollowers:{where:{accepted:true}},socialFollowing:{where:{accepted:true}},socialFriendsSent:{where:{accepted:true}},socialFriendsReceived:{where:{accepted:true}}}}}});
  const items=rows.slice(0,40).map(r=>{
    const outgoing=r.socialFollowers[0];const incoming=r.socialFollowing[0];const sent=r.socialFriendsReceived[0];const received=r.socialFriendsSent[0];
    const friend=sent?.accepted||received?.accepted?"accepted":sent?"outgoing":received?"incoming":"none";
    const visible=mode!=="blocked"&&(!r.socialPrivate||outgoing?.accepted||friend==="accepted");
    const p=r.role==="EMPLOYER"?r.employerProfile:r.profile;
    return {id:r.id,name:r.role==="EMPLOYER"?r.employerProfile?.businessName??"نشاط تجاري":r.name,role:r.role,discoverable:r.socialDiscoverable,privateProfile:r.socialPrivate,showAvatar:Boolean(visible&&r.publicProfile?.showAvatar),category:visible?(r.role==="EMPLOYER"?r.employerProfile?.industry:r.profile?.category)??null:null,governorate:visible?p?.governorate??null:null,qualification:visible?r.profile?.qualification??null:null,experience:visible?r.profile?.experience??null:null,followers:visible?r._count.socialFollowers:null,following:visible?r._count.socialFollowing:null,friends:visible?r._count.socialFriendsSent+r._count.socialFriendsReceived:null,follow:outgoing?outgoing.accepted?"accepted":"pending":"none",incoming:incoming?incoming.accepted?"accepted":"pending":"none",friend,blocked:mode==="blocked"};
  });
  if(mode==="discover"&&!q&&!otherId){const score=(p:typeof items[number])=>Number(Boolean(p.governorate&&p.governorate===me.profile?.governorate))*2+Number(Boolean(p.category&&p.category===me.profile?.category));items.sort((a,b)=>score(b)-score(a));}
  const connected={AND:[eligible,noBlocks(me.id)]};
  const [followers,following,friendsSent,friendsReceived,followRequests,friendRequests]=await Promise.all([
    prisma.vexaFollow.count({where:{targetId:me.id,accepted:true,follower:connected}}),prisma.vexaFollow.count({where:{followerId:me.id,accepted:true,target:connected}}),prisma.vexaFriend.count({where:{requesterId:me.id,accepted:true,recipient:connected}}),prisma.vexaFriend.count({where:{recipientId:me.id,accepted:true,requester:connected}}),prisma.vexaFollow.count({where:{targetId:me.id,accepted:false,follower:connected}}),prisma.vexaFriend.count({where:{recipientId:me.id,accepted:false,requester:connected}}),
  ]);
  return json({me:{id:me.id,role:me.role,discoverable:me.socialDiscoverable,privateProfile:me.socialPrivate,followers,following,friends:friendsSent+friendsReceived,requests:followRequests+friendRequests},items,hasMore:rows.length>40});
}catch(e){console.error("CONNECT_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}}
export async function POST(request:NextRequest){
  if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
  if(Number(request.headers.get("content-length")||0)>12000)return reply("INVALID_DATA",413);
  const raw=await request.text().catch(()=>"");if(Buffer.byteLength(raw)>12000)return reply("INVALID_DATA",413);
  let data:unknown;try{data=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}
  const parsed=input.safeParse(data);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;
  try{return await prisma.$transaction(async tx=>{
    const user=await actor(request,tx);if(!user)return reply("UNAUTHENTICATED",401);if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);
    const me=await tx.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true,role:true,socialDiscoverable:true}});if(!me)return reply("FORBIDDEN",403);
    if(b.kind==="settings"){await tx.user.update({where:{id:me.id},data:{socialDiscoverable:b.discoverable,socialPrivate:b.privateProfile}});return reply("OK");}
    const id=b.targetId;if(id===me.id)return reply("INVALID_DATA",400);const key=pair(me.id,id);
    if(b.action==="unblock"){const removed=await tx.vexaChatBlock.deleteMany({where:{blockerId:me.id,blockedId:id}});if(removed.count)await tx.$queryRaw`SELECT pg_notify('vexa_chat_events', ${JSON.stringify({to:[me.id,id],kind:"changed"})})::text`;return reply("OK");}
    const target=await tx.user.findFirst({where:{AND:[eligible,{id},noBlocks(me.id),{OR:[{socialDiscoverable:true},relation(me.id)]}]},select:{id:true,role:true,socialPrivate:true,socialDiscoverable:true}});if(!target)return reply("NOT_FOUND",404);
    const both=[{followerId:me.id,targetId:id},{followerId:id,targetId:me.id}];
    if(b.action==="block"){await tx.vexaChatBlock.upsert({where:{blockerId_blockedId:{blockerId:me.id,blockedId:id}},create:{blockerId:me.id,blockedId:id},update:{}});await tx.vexaFollow.deleteMany({where:{OR:both}});await tx.vexaFriend.deleteMany({where:{pairKey:key}});await tx.$queryRaw`SELECT pg_notify('vexa_chat_events', ${JSON.stringify({to:[me.id,id],kind:"changed"})})::text`;return reply("OK");}
    if(await tx.vexaChatBlock.count({where:{OR:[{blockerId:me.id,blockedId:id},{blockerId:id,blockedId:me.id}]}}))return reply("NOT_FOUND",404);
    if(b.action==="report"){if(!b.reason)return reply("INVALID_DATA",400);await tx.vexaSocialReport.upsert({where:{reporterId_targetId:{reporterId:me.id,targetId:id}},create:{reporterId:me.id,targetId:id,reason:b.reason},update:{}});return reply("OK");}
    if(b.action==="follow"||b.action==="friend"){
      if(!me.socialDiscoverable||!target.socialDiscoverable)return reply("DISCOVERY_REQUIRED",403);
      const day=new Date(Date.now()-86400000);const used=await tx.vexaSocialAction.count({where:{userId:me.id,createdAt:{gte:day}}});if(used>=40)return reply("RATE_LIMIT",429);
      if(b.action==="follow"){
        if(await tx.vexaFollow.count({where:{followerId:me.id}})>=5000)return reply("RATE_LIMIT",429);
        const existing=await tx.vexaFollow.findUnique({where:{followerId_targetId:{followerId:me.id,targetId:id}}});if(existing)return reply("OK");
        await tx.vexaFollow.create({data:{followerId:me.id,targetId:id,accepted:!target.socialPrivate}});
      }else{
        if(me.role!=="JOB_SEEKER"||target.role!=="JOB_SEEKER")return reply("FORBIDDEN",403);
        if(await tx.vexaFriend.count({where:{OR:[{requesterId:me.id},{recipientId:me.id}]}})>=5000)return reply("RATE_LIMIT",429);
        const existing=await tx.vexaFriend.findUnique({where:{pairKey:key}});if(existing)return reply("OK");
        await tx.vexaFriend.create({data:{pairKey:key,requesterId:me.id,recipientId:id}});
      }
      await tx.vexaSocialAction.deleteMany({where:{userId:me.id,createdAt:{lt:day}}});await tx.vexaSocialAction.create({data:{userId:me.id}});return reply("OK");
    }
    if(b.action==="unfollow")await tx.vexaFollow.deleteMany({where:{followerId:me.id,targetId:id}});
    else if(b.action==="acceptFollow")await tx.vexaFollow.updateMany({where:{followerId:id,targetId:me.id,accepted:false},data:{accepted:true}});
    else if(b.action==="rejectFollow")await tx.vexaFollow.deleteMany({where:{followerId:id,targetId:me.id,accepted:false}});
    else if(b.action==="removeFollower")await tx.vexaFollow.deleteMany({where:{followerId:id,targetId:me.id}});
    else if(b.action==="acceptFriend")await tx.vexaFriend.updateMany({where:{pairKey:key,requesterId:id,recipientId:me.id,accepted:false},data:{accepted:true}});
    else if(b.action==="rejectFriend")await tx.vexaFriend.deleteMany({where:{pairKey:key,requesterId:id,recipientId:me.id,accepted:false}});
    else if(b.action==="removeFriend")await tx.vexaFriend.deleteMany({where:{pairKey:key,OR:[{requesterId:me.id},{recipientId:me.id}]}});
    return reply("OK");
  },{isolationLevel:"Serializable"});}catch(e){return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
