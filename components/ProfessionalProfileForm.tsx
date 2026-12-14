import { useState, type FormEvent } from "react";

export type ProfessionalProfile = {
  headline: string;
  bio: string;
  skills: string[];
  credentials: string;
  experience: string;
  branches: string;
  website: string;
  openToWork: boolean;
  showAvatar: boolean;
};

const field = "vexa-ui-field mt-1";

export default function ProfessionalProfileForm({ actorId, details, employer, disabled, onSave }: {
  actorId: string;
  details: ProfessionalProfile;
  employer: boolean;
  disabled?: boolean;
  onSave: (details: ProfessionalProfile) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    const skills = [...new Set(value("skills").split(/[,،\n]/).map(skill => skill.trim()).filter(Boolean))];
    if (skills.length > 20 || skills.some(skill => skill.length > 40)) {
      setNotice("أضف حتى 20 مهارة، وبحد أقصى 40 حرفًا لكل مهارة.");
      return;
    }
    const profile = {
      headline: value("headline"), bio: value("bio"), skills,
      credentials: value("credentials"), experience: value("experience"), branches: value("branches"),
      website: value("website"), openToWork: form.has("openToWork"), showAvatar: form.has("showAvatar"),
    };
    setBusy(true);
    setNotice("");
    try {
      const response = await fetch("/api/people", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actorId, ...profile }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        setNotice(data?.message === "INVALID_DATA" ? "راجع البيانات. رابط الموقع يجب أن يبدأ بـ https://."
          : data?.message === "RETRY" ? "حدث تحديث متزامن. حاول مرة أخرى."
          : "تعذر حفظ الملف الشخصي. حاول مرة أخرى.");
        return;
      }
      onSave(profile);
      setNotice("تم حفظ الملف الشخصي.");
    } catch {
      setNotice("تعذر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={save}>
    <fieldset disabled={busy || disabled} className="grid gap-4 sm:grid-cols-2">
      <label>العنوان التعريفي<input name="headline" defaultValue={details.headline} maxLength={100} className={field} /></label>
      <label>الموقع الإلكتروني (HTTPS)<input name="website" type="url" defaultValue={details.website} maxLength={300} placeholder="https://" dir="ltr" className={field} /></label>
      <label className="sm:col-span-2">النبذة المهنية<textarea name="bio" defaultValue={details.bio} rows={4} maxLength={1500} className={field} /></label>
      <label className="sm:col-span-2">المهارات أو الخدمات (حتى 20، مفصولة بفواصل)<input name="skills" defaultValue={details.skills.join("، ")} maxLength={838} className={field} /></label>
      <label>الخبرات<textarea name="experience" defaultValue={details.experience} rows={4} maxLength={1500} className={field} /></label>
      <label>الشهادات والمؤهلات<textarea name="credentials" defaultValue={details.credentials} rows={4} maxLength={1200} className={field} /></label>
      {employer && <label className="sm:col-span-2">الفروع (نص عام)<textarea name="branches" defaultValue={details.branches} maxLength={1000} className={field} /></label>}
      <label className="flex gap-2 text-sm"><input type="checkbox" name="showAvatar" defaultChecked={details.showAvatar} /> السماح بعرض صورتي حسب الخصوصية</label>
      {!employer && <label className="flex gap-2 text-sm"><input type="checkbox" name="openToWork" defaultChecked={details.openToWork} /> متاح للعمل</label>}
      <p className="text-xs text-slate-500 sm:col-span-2">تجنّب إضافة البيانات الخاصة مثل الهاتف والبريد والراتب ومستندات الهوية.</p>
      <button type="submit" className="vexa-ui-primary sm:col-span-2">{busy ? "جاري الحفظ..." : "حفظ التعديلات"}</button>
    </fieldset>
    {notice && <p role="status" className="mt-3 text-sm">{notice}</p>}
  </form>;
}
