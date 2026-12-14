"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import AuthNextLink from "./AuthNextLink";
import AuthShell from "./AuthShell";
import { AuthInput, AuthNotice, useAuthSubmission } from "./AuthFields";
import styles from "./auth.module.css";
import { safeNext } from "../lib/auth-policy";

const addressKey = "vexa-reset-address";
const requestedCopy = "إذا كان البريد مسجّل وموثّق، هيوصلك رمز عند توفر الإرسال. راجع الرسائل غير المرغوب فيها.";
const errors: Record<string, string> = {
  NOT_CONFIGURED: "خدمة إرسال البريد غير متاحة حاليًا.",
  INVALID_INPUT: "راجع البريد والرمز وكلمة المرور.",
  INVALID_CODE: "الرمز غير صحيح أو انتهت صلاحيته أو استُنفدت المحاولات.",
  RETRY: "حدث تعارض مؤقت. حاول مرة أخرى.",
};

export default function AuthRecovery({ reset = false }: { reset?: boolean }) {
  const [notice, setNotice] = useState<{ text: string; tone: "error" | "info" }>();
  const [done, setDone] = useState(false);
  const { busy, run } = useAuthSubmission();
  const emailField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!reset || !emailField.current) return;
    try {
      const address = sessionStorage.getItem(addressKey);
      if (address) emailField.current.value = address;
      sessionStorage.removeItem(addressKey);
    } catch { /* The email field can always be filled in manually. */ }
  }, [reset]);

  function send(action: "send" | "reset", email: string, details?: { password: string; code: string }) {
    void run(async () => {
      setNotice(undefined);
      try {
        const response = await fetch("/api/password-reset", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, email, ...details }),
        });
        const data = await response.json();
        if (!response.ok) {
          setNotice({ text: errors[data.message] ?? "تعذر إكمال العملية. حاول مرة أخرى.", tone: "error" });
          return;
        }
        if (action === "send" && data.message === "REQUESTED") {
          if (reset) {
            setNotice({ text: requestedCopy, tone: "info" });
            return;
          }
          try { sessionStorage.setItem(addressKey, email); } catch { /* The next form can ask for the email again. */ }
          const next = safeNext(new URLSearchParams(window.location.search).get("next"));
          window.location.assign(next ? "/reset-password?next=" + encodeURIComponent(next) : "/reset-password");
        } else if (action === "reset" && data.message === "RESET") {
          setDone(true);
        } else {
          setNotice({ text: "تعذر إكمال العملية. حاول مرة أخرى.", tone: "error" });
        }
      } catch {
        setNotice({ text: "تعذر الاتصال بالخادم.", tone: "error" });
      }
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const email = String(values.get("email") ?? "").trim();
    if (!reset) { send("send", email); return; }
    const password = String(values.get("password") ?? "");
    if (password !== values.get("confirm")) {
      setNotice({ text: "كلمتا المرور غير متطابقتين.", tone: "error" });
      return;
    }
    if (new TextEncoder().encode(password).byteLength > 72) {
      setNotice({ text: "كلمة المرور طويلة جدًا.", tone: "error" });
      return;
    }
    send("reset", email, { password, code: String(values.get("code") ?? "") });
  }

  return (
    <AuthShell title={done ? "اتغيّرت كلمة المرور" : reset ? "تعيين كلمة مرور جديدة" : "نسيت كلمة المرور؟"}
      description={done ? undefined : reset ? "أدخل البريد الموثق والرمز المرسل إليه. لو الرمز ما وصلش، راجع الرسائل غير المرغوب فيها." : "اطلب رمز استعادة على البريد الإلكتروني الموثق في حسابك."}>
      {done ? (
        <div className={styles.form}>
          <AuthNotice tone="success">تم إلغاء الجلسات القديمة. سجّل الدخول بكلمة المرور الجديدة.</AuthNotice>
          <AuthNextLink href="/login" className={styles.action}>تسجيل الدخول</AuthNextLink>
        </div>
      ) : (
        <>
          <form className={styles.form} onSubmit={submit} aria-busy={busy}>
            <AuthInput ref={emailField} name="email" label="البريد الإلكتروني" icon="mail" type="email" dir="ltr" required maxLength={254} autoComplete="email" />
            {reset && <>
              <AuthInput name="code" label="رمز التحقق" icon="shield" dir="ltr" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
              <AuthInput name="password" label="كلمة المرور الجديدة" icon="lock" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={72} required />
              <AuthInput name="confirm" label="تأكيد كلمة المرور" icon="lock" type="password" dir="ltr" autoComplete="new-password" minLength={8} maxLength={72} required />
            </>}
            {notice && <AuthNotice tone={notice.tone}>{notice.text}</AuthNotice>}
            <button type="submit" className={styles.action} disabled={busy}>{busy ? "جاري التنفيذ…" : reset ? "حفظ كلمة المرور" : "إرسال رمز التحقق"}</button>
          </form>
          <p className={styles.foot}>
            {reset ? <button type="button" className={styles.link} disabled={busy} onClick={() => {
              const field = emailField.current;
              if (field?.reportValidity()) send("send", field.value.trim());
            }}>إعادة طلب الرمز</button> : <AuthNextLink href="/reset-password" className={styles.link}>عندك رمز بالفعل؟</AuthNextLink>}
          </p>
          <p className={styles.foot}><AuthNextLink href="/login" className={styles.link}>العودة لتسجيل الدخول</AuthNextLink></p>
        </>
      )}
    </AuthShell>
  );
}
