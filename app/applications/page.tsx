"use client";

import Link from "next/link";
import VexaPageBanner from "../../components/VexaPageBanner";
import VexaJobTabs from "../../components/VexaJobTabs";
import { useApplicationsState, refreshApplications, withdrawApplication, type ApplicationStatus } from "../../lib/applications";

const statuses: Record<ApplicationStatus, { label: string; style: string }> = {
  pending: { label: "في انتظار المراجعة", style: "bg-amber-50 text-amber-700" },
  reviewing: { label: "جاري المراجعة", style: "bg-blue-50 text-blue-700" },
  interview: { label: "تم تحديد مقابلة", style: "bg-blue-50 text-blue-700" },
  accepted: { label: "مقبول", style: "bg-green-50 text-green-700" },
  rejected: { label: "مرفوض", style: "bg-red-50 text-red-700" },
  withdrawn: { label: "تم سحب الطلب", style: "bg-slate-100 text-slate-700" },
};
export default function ApplicationsPage() {
  const { applications, status, busy, message, userId } = useApplicationsState();
  return (
    <main dir="rtl" className="vexa-page">
      
      <VexaPageBanner kind="jobs" title="طلبات التوظيف" description="تابع حالة طلباتك ومواعيد مقابلاتك."/>
      <VexaJobTabs current="/applications" seeker/>
      <section className="min-w-0">
        {status === "loading" && <p className="mt-8">جاري تحميل الطلبات...</p>}
        {status === "guest" && <Link href="/login" className="vexa-ui-primary mt-4">سجل الدخول لعرض طلباتك</Link>}
        {status === "error" && <button type="button" onClick={() => void refreshApplications()} className="vexa-ui-button mt-4">تعذر التحميل — إعادة المحاولة</button>}
        {message && <p role="alert" className="mt-4 text-sm text-red-600">{message}</p>}
        {status === "ready" && <>
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="vexa-ui-panel"><p className="text-sm text-slate-500">إجمالي الطلبات</p><p className="mt-3 text-3xl font-bold text-blue-600">{applications.length}</p></div>
            {(["pending", "interview", "accepted"] as const).map((s) => <div key={s} className="vexa-ui-panel"><p className="text-sm text-slate-500">{statuses[s].label}</p><p className="mt-3 text-3xl font-bold">{applications.filter((a) => a.status === s || (s === "pending" && a.status === "reviewing")).length}</p></div>)}
          </div>
          <div className="mt-8 space-y-4">
            {applications.map((item) => <article key={item.jobId} className="vexa-ui-panel">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div><h2 className="text-xl font-bold">{item.title}</h2><p className="mt-2 text-slate-500">{item.company}</p></div>
                <span className={`rounded-full px-4 py-2 text-sm ${statuses[item.status].style}`}>{statuses[item.status].label}</span>
              </div>
              {item.status === "interview" && item.interviewAt && <div className="mt-4 rounded-xl bg-blue-50 p-4 text-blue-900"><p>موعد المقابلة: {new Date(item.interviewAt).toLocaleString("ar-EG", {timeZone:"Africa/Cairo"})} (توقيت القاهرة)</p>{item.interviewNote && <p className="mt-2 whitespace-pre-wrap break-words">{item.interviewNote}</p>}</div>}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <p className="text-sm text-slate-500">تاريخ التقديم: {new Date(item.date).toLocaleDateString("ar-EG")}</p>
                {item.cv && userId && <a className="vexa-ui-button" href={`/api/applications/cv?jobId=${item.jobId}&userId=${encodeURIComponent(userId)}`}>تنزيل السيرة المرفقة</a>}
                <Link href={`/jobs/${item.jobId}`} className="vexa-ui-button">عرض الوظيفة</Link>
                {["pending", "reviewing", "interview"].includes(item.status) && <button type="button" disabled={busy} onClick={() => { if (window.confirm("هل تريد سحب طلب التوظيف؟ لن يمكنك إعادة التقديم على هذه الوظيفة حاليًا.")) void withdrawApplication(item.jobId); }} className="vexa-ui-button text-red-600">سحب الطلب</button>}
              </div>
            </article>)}
          </div>
          {applications.length === 0 && <div className="vexa-ui-panel vexa-ui-empty mt-4"><h2 className="text-2xl font-bold">لم تقدم على أي وظيفة بعد</h2><p className="mt-3 text-slate-500">اكتشف الوظائف المناسبة وابدأ مستقبلك.</p><Link href="/jobs" className="vexa-ui-primary mt-4">تصفح الوظائف</Link></div>}
        </>}
      </section>
    </main>
  );
}
