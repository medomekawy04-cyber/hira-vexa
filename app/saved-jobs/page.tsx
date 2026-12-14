"use client";
import Link from "next/link";
import VexaPageBanner from "../../components/VexaPageBanner";
import VexaJobTabs from "../../components/VexaJobTabs";
import { useEffect,useState } from "react";
import { jobs } from "../../data/jobs";
import { useSavedJobsState, refreshSavedJobs, toggleSavedJob } from "../../lib/savedJobs";
import type { PublicJob } from "../../lib/public-job-types";
export default function SavedJobsPage(){
  const {ids,status,busy,message}=useSavedJobsState(); const [live,setLive]=useState<PublicJob[]>([]); const [loaded,setLoaded]=useState(""); const [error,setError]=useState(false); const [reload,setReload]=useState(0);
  const key=ids.filter(id=>id<0).join(",");
  useEffect(()=>{const controller=new AbortController();const values=key?key.split(","):[];async function load(){try{const rows:PublicJob[]=[];for(let i=0;i<values.length;i+=100){const r=await fetch(`/api/public-jobs?ids=${values.slice(i,i+100).join(",")}`,{cache:"no-store",signal:controller.signal});if(!r.ok)throw new Error();rows.push(...(await r.json()).jobs);}if(!controller.signal.aborted){setLive(rows);setLoaded(key);setError(false);}}catch{if(!controller.signal.aborted)setError(true);}}void load();return()=>controller.abort();},[key,reload]);
  const available=[...live,...(process.env.NODE_ENV==="development"?jobs:[])];
  return <main dir="rtl" className="vexa-page"><VexaPageBanner kind="jobs" title="الوظائف المحفوظة" description="ارجع إلى الفرص التي حفظتها."/><VexaJobTabs current="/saved-jobs" seeker/><section className="min-w-0">
    {status==="loading"?<p className="mt-6">جاري التحميل...</p>:status==="guest"?<Link href="/login" className="vexa-ui-button">سجل الدخول</Link>:status==="error"?<button onClick={()=>void refreshSavedJobs()} className="vexa-ui-button">إعادة المحاولة</button>:<><p className="text-sm">عدد الوظائف المحفوظة: {ids.length}</p>{error&&<button onClick={()=>{setError(false);setReload(n=>n+1);}} className="vexa-ui-button mt-3">تعذر تحميل التفاصيل — أعد المحاولة</button>}{loaded!==key&&!error&&<p>جاري تحميل التفاصيل...</p>}
    <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">{ids.map(id=>{const job=available.find(j=>j.id===id);return <article key={id} className="vexa-ui-panel">{job&&(id>=0||loaded===key&&!error)?<><h2 className="text-xl font-bold">{job.title}</h2><p className="mt-2 text-slate-500">{job.company}{id>0?" · تجريبية":""}</p><p className="mt-2">{job.governorate} - {job.location}</p><p className="mt-3 font-bold">{job.salary}</p><Link href={`/jobs/${id}`} className="vexa-ui-primary mt-4 w-full">عرض الوظيفة</Link></>:<p>{id<0&&(loaded!==key||error)?"تفاصيل الوظيفة غير محملة":"الوظيفة غير متاحة حاليًا"}</p>}<button disabled={busy} onClick={()=>void toggleSavedJob(id)} className="vexa-ui-button mt-3 w-full text-red-600">إزالة من المحفوظات</button></article>})}</div>{ids.length===0&&<p className="vexa-ui-panel vexa-ui-empty">لم تحفظ وظائف بعد.</p>}</>}{message&&<p role="alert" className="mt-4 text-red-600">{message}</p>}</section></main>;
}
