import { NextResponse, type NextRequest } from "next/server";
import { canEnterPage, dashboardFor, isPublicRequest, safeNext } from "./lib/auth-policy";
import { readSessionAccount, SESSION_COOKIE } from "./lib/auth-session";

const headers = { "Cache-Control": "private, no-store" };

export async function proxy(request: NextRequest) {
  // Next.js normalizes RSC request URLs to the corresponding page pathname.
  const path = request.nextUrl.pathname;
  if (isPublicRequest(path, request.method)) return NextResponse.next();

  const api = path === "/api" || path.startsWith("/api/");
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  let user;
  try {
    user = await readSessionAccount(token);
  } catch {
    if (api) return NextResponse.json({ message: "SERVICE_UNAVAILABLE" }, { status: 503, headers });
    return new NextResponse("Service unavailable", { status: 503, headers });
  }

  if (!user) {
    if (api) return NextResponse.json({ message: "UNAUTHENTICATED" }, { status: 401, headers });
    const login = new URL("/login", request.url);
    const destination = safeNext(path + request.nextUrl.search);
    if (destination) login.searchParams.set("next", destination);
    // Do not clear a cookie from a parallel request that may predate a new login.
    return NextResponse.redirect(login, { status: 303, headers });
  }

  if (api) {
    const forbidden = (path.startsWith("/api/admin/") && !canEnterPage("/admin", user)) ||
      (path.startsWith("/api/company/") && user.role !== "EMPLOYER") ||
      (path === "/api/employer-verification" && user.role !== "EMPLOYER");
    if (forbidden) return NextResponse.json({ message: "FORBIDDEN" }, { status: 403, headers });
    return NextResponse.next({ headers });
  }

  if (!canEnterPage(path, user)) return NextResponse.redirect(new URL(dashboardFor(user), request.url), { status: 303, headers });
  if (path === "/people" && user.role === "JOB_SEEKER" && !request.nextUrl.searchParams.get("id") &&
      request.nextUrl.searchParams.get("edit") !== "1") {
    return NextResponse.redirect(new URL("/profile", request.url), { status: 307, headers });
  }
  return NextResponse.next({ headers });
}

export const config = {
  matcher: ["/((?!_next/static/|_next/image$).*)"],
};
