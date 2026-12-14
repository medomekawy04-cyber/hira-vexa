"use client";

import VexaPageBanner from "../../../components/VexaPageBanner";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
type Item = { id: string; submittedAt: string; employer: { businessName: string; businessType: string; industry: string; governorate: string; city: string; user: { emailVerified: boolean; phoneVerified: boolean } } };
function Review({ item, onDone }: { item: Item; onDone: () => void }) {
  const [decision,setDecision] = useState("NEEDS_INFO");
  const [reason,setReason] = useState(""); const [busy,setBusy] = useState(false); const [message,setMessage] = useState("");
  const contacts = item.employer.user.emailVerified && item.employer.user.phoneVerified;
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if(busy) return; setBusy(true); setMessage("");
    try { const r = await fetch("/api/admin/employer-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id:item.id, decision, reason }) }); const data = await r.json(); if (r.ok) onDone(); else setMessage(data.message === "CONTACTS_REQUIRED" ? "يجب توثيق البريد والهاتف قبل الاعتماد." : "تعذر حفظ القرار. أعد تحميل الصفحة."); } catch { setMessage("تعذر الاتصال."); } finally { setBusy(false); }
  }
  return <article className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
    <h2 className="text-xl font-bold">{item.employer.businessName}</h2><p>{item.employer.industry} · {item.employer.governorate} - {item.employer.city}</p><p className="text-sm">البريد: {item.employer.user.emailVerified ? "موثق" : "غير موثق"} | الهاتف: {item.employer.user.phoneVerified ? "موثق" : "غير موثق"}</p>
    <a href={`/api/admin/employer-verification?document=${encodeURIComponent(item.id)}`} download className="inline-block text-blue-600 underline">تحميل صورة المستند للمراجعة</a>
    <form onSubmit={submit} className="space-y-3"><label className="block">القرار<select value={decision} onChange={e=>setDecision(e.target.value)} className="vexa-ui-field mt-2 block"><option value="NEEDS_INFO">طلب استكمال</option><option value="REJECTED">رفض</option><option value="VERIFIED" disabled={!contacts}>اعتماد النشاط</option></select></label>
      <label className="block">ملاحظات للمتقدم<textarea value={reason} onChange={e=>setReason(e.target.value)} required={decision!=="VERIFIED"} minLength={decision!=="VERIFIED"?5:0} maxLength={500} className="vexa-ui-field mt-2 block"/></label><button disabled={busy} className="vexa-ui-primary">حفظ القرار</button></form>{message && <p role="alert">{message}</p>}
  </article>;
}
export default function AdminReviewPage() {
  const [items,setItems] = useState<Item[]>([]); const [status,setStatus] = useState("loading"); const [reload,setReload] = useState(0);
  useEffect(()=>{const controller=new AbortController(); fetch("/api/admin/employer-verification",{cache:"no-store",signal:controller.signal}).then(async r=>{if(!r.ok){if(!controller.signal.aborted)setStatus(r.status===401?"guest":r.status===403?"forbidden":"error");return;} const data=await r.json();if(!controller.signal.aborted){setItems(data.items);setStatus("ready");}}).catch(()=>{if(!controller.signal.aborted)setStatus("error");});return()=>controller.abort();},[reload]);
  return <main dir="rtl" className="min-h-screen bg-slate-50 px-6 py-10"><section className="mx-auto max-w-4xl space-y-4"><VexaPageBanner icon="shield" title="مراجعة توثيق أصحاب الأعمال" description="حافظ على سرية المستندات وتجنّب الاحتفاظ بنسخ منها بعد المراجعة." actions={<Link href="/admin/dashboard" className="vexa-ui-button">لوحة الإدارة</Link>} />{status==="loading"?<p>جاري التحميل...</p>:status==="guest"?<Link href="/login" className="text-blue-600">تسجيل الدخول</Link>:status==="forbidden"?<p>هذه الصفحة للإدارة فقط، ويجب توثيق بريد حساب الإدارة.</p>:status==="error"?<button className="vexa-ui-button" onClick={()=>setReload(n=>n+1)}>إعادة المحاولة</button>:<><button onClick={()=>setReload(n=>n+1)} className="vexa-ui-button">تحديث القائمة</button>{items.length===0?<p className="vexa-ui-empty">لا توجد طلبات قيد المراجعة.</p>:items.map(item=><Review key={item.id} item={item} onDone={()=>setReload(n=>n+1)}/>)}</>}</section></main>;
}