import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";
import { visibleJob, publicSelect, toPublicJob } from "../../../lib/public-jobs";
import { actor } from "../../../lib/employer-verification";
const headers = { "Cache-Control": "no-store" };
function error(status: number) { return NextResponse.json({ message: "Jobs unavailable" }, { status, headers }); }
function positive(s: string) { return /^[1-9][0-9]{0,9}$/.test(s) && Number(s) <= 2147483647; }
export async function GET(request: NextRequest) {
  try {
    if (!await actor(request)) return error(401);
    const params = request.nextUrl.searchParams;
    const ids = params.get("ids");
    if (ids !== null) {
      const values = ids.split(",");
      if (values.length > 100 || values.some(v => !v.startsWith("-") || !positive(v.slice(1)))) return error(400);
      const rows = await prisma.employerJob.findMany({ where: { ...visibleJob, publicId: { in: values.map(v => -Number(v)) } }, select: publicSelect });
      return NextResponse.json({ jobs: rows.map(toPublicJob), next: null }, { headers });
    }
    const after = params.get("after");
    if (after !== null && !positive(after)) return error(400);
    const rows = await prisma.employerJob.findMany({ where: { ...visibleJob, ...(after === null ? {} : { publicId: { lt: Number(after) } }) }, orderBy: { publicId: "desc" }, take: 101, select: publicSelect });
    const page = rows.slice(0, 100);
    return NextResponse.json({ jobs: page.map(toPublicJob), next: rows.length > 100 ? page[page.length - 1].publicId : null }, { headers });
  } catch { return error(500); }
}
