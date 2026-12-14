"use client";

import Link from "next/link";
import PageState from "../components/ui/PageState";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <PageState icon="tools" title="تعذّر تحميل الصفحة" description="حدث خطأ أثناء عرض الصفحة. حاول تحميلها مرة أخرى.">
      <button type="button" className="vexa-ui-primary" onClick={retry}>إعادة المحاولة</button>
      <Link href="/" className="vexa-ui-button">الصفحة الرئيسية</Link>
    </PageState>
  );
}
