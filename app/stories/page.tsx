"use client";
import Link from "next/link";
import Image from "next/image";
import VexaAvatar from "../../components/VexaAvatar";
import VexaIcon from "../../components/VexaIcon";
import { PageSkeleton } from "../../components/ui/PageState";
import VexaPageBanner from "../../components/VexaPageBanner";
import { fetchStories as request, storyLoadStatus } from "../../lib/story-request";
import {useSearchParams} from "next/navigation";
import {SocialAction,VexaReportButton,shareSocial} from "../../components/VexaSocialActions";
import SponsoredJob from "../../components/SponsoredJob";
import {Suspense,useCallback,useEffect,useRef,useState,type CSSProperties,type FormEvent} from "react";
type Audience="PUBLIC"|"FRIENDS"|"CLOSE_FRIENDS"|"ONLY_ME";
type Color="BLUE"|"NAVY"|"SLATE"|"PURPLE"|"TEAL";
type Story={id:string;authorId:string;name:string;role:string;text:string;color:string;audience:Audience|null;createdAt:string;expiresAt:string;hasImage:boolean;hasVideo:boolean;seen:boolean;liked:boolean;saved:boolean;views:number|null};
type Me={id:string;role:string;socialPrivate:boolean;socialDiscoverable:boolean};
type CloseFriend={id:string;name:string;enabled:boolean};
type Viewer={id:string;name:string;liked:boolean;viewedAt:string};
const colors:Record<Color,string>={BLUE:"#2563EB",NAVY:"#0F172A",SLATE:"#475569",PURPLE:"#6D28D9",TEAL:"#115E59"};
const labels:Record<Audience,string>={PUBLIC:"الجميع حسب خصوصية الحساب",FRIENDS:"الأصدقاء",CLOSE_FRIENDS:"الأصدقاء المقربون",ONLY_ME:"أنا فقط"};
const btn="vexa-ui-button";
const blue="vexa-ui-primary";
const errors:Record<string,string>={FORBIDDEN:"الميزة متاحة للباحثين وأصحاب الأعمال الموثقين.",UNAUTHENTICATED:"سجل الدخول مرة أخرى.",NOT_FOUND:"الاستوري انتهت أو لم تعد متاحة.",ACCOUNT_CHANGED:"تم تغيير الحساب. حدّث الصفحة.",INVALID_DATA:"راجع البيانات المدخلة.",INVALID_IMAGE:"اختر صورة سليمة حتى 5 ميجابايت.",INVALID_VIDEO:"اختر فيديو MP4 مدته حتى 60 ثانية وحجمه حتى 6 ميجابايت.",RATE_LIMIT:"وصلت للحد المسموح. حاول لاحقًا.",RETRY:"حدث تحديث متزامن. حاول مرة أخرى."};
async function send(actorId:string,body:object){const r=await fetch("/api/stories",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,actorId})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(errors[d.message]||"تعذر تنفيذ العملية.");return d;}
const date=(s:string)=>new Date(s).toLocaleString("ar-EG",{timeZone:"Africa/Cairo",hour:"numeric",minute:"2-digit",day:"numeric",month:"short"});
function Composer({me,onChange}:{me:Me;onChange:()=>void}){
 const [text,setText]=useState("");const [audience,setAudience]=useState<Audience>("ONLY_ME");const [color,setColor]=useState<Color>("PURPLE");const [media,setMedia]=useState<File|null>(null);const [preview,setPreview]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const input=useRef<HTMLInputElement>(null);
 useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
 function updateMedia(file: File | null) {
  setMedia(file);
  setPreview(file ? URL.createObjectURL(file) : "");
 }
 async function submit(e:FormEvent){e.preventDefault();if(busy||(!text.trim()&&!media))return;setBusy(true);setNotice("");try{let data:string|undefined;if(media)data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("تعذر قراءة الملف."));reader.readAsDataURL(media);});await send(me.id,{action:"create",text,audience,color,...(data?(media?.type==="video/mp4"?{video:data}:{image:data}):{})});setText("");updateMedia(null);if(input.current)input.current.value="";setNotice("تم نشر الاستوري لمدة 24 ساعة.");onChange();}catch(e){setNotice(e instanceof Error?e.message:"تعذر النشر.");}finally{setBusy(false);}}
 return <form onSubmit={submit} className="vexa-ui-panel space-y-4"><h2 className="text-lg font-bold">إنشاء استوري</h2><div style={{backgroundColor:colors[color]}} className="relative mx-auto flex aspect-[9/16] max-h-[400px] w-full max-w-[230px] items-center justify-center overflow-hidden rounded-2xl p-5 text-center text-white">
 {media&&preview&&(media.type==="video/mp4"?<video src={preview} controls playsInline preload="metadata" aria-label="معاينة الفيديو" className="absolute inset-0 h-full w-full bg-black object-contain"/>:<Image fill unoptimized src={preview} alt="معاينة" className="absolute inset-0 h-full w-full object-contain"/>)}<p className={`pointer-events-none relative z-10 whitespace-pre-wrap break-words text-lg font-bold ${media&&text?"rounded-xl bg-black/65 p-2":""}`}>{text||(!media?"استوري جديدة":"")}</p></div>
 <textarea className="vexa-ui-field" rows={3} value={text} maxLength={500} disabled={busy} onChange={e=>setText(e.target.value)} placeholder="شارك فكرة أو إنجازًا..." aria-label="نص الاستوري"/><p className="text-xs text-slate-500">{text.length}/500</p><div className="flex flex-wrap gap-2">{(Object.keys(colors) as Color[]).map(c=><button key={c} type="button" disabled={busy} aria-label={`لون ${c}`} aria-pressed={color===c} style={{backgroundColor:colors[c]}} className={`h-8 w-8 rounded-full ${color===c?"ring-2 ring-blue-600 ring-offset-2":""}`} onClick={()=>setColor(c)}/>)}</div>
 <label className="block text-sm">جمهور الاستوري<select value={audience} disabled={busy} onChange={e=>setAudience(e.target.value as Audience)} className="vexa-ui-field mt-2">{(Object.keys(labels) as Audience[]).filter(a=>me.role!=="EMPLOYER"||a==="PUBLIC"||a==="ONLY_ME").map(a=><option key={a} value={a}>{labels[a]}</option>)}</select></label><p className="text-xs leading-5 text-slate-500">الحساب الخاص أو المخفي يظل للجمهور المسموح له. أصحاب الحسابات المحظورة لا يمكنهم مشاهدة الاستوري. لا تنشر مستندات أو بيانات شخصية.</p>
 <div className="flex flex-wrap items-center gap-2"><label className={btn+" cursor-pointer"}><VexaIcon name="image" width={18} height={18}/>إضافة صورة أو فيديو<input ref={input} type="file" accept="image/jpeg,image/png,image/webp,video/mp4" disabled={busy} className="sr-only" onChange={e=>{const f=e.target.files?.[0];if(!f)return;const video=f.type==="video/mp4";if(video?f.size>6*1024*1024:f.size>5*1024*1024||!["image/jpeg","image/png","image/webp"].includes(f.type)){updateMedia(null);e.target.value="";setNotice(video?errors.INVALID_VIDEO:errors.INVALID_IMAGE);return;}updateMedia(f);setNotice("");}}/></label>{media&&<button type="button" disabled={busy} className={btn} onClick={()=>{updateMedia(null);if(input.current)input.current.value="";}}>إزالة الملف</button>}<button className={blue+" mr-auto"} disabled={busy||(!text.trim()&&!media)}>{busy?"جاري النشر...":"نشر"}</button></div><p className="text-xs text-slate-500">فيديو MP4 حتى 60 ثانية و6 ميجابايت.</p>{notice&&<p role="status" className="text-sm text-blue-700">{notice}</p>}</form>;
}
function CloseFriends({me}:{me:Me}){
 const [rows,setRows]=useState<CloseFriend[]>([]);const [page,setPage]=useState(0);const [more,setMore]=useState(false);const [version,setVersion]=useState(0);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 useEffect(()=>{const c=new AbortController();void request(`?close=1&page=${page}`,c.signal).then(d=>{if(!c.signal.aborted&&d.actorId===me.id){setRows(d.items);setMore(d.hasMore);}}).catch(e=>{if(!c.signal.aborted){setRows([]);setNotice(e.message);}});return()=>c.abort();},[me.id,page,version]);
 async function toggle(r:CloseFriend){setBusy(true);setNotice("");try{await send(me.id,{action:"closeFriend",friendId:r.id,enabled:!r.enabled});setVersion(n=>n+1);}catch(e){setNotice(e instanceof Error?e.message:"تعذر التحديث.");}finally{setBusy(false);}}
 return <section className="vexa-ui-panel space-y-3"><h2 className="font-bold">الأصدقاء المقربون</h2><p className="text-xs text-slate-500">اختار من أصدقائك المقبولين. تغيير القائمة يؤثر على الاستوري النشطة أيضًا.</p>{rows.length===0&&<p className="vexa-ui-empty">لا توجد نتائج في هذه الصفحة. أضف أصدقاء من المجتمع.</p>}{rows.map(r=><label key={r.id} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 p-3 text-sm"><span>{r.name}</span><input type="checkbox" checked={r.enabled} disabled={busy} onChange={()=>void toggle(r)}/></label>)}{(page>0||more)&&<div className="flex gap-2"><button className={btn} disabled={!page||busy} onClick={()=>setPage(n=>n-1)}>السابق</button><button className={btn} disabled={!more||busy} onClick={()=>setPage(n=>n+1)}>التالي</button></div>}{notice&&<p role="status" className="text-sm">{notice}</p>}</section>;
}
function Viewers({id,me}:{id:string;me:Me}){const [rows,setRows]=useState<Viewer[]>([]);const [page,setPage]=useState(0);const [more,setMore]=useState(false);const [notice,setNotice]=useState("");useEffect(()=>{const c=new AbortController();void request(`?id=${encodeURIComponent(id)}&views=1&page=${page}`,c.signal).then(d=>{if(!c.signal.aborted&&d.actorId===me.id){setRows(d.items);setMore(d.hasMore);}}).catch(e=>{if(!c.signal.aborted){setRows([]);setNotice(e.message);}});return()=>c.abort();},[id,me.id,page]);return <section className="space-y-2 rounded-xl bg-slate-50 p-4"><h3 className="font-bold">المشاهدون</h3>{rows.length===0&&<p className="vexa-ui-empty vexa-ui-empty-compact">لا توجد مشاهدات في هذه الصفحة.</p>}{rows.map(r=><div key={r.id} className="flex justify-between gap-3 text-sm"><Link href={`/people?id=${encodeURIComponent(r.id)}`} className="text-blue-700">{r.name}{r.liked?" ♥":""}</Link><span className="text-slate-500">{date(r.viewedAt)}</span></div>)}{(page>0||more)&&<div className="flex gap-2"><button className={btn} disabled={!page} onClick={()=>setPage(n=>n-1)}>السابق</button><button className={btn} disabled={!more} onClick={()=>setPage(n=>n+1)}>التالي</button></div>}{notice&&<p role="status">{notice}</p>}</section>;}
type StoryReply={id:string;name:string;text:string;createdAt:string};
function StoryReplies({story,me}:{story:Story;me:Me}){
 const [rows,setRows]=useState<StoryReply[]>([]);const [draft,setDraft]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [page,setPage]=useState(0);const [more,setMore]=useState(false);const [version,setVersion]=useState(0);const [loading,setLoading]=useState(true);const own=story.authorId===me.id;
 useEffect(()=>{const c=new AbortController();void request(`?id=${encodeURIComponent(story.id)}&replies=1&page=${page}`,c.signal).then(d=>{if(c.signal.aborted)return;if(d.actorId!==me.id)throw new Error(errors.ACCOUNT_CHANGED);setRows(d.items);setMore(d.hasMore);setLoading(false);}).catch(e=>{if(!c.signal.aborted){setRows([]);setMore(false);setLoading(false);setNotice(e.message);}});return()=>c.abort();},[story.id,me.id,page,version]);
 async function act(body:object){if(busy)return;setBusy(true);setNotice("");try{await send(me.id,{...body,storyId:story.id});if("action" in body&&body.action==="reply"){setDraft("");setPage(0);}setVersion(v=>v+1);setNotice("تم التحديث.");}catch(e){setNotice(e instanceof Error?e.message:"تعذر التنفيذ.");}finally{setBusy(false);}}
 return <section className="space-y-3 rounded-xl border border-slate-200 bg-white p-3"><h3 className="font-bold">{own?"الردود الخاصة على الاستوري":"رد خاص لصاحب الاستوري"}</h3><p className="text-xs leading-6 text-slate-500">الرد يظهر لك ولصاحب الاستوري فقط، طالما الاستوري متاحة. لا ترسل بيانات حساسة.</p>{loading?<p role="status" className="text-sm text-slate-500">جاري التحميل...</p>:rows.length?rows.map(r=><div key={r.id} className="rounded-lg bg-slate-50 p-3"><div className="flex items-center justify-between gap-2 text-xs text-slate-500"><b>{r.name}</b><span>{date(r.createdAt)}</span><button type="button" className="vexa-ui-button text-red-700" disabled={busy} onClick={()=>{if(window.confirm("حذف الرد؟"))void act({action:"deleteReply",replyId:r.id});}}>حذف</button></div><p className="mt-2 whitespace-pre-wrap break-words text-sm">{r.text}</p></div>):<p className="vexa-ui-empty vexa-ui-empty-compact">لا توجد ردود في هذه الصفحة.</p>}{(page>0||more)&&<div className="flex gap-2"><button type="button" className={btn} disabled={busy||page===0} onClick={()=>{setLoading(true);setPage(p=>p-1);}}>السابق</button><button type="button" className={btn} disabled={busy||!more} onClick={()=>{setLoading(true);setPage(p=>p+1);}}>التالي</button></div>}{!own&&<form className="flex items-end gap-2" onSubmit={e=>{e.preventDefault();if(draft.trim())void act({action:"reply",text:draft});}}><textarea aria-label="رد خاص" className="vexa-ui-field flex-1 resize-none" rows={2} maxLength={500} value={draft} onChange={e=>setDraft(e.target.value)} placeholder="اكتب ردًا خاصًا..." disabled={busy}/><button className={blue} disabled={busy||!draft.trim()}>إرسال</button></form>}{notice&&<p role="status" className="text-xs text-slate-600">{notice}</p>}</section>;
}
function StoriesContent({ requestedId, createRequested }: { requestedId: string | null; createRequested: boolean }) {
 const [me,setMe]=useState<Me|null>(null);const [items,setItems]=useState<Story[]>([]);const [page,setPage]=useState(0);const [more,setMore]=useState(false);const [version,setVersion]=useState(0);const [status,setStatus]=useState("loading");const [notice,setNotice]=useState("");const [id,setId]=useState<string|null>(requestedId);const [savedOnly,setSavedOnly]=useState(false);const [showReplies,setShowReplies]=useState(false);const [active,setActive]=useState<Story|null>(null);const [paused,setPaused]=useState(false);const [showViews,setShowViews]=useState(false);const [showClose,setShowClose]=useState(false);const [showComposer,setShowComposer]=useState(createRequested);const [busy,setBusy]=useState(false);const [now,setNow]=useState(()=>Date.now());const [elapsed,setElapsed]=useState(0);const [videoProgress,setVideoProgress]=useState(0);const elapsedRef=useRef(0);const [visible,setVisible]=useState(true);const owner=useRef("");
 const refresh=useCallback(()=>setVersion(n=>n+1),[]);
 useEffect(()=>{const c=new AbortController();void request(`?page=${page}${savedOnly?"&saved=1":""}`,c.signal).then(d=>{if(c.signal.aborted)return;if(!d.me?.id||!Array.isArray(d.items))throw new Error("تعذر تحميل القصص.");if(owner.current&&owner.current!==d.me.id){setId(null);setActive(null);setShowViews(false);setShowClose(false);setShowComposer(false);setShowReplies(false);setSavedOnly(false);}owner.current=d.me.id;setMe(d.me);setItems(d.items);setMore(d.hasMore);setStatus("ready");}).catch(e=>{if(!c.signal.aborted){setMe(null);setItems([]);setMore(false);setActive(null);setStatus(storyLoadStatus(e));}});return()=>c.abort();},[page,version,savedOnly]);
 useEffect(()=>{function focus(){const v=document.visibilityState==="visible";setVisible(v);if(v)refresh();}document.addEventListener("visibilitychange",focus);window.addEventListener("focus",focus);const tick=setInterval(()=>setNow(Date.now()),1000);const reload=setInterval(()=>{if(document.visibilityState==="visible")refresh();},30000);return()=>{clearInterval(tick);clearInterval(reload);document.removeEventListener("visibilitychange",focus);window.removeEventListener("focus",focus);};},[refresh]);
 const meId=me?.id;
 useEffect(()=>{if(!id||!meId||!visible)return;const c=new AbortController();void request(`?id=${encodeURIComponent(id)}`,c.signal).then(async d=>{if(c.signal.aborted||d.me.id!==meId)return;const story=d.items[0] as Story|undefined;if(!story||Date.parse(story.expiresAt)<=Date.now())throw new Error(errors.NOT_FOUND);setActive(story);if(story.authorId!==meId&&!story.seen&&document.visibilityState==="visible"){try{await send(meId,{action:"view",storyId:id});if(!c.signal.aborted){setActive(v=>v?.id===id?{...v,seen:true}:v);setItems(old=>old.map(s=>s.id===id?{...s,seen:true}:s));}}catch(e){if(!c.signal.aborted)setNotice(e instanceof Error?e.message:"تعذر تسجيل المشاهدة.");}}}).catch(e=>{if(!c.signal.aborted){setActive(null);setId(null);setNotice(e.message);}});return()=>c.abort();},[id,meId,version,visible]);
 const list=items.filter(s=>Date.parse(s.expiresAt)>now);const index=list.findIndex(s=>s.id===id);const current=active?.id===id&&Date.parse(active.expiresAt)>now&&visible?active:null;
 function choose(next:string|null){if(next&&next===current?.id)return;setId(next);setActive(null);setShowViews(false);setShowReplies(false);setPaused(false);elapsedRef.current=0;setElapsed(0);setVideoProgress(0);setNotice("");}
 useEffect(() => {
  if (!active) return;
  const timer = window.setTimeout(() => {
   setId(null);
   setActive(null);
   setNotice("انتهت مدة الاستوري.");
  }, Math.max(0, Date.parse(active.expiresAt) - Date.now()));
  return () => window.clearTimeout(timer);
 }, [active]);
 const autoNext=index>=0?list[index+1]?.id??null:null;const currentId=current?.id;const isVideo=current?.hasVideo;const own=current?.authorId===meId;
 useEffect(()=>{
  if(!currentId||isVideo||paused||showViews||showReplies||busy||own||!visible||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const start=performance.now()-elapsedRef.current;
  const timer=window.setInterval(()=>{
   const next=Math.min(8000,performance.now()-start);
   elapsedRef.current=next;
   setElapsed(next);
   if(next<8000)return;
   clearInterval(timer);
   elapsedRef.current=0;
   setElapsed(0);
   setVideoProgress(0);
   setId(autoNext);
   setActive(null);
   setShowViews(false);
  },80);
  return()=>clearInterval(timer);
 },[currentId,isVideo,autoNext,paused,showViews,showReplies,busy,own,visible]);
 async function act(action:string,extra:object={}){if(!current||!me||busy)return;setBusy(true);setNotice("");try{await send(me.id,{action,storyId:current.id,...extra});if(action==="delete")choose(null);if(action==="report"){setPaused(true);setNotice("تم تسجيل البلاغ للمراجعة.");}refresh();}catch(e){setNotice(e instanceof Error?e.message:"تعذر تنفيذ العملية.");}finally{setBusy(false);}}
 return (
 <main className="vexa-page">
  <VexaPageBanner kind="stories" title="القصص" description="شارك لحظة أو إنجازًا مع جمهورك لمدة 24 ساعة."/>
  <SponsoredJob placement="STORIES"/>
  {notice && <p role="status" className="vexa-ui-panel text-sm">{notice}</p>}
  {status === "loading" && !me ? <p role="status" className="vexa-ui-panel vexa-ui-empty">جاري تحميل القصص...</p>
   : status === "guest" ? <div className="vexa-ui-panel vexa-ui-empty"><p>انتهت جلسة تسجيل الدخول.</p><Link href="/login?next=/stories" className={blue+" mt-3"}>تسجيل الدخول</Link></div>
   : status === "forbidden" ? <p role="status" className="vexa-ui-panel vexa-ui-empty">{errors.FORBIDDEN}</p>
   : status === "error" || !me ? <div className="vexa-ui-panel vexa-ui-empty"><p role="alert">تعذر تحميل القصص. حاول مرة أخرى.</p><button type="button" className={btn+" mt-3"} onClick={()=>{setStatus("loading");refresh();}}>إعادة المحاولة</button></div>
   : <>
    <section className="vexa-ui-panel space-y-3">
     <header className="flex flex-wrap items-center justify-between gap-2">
      <h2>قصص المجتمع</h2>
      <nav aria-label="تصفية القصص" className="vexa-page-tabs">
       <button type="button" className={btn} aria-pressed={!savedOnly} onClick={()=>{if(!savedOnly)return;choose(null);setPage(0);setItems([]);setStatus("loading");setSavedOnly(false);}}>الكل</button>
       <button type="button" className={btn} aria-pressed={savedOnly} onClick={()=>{if(savedOnly)return;choose(null);setPage(0);setItems([]);setStatus("loading");setSavedOnly(true);}}><VexaIcon name="bookmark" width={17} height={17}/>المحفوظة</button>
      </nav>
     </header>
     <div className="vexa-story-strip flex items-center gap-2 overflow-x-auto p-2">
      <button type="button" aria-expanded={showComposer} className="vexa-story-item vexa-hover" onClick={()=>setShowComposer(value=>!value)}>
       <span className="vexa-story-ring vexa-story-ring-add"><VexaIcon name="plus"/></span><span className="text-xs">إضافة قصة</span>
      </button>
      {list.map(story=><button key={story.id} type="button" className="vexa-story-item vexa-hover" aria-pressed={id===story.id} onClick={()=>choose(story.id)}>
       <span className="vexa-story-ring" data-seen={story.seen}><VexaAvatar name={story.name} userId={story.authorId} own={story.authorId===me.id}/></span>
       <span className="truncate text-xs">{story.authorId===me.id?"قصتي":story.name}</span>
      </button>)}
      {status === "loading" ? <p role="status" className="text-sm">جاري تحميل القصص...</p> : !list.length && <p className="vexa-ui-empty vexa-ui-empty-compact text-sm">{savedOnly?"لا توجد قصص محفوظة ومتاحة.":"لا توجد قصص نشطة."}</p>}
     </div>
     {(page>0||more)&&<div className="flex gap-2"><button type="button" className={btn} disabled={page===0} onClick={()=>{choose(null);setItems([]);setStatus("loading");setPage(n=>n-1);}}>السابق</button><button type="button" className={btn} disabled={!more} onClick={()=>{choose(null);setItems([]);setStatus("loading");setPage(n=>n+1);}}>التالي</button></div>}
    </section>
 {showComposer && <Composer key={me.id} me={me} onChange={()=>{setPage(0);refresh();}}/>}
 <div className="vexa-story-view space-y-4">{id&&!current?<p role="status" className="vexa-ui-panel vexa-ui-empty">جاري تحميل القصة...</p>:current?<section className="vexa-ui-panel vexa-story-viewer space-y-3"><div className="flex items-center justify-between gap-2"><Link className="vexa-hover vexa-text-action inline-flex items-center gap-2" href={`/people?id=${encodeURIComponent(current.authorId)}`}><VexaAvatar name={current.name} userId={current.authorId} own={own}/>{current.name}</Link><button className={btn} onClick={()=>choose(null)}>إغلاق</button></div><p className="text-xs text-slate-500">{date(current.createdAt)} · تنتهي {date(current.expiresAt)}</p><div className="vexa-story-progress" aria-hidden="true">
 {(index<0?[current]:list).map((story,position)=><span key={story.id} style={{"--story-progress": (story.id===current.id?(own?100:isVideo?videoProgress:elapsed/80):position<index?100:0)+"%"} as CSSProperties}/>)}
 </div><div style={{backgroundColor:colors[current.color as Color]||colors.BLUE}} className="relative mx-auto flex aspect-[9/16] max-h-[520px] w-full max-w-[295px] items-center justify-center overflow-hidden rounded-2xl p-5 text-center text-white">{current.hasVideo&&<video key={current.id} src={`/api/stories?id=${encodeURIComponent(current.id)}&media=video`} controls playsInline preload="metadata" aria-label="فيديو القصة" onTimeUpdate={event=>{const video=event.currentTarget;if(Number.isFinite(video.duration)&&video.duration>0)setVideoProgress(video.currentTime/video.duration*100);}} onError={()=>setNotice("تعذر تشغيل الفيديو.")} className="absolute inset-0 h-full w-full bg-black object-contain"/>}{current.hasImage&&<Image width={540} height={960} unoptimized key={current.id} src={`/api/stories?id=${encodeURIComponent(current.id)}&media=image`} alt="صورة الاستوري" onError={()=>{setActive(null);setId(null);setNotice("الصورة لم تعد متاحة.");}} className="absolute inset-0 h-full w-full object-contain"/>}<p className={`pointer-events-none relative z-10 whitespace-pre-wrap break-words text-lg font-bold ${(current.hasImage||current.hasVideo)&&current.text?"rounded-xl bg-black/65 p-2":""}`}>{current.text}</p></div><div className="flex flex-wrap gap-2"><button className={btn} disabled={index<=0} onClick={()=>choose(list[index-1].id)}>السابق</button><button className={btn} disabled={index<0||index>=list.length-1} onClick={()=>choose(list[index+1].id)}>التالي</button>{!own&&!isVideo&&<button className={btn} onClick={()=>setPaused(v=>!v)}>{paused?"استئناف":"إيقاف التنقل"}</button>}</div>
 <div className="vexa-post-actions">{!own&&<SocialAction icon="heart" label={current.liked?"إلغاء الإعجاب":"إعجاب"} pressed={current.liked} disabled={busy} onClick={()=>void act("like",{liked:!current.liked})}/>}<SocialAction icon="comment" label={own?"عرض الردود الخاصة":"إرسال رد خاص"} pressed={showReplies} onClick={()=>{setPaused(true);setShowReplies(v=>!v);}}/><SocialAction icon="share" label="مشاركة الاستوري" onClick={()=>{setPaused(true);void shareSocial("/stories",current.id).then(message=>{if(message)setNotice(message);});}}/><span className="flex-1"/><SocialAction icon="save" label={current.saved?"إلغاء الحفظ":"حفظ الاستوري"} pressed={current.saved} disabled={busy} onClick={()=>void act("save",{saved:!current.saved})}/></div>{showReplies&&<StoryReplies key={`${me.id}:${current.id}`} story={current} me={me}/>}{own?<><p className="text-sm text-slate-600">{current.views??0} مشاهدة · {current.audience?labels[current.audience]:""}</p><button className={btn} onClick={()=>setShowViews(v=>!v)}>{showViews?"إخفاء المشاهدين":"عرض المشاهدين"}</button><button className={btn+" text-red-600"} disabled={busy} onClick={()=>{if(window.confirm("حذف الاستوري نهائيًا؟"))void act("delete");}}>حذف</button>{showViews&&<Viewers key={current.id} me={me} id={current.id}/>}</>:<div className="flex gap-2"><VexaReportButton disabled={busy} onOpen={()=>setPaused(true)} onReport={reason=>void act("report",{reason})}/></div>}</section>:<p className="vexa-ui-panel vexa-ui-empty text-sm">اختر استوري من الدوائر بالأعلى لعرضها.</p>}
 {me.role==="JOB_SEEKER"&&<><button className={btn} onClick={()=>setShowClose(v=>!v)}>{showClose?"إخفاء قائمة المقربين":"إدارة الأصدقاء المقربين"}</button>{showClose&&<CloseFriends key={me.id} me={me}/>}</>}</div></>}
 </main>
 );
}
function StoriesFromUrl() {
 const params = useSearchParams();
 const requestedId = params.get("id");
 const createRequested = params.get("create") === "1";
 return <StoriesContent key={JSON.stringify([requestedId, createRequested])} requestedId={requestedId} createRequested={createRequested} />;
}

export default function StoriesPage(){return <Suspense fallback={<PageSkeleton label="جاري تحميل القصص…" />}><StoriesFromUrl/></Suspense>;}
