// All money values are integer piastres. Times are local wall-clock values.
export type Basis = "MONTHLY" | "DAILY" | "HOURLY";
export type Attendance = "PRESENT" | "ABSENT" | "LEAVE" | "OFF";
export type Settings = {jobTitle:string;basis:Basis;base:number;overtimeRate:number;bonus:number;deduction:number;advance:number;otherExpense:number;savingsGoal:number};
export type Day = {date:string;status:Attendance;start:string;end:string;breakMinutes:number;overtimeMinutes:number;transport:number;food:number;otherExpense:number;note:string};
export const emptySettings: Settings = {jobTitle:"",basis:"MONTHLY",base:0,overtimeRate:0,bonus:0,deduction:0,advance:0,otherExpense:0,savingsGoal:0};
export const emptyDay = (date:string):Day => ({date,status:"PRESENT",start:"",end:"",breakMinutes:0,overtimeMinutes:0,transport:0,food:0,otherExpense:0,note:""});
export function validMonth(v:string){return /^20\d{2}-(0[1-9]|1[0-2])$/.test(v);}
export function validDate(v:string){if(!/^20\d{2}-\d{2}-\d{2}$/.test(v))return false;const d=new Date(v+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===v;}
export function workMinutes(d:Day){if(d.status!=="PRESENT"||!d.start||!d.end)return 0;const minutes=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3));return (minutes(d.end)-minutes(d.start)+1440)%1440-d.breakMinutes;}
export function validDay(d:Day){if(!validDate(d.date))return false;if(d.status!=="PRESENT")return !d.start&&!d.end&&!d.breakMinutes&&!d.overtimeMinutes;
 if(!d.start&&!d.end)return !d.breakMinutes&&!d.overtimeMinutes;
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.end))return false;
 return workMinutes(d)>0&&d.overtimeMinutes<=workMinutes(d);}
export function calculate(s:Settings, days:Day[]){
 const sum=(f:(d:Day)=>number)=>days.reduce((a,d)=>a+f(d),0);
 const present=days.filter(d=>d.status==="PRESENT").length;
 const absent=days.filter(d=>d.status==="ABSENT").length;
 const leave=days.filter(d=>d.status==="LEAVE").length;
 const minutes=sum(workMinutes), extraMinutes=sum(d=>d.status==="PRESENT"?d.overtimeMinutes:0), regularMinutes=minutes-extraMinutes;
 const base=s.basis==="MONTHLY"?s.base:s.basis==="DAILY"?s.base*present:Math.round(s.base*regularMinutes/60);
 const overtime=Math.round(s.overtimeRate*extraMinutes/60);
 const gross=base+overtime+s.bonus, payroll=gross-s.deduction-s.advance;
 const transport=sum(d=>d.transport),food=sum(d=>d.food),otherExpense=s.otherExpense+sum(d=>d.otherExpense),expenses=transport+food+otherExpense;
 const net=payroll-expenses;
 return {present,absent,leave,minutes,regularMinutes,extraMinutes,base,overtime,gross,payroll,transport,food,otherExpense,expenses,net,savingsGap:Math.max(0,s.savingsGoal-net)};
}
export function projected(base:number,bonus:number,deduction:number,days:number,transport:number,food:number,other:number){return base+bonus-deduction-days*(transport+food)-other;}
