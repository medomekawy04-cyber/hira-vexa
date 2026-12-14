"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import EmailVerification from "./EmailVerification";
import PhoneVerification from "./PhoneVerification";
import { dashboardFor, type SessionAccess } from "../lib/auth-policy";
import styles from "./auth.module.css";

type Account = SessionAccess & { id: string; email: string | null; phone: string };
type VerificationState = { kind: "loading" | "guest" | "error" } | { kind: "ready"; account: Account };

export default function AuthVerification() {
  const [state, setState] = useState<VerificationState>({ kind: "loading" });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function load() {
      try {
        const response = await fetch("/api/me", { cache: "no-store", signal });
        if (signal.aborted) return;
        if (response.status === 401) { setState({ kind: "guest" }); return; }
        if (!response.ok) { setState({ kind: "error" }); return; }
        const data = await response.json();
        if (!signal.aborted) setState(data.user?.id ? { kind: "ready", account: data.user } : { kind: "error" });
      } catch {
        if (!signal.aborted) setState({ kind: "error" });
      }
    }
    void load();
    return () => controller.abort();
  }, [retry]);

  if (state.kind === "loading") return <p role="status" className={styles.foot}>جاري تحميل حالة التوثيق…</p>;
  if (state.kind === "error") {
    return (
      <div className={styles.form}>
        <p role="alert" className={styles.notice} data-tone="error">تعذر تحميل حالة التوثيق.</p>
        <button type="button" className={styles.link} onClick={() => { setState({ kind: "loading" }); setRetry(retry + 1); }}>إعادة المحاولة</button>
      </div>
    );
  }
  if (state.kind !== "ready") {
    return (
      <div className={styles.form}>
        <p className={styles.foot}>بعد تسجيل الدخول، تقدر تطلب رمز التحقق للبريد والهاتف المسجّلين في حسابك.</p>
        <Link className={styles.action} href="/login?next=%2Fverify-account">تسجيل الدخول للتوثيق</Link>
      </div>
    );
  }

  const { account } = state;
  return (
    <div className={styles.form}>
      <EmailVerification userId={account.id} initialStatus={account.emailVerified ? "verified" : account.email ? "unverified" : "missing"} />
      <PhoneVerification userId={account.id} initialStatus={account.phoneVerified ? "verified" : /^01[0125][0-9]{8}$/.test(account.phone) ? "unverified" : "missing"} />
      {account.role === "EMPLOYER" && <Link className={styles.link} href="/company/verification">توثيق النشاط التجاري</Link>}
      <Link className={styles.link} href={account.role === "ADMIN" && !account.emailVerified ? "/settings" : dashboardFor(account)}>العودة إلى مساحة العمل</Link>
    </div>
  );
}
