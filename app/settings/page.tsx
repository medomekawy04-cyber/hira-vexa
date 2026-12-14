"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import ChangeEmail from "../../components/ChangeEmail";
import ChangePassword from "../../components/ChangePassword";
import EmailVerification from "../../components/EmailVerification";
import PhoneVerification from "../../components/PhoneVerification";
import { VexaSupportButton } from "../../components/VexaAssistant";
import VexaIcon, { type VexaIconName } from "../../components/VexaIcon";
import VexaPrivacySettings from "../../components/VexaPrivacySettings";
import shieldArtwork from "../../public/vexa-settings-shield.webp";
import styles from "./settings.module.css";

type Account = {
  id: string;
  name: string;
  email: string | null;
  role: "JOB_SEEKER" | "EMPLOYER" | "ADMIN";
};
type Section = "password" | "email" | "verification" | "privacy";
type Entry = {
  title: string;
  description: string;
  icon: VexaIconName;
} & ({ section: Section } | { href: string } | { support: true });

const entries = {
  password: { title: "كلمة المرور", description: "تغيير كلمة المرور وتأمين تسجيل الدخول.", icon: "lock", section: "password" },
  verification: { title: "التوثيق ورموز التحقق", description: "التحقق من البريد الإلكتروني ورقم الهاتف.", icon: "shield", section: "verification" },
  privacy: { title: "خصوصية الحساب", description: "حساب خاص أو عام، والتحكم في الظهور في البحث والاقتراحات.", icon: "lock", section: "privacy" },
  email: { title: "البريد الإلكتروني", description: "تغيير عنوان البريد المرتبط بحسابك.", icon: "mail", section: "email" },
  community: { title: "المجتمع والعلاقات", description: "الأصدقاء والمتابعون وطلبات المتابعة والحسابات المحظورة.", icon: "users", href: "/connect" },
  profile: { title: "ملفي الشخصي", description: "تعديل الصورة والغلاف والنبذة.", icon: "person", href: "/profile" },
  companyProfile: { title: "ملف الشركة", description: "تعديل الصورة والغلاف والنبذة.", icon: "building", href: "/people" },
  billing: { title: "الباقات والاشتراكات", description: "إدارة عضويتك وباقاتك المتاحة.", icon: "wallet", href: "/billing" },
  work: { title: "بيانات العمل", description: "المحافظة والمجال وتفضيلات العمل.", icon: "bag", href: "/profile" },
  company: { title: "توثيق الشركة", description: "متابعة حالة توثيق النشاط التجاري.", icon: "building", href: "/company/verification" },
  admin: { title: "لوحة الإدارة", description: "العودة إلى إدارة المنصة.", icon: "chart", href: "/admin/dashboard" },
  support: { title: "الدعم الفني", description: "افتح محادثة مع مساعد الدعم الفني.", icon: "bot", support: true },
} satisfies Record<string, Entry>;

const groupTitles = ["الحساب والأمان", "الخصوصية", "الخدمات"] as const;

function normalizeSearch(value: string) {
  return value.toLowerCase().replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/[\u0640\u064b-\u065f\u0670]/g, "").trim();
}

function SettingsEntry({ entry, card, selected, onChoose }: {
  entry: Entry;
  card?: boolean;
  selected: Section | null;
  onChoose: (section: Section) => void;
}) {
  const className = card ? styles.card : styles.navItem;
  const content = (
    <>
      <span className={styles.iconTile}><VexaIcon name={entry.icon} /></span>
      <span className={styles.entryText}>
        <span className={styles.entryTitle}>{entry.title}</span>
        {card && <span className={styles.description}>{entry.description}</span>}
      </span>
      <VexaIcon name="arrow" className={styles.chevron} />
    </>
  );

  if ("support" in entry) return <VexaSupportButton className={className}>{content}</VexaSupportButton>;
  if ("href" in entry) return <Link className={className} href={entry.href}>{content}</Link>;

  return (
    <button type="button" className={className} onClick={() => onChoose(entry.section)}
      aria-current={selected === entry.section ? "page" : undefined}>
      {content}
    </button>
  );
}

