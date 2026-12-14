export type PublicJob = { id: number; title: string; company: string; governorate: string; location: string; category: string; type: string; salary: string; description: string; requirements: string; vacancies: number; workHours: string | null; daysOff: string | null; publishedAt?: string | null };
export async function fetchPublicJobs(signal: AbortSignal): Promise<PublicJob[]> {
  const jobs: PublicJob[] = [];
  let after: number | null = null;
  do {
    const r = await fetch(`/api/public-jobs${after === null ? "" : `?after=${after}`}`, { cache: "no-store", signal });
    if (!r.ok) throw new Error("Jobs unavailable");
    const page: { jobs: PublicJob[]; next: number | null } = await r.json();
    jobs.push(...page.jobs);
    after = page.next;
  } while (after !== null);
  return jobs;
}
