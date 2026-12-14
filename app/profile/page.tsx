"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import ProfileAvatar from "../../components/ProfileAvatar";
import VexaIcon, { type VexaIconName } from "../../components/VexaIcon";
import { useApplicationsState } from "../../lib/applications";
import ProfileConnections from "./ProfileConnections";
import ProfileCv from "./ProfileCv";
import WorkDetails, { syncPreferences, type Account } from "./WorkDetails";
import styles from "./profile.module.css";

type PublicDetails = {
  headline: string; bio: string; skills: string[]; credentials: string;
  experience: string; website: string; openToWork: boolean; cover: boolean;
};
type CareerEntry = {
  id: string; kind: string; title: string; organization: string; detail: string;
  startDate: string; endDate: string;
};

function Card({ title, icon, children }: { title: string; icon: VexaIconName; children: ReactNode }) {
  return <section className={styles.card}><h2><VexaIcon name={icon} />{title}</h2>{children}</section>;
}

function Entries({ items }: { items: CareerEntry[] }) {
  return items.map(item => <div key={item.id} className={styles.entry}>
    <VexaIcon name={item.kind === "CERTIFICATE" ? "graduate" : "bag"} />
    <div>
      <strong>{item.title}</strong>
      {item.organization && <p>{item.organization}</p>}
      {item.detail && <p className={styles.paragraph}>{item.detail}</p>}
      {item.startDate && <small><bdi>{[item.startDate, item.endDate].filter(Boolean).join(" – ")}</bdi></small>}
    </div>
  </div>);
}

