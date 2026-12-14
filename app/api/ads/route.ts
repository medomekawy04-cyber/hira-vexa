import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { actor,privateHeaders,reply,sameOrigin,conflict } from "../../../lib/employer-verification";
import { boundedText,placements,activeCampaign,canSeeAds,dayKey,jobContext } from "../../../lib/vexa-ads";
import { testBillingEnabled } from "../../../lib/vexa-billing";
const json=(data:unknown)=>NextResponse.json(data,{headers:privateHeaders});
const placement=z.enum(placements);
export async function GET(req:NextRequest){
 if(!testBillingEnabled())return json({ad:null});
 const p=placement.safeParse(req.nextUrl.searchParams.get("placement"));if(!p.success)return reply("INVALID_DATA",400);
 try{return await prisma.$transaction(async db=>{
 const user=await actor(req,db);const now=new Date();if(!user||!await canSeeAds(db,user,now))return json({ad:null});
 const q=req.nextUrl.searchParams;const context=p.data==="JOBS"?jobContext((q.get("search")||"").slice(0,150),(q.get("governorate")||"").slice(0,100),(q.get("category")||"").slice(0,100),(q.get("type")||"").slice(0,50)):{};
 const where:import("../../../generated/prisma/client").Prisma.VexaAdCampaignWhereInput={AND:[activeCampaign(now),{placement:p.data,job:context},{job:{employer:{user:{chatBlocksMade:{none:{blockedId:user.id}},chatBlocksReceived:{none:{blockerId:user.id}}}}}}]};
 const count=await db.vexaAdCampaign.count({where});
 const row=count?await db.vexaAdCampaign.findFirst({where,select:{id:true,endsAt:true,job:{select:{publicId:true,title:true,governorate:true,city:true,category:true,employer:{select:{businessName:true}}}}},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:Math.floor(Math.random()*count)}):null;
 return json({ad:row?{id:row.id,endsAt:row.endsAt,jobId:-row.job.publicId,title:row.job.title,company:row.job.employer.businessName,governorate:row.job.governorate,city:row.job.city,category:row.job.category,actorId:user.id}:null});
 },{isolationLevel:"RepeatableRead"});}catch{return reply("SERVER_ERROR",500);}
}
const event=z.object({actorId:z.string().uuid(),campaignId:z.string().uuid(),placement,kind:z.enum(["VIEW","CLICK"])}).strict();
export async function POST(req:NextRequest){
 if(!testBillingEnabled()||!sameOrigin(req)||!req.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{
 const raw=await boundedText(req,2048);if(!raw)return reply("INVALID_DATA",413);let data:unknown;try{data=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}const parsed=event.safeParse(data);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;
 return await prisma.$transaction(async db=>{
 const user=await actor(req,db);const now=new Date();if(!user||user.id!==b.actorId||!await canSeeAds(db,user,now))return reply("FORBIDDEN",403);
 const campaign=await db.vexaAdCampaign.findFirst({where:{AND:[activeCampaign(now),{id:b.campaignId,placement:b.placement,job:{employer:{user:{chatBlocksMade:{none:{blockedId:user.id}},chatBlocksReceived:{none:{blockerId:user.id}}}}}}]},select:{id:true}});if(!campaign)return reply("NOT_FOUND",404);
 const key={campaignId:campaign.id,viewerId:user.id,day:dayKey(now),kind:b.kind};
 await db.vexaAdEvent.upsert({where:{campaignId_viewerId_day_kind:key},create:key,update:{}});return reply("OK");
 },{isolationLevel:"Serializable"});
 }catch(e){return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
