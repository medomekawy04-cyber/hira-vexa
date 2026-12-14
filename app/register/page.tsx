import AuthShell from "../../components/AuthShell";
import AuthNextLink from "../../components/AuthNextLink";
import VexaIcon from "../../components/VexaIcon";
import styles from "../../components/auth.module.css";

export default function RegisterPage() {
  return (
    <AuthShell title="أنشئ حسابك" description="اختار نوع الحساب علشان نعرض لك الأدوات المناسبة." wide>
      <div className={styles.choices}>
        <AuthNextLink href="/register/job-seeker" className={styles.choice}>
          <span className={styles.choiceIcon}><VexaIcon name="bag" /></span>
          <h2>باحث عن عمل</h2>
          <p>تصفّح الوظائف المناسبة، واحفظ الفرص وتابع طلبات التقديم.</p>
          <VexaIcon name="arrow" width="18" height="18" />
        </AuthNextLink>
        <AuthNextLink href="/register/employer" className={styles.choice}>
          <span className={styles.choiceIcon}><VexaIcon name="building" /></span>
          <h2>صاحب عمل</h2>
          <p>جهّز ملف نشاطك وانشر الوظائف بعد استكمال التوثيق.</p>
          <VexaIcon name="arrow" width="18" height="18" />
        </AuthNextLink>
      </div>
      <p className={styles.foot}>عندك حساب؟ <AuthNextLink href="/login" className={styles.link}>تسجيل الدخول</AuthNextLink></p>
    </AuthShell>
  );
}
