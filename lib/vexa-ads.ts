import type { Prisma } from "../generated/prisma/client";
import { visibleJob } from "./public-jobs";
import { entitlements, testBillingEnabled } from "./vexa-billing";
export const placements = ["JOBS", "HOME", "FEED", "STORIES"] as const;
export type Placement = typeof placements[number];
export const prices = {7:9900,15:16900,30:29900} as const;
export const endDate = (start:Date,days:number)=>new Date(start.getTime()+days*86400000);
export function dayKey(now:Date){const p=new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);return ["year","month","day"].map(k=>p.find(v=>v.type===k)?.value).join("-");}
export function activeCampaign(now:Date):Prisma.VexaAdCampaignWhereInput{return {testOnly:true,startsAt:{lte:now},endsAt:{gt:now},stoppedAt:null,job:visibleJob};}
export async function canSeeAds(db:Prisma.TransactionClient,user:{id:string;role:string}|null,now:Date){return testBillingEnabled()&&user?.role==="JOB_SEEKER"&&(await entitlements(db,user.id,user.role,now)).plan!=="SEEKER_VIP";}
export function jobContext(search:string,governorate:string,category:string,type:string):Prisma.EmployerJobWhereInput{
 const q=search.trim();return {...(governorate?{governorate}:{}),...(category?{category}:{}),...(type?{workType:type}:{}),...(q?{OR:[{title:{contains:q,mode:"insensitive"}},{city:{contains:q,mode:"insensitive"}},{governorate:{contains:q,mode:"insensitive"}},{category:{contains:q,mode:"insensitive"}},{employer:{businessName:{contains:q,mode:"insensitive"}}}]}:{})};
}

export async function boundedText(req:Request,max:number){if(!req.body||Number(req.headers.get("content-length")||0)>max)return null;const reader=req.body.getReader();const chunks:Uint8Array[]=[];let size=0;try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();return null;}chunks.push(value);}return Buffer.concat(chunks).toString("utf8");}finally{reader.releaseLock();}}
