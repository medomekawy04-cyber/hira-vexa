import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "../../components/ui/PageState";
import JobsView from "./JobsView";

export const metadata: Metadata = { title: "فرص العمل" };

export default function JobsPage() {
  return (
    <Suspense fallback={<PageSkeleton label="جاري تحميل الوظائف…" />}>
      <JobsView />
    </Suspense>
  );
}
