import SiteNavbar from "../components/SiteNavbar";
import { Suspense } from "react";
import type { Metadata } from "next";
import VexaAssistant from "../components/VexaAssistant";
import { PageSkeleton } from "../components/ui/PageState";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Hire Vexa | فرص عمل موثوقة", template: "%s | Hire Vexa" },
  description: "ابحث عن فرص العمل في مصر، وتواصل مع الشركات وتابع طلباتك في مكان واحد.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" className="h-full">
      <body className="flex min-h-full flex-col">
        <a className="vexa-skip-link" href="#page-content">انتقل إلى المحتوى</a>
        <Suspense fallback={<PageSkeleton label="جاري تحميل المنصة…" />}>
          <SiteNavbar>{children}</SiteNavbar>
        </Suspense>
        <VexaAssistant />
      </body>
    </html>
  );
}
