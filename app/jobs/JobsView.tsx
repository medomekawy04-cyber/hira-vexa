"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import { jobs, governorates, categories } from "../../data/jobs";
import { recommendJobs } from "../../lib/recommendations";
import { fetchPublicJobs, type PublicJob } from "../../lib/public-job-types";
import SponsoredJob from "../../components/SponsoredJob";
import SaveJobButton from "../../components/SaveJobButton";
import VexaIcon, { type VexaIconName } from "../../components/VexaIcon";
import VexaPageBanner from "../../components/VexaPageBanner";
import VexaJobTabs from "../../components/VexaJobTabs";
import { useSavedJobsState } from "../../lib/savedJobs";
import { PageSkeleton } from "../../components/ui/PageState";

const field = "vexa-ui-field";
const workTypes = ["دوام كامل", "دوام جزئي", "عن بعد", "عمل حر", "عمل مؤقت", "تدريب"];
const pageSize = 12;
type Profile = { governorate?: string; city?: string; category?: string; workType?: string };
type Sort = "recommended" | "title" | "company";
const categoryIcons: Record<string, VexaIconName> = {
 "البرمجة والتكنولوجيا": "code", "المحاسبة والمالية": "calculator", "الطب والتمريض": "plus",
 "الهندسة والمقاولات": "tools", "التعليم": "book", "التسويق والمبيعات": "megaphone",
 "خدمة العملاء": "headset", "النقل والتوصيل": "truck", "المطاعم والكافيهات": "utensils",
 "المصانع والإنتاج": "factory", "الحرف والصيانة": "tools", "الأمن والحراسة": "shield",
 "المحلات والتجزئة": "wallet", "الإدارة والسكرتارية": "feed", "القانون والمحاماة": "building",
 "السياحة والفنادق": "pin",
};
const publishDate = new Intl.DateTimeFormat("ar-EG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Cairo" });

export default function JobsView() {
 const params = useSearchParams();
 const search = (params.get("q") ?? "").trim().slice(0, 150);
 const province = params.get("governorate") ?? "";
 const field = params.get("category") ?? "";
 const governorate = governorates.includes(province) ? province : "";
 const category = categories.includes(field) ? field : "";

 return (
  <JobsResults
   key={JSON.stringify([search, governorate, category])}
   initialSearch={search}
   initialGovernorate={governorate}
   initialCategory={category}
  />
 );
}

