import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";
import { validMonth, validDate, validDay, emptySettings } from "../../../lib/salary-calculations";
const uuid=z.string().uuid();
const money=z.number().int().min(0).max(100_000_000);
const month=z.string().refine(validMonth);
const date=z.string().refine(validDate);
const version=z.string().max(40).nullable();
const settings=z.object({jobTitle:z.string().trim().max(120),basis:z.enum(["MONTHLY","DAILY","HOURLY"]),base:money,overtimeRate:money,bonus:money,deduction:money,advance:money,otherExpense:money,savingsGoal:money}).strict();
const day=z.object({date,status:z.enum(["PRESENT","ABSENT","LEAVE","OFF"]),start:z.string().max(5),end:z.string().max(5),breakMinutes:z.number().int().min(0).max(1439),overtimeMinutes:z.number().int().min(0).max(1439),transport:money,food:money,otherExpense:money,note:z.string().trim().max(500)}).strict().refine(validDay);
const base={actorId:uuid,month};
const input=z.discriminatedUnion("action",[
 z.object({...base,action:z.literal("settings"),settings,version}).strict(),
 z.object({...base,action:z.literal("day"),day,version}).strict(),
 z.object({...base,action:z.literal("deleteDay"),date,version:z.string().max(40)}).strict(),
 z.object({...base,action:z.literal("deleteMonth"),version:z.string().max(40)}).strict(),
]);
const json=(data:unknown)=>NextResponse.json(data,{headers:privateHeaders});
export async function GET(request:NextRequest){
 const m=month.safeParse(request.nextUrl.searchParams.get("month"));if(!m.success)return reply("INVALID_DATA",400);
 try{return await prisma.$transaction(async db=>{
  const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="JOB_SEEKER")return reply("FORBIDDEN",403);
  const record=await db.vexaSalaryMonth.findUnique({where:{userId_month:{userId:user.id,month:m.data}},select:{jobTitle:true,basis:true,base:true,overtimeRate:true,bonus:true,deduction:true,advance:true,otherExpense:true,savingsGoal:true,updatedAt:true,days:{orderBy:{date:"asc"},select:{date:true,status:true,start:true,end:true,breakMinutes:true,overtimeMinutes:true,transport:true,food:true,otherExpense:true,note:true,updatedAt:true}}}});
  const months=await db.vexaSalaryMonth.findMany({where:{userId:user.id},orderBy:{month:"desc"},take:120,select:{month:true}});
  if(!record)return json({actorId:user.id,month:m.data,settings:emptySettings,version:null,days:[],months:months.map(x=>x.month)});
  const {days,updatedAt,...values}=record;
  return json({actorId:user.id,month:m.data,settings:values,version:updatedAt.toISOString(),days:days.map(({updatedAt,...d})=>({...d,version:updatedAt.toISOString()})),months:months.map(x=>x.month)});
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("SALARY_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}
}
async function readBody(request:NextRequest){const max=16000;if(Number(request.headers.get("content-length")||0)>max||!request.body)return null;const reader=request.body.getReader();const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}return Buffer.concat(chunks).toString("utf8");}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{
  const raw=await readBody(request);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}
  const p=input.safeParse(value);if(!p.success)return reply("INVALID_DATA",400);const b=p.data;
  if((b.action==="day"&&!b.day.date.startsWith(b.month+"-"))||(b.action==="deleteDay"&&!b.date.startsWith(b.month+"-")))return reply("INVALID_DATA",400);
  return await prisma.$transaction(async db=>{
   const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="JOB_SEEKER")return reply("FORBIDDEN",403);if(user.id!==b.actorId)return reply("ACCOUNT_CHANGED",409);
   const where={userId_month:{userId:user.id,month:b.month}};
   const record=await db.vexaSalaryMonth.findUnique({where,select:{id:true,updatedAt:true}});
   if(b.action==="settings"){
    if((record?.updatedAt.toISOString()??null)!==b.version)return reply("RETRY",409);
    if(!record&&await db.vexaSalaryMonth.count({where:{userId:user.id}})>=120)return reply("LIMIT",429);
    await db.vexaSalaryMonth.upsert({where,create:{userId:user.id,month:b.month,...b.settings},update:b.settings});return reply("OK");
   }
   if(!record)return reply("SAVE_SETTINGS_FIRST",409);
   if(b.action==="deleteMonth"){
    if(record.updatedAt.toISOString()!==b.version)return reply("RETRY",409);
    await db.vexaSalaryMonth.delete({where:{id:record.id}});return reply("OK");
   }
   const dayDate=b.action==="day"?b.day.date:b.date;
   const dayWhere={monthId_date:{monthId:record.id,date:dayDate}};
   const old=await db.vexaSalaryDay.findUnique({where:dayWhere,select:{updatedAt:true}});
   if((old?.updatedAt.toISOString()??null)!==b.version)return reply("RETRY",409);
   if(b.action==="deleteDay")await db.vexaSalaryDay.delete({where:dayWhere});
   else await db.vexaSalaryDay.upsert({where:dayWhere,create:{monthId:record.id,...b.day},update:b.day});
   // Changing a day invalidates an older month deletion/settings form.
   await db.vexaSalaryMonth.update({where:{id:record.id},data:{updatedAt:new Date()}});
   return reply("OK");
  },{isolationLevel:"Serializable"});
 }catch(e){console.error("SALARY_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
