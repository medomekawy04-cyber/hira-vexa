"use client";

import { useSyncExternalStore } from "react";

type State = {
  ids: number[];
  status: "loading" | "ready" | "guest" | "error";
  busy: boolean;
  message: string;
};
const initial: State = { ids: [], status: "loading", busy: false, message: "" };
let state = initial;
let version = 0;
const listeners = new Set<() => void>();
function publish(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}
function getSnapshot() { return state; }
function getServerSnapshot() { return initial; }
function readIds(value: unknown): number[] {
  if (!Array.isArray(value)) throw new Error("Invalid server response");
  return value.filter((id): id is number => typeof id === "number" && Number.isInteger(id));
}

export async function refreshSavedJobs() {
  if (state.busy) return;
  const ticket = ++version;
  publish(initial);
  try {
    const response = await fetch("/api/saved-jobs", { cache: "no-store" });
    if (ticket !== version) return;
    if (response.status === 401) {
      publish({ ...initial, status: "guest" });
      return;
    }
    if (!response.ok) throw new Error("Request failed");
    const data = await response.json();
    if (ticket === version) publish({ ...initial, ids: readIds(data.ids), status: "ready" });
  } catch {
    if (ticket === version) publish({ ...initial, status: "error", message: "تعذر تحميل الوظائف المحفوظة." });
  }
}
function onFocus() { void refreshSavedJobs(); }
function onVisibility() { if (document.visibilityState === "visible") onFocus(); }
function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    void refreshSavedJobs();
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
export function useSavedJobsState() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
export function useSavedJobs() { return useSavedJobsState().ids; }

export async function toggleSavedJob(jobId: number) {
  if (state.status === "guest") { window.location.assign("/login"); return; }
  if (state.status === "error") { await refreshSavedJobs(); return; }
  if (state.status !== "ready" || state.busy) return;
  const saved = !state.ids.includes(jobId);
  const ticket = ++version;
  publish({ ...state, busy: true, message: "" });
  try {
    const response = await fetch("/api/saved-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobId, saved }),
    });
    if (ticket !== version) return;
    if (response.status === 401) {
      publish({ ...initial, status: "guest" });
      window.location.assign("/login");
      return;
    }
    if (!response.ok) throw new Error("Save failed");
    const data = await response.json();
    if (ticket === version) publish({ ...initial, ids: readIds(data.ids), status: "ready" });
  } catch {
    if (ticket === version) publish({ ...state, busy: false, message: "تعذر تحديث الحفظ. حاول مرة أخرى." });
  }
}