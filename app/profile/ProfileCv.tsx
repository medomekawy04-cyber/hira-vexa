"use client";

import { useEffect, useRef, useState } from "react";
import VexaIcon from "../../components/VexaIcon";
import { cvFileError, cvUploadHeaders, type CvMetadata } from "../../lib/cv-upload";
import styles from "./profile.module.css";

const endpoint = "/api/profile/cv";

export default function ProfileCv({ userId }: { userId: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [cv, setCv] = useState<CvMetadata | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(endpoint, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (data.userId !== userId) throw new Error();
        setCv(data.cv);
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    void load();
    return () => controller.abort();
  }, [userId, retry]);

  async function update(file?: File) {
    if (busy || state !== "ready") return;
    const invalid = file ? cvFileError(file) : "";
    if (invalid) { setMessage(invalid); return; }
    if (!file && !window.confirm("حذف السيرة المحفوظة من ملفك؟ ستبقى النسخ المرفقة بطلباتك السابقة.")) return;

    setBusy(true);
    setMessage("");
    try {
      const headers = { "X-Actor-Id": userId };
      const response = file
        ? await fetch(endpoint, { method: "PUT", headers: { ...headers, ...cvUploadHeaders(file) }, body: file })
        : await fetch(endpoint, { method: "DELETE", headers });
      if ([400, 413, 415].includes(response.status)) {
        setMessage("اختر ملف PDF صالحًا بحجم لا يتجاوز 5 ميجابايت.");
        return;
      }
      if (!response.ok) throw new Error();
      setCv(file ? (await response.json()).cv : null);
      setMessage(file ? "تم حفظ السيرة الذاتية." : "تم حذف السيرة المحفوظة.");
    } catch { setMessage("تعذر تحديث السيرة الذاتية. حاول مرة أخرى."); }
    finally { setBusy(false); }
  }

  return (
    <section id="profile-cv" className={styles.card} aria-labelledby="cv-heading">
      <h2 id="cv-heading"><VexaIcon name="document" /> السيرة الذاتية</h2>
      <p className={styles.muted}>احفظ سيرتك بصيغة PDF لاستخدامها في طلبات التوظيف. ملفك المحفوظ خاص بك.</p>
      {state === "loading" && <p role="status">جاري تحميل السيرة الذاتية...</p>}
      {state === "error" && <button className="vexa-ui-button" onClick={() => { setState("loading"); setRetry(n => n + 1); }}>تعذر التحميل، أعد المحاولة</button>}
      {state === "ready" && (
        <div className={cv ? styles.cvLayout : undefined}>
          <input ref={input} type="file" accept=".pdf,application/pdf" hidden onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void update(file);
          }} />
          <button id="profile-cv-upload" type="button" disabled={busy} data-dragging={dragging}
            className="flex min-h-36 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/80 p-6 text-center transition-all duration-200 hover:border-indigo-400 hover:bg-indigo-50/40 disabled:cursor-not-allowed data-[dragging=true]:border-indigo-400 data-[dragging=true]:bg-indigo-50/40 motion-reduce:transition-none"
            onClick={() => input.current?.click()}
            onDragOver={e => { e.preventDefault(); if (!busy) setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files.length === 1) void update(e.dataTransfer.files[0]);
              else setMessage("اختر ملف PDF واحدًا.");
            }}>
            <span className="vexa-icon-tile mb-1 size-11"><VexaIcon name="upload" width={22} height={22} /></span>
            <span className="font-[600] text-slate-800">{busy ? "جاري التحديث..." : "رفع ملف PDF"}</span>
            <span className="text-xs text-slate-500">اسحب الملف هنا أو اختره • حتى 5 ميجابايت</span>
          </button>
          {cv && <div className={styles.cvSaved}>
            <div className={styles.cvFile}>
              <span className={styles.pdfBadge}>PDF</span>
              <div className="min-w-0">
                <strong className="block break-all"><bdi>{cv.name}</bdi></strong>
                <small>{cv.size >= 1048576 ? (cv.size / 1048576).toLocaleString("ar-EG", { maximumFractionDigits: 1 }) + " م.ب" : Math.ceil(cv.size / 1024).toLocaleString("ar-EG") + " ك.ب"} · {new Date(cv.updatedAt).toLocaleDateString("ar-EG")}</small>
              </div>
              <span className={styles.cvStatus}>تم الرفع</span>
            </div>
            <div className={styles.actions}>
              <button type="button" disabled={busy} onClick={() => void update()} className="vexa-ui-button text-red-700"><VexaIcon name="trash" /> حذف</button>
              <button type="button" disabled={busy} onClick={() => input.current?.click()} className="vexa-ui-button"><VexaIcon name="upload" /> استبدال الملف</button>
              <a className="vexa-ui-button" href={endpoint + "?format=preview"} target="_blank" rel="noopener noreferrer"><VexaIcon name="eye" /> معاينة</a>
              <a className="vexa-ui-button" href={endpoint + "?format=download"}><VexaIcon name="download" /> تنزيل</a>
            </div>
          </div>}
        </div>
      )}
      {message && <p role="status" className={styles.muted}>{message}</p>}
    </section>
  );
}
