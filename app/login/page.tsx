"use client";

import { useState, type FormEvent } from "react";
import AuthShell from "../../components/AuthShell";
import AuthNextLink from "../../components/AuthNextLink";
import { AuthInput, AuthNotice, useAuthSubmission } from "../../components/AuthFields";
import styles from "../../components/auth.module.css";
import { safeNext } from "../../lib/auth-policy";

export default function LoginPage() {
  const [error, setError] = useState("");
  const { busy, run } = useAuthSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void run(async () => {
      setError("");
      try {
        const next = safeNext(new URLSearchParams(window.location.search).get("next"));
        const response = await fetch("/api/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...Object.fromEntries(values), next: next ?? undefined }),
        });
        const data = await response.json();
        if (!response.ok) {
          setError(response.status === 401 ? "البريد الإلكتروني أو رقم الهاتف أو كلمة المرور غير صحيحة."
            : response.status === 400 ? "راجع البريد الإلكتروني أو رقم الهاتف المدخل." : "تعذر تسجيل الدخول. حاول مرة أخرى.");
          return;
        }
        try {
          for (const key of ["userProfile", "governorate", "preferredCategory"]) localStorage.removeItem(key);
        } catch { /* The server has already created the session. */ }
        // Start a fresh navigation so no guest prefetch is reused.
        window.location.replace(safeNext(data.redirectTo) ?? "/jobs");
      } catch {
        setError("تعذر الاتصال بالخادم. حاول مرة أخرى.");
      }
    });
  }

  return (
    <AuthShell title="تسجيل الدخول" description="ادخل لحسابك علشان تتابع فرص العمل وطلباتك.">
      <form onSubmit={submit} className={styles.form} aria-busy={busy}>
        <AuthInput label="البريد الإلكتروني أو رقم الهاتف" icon="person" name="identifier" required dir="ltr" maxLength={254} autoComplete="username" />
        <AuthInput label="كلمة المرور" icon="lock" name="password" type="password" dir="ltr" required minLength={8} autoComplete="current-password" />
        <AuthNextLink href="/forgot-password" className={styles.link}>نسيت كلمة المرور؟</AuthNextLink>
        {error && <AuthNotice>{error}</AuthNotice>}
        <button type="submit" className={styles.action} disabled={busy}>{busy ? "جاري تسجيل الدخول…" : "تسجيل الدخول"}</button>
      </form>
      <p className={styles.foot}>أول مرة تستخدم المنصة؟ <AuthNextLink href="/register" className={styles.link}>أنشئ حساب</AuthNextLink></p>
    </AuthShell>
  );
}
