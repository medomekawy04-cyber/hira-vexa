import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";
import { catalog, entitlements, PERIOD_MS, testBillingEnabled } from "../../../lib/vexa-billing";
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:privateHeaders});
const schema=z.object({actorId:z.string().uuid(),requestId:z.string().uuid(),sku:z.enum(["SEEKER_VIP","BUSINESS_PRO","EXTRA_JOB"]),confirmTest:z.literal(true)}).strict();
async function readBody(req:NextRequest){if(!req.body||Number(req.headers.get("content-length")||0)>4096)return null;const reader=req.body.getReader();const chunks:Uint8Array[]=[];let length=0;try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>4096){await reader.cancel();return null;}chunks.push(value);}return Buffer.concat(chunks).toString("utf8");}finally{reader.releaseLock();}}
export async function GET(request:NextRequest){try{return await prisma.$transaction(async db=>{
 const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);
 if(user.role!=="JOB_SEEKER"&&user.role!=="EMPLOYER")return reply("FORBIDDEN",403);
 const page=Math.max(0,Math.min(1000,Number.parseInt(request.nextUrl.searchParams.get("page")||"0",10)||0));
 const membership=await entitlements(db,user.id,user.role);
 const orders=await db.vexaBillingOrder.findMany({where:{userId:user.id},orderBy:[{createdAt:"desc"},{id:"desc"}],skip:page*20,take:21,select:{id:true,sku:true,status:true,amountMinor:true,currency:true,startsAt:true,endsAt:true,consumedAt:true,createdAt:true}});
 return json({actorId:user.id,role:user.role,membership,testEnabled:testBillingEnabled(),liveEnabled:false,catalog:Object.entries(catalog).filter(([,v])=>v.role===user.role).map(([sku,v])=>({sku,...v})),orders:orders.slice(0,20),hasMore:orders.length>20});
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("BILLING_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 if(!testBillingEnabled())return reply("PAYMENTS_DISABLED",503);
 try{
  const session=await actor(request);if(!session)return reply("UNAUTHENTICATED",401);
  const raw=await readBody(request);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}
  const p=schema.safeParse(value);if(!p.success)return reply("INVALID_DATA",400);const b=p.data;
  if(b.actorId!==session.id)return reply("ACCOUNT_CHANGED",409);
  return await prisma.$transaction(async db=>{
   const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);
   if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);
   const item=catalog[b.sku];if(user.role!==item.role)return reply("FORBIDDEN",403);
   const prior=await db.vexaBillingOrder.findUnique({where:{userId_requestId:{userId:user.id,requestId:b.requestId}},select:{id:true,sku:true}});
   if(prior)return prior.sku===b.sku?json({id:prior.id,reused:true}):reply("INVALID_DATA",409);
   const now=new Date();
   if(await db.vexaBillingOrder.count({where:{userId:user.id,createdAt:{gte:new Date(now.getTime()-86400000)}}})>=30)return reply("RATE_LIMIT",429);
   let startsAt:Date|null=null,endsAt:Date|null=null;
   if(b.sku==="EXTRA_JOB"){
    const membership=await entitlements(db,user.id,user.role,now);if(membership.credits>=50)return reply("CREDIT_LIMIT",409);
   }else{
    const latest=await db.vexaBillingOrder.findFirst({where:{userId:user.id,sku:b.sku,status:"TEST_COMPLETED",endsAt:{gt:now}},orderBy:{endsAt:"desc"},select:{endsAt:true}});
    if(latest?.endsAt&&latest.endsAt.getTime()-now.getTime()>7*86400000)return reply("RENEW_TOO_EARLY",409);
    startsAt=latest?.endsAt??now;endsAt=new Date(startsAt.getTime()+PERIOD_MS);
   }
   const order=await db.vexaBillingOrder.create({data:{userId:user.id,requestId:b.requestId,sku:b.sku,status:"TEST_COMPLETED",amountMinor:item.amountMinor,currency:"EGP",startsAt,endsAt},select:{id:true}});
   return json(order,201);
  },{isolationLevel:"Serializable"});
 }catch(e){console.error("BILLING_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
