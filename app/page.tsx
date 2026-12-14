import Image from "next/image";
import Link from "next/link";
import VexaBrand from "../components/VexaBrand";
import VexaIcon, { type VexaIconName } from "../components/VexaIcon";
import SponsoredJob from "../components/SponsoredJob";
import { VexaSupportButton } from "../components/VexaAssistant";
import { categories, governorates } from "../data/jobs";
import { courses } from "../lib/learn-content";
import styles from "./home.module.css";

const quickCategories = categories.filter((category) =>
  ["البرمجة والتكنولوجيا", "التسويق والمبيعات", "خدمة العملاء"].includes(category),
);

const featuredCategories: { name: string; icon: VexaIconName }[] = [
  { name: "البرمجة والتكنولوجيا", icon: "chart" },
  { name: "التسويق والمبيعات", icon: "bag" },
  { name: "المحاسبة والمالية", icon: "wallet" },
  { name: "الهندسة والمقاولات", icon: "building" },
  { name: "التعليم", icon: "feed" },
  { name: "خدمة العملاء", icon: "headset" },
];

const featuredGovernorates = ["القاهرة", "الجيزة", "الإسكندرية", "الدقهلية", "الشرقية", "أسيوط"];
const introductoryCourses = courses.slice(0, 3);

const questions = [
  { question: "هل التقديم على الوظائف مجاني؟", answer: "أيوه. ابحث عن فرصة مناسبة وأنشئ حساب باحث عن عمل علشان تقدّم عليها مجانًا." },
  { question: "فين أتابع حالة طلب التقديم؟", answer: "سجّل الدخول وافتح صفحة «طلباتي» علشان تراجع حالة التقديم ومواعيد المقابلات." },
  { question: "إزاي أنشر وظيفة لشركتي؟", answer: "أنشئ حساب شركة واستكمل توثيق النشاط، وبعدها افتح لوحة الشركة علشان تضيف وظيفة." },
];

const gettingStarted: { title: string; description: string; icon: VexaIconName }[] = [
  { title: "جهّز ملفّك", description: "أضف خبرتك ومهاراتك للملف الشخصي قبل ما تبدأ التقديم.", icon: "person" },
  { title: "اختار الفرصة المناسبة", description: "فلتر الوظائف حسب مجالك والمحافظة ونوع الدوام اللي يناسبك.", icon: "search" },
  { title: "قدّم وتابع طلبك", description: "ارجع لصفحة طلباتك علشان تراجع حالة التقديم ومواعيد المقابلات.", icon: "feed" },
];

const tools: { title: string; description: string; href: string; icon: VexaIconName }[] = [
  { title: "تابع طلباتك", description: "راجع حالة التقديم ومواعيد المقابلات من حسابك.", href: "/applications", icon: "feed" },
  { title: "طوّر مهاراتك", description: "ابدأ دورات قصيرة وتابع تقدمك في التعلم.", href: "/learn", icon: "chart" },
  { title: "استعن بـ Vexa AI", description: "جهّز سيرتك الذاتية وتدرّب على المقابلات.", href: "/vexa-ai", icon: "bot" },
  { title: "وسّع شبكة علاقاتك", description: "شارك خبراتك وتابع الأشخاص والشركات في مجتمع Vexa.", href: "/feed", icon: "users" },
  { title: "نظّم دخلك", description: "تابع مرتبك ومصروفاتك وقارن فرص العمل.", href: "/salary", icon: "wallet" },
];