function SettingsSearch({ query, onChange, sidebar }: {
  query: string;
  onChange: (value: string) => void;
  sidebar?: boolean;
}) {
  return (
    <label className={styles.searchField}>
      <VexaIcon name="search" />
      <input
        type="search"
        aria-label={sidebar ? "بحث في قائمة الإعدادات" : "بحث في الإعدادات"}
        placeholder={sidebar ? "بحث في الإعدادات" : "ابحث في الإعدادات (مثلًا: كلمة المرور، الخصوصية، البريد…)"}
        value={query}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function SettingsSection({ section, user }: { section: Section; user: Account }) {
  switch (section) {
    case "password":
      return <ChangePassword userId={user.id} />;
    case "email":
      return <ChangeEmail userId={user.id} currentEmail={user.email ?? ""} />;
    case "privacy":
      return <VexaPrivacySettings userId={user.id} />;
    case "verification":
      return (
        <>
          <p className={styles.description}>لا تشارك رمز التحقق مع أي شخص.</p>
          <div className={styles.verification}>
            <EmailVerification userId={user.id} />
            <PhoneVerification userId={user.id} />
          </div>
        </>
      );
  }
}

function SettingsDashboard({ user }: { user: Account }) {
  const [selected, setSelected] = useState<Section | null>(null);
  const [query, setQuery] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  const isAdmin = user.role === "ADMIN";
  const profile = user.role === "EMPLOYER" ? entries.companyProfile : entries.profile;
  const work = user.role === "EMPLOYER" ? entries.company : entries.work;
  const groups: Entry[][] = [
    [entries.password, entries.email, entries.verification, ...(isAdmin ? [] : [profile, work])],
    isAdmin ? [] : [entries.privacy, entries.community],
    [isAdmin ? entries.admin : entries.billing, entries.support],
  ];
  const cards: Entry[] = isAdmin
    ? [entries.password, entries.verification, entries.email, entries.admin, entries.support]
    : [entries.password, entries.verification, entries.privacy, entries.email, entries.community, profile, entries.billing, work, entries.support];
  const search = normalizeSearch(query);
  const searchWords = search.split(/\s+/);
  const visibleCards = cards.filter((entry) => {
    const group = groupTitles[groups.findIndex((items) => items.includes(entry))];
    const searchableText = normalizeSearch(`${entry.title} ${entry.description} ${group}`);
    return searchWords.every((word) => searchableText.includes(word));
  });

  useEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    headingRef.current?.focus();
  }, [selected]);

  function choose(section: Section | null) {
    if (section !== selected) moveFocus.current = true;
    setSelected(section);
    setQuery("");
  }

  function updateSearch(value: string) {
    setQuery(value);
    setSelected(null);
  }

  return (
    <div className={styles.layout}>
      <aside className={styles.sidebar} aria-label="الإعدادات والخصوصية">
        <div className={styles.sidebarHeader}>
          <span className={styles.iconTile}><VexaIcon name="settings" /></span>
          <div>
            <h2>الإعدادات والخصوصية</h2>
            <p><bdi>{user.name}</bdi></p>
          </div>
        </div>

        <SettingsSearch query={query} onChange={updateSearch} sidebar />
        <nav aria-label="أقسام الإعدادات">
          <button type="button" className={styles.overview} aria-current={selected === null ? "page" : undefined} onClick={() => choose(null)}>
            <VexaIcon name="home" />
            نظرة عامة
          </button>
          {groups.map((group, index) => {
            const matching = group.filter((entry) => visibleCards.includes(entry));
            if (!matching.length) return null;
            return (
              <div key={groupTitles[index]} className={styles.navGroup}>
                <h3>{groupTitles[index]}</h3>
                {matching.map((entry) => (
                  <SettingsEntry key={entry.title} entry={entry} selected={selected} onChoose={choose} />
                ))}
              </div>
            );
          })}
        </nav>
      </aside>

      <div className={styles.content}>
        {selected ? (
          <section className={styles.detail} aria-labelledby="settings-section-title">
            <button type="button" className={styles.back} onClick={() => choose(null)}>
              <VexaIcon name="arrow" />
              العودة لكل الإعدادات
            </button>
            <h1 id="settings-section-title" ref={headingRef} tabIndex={-1}>{entries[selected].title}</h1>
            <p className={styles.description}>{entries[selected].description}</p>
            <div className={styles.formArea}>
              <SettingsSection section={selected} user={user} />
            </div>
          </section>
        ) : (
          <>
            <div className={styles.intro}>
              <div className={styles.banner}>
                <div className={styles.bannerCopy}>
                  <span className={styles.iconTile}><VexaIcon name="settings" /></span>
                  <div>
                    <h1 ref={headingRef} tabIndex={-1}>تحكم في إعداداتك وخصوصيتك</h1>
                    <p>أدر حسابك وإعدادات الخصوصية والأمان في مكان واحد.</p>
                  </div>
                </div>
                <div className={styles.bannerArt}>
                  <Image className={styles.shield} src={shieldArtwork} alt="" unoptimized />
                </div>
              </div>
              <div className={styles.mainSearch} role="search" aria-label="البحث في اختصارات الإعدادات">
                <SettingsSearch query={query} onChange={updateSearch} />
              </div>
            </div>

            <section aria-labelledby="settings-shortcuts" className={styles.shortcuts}>
              <h2 id="settings-shortcuts" className={styles.sectionTitle}>
                <span className={styles.iconTile}><VexaIcon name="grid" /></span>
                <span aria-live="polite">{search ? `نتائج البحث (${visibleCards.length})` : "اختصارات الإعدادات"}</span>
              </h2>
              {visibleCards.length ? (
                <div className={styles.grid}>
                  {visibleCards.map((entry) => (
                    <SettingsEntry key={entry.title} entry={entry} card selected={selected} onChoose={choose} />
                  ))}
                </div>
              ) : (
                <p className={(styles.notice)+" vexa-ui-empty"}>لا توجد إعدادات مطابقة. جرّب كلمة بحث أخرى.</p>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const [user, setUser] = useState<Account | null>(null);
  const [status, setStatus] = useState<"loading" | "guest" | "error" | "ready">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadAccount() {
      try {
        const response = await fetch("/api/me", { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setStatus("guest");
          return;
        }
        if (!response.ok) throw new Error("Could not load account");
        const { user: account } = await response.json();
        if (controller.signal.aborted) return;
        if (typeof account?.id !== "string" || !["JOB_SEEKER", "EMPLOYER", "ADMIN"].includes(account.role)) {
          throw new Error("Invalid account");
        }
        setUser(account);
        setStatus("ready");
      } catch {
        if (!controller.signal.aborted) setStatus("error");
      }
    }
    void loadAccount();
    return () => controller.abort();
  }, [retry]);

  return (
    <main dir="rtl" className={styles.page}>
      {status === "loading" && <p className={styles.notice} role="status">جاري تحميل الإعدادات...</p>}
      {status === "guest" && <p className={styles.notice}><Link className={styles.action} href="/login">سجل الدخول أولًا</Link></p>}
      {status === "error" && (
        <div className={styles.notice} role="status">
          <p>تعذر تحميل الإعدادات.</p>
          <button type="button" className={styles.action} onClick={() => { setStatus("loading"); setRetry((attempt) => attempt + 1); }}>
            إعادة المحاولة
          </button>
        </div>
      )}
      {status === "ready" && user && <SettingsDashboard key={user.id} user={user} />}
    </main>
  );
}