function JobsResults({ initialSearch, initialGovernorate, initialCategory }: {
 initialSearch: string;
 initialGovernorate: string;
 initialCategory: string;
}) {
 const [search, setSearch] = useState(initialSearch);
 const [governorate, setGovernorate] = useState(initialGovernorate);
 const [category, setCategory] = useState(initialCategory);
 const [type, setType] = useState("");
 const [sort, setSort] = useState<Sort>("recommended");
 const [layout, setLayout] = useState<"list"|"grid">("list");
 const [limit, setLimit] = useState(pageSize);
 const [showDemo, setShowDemo] = useState(true);
 const [profile, setProfile] = useState<Profile>({});
 const [role, setRole] = useState<string | null>(null);
 const [live, setLive] = useState<PublicJob[]>([]);
 const [loadState, setLoadState] = useState<"loading"|"ready"|"error">("loading");
 const [reload, setReload] = useState(0);
 const initializeFilters = useCallback((element: HTMLDetailsElement | null) => {
  if (element) element.open = window.matchMedia("(min-width: 741px)").matches;
 }, []);
 useEffect(() => {
  const controller = new AbortController();
  fetchPublicJobs(controller.signal).then(rows => { if (!controller.signal.aborted) { setLive(rows); setLoadState("ready"); } }).catch(() => { if (!controller.signal.aborted) { setLive([]); setLoadState("error"); } });
  fetch("/api/me", { cache: "no-store", signal: controller.signal }).then(async r => {
   const data = r.ok ? await r.json() : null;
   if (!controller.signal.aborted) { setRole(data?.user?.role ?? null); setProfile(data?.user?.role === "JOB_SEEKER" ? data.user.profile ?? {} : {}); }
  }).catch(() => { if (!controller.signal.aborted) { setRole(null); setProfile({}); } });
  return () => controller.abort();
 }, [reload]);
 const userGovernorate = profile.governorate ?? "";
 const availableJobs = [...live, ...(process.env.NODE_ENV === "development" && showDemo ? jobs : [])];
 const query = search.trim().toLowerCase();
 const filtered = availableJobs.filter(job => [job.title,job.company,job.location,job.governorate,job.category].some(value => value.toLowerCase().includes(query)) && (!governorate || job.governorate === governorate) && (!category || job.category === category) && (!type || job.type === type));
 const ranked = recommendJobs(filtered, profile);
 const results = sort === "recommended" ? ranked : [...ranked].sort((a,b) => (sort === "title" ? a.title.localeCompare(b.title,"ar") : a.company.localeCompare(b.company,"ar")));
 // Keep actual published opportunities ahead of labelled development-only examples.
 const ordered = [...results.filter(job=>job.id<0), ...results.filter(job=>job.id>=0)];
 const filters = [search,governorate,category,type].filter(Boolean).length;
 function reset(){setSearch("");setGovernorate("");setCategory("");setType("");setLimit(pageSize);}
 function retry(){setLoadState("loading");setReload(n=>n+1);}
 return (
  <main className="vexa-page">
   <VexaPageBanner kind="jobs" title="اكتشف فرص العمل" description="ابحث عن وظيفة تناسب مهاراتك ومؤهلاتك وتطلعاتك المهنية." />
   <VexaJobTabs current="/jobs" seeker={role === "JOB_SEEKER"}>
    {userGovernorate && <button type="button" onClick={()=>{setGovernorate(userGovernorate);setLimit(pageSize);}} className="vexa-ui-button ms-auto"><VexaIcon name="pin" />وظائف {userGovernorate}</button>}
   </VexaJobTabs>
   {role==="JOB_SEEKER" && <SavedJobStatus />}
   <div className="vexa-jobs-layout">
    <aside className="vexa-ui-panel vexa-jobs-filters" aria-label="تصفية الوظائف">
     <details ref={initializeFilters}>
      <summary className="vexa-hover"><VexaIcon name="filter" /><h2>الفلاتر {filters > 0 && <span>({filters})</span>}</h2><VexaIcon name="chevron" /></summary>
      <div className="space-y-4 px-3 pb-4">
       <label className="block text-sm">المحافظة<select className={field} value={governorate} onChange={e=>{setGovernorate(e.target.value);setLimit(pageSize);}}><option value="">جميع المحافظات</option>{governorates.map(item=><option key={item}>{item}</option>)}</select></label>
       <label className="block text-sm">مجال العمل<select className={field} value={category} onChange={e=>{setCategory(e.target.value);setLimit(pageSize);}}><option value="">جميع المجالات</option>{categories.map(item=><option key={item}>{item}</option>)}</select></label>
       <fieldset className="space-y-2 border-t border-[#e5dcf7] pt-2">
        <legend className="text-sm font-medium">نوع العمل</legend>
        {["",...workTypes].map(item=><label key={item} className="vexa-job-radio vexa-hover"><input type="radio" name="vexa-work-type" value={item} checked={type===item} onChange={()=>{setType(item);setLimit(pageSize);}} />{item||"جميع الأنواع"}</label>)}
       </fieldset>
       {process.env.NODE_ENV==="development" && <label className="vexa-job-radio vexa-hover"><input type="checkbox" checked={showDemo} onChange={e=>{setShowDemo(e.target.checked);setLimit(pageSize);}} />إظهار الوظائف التجريبية</label>}
       {filters > 0 && <button type="button" onClick={reset} className="vexa-ui-button w-full">مسح الفلاتر</button>}
      </div>
     </details>
    </aside>
    <section className="min-w-0 space-y-3" aria-label="نتائج البحث">
     <div className="vexa-ui-panel">
      <div className="vexa-ui-search" role="search">
       <VexaIcon name="search" width={20} height={20} />
       <input type="search" aria-label="البحث عن وظيفة" placeholder="ابحث عن وظيفة أو شركة أو مدينة..." value={search} onChange={e=>{setSearch(e.target.value);setLimit(pageSize);}} />
       {search && <button type="button" onClick={()=>{setSearch("");setLimit(pageSize);}} className="vexa-ui-button my-1">مسح</button>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
       <button type="button" onClick={()=>{setCategory("");setLimit(pageSize);}} aria-pressed={!category} className="vexa-ui-button"><VexaIcon name="grid" width={18} height={18}/>الكل</button>
       {categories.map(item=><button key={item} type="button" aria-pressed={category===item} onClick={()=>{setCategory(category===item?"":item);setLimit(pageSize);}} className="vexa-ui-button"><VexaIcon name={categoryIcons[item] ?? "bag"} width={18} height={18}/>{item}</button>)}
      </div>
     </div>
     <SponsoredJob placement="JOBS" search={search} governorate={governorate} category={category} type={type}/>
     <div className="vexa-jobs-results-heading">
      <div><h2 aria-live="polite">{loadState==="ready"?"الوظائف المتاحة ("+ordered.length+")":"الوظائف المتاحة"}</h2>
       {loadState==="ready"&&userGovernorate&&sort==="recommended"&&!governorate&&<p className="text-xs text-slate-600">ترشيحات حسب بياناتك، مع أولوية للوظائف المنشورة في محافظتك.</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
       <select aria-label="ترتيب النتائج" value={sort} onChange={e=>{setSort(e.target.value as Sort);setLimit(pageSize);}} className="vexa-ui-field !w-auto"><option value="recommended">الأكثر ملاءمة</option><option value="title">المسمى الوظيفي</option><option value="company">اسم الشركة</option></select>
       {(["list","grid"] as const).map(mode=><button key={mode} type="button" aria-label={mode==="list"?"عرض قائمة":"عرض بطاقات"} aria-pressed={layout===mode} onClick={()=>setLayout(mode)} className="vexa-ui-button vexa-social-action"><VexaIcon name={mode} /></button>)}
      </div>
     </div>
     {loadState==="loading" && <PageSkeleton label="جاري تحميل الوظائف المنشورة…" />}
     {loadState==="error" && <div className="vexa-ui-panel vexa-ui-empty"><p role="alert">تعذر تحميل الوظائف المنشورة.</p><button onClick={retry} type="button" className="vexa-ui-button mt-3">إعادة المحاولة</button></div>}
     <div className="vexa-job-results" data-view={layout}>
      {ordered.slice(0,limit).map(job=><article key={job.id} className="vexa-job-card">
       <Link href={"/jobs/"+job.id} className="vexa-job-summary vexa-hover">
        <span className="vexa-icon-tile"><VexaIcon name={categoryIcons[job.category] ?? "bag"} /></span>
        <div className="min-w-0">
         <h3>{job.title}</h3>
         <p className="vexa-hover-text"><VexaIcon name="building" />{job.company}</p>
         <div className="vexa-job-tags">
          <span className="vexa-ui-badge vexa-hover-text"><VexaIcon name="bag" />{job.type}</span>
          <span className="vexa-ui-badge vexa-hover-text" data-variant="positive">{job.category}</span>
          {job.id>=0 && <span className="vexa-ui-badge vexa-hover-text" data-variant="demo">إعلان تجريبي</span>}
         </div>
         <div className="vexa-job-meta vexa-hover-text">
          <span><VexaIcon name="pin" />{job.governorate} · {job.location}</span>
          {"publishedAt" in job && typeof job.publishedAt === "string" && <time dateTime={job.publishedAt}><VexaIcon name="clock" />{publishDate.format(new Date(job.publishedAt))}</time>}
          <span><VexaIcon name="layers" />{job.salary}</span>
         </div>
        </div>
       </Link>
       <div className="vexa-job-actions">
        {role==="JOB_SEEKER" && <SaveJobButton jobId={job.id} compact />}
        <Link href={"/jobs/"+job.id} aria-label={"عرض تفاصيل "+job.title} className="vexa-ui-primary">عرض التفاصيل <VexaIcon name="arrow" width={17} height={17}/></Link>
       </div>
      </article>)}
     </div>
     {loadState==="ready" && ordered.length===0 && <div className="vexa-ui-panel vexa-ui-empty"><h3>لا توجد وظائف مطابقة</h3><p className="mt-2 text-sm">جرب تعديل كلمة البحث أو الفلاتر.</p>{filters>0 && <button type="button" onClick={reset} className="vexa-ui-primary mt-4">إعادة ضبط البحث</button>}</div>}
     {ordered.length>limit && <button type="button" onClick={()=>setLimit(n=>n+pageSize)} className="vexa-ui-button w-full">عرض المزيد ({Math.min(limit,ordered.length)} من {ordered.length})</button>}
    </section>
   </div>
  </main>
 );
}

function SavedJobStatus() {
 const { message } = useSavedJobsState();
 return message ? <p role="alert" className="vexa-ui-panel text-sm text-red-700">{message}</p> : null;
}
