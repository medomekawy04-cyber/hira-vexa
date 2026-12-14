"use client";
import Link from "next/link";
import VexaAvatar from "./VexaAvatar";
import VexaIcon from "./VexaIcon";
import { fetchStories, storyLoadStatus } from "../lib/story-request";
import {useEffect,useId,useRef,useState} from "react";

export function VexaReportButton({ disabled, onReport, onOpen }: {
  disabled?: boolean;
  onReport: (reason: string) => void;
  onOpen?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const title = useId();

  return (
    <>
      <button type="button" className="vexa-ui-button" disabled={disabled} onClick={() => {
        form.current?.reset();
        form.current?.querySelector("textarea")?.setCustomValidity("");
        dialog.current?.showModal();
        onOpen?.();
      }}>إبلاغ</button>
      <dialog ref={dialog} aria-labelledby={title} className="vexa-report-dialog">
        <form ref={form} className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          const field = event.currentTarget.elements.namedItem("reason") as HTMLTextAreaElement;
          const reason = field.value.trim();
          if (reason.length < 5) {
            field.setCustomValidity("اكتب سبب الإبلاغ في خمسة أحرف على الأقل.");
            field.reportValidity();
            return;
          }
          dialog.current?.close();
          onReport(reason);
        }}>
          <div className="flex items-center gap-3 border-b border-slate-200/80 pb-4">
            <span className="vexa-icon-tile size-10"><VexaIcon name="shield" width={20} height={20} /></span>
            <h2 id={title} className="text-lg font-bold text-slate-900">الإبلاغ عن المحتوى</h2>
          </div>
          <label className="block text-sm">
            سبب الإبلاغ
            <textarea name="reason" rows={3} required minLength={5} maxLength={500} className="vexa-ui-field mt-2" onChange={(event) => event.currentTarget.setCustomValidity("")} />
          </label>
          <div className="flex flex-wrap gap-2 border-t border-slate-200/80 pt-4">
            <button type="submit" className="vexa-ui-primary" disabled={disabled}>إرسال البلاغ</button>
            <button type="button" className="vexa-ui-button" onClick={() => dialog.current?.close()}>إلغاء</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

type Glyph="heart"|"comment"|"share"|"save"|"plus";
const paths:Record<Glyph,string>={heart:"M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z",comment:"M21 11.5a9 9 0 0 1-9 9 9.3 9.3 0 0 1-4-.9L3 21l1.4-5a9 9 0 1 1 16.6-4.5Z",share:"M12 16V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2",save:"M6 3h12v18l-6-4-6 4z",plus:"M12 5v14M5 12h14"};
export function SocialIcon({name,filled=false}:{name:Glyph;filled?:boolean}){return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill={filled?"currentColor":"none"} stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;}
export function SocialAction({icon,label,pressed,disabled,onClick}:{icon:Glyph;label:string;pressed?:boolean;disabled?:boolean;onClick:()=>void}){return <button type="button" title={label} aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick} className="vexa-ui-button vexa-social-action"><SocialIcon name={icon} filled={!!pressed&&(icon==="heart"||icon==="save")}/><span className="sr-only">{label}</span></button>;}
export async function shareSocial(path:"/feed"|"/stories",id:string){const url=new URL(path,window.location.origin);url.searchParams.set("id",id);if(navigator.share){try{await navigator.share({url:url.toString()});return "تمت المشاركة. المشاهدة حسب الصلاحيات.";}catch(e){if(e instanceof Error&&e.name==="AbortError")return "";}}try{await navigator.clipboard.writeText(url.toString());return "تم نسخ الرابط. المشاهدة حسب الصلاحيات.";}catch{window.prompt("انسخ الرابط (المشاهدة حسب الصلاحيات)",url.toString());return "";}}
type Preview = { id: string; authorId: string; name: string; seen: boolean; expiresAt: string };

export function StoryStrip({ actorId }: { actorId: string }) {
  const [rows, setRows] = useState<Preview[]>([]);
  const [status, setStatus] = useState("loading");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void fetchStories("?page=0", signal).then(data => {
      if (signal.aborted) return;
      if (data.me?.id !== actorId || !Array.isArray(data.items)) throw new Error();
      setRows(data.items.filter((story: Preview) => Date.parse(story.expiresAt) > Date.now()));
      setStatus("ready");
    }).catch(error => {
      if (signal.aborted) return;
      setRows([]);
      setStatus(storyLoadStatus(error));
    });
    return () => controller.abort();
  }, [actorId, version]);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") setVersion(value => value + 1);
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 30000);
    return () => { window.removeEventListener("focus", refresh); clearInterval(timer); };
  }, []);

  return (
    <section className="vexa-ui-panel">
      <header className="flex items-center justify-between gap-2">
        <h2>القصص</h2><Link href="/stories" className="vexa-ui-button">عرض الكل</Link>
      </header>
      <div className="vexa-story-strip mt-2 flex items-center gap-2 overflow-x-auto p-2">
        {status === "ready" && <>
          <Link href="/stories?create=1" className="vexa-story-item vexa-hover">
            <span className="vexa-story-ring vexa-story-ring-add"><SocialIcon name="plus" /></span>
            <span className="text-xs">إضافة قصة</span>
          </Link>
          {rows.map(story => <Link key={story.id} href={"/stories?id=" + encodeURIComponent(story.id)} className="vexa-story-item vexa-hover">
            <span className="vexa-story-ring" data-seen={story.seen}><VexaAvatar name={story.name} userId={story.authorId} own={story.authorId === actorId} /></span>
            <span className="truncate text-xs">{story.authorId === actorId ? "قصتي" : story.name}</span>
          </Link>)}
          {!rows.length && <p className="vexa-ui-empty vexa-ui-empty-compact">لا توجد قصص نشطة.</p>}
        </>}
        {status === "loading" && <p role="status" className="text-sm text-slate-600">جاري تحميل القصص...</p>}
        {status === "guest" && <Link href="/login?next=/feed" className="vexa-ui-button">سجل الدخول لرؤية القصص</Link>}
        {status === "forbidden" && <p role="status" className="text-sm text-slate-600">القصص متاحة للباحثين وأصحاب الأعمال الموثقين.</p>}
        {status === "error" && <div className="flex flex-wrap items-center gap-3"><p role="alert" className="text-sm">تعذر تحميل القصص.</p><button type="button" className="vexa-ui-button" onClick={() => { setStatus("loading"); setVersion(value => value + 1); }}>إعادة المحاولة</button></div>}
      </div>
    </section>
  );
}
