import { NextRequest,NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "../../../../lib/prisma";
import { actor, conflict, privateHeaders, reply, sameOrigin } from "../../../../lib/employer-verification";
const schema=z.object({jobId:z.number().int().min(-2147483647).max(-1),userId:z.string().uuid(),status:z.enum(["reviewing","interview","accepted","rejected"]),interviewAt:z.string().datetime().optional(),interviewNote:z.string().trim().max(1000).optional()}).strict();
const transitions:Record<string,string[]>={pending:["reviewing","interview","accepted","rejected"],reviewing:["interview","accepted","rejected"],interview:["interview","accepted","rejected"]};
const statusTitles = {
  reviewing: "طلبك قيد المراجعة",
  interview: "تم تحديد موعد مقابلة",
  accepted: "تم قبول طلب التوظيف",
  rejected: "تم رفض طلب التوظيف",
};
const interviewDate = new Intl.DateTimeFormat("ar-EG", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Cairo" });
export async function GET(request:NextRequest){try{
  const user=await actor(request);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="EMPLOYER"||!user.emailVerified||!user.phoneVerified)return reply("FORBIDDEN",403);
  const employer=await prisma.employerProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});if(!employer||employer.verificationStatus!=="VERIFIED")return reply("VERIFICATION_REQUIRED",403);
  const rows=await prisma.jobApplication.findMany({where:{employerJob:{employerId:employer.id,employer:{verificationStatus:"VERIFIED",user:{isActive:true,role:"EMPLOYER",emailVerified:true,phoneVerified:true}}},user:{isActive:true,role:"JOB_SEEKER"}},orderBy:{createdAt:"desc"},select:{jobId:true,userId:true,title:true,status:true,createdAt:true,interviewAt:true,interviewNote:true,cv:{select:{name:true}},user:{select:{name:true,profile:{select:{governorate:true,city:true,category:true,qualification:true,experience:true,workType:true}}}}}});
  return NextResponse.json({applications:rows},{headers:privateHeaders});
}catch{return reply("SERVER_ERROR",500);}}
export async function POST(request:NextRequest){
  if(!sameOrigin(request)||!request.headers.get("content-type")?.toLowerCase().startsWith("application/json"))return reply("FORBIDDEN",403);
  const parsed=schema.safeParse(await request.json().catch(()=>null));if(!parsed.success)return reply("INVALID_DATA",400);const body=parsed.data;
  const time=body.interviewAt?new Date(body.interviewAt):null;
  if(body.status==="interview"&&(!time||!Number.isFinite(time.getTime())||time<=new Date()))return reply("INVALID_DATE",400);
  try{return await prisma.$transaction(async tx=>{
    const user=await actor(request,tx);if(!user)return reply("UNAUTHENTICATED",401);if(user.role!=="EMPLOYER"||!user.emailVerified||!user.phoneVerified)return reply("FORBIDDEN",403);
    const employer=await tx.employerProfile.findUnique({where:{userId:user.id},select:{id:true,verificationStatus:true}});if(!employer||employer.verificationStatus!=="VERIFIED")return reply("VERIFICATION_REQUIRED",403);
    const item=await tx.jobApplication.findFirst({where:{jobId:body.jobId,userId:body.userId,employerJob:{employerId:employer.id},user:{isActive:true,role:"JOB_SEEKER"}},select:{status:true,title:true,interviewAt:true,interviewNote:true}});
    if(!item)return reply("NOT_FOUND",404);if(!transitions[item.status]?.includes(body.status))return reply("INVALID_STATE",409);
    const scheduledAt = body.status === "interview" ? time : null;
    const note = body.status === "interview" ? body.interviewNote || null : null;
    if (body.status === item.status && scheduledAt?.getTime() === item.interviewAt?.getTime() && note === item.interviewNote) return reply("OK");
    await tx.jobApplication.update({where:{userId_jobId:{userId:body.userId,jobId:body.jobId}},data:{status:body.status,interviewAt:scheduledAt,interviewNote:note}});
    await tx.vexaNotification.create({data:{
      userId:body.userId,
      type:scheduledAt?"INTERVIEW":"APPLICATION_STATUS",
      title:statusTitles[body.status],
      body:scheduledAt?`${item.title} · ${interviewDate.format(scheduledAt)} بتوقيت القاهرة`:item.title,
      link:"/applications",
    }});
    return reply("OK");
  },{isolationLevel:"Serializable"});}catch(error){return reply(conflict(error)?"RETRY":"SERVER_ERROR",conflict(error)?409:500);}
}
