import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { actor,conflict,privateHeaders,reply,sameOrigin } from "../../../../lib/employer-verification";
import { testBillingEnabled } from "../../../../lib/vexa-billing";
import { boundedText,placements,prices,endDate } from "../../../../lib/vexa-ads";
import { visibleJob } from "../../../../lib/public-jobs";
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:privateHeaders});
const uuid=z.string().uuid();
const input=z.discriminatedUnion("action",[z.object({action:z.literal("create"),actorId:uuid,requestId:uuid,jobId:uuid,placement:z.enum(placements),days:z.union([z.literal(7),z.literal(15),z.literal(30)]),confirmTest:z.literal(true)}).strict(),z.object({action:z.literal("stop"),actorId:uuid,id:uuid}).strict()]);
export async function GET(req:NextRequest){try{return await prisma.$transaction(async db=>{
 const user=await actor(req,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="EMPLOYER")return reply("FORBIDDEN",403);
 const employer=await db.employerProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});if(!employer)return reply("FORBIDDEN",403);
 const page=Math.max(0,Math.min(1000,Number.parseInt(req.nextUrl.searchParams.get("page")||"0",10)||0));
 const canPublish=employer.verificationStatus==="VERIFIED"&&user.emailVerified&&user.phoneVerified;
 const jobs=canPublish?await db.employerJob.findMany({where:{...visibleJob,employerId:employer.id},select:{id:true,title:true,publicId:true},orderBy:{publishedAt:"desc"},take:200}):[];
 const rows=await db.vexaAdCampaign.findMany({where:{job:{employerId:employer.id}},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:page*20,take:21,select:{id:true,jobId:true,placement:true,days:true,amountMinor:true,startsAt:true,endsAt:true,stoppedAt:true,testOnly:true,createdAt:true,job:{select:{title:true,status:true}}}});
 const groups=rows.length?await db.vexaAdEvent.groupBy({by:["campaignId","kind"],where:{campaignId:{in:rows.map(r=>r.id)}},_count:{_all:true}}):[];
 const now=new Date();const enabled=testBillingEnabled();
 const campaigns=rows.slice(0,20).map(r=>({...r,status:r.stoppedAt?"STOPPED":r.endsAt<=now?"EXPIRED":!canPublish||r.job.status!=="PUBLISHED"||!enabled||!r.testOnly?"HIDDEN":r.startsAt>now?"SCHEDULED":"ACTIVE",views:groups.find(g=>g.campaignId===r.id&&g.kind==="VIEW")?._count._all??0,clicks:groups.find(g=>g.campaignId===r.id&&g.kind==="CLICK")?._count._all??0}));
 return json({actorId:user.id,testEnabled:enabled,canPublish,jobs,campaigns,hasMore:rows.length>20,prices});
 },{isolationLevel:"RepeatableRead"});}catch{return reply("SERVER_ERROR",500);}}
export async function POST(req:NextRequest){
 if(!sameOrigin(req)||!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 if(!testBillingEnabled())return reply("PAYMENTS_DISABLED",503);
 try{
 const raw=await boundedText(req,4096);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}const parsed=input.safeParse(value);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;
 return await prisma.$transaction(async db=>{
 const user=await actor(req,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);if(user.role!=="EMPLOYER")return reply("FORBIDDEN",403);
 const employer=await db.employerProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});if(!employer)return reply("FORBIDDEN",403);const now=new Date();
 if(b.action==="stop"){
 const result=await db.vexaAdCampaign.updateMany({where:{id:b.id,job:{employerId:employer.id},testOnly:true,stoppedAt:null,endsAt:{gt:now}},data:{stoppedAt:now}});return result.count?reply("OK"):reply("NOT_FOUND",404);
 }
 if(!user.emailVerified||!user.phoneVerified||employer.verificationStatus!=="VERIFIED")return reply("VERIFICATION_REQUIRED",403);
 const job=await db.employerJob.findFirst({where:{...visibleJob,id:b.jobId,employerId:employer.id},select:{id:true}});if(!job)return reply("NOT_FOUND",404);
 const prior=await db.vexaAdCampaign.findUnique({where:{jobId_requestId:{jobId:job.id,requestId:b.requestId}},select:{id:true,placement:true,days:true}});if(prior)return prior.placement===b.placement&&prior.days===b.days?json({id:prior.id,reused:true}):reply("INVALID_DATA",409);
 if(await db.vexaAdCampaign.count({where:{job:{employerId:employer.id},createdAt:{gte:new Date(now.getTime()-86400000)}}})>=10)return reply("RATE_LIMIT",429);
 const active={testOnly:true,stoppedAt:null,endsAt:{gt:now}} as const;
 if(await db.vexaAdCampaign.count({where:{...active,jobId:job.id,placement:b.placement}}))return reply("ALREADY_ACTIVE",409);
 if(await db.vexaAdCampaign.count({where:{...active,job:{employerId:employer.id}}})>=20)return reply("CAMPAIGN_LIMIT",409);
 const campaign=await db.vexaAdCampaign.create({data:{jobId:job.id,requestId:b.requestId,placement:b.placement,days:b.days,amountMinor:prices[b.days],testOnly:true,startsAt:now,endsAt:endDate(now,b.days)},select:{id:true}});return json(campaign,201);
 },{isolationLevel:"Serializable"});
 }catch(e){return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
