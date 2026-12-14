"use client";

import Link from "next/link";
import { useEffect, useState, type RefObject } from "react";
import VexaIcon from "./VexaIcon";

type Notification = {
  id: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
};
type Inbox = { actorId: string; notifications: Notification[]; unreadCount: number };
type ReadAction = { action: "markRead"; id: string } | { action: "markAllRead" };
const date = new Intl.DateTimeFormat("ar-EG", { dateStyle: "medium", timeStyle: "short" });

export default function NotificationBell({ userId, menu }: {
  userId: string;
  menu: RefObject<HTMLDetailsElement | null>;
}) {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [writeError, setWriteError] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const unread = inbox?.unreadCount ?? 0;
  const refresh = () => setRevision(value => value + 1);

  useEffect(() => {
    let controller: AbortController | undefined;
    async function load() {
      if (document.visibilityState !== "visible") return;
      controller?.abort();
      const current = new AbortController();
      controller = current;
      try {
        const response = await fetch("/api/notifications", { cache: "no-store", signal: current.signal });
        if (response.status === 401) {
          if (!current.signal.aborted) setInbox(null);
          return;
        }
        if (!response.ok) throw new Error();
        const data: Inbox = await response.json();
        if (current.signal.aborted) return;
        setInbox(data.actorId === userId ? data : null);
        setLoadFailed(false);
      } catch {
        if (!current.signal.aborted) setLoadFailed(true);
      }
    }
    void load();
    const interval = window.setInterval(load, 30_000);
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", load);
    return () => {
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", load);
    };
  }, [userId, revision]);

  async function markRead(action: ReadAction) {
    if (busy) return;
    setBusy(true);
    setWriteError("");
    try {
      const response = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Actor-Id": userId },
        body: JSON.stringify(action),
        keepalive: true,
      });
      if (!response.ok) throw new Error();
    } catch {
      setWriteError("تعذر تحديث الإشعارات. حاول مرة أخرى.");
    } finally {
      setBusy(false);
      refresh();
    }
  }

  return <details ref={menu} className="shrink-0 min-[701px]:relative" onToggle={e => {
    if (e.currentTarget.open) refresh();
  }}>
    <summary className="vexa-header-link cursor-pointer list-none [&::-webkit-details-marker]:hidden"
      aria-label={`الإشعارات، ${unread} غير مقروءة`} title="الإشعارات">
      <span className="relative">
        <VexaIcon name="bell" width="20" height="20" />
        {unread > 0 && <span aria-hidden="true" className="absolute -start-2 -top-2 min-w-4 rounded-full bg-indigo-600 px-1 text-center text-[10px] font-bold leading-4 text-white ring-2 ring-white">
          {unread > 99 ? "99+" : unread}
        </span>}
      </span>
    </summary>
    <div className="absolute left-3 z-50 mt-2 w-[360px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200/80 bg-white text-sm text-slate-900 shadow-[var(--vexa-overlay-shadow)] min-[701px]:left-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3">
        <h2 className="font-bold">الإشعارات</h2>
        <button type="button" disabled={!unread || busy} className="vexa-ui-button"
          onClick={() => void markRead({ action: "markAllRead" })}>تحديد الكل كمقروء</button>
      </div>
      {writeError && <p role="alert" className="px-4 py-2 text-red-700">{writeError}</p>}
      {loadFailed && <button type="button" onClick={refresh} className="vexa-ui-button m-3">تعذر تحميل الإشعارات، أعد المحاولة</button>}
      {inbox?.notifications.length ? <ul className="max-h-[55dvh] divide-y divide-slate-100 overflow-y-auto">
        {inbox.notifications.map(item => <li key={item.id}>
          <Link href={item.link} className={`block break-words px-4 py-3 hover:bg-blue-100 ${item.readAt ? "" : "bg-blue-50"}`}
            onClick={() => {
              if (!item.readAt) void markRead({ action: "markRead", id: item.id });
              if (menu.current) menu.current.open = false;
            }}>
            <p className={item.readAt ? "font-medium" : "font-bold"}>
              {!item.readAt && <span className="sr-only">غير مقروء. </span>}{item.title}
            </p>
            {item.body && <p className="mt-1 text-slate-700">{item.body}</p>}
            <time className="mt-1 block text-xs text-slate-500" dateTime={item.createdAt}>{date.format(new Date(item.createdAt))}</time>
          </Link>
        </li>)}
      </ul> : !loadFailed && <p role="status" className="px-4 py-5 text-slate-600">
        {inbox ? "لا توجد إشعارات." : "جاري تحميل الإشعارات..."}
      </p>}
    </div>
  </details>;
}
