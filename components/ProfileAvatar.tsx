"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import VexaIcon from "./VexaIcon";

export default function ProfileAvatar({ name, cover = false }: { name: string; cover?: boolean }) {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const [message, setMessage] = useState("");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    let url: string | null = null;
    async function load() {
      try {
        const response = await fetch("/api/profile-avatar", { cache: "no-store", signal: controller.signal });
        if (response.status === 204) {
          if (!controller.signal.aborted) setSrc(null);
          return;
        }
        if (!response.ok) throw new Error("Avatar request failed");
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      } catch {
        if (!controller.signal.aborted) {
          setSrc(null);
          setMessage("تعذر تحميل الصورة. أعد تحميل الصفحة للمحاولة مرة أخرى.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [version]);

  async function changePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy || loading) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setMessage("اختر صورة JPG أو PNG أو WebP."); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage("حجم الصورة يجب ألا يزيد عن 5 ميجابايت."); return;
    }
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/profile-avatar", { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) {
        setMessage(response.status === 400 || response.status === 415 || response.status === 413
          ? "الصورة غير صالحة أو كبيرة جدًا. اختر صورة أخرى."
          : "تعذر حفظ الصورة. حاول مرة أخرى.");
        return;
      }
      setLoading(true); setSrc(null); setVersion(v => v + 1);
      setMessage("تم حفظ صورتك بنجاح.");
    } catch { setMessage("تعذر الاتصال بالسيرفر."); }
    finally { setBusy(false); }
  }

  async function removePhoto() {
    if (busy || loading || !window.confirm("هل تريد حذف صورتك الشخصية؟")) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/profile-avatar", { method: "DELETE" });
      if (response.status === 401) { window.location.replace("/login"); return; }
      if (!response.ok) throw new Error("Delete failed");
      setLoading(true); setSrc(null); setVersion(v => v + 1);
      setMessage("تم حذف الصورة.");
    } catch { setMessage("تعذر حذف الصورة. حاول مرة أخرى."); }
    finally { setBusy(false); }
  }

  return (
    <div className={cover ? "profile-cover-avatar" : "flex w-28 shrink-0 flex-col items-center gap-2 text-center"}>
      <div className={cover ? "profile-cover-portrait" : "flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-3xl font-bold text-blue-600 ring-2 ring-white shadow-sm"}>
        {src ? (
          // A private blob URL from the authenticated API; no external image optimizer.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="الصورة الشخصية" width={cover ? 180 : 80} height={cover ? 180 : 80} className="h-full w-full object-cover" />
        ) : name.trim().charAt(0)}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={changePhoto} className="hidden" aria-label="اختيار صورة شخصية" />
      <button type="button" aria-label={src ? "تغيير الصورة الشخصية" : "إضافة صورة شخصية"} disabled={busy || loading} onClick={() => input.current?.click()} className={cover ? "profile-cover-camera vexa-ui-primary" : "text-sm font-medium text-blue-600 disabled:opacity-50"}>
        {cover ? <VexaIcon name="camera" /> : busy ? "جاري التحديث..." : loading ? "جاري التحميل..." : src ? "تغيير الصورة" : "إضافة صورة"}
      </button>
      {src && <button type="button" disabled={busy || loading} onClick={removePhoto} className="text-xs text-red-600 disabled:opacity-50">حذف الصورة</button>}
      {message && <p role="status" className="text-xs text-slate-600">{message}</p>}
    </div>
  );
}
