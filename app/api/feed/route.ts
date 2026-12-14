import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import sharp from "sharp";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";

const uuid = z.string().uuid();
const eligible: Prisma.UserWhereInput = {isActive:true, OR:[{role:"JOB_SEEKER"},{role:"EMPLOYER",emailVerified:true,phoneVerified:true,employerProfile:{verificationStatus:"VERIFIED"}}]};
const unblocked = (me:string):Prisma.UserWhereInput => ({chatBlocksMade:{none:{blockedId:me}},chatBlocksReceived:{none:{blockerId:me}}});
const member = (me:string):Prisma.UserWhereInput => ({AND:[eligible,unblocked(me)]});
const friends = (me:string):Prisma.UserWhereInput => ({OR:[{socialFriendsSent:{some:{recipientId:me,accepted:true}}},{socialFriendsReceived:{some:{requesterId:me,accepted:true}}}]});
const network = (me:string):Prisma.UserWhereInput => ({OR:[friends(me),{socialFollowers:{some:{followerId:me,accepted:true}}}]});
function visible(me:string):Prisma.VexaPostWhereInput {
  return {OR:[{authorId:me},{AND:[{author:member(me)},{OR:[{audience:"FRIENDS",author:friends(me)},{audience:"PUBLIC",author:{OR:[{socialDiscoverable:true,socialPrivate:false},network(me)]}}]}]}]};
}
const person = {id:true,name:true,role:true,employerProfile:{select:{businessName:true}}} satisfies Prisma.UserSelect;
function name(u:{name:string;role:string;employerProfile:{businessName:string}|null}) {return u.role==="EMPLOYER"?u.employerProfile?.businessName??"نشاط تجاري":u.name;}
const json = (data:unknown,status=200)=>NextResponse.json(data,{status,headers:privateHeaders});
const audience=z.enum(["PUBLIC","FRIENDS","ONLY_ME"]);
const reaction=z.enum(["LIKE","SUPPORT","CELEBRATE"]);
const base={actorId:uuid}; const post={...base,postId:uuid};
const schema=z.discriminatedUnion("action",[
  z.object({...base,action:z.literal("create"),text:z.string().trim().max(3000),audience,image:z.string().max(7_000_000).optional()}).strict(),
  z.object({...post,action:z.literal("edit"),text:z.string().trim().max(3000),audience}).strict(),
  z.object({...post,action:z.literal("delete")}).strict(),
  z.object({...post,action:z.literal("react"),kind:reaction.nullable()}).strict(),
  z.object({...post,action:z.literal("save"),saved:z.boolean()}).strict(),
  z.object({...post,action:z.literal("comment"),text:z.string().trim().min(1).max(1000),parentId:uuid.optional()}).strict(),
  z.object({...post,action:z.literal("deleteComment"),commentId:uuid}).strict(),
  z.object({...post,action:z.literal("report"),reason:z.string().trim().min(5).max(500)}).strict(),
]);
function commentScope(me:string):Prisma.VexaPostCommentWhereInput {return {user:member(me),OR:[{parentId:null},{parent:{user:member(me)}}]};}
async function loadPosts(db:Prisma.TransactionClient,me:string,where:Prisma.VexaPostWhereInput,offset:number,take:number){
  const rows=await db.vexaPost.findMany({where,skip:offset,take:take+1,orderBy:[{createdAt:"desc"},{id:"desc"}],select:{id:true,authorId:true,text:true,audience:true,createdAt:true,updatedAt:true,author:{select:person},reactions:{where:{userId:me},select:{kind:true}},saves:{where:{userId:me},select:{userId:true}},_count:{select:{comments:{where:commentScope(me)},reactions:{where:{user:member(me)}}}}}});
  const ids=rows.slice(0,take).map(p=>p.id);
  const images=await db.vexaPost.findMany({where:{id:{in:ids},image:{not:null}},select:{id:true}});
  const withImage=new Set(images.map(p=>p.id));
  const counts=await db.vexaPostReaction.groupBy({by:["postId","kind"],where:{postId:{in:ids},user:member(me)},_count:{_all:true}});
  const items=rows.slice(0,take).map(p=>({id:p.id,authorId:p.authorId,name:name(p.author),role:p.author.role,text:p.text,audience:p.audience,createdAt:p.createdAt,updatedAt:p.updatedAt,hasImage:withImage.has(p.id),hasVideo:false,reaction:p.reactions[0]?.kind??null,saved:!!p.saves.length,comments:p._count.comments,reactions:p._count.reactions,reactionCounts:counts.filter(c=>c.postId===p.id).map(c=>({kind:c.kind,count:c._count._all}))}));
  return {items,hasMore:rows.length>take};
}
export async function GET(request:NextRequest){
 try{return await prisma.$transaction(async db=>{
  const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);
  const me=await db.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true,name:true,role:true,socialDiscoverable:true,socialPrivate:true}});if(!me)return reply("FORBIDDEN",403);
  const id=request.nextUrl.searchParams.get("id"),authorId=request.nextUrl.searchParams.get("author");
  if((id&&!uuid.safeParse(id).success)||(authorId&&!uuid.safeParse(authorId).success))return reply("INVALID_DATA",400);
  const page=Math.max(0,Math.min(1000,Number.parseInt(request.nextUrl.searchParams.get("page")||"0",10)||0));
  const mode=z.enum(["network","discover","saved","mine"]).safeParse(request.nextUrl.searchParams.get("mode")||"network");if(!mode.success)return reply("INVALID_DATA",400);
  if(request.nextUrl.searchParams.get("media")==="video"||request.nextUrl.searchParams.get("reels")==="1")return reply("NOT_FOUND",404);
  if(id){const p=await db.vexaPost.findFirst({where:{AND:[visible(me.id),{id}]},select:{id:true,authorId:true}});if(!p)return reply("NOT_FOUND",404);
    if(request.nextUrl.searchParams.get("media")==="image"){
      const media=await db.vexaPost.findUnique({where:{id},select:{image:true}});if(!media?.image)return reply("NOT_FOUND",404);
      return new NextResponse(new Uint8Array(media.image),{headers:{...privateHeaders,"Content-Type":"image/webp","Content-Disposition":"inline"}});
    }
    if(request.nextUrl.searchParams.get("comments")==="1"){
      const rows=await db.vexaPostComment.findMany({where:{AND:[{postId:id},commentScope(me.id)]},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:page*30,take:31,select:{id:true,userId:true,parentId:true,text:true,createdAt:true,user:{select:person},parent:{select:{user:{select:person}}}}});
      return json({actorId:me.id,items:rows.slice(0,30).map(c=>({id:c.id,userId:c.userId,name:name(c.user),parentId:c.parentId,replyTo:c.parent?name(c.parent.user):null,text:c.text,createdAt:c.createdAt,canDelete:c.userId===me.id||p.authorId===me.id})),hasMore:rows.length>30});
    }
  }
  // Exclude video-only records from the feed without removing them from storage.
  const scope:Prisma.VexaPostWhereInput[]=[visible(me.id),{OR:[{video:null},{image:{not:null}},{text:{not:""}}]}];
  if(id)scope.push({id});else if(authorId)scope.push({authorId});else if(mode.data==="network")scope.push({OR:[{authorId:me.id},{author:network(me.id)}]});else if(mode.data==="saved")scope.push({saves:{some:{userId:me.id}}});else if(mode.data==="mine")scope.push({authorId:me.id});
  const q=(request.nextUrl.searchParams.get("q")||"").trim().slice(0,100);
  if(!id&&q)scope.push({text:{contains:q,mode:"insensitive"}});
  const data=await loadPosts(db,me.id,{AND:scope},id?0:page*20,id?1:20);
  return json({me,...data});
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("FEED_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}
}
async function readBody(request:NextRequest){const max=8_500_000;if(Number(request.headers.get("content-length")||0)>max||!request.body)return null;const reader=request.body.getReader();const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}return Buffer.concat(chunks).toString("utf8");}
async function allowWrite(db:Prisma.TransactionClient,id:string,kind:string){
 const now=Date.now();const day=new Date(now-86400000);const hour=new Date(now-3600000);
 const used=await db.vexaFeedAction.count({where:{userId:id,createdAt:{gte:hour}}});if(used>=120)return false;
 if(kind==="create"&&await db.vexaFeedAction.count({where:{userId:id,kind,createdAt:{gte:day}}})>=20)return false;
 if(kind==="comment"&&await db.vexaFeedAction.count({where:{userId:id,kind,createdAt:{gte:hour}}})>=60)return false;
 await db.vexaFeedAction.deleteMany({where:{userId:id,createdAt:{lt:day}}});await db.vexaFeedAction.create({data:{userId:id,kind}});return true;
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{
  const session=await actor(request);if(!session)return reply("UNAUTHENTICATED",401);
  if(!await prisma.user.findFirst({where:{AND:[eligible,{id:session.id}]},select:{id:true}}))return reply("FORBIDDEN",403);
  const raw=await readBody(request);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}
  const parsed=schema.safeParse(value);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;if(b.actorId!==session.id)return reply("ACCOUNT_CHANGED",409);
  let image:Uint8Array|undefined;
  if(b.action==="create"&&b.image){
   const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.image);if(!m)return reply("INVALID_IMAGE",415);
   const bytes=Buffer.from(m[2],"base64");if(bytes.byteLength>5*1024*1024)return reply("INVALID_IMAGE",413);
   try{const pipe=sharp(bytes,{limitInputPixels:25_000_000,failOn:"error"});const meta=await pipe.metadata();if(meta.format!==m[1]||(meta.pages??1)>1)return reply("INVALID_IMAGE",415);const out=await pipe.rotate().resize(1440,1440,{fit:"inside",withoutEnlargement:true}).webp({quality:78}).toBuffer();if(out.byteLength>1024*1024)return reply("INVALID_IMAGE",413);image=new Uint8Array(out);}catch{return reply("INVALID_IMAGE",400);}
  }
  return await prisma.$transaction(async db=>{
   const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);
   if(!await db.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true}}))return reply("FORBIDDEN",403);
   if(b.action==="create"){
    if(!b.text&&!image)return reply("INVALID_DATA",400);if(user.role==="EMPLOYER"&&b.audience==="FRIENDS")return reply("INVALID_DATA",400);
    if(!await allowWrite(db,user.id,"create"))return reply("RATE_LIMIT",429);
    const p=await db.vexaPost.create({data:{authorId:user.id,text:b.text,audience:b.audience,...(image?{image:new Uint8Array(image)}:{})},select:{id:true}});return json(p,201);
   }
   // Owners may always remove their saves, even when the post is no longer visible.
   if(b.action==="save"&&!b.saved){await db.vexaPostSave.deleteMany({where:{postId:b.postId,userId:user.id}});return reply("OK");}
   const p=await db.vexaPost.findFirst({where:{AND:[visible(user.id),{id:b.postId}]},select:{id:true,authorId:true}});if(!p)return reply("NOT_FOUND",404);
   if(b.action==="edit"||b.action==="delete"){
    if(p.authorId!==user.id)return reply("FORBIDDEN",403);
    if(b.action==="delete"){await db.vexaPost.delete({where:{id:p.id}});return reply("OK");}
    if(!b.text&&!await db.vexaPost.findFirst({where:{id:p.id,OR:[{image:{not:null}},{video:{not:null}}]},select:{id:true}}))return reply("INVALID_DATA",400);
    if(user.role==="EMPLOYER"&&b.audience==="FRIENDS")return reply("INVALID_DATA",400);
    if(!await allowWrite(db,user.id,"edit"))return reply("RATE_LIMIT",429);
    await db.vexaPost.update({where:{id:p.id},data:{text:b.text,audience:b.audience}});return reply("OK");
   }
   if(b.action==="deleteComment"){
    await db.vexaPostComment.deleteMany({where:{id:b.commentId,postId:p.id,...(p.authorId===user.id?{}:{userId:user.id})}});return reply("OK");
   }
   if(b.action==="react"&&b.kind===null){await db.vexaPostReaction.deleteMany({where:{postId:p.id,userId:user.id}});return reply("OK");}
   if(b.action==="report"&&p.authorId===user.id)return reply("INVALID_DATA",400);
   if(!await allowWrite(db,user.id,b.action))return reply("RATE_LIMIT",429);
   if(b.action==="react"&&b.kind){
    const where={postId_userId:{postId:p.id,userId:user.id}};
    const previous=await db.vexaPostReaction.findUnique({where,select:{kind:true}});
    await db.vexaPostReaction.upsert({where,create:{postId:p.id,userId:user.id,kind:b.kind},update:{kind:b.kind}});
    if(p.authorId!==user.id&&previous?.kind!==b.kind)await db.vexaNotification.create({data:{
      userId:p.authorId,type:"REACTION",title:"تفاعل جديد على منشورك",link:`/feed?id=${p.id}`,
    }});
   }
   else if(b.action==="save"){await db.vexaPostSave.upsert({where:{postId_userId:{postId:p.id,userId:user.id}},create:{postId:p.id,userId:user.id},update:{}});}
   else if(b.action==="comment"){
    if(b.parentId&&!await db.vexaPostComment.findFirst({where:{id:b.parentId,postId:p.id,parentId:null,user:member(user.id)},select:{id:true}}))return reply("NOT_FOUND",404);
    await db.vexaPostComment.create({data:{postId:p.id,userId:user.id,text:b.text,parentId:b.parentId??null}});
    if(p.authorId!==user.id)await db.vexaNotification.create({data:{
      userId:p.authorId,type:"COMMENT",title:"تعليق جديد على منشورك",link:`/feed?id=${p.id}`,
    }});
   }else if(b.action==="report"){await db.vexaPostReport.upsert({where:{postId_userId:{postId:p.id,userId:user.id}},create:{postId:p.id,userId:user.id,reason:b.reason},update:{}});}
   return reply("OK");
  },{isolationLevel:"Serializable"});
 }catch(e){console.error("FEED_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
