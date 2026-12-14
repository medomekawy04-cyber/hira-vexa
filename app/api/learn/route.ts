import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../lib/employer-verification";
import { courses, grade, publicCourse } from "../../../lib/learn-content";
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:privateHeaders});
const base={actorId:z.string().uuid(),courseId:z.string().max(80)};
const input=z.discriminatedUnion("action",[
 z.object({...base,action:z.literal("start")}).strict(),
 z.object({...base,action:z.literal("save"),saved:z.boolean()}).strict(),
 z.object({...base,action:z.literal("quiz"),lessonId:z.string().max(80),answers:z.array(z.number().int().min(0).max(9)).max(20)}).strict(),
 z.object({...base,action:z.literal("delete")}).strict(),
]);
async function readBody(request:NextRequest){
 const max=8192;if(!request.body||Number(request.headers.get("content-length")||0)>max)return null;
 const reader=request.body.getReader();const chunks:Uint8Array[]=[];let total=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;total+=value.byteLength;if(total>max){await reader.cancel();return null;}chunks.push(value);}}finally{reader.releaseLock();}
 return Buffer.concat(chunks).toString("utf8");
}
export async function GET(request:NextRequest){
 try{return await prisma.$transaction(async db=>{
  const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="JOB_SEEKER")return reply("FORBIDDEN",403);
  const me=await db.user.findUnique({where:{id:user.id},select:{id:true,profile:{select:{category:true}}}});if(!me)return reply("UNAUTHENTICATED",401);
  const rows=await db.vexaLearnEnrollment.findMany({where:{userId:user.id,courseId:{in:courses.map(c=>c.id)}},select:{courseId:true,saved:true,startedAt:true,completedAt:true,certificateId:true,certificateName:true,lessons:{where:{passedAt:{not:null}},select:{lessonId:true}}}});
  const category=me.profile?.category??"";
  const items=courses.map(c=>{const row=rows.find(r=>r.courseId===c.id);const completed=c.lessons.filter(l=>row?.lessons.some(p=>p.lessonId===l.id)).map(l=>l.id);return {...publicCourse(c),recommended:!!category&&c.keywords.some(k=>category.toLowerCase().includes(k.toLowerCase())),saved:row?.saved??false,started:!!row?.startedAt,completed,certificate:row?.completedAt&&row.certificateId?{id:row.certificateId,name:row.certificateName,issuedAt:row.completedAt}:null};});
  return json({actorId:user.id,items});
 },{isolationLevel:"RepeatableRead"});}catch(e){console.error("LEARN_READ",e instanceof Error?e.name:"Unknown");return reply("SERVER_ERROR",500);}
}
export async function POST(request:NextRequest){
 if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
 try{const raw=await readBody(request);if(!raw)return reply("INVALID_DATA",413);let value:unknown;try{value=JSON.parse(raw);}catch{return reply("INVALID_DATA",400);}
 const parsed=input.safeParse(value);if(!parsed.success)return reply("INVALID_DATA",400);const b=parsed.data;const course=courses.find(c=>c.id===b.courseId);if(!course)return reply("NOT_FOUND",404);
 return await prisma.$transaction(async db=>{
  const user=await actor(request,db);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="JOB_SEEKER")return reply("FORBIDDEN",403);if(b.actorId!==user.id)return reply("ACCOUNT_CHANGED",409);
  const where={userId_courseId:{userId:user.id,courseId:course.id}};
  const row=await db.vexaLearnEnrollment.findUnique({where,include:{lessons:true}});
  if(b.action==="delete"){await db.vexaLearnEnrollment.deleteMany({where:{userId:user.id,courseId:course.id}});return reply("OK");}
  if(b.action==="save"){if(!row&&!b.saved)return reply("OK");await db.vexaLearnEnrollment.upsert({where,create:{userId:user.id,courseId:course.id,saved:b.saved},update:{saved:b.saved}});return reply("OK");}
  if(b.action==="start"){if(!row?.startedAt)await db.vexaLearnEnrollment.upsert({where,create:{userId:user.id,courseId:course.id,startedAt:new Date()},update:{startedAt:new Date()}});return reply("OK");}
  if(!row?.startedAt)return reply("START_REQUIRED",403);
  const lesson=course.lessons.find(l=>l.id===b.lessonId);if(!lesson)return reply("NOT_FOUND",404);
  const next=course.lessons.find(l=>!row.lessons.some(p=>p.lessonId===l.id&&p.passedAt));
  if(next?.id!==lesson.id)return reply("LESSON_ORDER",409);
  const score=grade(lesson,b.answers);if(score===null)return reply("INVALID_DATA",400);
  const previous=row.lessons.find(p=>p.lessonId===lesson.id);const now=new Date();
  if(previous&&now.getTime()-previous.lastAttemptAt.getTime()<15000)return reply("RATE_LIMIT",429);
  const passed=score===lesson.questions.length;
  await db.vexaLearnLesson.upsert({where:{enrollmentId_lessonId:{enrollmentId:row.id,lessonId:lesson.id}},create:{enrollmentId:row.id,lessonId:lesson.id,lastAttemptAt:now,attempts:1,passedAt:passed?now:null},update:{lastAttemptAt:now,attempts:{increment:1},passedAt:passed?now:null}});
  const complete=passed&&course.lessons.every(l=>l.id===lesson.id||row.lessons.some(p=>p.lessonId===l.id&&p.passedAt));
  if(complete&&!row.certificateId){const me=await db.user.findUniqueOrThrow({where:{id:user.id},select:{name:true}});await db.vexaLearnEnrollment.update({where:{id:row.id},data:{completedAt:now,certificateId:randomUUID(),certificateName:me.name}});}
  return json({passed,score,total:lesson.questions.length,complete});
 },{isolationLevel:"Serializable"});}catch(e){console.error("LEARN_WRITE",e instanceof Error?e.name:"Unknown");return reply(conflict(e)?"RETRY":"SERVER_ERROR",conflict(e)?409:500);}
}
