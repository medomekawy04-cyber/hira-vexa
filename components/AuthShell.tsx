import type { ReactNode } from "react";
import Link from "next/link";
import VexaBrand from "./VexaBrand";
import VexaIcon, { type VexaIconName } from "./VexaIcon";
import styles from "./auth.module.css";

const features: { title: string; description: string; icon: VexaIconName }[] = [
  { title: "ترشيحات ذكية", description: "فرص حسب مجالك وتفضيلاتك المهنية.", icon: "bot" },
  { title: "تنبيهات الوظائف", description: "تابع فرص العمل الجديدة في مجالك.", icon: "bell" },
  { title: "طوّر مسيرتك", description: "حدّث ملفك المهني واكتسب مهارات جديدة.", icon: "chart" },
  { title: "تابع طلباتك", description: "راجع حالة التقديم ومواعيد المقابلات.", icon: "feed" },
];

export function AuthLegal() {
  return (
    <nav className={styles.legal} aria-label="روابط الشروط والخصوصية">
      <Link href="/terms">شروط الاستخدام</Link>
      <Link href="/privacy">سياسة الخصوصية</Link>
    </nav>
  );
}

export default function AuthShell({ title, description, children, wide = false, decorative = true, embedded = false }: {
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
  decorative?: boolean;
  embedded?: boolean;
}) {
  return (
    <main dir="rtl" className={`${styles.page} ${embedded ? styles.embedded : ""}`}>
      <div className={`${styles.layout} ${wide ? styles.wide : ""}`}>
        {decorative && (
          <aside aria-label="أدوات منصة Hire Vexa" className={styles.features}>
            {features.map(({ title, description, icon }) => (
              <div className={styles.feature} key={title}>
                <span className={styles.featureIcon}><VexaIcon name={icon} width="20" height="20" /></span>
                <div><p>{title}</p><span>{description}</span></div>
              </div>
            ))}
          </aside>
        )}
        <section className={styles.card} aria-labelledby="auth-title">
          <header className={styles.heading}>
            <VexaBrand />
            <h1 id="auth-title">{title}</h1>
            {description && <p>{description}</p>}
          </header>
          {children}
          <AuthLegal />
        </section>
      </div>
    </main>
  );
}