function ProfileDashboard({ account, onSave }: { account: Account; onSave: (account: Account) => void }) {
  const applicationState = useApplicationsState();
  const applications = applicationState.userId === account.id ? applicationState.applications : null;
  const [details, setDetails] = useState<PublicDetails | null>(null);
  const [career, setCareer] = useState<CareerEntry[]>([]);
  const [coverVersion, setCoverVersion] = useState(0);
  const [coverOverride, setCoverOverride] = useState<boolean | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverMessage, setCoverMessage] = useState("");
  const [loadError, setLoadError] = useState(false);
  const coverInput = useRef<HTMLInputElement>(null);
  const work = useRef<HTMLDetailsElement>(null);
  const accountId = account.id;
  const hasCover = coverOverride ?? details?.cover ?? false;

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: "no-store" } as const;
    async function loadDetails() {
      const response = await fetch("/api/people", options);
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (controller.signal.aborted || data.actorId !== accountId) return;
      setDetails(data.details);
    }
    async function loadCareer() {
      const response = await fetch("/api/career", options);
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!controller.signal.aborted && data.me?.id === accountId) setCareer(data.items);
    }
    void Promise.allSettled([loadDetails(), loadCareer()]).then(results => {
      if (!controller.signal.aborted) setLoadError(results.some(result => result.status === "rejected"));
    });
    return () => controller.abort();
  }, [accountId]);

  async function updateCover(file?: File) {
    if (coverBusy) return;
    if (file && (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setCoverMessage("اختر صورة JPG أو PNG أو WebP لا تتجاوز 5 ميجابايت.");
      return;
    }
    setCoverBusy(true);
    setCoverMessage("");
    try {
      const headers = { "X-Actor-Id": accountId };
      const response = file
        ? await fetch("/api/people", { method: "PUT", headers: { ...headers, "Content-Type": file.type }, body: file })
        : await fetch("/api/people", { method: "DELETE", headers });
      if (!response.ok) throw new Error();
      setCoverOverride(Boolean(file));
      setCoverVersion(v => v + 1);
      setCoverMessage(file ? "تم تغيير الغلاف." : "تمت استعادة الغلاف الافتراضي.");
    } catch { setCoverMessage("تعذر تحديث الغلاف. حاول مرة أخرى."); }
    finally { setCoverBusy(false); }
  }

  function editWork() {
    if (!work.current) return;
    work.current.open = true;
    work.current.scrollIntoView({ block: "start" });
    work.current.querySelector("input")?.focus({ preventScroll: true });
  }

  const profile = account.profile;
  const location = [profile?.city, profile?.governorate].filter(Boolean).join("، ");
  const skills = [...new Set([...(details?.skills ?? []), ...career.filter(item => item.kind === "SKILL").map(item => item.title)])];
  const certificates = career.filter(item => item.kind === "CERTIFICATE");
  const experience = career.filter(item => item.kind === "EXPERIENCE");
  return (
    <>
      <section className={styles.hero} aria-label="الملف الشخصي">
        <div className={styles.cover}>
          {hasCover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={"/api/people?media=cover&id=" + accountId + "&v=" + coverVersion} alt="" />
          )}
          <div className={styles.coverActions}>
            <input type="file" hidden ref={coverInput} accept="image/jpeg,image/png,image/webp" onChange={e => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void updateCover(file);
            }} />
            <button type="button" disabled={coverBusy} className="vexa-ui-button" onClick={() => coverInput.current?.click()}><VexaIcon name="image" /> تغيير الغلاف</button>
            {hasCover && <button type="button" disabled={coverBusy} className="vexa-ui-button" onClick={() => void updateCover()}>حذف الغلاف</button>}
          </div>
        </div>
        <div className={styles.heroDetails}>
          <ProfileAvatar name={account.name} cover />
          <div className={styles.identity}>
            <h1><bdi>{account.name}</bdi></h1>
            <p>{details?.headline || "ملف شخصي"}{details?.openToWork && " · متاح للعمل"}</p>
            <div className={styles.metadata}>
              {location && <span><VexaIcon name="pin" />{location}</span>}
              {profile?.category && <span><VexaIcon name="layers" />{profile.category}</span>}
            </div>
          </div>
          <div className={styles.heroActions}>
            <a href="#profile-cv" className="vexa-ui-button"><VexaIcon name="upload" /> رفع السيرة الذاتية PDF</a>
            <button type="button" className="vexa-ui-primary" onClick={editWork}><VexaIcon name="edit" /> تعديل البروفايل</button>
          </div>
        </div>
        {coverMessage && <p role="status" className={styles.coverMessage}>{coverMessage}</p>}
        <ProfileConnections userId={accountId} />
      </section>

      {loadError && <p role="status" className={styles.muted}>تعذر تحميل بعض تفاصيل الملف. أعد تحميل الصفحة للمحاولة مرة أخرى.</p>}
      <div className={styles.cards}>
        <div className={styles.cvSpan}><ProfileCv userId={accountId} /></div>

        <Card title="معلومات التواصل الاجتماعي" icon="share">
          {details?.website ? <a href={details.website} className={styles.socialLink} target="_blank" rel="noopener noreferrer nofollow ugc">
            <VexaIcon name="external" /><span>الموقع الإلكتروني</span><bdi>{details.website}</bdi>
          </a> : <p className={styles.muted}>لم تضف روابط بعد.</p>}
          <Link className={styles.inlineLink} href="/people?edit=1">تعديل الروابط</Link>
        </Card>

        <Card title="نبذة" icon="edit">
          <p className={styles.paragraph}>{details?.bio || "لم تضف نبذة بعد."}</p>
          <Link className={styles.inlineLink} href="/people?edit=1">تعديل النبذة</Link>
        </Card>

        <Card title="المهارات والخدمات" icon="layers">
          {skills.length ? <ul className={styles.skills}>{skills.map(skill => <li key={skill}>{skill}</li>)}</ul>
            : <p className={styles.muted}>لم تضف مهارات أو خدمات بعد.</p>}
          <Link className={styles.inlineLink} href="/people?edit=1">إضافة مهارة أو خدمة</Link>
        </Card>

        <Card title="المؤهلات والشهادات" icon="graduate">
          {profile?.qualification && <div className={styles.entry}><VexaIcon name="graduate" /><strong>{profile.qualification}</strong></div>}
          {details?.credentials && <p className={styles.paragraph}>{details.credentials}</p>}
          <Entries items={certificates} />
          {!profile?.qualification && !details?.credentials && !certificates.length && <p className={styles.muted}>لم تضف مؤهلات أو شهادات بعد.</p>}
          <div className={styles.actions}>
            <button type="button" className={styles.inlineLink} onClick={editWork}>تعديل المؤهل</button>
            <Link className={styles.inlineLink} href="/career">إدارة الشهادات</Link>
          </div>
        </Card>

        <Card title="الخبرة المهنية" icon="bag">
          {profile?.experience && <p>سنوات الخبرة · {profile.experience}</p>}
          {profile?.workType && <p>نوع العمل المفضل · {profile.workType}</p>}
          {details?.experience && <p className={styles.paragraph}>{details.experience}</p>}
          <Entries items={experience} />
          {!profile?.experience && !details?.experience && !experience.length && <p className={styles.muted}>لم تضف خبرات بعد.</p>}
          <div className={styles.actions}>
            <Link className={styles.inlineLink} href="/career">إدارة الخبرات</Link>
            <Link className={styles.inlineLink} href="/people?edit=1">تعديل وصف الخبرة</Link>
          </div>
        </Card>

        <Card title="طلبات التوظيف" icon="document">
          <div className={styles.actions}>
            {[["الطلبات", applications?.length], ["المقابلات", applications?.filter(item => item.status === "interview").length], ["المقبولة", applications?.filter(item => item.status === "accepted").length]].map(([label, value]) =>
              <Link className="vexa-ui-button" href="/applications" key={label}>{label} <strong>{value ?? "—"}</strong></Link>)}
            <Link className={styles.inlineLink} href="/saved-jobs">الوظائف المحفوظة</Link>
          </div>
          <small>الطلبات التجريبية لا تصل إلى الشركات.</small>
        </Card>

        <Card title="خدماتي" icon="tools">
          <div className={styles.actions}>
            {[["/people?id=" + accountId, "ملفي العام"], ["/career", "مسيرتي"], ["/salary", "المرتب والمصروفات"], ["/learn", "التعليم"],
              ["/vexa-ai", "المساعد الذكي"], ["/chat", "المحادثات"], ["/connect", "شبكة التواصل والخصوصية"], ["/settings", "الأمان والتوثيق"]].map(([path, label]) =>
              <Link className={styles.inlineLink} href={path} key={path}>{label}</Link>)}
          </div>
        </Card>

        <details ref={work} id="profile-work" className={styles.workDetails}>
          <summary className={styles.inlineLink}><VexaIcon name="edit" /> تعديل بيانات العمل والبيانات الشخصية</summary>
          <WorkDetails account={account} onSave={onSave} />
        </details>
      </div>
    </>
  );
}

