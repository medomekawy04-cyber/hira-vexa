"use client";

import VexaPageBanner from "../../components/VexaPageBanner";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

const labels = { EXPERIENCE: "الخبرات", SKILL: "المهارات", GOAL: "الأهداف وخطة التطوير", CERTIFICATE: "الشهادات والدورات", ACHIEVEMENT: "الإنجازات", INTERVIEW: "التحضير للمقابلات" } as const;
type Kind = keyof typeof labels;
type Draft = {kind:Kind;title:string;organization:string;detail:string;startDate:string;endDate:string;targetDate:string;progress:number;level:number;includeInCv:boolean};
type Entry = Draft & {id:string;updatedAt:string};
type Me = {id:string;name:string;profile:{category:string|null;qualification:string|null;governorate:string}|null};
type Data = {me:Me;items:Entry[]};
const kinds = Object.keys(labels) as Kind[];
const empty = (kind:Kind):Draft => ({kind,title:"",organization:"",detail:"",startDate:"",endDate:"",targetDate:"",progress:0,level:1,includeInCv:false});
const panel = "vexa-ui-panel";
const field = "vexa-ui-field mt-2";
const btn = "vexa-ui-button";
const primary = "vexa-ui-primary";
const levels = ["", "مبتدئ", "أساسي", "متوسط", "متقدم", "خبير"];
const errors:Record<string,string> = {UNAUTHENTICATED:"سجل الدخول مرة أخرى.",FORBIDDEN:"هذه المساحة للباحثين عن عمل.",ACCOUNT_CHANGED:"تم تغيير الحساب. أعد تحميل الصفحة.",INVALID_DATA:"راجع البيانات والتواريخ المدخلة.",LIMIT:"وصلت إلى الحد المسموح وهو 300 سجل.",NOT_FOUND:"هذا السجل غير متاح.",RETRY:"تم تعديل البيانات في مكان آخر. حدّث الصفحة وحاول مجددًا."};
function dates(item:Draft){return item.kind==="EXPERIENCE" ? `${item.startDate} — ${item.endDate || "حتى الآن"}` : item.startDate || item.targetDate;}
function todayCairo(){return new Intl.DateTimeFormat("sv-SE",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function EntryForm({initial,busy,onSubmit,onCancel}:{initial:Draft;busy:boolean;onSubmit:(d:Draft)=>void;onCancel:()=>void}){
 const [d,setD]=useState<Draft>(initial);
 const set=<K extends keyof Draft>(key:K,value:Draft[K])=>setD(old=>({...old,[key]:value}));
 const dated=["EXPERIENCE","CERTIFICATE","ACHIEVEMENT"].includes(d.kind);
 const cv=! ["GOAL","INTERVIEW"].includes(d.kind);
 return <form className={panel+" space-y-4"} onSubmit={(e:FormEvent)=>{e.preventDefault();onSubmit(d);}}>
  <h2 className="text-xl font-bold">{labels[d.kind]}</h2>
  <label className="block text-sm font-medium">{d.kind==="INTERVIEW"?"اسم الوظيفة أو سؤال المقابلة":"العنوان"}<input required maxLength={120} value={d.title} onChange={e=>set("title",e.target.value)} className={field}/></label>
  {dated&&<label className="block text-sm">{d.kind==="EXPERIENCE"?"جهة العمل":"الجهة (اختياري)"}<input maxLength={120} value={d.organization} onChange={e=>set("organization",e.target.value)} className={field}/></label>}
  <div className="grid gap-3 sm:grid-cols-2">
  {dated&&<label className="block text-sm">{d.kind==="EXPERIENCE"?"تاريخ البداية":"التاريخ (اختياري)"}<input required={d.kind==="EXPERIENCE"} type="date" min="1900-01-01" max="2100-12-31" value={d.startDate} onChange={e=>set("startDate",e.target.value)} className={field}/></label>}
  {d.kind==="EXPERIENCE"&&<label className="block text-sm">تاريخ النهاية (فارغ إذا كنت مستمرًا)<input type="date" min={d.startDate||"1900-01-01"} max="2100-12-31" value={d.endDate} onChange={e=>set("endDate",e.target.value)} className={field}/></label>}
  {(d.kind==="GOAL"||d.kind==="INTERVIEW")&&<label className="block text-sm">{d.kind==="GOAL"?"الموعد المستهدف":"موعد المقابلة"} (اختياري)<input type="date" min="1900-01-01" max="2100-12-31" value={d.targetDate} onChange={e=>set("targetDate",e.target.value)} className={field}/></label>}
  {d.kind==="SKILL"&&<label className="block text-sm">مستوى الإتقان (تقييم ذاتي)<select value={d.level} onChange={e=>set("level",Number(e.target.value))} className={field}>{levels.slice(1).map((v,i)=><option key={v} value={i+1}>{v}</option>)}</select></label>}
  {d.kind==="GOAL"&&<label className="block text-sm">الإنجاز: {d.progress}%<input type="range" min={0} max={100} step={5} value={d.progress} onChange={e=>set("progress",Number(e.target.value))} className="mt-4 block w-full accent-blue-600"/></label>}
  </div>
  <label className="block text-sm">{d.kind==="INTERVIEW"?"الأسئلة والإجابات وملاحظات التدريب":d.kind==="GOAL"?"خطوات التنفيذ والمهارات المطلوبة":"الوصف والملاحظات"}<textarea rows={4} maxLength={2000} value={d.detail} onChange={e=>set("detail",e.target.value)} className={field}/></label>
  {cv&&<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.includeInCv} onChange={e=>set("includeInCv",e.target.checked)}/> تضمين هذا السجل في سيرتي الذاتية عند طباعتها</label>}
  <div className="flex gap-2"><button className={primary} disabled={busy}>{busy?"جاري الحفظ...":"حفظ"}</button><button type="button" className={btn} disabled={busy} onClick={onCancel}>إلغاء</button></div>
 </form>;
}
function Cv({data}:{data:Data}){
 const chosen=data.items.filter(x=>x.includeInCv&&x.kind!=="GOAL"&&x.kind!=="INTERVIEW");
 return <div className="space-y-3"><div className="flex flex-wrap items-center gap-3"><button className={primary} onClick={()=>window.print()}>طباعة / حفظ PDF</button><p className="text-sm text-slate-500">راجع المحتوى قبل مشاركته. أضف عناصر السيرة من أقسام المسار الوظيفي.</p></div><article id="vexa-cv" className="rounded-2xl border border-slate-200 bg-white p-8 text-slate-900" dir="rtl"><header className="border-b border-slate-300 pb-5"><h2 className="text-3xl font-bold">{data.me.name}</h2><p className="mt-2 text-slate-600">{[data.me.profile?.category,data.me.profile?.governorate].filter(Boolean).join(" · ")}</p>{data.me.profile?.qualification&&<p className="mt-2">المؤهل: {data.me.profile.qualification}</p>}</header>{!chosen.length&&<p className="mt-5 text-slate-500">لم تحدد عناصر للسيرة بعد.</p>}{kinds.filter(k=>chosen.some(e=>e.kind===k)).map(k=><section key={k} className="mt-6"><h3 className="border-b border-slate-200 pb-2 text-lg font-bold">{labels[k]}</h3>{chosen.filter(e=>e.kind===k).sort((a,b)=>b.startDate.localeCompare(a.startDate)).map(e=><div key={e.id} className="cv-entry mt-3"><h4 className="font-bold break-words">{e.title}{e.organization?` — ${e.organization}`:""}</h4><p className="text-sm text-slate-600">{e.kind==="SKILL"?levels[e.level]:dates(e)}</p>{e.detail&&<p className="mt-1 whitespace-pre-wrap break-words text-sm">{e.detail}</p>}</div>)}</section>)}</article><style>{`@media print { body:has(#vexa-cv) *:not(:has(#vexa-cv)):not(#vexa-cv):not(#vexa-cv *) { display: none !important; } body:has(#vexa-cv), body *:has(#vexa-cv) { display: block !important; min-height: 0 !important; height: auto !important; max-width: none !important; margin: 0 !important; padding: 0 !important; background: white !important; } #vexa-cv { width: 100%; border: none; padding: 0; border-radius: 0; } .cv-entry { break-inside: avoid; } @page { margin: 15mm; } }`}</style></div>;
}
export default function CareerPage(){
 const [data,setData]=useState<Data|null>(null); const [status,setStatus]=useState("loading"); const [tab,setTab]=useState<Kind|"CV">("GOAL"); const [edit,setEdit]=useState<Entry|"new"|null>(null); const [busy,setBusy]=useState(false); const [notice,setNotice]=useState(""); const [version,setVersion]=useState(0);
 useEffect(()=>{const c=new AbortController();void(async()=>{try{const r=await fetch("/api/career",{cache:"no-store",signal:c.signal});if(c.signal.aborted)return;if(!r.ok){setData(null);setStatus(r.status===401?"guest":r.status===403?"forbidden":"error");return;}const next:Data=await r.json();if(c.signal.aborted)return;setData(next);setStatus("ready");}catch{if(!c.signal.aborted){setData(null);setStatus("error");}}})();return()=>c.abort();},[version]);
 useEffect(()=>{function check(){if(document.visibilityState==="visible"){setData(null);setEdit(null);setStatus("loading");setVersion(v=>v+1);}}window.addEventListener("focus",check);document.addEventListener("visibilitychange",check);return()=>{window.removeEventListener("focus",check);document.removeEventListener("visibilitychange",check);};},[]);
 function reload(){setStatus("loading");setData(null);setEdit(null);setVersion(v=>v+1);}
 async function send(body:object){if(!data||busy)return;setBusy(true);setNotice("");try{const r=await fetch("/api/career",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,actorId:data.me.id})});const d=await r.json().catch(()=>({}));if(!r.ok){if(r.status===401||r.status===403||d.message==="ACCOUNT_CHANGED")reload();throw new Error(errors[d.message]||"تعذر تنفيذ العملية.");}setNotice("تم حفظ التغيير بنجاح.");reload();}catch(e){setNotice(e instanceof Error?e.message:"تعذر الاتصال بالخادم.");}finally{setBusy(false);}}
 const goals=data?.items.filter(e=>e.kind==="GOAL")??[]; const percent=goals.length?Math.round(goals.reduce((s,e)=>s+e.progress,0)/goals.length):0;
 const today=todayCairo(); const deadlines=(data?.items??[]).filter(e=>e.targetDate&&(e.kind==="GOAL"&&e.progress<100||e.kind==="INTERVIEW"));
 const upcoming=deadlines.filter(e=>e.targetDate>=today).sort((a,b)=>a.targetDate.localeCompare(b.targetDate)).slice(0,5);
 const overdue=deadlines.filter(e=>e.kind==="GOAL"&&e.targetDate<today);
 return <main dir="rtl" className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900"><section className="mx-auto max-w-5xl space-y-5"><VexaPageBanner icon="chart" title="مسيرتي" description="تابع تقدمك، وطوّر مهاراتك، وجهّز سيرتك الذاتية. بيانات هذه المساحة خاصة بحسابك." />
 {notice&&<p role="status" className={panel}>{notice}</p>}
 {status==="guest"?<Link href="/login" className={primary}>سجل الدخول</Link>:status==="forbidden"?<p className={panel}>هذه المساحة للباحثين عن عمل.</p>:status==="error"?<button className={btn} onClick={reload}>تعذر التحميل — إعادة المحاولة</button>:!data?<p role="status">جاري التحميل...</p>:<>
 <div className="grid gap-4 md:grid-cols-2"><section className={panel}><h2 className="font-bold">متوسط تقدم أهدافي</h2><p className="mt-4 text-4xl font-bold text-blue-700">{percent}%</p><div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-100"><div className="h-full rounded-full bg-blue-600" style={{width:`${percent}%`}}/></div><p className="mt-3 text-sm text-slate-500">{goals.filter(e=>e.progress===100).length} من {goals.length} أهداف مكتملة · تقييم ذاتي</p></section><section className={panel}><h2 className="font-bold">المواعيد القادمة</h2>{upcoming.length?upcoming.map(e=><p key={e.id} className="mt-2 text-sm break-words">{e.targetDate} · {e.title}</p>):<p className="mt-3 vexa-ui-empty">لا توجد مواعيد قادمة.</p>}{overdue.length>0&&<p className="mt-3 text-sm text-red-700">{overdue.length} أهداف تجاوزت موعدها.</p>}<p className="mt-3 text-xs text-slate-500">التذكيرات هنا داخل الصفحة فقط.</p></section></div>
 <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{kinds.map(k=><button key={k} type="button" className={panel+" text-right hover:border-blue-400"} onClick={()=>{setTab(k);setEdit(null);}}><p className="text-2xl font-bold text-blue-600">{data.items.filter(e=>e.kind===k).length}</p><p className="mt-1 text-sm">{labels[k]}</p></button>)}</div>
 <nav className="flex flex-wrap gap-2" aria-label="أقسام المسار الوظيفي">{kinds.map(k=><button className={tab===k?primary:btn} key={k} onClick={()=>{setTab(k);setEdit(null);}}>{labels[k]}</button>)}<button className={tab==="CV"?primary:btn} onClick={()=>{setTab("CV");setEdit(null);}}>السيرة الذاتية</button></nav>
 {tab==="CV"?<Cv data={data}/>:<><div className="flex items-center justify-between gap-2"><h2 className="text-xl font-bold">{labels[tab]}</h2><button disabled={busy} className={primary} onClick={()=>setEdit("new")}>+ إضافة</button></div>
 {edit&&<EntryForm key={edit==="new"?`new-${tab}`:edit.id} initial={edit==="new"?empty(tab):{kind:edit.kind,title:edit.title,organization:edit.organization,detail:edit.detail,startDate:edit.startDate,endDate:edit.endDate,targetDate:edit.targetDate,progress:edit.progress,level:edit.level,includeInCv:edit.includeInCv}} busy={busy} onCancel={()=>setEdit(null)} onSubmit={entry=>void send(edit==="new"?{action:"create",entry}:{action:"update",id:edit.id,version:edit.updatedAt,entry})}/>}
 {data.items.filter(e=>e.kind===tab).length===0?<p className={(panel+" text-slate-500")+" vexa-ui-empty"}>لا توجد سجلات بعد. أضف أول خطوة.</p>:data.items.filter(e=>e.kind===tab).map(e=><article key={e.id} className={panel+" space-y-3"}><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-bold break-words">{e.title}</h3>{e.organization&&<p className="text-sm text-slate-600">{e.organization}</p>}<p className="text-sm text-slate-500">{e.kind==="SKILL"?levels[e.level]:dates(e)}</p></div><div className="flex gap-2"><button disabled={busy} className={btn} onClick={()=>setEdit(e)}>تعديل</button><button disabled={busy} className={btn+" text-red-700"} onClick={()=>{if(window.confirm("حذف هذا السجل؟"))void send({action:"delete",id:e.id,version:e.updatedAt});}}>حذف</button></div></div>{e.kind==="GOAL"&&<><p className="text-sm text-blue-700">{e.progress}%</p><div className="h-2 rounded-full bg-slate-100"><div className="h-2 rounded-full bg-blue-600" style={{width:`${e.progress}%`}}/></div></>}{e.detail&&<p className="whitespace-pre-wrap break-words text-sm text-slate-700">{e.detail}</p>}{e.includeInCv&&<p className="text-xs text-blue-700">محدد للإدراج في السيرة الذاتية</p>}</article>)}</>}
 <p className="text-xs text-slate-500">السجلات لا تُنشر على المجتمع تلقائيًا. التقييمات والشهادات مدخلة ذاتيًا وليست موثقة من المنصة.</p></>}
 </section></main>;
}