export default function Home() {
  return (
    <div dir="rtl" className={`vexa-home ${styles.home}`}>
      <main>
        <section className={styles.hero} aria-labelledby="home-title">
          <div className={styles.heroMedia}>
            <Image
              src="/vexa-home-career.webp"
              alt=""
              fill
              sizes="(max-width: 760px) 92vw, (max-width: 1400px) 42vw, 560px"
              preload
              className={styles.heroPhoto}
            />
          </div>
          <div className={styles.heroInner}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}><VexaIcon name="pin" width="17" height="17" /> منصة توظيف في مصر</p>
              <h1 id="home-title">
                <span className={styles.heroTitleLine}>شغلك الجاي</span>{" "}
                <span className={`${styles.heroTitleLine} ${styles.heroTitleAccent}`}>أقرب مما تتخيل</span>
              </h1>
              <p className={styles.intro}>ابحث عن وظيفة تناسب مهاراتك، وقدّم مجانًا وتابع طلباتك من مكان واحد.</p>

              <form action="/jobs" method="get" role="search" aria-label="البحث عن وظائف" className={styles.search}>
                <label className={styles.searchField}>
                  <VexaIcon name="search" />
                  <span className="sr-only">المسمى الوظيفي أو الشركة</span>
                  <input type="search" name="q" maxLength={150} placeholder="المسمى الوظيفي أو الشركة" />
                </label>
                <label className={styles.locationField}>
                  <VexaIcon name="pin" />
                  <span className="sr-only">المحافظة</span>
                  <select name="governorate" defaultValue="">
                    <option value="">كل المحافظات</option>
                    {governorates.map((governorate) => <option key={governorate}>{governorate}</option>)}
                  </select>
                </label>
                <button className={styles.primaryButton} type="submit">
                  <VexaIcon name="search" width="18" height="18" /> ابحث عن وظيفة
                </button>
              </form>

              <div className={styles.quickLinks}>
                <span>تصفّح حسب المجال</span>
                {quickCategories.map((category) => (
                  <Link key={category} href={{ pathname: "/jobs", query: { category } }}>{category}</Link>
                ))}
              </div>
            </div>

          </div>
        </section>

        <div className={styles.container}>
          <section id="jobs" className={styles.jobs} aria-labelledby="jobs-title">
            <div className={`${styles.sectionLine} ${styles.jobsRow}`}>
              <div className={styles.jobsHeading}>
                <span className={styles.jobsIcon}><VexaIcon name="bag" width="26" height="26" /></span>
                <div>
                  <h2 id="jobs-title">اكتشف فرص العمل</h2>
                  <p>فلتر الوظائف حسب مجالك ومحافظتك ونوع الدوام اللي يناسبك.</p>
                </div>
              </div>
              <div className={styles.jobsActions}>
                <Link href="/jobs" className={styles.primaryButton}>تصفّح الوظائف <VexaIcon name="arrow" width="19" height="19" /></Link>
                <Link href="/saved-jobs" className={styles.outlineButton}><VexaIcon name="bookmark" width="18" height="18" /> الوظائف المحفوظة</Link>
              </div>
            </div>
            <SponsoredJob placement="HOME" />
          </section>

          <section id="job-fields" className={styles.discovery} aria-labelledby="job-fields-title">
            <div className={styles.sectionLine}>
              <div>
                <h2 id="job-fields-title">تصفّح الوظائف حسب المجال</h2>
                <p>اختار التخصص علشان تشوف الوظائف المرتبطة بيه.</p>
              </div>
            </div>
            <div className={styles.categoryGrid}>
              {featuredCategories.map(({ name, icon }) => (
                <Link key={name} className={styles.categoryLink} href={{ pathname: "/jobs", query: { category: name } }}>
                  <span className={styles.categoryIcon}><VexaIcon name={icon} /></span>
                  <span>{name}</span>
                  <VexaIcon name="arrow" width="17" height="17" />
                </Link>
              ))}
            </div>
          </section>

          <section id="job-locations" className={styles.locationSection} aria-labelledby="job-locations-title">
            <div>
              <h2 id="job-locations-title">فرص شغل قريبة منك</h2>
              <p>اختار محافظتك علشان تبدأ البحث في منطقتك.</p>
            </div>
            <div className={styles.locationLinks}>
              {featuredGovernorates.map((name) => (
                <Link key={name} href={{ pathname: "/jobs", query: { governorate: name } }}>
                  <VexaIcon name="pin" width="17" height="17" />{name}
                </Link>
              ))}
            </div>
          </section>

          <section id="how-it-works" className={styles.gettingStarted} aria-labelledby="getting-started-title">
            <div className={styles.startIntro}>
              <span className={styles.startIcon}><VexaIcon name="bag" width="26" height="26" /></span>
              <h2 id="getting-started-title">إزاي تبدأ على <bdi dir="ltr" className="whitespace-nowrap">Hire Vexa</bdi>؟</h2>
              <p>من تجهيز ملفّك لحد متابعة التقديم على الوظيفة.</p>
              <Link href="/register" className={styles.featuredButton}>
                اعمل حسابك <VexaIcon name="arrow" width="19" height="19" />
              </Link>
            </div>
            <ol className={styles.steps} role="list">
              {gettingStarted.map(({ title, description, icon }) => (
                <li key={title} className={styles.step}>
                  <span className={styles.stepIcon}><VexaIcon name={icon} width="22" height="22" /></span>
                  <div>
                    <h3>{title}</h3>
                    <p>{description}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section id="services" className={styles.services} aria-labelledby="services-title">
            <h2 id="services-title">خطوتك المهنية الجاية</h2>
            <div className={styles.serviceGrid}>
              <article className={styles.featured}>
                <span className={styles.featuredIcon}><VexaIcon name="person" /></span>
                <h3>ابدأ مع Hire Vexa</h3>
                <p>أنشئ حسابك علشان تقدّم على الوظائف وتتابع طلباتك.</p>
                <Link href="/register" className={styles.featuredButton}>إنشاء حساب <VexaIcon name="arrow" width="19" height="19" /></Link>
              </article>
              {tools.map(({ title, description, href, icon }) => (
                <Link href={href} key={href} className={styles.serviceCard}>
                  <div className={styles.cardTop}>
                    <span className={styles.cardIcon}><VexaIcon name={icon} /></span>
                    <span className={styles.cardArrow}><VexaIcon name="arrow" width="19" height="19" /></span>
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </Link>
              ))}
            </div>
          </section>

          <section id="career-prep" className={styles.careerSection} aria-labelledby="career-prep-title">
            <div>
              <h2 id="career-prep-title">استعد قبل ما تقدّم</h2>
              <p>رتّب خبراتك وخطتك المهنية، أو استخدم المساعد الذكي للتدرّب على المقابلات وتحسين سيرتك الذاتية.</p>
              <Link href="/career" className={styles.outlineButton}>افتح مساحتك المهنية <VexaIcon name="arrow" width="19" height="19" /></Link>
            </div>
            <Link href="/vexa-ai" className={styles.careerAssistant}>
              <span className={styles.careerBot}><VexaIcon name="bot" width="36" height="36" /></span>
              <div>
                <h3 dir="ltr">Vexa AI</h3>
                <p>تدريب على المقابلات ومساعدة في كتابة السيرة الذاتية.</p>
              </div>
              <VexaIcon name="arrow" width="19" height="19" />
            </Link>
          </section>

          <section id="learn-preview" className={styles.learnPreview} aria-labelledby="learn-preview-title">
            <div className={styles.sectionLine}>
              <div>
                <h2 id="learn-preview-title">اتعلّم مهارات تفيدك في الشغل</h2>
                <p>ابدأ بدروس قصيرة من مكتبة Vexa للتعلّم.</p>
              </div>
              <Link href="/learn" className={styles.outlineButton}>عرض كل الدورات <VexaIcon name="arrow" width="19" height="19" /></Link>
            </div>
            <div className={styles.courseGrid}>
              {introductoryCourses.map(({ id, title, description, lessons }) => (
                <article key={id} className={styles.courseCard}>
                  <div className={styles.courseMeta}>
                    <span className={styles.cardIcon}><VexaIcon name="feed" /></span>
                    <span>عدد الدروس {lessons.length.toLocaleString("ar-EG")}</span>
                  </div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </article>
              ))}
            </div>
          </section>

          <div className={styles.personalTools}>
            <section id="saved-work" className={styles.personalCard} aria-labelledby="saved-work-title">
              <span className={styles.cardIcon}><VexaIcon name="bookmark" /></span>
              <h2 id="saved-work-title">احفظ الوظائف اللي تهمّك</h2>
              <p>بعد تسجيل الدخول، احفظ الإعلانات اللي عايز ترجع لها وخليها في قائمة واحدة.</p>
              <Link href="/saved-jobs" className={styles.outlineButton}>الوظائف المحفوظة <VexaIcon name="arrow" width="19" height="19" /></Link>
            </section>

            <section id="offer-planner" className={`${styles.personalCard} ${styles.offerCard}`} aria-labelledby="offer-planner-title">
              <span className={styles.featuredIcon}><VexaIcon name="wallet" /></span>
              <h2 id="offer-planner-title">قارن عروض الشغل قبل ما تختار</h2>
              <p>قارن صافي عرضين بعد مصاريف الشغل زي المواصلات والأكل.</p>
              <Link href="/salary" className={styles.featuredButton}>افتح أداة المقارنة <VexaIcon name="arrow" width="19" height="19" /></Link>
            </section>
          </div>

          <section id="career-community" className={styles.communitySection} aria-labelledby="career-community-title">
            <span className={styles.communityIcon}><VexaIcon name="users" width="29" height="29" /></span>
            <div>
              <h2 id="career-community-title">اتعرّف على ناس في مجالك</h2>
              <p>تابع نقاشات المجتمع وشارك خبرتك في المجموعات.</p>
            </div>
            <div className={styles.communityActions}>
              <Link href="/groups" className={styles.primaryButton}>تصفّح المجموعات <VexaIcon name="arrow" width="19" height="19" /></Link>
              <Link href="/feed" className={styles.outlineButton}>شوف المنشورات</Link>
            </div>
          </section>

          <section id="about" className={styles.employers} aria-labelledby="employers-title">
            <div className={styles.employerCopy}>
              <span className={styles.cardIcon}><VexaIcon name="building" /></span>
              <div>
                <h2 id="employers-title">بتدور على فريقك الجاي؟</h2>
                <p>أنشئ حساب شركتك واستكمل التوثيق علشان تنشر فرص العمل.</p>
              </div>
            </div>
            <Link href="/register/employer" className={styles.primaryButton}>إنشاء حساب شركة <VexaIcon name="arrow" width="19" height="19" /></Link>
          </section>

          <section id="faq" className={styles.faqSection} aria-labelledby="faq-title">
            <div>
              <h2 id="faq-title">أسئلة شائعة</h2>
              <VexaSupportButton className={styles.supportLink}>
                <VexaIcon name="bot" width="19" height="19" /> محتاج مساعدة؟
              </VexaSupportButton>
            </div>
            <div className={styles.questions}>
              {questions.map(({ question, answer }) => (
                <details key={question} className={styles.question}>
                  <summary>{question}<span aria-hidden="true" /></summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <VexaBrand />
          <div className={styles.footerLinks}>
            <Link href="/jobs">الوظائف</Link>
            <Link href="/groups">المجموعات</Link>
            <Link href="/billing">الباقات والاشتراكات</Link>
          </div>
          <p>جميع الحقوق محفوظة © 2026 Hire Vexa</p>
        </div>
      </footer>
    </div>
  );
}
