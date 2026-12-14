"use client";

import { useSyncExternalStore } from "react";
import { cvUploadHeaders } from "./cv-upload";
export type ApplicationStatus = "pending" | "reviewing" | "interview" | "accepted" | "rejected" | "withdrawn";
export type Application = { jobId: number; title: string; company: string; date: string; status: ApplicationStatus; interviewAt?: string | null; interviewNote?: string | null; cv?: { name: string } | null };
type CvChoice = { file: File } | { cvVersion: string };
type State = { applications: Application[]; userId: string | null; status: "loading" | "ready" | "guest" | "error"; busy: boolean; message: string };
const initial: State = { applications: [], userId: null, status: "loading", busy: false, message: "" };
let state = initial;
let version = 0;
const listeners = new Set<() => void>();
function publish(next: State) { state = next; listeners.forEach((fn) => fn()); }
function getSnapshot() { return state; }
function getServerSnapshot() { return initial; }
function ready(data: { userId?: string; applications?: Application[] }): State {
  if (typeof data.userId !== "string" || !Array.isArray(data.applications)) throw new Error("Invalid response");
  return { ...initial, userId: data.userId, applications: data.applications, status: "ready" };
}
export async function refreshApplications() {
  if (state.busy) return;
  const ticket = ++version;
  publish(initial);
  try {
    const response = await fetch("/api/applications", { cache: "no-store" });
    if (ticket !== version) return;
    if (response.status === 401) { publish({ ...initial, status: "guest" }); return; }
    if (!response.ok) throw new Error("Load failed");
    const data = await response.json();
    if (ticket === version) publish(ready(data));
  } catch {
    if (ticket === version) publish({ ...initial, status: "error", message: "تعذر تحميل الطلبات." });
  }
}
function onFocus() { void refreshApplications(); }
function onVisibility() { if (document.visibilityState === "visible") onFocus(); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    void refreshApplications();
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
      version++;
      state = initial;
    }
  };
}
export function useApplicationsState() { return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot); }
export function useApplications() { return useApplicationsState().applications; }
async function mutate(jobId: number, action: "apply" | "withdraw", cv?: CvChoice) {
  if (state.status === "guest") { window.location.assign("/login"); return; }
  if (state.status !== "ready" || state.busy || !state.userId) return;
  const ticket = ++version;
  const userId = state.userId;
  publish({ ...state, busy: true, message: "" });
  try {
    const response = cv && "file" in cv ? await fetch("/api/applications?jobId=" + jobId, {
      method: "POST",
      headers: { ...cvUploadHeaders(cv.file), "X-Actor-Id": userId },
      body: cv.file,
    }) : await fetch("/api/applications", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, action, userId, ...cv }),
    });
    if (ticket !== version) return;
    if (response.status === 401) { publish({ ...initial, status: "guest" }); window.location.assign("/login"); return; }
    if (response.status === 409) {
      const error = await response.json().catch(() => null);
      if (ticket !== version) return;
      if (error?.message === "CV_CHANGED") {
        publish({ ...state, busy: false, message: "تغيّرت سيرتك المحفوظة. أعد فتح خيارات التقديم لاختيار النسخة الحالية." });
        return;
      }
      publish(initial); await refreshApplications(); return;
    }
    if (cv && [400, 413, 415].includes(response.status)) {
      publish({ ...state, busy: false, message: "اختر ملف PDF صالحًا بحجم لا يتجاوز 5 ميجابايت." });
      return;
    }
    if (!response.ok) throw new Error("Update failed");
    const data = await response.json();
    if (ticket === version) publish(ready(data));
  } catch {
    if (ticket === version) publish({ ...state, busy: false, message: "تعذر تحديث الطلب. حاول مرة أخرى." });
  }
}
export function applyForJob(jobId: number, cv?: CvChoice) { return mutate(jobId, "apply", cv); }
export function withdrawApplication(jobId: number) { return mutate(jobId, "withdraw"); }
