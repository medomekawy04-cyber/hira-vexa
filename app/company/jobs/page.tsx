"use client";

import VexaPageBanner from "../../../components/VexaPageBanner";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { categories, governorates } from "../../../data/jobs";

type FormDataJob = {title:string;category:string;governorate:string;city:string;workType:string;salaryMin:number|null;salaryMax:number|null;vacancies:number;description:string;requirements:string;workHours:string|null;daysOff:string|null};
type Job = FormDataJob & {id:string;status:"DRAFT"|"PUBLISHED"|"CLOSED"};
type Result = {jobs:Job[];used:number;limit:number;canPublish:boolean};
const empty = ():FormDataJob => ({title:"",category:"",governorate:"",city:"",workType:"دوام كامل",salaryMin:null,salaryMax:null,vacancies:1,description:"",requirements:"",workHours:"",daysOff:""});
const field = "vexa-ui-field mt-2";
const button = "vexa-ui-button";
const labels = {DRAFT:"مسودة",PUBLISHED:"منشورة",CLOSED:"مغلقة"};
const errors:Record<string,string> = {INVALID_DATA:"راجع البيانات والراتب والحقول المطلوبة.",VERIFICATION_REQUIRED:"يجب توثيق النشاط والبريد والهاتف قبل النشر.",MONTHLY_LIMIT:"استهلكت حصة النشر المتاحة. راجع الباقات والأرصدة.",DRAFT_LIMIT:"وصلت للحد الأقصى للمسودات (50).",INVALID_STATE:"لا يمكن تنفيذ هذا الإجراء على حالة الإعلان الحالية.",RETRY:"حدث تحديث متزامن. حدّث القائمة وحاول مرة أخرى.",NOT_FOUND:"الوظيفة غير موجودة.",FORBIDDEN:"ليس لديك الصلاحية.",UNAUTHENTICATED:"سجّل الدخول مرة أخرى."};
export default function CompanyJobsPage(){
  const [result,setResult]=useState<Result|null>(null);
  const [status,setStatus]=useState("loading");
  const [reload,setReload]=useState(0);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const [form,setForm]=useState<FormDataJob>(empty);
  const [editing,setEditing]=useState<string|null>(null);
  useEffect(()=>{const controller=new AbortController();fetch("/api/company/jobs",{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok){if(!controller.signal.aborted){setResult(null);setStatus(r.status===401?"guest":r.status===403?"forbidden":"error");}return;}const data=await r.json();if(!controller.signal.aborted){setResult(data);setStatus("ready");}}).catch(()=>{if(!controller.signal.aborted){setResult(null);setStatus("error");}});return()=>controller.abort();},[reload]);
  function change<K extends keyof FormDataJob>(key:K,value:FormDataJob[K]){setForm(old=>({...old,[key]:value}));}
  function edit(job:Job){const {title,category,governorate,city,workType,salaryMin,salaryMax,vacancies,description,requirements,workHours,daysOff}=job;setForm({title,category,governorate,city,workType,salaryMin,salaryMax,vacancies,description,requirements,workHours,daysOff});setEditing(job.id);setError("");window.scrollTo({top:0,behavior:"smooth"});}
  async function act(body:object,success:string,reset=false){if(busy)return;setBusy(true);setError("");setNotice("");try{const r=await fetch("/api/company/jobs",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const data=await r.json();if(!r.ok){setError(errors[data.message]??"تعذر تنفيذ العملية.");setReload(n=>n+1);return;}if(reset){setForm(empty());setEditing(null);}setNotice(success);setStatus("loading");setReload(n=>n+1);}catch{setError("تعذر الاتصال بالخادم. حدّث القائمة قبل إعادة المحاولة.");}finally{setBusy(false);}}
  function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();void act(editing?{action:"update",id:editing,data:form}:{action:"create",data:form},editing?"تم حفظ التعديلات.":"تم حفظ المسودة.",true);}
  return <main dir="rtl" className="min-h-screen bg-slate-50 px-6 py-10 text-slate-900"><section className="mx-auto max-w-5xl space-y-5">
    <VexaPageBanner icon="bag" title="إدارة الوظائف" description="أنشئ المسودات وتابع الوظائف المنشورة." actions={<Link href="/company/dashboard" className="vexa-ui-button">لوحة تحكم الشركة</Link>} />
    {error&&<p role="alert" className="rounded-xl bg-red-50 p-4 text-red-700">{error}</p>}{notice&&<p role="status" className="rounded-xl bg-blue-50 p-4 text-blue-700">{notice}</p>}
    {status==="loading"?<p>جاري التحميل...</p>:status==="guest"?<Link href="/login" className="text-blue-600">سجل الدخول</Link>:status==="forbidden"?<p>هذه الصفحة لأصحاب الأعمال فقط.</p>:status!=="ready"||!result?<button className={button} onClick={()=>{setStatus("loading");setReload(n=>n+1);}}>إعادة المحاولة</button>:<>
    <div className="rounded-2xl border border-slate-200 bg-white p-5"><p className="font-bold">إجمالي حصة النشر المتاحة: {result.used} / {result.limit}</p><p className="mt-2 text-sm text-slate-500">يتجدد حد الباقة أول كل شهر بتوقيت القاهرة. الرصيد الإضافي يُستهلك عند تجاوز الحد. إغلاق الإعلان لا يعيد الحصة.</p><Link href="/billing" className="mt-3 inline-block text-sm font-medium text-blue-700">الباقات والرصيد الإضافي</Link><Link href="/company/ads" className="mr-3 mt-3 inline-block text-sm font-medium text-blue-700">تمييز الوظائف المنشورة</Link>{!result.canPublish&&<p className="mt-3 text-sm text-blue-700">يمكنك حفظ المسودات الآن. <Link href="/company/verification" className="underline">استكمل التوثيق قبل النشر.</Link></p>}<p className="mt-3 text-sm text-slate-500">الإعلانات المنشورة تظهر للباحثين عن العمل ما دام النشاط مستوفيًا شروط التوثيق.</p></div>
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="text-xl font-bold">{editing?"تعديل الوظيفة":"إضافة وظيفة"}</h2><fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
      <label className="sm:col-span-2">المسمى الوظيفي<input className={field} required minLength={3} maxLength={150} value={form.title} onChange={e=>change("title",e.target.value)}/></label>
      <label>المجال<select className={field} required value={form.category} onChange={e=>change("category",e.target.value)}><option value="">اختر المجال</option>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
      <label>المحافظة<select className={field} required value={form.governorate} onChange={e=>change("governorate",e.target.value)}><option value="">اختر المحافظة</option>{governorates.map(g=><option key={g}>{g}</option>)}</select></label>
      <label>المدينة أو المركز<input className={field} required maxLength={100} value={form.city} onChange={e=>change("city",e.target.value)}/></label>
      <label>نوع العمل<select className={field} value={form.workType} onChange={e=>change("workType",e.target.value)}>{["دوام كامل","دوام جزئي","عن بعد"].map(t=><option key={t}>{t}</option>)}</select></label>
      <label>الراتب الشهري من (اختياري، جنيه)<input className={field} type="number" min={1} max={10000000} value={form.salaryMin??""} onChange={e=>change("salaryMin",e.target.value===""?null:Number(e.target.value))}/></label>
      <label>الراتب الشهري إلى (اختياري، جنيه)<input className={field} type="number" min={form.salaryMin??1} max={10000000} value={form.salaryMax??""} onChange={e=>change("salaryMax",e.target.value===""?null:Number(e.target.value))}/></label>
      <label>عدد الموظفين المطلوبين<input className={field} type="number" required min={1} max={1000} value={form.vacancies} onChange={e=>change("vacancies",Number(e.target.value))}/></label>
      <label>ساعات العمل<input className={field} maxLength={200} value={form.workHours??""} onChange={e=>change("workHours",e.target.value)}/></label>
      <label>الإجازات الأسبوعية<input className={field} maxLength={200} value={form.daysOff??""} onChange={e=>change("daysOff",e.target.value)}/></label>
      <label className="sm:col-span-2">وصف الوظيفة<textarea className={field} rows={4} required minLength={10} maxLength={5000} value={form.description} onChange={e=>change("description",e.target.value)}/></label>
      <label className="sm:col-span-2">المتطلبات والمؤهلات والخبرة<textarea className={field} rows={3} required minLength={3} maxLength={3000} value={form.requirements} onChange={e=>change("requirements",e.target.value)}/></label>
      <div className="flex flex-wrap gap-2 sm:col-span-2"><button type="submit" className="vexa-ui-primary">{busy?"جاري الحفظ...":editing?"حفظ التعديلات":"حفظ مسودة"}</button>{editing&&<button type="button" className={button} onClick={()=>{setEditing(null);setForm(empty());}}>إلغاء التعديل</button>}</div>
    </fieldset></form>
    <h2 className="text-xl font-bold">وظائفي ({result.jobs.length})</h2>{result.jobs.length===0?<p className="vexa-ui-empty">لم تضف وظائف بعد.</p>:result.jobs.map(job=><article key={job.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-lg font-bold">{job.title}</h3><span className="rounded-lg bg-slate-100 px-3 py-1 text-sm">{labels[job.status]}</span></div><p className="text-sm text-slate-600">{job.governorate} - {job.city} · {job.workType} · {job.vacancies} مطلوب</p><div className="flex flex-wrap gap-2">{job.status!=="CLOSED"&&<button disabled={busy} className={button} onClick={()=>edit(job)}>تعديل</button>}{job.status==="DRAFT"&&<><button disabled={busy||!result.canPublish||result.used>=result.limit} className="vexa-ui-primary" onClick={()=>void act({action:"publish",id:job.id},"تم نشر الإعلان.")}>نشر الوظيفة</button><button disabled={busy} className={button+" text-red-700"} onClick={()=>{if(window.confirm("حذف المسودة نهائيًا؟"))void act({action:"delete",id:job.id},"تم حذف المسودة.",editing===job.id);}}>حذف المسودة</button></>}{job.status==="PUBLISHED"&&<button disabled={busy} className={button} onClick={()=>{if(window.confirm("إغلاق الإعلان؟ لن يعود إلى حصتك المجانية."))void act({action:"close",id:job.id},"تم إغلاق الإعلان.",editing===job.id);}}>إغلاق الإعلان</button>}</div></article>)}
    </>}
  </section></main>;
}