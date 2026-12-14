"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { categories, governorates } from "../../data/jobs";

type WorkProfile = {
  governorate: string;
  city: string | null;
  qualification: string | null;
  category: string | null;
  experience: string | null;
  workType: string | null;
  expectedSalary: number | null;
};

export type Account = {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  profile: WorkProfile | null;
};

export function syncPreferences({ profile }: Account) {
  try {
    const preferences = {
      governorate: profile?.governorate ?? "",
      city: profile?.city ?? "",
      category: profile?.category ?? "",
      workType: profile?.workType ?? "",
    };
    localStorage.setItem("userProfile", JSON.stringify(preferences));
    localStorage.setItem("governorate", preferences.governorate);
    localStorage.setItem("preferredCategory", preferences.category);
    window.dispatchEvent(new Event("profileUpdated"));
  } catch {
    // Browser storage is only a temporary recommendation cache.
  }
}

export default function WorkDetails({ account, onSave }: { account: Account; onSave: (account: Account) => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const { profile } = account;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);
    setMessage("");
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (response.status === 401) { router.push("/login"); return; }
      if (!response.ok) {
        setMessage(response.status === 400 ? "راجع البيانات المدخلة." : "تعذر حفظ البيانات. حاول مرة أخرى.");
        return;
      }
      const { user } = await response.json();
      onSave(user);
      syncPreferences(user);
      setMessage("تم حفظ بياناتك بنجاح.");
    } catch { setMessage("تعذر الاتصال بالخادم."); }
    finally { setSaving(false); }
  }

  const field = "vexa-ui-field mt-1";
  return (
    <form onSubmit={save} className="mt-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label>الاسم الكامل<input name="name" required defaultValue={account.name} className={field} /></label>
        <label>رقم الهاتف<input type="tel" dir="ltr" value={account.phone} readOnly className={field} /></label>
        <label className="sm:col-span-2">البريد الإلكتروني
          <input type="email" dir="ltr" value={account.email ?? ""} readOnly placeholder="لا يوجد بريد مسجل" className={field} />
          <span className="mt-1 block text-sm">لتغيير البريد أو توثيق الهاتف، انتقل إلى الإعدادات.</span>
        </label>
        <label>المحافظة
          <select name="governorate" required defaultValue={profile?.governorate ?? ""} className={field}>
            <option value="">اختر المحافظة</option>
            {governorates.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>المدينة أو المركز<input name="city" required defaultValue={profile?.city ?? ""} className={field} /></label>
        <label>المؤهل الدراسي<input name="qualification" required defaultValue={profile?.qualification ?? ""} className={field} /></label>
        <label>مجال العمل
          <select name="category" required defaultValue={profile?.category ?? ""} className={field}>
            <option value="">اختر المجال</option>
            {categories.map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>سنوات الخبرة<input name="experience" required defaultValue={profile?.experience ?? ""} className={field} /></label>
        <label>نوع العمل المفضل
          <select name="workType" defaultValue={profile?.workType ?? ""} className={field}>
            <option value="">أي نوع عمل</option>
            {["دوام كامل", "دوام جزئي", "عن بعد", "عمل حر", "عمل مؤقت", "تدريب"].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>الراتب المتوقع<input name="expectedSalary" type="number" min="0" defaultValue={profile?.expectedSalary ?? ""} placeholder="الراتب بالجنيه المصري" className={field} /></label>
      </div>
      <button type="submit" disabled={saving} className="vexa-ui-primary">{saving ? "جاري الحفظ..." : "حفظ التعديلات"}</button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
