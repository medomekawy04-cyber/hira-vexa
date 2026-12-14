import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import sharp from "sharp";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import { MAX_SHORT_VIDEO_BYTES, validShortMp4 } from "../../../lib/vexa-mp4";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";

const uuid=z.string().uuid();
const audience=z.enum(["PUBLIC","FRIENDS","CLOSE_FRIENDS","ONLY_ME"]);
const color=z.enum(["BLUE","NAVY","SLATE","PURPLE","TEAL"]);
const eligible:Prisma.UserWhereInput={isActive:true,OR:[{role:"JOB_SEEKER"},{role:"EMPLOYER",emailVerified:true,phoneVerified:true,employerProfile:{verificationStatus:"VERIFIED"}}]};
const unblocked=(me:string):Prisma.UserWhereInput=>({chatBlocksMade:{none:{blockedId:me}},chatBlocksReceived:{none:{blockerId:me}}});
const member=(me:string):Prisma.UserWhereInput=>({AND:[eligible,unblocked(me)]});
const friends=(me:string):Prisma.UserWhereInput=>({OR:[{socialFriendsSent:{some:{recipientId:me,accepted:true}}},{socialFriendsReceived:{some:{requesterId:me,accepted:true}}}]});
const network=(me:string):Prisma.UserWhereInput=>({OR:[friends(me),{socialFollowers:{some:{followerId:me,accepted:true}}}]});
function visible(me:string):Prisma.VexaStoryWhereInput{return {expiresAt:{gt:new Date()},OR:[{authorId:me},{AND:[{author:member(me)},{OR:[{audience:"FRIENDS",author:friends(me)},{audience:"CLOSE_FRIENDS",author:{AND:[friends(me),{storyCloseFriends:{some:{friendId:me}}}]}},{audience:"PUBLIC",author:{OR:[{socialDiscoverable:true,socialPrivate:false},network(me)]}}]}]}]};}
const person={id:true,name:true,role:true,employerProfile:{select:{businessName:true}}} satisfies Prisma.UserSelect;
const name=(u:{name:string;role:string;employerProfile:{businessName:string}|null})=>u.role==="EMPLOYER"?u.employerProfile?.businessName??"نشاط تجاري":u.name;
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:privateHeaders});
const base={actorId:uuid};const story={...base,storyId:uuid};
const schema=z.discriminatedUnion("action",[
 z.object({...base,action:z.literal("create"),text:z.string().trim().max(500),audience,color,image:z.string().max(7_000_000).optional(),video:z.string().max(8_400_000).optional()}).strict(),
 z.object({...story,action:z.literal("delete")}).strict(),
 z.object({...story,action:z.literal("view")}).strict(),
 z.object({...story,action:z.literal("like"),liked:z.boolean()}).strict(),
 z.object({...story,action:z.literal("save"),saved:z.boolean()}).strict(),
 z.object({...story,action:z.literal("reply"),text:z.string().trim().min(1).max(500)}).strict(),
 z.object({...story,action:z.literal("deleteReply"),replyId:uuid}).strict(),
 z.object({...story,action:z.literal("report"),reason:z.string().trim().min(5).max(500)}).strict(),
 z.object({...base,action:z.literal("closeFriend"),friendId:uuid,enabled:z.boolean()}).strict(),
]);

function videoResponse(video: Uint8Array, range: string | null) {
 const size = video.byteLength;
 const headers = { ...privateHeaders, "Content-Type": "video/mp4", "Accept-Ranges": "bytes", "Content-Disposition": "inline" };
 if (!range) return new NextResponse(new Uint8Array(video), { headers: { ...headers, "Content-Length": String(size) } });

 const match = /^bytes=(\d{0,15})-(\d{0,15})$/.exec(range);
 const start = match?.[1] ? Number(match[1]) : Math.max(0, size - Number(match?.[2]));
 const end = match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
 if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(start) || start > end) {
  return new NextResponse(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${size}` } });
 }
 return new NextResponse(new Uint8Array(video.subarray(start, end + 1)), {
  status: 206,
  headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${size}`, "Content-Length": String(end - start + 1) },
 });
}

