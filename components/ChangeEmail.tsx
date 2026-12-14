"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
const messages: Record<string, string> = {
  BAD_PASSWORD: "كلمة المرور الحالية غير صحيحة.", SAME_EMAIL: "هذا البريد هو المسجل في حسابك بالفعل.", EMAIL_UNAVAILABLE: "هذا البريد غير متاح للاستخدام.",
  WAIT_OR_LIMIT: "انتظر دقيقة قبل المحاولة التالية. الحد الأقصى 5 محاولات طلب خلال 24 ساعة.",
  INVALID_CODE: "الرمز غير صحيح أو انتهت صلاحيته أو استُنفدت المحاولات.", NOT_CONFIGURED: "خدمة البريد غير مفعلة.",
  DELIVERY_FAILED: "تعذر إرسال الرمز. تحقق من البريد وحاول لاحقًا.", UNAUTHORIZED: "انتهت الجلسة. سجل الدخول مرة أخرى.", RETRY: "حدث تعارض مؤقت. حاول مرة أخرى.", INVALID_INPUT: "راجع البيانات المدخلة.",
};
const field = "vexa-ui-field mt-2";
export default function ChangeEmail({ userId, currentEmail }: { userId: string; currentEmail: string }) {
  const [stage, setStage] = useState<"closed" | "send" | "verify" | "done">("closed");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (busy) return;
    const form = new FormData(e.currentTarget);
    const action = stage === "verify" ? "verify" : "send";
    const values = action === "send" ? { password: String(form.get("password") ?? "") } : { code: String(form.get("code") ?? "") };
    if (action === "send") { const password = form.get("password"); if (typeof password === "string" && new TextEncoder().encode(password).length > 72) { setMessage("كلمة المرور طويلة جدًا."); return; } }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/change-email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, userId, email, ...values }) });
      const data = await response.json();
      if (!response.ok) { setMessage(messages[data.message] ?? "تعذر إكمال العملية."); return; }
      if (data.message === "SENT") { setStage("verify"); setMessage("تم طلب إرسال الرمز للبريد الجديد. راجع صندوق الرسائل."); }
      else if (data.message === "CHANGED") {
        try { for (const key of ["userProfile", "governorate", "preferredCategory"]) localStorage.removeItem(key); window.dispatchEvent(new Event("profileUpdated")); } catch {}
        setStage("done"); setMessage(""); window.location.replace("/login");
      } else { setMessage("تعذر إكمال العملية."); }
    } catch { setMessage("تعذر الاتصال بالخادم."); }
    finally { setBusy(false); }
  }
  return <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6">
    <h2 className="text-xl font-bold">{currentEmail ? "تغيير البريد الإلكتروني" : "إضافة بريد إلكتروني"}</h2>
    <p className="mt-2 text-sm text-slate-500">لن يتغير بريدك الحالي إلا بعد تأكيد البريد الجديد. ستحتاج إلى تسجيل الدخول مجددًا بعد التغيير.</p>
    {stage === "closed" && <button type="button" onClick={() => setStage("send")} className="vexa-ui-button mt-4">{currentEmail ? "تغيير البريد" : "إضافة البريد"}</button>}
    {(stage === "send" || stage === "verify") && <>
      <form key={stage} onSubmit={submit} className="mt-4 space-y-4">
        <label className="block text-sm font-medium">البريد الإلكتروني الجديد<input type="email" dir="ltr" autoComplete="email" required maxLength={254} value={email} readOnly={stage === "verify"} disabled={busy} onChange={e => setEmail(e.target.value)} className={field} /></label>
        {stage === "send" ? <label className="block text-sm font-medium">كلمة المرور الحالية<input name="password" type="password" dir="ltr" autoComplete="current-password" minLength={8} maxLength={72} required disabled={busy} className={field} /></label> : <label className="block text-sm font-medium">رمز التحقق<input name="code" dir="ltr" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} disabled={busy} className={field} /></label>}
        <button type="submit" disabled={busy} className="vexa-ui-primary">{busy ? "جاري التنفيذ..." : stage === "send" ? "إرسال رمز التحقق" : "تأكيد البريد الجديد"}</button>
      </form>
      <div className="mt-4 flex flex-wrap gap-4 text-sm text-blue-600">
        {stage === "verify" && <button className="vexa-ui-button" type="button" disabled={busy} onClick={() => { setStage("send"); setMessage(""); }}>تعديل البريد أو إعادة الإرسال</button>}
        <button className="vexa-ui-button" type="button" disabled={busy} onClick={() => { setStage("closed"); setEmail(""); setMessage(""); }}>إغلاق</button>
      </div>
    </>}
    {stage === "done" && <Link href="/login" className="mt-4 block text-blue-600">تم تغيير البريد. سجل الدخول مجددًا.</Link>}
    {message && <p role="status" className="mt-4 text-sm text-slate-700">{message}</p>}
  </section>;
}