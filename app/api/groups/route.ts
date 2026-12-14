import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import sharp from "sharp";
import { Prisma } from "../../../generated/prisma/client";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";
const uuid=z.string().uuid();
const eligible:Prisma.UserWhereInput={isActive:true,OR:[{role:"JOB_SEEKER"},{role:"EMPLOYER",emailVerified:true,phoneVerified:true,employerProfile:{verificationStatus:"VERIFIED"}}]};
const person={id:true,name:true,role:true,employerProfile:{select:{businessName:true}}} satisfies Prisma.UserSelect;
function name(p:{name:string;role:string;employerProfile:{businessName:string}|null}){return p.role==="EMPLOYER"?p.employerProfile?.businessName??"نشاط تجاري":p.name;}
function member(me:string):Prisma.UserWhereInput{return {AND:[eligible,{chatBlocksMade:{none:{blockedId:me}},chatBlocksReceived:{none:{blockerId:me}}}]};}
function friend(me:string):Prisma.UserWhereInput{return {AND:[member(me),{OR:[{socialFriendsSent:{some:{recipientId:me,accepted:true}}},{socialFriendsReceived:{some:{requesterId:me,accepted:true}}}]}]};}
function json(data:unknown,status=200){return NextResponse.json(data,{status,headers:privateHeaders});}
const groupSelect={id:true,ownerId:true,name:true,description:true,category:true,governorate:true,rules:true,isPrivate:true,createdAt:true} satisfies Prisma.VexaGroupSelect;
const groupFields={name:z.string().trim().min(3).max(100),description:z.string().trim().min(5).max(1500),category:z.string().trim().min(1).max(100),governorate:z.string().trim().min(1).max(100),rules:z.string().trim().max(2000),isPrivate:z.boolean()};
const base={actorId:uuid};const g={...base,groupId:uuid};const p={...g,postId:uuid};
const schema=z.discriminatedUnion("action",[
 z.object({...base,action:z.literal("create"),...groupFields}).strict(),
 z.object({...g,action:z.literal("edit"),...groupFields}).strict(),
 z.object({...g,action:z.literal("cover"),image:z.string().max(7_000_000).nullable()}).strict(),
 z.object({...g,action:z.literal("join")}).strict(),z.object({...g,action:z.literal("leave")}).strict(),
 z.object({...g,action:z.literal("invite"),targetId:uuid}).strict(),
 z.object({...g,action:z.literal("member"),targetId:uuid,change:z.enum(["approve","reject","remove","ban","unban","promote","demote"])}).strict(),
 z.object({...g,action:z.literal("post"),text:z.string().trim().max(3000),image:z.string().max(7_000_000).optional()}).strict(),
 z.object({...p,action:z.literal("pin"),pinned:z.boolean()}).strict(),z.object({...p,action:z.literal("deletePost")}).strict(),
 z.object({...p,action:z.literal("comment"),text:z.string().trim().min(1).max(1000)}).strict(),
 z.object({...p,action:z.literal("deleteComment"),commentId:uuid}).strict(),
 z.object({...g,action:z.literal("report"),postId:uuid.optional(),reason:z.string().trim().min(5).max(500)}).strict(),
 z.object({...g,action:z.literal("deleteGroup")}).strict(),
]);
async function access(db:Prisma.TransactionClient,me:string,id:string){
 const group=await db.vexaGroup.findFirst({where:{id,owner:member(me)},select:groupSelect});if(!group)return null;
 const membership=await db.vexaGroupMember.findUnique({where:{groupId_userId:{groupId:id,userId:me}},select:{role:true,status:true}});
 if(membership?.status==="BANNED")return null;
 const active=membership?.status==="ACTIVE";const owner=active&&membership.role==="OWNER"&&group.ownerId===me;const admin=owner||(active&&membership.role==="ADMIN");
 return {group,membership,active,owner,admin};
}
function postScope(me:string,groupId:string):Prisma.VexaGroupPostWhereInput{return {groupId,author:member(me)};}
async function body(request:NextRequest){const max=7_100_000;if(Number(request.headers.get("content-length")||0)>max||!request.body)return null;const reader=request.body.getReader();const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}return Buffer.concat(chunks).toString("utf8");}
async function compress(data:string,cover:boolean){const m=/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);if(!m)return null;const bytes=Buffer.from(m[2],"base64");if(bytes.byteLength>5*1024*1024)return null;try{const pipe=sharp(bytes,{limitInputPixels:25_000_000,failOn:"error"});const info=await pipe.metadata();if(info.format!==m[1]||(info.pages??1)>1)return null;const image=await pipe.rotate().resize(cover?1200:1440,cover?400:1440,cover?{fit:"cover"}:{fit:"inside",withoutEnlargement:true}).webp({quality:78}).toBuffer();return image.byteLength<=1024*1024?new Uint8Array(image):null;}catch{return null;}}
export async function GET(request:NextRequest){try{return await prisma.$transaction(async db=>{
 const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);
 const me=await db.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true,role:true,profile:{select:{category:true,governorate:true}},employerProfile:{select:{industry:true,governorate:true}}}});if(!me)return reply("FORBIDDEN",403);
 const params=request.nextUrl.searchParams;const id=params.get("id");const page=Math.max(0,Math.min(1000,parseInt(params.get("page")||"0",10)||0));
 if(!id){const mode=params.get("mode")||"discover";if(!["discover","mine","invites"].includes(mode))return reply("INVALID_DATA",400);const q=(params.get("q")||"").trim().slice(0,100);const scope:Prisma.VexaGroupWhereInput={AND:[{owner:member(me.id),members:{none:{userId:me.id,status:"BANNED"}}},...(mode==="mine"?[{members:{some:{userId:me.id,status:{in:["ACTIVE","PENDING"] as ("ACTIVE"|"PENDING")[]}}}}]:mode==="invites"?[{members:{some:{userId:me.id,status:"INVITED" as const}}}]:[]),...(q?[{OR:[{name:{contains:q,mode:"insensitive" as const}},{category:{contains:q,mode:"insensitive" as const}},{governorate:{contains:q,mode:"insensitive" as const}}]}]:[])]};
 const rows=await db.vexaGroup.findMany({where:scope,skip:page*30,take:31,orderBy:[{createdAt:"desc"},{id:"desc"}],select:{...groupSelect,members:{where:{userId:me.id},select:{role:true,status:true}},_count:{select:{members:{where:{status:"ACTIVE",user:member(me.id)}}}}}});
 const items=rows.slice(0,30).map(r=>({id:r.id,name:r.name,description:r.description,category:r.category,governorate:r.governorate,isPrivate:r.isPrivate,memberCount:r._count.members,membership:r.members[0]??null}));
 if(mode==="discover"&&!q){const cat=me.profile?.category??me.employerProfile?.industry;const gov=me.profile?.governorate??me.employerProfile?.governorate;const score=(r:typeof items[number])=>Number(r.category===cat)*2+Number(r.governorate===gov);items.sort((a,b)=>score(b)-score(a));}
 return json({me:{id:me.id,role:me.role},items,hasMore:rows.length>30});}
 if(!uuid.safeParse(id).success)return reply("INVALID_DATA",400);const a=await access(db,me.id,id);if(!a)return reply("NOT_FOUND",404);
 const media=params.get("media");const postId=params.get("postId");if(postId&&!uuid.safeParse(postId).success)return reply("INVALID_DATA",400);
 if(media){if(!a.active)return reply("NOT_FOUND",404);const bytes=media==="cover"?(await db.vexaGroup.findUnique({where:{id},select:{cover:true}}))?.cover:media==="post"&&postId?(await db.vexaGroupPost.findFirst({where:{...postScope(me.id,id),id:postId},select:{image:true}}))?.image:null;if(!bytes)return reply("NOT_FOUND",404);return new NextResponse(new Uint8Array(bytes),{headers:{...privateHeaders,"Content-Type":"image/webp","Content-Disposition":"inline"}});}
 if(params.get("members")==="1"){if(!a.active)return reply("FORBIDDEN",403);const rows=await db.vexaGroupMember.findMany({where:{groupId:id,user:member(me.id),...(a.admin?{}:{status:"ACTIVE" as const})},skip:page*40,take:41,orderBy:[{createdAt:"desc"},{userId:"asc"}],select:{userId:true,role:true,status:true,user:{select:person}}});return json({actorId:me.id,items:rows.slice(0,40).map(r=>({id:r.userId,name:name(r.user),role:r.role,status:r.status})),hasMore:rows.length>40});}
 if(params.get("friends")==="1"){if(!a.active)return reply("FORBIDDEN",403);const rows=await db.user.findMany({where:{AND:[friend(me.id),{id:{not:me.id},groupMemberships:{none:{groupId:id}}}]},orderBy:{id:"asc"},skip:page*40,take:41,select:person});return json({actorId:me.id,items:rows.slice(0,40).map(r=>({id:r.id,name:name(r)})),hasMore:rows.length>40});}
 if(params.get("comments")==="1"&&postId){if(!a.active||!await db.vexaGroupPost.findFirst({where:{...postScope(me.id,id),id:postId},select:{id:true}}))return reply("NOT_FOUND",404);const rows=await db.vexaGroupComment.findMany({where:{postId,user:member(me.id)},skip:page*30,take:31,orderBy:[{createdAt:"desc"},{id:"desc"}],select:{id:true,userId:true,text:true,createdAt:true,user:{select:person}}});return json({actorId:me.id,items:rows.slice(0,30).map(r=>({id:r.id,userId:r.userId,name:name(r.user),text:r.text,createdAt:r.createdAt,canDelete:a.admin||r.userId===me.id})),hasMore:rows.length>30});}
 const memberCount=await db.vexaGroupMember.count({where:{groupId:id,status:"ACTIVE",user:member(me.id)}});
 const rows=a.active?await db.vexaGroupPost.findMany({where:postScope(me.id,id),skip:page*20,take:21,orderBy:[{pinned:"desc"},{createdAt:"desc"},{id:"desc"}],select:{id:true,authorId:true,text:true,pinned:true,createdAt:true,author:{select:person},_count:{select:{comments:{where:{user:member(me.id)}}}}}}):[];
 const imageIds=new Set((await db.vexaGroupPost.findMany({where:{id:{in:rows.map(r=>r.id)},image:{not:null}},select:{id:true}})).map(r=>r.id));
 const cover=a.active&&!!await db.vexaGroup.findFirst({where:{id,cover:{not:null}},select:{id:true}});
 const {ownerId,...publicGroup}=a.group;void ownerId;
 return json({actorId:me.id,group:{...publicGroup,membership:a.membership,memberCount,cover,admin:a.admin,owner:a.owner,active:a.active},posts:rows.slice(0,20).map(r=>({id:r.id,authorId:r.authorId,name:name(r.author),text:r.text,pinned:r.pinned,createdAt:r.createdAt,comments:r._count.comments,hasImage:imageIds.has(r.id)})),hasMore:rows.length>20});
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("GROUP_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{const session=await actor(request);if(!session)return reply("UNAUTHENTICATED",401);if(!await prisma.user.findFirst({where:{AND:[eligible,{id:session.id}]},select:{id:true}}))return reply("FORBIDDEN",403);
 const raw=await body(request);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}const parsed=schema.safeParse(value);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;if(b.actorId!==session.id)return reply("ACCOUNT_CHANGED",409);
 let image:Uint8Array|null=null;if((b.action==="post"||b.action==="cover")&&b.image){image=await compress(b.image,b.action==="cover");if(!image)return reply("INVALID_IMAGE",400);}
 return await prisma.$transaction(async db=>{
 const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);if(!await db.user.findFirst({where:{AND:[eligible,{id:user.id}]},select:{id:true}}))return reply("FORBIDDEN",403);
 const hour=new Date(Date.now()-3600000),day=new Date(Date.now()-86400000);const kind=b.action;
 if(await db.vexaGroupAction.count({where:{userId:user.id,createdAt:{gte:hour}}})>=120)return reply("RATE_LIMIT",429);
 const cap=b.action==="create"?3:b.action==="invite"?30:b.action==="post"?30:b.action==="comment"?60:120;
 if(await db.vexaGroupAction.count({where:{userId:user.id,kind,createdAt:{gte:day}}})>=cap)return reply("RATE_LIMIT",429);
 async function done(){await db.vexaGroupAction.deleteMany({where:{userId:user!.id,createdAt:{lt:day}}});await db.vexaGroupAction.create({data:{userId:user!.id,kind}});return reply("OK");}
 if(b.action==="create"){if(await db.vexaGroup.count({where:{ownerId:user.id}})>=20)return reply("RATE_LIMIT",429);const {actorId,action,...fields}=b;void actorId;void action;const group=await db.vexaGroup.create({data:{...fields,ownerId:user.id,members:{create:{userId:user.id,role:"OWNER",status:"ACTIVE"}}},select:{id:true}});await done();return json(group,201);}
 const a=await access(db,user.id,b.groupId);if(!a)return reply("NOT_FOUND",404);const id=a.group.id;
 if(b.action==="join"){if(a.membership?.status==="ACTIVE"||a.membership?.status==="PENDING")return reply("OK");if(await db.vexaGroupMember.count({where:{userId:user.id,status:{in:["ACTIVE","PENDING"]}}})>=500)return reply("RATE_LIMIT",429);const status=a.membership?.status==="INVITED"||!a.group.isPrivate?"ACTIVE":"PENDING";await db.vexaGroupMember.upsert({where:{groupId_userId:{groupId:id,userId:user.id}},create:{groupId:id,userId:user.id,status},update:{status}});return done();}
 if(b.action==="leave"){if(a.owner)return reply("OWNER_CANNOT_LEAVE",403);await db.vexaGroupMember.deleteMany({where:{groupId:id,userId:user.id}});return done();}
 if(b.action==="report"&&!b.postId){if(a.owner)return reply("INVALID_DATA",400);await db.vexaGroupReport.upsert({where:{groupId_reporterId_targetKey:{groupId:id,reporterId:user.id,targetKey:"group"}},create:{groupId:id,reporterId:user.id,targetKey:"group",reason:b.reason},update:{}});return done();}
 if(!a.active)return reply("FORBIDDEN",403);
 if(b.action==="deleteGroup"){if(!a.owner)return reply("FORBIDDEN",403);await db.vexaGroup.delete({where:{id}});return done();}
 if(b.action==="edit"){if(!a.owner)return reply("FORBIDDEN",403);const {actorId,groupId,action,...fields}=b;void actorId;void groupId;void action;await db.vexaGroup.update({where:{id},data:fields});return done();}
 if(b.action==="cover"){if(!a.owner)return reply("FORBIDDEN",403);await db.vexaGroup.update({where:{id},data:{cover:image?new Uint8Array(image):null}});return done();}
 if(b.action==="invite"){if(!a.admin)return reply("FORBIDDEN",403);if(!await db.user.findFirst({where:{AND:[{id:b.targetId},friend(user.id),member(a.group.ownerId)]},select:{id:true}}))return reply("NOT_FOUND",404);const existing=await db.vexaGroupMember.findUnique({where:{groupId_userId:{groupId:id,userId:b.targetId}}});if(existing)return reply("OK");await db.vexaGroupMember.create({data:{groupId:id,userId:b.targetId,status:"INVITED"}});return done();}
 if(b.action==="member"){if(!a.admin||b.targetId===user.id)return reply("FORBIDDEN",403);const target=await db.vexaGroupMember.findFirst({where:{groupId:id,userId:b.targetId},select:{role:true,status:true}});if(!target||target.role==="OWNER"||(!a.owner&&target.role==="ADMIN"))return reply("FORBIDDEN",403);const key={groupId_userId:{groupId:id,userId:b.targetId}};
 if(b.change==="approve"&&target.status==="PENDING"){if(!await db.user.findFirst({where:{AND:[{id:b.targetId},member(a.group.ownerId),member(user.id)]},select:{id:true}}))return reply("NOT_FOUND",404);if(await db.vexaGroupMember.count({where:{userId:b.targetId,status:"ACTIVE"}})>=500)return reply("RATE_LIMIT",429);await db.vexaGroupMember.update({where:key,data:{status:"ACTIVE"}});}
 else if((b.change==="reject"&&["PENDING","INVITED"].includes(target.status))||(b.change==="remove"&&target.status==="ACTIVE")||(b.change==="unban"&&target.status==="BANNED"))await db.vexaGroupMember.delete({where:key});
 else if(b.change==="ban"&&target.status!=="BANNED")await db.vexaGroupMember.update({where:key,data:{status:"BANNED",role:"MEMBER"}});
 else if(a.owner&&target.status==="ACTIVE"&&b.change==="promote"&&target.role==="MEMBER")await db.vexaGroupMember.update({where:key,data:{role:"ADMIN"}});
 else if(a.owner&&target.status==="ACTIVE"&&b.change==="demote"&&target.role==="ADMIN")await db.vexaGroupMember.update({where:key,data:{role:"MEMBER"}});
 else return reply("INVALID_DATA",400);return done();}
 if(b.action==="post"){if(!b.text&&!image)return reply("INVALID_DATA",400);await db.vexaGroupPost.create({data:{groupId:id,authorId:user.id,text:b.text,...(image?{image:new Uint8Array(image)}:{})}});return done();}
 if(!b.postId)return reply("INVALID_DATA",400);const post=await db.vexaGroupPost.findFirst({where:{...postScope(user.id,id),id:b.postId},select:{id:true,authorId:true}});if(!post)return reply("NOT_FOUND",404);
 if(b.action==="pin"){if(!a.admin)return reply("FORBIDDEN",403);await db.vexaGroupPost.update({where:{id:post.id},data:{pinned:b.pinned}});}
 else if(b.action==="deletePost"){if(!a.admin&&post.authorId!==user.id)return reply("FORBIDDEN",403);await db.vexaGroupPost.delete({where:{id:post.id}});}
 else if(b.action==="comment")await db.vexaGroupComment.create({data:{postId:post.id,userId:user.id,text:b.text}});
 else if(b.action==="deleteComment")await db.vexaGroupComment.deleteMany({where:{id:b.commentId,postId:post.id,...(a.admin?{}:{userId:user.id})}});
 else if(b.action==="report"){if(post.authorId===user.id)return reply("INVALID_DATA",400);const targetKey=post.id;await db.vexaGroupReport.upsert({where:{groupId_reporterId_targetKey:{groupId:id,reporterId:user.id,targetKey}},create:{groupId:id,reporterId:user.id,targetKey,reason:b.reason},update:{}});}
 else return reply("INVALID_DATA",400);return done();
 },{isolationLevel:"Serializable"});}catch(e){console.error("GROUP_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}}
