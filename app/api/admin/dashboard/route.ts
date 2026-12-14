import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "../../../../generated/prisma/client";
import { prisma } from "../../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../../lib/employer-verification";
import { boundedText } from "../../../../lib/vexa-ads";
import { testBillingEnabled } from "../../../../lib/vexa-billing";

const tabs=["overview","users","companies","jobs","billing","ads","reports","ai","audit"] as const;
const reportKinds=["chat","social","feed","story","group"] as const;
type Kind=typeof reportKinds[number];
const json=(data:unknown)=>NextResponse.json(data,{headers:privateHeaders});
const pageSize=25;
const userFields={id:true,name:true,role:true,isActive:true,emailVerified:true,phoneVerified:true,createdAt:true} as const;
const reportFields={id:true,reason:true,createdAt:true,reviewedAt:true} as const;
const base={actorId:z.string().uuid(),id:z.string().uuid(),reason:z.string().trim().min(5).max(500)};
const input=z.discriminatedUnion("action",[
 z.object({...base,action:z.literal("suspend")}).strict(),
 z.object({...base,action:z.literal("restore")}).strict(),
 z.object({...base,action:z.literal("closeJob")}).strict(),
 z.object({...base,action:z.literal("stopAd")}).strict(),
 z.object({...base,action:z.literal("reviewReport"),kind:z.enum(reportKinds)}).strict(),
]);
async function reports(db:Prisma.TransactionClient,kind:Kind,skip:number){
 const args={where:{reviewedAt:null},orderBy:[{createdAt:"asc" as const},{id:"asc" as const}],skip,take:pageSize+1,select:reportFields};
 switch(kind){case "chat":return db.vexaChatReport.findMany({...args,select:{...reportFields,conversationId:true}});case "social":return db.vexaSocialReport.findMany({...args,select:{...reportFields,targetId:true}});case "feed":return db.vexaPostReport.findMany({...args,select:{...reportFields,postId:true}});case "story":return db.vexaStoryReport.findMany({...args,select:{...reportFields,storyId:true}});case "group":return db.vexaGroupReport.findMany({...args,select:{...reportFields,groupId:true,targetKey:true}});}
}
async function review(db:Prisma.TransactionClient,kind:Kind,id:string,now:Date){
 const args={where:{id,reviewedAt:null},data:{reviewedAt:now}};
 switch(kind){case "chat":return db.vexaChatReport.updateMany(args);case "social":return db.vexaSocialReport.updateMany(args);case "feed":return db.vexaPostReport.updateMany(args);case "story":return db.vexaStoryReport.updateMany(args);case "group":return db.vexaGroupReport.updateMany(args);}
}
export async function GET(request:NextRequest){
 try{return await prisma.$transaction(async db=>{
  const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="ADMIN"||!user.emailVerified)return reply("FORBIDDEN",403);
  const p=request.nextUrl.searchParams;const tab=z.enum(tabs).safeParse(p.get("tab")||"overview");const kind=z.enum(reportKinds).safeParse(p.get("kind")||"chat");if(!tab.success||!kind.success)return reply("INVALID_DATA",400);
  const page=Math.max(0,Math.min(1000,Number.parseInt(p.get("page")||"0",10)||0));const skip=page*pageSize;const q=(p.get("q")||"").trim().slice(0,100);const now=new Date();
  const common={actorId:user.id,tab:tab.data,testEnabled:testBillingEnabled()};
  const rows=(items:unknown[])=>json({...common,rows:items.slice(0,pageSize),hasMore:items.length>pageSize});
  if(tab.data==="overview"){
   const [seekers,employers,activeUsers,pending,verified,published,applications,paid,test,adTest,activeAds,chat,social,feed,story,group,ai]=await Promise.all([
    db.user.count({where:{role:"JOB_SEEKER"}}),db.user.count({where:{role:"EMPLOYER"}}),db.user.count({where:{isActive:true,role:{not:"ADMIN"}}}),db.employerProfile.count({where:{verificationStatus:"PENDING"}}),db.employerProfile.count({where:{verificationStatus:"VERIFIED"}}),db.employerJob.count({where:{status:"PUBLISHED"}}),db.jobApplication.count(),
    db.vexaBillingOrder.aggregate({where:{status:"PAID",currency:"EGP"},_sum:{amountMinor:true}}),db.vexaBillingOrder.aggregate({where:{status:"TEST_COMPLETED",currency:"EGP"},_sum:{amountMinor:true}}),db.vexaAdCampaign.aggregate({where:{testOnly:true,currency:"EGP"},_sum:{amountMinor:true}}),db.vexaAdCampaign.count({where:{testOnly:true,startsAt:{lte:now},endsAt:{gt:now},stoppedAt:null}}),
    db.vexaChatReport.count({where:{reviewedAt:null}}),db.vexaSocialReport.count({where:{reviewedAt:null}}),db.vexaPostReport.count({where:{reviewedAt:null}}),db.vexaStoryReport.count({where:{reviewedAt:null}}),db.vexaGroupReport.count({where:{reviewedAt:null}}),db.vexaAiRequest.count()
   ]);
   return json({...common,stats:{seekers,employers,activeUsers,pending,verified,published,applications,paid:paid._sum.amountMinor??0,test:(test._sum.amountMinor??0)+(adTest._sum.amountMinor??0),activeAds,chat,social,feed,story,group,ai},aiEnabled:process.env.VEXA_AI_ENABLED==="true",livePayments:false});
  }
  const paging={skip,take:pageSize+1,orderBy:[{createdAt:"desc" as const},{id:"desc" as const}]};
  switch(tab.data){
   case "users":return rows(await db.user.findMany({...paging,where:{...(q?{OR:[{name:{contains:q,mode:"insensitive"}},{id:q}]}:{})},select:userFields}));
   case "companies":return rows(await db.employerProfile.findMany({...paging,where:q?{businessName:{contains:q,mode:"insensitive"}}:{},select:{id:true,businessName:true,industry:true,governorate:true,verificationStatus:true,createdAt:true,user:{select:userFields}}}));
   case "jobs":return rows(await db.employerJob.findMany({...paging,where:q?{title:{contains:q,mode:"insensitive"}}:{},select:{id:true,publicId:true,title:true,status:true,governorate:true,createdAt:true,employer:{select:{businessName:true,verificationStatus:true}},_count:{select:{applications:true}}}}));
   case "billing":return rows(await db.vexaBillingOrder.findMany({...paging,select:{id:true,sku:true,status:true,amountMinor:true,currency:true,createdAt:true,endsAt:true,consumedAt:true,user:{select:{id:true,name:true}}}}));
   case "ads":return rows(await db.vexaAdCampaign.findMany({...paging,select:{id:true,placement:true,days:true,amountMinor:true,currency:true,testOnly:true,startsAt:true,endsAt:true,stoppedAt:true,createdAt:true,job:{select:{title:true,status:true,employer:{select:{businessName:true}}}},_count:{select:{events:true}}}}));
   case "reports":return rows(await reports(db,kind.data,skip));
   case "ai":{const groups=await db.vexaAiRequest.groupBy({by:["status"],_count:{_all:true},_sum:{inputTokens:true,outputTokens:true}});const budgets=await db.vexaAiBudget.findMany({orderBy:{period:"desc"},take:15});return json({...common,groups,budgets,aiEnabled:process.env.VEXA_AI_ENABLED==="true"});}
   case "audit":return rows(await db.vexaAdminAudit.findMany({...paging,select:{id:true,adminId:true,action:true,targetId:true,reason:true,createdAt:true}}));
  }
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("ADMIN_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{
  const session=await actor(request);if(!session)return reply("UNAUTHENTICATED",401);if(session.role!=="ADMIN"||!session.emailVerified)return reply("FORBIDDEN",403);
  const raw=await boundedText(request,8192);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}const parsed=input.safeParse(value);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;
  if(b.actorId!==session.id)return reply("ACCOUNT_CHANGED",409);
  return await prisma.$transaction(async db=>{
   const admin=await actor(request,db);if(!admin||admin.role!=="ADMIN"||!admin.emailVerified)return reply("FORBIDDEN",403);if(admin.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);
   const now=new Date();let count=0;let label:string=b.action;
   if(b.action==="suspend"||b.action==="restore"){
    if(b.id===admin.id)return reply("FORBIDDEN",403);
    const active=b.action==="restore";
    const result=await db.user.updateMany({where:{id:b.id,role:{not:"ADMIN"},isActive:!active},data:{isActive:active}});count=result.count;
    if(count)await db.session.deleteMany({where:{userId:b.id}});
   }else if(b.action==="closeJob"){
    count=(await db.employerJob.updateMany({where:{id:b.id,status:"PUBLISHED"},data:{status:"CLOSED"}})).count;
    if(count)await db.vexaAdCampaign.updateMany({where:{jobId:b.id,stoppedAt:null,endsAt:{gt:now}},data:{stoppedAt:now}});
   }else if(b.action==="stopAd"){
    count=(await db.vexaAdCampaign.updateMany({where:{id:b.id,stoppedAt:null,endsAt:{gt:now},testOnly:true},data:{stoppedAt:now}})).count;
   }else if(b.action==="reviewReport"){
    count=(await review(db,b.kind,b.id,now)).count;label=`reviewReport:${b.kind}`;
   }
   if(count!==1)return reply("INVALID_STATE",409);
   await db.vexaAdminAudit.create({data:{adminId:admin.id,action:label,targetId:b.id,reason:b.reason}});
   return reply("OK");
  },{isolationLevel:"Serializable"});
 }catch(e){console.error("ADMIN_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
