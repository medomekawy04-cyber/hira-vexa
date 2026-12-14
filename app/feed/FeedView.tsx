"use client";
import Link from "next/link";
import VexaAvatar from "../../components/VexaAvatar";
import VexaIcon from "../../components/VexaIcon";
import VexaPageBanner from "../../components/VexaPageBanner";
import {SocialAction,StoryStrip,VexaReportButton,shareSocial} from "../../components/VexaSocialActions";
import SponsoredJob from "../../components/SponsoredJob";
import {useSearchParams} from "next/navigation";
import {Suspense,useEffect,useState,useRef,type FormEvent} from "react";

type Audience="PUBLIC"|"FRIENDS"|"ONLY_ME";
type Reaction="LIKE"|"SUPPORT"|"CELEBRATE";
type Me={id:string;name?:string;role:string;socialDiscoverable:boolean;socialPrivate:boolean};
type Post={id:string;authorId:string;name:string;role:string;text:string;audience:Audience;createdAt:string;updatedAt:string;hasImage:boolean;reaction:Reaction|null;saved:boolean;comments:number;reactions:number;reactionCounts:{kind:Reaction;count:number}[]};
type Comment={id:string;userId:string;name:string;parentId:string|null;replyTo:string|null;text:string;createdAt:string;canDelete:boolean};
const modes=[["network","شبكتي"],["discover","اكتشف"],["saved","المحفوظات"],["mine","منشوراتي"]] as const;
type Mode=typeof modes[number][0];
const labels:Record<Audience,string>={PUBLIC:"الجميع حسب الخصوصية",FRIENDS:"الأصدقاء فقط",ONLY_ME:"أنا فقط"};
const kinds:Reaction[]=["LIKE","SUPPORT","CELEBRATE"];
const reactLabel:Record<Reaction,string>={LIKE:"إعجاب",SUPPORT:"دعم",CELEBRATE:"تهنئة"};
const btn="vexa-ui-button";
const blue="vexa-ui-primary";
const field="vexa-ui-field";
const errors:Record<string,string>={FORBIDDEN:"الميزة متاحة للباحثين وأصحاب الأعمال الموثقين.",UNAUTHENTICATED:"سجل الدخول مرة أخرى.",NOT_FOUND:"المنشور غير متاح حسب الخصوصية.",ACCOUNT_CHANGED:"تم تغيير الحساب. أعد تحميل الصفحة.",INVALID_DATA:"راجع البيانات المدخلة.",INVALID_IMAGE:"اختر صورة سليمة لا تتجاوز 5 ميجابايت.",RATE_LIMIT:"وصلت للحد المسموح. حاول لاحقًا.",RETRY:"حدث تحديث متزامن. حاول مرة أخرى."};
const date=(v:string)=>new Date(v).toLocaleString("ar-EG",{timeZone:"Africa/Cairo",day:"numeric",month:"short",hour:"numeric",minute:"2-digit"});
async function send(actorId:string,body:object){const r=await fetch("/api/feed",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,actorId})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(errors[d.message]??"تعذر تنفيذ العملية.");return d;}
function AudienceSelect({value,onChange,role}:{value:Audience;onChange:(v:Audience)=>void;role:string}){return <select aria-label="جمهور المنشور" value={value} onChange={e=>onChange(e.target.value as Audience)} className="vexa-ui-field w-auto max-w-full">{(Object.keys(labels) as Audience[]).filter(v=>role!=="EMPLOYER"||v!=="FRIENDS").map(v=><option key={v} value={v}>{labels[v]}</option>)}</select>;}
function Composer({me,onChange}:{me:Me;onChange:()=>void}){
 const [preview,setPreview]=useState("");
 const [text,setText]=useState("");const [audience,setAudience]=useState<Audience>("ONLY_ME");const [image,setImage]=useState<File|null>(null);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const input=useRef<HTMLInputElement>(null);
 useEffect(()=>()=>{ if(preview) URL.revokeObjectURL(preview); },[preview]);
 function clearImage(){
  setImage(null);
  setPreview("");
  if(input.current)input.current.value="";
 }
 async function submit(e:FormEvent){e.preventDefault();if(busy||(!text.trim()&&!image))return;setBusy(true);setNotice("");try{let data:string|undefined;if(image){data=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error("تعذر قراءة الصورة."));reader.readAsDataURL(image);});}await send(me.id,{action:"create",text,audience,...(data?{image:data}:{})});setText("");clearImage();setNotice("تم نشر المنشور.");onChange();}catch(e){setNotice(e instanceof Error?e.message:"تعذر النشر.");}finally{setBusy(false);}}
 return (
  <form onSubmit={submit} className="vexa-ui-panel vexa-feed-composer space-y-3">
   <div className="flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-3"><VexaAvatar name={me.name ?? ""} own /><h2>إنشاء منشور</h2></div>
    <AudienceSelect role={me.role} value={audience} onChange={setAudience}/>
   </div>
   <textarea aria-label="محتوى المنشور" value={text} onChange={e=>setText(e.target.value)} disabled={busy} rows={3} maxLength={3000} placeholder="بماذا تفكر اليوم؟" className={field}/>
   {preview && <figure className="vexa-feed-preview">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={preview} alt="معاينة صورة المنشور" />
    <figcaption>{image?.name}<button type="button" disabled={busy} className={btn} onClick={clearImage}>إزالة الصورة</button></figcaption>
   </figure>}
   <p className="text-xs text-slate-600"><span dir="ltr">{text.length}/3000</span> · {audience==="ONLY_ME"?"لن يرى المنشور غيرك.":audience==="FRIENDS"?"الأصدقاء المقبولون فقط.":"إذا كان حسابك خاصًا أو مخفيًا، فالمنشور يظل للمتابعين المقبولين والأصدقاء."}</p>
   <div className="vexa-post-actions">
    <label className={btn}><VexaIcon name="image" width={20} height={20}/>إضافة صورة
     <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} className="sr-only" onChange={e=>{
      const file=e.target.files?.[0];
      if(!file)return;
      if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>5*1024*1024){
       clearImage();
       setNotice("اختر JPG أو PNG أو WebP حتى 5 ميجابايت.");
       return;
      }
      setImage(file);
      setPreview(URL.createObjectURL(file));
      setNotice("");
     }} />
    </label>
    <button disabled={busy||(!text.trim()&&!image)} className={blue+" ms-auto"}><VexaIcon name="send" width={17} height={17}/>{busy?"جاري النشر...":"نشر"}</button>
   </div>
   {notice&&<p role="status" className="text-sm text-[#4e21ac]">{notice}</p>}
  </form>
 );
}
function Comments({post,me,onChange}:{post:Post;me:Me;onChange:()=>void}){
 const [comments,setComments]=useState<Comment[]>([]);const [page,setPage]=useState(0);const [more,setMore]=useState(false);const [version,setVersion]=useState(0);const [loading,setLoading]=useState(true);const [loadFailed,setLoadFailed]=useState(false);const [draft,setDraft]=useState("");const [parent,setParent]=useState<Comment|null>(null);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 useEffect(()=>{const controller=new AbortController();void(async()=>{try{const r=await fetch(`/api/feed?id=${encodeURIComponent(post.id)}&comments=1&page=${page}`,{cache:"no-store",signal:controller.signal});const d=await r.json();if(controller.signal.aborted)return;if(!r.ok||d.actorId!==me.id)throw new Error();setComments(d.items);setMore(d.hasMore);setLoadFailed(false);}catch{if(!controller.signal.aborted){setComments([]);setMore(false);setLoadFailed(true);}}finally{if(!controller.signal.aborted)setLoading(false);}})();return()=>controller.abort();},[post.id,me.id,page,version]);
 async function act(body:object){if(busy)return;setBusy(true);setNotice("");try{await send(me.id,{...body,postId:post.id});setDraft("");setParent(null);setLoading(true);setPage(0);setVersion(n=>n+1);onChange();}catch(e){setNotice(e instanceof Error?e.message:"تعذر تنفيذ العملية.");}finally{setBusy(false);}}
 return <section className="space-y-3 border-t border-slate-100 pt-4"><h3 className="font-bold">التعليقات</h3>{loading?<p role="status" className="text-sm text-slate-600">جاري تحميل التعليقات...</p>:loadFailed?<div className="flex flex-wrap items-center gap-2"><p role="alert" className="text-sm">تعذر تحميل التعليقات.</p><button type="button" className={btn} onClick={()=>{setLoading(true);setVersion(n=>n+1);}}>إعادة المحاولة</button></div>:comments.length===0?<p className="vexa-ui-empty vexa-ui-empty-compact">لا توجد تعليقات ظاهرة.</p>:comments.map(c=><div key={c.id} className={`rounded-xl bg-slate-50 p-3 ${c.parentId?"mr-6 border-r-2 border-blue-100":""}`}><div className="flex flex-wrap items-center gap-2"><VexaAvatar name={c.name} userId={c.userId} own={c.userId===me.id} className="vexa-comment-avatar"/><span className="font-medium text-sm">{c.name}</span><span className="text-xs text-slate-500">{date(c.createdAt)}</span></div>{c.replyTo&&<p className="mt-1 text-xs text-blue-600">رد على {c.replyTo}</p>}<p className="mt-2 whitespace-pre-wrap break-words text-sm">{c.text}</p><div className="mt-2 flex gap-3 text-xs">{!c.parentId&&<button disabled={busy} className="vexa-hover vexa-text-action" onClick={()=>setParent(c)}>رد</button>}{c.canDelete&&<button disabled={busy} className="vexa-hover vexa-text-action text-red-700" onClick={()=>{if(window.confirm("حذف التعليق وردوده؟"))void act({action:"deleteComment",commentId:c.id});}}>حذف</button>}</div></div>)}{(page>0||more)&&<div className="flex gap-2"><button className={btn} disabled={page===0||loading} onClick={()=>{setLoading(true);setPage(n=>n-1);}}>الأحدث</button><button className={btn} disabled={!more||loading} onClick={()=>{setLoading(true);setPage(n=>n+1);}}>الأقدم</button></div>}
 <form onSubmit={e=>{e.preventDefault();if(draft.trim())void act({action:"comment",text:draft,...(parent?{parentId:parent.id}:{})});}} className="space-y-2">{parent&&<p className="text-xs text-blue-600">رد على {parent.name} <button type="button" className="vexa-ui-button me-2" onClick={()=>setParent(null)}>إلغاء</button></p>}<textarea aria-label="تعليق" value={draft} maxLength={1000} rows={2} onChange={e=>setDraft(e.target.value)} placeholder="اكتب تعليقًا..." className={field}/><p className="text-xs text-slate-500">اسمك وتعليقك يظهران للأعضاء المسموح لهم برؤية المنشور.</p><button disabled={busy||!draft.trim()} className={blue}>{busy?"جاري الإرسال...":"إرسال التعليق"}</button></form>{notice&&<p role="status" className="text-sm text-slate-600">{notice}</p>}</section>;
}
function PostCard({post:p,me,onChange}:{post:Post;me:Me;onChange:()=>void}){
 const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");const [comments,setComments]=useState(false);const [edit,setEdit]=useState(false);const [text,setText]=useState(p.text);const [audience,setAudience]=useState(p.audience);
 async function act(body:object,message="تم التحديث."){if(busy)return;setBusy(true);setNotice("");try{await send(me.id,{...body,postId:p.id});setNotice(message);setEdit(false);onChange();}catch(e){setNotice(e instanceof Error?e.message:"تعذر تنفيذ العملية.");}finally{setBusy(false);}}
 async function share(){const result=await shareSocial("/feed",p.id);if(result)setNotice(result);}
 return <article className="vexa-ui-panel vexa-post-card space-y-4"><header className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><VexaAvatar name={p.name} userId={p.authorId} own={p.authorId===me.id}/><div className="min-w-0"><Link href={`/people?id=${encodeURIComponent(p.authorId)}`} className="vexa-post-author break-words">{p.name}</Link><p className="text-xs text-slate-500">{p.role==="EMPLOYER"?"نشاط موثق · ":""}{date(p.createdAt)}{p.updatedAt!==p.createdAt?" · تم التعديل":""}</p><p className="text-xs text-slate-500">{labels[p.audience]}</p></div></div>{p.authorId===me.id?<div className="flex gap-2"><button className={btn} disabled={busy} onClick={()=>{setEdit(!edit);setText(p.text);setAudience(p.audience);}}>تعديل</button><button className={btn+" text-red-700"} disabled={busy} onClick={()=>{if(window.confirm("حذف المنشور نهائيًا مع تعليقاته وتفاعلاته؟"))void act({action:"delete"});}}>حذف</button></div>:<VexaReportButton disabled={busy} onReport={reason=>void act({action:"report",reason},"تم تسجيل البلاغ للمراجعة.")}/>}</header>
 {edit?<form className="space-y-2" onSubmit={e=>{e.preventDefault();void act({action:"edit",text,audience});}}><AudienceSelect role={me.role} value={audience} onChange={setAudience}/><textarea aria-label="نص المنشور بعد التعديل" rows={4} maxLength={3000} value={text} onChange={e=>setText(e.target.value)} className={field}/><button className={blue} disabled={busy||(!text.trim()&&!p.hasImage)}>حفظ التعديل</button><button type="button" className={btn+" mr-2"} onClick={()=>setEdit(false)}>إلغاء</button></form>:p.text&&<p className="whitespace-pre-wrap break-words text-sm leading-8 text-slate-600 sm:text-base">{p.text}</p>}
 {p.hasImage&&<>
 {/* eslint-disable-next-line @next/next/no-img-element */}
 <img src={`/api/feed?id=${encodeURIComponent(p.id)}&media=image`} alt="صورة المنشور" loading="lazy" className="vexa-post-image" onDoubleClick={()=>{if(!busy&&p.reaction!=="LIKE")void act({action:"react",kind:"LIKE"});}}/>
 </>}
 <div className="vexa-post-toolbar"><SocialAction icon="heart" label={p.reaction==="LIKE"?"إلغاء الإعجاب":"إعجاب"} pressed={p.reaction==="LIKE"} disabled={busy} onClick={()=>void act({action:"react",kind:p.reaction==="LIKE"?null:"LIKE"})}/><SocialAction icon="comment" label={comments?"إخفاء التعليقات":"التعليقات"} pressed={comments} onClick={()=>setComments(v=>!v)}/><SocialAction icon="share" label="مشاركة المنشور" onClick={()=>void share()}/><span className="flex-1"/><SocialAction icon="save" label={p.saved?"إلغاء الحفظ":"حفظ المنشور"} pressed={p.saved} disabled={busy} onClick={()=>void act({action:"save",saved:!p.saved})}/></div><div className="flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600"><span className="font-semibold">{p.reactions} تفاعل</span><button type="button" className="vexa-hover vexa-text-action" onClick={()=>setComments(v=>!v)}>{p.comments} تعليق</button></div><details className="text-xs text-slate-500"><summary className="vexa-hover vexa-text-action cursor-pointer">تفاعلات أخرى {p.reactionCounts.map(r=>`${reactLabel[r.kind]} ${r.count}`).join(" · ")}</summary><div className="mt-2 flex flex-wrap gap-2">{kinds.filter(k=>k!=="LIKE").map(k=><button type="button" key={k} className={p.reaction===k?blue:btn} disabled={busy} aria-pressed={p.reaction===k} onClick={()=>void act({action:"react",kind:p.reaction===k?null:k})}>{reactLabel[k]}</button>)}</div></details>{notice&&<p role="status" className="text-sm text-blue-700">{notice}</p>}{comments&&<Comments post={p} me={me} onChange={onChange}/>}</article>;
}
function Feed({home=false}:{home?:boolean}){
 const FeedRoot = home ? "div" : "main";
 const params=useSearchParams();const id=params.get("id")||"";const author=params.get("author")||"";const [mode,setMode]=useState<Mode>("discover");const [page,setPage]=useState(0);const [version,setVersion]=useState(0);const [me,setMe]=useState<Me|null>(null);const [posts,setPosts]=useState<Post[]>([]);const [more,setMore]=useState(false);const [status,setStatus]=useState("loading");const owner=useRef("");const queryKey=`${id}:${author}:${mode}:${page}`;const [loaded,setLoaded]=useState("");
 useEffect(()=>{const controller=new AbortController();const query=new URLSearchParams({mode,page:String(page)});if(id)query.set("id",id);if(author)query.set("author",author);void(async()=>{try{const r=await fetch(`/api/feed?${query.toString()}`,{cache:"no-store",signal:controller.signal});const d=await r.json();if(controller.signal.aborted)return;if(!r.ok){owner.current="";setMe(null);setPosts([]);setMore(false);setStatus(r.status===401?"guest":r.status===403?"forbidden":r.status===404?"missing":"error");setLoaded(queryKey);return;}if(owner.current&&owner.current!==d.me.id){setMe(null);setPosts([]);}owner.current=d.me.id;setMe(d.me);setPosts(d.items);setMore(d.hasMore);setStatus("ready");setLoaded(queryKey);}catch{if(!controller.signal.aborted){setMe(null);setPosts([]);setMore(false);setStatus("error");setLoaded(queryKey);}}})();return()=>controller.abort();},[id,author,mode,page,version,queryKey]);
 useEffect(()=>{const refresh=()=>{if(document.visibilityState==="visible"){setVersion(n=>n+1);}};window.addEventListener("focus",refresh);document.addEventListener("visibilitychange",refresh);return()=>{window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh);};},[]);
 const refresh=()=>setVersion(n=>n+1);
 function created(){setMode("mine");setPage(0);refresh();}
 const collection = !id && !author;
 const loading = loaded !== queryKey;
 return (
  <FeedRoot dir="rtl" className="vexa-page">
   {home ? <h2>آخر المنشورات</h2> : <VexaPageBanner kind="feed" title="مجتمع Hire Vexa" description="شارك خبراتك وإنجازاتك وتواصل مع مجتمعك المهني." />}
   <div className="vexa-feed-layout">
    <section className="grid min-w-0 content-start gap-4 lg:gap-5" aria-label="المنشورات">
     {!collection && <Link href="/feed" className={btn+" justify-self-start"}><VexaIcon name="arrow" />العودة للمنشورات</Link>}
     {collection && me && status==="ready" && <>
      {!home && <StoryStrip key={me.id} actorId={me.id}/>}
      <Composer key={me.id} me={me} onChange={created}/>
      <nav aria-label="تصفية المنشورات" className="vexa-page-tabs vexa-ui-panel">
       {modes.map(([key,label])=><button type="button" key={key} className={btn} aria-pressed={mode===key} onClick={()=>{setMode(key);setPage(0);}}>{label}</button>)}
       <button type="button" className={btn+" ms-auto"} onClick={refresh}>تحديث</button>
      </nav>
     </>}
     {loading ? <p role="status" className="vexa-ui-panel vexa-ui-empty">جاري تحميل المنشورات...</p>
     : status!=="ready"||!me ? <div className="vexa-ui-panel vexa-ui-empty">
        {status==="guest"?<Link href="/login?next=/feed" className={btn}>سجل الدخول لاستخدام المجتمع</Link>
        :status==="forbidden"?<p>المنشورات متاحة للباحثين وأصحاب الأعمال الموثقين.</p>
        :status==="missing"?<p>المنشور غير متاح أو مخفي حسب الخصوصية.</p>
        :<><p role="alert">تعذر تحميل المنشورات.</p><button type="button" className={btn+" mt-3"} onClick={()=>{setLoaded("");refresh();}}>إعادة المحاولة</button></>}
       </div>
     : <>
       {posts.length===0?<div className="vexa-ui-panel vexa-ui-empty"><p>لا توجد منشورات متاحة هنا.</p>{mode==="network"&&<Link href="/connect" className={btn+" mt-3"}>استكشف شبكتك</Link>}</div>
        :posts.map(post=><PostCard key={me.id+":"+post.id} post={post} me={me} onChange={refresh}/>)}
       {!id&&(page>0||more)&&<div className="flex gap-2"><button type="button" className={btn} disabled={page===0} onClick={()=>setPage(n=>n-1)}>السابق</button><button type="button" className={btn} disabled={!more} onClick={()=>setPage(n=>n+1)}>التالي</button></div>}
      </>}
    </section>
    <aside className="vexa-feed-tools space-y-3">
     <SponsoredJob placement="FEED"/>
     <nav className="vexa-ui-panel vexa-feed-links" aria-label="روابط المجتمع">
      <h2>شبكتك</h2>
      <Link href={me?.role === "JOB_SEEKER" ? "/profile" : "/people"} className="vexa-side-link"><VexaIcon name="person"/>ملفي الشخصي</Link>
      <Link href="/connect" className="vexa-side-link"><VexaIcon name="users"/>الأصدقاء والمتابعون</Link>
      <Link href="/chat" className="vexa-side-link"><VexaIcon name="chat"/>المحادثات</Link>
      <Link href="/groups" className="vexa-side-link"><VexaIcon name="users"/>المجموعات</Link>
     </nav>
    </aside>
   </div>
  </FeedRoot>
 );
}
export default function FeedView({home=false}:{home?:boolean}){return <Suspense fallback={<p className="p-4">جاري تحميل المحتوى...</p>}><Feed key={home?"home":"feed"} home={home}/></Suspense>;}
