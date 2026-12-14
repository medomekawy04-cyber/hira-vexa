"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AuthInput } from "./AuthFields";
import styles from "./auth.module.css";

const messages: Record<string, string> = {
  VERIFY_EMAIL_FIRST: "وثّق بريدك الإلكتروني أولًا قبل طلب رسالة SMS.",
  NOT_CONFIGURED: "خدمة SMS Misr لم يتم تفعيلها بعد.",
  NO_PHONE: "رقم الهاتف المسجل غير صالح.",
  WAIT_OR_LIMIT: "انتظر دقيقة قبل إعادة الإرسال. الحد الأقصى 5 مرات خلال 24 ساعة.",
  INVALID_CODE: "الرمز غير صحيح أو انتهت صلاحيته أو استُنفدت المحاولات.",
  DELIVERY_FAILED: "تعذر إرسال الرسالة. حاول لاحقًا.",
  UNAUTHORIZED: "انتهت الجلسة. سجل الدخول مرة أخرى.",
  RETRY: "حدث تعارض مؤقت. حاول مرة أخرى.",
};
export default function PhoneVerification({ userId, initialStatus }: { userId: string; initialStatus?: "verified" | "unverified" | "missing" }) {
  const [status, setStatus] = useState<"loading" | "verified" | "unverified" | "missing" | "error">(initialStatus ?? "loading");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (initialStatus && reload === 0) return;
    const controller = new AbortController();
    fetch("/api/phone-verification", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed");
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (data.userId !== userId) throw new Error("Account changed");
        setStatus(data.phoneVerified ? "verified" : data.hasPhone ? "unverified" : "missing");
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [initialStatus, userId, reload]);
  async function act(action: "send" | "verify") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/phone-verification", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, userId, ...(action === "verify" ? { code } : {}) }) });
      const data = await response.json();
      if (!response.ok) { setMessage(messages[data.message] ?? "تعذر إكمال العملية. حاول مرة أخرى."); return; }
      if (data.message === "VERIFIED") { setStatus("verified"); setCode(""); }
      if (data.message === "SENT") { setSent(true); setCode(""); setMessage("تم قبول طلب الإرسال. انتظر وصول الرمز إلى هاتفك."); }
    } catch { setMessage("تعذر الاتصال بالخادم."); }
    finally { lock.current = false; setBusy(false); }
  }
  function verify(e: FormEvent<HTMLFormElement>) { e.preventDefault(); void act("verify"); }
  return <section className={styles.verification}>
    <h2 >توثيق رقم الهاتف</h2>
    {status === "loading" && <p className="mt-3 text-sm text-slate-500">جاري التحقق من الحالة...</p>}
    {status === "verified" && <p className="mt-3 font-medium text-green-700">✓ تم التحقق من رقم الهاتف</p>}
    {status === "missing" && <p className="mt-3 text-sm text-slate-500">رقم الهاتف المسجل غير صالح للتوثيق.</p>}
    {status === "error" && <button type="button" className="vexa-ui-button mt-3" onClick={() => { setStatus("loading"); setReload((n) => n + 1); }}>تعذر تحميل الحالة - إعادة المحاولة</button>}
    {status === "unverified" && <>
      <p className="mt-3 text-sm text-slate-500">رقم هاتفك غير موثق. اطلب رمزًا مكونًا من 6 أرقام، صالح لمدة 5 دقائق.</p>
      <button type="button" disabled={busy} onClick={() => void act("send")} className={`mt-3 ${styles.action}`}>{busy ? "جاري التنفيذ..." : sent ? "إعادة إرسال الرمز" : "إرسال رمز التحقق"}</button>
      <form onSubmit={verify} >
        <AuthInput label="رمز التحقق" icon="shield" type="text" dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ""))} placeholder="000000" />
        <button type="submit" disabled={busy || code.length !== 6} className="vexa-ui-button">تأكيد الرمز</button>
      </form>
    </>}
    {message && <p role="status" className="mt-4 text-sm text-slate-700">{message}</p>}
  </section>;
}