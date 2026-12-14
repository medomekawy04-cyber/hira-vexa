import Link from "next/link";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import VexaPageBanner from "../../../components/VexaPageBanner";
import VexaIcon from "../../../components/VexaIcon";
import SaveJobButton from "../../../components/SaveJobButton";
import { readSessionAccount, SESSION_COOKIE } from "../../../lib/auth-session";
import { prisma } from "../../../lib/prisma";
import { publicSelect, toPublicJob, visibleJob } from "../../../lib/public-jobs";
import ApplyButton from "./ApplyButton";

export default async function RealJobDetails({ id }: { id: number }) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const account = await readSessionAccount(token);
  if (!account) redirect(`/login?next=${encodeURIComponent(`/jobs/${id}`)}`);

  const row = await prisma.employerJob.findFirst({
    where: { ...visibleJob, publicId: -id },
    select: publicSelect,
  });
  if (!row) notFound();

  const job = toPublicJob(row);
  const facts = [
    { label: "الراتب الشهري", value: job.salary },
    { label: "عدد المطلوبين", value: job.vacancies.toLocaleString("ar-EG") },
    { label: "ساعات العمل", value: job.workHours || "غير محدد" },
    { label: "الإجازات", value: job.daysOff || "غير محدد" },
  ];

  return (
    <main className="vexa-page">
      <Link href="/jobs" className="vexa-ui-button justify-self-start">العودة إلى الوظائف</Link>
      <VexaPageBanner kind="jobs" title={job.title} description={`${job.company} · نشاط موثق`} />
      <div className="vexa-job-detail-grid">
        <article className="vexa-ui-panel space-y-6">
          <div className="flex flex-wrap gap-2">
            <span className="vexa-ui-badge"><VexaIcon name="pin" width={16} height={16} />{job.governorate} · {job.location}</span>
            <span className="vexa-ui-badge">{job.type}</span>
            <span className="vexa-ui-badge" data-variant="positive">{job.category}</span>
          </div>
          <section aria-labelledby="job-description">
            <h2 id="job-description" className="text-xl">وصف الوظيفة</h2>
            <p className="mt-2 whitespace-pre-wrap leading-8 text-[var(--vexa-body)]" dir="auto">{job.description}</p>
          </section>
          <section className="border-t border-[var(--vexa-border)] pt-5" aria-labelledby="job-requirements">
            <h2 id="job-requirements" className="text-xl">المتطلبات</h2>
            <p className="mt-2 whitespace-pre-wrap leading-8 text-[var(--vexa-body)]" dir="auto">{job.requirements}</p>
          </section>
        </article>
        <aside className="vexa-ui-panel" aria-labelledby="job-facts">
          <h2 id="job-facts" className="text-xl">تفاصيل العمل</h2>
          <dl className="mt-3 grid gap-2">
            {facts.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap justify-between gap-x-3 gap-y-1 rounded-lg bg-background px-3 py-2">
                <dt className="text-sm text-[var(--vexa-muted)]">{label}</dt>
                <dd className="text-sm font-bold"><bdi>{value}</bdi></dd>
              </div>
            ))}
          </dl>
          {account.role === "JOB_SEEKER" && (
            <>
              <ApplyButton jobId={job.id} title={job.title} company={job.company} />
              <div className="mt-3"><SaveJobButton jobId={job.id} /></div>
            </>
          )}
        </aside>
      </div>
    </main>
  );
}
