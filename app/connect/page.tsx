"use client";

import VexaPageBanner from "../../components/VexaPageBanner";
import Link from "next/link";
import {useSearchParams} from "next/navigation";
import {Suspense,useEffect,useState} from "react";

type Me={id:string;role:string;discoverable:boolean;privateProfile:boolean;followers:number;following:number;friends:number;requests:number};
type Person={id:string;name:string;role:string;discoverable:boolean;privateProfile:boolean;category:string|null;governorate:string|null;qualification:string|null;experience:string|null;followers:number|null;following:number|null;friends:number|null;follow:string;incoming:string;friend:string;blocked:boolean};
const tabs=[['discover','اكتشاف'],['friends','الأصدقاء'],['following','أتابعهم'],['followers','المتابعون'],['requests','الطلبات'],['blocked','المحظورون']] as const;
type Mode=typeof tabs[number][0];
const btn = "vexa-ui-button";
const primary = "vexa-ui-primary";
const errors:Record<string,string>={FORBIDDEN:"هذه الميزة للباحثين والشركات الموثقة.",UNAUTHENTICATED:"سجل الدخول أولًا.",DISCOVERY_REQUIRED:"فعّل ظهور حسابك في المجتمع أولًا. يجب أن يسمح الطرف الآخر أيضًا بالتواصل.",RATE_LIMIT:"وصلت للحد المسموح للطلبات. حاول لاحقًا.",NOT_FOUND:"هذا الحساب غير متاح.",RETRY:"حدث تحديث متزامن. حاول مرة أخرى.",ACCOUNT_CHANGED:"تم تغيير الحساب. أعد تحميل الصفحة."};
function ConnectView({mode}:{mode:Mode}){
 const [me,setMe]=useState<Me|null>(null);const [people,setPeople]=useState<Person[]>([]);const [search,setSearch]=useState('');const [page,setPage]=useState(0);const [more,setMore]=useState(false);const [status,setStatus]=useState('loading');const [refresh,setRefresh]=useState(0);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState('');const [expanded,setExpanded]=useState<string|null>(null);
 useEffect(()=>{const controller=new AbortController();const timer=setTimeout(async()=>{try{const r=await fetch(`/api/connect?mode=${mode}&q=${encodeURIComponent(search)}&page=${page}`,{cache:'no-store',signal:controller.signal});if(controller.signal.aborted)return;if(!r.ok){setMe(null);setPeople([]);setStatus(r.status===401?'guest':r.status===403?'forbidden':'error');return;}const d=await r.json();if(controller.signal.aborted)return;setMe(d.me);setPeople(d.items);setMore(d.hasMore);setStatus('ready');}catch{if(!controller.signal.aborted){setMe(null);setPeople([]);setStatus('error');}}},200);return()=>{clearTimeout(timer);controller.abort();};},[mode,search,page,refresh]);
 useEffect(()=>{function refreshOnFocus(){if(document.visibilityState==='visible'){setPeople([]);setMe(null);setStatus('loading');setRefresh(n=>n+1);}}window.addEventListener('focus',refreshOnFocus);document.addEventListener('visibilitychange',refreshOnFocus);return()=>{window.removeEventListener('focus',refreshOnFocus);document.removeEventListener('visibilitychange',refreshOnFocus);};},[]);
 function reload(){setStatus('loading');setPeople([]);setRefresh(n=>n+1);}
 async function send(body:object,message:string){if(!me||busy)return;setBusy(true);setNotice('');try{const r=await fetch('/api/connect',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...body,actorId:me.id})});const d=await r.json();if(!r.ok){setNotice(errors[d.message]??'تعذر تنفيذ العملية.');if(r.status===401||d.message==='ACCOUNT_CHANGED')reload();return;}setNotice(message);reload();}catch{setNotice('تعذر الاتصال بالخادم.');}finally{setBusy(false);}}
 const act=(p:Person,action:string,message='تم تحديث العلاقة.',reason?:string)=>void send({kind:'relationship',targetId:p.id,action,...(reason?{reason}:{})},message);
 const settings=(discoverable:boolean,privateProfile:boolean)=>void send({kind:'settings',discoverable,privateProfile},'تم حفظ الخصوصية.');
 return <main dir="rtl" className="min-h-screen bg-slate-50 px-4 py-10 text-slate-900"><section className="mx-auto max-w-5xl space-y-5">
 <VexaPageBanner icon="users" title="شبكتك" description="تواصل مع الأشخاص وتابع الشركات. تحكّم في ظهور حسابك من إعدادات الخصوصية." />
 {me&&!me.discoverable&&<div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5">
  <p><strong className="block">حسابك مخفي في المجتمع</strong><span className="text-sm">فعّل الظهور ليتمكن الآخرون من العثور عليك وإرسال طلبات التواصل.</span></p>
  <button type="button" className={primary} disabled={busy||status==='loading'} onClick={()=>settings(true,me.privateProfile)}>تفعيل الظهور في المجتمع</button>
 </div>}
 {notice&&<p role="status" className="rounded-xl border border-blue-100 bg-white p-4 text-sm">{notice}</p>}
 {status==='guest'?<Link href="/login" className="text-blue-600">سجل الدخول</Link>:status==='forbidden'?<p>المجتمع متاح للباحثين وأصحاب الأعمال الموثقين.</p>:status==='error'?<button className={btn} onClick={reload}>تعذر التحميل — إعادة المحاولة</button>:<>
 {me&&<><div className="grid grid-cols-3 gap-3">{[[me.followers,'متابع'],[me.following,'تتابعهم'],[me.friends,'صديق']].map(([n,label])=><div key={label} className="rounded-2xl border border-slate-200 bg-white p-5 text-center"><p className="text-2xl font-bold text-blue-600">{n}</p><p className="text-sm text-slate-500">{label}</p></div>)}</div>
 <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"><h2 className="font-bold">خصوصية حسابك</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={me.discoverable} disabled={busy||status==='loading'} onChange={e=>settings(e.target.checked,me.privateProfile)}/> إظهار حسابي في البحث والاقتراحات والسماح بطلبات جديدة</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={me.privateProfile} disabled={busy||status==='loading'} onChange={e=>settings(me.discoverable,e.target.checked)}/> حساب خاص — تفاصيل الملف للمتابعين المقبولين والأصدقاء فقط</label><p className="text-xs text-slate-500">الاسم يظهر للحسابات المسموح لها باكتشافك. إيقاف الظهور لا يلغي العلاقات الحالية. البريد والهاتف والراتب لا تظهر هنا.</p></div></>}
 <div className="rounded-2xl border border-slate-200 bg-white p-4"><div className="flex flex-wrap gap-2">{tabs.map(([key,label])=><Link key={key} href={key==='discover'?'/connect':`/connect?mode=${key}`} scroll={false} aria-current={mode===key?'page':undefined} className={mode===key?primary:btn}>{label}{key==='requests'&&me&&me.requests>0?` (${me.requests})`:''}</Link>)}</div><input aria-label="بحث" value={search} onChange={e=>{setSearch(e.target.value);setPage(0);setPeople([]);setStatus('loading');}} placeholder="ابحث بالاسم أو المجال..." className="vexa-ui-field mt-4"/></div>
 {status==='loading'?<p role="status">جاري تحميل الحسابات...</p>:people.length===0?<p className="vexa-ui-empty">لا توجد نتائج. تظهر هنا الحسابات التي تسمح بالاكتشاف أو العلاقات الحالية.</p>:<div className="grid gap-4 sm:grid-cols-2">{people.map(p=><article key={p.id} className="vexa-person-card"><div className="flex items-center gap-3"><div className="vexa-person-initial">{p.name.charAt(0)}</div><div className="min-w-0"><h2 className="break-words font-bold">{p.name}</h2><p className="text-xs text-slate-500">{p.role==='EMPLOYER'?'نشاط موثق':p.privateProfile?'حساب خاص':'باحث عن عمل'}</p></div></div>
 {p.category&&<p className="text-sm text-slate-600">{p.category}{p.governorate?` · ${p.governorate}`:''}</p>}
 {p.followers!==null&&<p className="text-xs text-slate-500">{p.followers} متابع · {p.following} يتابع · {p.friends} صديق</p>}
 {expanded===p.id&&<div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{p.followers===null?'تفاصيل الملف غير متاحة حسب الخصوصية.':<><p>المجال: {p.category||'غير محدد'}</p><p>المحافظة: {p.governorate||'غير محددة'}</p>{p.role==='JOB_SEEKER'&&<><p>المؤهل: {p.qualification||'غير محدد'}</p><p>الخبرة: {p.experience||'غير محددة'}</p></>}</>}</div>}
 <div className="vexa-person-actions flex flex-wrap gap-2">{p.blocked?<button className={btn} disabled={busy} onClick={()=>act(p,'unblock')}>إلغاء الحظر</button>:<>
 <button className={btn} onClick={()=>setExpanded(expanded===p.id?null:p.id)}>{expanded===p.id?'إخفاء الملف':'عرض الملف'}</button>
 <Link href={`/people?id=${encodeURIComponent(p.id)}`} className={btn}>البروفايل الكامل</Link>
 {p.follow==='none'?<button className={primary} disabled={busy||!me?.discoverable||!p.discoverable} onClick={()=>act(p,'follow',p.privateProfile?'تم إرسال طلب المتابعة.':'تمت المتابعة.')}>متابعة</button>:<button className={btn} disabled={busy} onClick={()=>act(p,'unfollow')}>{p.follow==='pending'?'إلغاء طلب المتابعة':'إلغاء المتابعة'}</button>}
 {p.incoming==='pending'&&<><button className={primary} disabled={busy} onClick={()=>act(p,'acceptFollow')}>قبول متابعة</button><button className={btn} disabled={busy} onClick={()=>act(p,'rejectFollow')}>رفض متابعة</button></>}
 {p.incoming==='accepted'&&<button className={btn} disabled={busy} onClick={()=>act(p,'removeFollower')}>إزالة متابع</button>}
 {me?.role==='JOB_SEEKER'&&p.role==='JOB_SEEKER'&&(p.friend==='none'?<button className={btn} disabled={busy||!me.discoverable||!p.discoverable} onClick={()=>act(p,'friend','تم إرسال طلب الصداقة.')}>إضافة صديق</button>:p.friend==='incoming'?<><button className={primary} disabled={busy} onClick={()=>act(p,'acceptFriend')}>قبول الصداقة</button><button className={btn} disabled={busy} onClick={()=>act(p,'rejectFriend')}>رفض</button></>:<button className={btn} disabled={busy} onClick={()=>{if(p.friend!=='accepted'||window.confirm('إزالة الصديق؟'))act(p,'removeFriend');}}>{p.friend==='outgoing'?'إلغاء الطلب':'إزالة الصديق'}</button>)}
 <button className={btn+' text-red-700'} disabled={busy} onClick={()=>{if(window.confirm('حظر الحساب في المجتمع والشات وإزالة العلاقات؟'))act(p,'block','تم الحظر.');}}>حظر</button><button className={btn} disabled={busy} onClick={()=>{const reason=window.prompt('سبب الإبلاغ (5–500 حرف)');if(reason&&reason.trim().length>=5&&reason.length<=500)act(p,'report','تم تسجيل البلاغ للمراجعة.',reason.trim());}}>إبلاغ</button>
 </>}</div></article>)}</div>}
 {status==='ready'&&(page>0||more)&&<div className="flex gap-2"><button className={btn} disabled={page===0||busy} onClick={()=>{setPage(n=>n-1);setPeople([]);setStatus('loading');}}>السابق</button><button className={btn} disabled={!more||busy} onClick={()=>{setPage(n=>n+1);setPeople([]);setStatus('loading');}}>التالي</button></div>}
 </>}
 </section></main>;
}

function ConnectRoute() {
 const selected = useSearchParams().get("mode");
 const mode = tabs.find(([key]) => key === selected)?.[0] ?? "discover";
 return <ConnectView key={mode} mode={mode} />;
}

export default function ConnectPage() {
 return <Suspense fallback={<p role="status" className="p-6">جاري تحميل المجتمع...</p>}><ConnectRoute /></Suspense>;
}
