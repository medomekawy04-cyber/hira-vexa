"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { applyForJob, useApplicationsState, refreshApplications } from "../../../lib/applications";
import { cvFileError, type CvMetadata } from "../../../lib/cv-upload";

type Props = { jobId: number; title: string; company: string };

export default function ApplyButton({ jobId }: Props) {
  const { applications, status, busy, message, userId } = useApplicationsState();
  const [optionsFor, setOptionsFor] = useState<string | null>(null);
  const [saved, setSaved] = useState<CvMetadata | null>(null);
  const [choice, setChoice] = useState("none");
  const [file, setFile] = useState<File>();
  const [error, setError] = useState("");
  const item = applications.find(a => a.jobId === jobId);

  async function openOptions() {
    if (status === "error") { await refreshApplications(); return; }
    if (status !== "ready" || !userId || jobId > 0) { await applyForJob(jobId); return; }
    setOptionsFor(userId);
    setChoice("none");
    setFile(undefined);
    setSaved(null);
    setError("");
    try {
      const response = await fetch("/api/profile/cv", { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.userId === userId) setSaved(data.cv);
    } catch { setError("تعذر تحميل السيرة المحفوظة. يمكنك رفع ملف أو التقديم بدون سيرة ذاتية."); }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (choice === "saved" && saved) {
      void applyForJob(jobId, { cvVersion: saved.version });
    } else if (choice === "upload") {
      const invalid = file ? cvFileError(file) : "اختر ملف PDF.";
      if (invalid || !file) { setError(invalid); return; }
      void applyForJob(jobId, { file });
    } else {
      void applyForJob(jobId);
    }
  }

  const label = status === "loading" ? "جاري التحميل..." : status === "guest" ? "سجل الدخول للتقديم" : status === "error" ? "إعادة المحاولة" : item?.status === "withdrawn" ? "تم سحب الطلب" : item ? (jobId < 0 ? "تم إرسال طلب التوظيف ✓" : "تم حفظ طلبك التجريبي ✓") : busy ? "جاري التقديم..." : "التقديم على الوظيفة";
  const showOptions = !item && status === "ready" && userId && optionsFor === userId;
  return (
    <div className="mt-8">
      {showOptions ? (
        <form onSubmit={submit} className="space-y-3">
          <fieldset disabled={busy} className="space-y-2">
            <legend className="mb-2 font-semibold">السيرة الذاتية (اختياري)</legend>
            <label className="flex items-center gap-2"><input type="radio" name="cv" checked={choice === "none"} onChange={() => setChoice("none")} /> بدون سيرة ذاتية</label>
            {saved && <label className="flex items-center gap-2"><input type="radio" name="cv" checked={choice === "saved"} onChange={() => setChoice("saved")} /> استخدام السيرة المحفوظة <bdi className="break-all">{saved.name}</bdi></label>}
            <label className="flex items-center gap-2"><input type="radio" name="cv" checked={choice === "upload"} onChange={() => setChoice("upload")} /> رفع ملف PDF جديد</label>
            {choice === "upload" && <input type="file" required={!file} accept="application/pdf,.pdf" aria-label="ملف السيرة الذاتية" onChange={e => { setFile(e.target.files?.[0]); setError(""); }} className="w-full" />}
          </fieldset>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} className="vexa-ui-primary flex-1">{busy ? "جاري التقديم..." : "إرسال الطلب مجانًا"}</button>
            <button type="button" disabled={busy} className="vexa-ui-button" onClick={() => setOptionsFor(null)}>إلغاء</button>
          </div>
        </form>
      ) : (
        <button type="button" disabled={status === "loading" || busy || Boolean(item)}
          onClick={() => void openOptions()} className={item ? "vexa-ui-button w-full" : "vexa-ui-primary min-h-12 w-full"}>
          {label}
        </button>
      )}
      {(error || message) && <p role="alert" className="mt-3 text-center text-sm text-red-700">{error || message}</p>}
      {item && <Link href="/applications" className="vexa-ui-button mt-4 w-full">متابعة طلبات التوظيف</Link>}
      <p className="mt-3 text-center text-xs text-slate-500">{jobId < 0 ? "التقديم مجاني. سيطّلع صاحب العمل على اسمك وبيانات ملفك الوظيفي والسيرة الذاتية التي تختار إرفاقها." : "هذا الإعلان تجريبي ولا يُرسل الطلب إلى شركة."}</p>
    </div>
  );
}
