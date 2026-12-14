"use client";

import { useCurrentTime } from "../../lib/hooks/useCurrentTime";
import Link from "next/link";
import VexaAvatar from "../../components/VexaAvatar";
import VexaIcon from "../../components/VexaIcon";
import VexaPageBanner from "../../components/VexaPageBanner";
import {listenChat} from "../../lib/chat-realtime";
import { useEffect, useRef, useState, type FormEvent } from "react";

type Item = { peerId?:string|null;seekerId:string;jobId:number;title:string;status:string;name:string;conversationId:string|null;last:string;updatedAt:string;unread:number };
type Message = {id:string;senderId:string;text:string;createdAt:string;readAt:string|null;deliveredAt:string|null};
type Detail = {peerId?:string;actorId:string;id:string;name:string;title:string;canSend:boolean;blockedByMe:boolean;lastSeen:string|null;messages:Message[];hasMore:boolean};
const errors:Record<string,string>={CHAT_CLOSED:"المحادثة غير متاحة للإرسال حاليًا.",RATE_LIMIT:"وصلت لحد الرسائل. حاول لاحقًا.",NOT_FOUND:"المحادثة غير متاحة.",FORBIDDEN:"لا تملك الصلاحية أو لم يكتمل توثيق النشاط.",UNAUTHENTICATED:"سجّل الدخول مرة أخرى.",ACCOUNT_CHANGED:"تم تغيير الحساب. حدّث الصفحة.",RETRY:"حدث تحديث متزامن. حاول مرة أخرى.",INVALID_DATA:"راجع البيانات المدخلة."};
const btn = "vexa-ui-button";
const format=(date:string)=>new Date(date).toLocaleString("ar-EG",{timeZone:"Africa/Cairo",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
const formatDay=(date:string)=>new Date(date).toLocaleDateString("ar-EG",{timeZone:"Africa/Cairo",day:"numeric",month:"long",year:"numeric"});
function merge(a:Message[],b:Message[]){return [...new Map([...a,...b].map(m=>[m.id,m])).values()].sort((x,y)=>x.createdAt.localeCompare(y.createdAt)||x.id.localeCompare(y.id));}
async function command(body:object,signal?:AbortSignal){const r=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal});const data=await r.json();if(!r.ok)throw new Error(errors[data.message]??"تعذر تنفيذ العملية.");return data;}
export default function ChatPage(){
 const now = useCurrentTime();
  const [items,setItems]=useState<Item[]>([]);const [actorId,setActorId]=useState("");const [state,setState]=useState("loading");const [search,setSearch]=useState("");const [onlyUnread,setOnlyUnread]=useState(false);
  const [selected,setSelected]=useState<string|null>(null);const [detail,setDetail]=useState<Detail|null>(null);const [older,setOlder]=useState<Message[]>([]);const [more,setMore]=useState<boolean|null>(null);const [draft,setDraft]=useState("");const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [reload,setReload]=useState(0);
  const [connected,setConnected]=useState(false);const [syncError,setSyncError]=useState(false);const [presence,setPresence]=useState(false);const [typing,setTyping]=useState("");const typingSent=useRef(0);
  const owner=useRef("");const selection=useRef<string|null>(null);const pending=useRef<{id:string;text:string;clientId:string}|null>(null);const bottom=useRef<HTMLDivElement|null>(null);const lastMessage=useRef("");
  useEffect(()=>{const controller=new AbortController();let timer:ReturnType<typeof setTimeout>;let running=false;let queued=false;let live=false;let typingTimer:ReturnType<typeof setTimeout>;const signal=controller.signal;
    function clear(next:string){owner.current="";selection.current=null;pending.current=null;setActorId("");setItems([]);setSelected(null);setDetail(null);setOlder([]);setMore(null);setDraft("");setSyncError(false);setState(next);}
    async function tick(){if(signal.aborted)return;if(running){queued=true;return;}clearTimeout(timer);running=true;try{
      const r=await fetch("/api/chat",{cache:"no-store",signal});if(signal.aborted)return;if(r.status===401||r.status===403){clear(r.status===401?"guest":"forbidden");return;}if(!r.ok)throw new Error();
      const data=await r.json() as {actorId:string;items:Item[];presenceVisible:boolean};if(signal.aborted)return;if(!data.actorId||!Array.isArray(data.items))throw new Error();
      if(owner.current&&owner.current!==data.actorId){clear("loading");setNotice("تم تغيير الحساب.");setReload(n=>n+1);return;}
      owner.current=data.actorId;setActorId(data.actorId);setItems(data.items);setPresence(data.presenceVisible);setState("ready");
      if(selected){const d=await fetch(`/api/chat?id=${encodeURIComponent(selected)}`,{cache:"no-store",signal});if(signal.aborted)return;
        if(d.status===401||d.status===403){clear(d.status===401?"guest":"forbidden");return;}
        if(d.status===404){selection.current=null;setSelected(null);setDetail(null);setOlder([]);setMore(null);setDraft("");setNotice("لم تعد المحادثة متاحة.");return;}
        if(!d.ok)throw new Error();const value=await d.json() as Detail;if(signal.aborted||selection.current!==selected||value.actorId!==owner.current)return;
        setDetail(value);
        const undelivered=value.messages.filter(m=>m.senderId!==value.actorId&&!m.deliveredAt).map(m=>m.id);
        if(undelivered.length&&document.visibilityState!=="visible")try{await command({action:"delivered",actorId:value.actorId,conversationId:selected,ids:undelivered},signal);}catch{}
        const unread=value.messages.filter(m=>m.senderId!==value.actorId&&!m.readAt).map(m=>m.id);
        if(unread.length&&document.visibilityState==="visible")try{await command({action:"read",actorId:value.actorId,conversationId:selected,ids:unread},signal);}catch{/* Retry during the next refresh. */}
      }
      setSyncError(false);
    }catch{if(!signal.aborted){if(owner.current)setSyncError(true);else setState("error");}}finally{running=false;if(!signal.aborted){const next=queued?0:live?20000:3000;queued=false;timer=setTimeout(()=>void tick(),next);}}}
    const off=listenChat(e=>{if(e.kind==="typing"){if(e.id===selection.current){setTyping(e.id);clearTimeout(typingTimer);typingTimer=setTimeout(()=>setTyping(""),5000);}return;}if(e.kind==="connected"||e.kind==="offline"){live=e.kind==="connected";setConnected(live);}void tick();});
    function focus(){if(document.visibilityState==="visible")void tick();}document.addEventListener("visibilitychange",focus);window.addEventListener("focus",focus);
    void tick();return()=>{controller.abort();clearTimeout(timer);clearTimeout(typingTimer);off();document.removeEventListener("visibilitychange",focus);window.removeEventListener("focus",focus);};
  },[selected,reload]);
  const active=detail?.id===selected?detail:null;
  const messages=active?merge(older,active.messages):[];const latest=messages.at(-1)?.id??"";
  useEffect(()=>{if(latest&&latest!==lastMessage.current){lastMessage.current=latest;bottom.current?.scrollIntoView({block:"nearest"});}},[latest]);
  function choose(id:string){if(selection.current===id)return;selection.current=id;setSelected(id);setDetail(null);setOlder([]);setMore(null);setDraft("");setTyping("");typingSent.current=0;pending.current=null;lastMessage.current="";}
  async function open(item:Item){if(busy||!actorId)return;setBusy(true);setNotice("");try{if(item.conversationId){choose(item.conversationId);return;}const data=await command({action:"open",actorId,seekerId:item.seekerId,jobId:item.jobId});if(owner.current===actorId)choose(data.id);}catch(e){setNotice(e instanceof Error?e.message:"تعذر فتح المحادثة.");}finally{setBusy(false);}}
  async function act(action:"send"|"block"|"unblock"|"report",reason?:string){if(!active||busy||!actorId)return;const id=active.id;setBusy(true);setNotice("");try{
    if(action==="send"){
      const text=draft.trim();if(!text||!active.canSend)return;
      if(pending.current?.id!==id||pending.current.text!==text)pending.current={id,text,clientId:crypto.randomUUID()};
      await command({action,actorId,conversationId:id,text,clientId:pending.current.clientId});
      if(selection.current===id&&owner.current===actorId){setDraft("");pending.current=null;}
    }else{await command({action,actorId,conversationId:id,...(action==="report"?{reason}:{})});if(action==="report")setNotice("تم تسجيل البلاغ للمراجعة.");}
    setReload(n=>n+1);
  }catch(e){setNotice(e instanceof Error?e.message:"تعذر تنفيذ العملية.");}finally{setBusy(false);}}
  async function loadOlder(){if(!active||!messages[0]||busy)return;const id=active.id;setBusy(true);try{const r=await fetch(`/api/chat?id=${encodeURIComponent(id)}&before=${encodeURIComponent(messages[0].id)}`,{cache:"no-store"});if(!r.ok)throw new Error();const d=await r.json() as Detail;if(selection.current!==id||d.actorId!==owner.current)return;setOlder(old=>merge(d.messages,old));setMore(d.hasMore);const unread=d.messages.filter(m=>m.senderId!==d.actorId&&!m.readAt).map(m=>m.id);if(unread.length&&document.visibilityState==="visible")await command({action:"read",actorId:d.actorId,conversationId:id,ids:unread});}catch{setNotice("تعذر تحميل الرسائل السابقة.");}finally{setBusy(false);}}
  function typeDraft(value:string){setDraft(value);if(!active?.canSend||!actorId||!value.trim()||Date.now()-typingSent.current<2500)return;typingSent.current=Date.now();void command({action:"typing",actorId,conversationId:active.id}).catch(()=>{});}
  async function togglePresence(){if(!actorId||busy)return;setBusy(true);try{await command({action:"presence",actorId,visible:!presence});setPresence(!presence);setReload(n=>n+1);}catch(e){setNotice(e instanceof Error?e.message:"تعذر تحديث الخصوصية.");}finally{setBusy(false);}}
  function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();void act("send");}
  const unreadCount=items.reduce((sum,i)=>sum+i.unread,0);
  const shown=items.filter(i=>!onlyUnread||i.unread>0).filter(i=>(i.name+" "+i.title+" "+i.last).toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  function closeConversation(){selection.current=null;setSelected(null);setDetail(null);setOlder([]);setMore(null);setDraft("");setTyping("");typingSent.current=0;pending.current=null;lastMessage.current="";}
  return <main dir="rtl" className="vexa-page vexa-chat-page">
    <section className="w-full min-w-0 space-y-3">
      <VexaPageBanner kind="chat" title="المحادثات" description="تابع محادثاتك مع أصحاب الأعمال والمرتبطة بطلبات التوظيف."/>
      {state==="ready"&&<div className="vexa-chat-status">
        <span role="status" className="vexa-ui-badge">
          <span aria-hidden="true" className={"h-2 w-2 rounded-full "+(connected&&!syncError?"bg-emerald-600":"bg-amber-500")}/>
          {syncError?"تعذر التحديث مؤقتًا":connected?"متصل لحظيًا":"تحديث تلقائي"}
        </span>
        {syncError&&<button type="button" className={btn} onClick={()=>setReload(n=>n+1)}>إعادة المحاولة</button>}
        <button type="button" disabled={busy} onClick={()=>void togglePresence()} className={btn} aria-pressed={presence}>آخر ظهور: {presence?"ظاهر":"مخفي"}</button>
      </div>}
      {notice&&<p role="status" className="rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">{notice}</p>}
      {state!=="ready"?<div className="vexa-ui-panel vexa-ui-empty">
        {state==="loading"?<p role="status">جاري تحميل المحادثات...</p>:state==="guest"?<Link href="/login?next=/chat" className={btn}>سجّل الدخول لاستخدام المحادثات</Link>:state==="forbidden"?<p>المحادثات متاحة للباحثين وأصحاب الأعمال الموثقين وفق شروط التواصل.</p>:<button type="button" className={btn} onClick={()=>{setState("loading");setReload(n=>n+1);}}>تعذر الاتصال — إعادة المحاولة</button>}
      </div>:<div className="vexa-chat-grid vexa-chat-panel">
        <aside className={`${selected?"hidden lg:flex":"flex"} vexa-chat-list min-w-0 flex-col`}>
          <div className="space-y-4 border-b border-slate-100 p-4">
            <div className="flex items-center justify-between"><h2 className="font-bold">المحادثات <span className="ms-1 text-xs font-normal text-slate-500">({items.length})</span></h2>{unreadCount>0&&<span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700">{unreadCount} غير مقروءة</span>}</div>
            <div className="vexa-ui-search"><VexaIcon name="search" width={18} height={18}/><input type="search" aria-label="البحث في المحادثات" value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث في المحادثات"/></div>
            <div className="grid grid-cols-2 gap-2" aria-label="تصفية المحادثات"><button type="button" aria-pressed={!onlyUnread} onClick={()=>setOnlyUnread(false)} className={btn}>الكل</button><button type="button" aria-pressed={onlyUnread} onClick={()=>setOnlyUnread(true)} className={btn}>غير المقروءة</button></div>
          </div>
          <div className="vexa-chat-list-scroll min-h-0 overflow-y-auto p-2">
          {shown.length===0?<div className="vexa-ui-empty vexa-ui-empty-compact m-2 text-sm">{items.length===0?"ستظهر هنا طلبات التوظيف المؤهلة للتواصل.":"لا توجد محادثات مطابقة."}{items.length===0&&<Link href="/jobs" className={btn+" mt-3"}>تصفح الوظائف</Link>}</div>:shown.map(i=><button type="button" disabled={busy} key={`${i.seekerId}:${i.jobId}`} onClick={()=>void open(i)} aria-pressed={!!selected&&selected===i.conversationId} className="vexa-chat-row vexa-hover">
            <VexaAvatar name={i.name} userId={i.peerId}/>
            <span className="min-w-0 flex-1">
             <span className="flex items-center gap-2"><span className="flex-1 truncate text-sm font-medium">{i.name}</span>{i.updatedAt&&<time dateTime={i.updatedAt} className="vexa-hover-text vexa-chat-time">{format(i.updatedAt)}</time>}</span>
             <span className="vexa-hover-text block truncate text-xs text-slate-600">{i.title}</span>
             <span className="mt-1 flex items-center gap-2"><span className="vexa-hover-text flex-1 truncate text-xs text-slate-600">{i.last||"بدء محادثة"}</span>{i.unread>0&&<span aria-label={i.unread+" غير مقروءة"} className="vexa-chat-unread">{i.unread}</span>}</span>
            </span>
          </button>)}
          </div>
        </aside>
        <section className={`${selected?"flex":"hidden lg:flex"} vexa-chat-conversation min-w-0 flex-col bg-white`} aria-label="الرسائل">
          {!selected?<div className="m-auto max-w-sm p-8 text-center"><div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M20 11.5a8 8 0 0 1-8 8c-1.3 0-2.5-.3-3.6-.8L4 20l1.3-4.4A8 8 0 1 1 20 11.5Z"/><path d="M8 11h8M8 14h5"/></svg></div><h2 className="font-bold">رسائلك في مكان واحد</h2><p className="mt-2 text-sm leading-7 text-slate-500">اختر محادثة من القائمة لمتابعة التواصل بشأن الوظيفة.</p></div>:<>
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-3 sm:p-4">
              <div className="flex min-w-0 items-center gap-3"><button type="button" className={btn+" lg:hidden"} onClick={closeConversation} disabled={busy}>رجوع</button>{active&&<><VexaAvatar name={active.name} userId={active.peerId}/><div className="min-w-0"><h2 className="truncate font-bold">{active.name}</h2><p className="truncate text-xs text-slate-500">{active.title}</p>{active.canSend&&typing===active.id?<p className="mt-1 text-xs text-blue-600">جاري الكتابة...</p>:active.lastSeen&&<p className="mt-1 text-xs text-slate-500">{now-new Date(active.lastSeen).getTime()<55000?"نشط مؤخرًا":`آخر ظهور ${format(active.lastSeen)}`}</p>}</div></>}</div>
              {active&&<div className="flex flex-wrap gap-2"><button type="button" disabled={busy} className={btn} onClick={()=>{if(active.blockedByMe||window.confirm("حظر التواصل مع هذا الحساب في كل المحادثات؟"))void act(active.blockedByMe?"unblock":"block");}}>{active.blockedByMe?"إلغاء الحظر":"حظر"}</button><button type="button" disabled={busy} className={btn+" text-red-700"} onClick={()=>{const reason=window.prompt("سبب الإبلاغ (5–500 حرف)");if(reason&&reason.trim().length>=5&&reason.length<=500)void act("report",reason.trim());}}>إبلاغ</button></div>}
            </header>
            {!active?<p role="status" className="m-auto p-8 text-sm text-slate-500">{syncError?"تعذر تحميل المحادثة مؤقتًا.":"جاري تحميل المحادثة..."}</p>:<>
            <div className="vexa-chat-messages min-h-0 flex-1 space-y-3 overflow-y-auto p-3 sm:p-4">
              {(more??active.hasMore)&&<button type="button" disabled={busy} className={btn+" mx-auto block bg-white"} onClick={()=>void loadOlder()}>عرض رسائل أقدم</button>}
              {messages.length===0&&<p className="py-6 text-center text-sm text-slate-500">ابدأ محادثة بشأن الوظيفة.</p>}
              {messages.map((m,index)=><div key={m.id}>{(index===0||formatDay(m.createdAt)!==formatDay(messages[index-1].createdAt))&&<p className="mx-auto mb-4 w-fit rounded-full bg-slate-200/60 px-3 py-1 text-[11px] text-slate-600">{formatDay(m.createdAt)}</p>}<div className={`flex ${m.senderId===actorId?"justify-start":"justify-end"}`}><div className={"vexa-chat-bubble "+(m.senderId===actorId?"vexa-chat-bubble-out":"vexa-chat-bubble-in")}><p dir="auto">{m.text}</p><p className="vexa-chat-receipt">{format(m.createdAt)} {m.senderId===actorId?(m.readAt?" · تمت القراءة ✓✓":m.deliveredAt?" · تم الاستلام ✓✓":" · تم الإرسال ✓"):""}</p></div></div></div>)}
              <div ref={bottom}/>
            </div>
            {!active.canSend?<p className="border-t border-slate-200 p-4 text-sm text-slate-600">الإرسال غير متاح بسبب حالة الطلب أو الحظر.</p>:<form onSubmit={submit} className="space-y-2 border-t border-slate-100 bg-white p-3 sm:p-4"><div className="flex items-end gap-2"><textarea aria-label="اكتب رسالة" rows={2} maxLength={2000} value={draft} disabled={busy} onChange={e=>typeDraft(e.target.value)} placeholder="اكتب رسالتك هنا..." className="vexa-ui-field min-w-0 flex-1 resize-y"/><button type="submit" disabled={busy||!draft.trim()} className="vexa-ui-primary min-h-12"><VexaIcon name="send" width={19} height={19}/>إرسال</button></div><p className="text-end text-[11px] text-slate-400">{draft.length}/2000</p></form>}
            </>}
          </>}
        </section>
      </div>}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs leading-6 text-slate-500"><p>لأمانك، لا ترسل أموالًا أو كلمات مرور أو مستندات هوية عبر الدردشة.</p></div>
    </section>
  </main>;
}