export async function GET(request:NextRequest){try{return await prisma.$transaction(async db=>{
 const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);
 const me=await db.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true,role:true,socialPrivate:true,socialDiscoverable:true}});if(!me)return reply("FORBIDDEN",403);
 const id=request.nextUrl.searchParams.get("id");if(id&&!uuid.safeParse(id).success)return reply("INVALID_DATA",400);
 const page=Math.max(0,Math.min(1000,Number.parseInt(request.nextUrl.searchParams.get("page")||"0",10)||0));
 if(request.nextUrl.searchParams.get("close")==="1"){
  const rows=await db.user.findMany({where:{AND:[member(me.id),friends(me.id)]},orderBy:[{name:"asc"},{id:"asc"}],skip:page*50,take:51,select:{...person,storyCloseMemberships:{where:{ownerId:me.id},select:{ownerId:true}}}});
  return json({actorId:me.id,items:rows.slice(0,50).map(r=>({id:r.id,name:name(r),enabled:!!r.storyCloseMemberships.length})),hasMore:rows.length>50});
 }
 if(id){const item=await db.vexaStory.findFirst({where:{AND:[visible(me.id),{id}]},select:{id:true,authorId:true}});if(!item)return reply("NOT_FOUND",404);
  if(request.nextUrl.searchParams.get("media")==="video"){
   const row=await db.vexaStory.findUnique({where:{id},select:{video:true}});
   return row?.video ? videoResponse(row.video,request.headers.get("range")) : reply("NOT_FOUND",404);
  }
  if(request.nextUrl.searchParams.get("media")==="image"){
   const row=await db.vexaStory.findUnique({where:{id},select:{image:true}});if(!row?.image)return reply("NOT_FOUND",404);
   return new NextResponse(new Uint8Array(row.image),{headers:{...privateHeaders,"Content-Type":"image/webp","Content-Disposition":"inline"}});
  }
  if(request.nextUrl.searchParams.get("replies")==="1"){
   const rows=await db.vexaStoryReply.findMany({where:{storyId:id,user:member(me.id),...(item.authorId===me.id?{}:{userId:me.id})},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:page*30,take:31,select:{id:true,userId:true,text:true,createdAt:true,user:{select:person}}});
   return json({actorId:me.id,items:rows.slice(0,30).map(r=>({id:r.id,name:name(r.user),text:r.text,createdAt:r.createdAt})),hasMore:rows.length>30});
  }
  if(request.nextUrl.searchParams.get("views")==="1"){
   if(item.authorId!==me.id)return reply("FORBIDDEN",403);
   const rows=await db.vexaStoryView.findMany({where:{storyId:id,user:member(me.id)},orderBy:[{viewedAt:"desc"},{userId:"asc"}],skip:page*50,take:51,select:{userId:true,viewedAt:true,liked:true,user:{select:person}}});
   return json({actorId:me.id,items:rows.slice(0,50).map(v=>({id:v.userId,name:name(v.user),liked:v.liked,viewedAt:v.viewedAt})),hasMore:rows.length>50});
  }
 }
 const rows=await db.vexaStory.findMany({where:{AND:[visible(me.id),...(id?[{id}]:request.nextUrl.searchParams.get("saved")==="1"?[{saves:{some:{userId:me.id}}}]:[])]},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:id?0:page*40,take:id?1:41,select:{id:true,authorId:true,text:true,color:true,audience:true,createdAt:true,expiresAt:true,author:{select:person},views:{where:{userId:me.id},select:{liked:true}},saves:{where:{userId:me.id},select:{userId:true}},_count:{select:{views:{where:{user:member(me.id)}}}}}});
 const selected=rows.slice(0,id?1:40);
 const ids=selected.map(r=>r.id);
 const [images,videos]=await Promise.all([
  db.vexaStory.findMany({where:{id:{in:ids},image:{not:null}},select:{id:true}}),
  db.vexaStory.findMany({where:{id:{in:ids},video:{not:null}},select:{id:true}}),
 ]);
 const imageIds=new Set(images.map(r=>r.id));
 const videoIds=new Set(videos.map(r=>r.id));
 return json({me,items:selected.map(r=>({id:r.id,authorId:r.authorId,name:name(r.author),role:r.author.role,text:r.text,color:r.color,audience:r.authorId===me.id?r.audience:null,createdAt:r.createdAt,expiresAt:r.expiresAt,hasImage:imageIds.has(r.id),hasVideo:videoIds.has(r.id),seen:!!r.views.length,liked:r.views[0]?.liked??false,saved:r.saves.length>0,views:r.authorId===me.id?r._count.views:null})),hasMore:!id&&rows.length>40});
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("STORY_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}}
async function readBody(request:NextRequest){const max=8_500_000;if(Number(request.headers.get("content-length")||0)>max||!request.body)return null;const reader=request.body.getReader();const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}return Buffer.concat(chunks).toString("utf8");}
async function rate(db:Prisma.TransactionClient,id:string,kind:string){const day=new Date(Date.now()-86400000);const limit=kind==="story_create"?10:kind==="story_reply"?60:300;if(await db.vexaStoryAction.count({where:{userId:id,kind,createdAt:{gte:day}}})>=limit)return false;await db.vexaStoryAction.deleteMany({where:{userId:id,kind,createdAt:{lt:day}}});await db.vexaStoryAction.create({data:{userId:id,kind}});return true;}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{const session=await actor(request);if(!session)return reply("UNAUTHENTICATED",401);if(!await prisma.user.findFirst({where:{AND:[eligible,{id:session.id}]},select:{id:true}}))return reply("FORBIDDEN",403);
 const raw=await readBody(request);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}const parsed=schema.safeParse(value);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;if(b.actorId!==session.id)return reply("ACCOUNT_CHANGED",409);
 let image:Uint8Array|undefined;
 let video:Uint8Array|undefined;
 if(b.action==="create"&&b.video){
  if(b.image)return reply("INVALID_DATA",400);
  const encoded=/^data:video\/mp4;base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.video);
  if(!encoded)return reply("INVALID_VIDEO",415);
  const bytes=Buffer.from(encoded[1],"base64");
  if(bytes.length>MAX_SHORT_VIDEO_BYTES||!validShortMp4(bytes))return reply("INVALID_VIDEO",400);
  video=new Uint8Array(bytes);
 }
 if(b.action==="create"&&b.image){const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(b.image);if(!m)return reply("INVALID_IMAGE",415);const bytes=Buffer.from(m[2],"base64");if(bytes.byteLength>5*1024*1024)return reply("INVALID_IMAGE",413);try{const pipe=sharp(bytes,{limitInputPixels:25_000_000,failOn:"error"});const meta=await pipe.metadata();if(meta.format!==m[1]||(meta.pages??1)>1)return reply("INVALID_IMAGE",415);const out=await pipe.rotate().resize(1080,1920,{fit:"inside",withoutEnlargement:true}).webp({quality:78}).toBuffer();if(out.byteLength>1024*1024)return reply("INVALID_IMAGE",413);image=new Uint8Array(out);}catch{return reply("INVALID_IMAGE",400);}}
 return await prisma.$transaction(async db=>{
  const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);if(!await db.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true}}))return reply("FORBIDDEN",403);
  if(b.action==="create"){
   if(!b.text&&!image&&!video)return reply("INVALID_DATA",400);if(user.role==="EMPLOYER"&&(b.audience==="FRIENDS"||b.audience==="CLOSE_FRIENDS"))return reply("INVALID_DATA",400);if(!await rate(db,user.id,"story_create"))return reply("RATE_LIMIT",429);
   const row=await db.vexaStory.create({data:{authorId:user.id,text:b.text,color:b.color,audience:b.audience,expiresAt:new Date(Date.now()+86400000),...(image?{image:new Uint8Array(image)}:{}),...(video?{video:new Uint8Array(video)}:{})},select:{id:true}});return json(row,201);
  }
  if(b.action==="closeFriend"){
   if(!b.enabled){await db.vexaCloseFriend.deleteMany({where:{ownerId:user.id,friendId:b.friendId}});return reply("OK");}
   if(user.role!=="JOB_SEEKER"||b.friendId===user.id||!await db.user.findFirst({where:{AND:[member(user.id),friends(user.id),{id:b.friendId,role:"JOB_SEEKER"}]},select:{id:true}}))return reply("NOT_FOUND",404);
   if(!await rate(db,user.id,"story_close"))return reply("RATE_LIMIT",429);
   await db.vexaCloseFriend.upsert({where:{ownerId_friendId:{ownerId:user.id,friendId:b.friendId}},create:{ownerId:user.id,friendId:b.friendId},update:{}});return reply("OK");
  }
  if(b.action==="delete"){const deleted=await db.vexaStory.deleteMany({where:{id:b.storyId,authorId:user.id}});return deleted.count?reply("OK"):reply("NOT_FOUND",404);}
  const item=await db.vexaStory.findFirst({where:{AND:[visible(user.id),{id:b.storyId}]},select:{id:true,authorId:true}});if(!item)return reply("NOT_FOUND",404);
  if(b.action==="save"){
   if(b.saved){if(!await rate(db,user.id,"story_interact"))return reply("RATE_LIMIT",429);await db.vexaStorySave.upsert({where:{storyId_userId:{storyId:item.id,userId:user.id}},create:{storyId:item.id,userId:user.id},update:{}});}else await db.vexaStorySave.deleteMany({where:{storyId:item.id,userId:user.id}});
   return reply("OK");
  }
  if(b.action==="deleteReply"){const deleted=await db.vexaStoryReply.deleteMany({where:{id:b.replyId,storyId:item.id,...(item.authorId===user.id?{}:{userId:user.id})}});return deleted.count?reply("OK"):reply("NOT_FOUND",404);}
  if(b.action==="reply"){if(item.authorId===user.id)return reply("INVALID_DATA",400);if(!await rate(db,user.id,"story_reply"))return reply("RATE_LIMIT",429);await db.vexaStoryReply.create({data:{storyId:item.id,userId:user.id,text:b.text}});return reply("OK");}
  if(item.authorId===user.id)return b.action==="view"?reply("OK"):reply("INVALID_DATA",400);
  if(b.action==="view"){if(await db.vexaStoryView.findUnique({where:{storyId_userId:{storyId:item.id,userId:user.id}},select:{storyId:true}}))return reply("OK");if(!await rate(db,user.id,"story_view"))return reply("RATE_LIMIT",429);await db.vexaStoryView.upsert({where:{storyId_userId:{storyId:item.id,userId:user.id}},create:{storyId:item.id,userId:user.id},update:{}});return reply("OK");}
  if(!await rate(db,user.id,"story_interact"))return reply("RATE_LIMIT",429);
  if(b.action==="like"){await db.vexaStoryView.upsert({where:{storyId_userId:{storyId:item.id,userId:user.id}},create:{storyId:item.id,userId:user.id,liked:b.liked},update:{liked:b.liked}});}
  else if(b.action==="report"){await db.vexaStoryReport.upsert({where:{storyId_userId:{storyId:item.id,userId:user.id}},create:{storyId:item.id,userId:user.id,reason:b.reason},update:{}});}
  return reply("OK");
 },{isolationLevel:"Serializable"});}catch(e){console.error("STORY_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