export default function ProfilePage() {
  const [account, setAccount] = useState<Account | null>(null);
  const [state, setState] = useState<"loading" | "guest" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/me", { cache: "no-store", signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) { setState("guest"); return; }
        if (!response.ok) throw new Error();
        const { user } = await response.json();
        if (controller.signal.aborted) return;
        if (user?.role === "EMPLOYER") { window.location.replace("/company/dashboard"); return; }
        if (user?.role === "ADMIN") { window.location.replace("/admin/dashboard"); return; }
        if (user?.role !== "JOB_SEEKER") throw new Error();
        setAccount(user);
        syncPreferences(user);
      } catch { if (!controller.signal.aborted) setState("error"); }
    }
    void load();
    return () => controller.abort();
  }, []);

  return <main dir="rtl" className={styles.page}>
    {account ? <ProfileDashboard key={account.id} account={account} onSave={setAccount} /> : <div className={styles.card}>
      {state === "loading" && <p role="status">جاري تحميل ملفك الشخصي...</p>}
      {state === "guest" && <Link href="/login" className="vexa-ui-primary">سجل الدخول لعرض ملفك</Link>}
      {state === "error" && <button type="button" className="vexa-ui-button" onClick={() => window.location.reload()}>تعذر التحميل، أعد المحاولة</button>}
    </div>}
  </main>;
}
