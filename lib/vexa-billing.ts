import type { Prisma } from "../generated/prisma/client";

export const catalog = {
  SEEKER_VIP: {name:"Vexa VIP",role:"JOB_SEEKER",amountMinor:4900},
  BUSINESS_PRO: {name:"Vexa Business Pro",role:"EMPLOYER",amountMinor:29900},
  EXTRA_JOB: {name:"نشر وظيفة إضافية",role:"EMPLOYER",amountMinor:2500},
} as const;
export type Sku = keyof typeof catalog;
export const PERIOD_MS=30*86400000;
export function testBillingEnabled(){return process.env.NODE_ENV==="development"&&process.env.VEXA_BILLING_TEST_MODE==="true";}
export function planLimits(role:string,active:boolean){
  return {plan:active?(role==="EMPLOYER"?"BUSINESS_PRO":"SEEKER_VIP"):"FREE",aiLimit:active?100:5,jobLimit:role==="EMPLOYER"?(active?20:10):0};
}
export async function entitlements(db:Pick<Prisma.TransactionClient,"vexaBillingOrder">,userId:string,role:string,now=new Date()){
  const sku=role==="EMPLOYER"?"BUSINESS_PRO":"SEEKER_VIP";
  const enabled=testBillingEnabled()&&(role==="JOB_SEEKER"||role==="EMPLOYER");
  const active=enabled?await db.vexaBillingOrder.findFirst({where:{userId,sku,status:"TEST_COMPLETED",startsAt:{lte:now},endsAt:{gt:now}},orderBy:{endsAt:"desc"},select:{endsAt:true}}):null;
  const latest=active?await db.vexaBillingOrder.findFirst({where:{userId,sku,status:"TEST_COMPLETED",endsAt:{gt:now}},orderBy:{endsAt:"desc"},select:{endsAt:true}}):null;
  const credits=enabled&&role==="EMPLOYER"?await db.vexaBillingOrder.count({where:{userId,sku:"EXTRA_JOB",status:"TEST_COMPLETED",consumedAt:null}}):0;
  return {...planLimits(role,!!active),expiresAt:latest?.endsAt??active?.endsAt??null,credits,test:!!active};
}
export function effectiveJobLimit(used:number,base:number,credits:number){return Math.max(used,base)+credits;}
