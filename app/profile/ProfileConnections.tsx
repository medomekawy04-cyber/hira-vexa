"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import VexaIcon from "../../components/VexaIcon";
import VexaAvatar from "../../components/VexaAvatar";
import styles from "./profile.module.css";

const tabs = [
  { key: "friends", label: "الأصدقاء", icon: "users" },
  { key: "followers", label: "المتابعون", icon: "userPlus" },
  { key: "following", label: "يتابع", icon: "userCheck" },
] as const;
type Mode = typeof tabs[number]["key"];
type Person = { id: string; name: string; showAvatar: boolean };
type Data = { me: { id: string } & Record<Mode, number>; items: Person[]; hasMore: boolean };

export default function ProfileConnections({ userId }: { userId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [list, setList] = useState<{ mode: Mode; page: number } | null>(null);
  const [result, setResult] = useState<{ list: typeof list; data: Data | null }>();
  const mode = list?.mode ?? "friends";
  const page = list?.page ?? 0;

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/connect?mode=" + mode + "&page=" + page + "&accepted=1", {
          cache: "no-store", signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const incoming = await response.json() as Data;
        if (controller.signal.aborted) return;
        if (incoming.me.id !== userId) throw new Error();
        if (mode === "friends" && page === 0) setData(incoming);
        setResult({ list, data: incoming });
      } catch {
        if (!controller.signal.aborted) setResult({ list, data: null });
      }
    }
    void load();
    return () => controller.abort();
  }, [userId, mode, page, list]);

  const selected = tabs.find(tab => tab.key === list?.mode);
  const visible = result?.list === list ? result?.data : undefined;
  const counts = visible?.me ?? data?.me;
  const friends = data?.items.slice(0, 5) ?? [];
  return (
    <div className={styles.social}>
      <div className={styles.socialBar}>
        {tabs.map(({ key, label, icon }) => (
          <button key={key} type="button" className={styles.counter} aria-expanded={list?.mode === key} aria-controls="profile-connections"
            onClick={() => setList(list?.mode === key ? null : { mode: key, page: 0 })}>
            <VexaIcon name={icon} width={28} height={28} /><span>{label}<strong>{counts?.[key].toLocaleString("ar-EG") ?? "—"}</strong></span>
          </button>
        ))}
        <div className={styles.friends}>
          <strong>الأصدقاء{counts ? " (" + counts.friends.toLocaleString("ar-EG") + ")" : ""}</strong>
          <div className={styles.avatarRow}>
            {friends.map(person => <Link key={person.id} href={"/people?id=" + person.id} aria-label={person.name}>
              <VexaAvatar name={person.name} userId={person.showAvatar ? person.id : undefined} />
            </Link>)}
            {counts && counts.friends > friends.length && <button type="button" className={styles.moreFriends} onClick={() => setList({ mode: "friends", page: 0 })}>+{counts.friends - friends.length}</button>}
            {counts?.friends === 0 && <Link href="/connect" className={styles.inlineLink}>استكشف شبكة التواصل</Link>}
            {!counts && result?.data === null && <Link href="/connect" className={styles.inlineLink}>عرض شبكة التواصل</Link>}
          </div>
        </div>
      </div>
      {list && <section className={styles.connectionList} id="profile-connections" aria-label={selected?.label}>
        <div className={styles.actions}>
          <h2>{selected?.label}</h2>
          <button type="button" className="vexa-ui-button" onClick={() => setList(null)}>إغلاق</button>
        </div>
        {visible === undefined ? <p role="status">جاري تحميل القائمة...</p> : visible === null
          ? <button className="vexa-ui-button" onClick={() => setList({ ...list })}>تعذر تحميل القائمة، أعد المحاولة</button>
          : visible.items.length === 0 ? <p>لا توجد حسابات في هذه القائمة.</p>
          : <ul className={styles.peopleList}>{visible.items.map(person => <li key={person.id}>
            <Link href={"/people?id=" + person.id}><VexaAvatar name={person.name} userId={person.showAvatar ? person.id : undefined} /> {person.name}</Link>
          </li>)}</ul>}
        <div className={styles.actions}>
          {page > 0 && <button type="button" className="vexa-ui-button" onClick={() => setList({ mode, page: page - 1 })}>السابق</button>}
          {visible?.hasMore && <button type="button" className="vexa-ui-button" onClick={() => setList({ mode, page: page + 1 })}>التالي</button>}
        </div>
      </section>}
    </div>
  );
}
