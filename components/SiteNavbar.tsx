"use client";

import Link from "next/link";
import Image from "next/image";
import ChatNavLink from "./ChatNavLink";
import NotificationBell from "./NotificationBell";
import VexaBrand from "./VexaBrand";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import VexaSidebar from "./VexaSidebar";
import VexaIcon, {type VexaIconName} from "./VexaIcon";
import { VexaSupportButton } from "./VexaAssistant";
import { authScreens, canEnterPage, isPublicPage, type SessionAccess } from "../lib/auth-policy";
import styles from "./site-navbar.module.css";

type Account = SessionAccess & { id: string; name: string };
type Session = { status: "loading" | "guest" | "error" } | { status: "ready"; user: Account };

const publicLinks: { href: string; label: string; icon: VexaIconName }[] = [
  { href: "/", label: "الرئيسية", icon: "home" },
  { href: "/jobs", label: "الوظائف", icon: "bag" },
  { href: "/#services", label: "الخدمات", icon: "chart" },
  { href: "/#about", label: "للشركات", icon: "building" },
];

export default function SiteNavbar({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [session, setSession] = useState<Session>({ status: "loading" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [retry, setRetry] = useState(0);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const notificationRef = useRef<HTMLDetailsElement>(null);
  const navigationRef = useRef<HTMLDetailsElement>(null);
  const workspaceMenuRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(event: PointerEvent) {
      for (const menu of [menuRef.current, notificationRef.current, navigationRef.current, workspaceMenuRef.current]) {
        if (menu?.open && event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
      }
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      for (const menu of [menuRef.current, notificationRef.current, navigationRef.current, workspaceMenuRef.current]) {
        if (!menu?.open) continue;
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    }
    document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
  },[]);

  useEffect(() => {
    if (authScreens.has(pathname)) return;
    let active = true;
    let controller: AbortController | undefined;
    let objectUrl: string | undefined;
    function clearPhoto() {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = undefined;
    }
    async function refresh() {
      controller?.abort();
      const current = new AbortController();
      controller = current;
      const signal = current.signal;
      clearPhoto();
      setPhoto(null);
      try {
        const response = await fetch("/api/me", { cache: "no-store", signal });
        if (!active || signal.aborted) return;
        if (response.status === 401) {
          setSession({ status: "guest" });
          return;
        }
        if (!response.ok) throw new Error("Session check failed");
        const data = await response.json();
        if (!active || signal.aborted) return;
        if (!data.user?.id || typeof data.user.name !== "string") throw new Error("Invalid session");
        setSession({ status: "ready", user: data.user });
        try {
          const image = await fetch("/api/profile-avatar", { cache: "no-store", signal });
          if (!image.ok || image.status === 204 || !image.headers.get("content-type")?.startsWith("image/")) return;
          const blob = await image.blob();
          if (!active || signal.aborted) return;
          objectUrl = URL.createObjectURL(blob);
          setPhoto(objectUrl);
        } catch { /* Keep the initials when an avatar is unavailable. */ }
      } catch {
        if (active && !signal.aborted) setSession({ status: "error" });
      }
    }
    void refresh();
    function onVisible() { if (document.visibilityState === "visible") void refresh(); }
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("profileUpdated", onVisible);
    return () => {
      active = false;
      controller?.abort();
      clearPhoto();
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("profileUpdated", onVisible);
    };
  }, [retry, pathname]);

  async function logout() {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
      if (!response.ok && response.status !== 401) throw new Error("Logout failed");
      try {
        for (const key of ["userProfile", "governorate", "preferredCategory"]) localStorage.removeItem(key);
      } catch { /* The server session has already been cleared. */ }
      window.location.replace("/login");
    } catch {
      setMessage("تعذر تسجيل الخروج. حاول مرة أخرى.");
      setBusy(false);
    }
  }

  function renderAccount(compact: boolean, workspace = false) {
  if (session.status === "loading") return compact
    ? <span role="status" className={styles.accountPlaceholder}><span className="sr-only">جاري تحميل الحساب</span></span>
    : <span role="status" className="text-sm text-slate-500">جاري تحميل الحساب...</span>;
  if (session.status === "error") return <button type="button" onClick={() => setRetry((value) => value + 1)} className={compact ? styles.retry : "text-sm text-blue-600"}>إعادة تحميل الحساب</button>;
  if (session.status !== "ready") return (
    <div className={compact ? styles.guestActions : "flex flex-wrap items-center gap-2 text-sm font-medium"}>
      <Link href="/login" className={compact ? styles.login : "vexa-ui-button"}>تسجيل الدخول</Link>
      <Link href="/register" className={compact ? styles.register : "vexa-ui-primary"}>
        إنشاء حساب
        {compact && <VexaIcon name="arrow" width="16" height="16" />}
      </Link>
    </div>
  );

  const user = session.user;
  const isEmployer = user.role === "EMPLOYER";
  const accountHref = user.role === "ADMIN" ? "/admin/dashboard" : isEmployer ? "/company/dashboard" : "/profile";
  const accountLabel = user.role === "ADMIN" ? "لوحة الإدارة" : isEmployer ? "لوحة تحكم الشركة" : "ملفي الشخصي";
  const menuItems:{href:string;label:string;icon:VexaIconName}[]=[{href:"/settings",label:"الإعدادات والخصوصية",icon:"settings"},{href:"/verify-account",label:"توثيق الحساب",icon:"shield"},...(user.role!=="ADMIN"?[{href:"/billing",label:"الباقات والاشتراكات",icon:"wallet"} as const]:[]),...(isEmployer?[{href:"/people",label:"ملف الشركة",icon:"building"} as const]:[])];
  const closeMenu=()=>{if(menuRef.current)menuRef.current.open=false;};
  return (
    <div className="flex shrink-0 items-center gap-2">
      
      <details ref={menuRef} key={`${user.id}:${pathname}`} className="group relative">
        <summary aria-label="قائمة الحساب" className={`${styles.accountToggle} ${workspace ? "vexa-account-trigger" : ""}`}>
          <span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-lg font-bold text-blue-700">
            {user.name.trim().charAt(0) || "؟"}{photo&&<Image src={photo} alt="" fill unoptimized className="object-cover" onError={()=>setPhoto(null)}/>}
          </span>{workspace && <span className="vexa-account-name">{user.name}</span>}<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="m6 9 6 6 6-6"/></svg>
        </summary>
        <div data-account-panel="" className={`${workspace ? "vexa-account-panel" : ""} absolute left-0 z-50 mt-2 w-[330px] max-w-[calc(100vw-24px)] max-h-[75dvh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 text-sm shadow-xl`}>
          <Link href={accountHref} onClick={closeMenu} className="mb-2 block rounded-xl border border-slate-100 p-3 hover:bg-blue-50"><span className="flex items-center gap-3"><span className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 font-bold text-blue-700">{user.name.trim().charAt(0)||"؟"}{photo&&<Image src={photo} alt="" fill unoptimized className="object-cover" onError={()=>setPhoto(null)}/>}</span><span className="min-w-0 flex-1"><span className="block truncate font-extrabold">{user.name}</span><span className="block text-xs text-slate-500">{accountLabel}</span></span><VexaIcon name="arrow"/></span></Link>
          {menuItems.map(item=><Link key={item.href} href={item.href} onClick={closeMenu} className="flex items-center gap-3 rounded-xl px-2 py-2.5 font-semibold hover:bg-slate-50"><span className="vexa-icon-tile grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-700"><VexaIcon name={item.icon}/></span><span className="flex-1">{item.label}</span><VexaIcon name="arrow" width={16}/></Link>)}
          <VexaSupportButton onClick={closeMenu} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-right font-semibold hover:bg-slate-50"><span className="vexa-icon-tile grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-700"><VexaIcon name="bot"/></span><span className="flex-1">المساعدة والدعم الفني</span><VexaIcon name="arrow" width={16}/></VexaSupportButton>
          <div className="mt-2 border-t border-slate-100 pt-2"><button type="button" disabled={busy} onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-right font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"><span className="vexa-icon-tile grid h-10 w-10 place-items-center rounded-full bg-red-50"><VexaIcon name="logout"/></span>{busy?"جاري تسجيل الخروج...":"تسجيل الخروج"}</button>{message&&<p role="alert" className="px-3 py-2 text-xs text-red-600">{message}</p>}</div>
        </div>
      </details>
    </div>
  );
}

  const authPage = authScreens.has(pathname);
  const account = session.status === "ready" ? session.user : null;
  const role = account?.role;
  const showSearch = account !== null && canEnterPage("/search", account);
  // VEXA_INTERNAL_HEADER_ONLY_V1
  const publicPage = isPublicPage(pathname);
  const widePage = !authPage && !pathname.startsWith("/company/verification");
  const internal = !publicPage && (role === "JOB_SEEKER" || role === "EMPLOYER" || role === "ADMIN");
  const showPublicNavigation = !internal && !authPage;
  const showWorkspace = internal && pathname !== "/settings";
  const topLinks: typeof publicLinks = role === "ADMIN"
    ? [
        { href: "/admin/dashboard", label: "الإدارة", icon: "chart" },
        { href: "/admin/employer-verification", label: "التوثيق", icon: "shield" },
        { href: "/jobs", label: "الوظائف", icon: "bag" },
      ]
    : [
        { href: "/feed", label: "المنشورات", icon: "feed" },
        { href: "/jobs", label: "الوظائف", icon: "bag" },
        { href: "/stories", label: "القصص", icon: "story" },
        { href: "/chat", label: "المحادثات", icon: "chat" },
      ];
  return (
    <>
      {!authPage && <header dir="rtl" className={internal ? "vexa-workspace-header" : showPublicNavigation ? styles.header : "relative z-30 shrink-0 border-b border-[#e5e7f2] bg-white text-[#151b40]"}>
        <nav aria-label="التنقل الرئيسي" className={internal ? "vexa-shell-header" : showPublicNavigation ? styles.navigation : "vexa-wrap flex flex-wrap items-center justify-between gap-x-3 gap-y-3 py-3"}>
          <VexaBrand />
          {showPublicNavigation && (
            <div className={styles.desktopLinks}>
              {publicLinks.map(({ href, label, icon }) => (
                <Link key={href} href={href} aria-current={pathname === href || (href === "/jobs" && pathname.startsWith("/jobs/")) ? "page" : undefined}>
                  <VexaIcon name={icon} width="17" height="17" />{label}
                </Link>
              ))}
            </div>
          )}
          {internal && showSearch && (
            <form action="/search" method="get" role="search" className="vexa-global-search">
              <VexaIcon name="search" width="18" height="18" />
              <input type="search" name="q" required maxLength={100} aria-label="البحث عن أشخاص أو منشورات" placeholder="ابحث عن أشخاص أو منشورات" />
              <button type="submit">بحث</button>
            </form>
          )}
          {internal && account && (
            <div className="vexa-top-tabs" aria-label="اختصارات المنصة">
              {topLinks.filter(({ href }) => canEnterPage(href, account)).map(({ href, label, icon }) => {
                const active = pathname === href || pathname.startsWith(href + "/");
                if (href === "/chat" && session.status === "ready") {
                  return <ChatNavLink key={session.user.id} userId={session.user.id} tab active={active} />;
                }
                return (
                  <Link key={href} href={href} aria-current={active ? "page" : undefined} className="vexa-header-link">
                    <VexaIcon name={icon} width="18" height="18" /><span>{label}</span>
                  </Link>
                );
              })}
            </div>
          )}
          {showPublicNavigation ? (
            <div className={styles.actions}>
              {renderAccount(true)}
              <details ref={navigationRef} key={pathname} className={styles.mobileMenu}>
                <summary className={styles.menuToggle} aria-label="قائمة التنقّل">
                  <span aria-hidden="true" className={styles.menuLines} />
                </summary>
                <div className={styles.mobilePanel}>
                  {publicLinks.map(({ href, label, icon }) => (
                    <Link
                      key={href}
                      href={href}
                      aria-current={pathname === href || (href === "/jobs" && pathname.startsWith("/jobs/")) ? "page" : undefined}
                      onClick={() => { if (navigationRef.current) navigationRef.current.open = false; }}
                    >
                      <VexaIcon name={icon} width="19" height="19" />{label}
                    </Link>
                  ))}
                  {session.status === "guest" && (
                    <Link href="/login" className={styles.mobileLogin}>
                      <VexaIcon name="person" width="19" height="19" />تسجيل الدخول
                    </Link>
                  )}
                </div>
              </details>
            </div>
          ) : (
            <div className="vexa-header-actions">
              {internal && account && <NotificationBell key={account.id} userId={account.id} menu={notificationRef} />}
              {renderAccount(false, internal)}
            </div>
          )}
        </nav>
      </header>}
      <div className={showWorkspace ? "vexa-workspace" : internal ? "vexa-workspace-single" : "flex min-w-0 flex-1 flex-col"}>
        {showWorkspace && account && (
          <aside className="vexa-workspace-navigation" aria-label="القائمة الجانبية">
            <div className="vexa-sidebar-desktop"><VexaSidebar account={account} pathname={pathname} /></div>
            <details key={pathname} ref={workspaceMenuRef} className="vexa-sidebar-mobile">
              <summary><VexaIcon name="menu" width="18" height="18" /> أقسام مساحة العمل</summary>
              <VexaSidebar account={account} pathname={pathname} onNavigate={() => { if (workspaceMenuRef.current) workspaceMenuRef.current.open = false; }} />
            </details>
          </aside>
        )}
        <div id="page-content" tabIndex={-1} className={`${showWorkspace ? "vexa-workspace-content" : "flex min-w-0 flex-1 flex-col"}${widePage ? " vexa-wide-page" : ""}`}>{children}</div>
      </div>
    </>
  );
}
