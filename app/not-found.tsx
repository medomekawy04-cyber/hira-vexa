import Link from "next/link";
import PageState from "../components/ui/PageState";

export default function NotFound() {
  return (
    <PageState icon="search" title="الصفحة غير متاحة" description="تأكد من عنوان الصفحة أو ارجع إلى الصفحة الرئيسية.">
      <Link href="/" className="vexa-ui-primary">الصفحة الرئيسية</Link>
      <Link href="/jobs" className="vexa-ui-button">تصفّح الوظائف</Link>
    </PageState>
  );
}
