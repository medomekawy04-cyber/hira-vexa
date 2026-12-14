import VexaPageBanner from "../../../components/VexaPageBanner";

import SaveJobButton from "../../../components/SaveJobButton";
import { notFound } from "next/navigation";
import { jobs } from "../../../data/jobs";
import ApplyButton from "./ApplyButton";
import RealJobDetails from "./RealJobDetails";
import { Suspense } from "react";
import { PageSkeleton } from "../../../components/ui/PageState";

export function generateStaticParams() {
  return jobs.map((job) => ({
    id: String(job.id),
  }));
}

export default function JobDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return <Suspense fallback={<PageSkeleton label="جاري تحميل الوظيفة…" />}><JobDetailsContent params={params}/></Suspense>;
}
async function JobDetailsContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (/^-[1-9][0-9]{0,9}$/.test(id) && -Number(id) <= 2147483647) return <RealJobDetails id={Number(id)}/>;
  if (process.env.NODE_ENV !== "development") notFound();

  const job = jobs.find(
    (item) => String(item.id) === id
  );

  if (!job) {
    notFound();
  }

  return (
    <main
      dir="rtl"
      className="vexa-page"
    >
      {/* Navbar */}

      

      <section className="mx-auto max-w-4xl px-6 py-10">

        <VexaPageBanner kind="jobs" title={job.title} description={job.company + " · إعلان تجريبي للتطوير"}/>
        <div className="vexa-ui-panel mt-4">
          <div className="mt-6 flex flex-wrap gap-3 text-sm">

            <span className="rounded-lg bg-slate-100 px-4 py-2">
              {job.governorate} - {job.location}
            </span>

            <span className="rounded-lg bg-blue-50 px-4 py-2 text-blue-700">
              {job.type}
            </span>

            <span className="rounded-lg bg-slate-100 px-4 py-2">
              {job.category}
            </span>

          </div>

          {/* الراتب ونوع العمل */}

          <div className="mt-8 grid gap-4 sm:grid-cols-2">

            <div className="rounded-2xl bg-slate-50 p-5">

              <p className="text-sm text-slate-500">
                الراتب الشهري
              </p>

              <p className="mt-2 text-xl font-bold text-blue-600">
                {job.salary}
              </p>

            </div>

            <div className="rounded-2xl bg-slate-50 p-5">

              <p className="text-sm text-slate-500">
                نوع العمل
              </p>

              <p className="mt-2 text-xl font-bold">
                {job.type}
              </p>

            </div>

          </div>

          {/* وصف الوظيفة */}

          <div className="mt-8 border-t border-slate-200 pt-8">

            <h2 className="text-xl font-bold">
              وصف الوظيفة
            </h2>

            <p className="mt-4 leading-8 text-slate-600">
              هذه فرصة عمل تجريبية في مجال {job.category}.
              سيتم إضافة المهام والمسؤوليات التفصيلية
              بواسطة الشركة عند نشر الوظيفة.
            </p>

          </div>

          {/* متطلبات الوظيفة */}

          <div className="mt-8 border-t border-slate-200 pt-8">

            <h2 className="text-xl font-bold">
              متطلبات الوظيفة
            </h2>

            <ul className="mt-4 list-inside list-disc space-y-3 text-slate-600">
              <li>المؤهل الدراسي: لم يحدد بعد.</li>
              <li>الخبرة المطلوبة: لم تحدد بعد.</li>
              <li>ساعات العمل: لم تحدد بعد.</li>
            </ul>

          </div>

          {/* معلومات الشركة */}

          <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-5">

            <h2 className="font-bold">
              معلومات الشركة
            </h2>

            <p className="mt-3 text-slate-600">
              {job.company}
            </p>

            <p className="mt-2 text-sm text-slate-500">
              شركة تجريبية - لم يتم التوثيق
            </p>

          </div>

          {/* زر التقديم على الوظيفة */}

           <ApplyButton
  jobId={job.id}
  title={job.title}
  company={job.company}
/>

<div className="mt-3">
  <SaveJobButton jobId={job.id} />
</div>      
            
        
          <p className="mt-4 text-center text-sm text-slate-500">
            هذه الوظيفة لأغراض اختبار المنصة فقط.
          </p>

        </div>

      </section>
    </main>
  );
}
