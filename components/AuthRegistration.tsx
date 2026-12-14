"use client";

import { useState, type FormEvent } from "react";
import { categories, governorates } from "../data/jobs";
import AuthNextLink from "./AuthNextLink";
import AuthShell from "./AuthShell";
import { AuthInput, AuthNotice, AuthSelect, useAuthSubmission } from "./AuthFields";
import styles from "./auth.module.css";

const qualifications = [
  "بدون مؤهل", "محو الأمية", "ابتدائية", "إعدادية", "ثانوية عامة", "دبلوم فني",
  "معهد فوق متوسط", "طالب جامعي", "مؤهل جامعي", "دراسات عليا",
];
const experiences = ["بدون خبرة", "أقل من سنة", "من سنة إلى 3 سنوات", "من 3 إلى 5 سنوات", "من 5 إلى 10 سنوات", "أكثر من 10 سنوات"];
const workTypes = ["دوام كامل", "دوام جزئي", "عن بعد", "عمل حر", "عمل مؤقت", "تدريب"];
const businesses = [
  ["COMPANY", "شركة"], ["SHOP", "محل تجاري"], ["RESTAURANT", "مطعم أو كافيه"],
  ["WORKSHOP", "ورشة"], ["FACTORY", "مصنع"], ["INDIVIDUAL", "صاحب عمل فردي"], ["OTHER", "نشاط آخر"],
];

function choices(list: string[]) {
  return list.map((value) => <option key={value} value={value}>{value}</option>);
}

export default function AuthRegistration({ employer = false }: { employer?: boolean }) {
  const [error, setError] = useState("");
  const [created, setCreated] = useState(false);
  const { busy, run } = useAuthSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    if (new TextEncoder().encode(String(data.password)).byteLength > 72) {
      setError("كلمة المرور طويلة جدًا. الحد الأقصى 72 بايت.");
      return;
    }
    if (!employer && data.expectedSalary === "") delete data.expectedSalary;
    void run(async () => {
      setError("");
      try {
        const response = await fetch(employer ? "/api/register/employer" : "/api/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (response.ok) setCreated(true);
        else if (response.status === 409) setError("رقم الهاتف أو البريد الإلكتروني مسجّل بالفعل.");
        else if (response.status === 400) setError("راجع الحقول المطلوبة وصحة البريد ورقم الهاتف.");
        else setError("تعذر إنشاء الحساب. حاول مرة أخرى.");
      } catch {
        setError("تعذر الاتصال بالخادم. حاول مرة أخرى.");
      }
    });
  }

  return (
    <AuthShell wide title={created ? "تم إنشاء الحساب" : employer ? "تسجيل صاحب عمل" : "تسجيل باحث عن عمل"}
      description={created ? undefined : employer ? "أضف حساب المسؤول وبيانات نشاطك التجاري." : "أكمل بياناتك علشان تبدأ البحث عن فرصة مناسبة."}>
      {created ? (
        <div className={styles.form}>
          <AuthNotice tone="success">
            {employer ? "سجّل الدخول واستكمل توثيق النشاط قبل نشر الوظائف." : "سجّل الدخول ببيانات حسابك الجديد علشان تبدأ تصفّح الوظائف."}
          </AuthNotice>
          <AuthNextLink href="/login" className={styles.action}>تسجيل الدخول</AuthNextLink>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} aria-busy={busy}>
          <fieldset className={styles.grid} disabled={busy}>
            <legend className={styles.legend}>{employer ? "بيانات المسؤول" : "بيانات الحساب"}</legend>
            <AuthInput name="name" label="الاسم بالكامل" icon="person" required minLength={3} maxLength={100} autoComplete="name" />
            <AuthInput name="email" label="البريد الإلكتروني" icon="mail" type="email" dir="ltr" required maxLength={254} autoComplete="email" />
            <AuthInput name="phone" label="رقم الهاتف" icon="phone" type="tel" dir="ltr" required pattern="01[0125][0-9]{8}" maxLength={11} autoComplete="tel" hint="رقم مصري مكوّن من 11 رقمًا." />
            <AuthInput name="password" label="كلمة المرور" icon="lock" type="password" dir="ltr" required minLength={8} maxLength={72} autoComplete="new-password" hint="استخدم 8 أحرف على الأقل." />
          </fieldset>

          <fieldset className={styles.grid} disabled={busy}>
            <legend className={styles.legend}>{employer ? "بيانات النشاط" : "البيانات المهنية"}</legend>
            {employer && <>
              <AuthInput name="businessName" label="اسم الشركة أو النشاط" icon="building" required minLength={2} maxLength={150} autoComplete="organization" />
              <AuthSelect name="businessType" label="نوع النشاط" icon="building" required defaultValue="">
                <option value="">اختر نوع النشاط</option>
                {businesses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </AuthSelect>
              <AuthInput name="industry" label="المجال" icon="bag" required minLength={2} maxLength={100} />
              <AuthInput name="address" label="العنوان (اختياري)" icon="pin" maxLength={250} />
            </>}
            <AuthSelect name="governorate" label="المحافظة" icon="pin" required defaultValue="">
              <option value="">اختر المحافظة</option>{choices(governorates)}
            </AuthSelect>
            <AuthInput name="city" label="المدينة أو المركز" icon="pin" required maxLength={100} />
            {!employer && <>
              <AuthSelect name="qualification" label="المؤهل الدراسي" icon="book" required defaultValue="">
                <option value="">اختر المؤهل</option>{choices(qualifications)}
              </AuthSelect>
              <AuthSelect name="category" label="مجال العمل" icon="bag" required defaultValue="">
                <option value="">اختر المجال</option>{choices(categories)}
              </AuthSelect>
              <AuthSelect name="experience" label="سنوات الخبرة" icon="chart" required defaultValue="">
                <option value="">اختر الخبرة</option>{choices(experiences)}
              </AuthSelect>
              <AuthSelect name="workType" label="نوع العمل المفضل" icon="bag" defaultValue="">
                <option value="">أي نوع عمل</option>{choices(workTypes)}
              </AuthSelect>
              <AuthInput name="expectedSalary" label="الراتب الشهري المتوقع (اختياري)" icon="wallet" type="number" min={0} max={2147483647} step={1} hint="بالجنيه المصري." />
            </>}
          </fieldset>
          {error && <AuthNotice>{error}</AuthNotice>}
          <button type="submit" className={styles.action} disabled={busy}>{busy ? "جاري إنشاء الحساب…" : "إنشاء الحساب"}</button>
          <div className={styles.footerLinks}>
            <AuthNextLink href="/register" className={styles.link}>تغيير نوع الحساب</AuthNextLink>
            <AuthNextLink href="/login" className={styles.link}>لديك حساب؟ سجّل الدخول</AuthNextLink>
          </div>
        </form>
      )}
    </AuthShell>
  );
}
