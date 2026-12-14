"use client";
import { useState, type FormEvent } from "react";
const messages: Record<string, string> = {
  WRONG_PASSWORD: "كلمة المرور الحالية غير صحيحة.", SAME_PASSWORD: "اختر كلمة مرور مختلفة عن الحالية.",
  RATE_LIMIT: "محاولات كثيرة. حاول مرة أخرى بعد 15 دقيقة.", UNAUTHORIZED: "انتهت جلستك. سجل الدخول مرة أخرى.",
  INVALID_INPUT: "راجع كلمة المرور. الحد الأقصى 72 بايت.", RETRY: "حدث تعارض مؤقت. حاول مرة أخرى."
};
const field = "vexa-ui-field mt-2";
export default function ChangePassword({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || done) return;
    setMessage("");
    const form = new FormData(e.currentTarget);
    const currentPassword = String(form.get("currentPassword") ?? "");
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== form.get("confirmPassword")) { setMessage("كلمتا المرور غير متطابقتين."); return; }
    if (new TextEncoder().encode(newPassword).length > 72) { setMessage("كلمة المرور طويلة جدًا (72 بايت كحد أقصى)."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId, currentPassword, newPassword }) });
      const data = await response.json();
      if (!response.ok || data.message !== "CHANGED") { setMessage(messages[data.message] ?? "تعذر تغيير كلمة المرور."); return; }
      try { for (const key of ["userProfile", "governorate", "preferredCategory"]) localStorage.removeItem(key); } catch {}
      setDone(true);
    } catch { setMessage("تعذر الاتصال بالخادم."); }
    finally { setBusy(false); }
  }
  return <section className="mt-6 rounded-3xl border border-slate-200 bg-white p-6">
    <h2 className="text-xl font-bold">أمان الحساب — تغيير كلمة المرور</h2>
    {done ? <div className="mt-4"><p role="status" className="font-medium text-green-700">تم تغيير كلمة المرور وإلغاء الجلسات القديمة بنجاح.</p><a href="/login" className="vexa-ui-primary mt-4">تسجيل الدخول بكلمة المرور الجديدة</a></div> : <>
      <p className="mt-3 text-sm text-slate-500">بعد تغيير كلمة المرور، ستحتاج إلى تسجيل الدخول مجددًا على جميع الأجهزة.</p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        {([{ name: "currentPassword", label: "كلمة المرور الحالية", autoComplete: "current-password" }, { name: "newPassword", label: "كلمة المرور الجديدة", autoComplete: "new-password" }, { name: "confirmPassword", label: "تأكيد كلمة المرور الجديدة", autoComplete: "new-password" }]).map(item => <label key={item.name} className="block text-sm font-medium">{item.label}<input name={item.name} type={show ? "text" : "password"} dir="ltr" autoComplete={item.autoComplete} required minLength={8} maxLength={72} disabled={busy} className={field} /></label>)}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> إظهار كلمات المرور</label>
        <button type="submit" disabled={busy} className="vexa-ui-primary">{busy ? "جاري الحفظ..." : "تغيير كلمة المرور"}</button>
        {message && <p role="alert" className="text-sm text-red-600">{message}</p>}
      </form>
    </>}
  </section>;
}