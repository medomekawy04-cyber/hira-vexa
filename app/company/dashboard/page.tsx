"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import VexaIcon, { type VexaIconName } from "../../../components/VexaIcon";
import VexaPageBanner from "../../../components/VexaPageBanner";
import { PageSkeleton } from "../../../components/ui/PageState";
import { canEnterPage, type SessionAccess } from "../../../lib/auth-policy";

type Business = { businessName: string; businessType: string; industry: string; governorate: string; city: string; address: string | null; verificationStatus: "NOT_SUBMITTED" | "PENDING" | "VERIFIED" | "REJECTED" | "NEEDS_INFO" };
type Account = SessionAccess & { name: string; employerProfile: Business | null };
type CompanyStats = { publishedJobs: number; applications: number; interviews: number };
const labels: Record<Business["verificationStatus"], string> = { NOT_SUBMITTED: "لم يبدأ التوثيق", PENDING: "قيد المراجعة", VERIFIED: "موثق", REJECTED: "لم تتم الموافقة", NEEDS_INFO: "مطلوب استكمال البيانات" };
const actions: { href: string; label: string; description: string; icon: VexaIconName }[] = [
  { href: "/company/applications", label: "طلبات المتقدمين", description: "راجع الطلبات ونظّم مواعيد المقابلات.", icon: "feed" },
  { href: "/company/verification", label: "توثيق النشاط", description: "تابع حالة التوثيق والمستندات المطلوبة.", icon: "shield" },
  { href: "/people", label: "ملف النشاط التجاري", description: "راجع بيانات الشركة الظاهرة للآخرين.", icon: "building" },
  { href: "/company/ads", label: "الحملات والوظائف الممولة", description: "أنشئ حملة لإحدى وظائفك المنشورة وتابع أداءها.", icon: "megaphone" },
  { href: "/billing", label: "الباقات والاشتراكات", description: "اطّلع على اشتراك الشركة والباقات المتاحة.", icon: "wallet" },
  { href: "/settings", label: "إعدادات الحساب", description: "أدر إعدادات الأمان والخصوصية.", icon: "settings" },
];
export default function EmployerDashboardPage() {
  const [user, setUser] = useState<Account | null>(null);
  const [stats, setStats] = useState<CompanyStats | null>(null);
  const [status, setStatus] = useState<"loading" | "guest" | "ready" | "error">("loading");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/me?include=companyStats", { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) { setStatus("guest"); return; }
        if (!response.ok) throw new Error("Failed");
        const data = await response.json();
        if (controller.signal.aborted) return;
        if (data.user?.role === "EMPLOYER" && data.user.employerProfile && !data.companyStats) throw new Error("Missing company statistics");
        setStats(data.companyStats ?? null);
        setUser(data.user); setStatus("ready");
      } catch { if (!controller.signal.aborted) setStatus("error"); }
    }
    void load(); return () => controller.abort();
  }, []);
  const business = user?.role === "EMPLOYER" ? user.employerProfile : null;
  return (
    <main className="vexa-page">
      <VexaPageBanner
        icon="building"
        title="لوحة تحكم أصحاب الأعمال"
        description={business ? <>أهلًا، <bdi>{user?.name}</bdi> · <bdi>{business.businessName}</bdi></> : "أدر وظائف شركتك وطلبات التوظيف."}
        actions={business && <Link href="/company/jobs" className="vexa-ui-primary"><VexaIcon name="plus" width={18} height={18} /> إدارة الوظائف</Link>}
      />
      {status === "loading" && <PageSkeleton label="جاري تحميل بيانات الشركة…" />}
      {status === "guest" && <p className="vexa-ui-empty"><Link href="/login" className="vexa-ui-primary">سجّل الدخول</Link></p>}
      {status === "error" && <div className="vexa-ui-empty">
        <p role="alert">تعذّر تحميل بيانات الشركة.</p>
        <button type="button" onClick={() => window.location.reload()} className="vexa-ui-button mt-3">إعادة المحاولة</button>
      </div>}
      {status === "ready" && !business && <p className="vexa-ui-empty">بيانات النشاط التجاري غير متاحة لهذا الحساب.</p>}
      {business && user && <>
        <div className="vexa-ui-panel flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2>حالة توثيق النشاط</h2>
            <p className="text-sm text-[var(--vexa-muted)]">نشر الوظائف يتطلّب توثيق النشاط والبريد والهاتف.</p>
          </div>
          <Link href="/company/verification" className="vexa-ui-button">{labels[business.verificationStatus]}</Link>
        </div>
        {stats && <dl className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "الوظائف المنشورة", count: stats.publishedJobs },
            { label: "طلبات المتقدمين", count: stats.applications },
            { label: "المقابلات", count: stats.interviews },
          ].map(({ label, count }) => <div key={label} className="vexa-ui-panel">
            <dt className="text-sm text-[var(--vexa-muted)]">{label}</dt>
            <dd className="mt-2 text-3xl font-extrabold text-blue-700">{count.toLocaleString("ar-EG")}</dd>
          </div>)}
        </dl>}
        <nav className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" aria-label="إدارة الشركة">
          {actions.filter(({ href }) => canEnterPage(href, user)).map(({ href, label, description, icon }) => (
            <Link key={href} href={href} className="vexa-ui-panel vexa-hover flex items-start gap-3">
              <span className="vexa-icon-tile size-10"><VexaIcon name={icon} /></span>
              <span><strong className="block">{label}</strong><span className="text-sm text-[var(--vexa-muted)]">{description}</span></span>
            </Link>
          ))}
        </nav>
      </>}
    </main>
  );
}
