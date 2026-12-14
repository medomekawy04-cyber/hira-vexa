"use client";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import AuthShell from "../../../components/AuthShell";
import { AuthNotice } from "../../../components/AuthFields";
import styles from "../../../components/auth.module.css";

type Info = { userId: string; businessType: string; verificationStatus: "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED" | "NEEDS_INFO"; emailVerified: boolean; phoneVerified: boolean; verification: { reason: string | null; submittedAt: string } | null };
const labels = { NOT_SUBMITTED: "لم يبدأ التوثيق", PENDING: "قيد المراجعة", VERIFIED: "موثق", REJECTED: "مرفوض", NEEDS_INFO: "مطلوب استكمال البيانات" };
const errors: Record<string,string> = { INVALID_FILE: "اختر صورة JPG أو PNG صالحة بحد أقصى 5 ميجابايت.", FILE_TOO_LARGE: "حجم الملف كبير أو غير معروف.", VERIFY_EMAIL_FIRST: "وثّق بريدك أولًا.", WAIT: "انتظر دقيقة قبل إعادة التقديم.", NOT_ALLOWED: "لا يمكن رفع مستند في الحالة الحالية.", RETRY: "حاول مرة أخرى.", FORBIDDEN: "ليس لديك صلاحية." };
export default function EmployerVerificationPage() {
  const [info,setInfo] = useState<Info|null>(null);
  const [state,setState] = useState("loading");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [refresh,setRefresh] = useState(0);
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/employer-verification", { cache: "no-store", signal: controller.signal }).then(async r => {
      if (!r.ok) { if (!controller.signal.aborted) setState(r.status === 401 ? "guest" : r.status === 403 ? "forbidden" : "error"); return; }
      const data = await r.json(); if (!controller.signal.aborted) { setInfo(data); setState("ready"); }
    }).catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => controller.abort();
  },[refresh]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!info || lock.current) return;
    lock.current = true;
    const form = new FormData(e.currentTarget); form.set("userId", info.userId);
    setBusy(true); setMessage("");
    try {
      const r = await fetch("/api/employer-verification", { method: "POST", body: form });
      const data = await r.json();
      if (r.ok) { setMessage("تم تقديم المستند للمراجعة."); setState("loading"); setRefresh(n => n+1); }
      else setMessage(errors[data.message] ?? "تعذر تقديم المستند.");
    } catch { setMessage("تعذر الاتصال بالخادم."); } finally { lock.current = false; setBusy(false); }
  }
  return <AuthShell title="توثيق النشاط التجاري" description="راجع حالة التوثيق وقدّم مستند النشاط عند استيفاء المتطلبات." wide decorative={false} embedded>
    <div className="space-y-4">
      {state === "loading" ? <p>جاري التحميل...</p> : state === "guest" ? <Link href="/login" className="text-blue-600">سجل دخولك أولًا</Link> : state === "forbidden" ? <p>هذه الصفحة لأصحاب الأعمال فقط.</p> : state === "error" ? <button className="vexa-ui-button" onClick={() => {setState("loading");setRefresh(n=>n+1);}}>تعذر التحميل — إعادة المحاولة</button> : info && <>
        <AuthNotice tone={info.verificationStatus === "VERIFIED" ? "success" : "info"}>{labels[info.verificationStatus]}</AuthNotice>
        <p>البريد الإلكتروني: {info.emailVerified ? "موثق" : "غير موثق"}</p><p>رقم الهاتف: {info.phoneVerified ? "موثق" : "غير موثق"}</p>
        {!info.phoneVerified && <p className="text-sm text-slate-500">يمكن تقديم المستند الآن، لكن الاعتماد النهائي يحتاج توثيق الهاتف.</p>}
        {info.verification?.reason && <p className="rounded-xl bg-slate-50 p-4">ملاحظات الإدارة: {info.verification.reason}</p>}
        {info.verificationStatus === "PENDING" && <p>تم تقديم المستند وهو في انتظار المراجعة.</p>}
        {info.verificationStatus === "VERIFIED" && <p>تمت الموافقة على النشاط.</p>}
        {!["VERIFIED","PENDING"].includes(info.verificationStatus) && (info.emailVerified ? <form onSubmit={submit} className="space-y-4">
          <p className="text-sm text-slate-600">{info.businessType === "INDIVIDUAL" ? "ارفع مستندًا مناسبًا يثبت نشاطك وصفتك كصاحب عمل." : "ارفع صورة واضحة لمستند يثبت النشاط (مثل السجل التجاري أو الترخيص المناسب)."}</p>
          <p className="rounded-xl bg-blue-50 p-4 text-sm text-blue-700">مرحلة التطوير: استخدم مستندًا وهميًا فقط. الصورة خاصة بالمراجعة وليست عامة. لا ترفع بيانات هوية حقيقية الآن.</p>
          <label className="block font-medium">مستند النشاط (JPG / PNG، حتى 5 ميجابايت)<input name="document" type="file" accept="image/jpeg,image/png" required className="mt-2 block"/></label>
          <button disabled={busy} className={`${styles.action} w-full`}>{busy ? "جاري الرفع..." : "إرسال للمراجعة"}</button>
        </form> : <Link href="/verify-account" className={styles.link}>وثّق بريدك الإلكتروني أولًا</Link>)}
      </>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </div>
    <p className={styles.foot}><Link href="/company/dashboard" className={styles.link}>العودة إلى لوحة التحكم</Link></p>
  </AuthShell>;
}
