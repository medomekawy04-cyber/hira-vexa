export const authScreens = new Set([
  "/login", "/register", "/register/job-seeker", "/register/employer",
  "/forgot-password", "/reset-password", "/verify-account",
]);

const publicPages = new Set(["/", "/terms", "/privacy", ...authScreens]);
const publicFormEndpoints = new Set([
  "/api/login", "/api/logout", "/api/register", "/api/register/employer", "/api/password-reset",
]);
const publicAssets = new Set([
  "/favicon.ico", "/vexa-brand.svg", "/vexa-ribbon.webp", "/vexa-mark.webp",
  "/vexa-home-career.webp", "/vexa-hero.webp", "/vexa-support-robot.webp", "/vexa-profile-cover.webp",
  "/file.svg", "/globe.svg", "/next.svg", "/vercel.svg", "/window.svg",
]);
const seekerAreas = new Set(["applications", "saved-jobs", "career", "salary", "learn", "profile"]);
const socialAreas = new Set(["feed", "stories", "connect", "groups", "search", "reels"]);
const destinations = new Set([
  "admin", "company", "jobs", "chat", "people", "vexa-ai", "billing", "settings",
  ...seekerAreas, ...socialAreas,
]);

export type SessionAccess = {
  role: "JOB_SEEKER" | "EMPLOYER" | "ADMIN";
  emailVerified: boolean;
  phoneVerified: boolean;
  employerProfile?: { verificationStatus: string } | null;
};

export function isPublicPage(path: string) {
  return publicPages.has(path);
}

export function isPublicRequest(path: string, method: string) {
  if (isPublicPage(path)) return true;
  if (path.startsWith("/_next/static/") || path === "/_next/image") return true;
  if (publicAssets.has(path)) return true;
  return method === "POST" && publicFormEndpoints.has(path);
}

export function canEnterPage(path: string, user: SessionAccess) {
  const area = path.split("/")[1];
  if (area === "admin") return user.role === "ADMIN" && user.emailVerified;
  if (area === "company") {
    if (user.role !== "EMPLOYER") return false;
    if (path === "/company/applications") {
      return user.emailVerified && user.phoneVerified && user.employerProfile?.verificationStatus === "VERIFIED";
    }
    return true;
  }
  if (seekerAreas.has(area)) return user.role === "JOB_SEEKER";
  if (socialAreas.has(area)) {
    return user.role === "JOB_SEEKER" ||
      (user.role === "EMPLOYER" && user.emailVerified && user.phoneVerified &&
        user.employerProfile?.verificationStatus === "VERIFIED");
  }
  if (area === "chat") return user.role === "JOB_SEEKER" ||
    (user.role === "EMPLOYER" && user.emailVerified && user.phoneVerified);
  if (area === "billing" || area === "people" || area === "vexa-ai") return user.role !== "ADMIN";
  return true;
}

export function dashboardFor(user: SessionAccess) {
  if (user.role === "ADMIN") return user.emailVerified ? "/admin/dashboard" : "/verify-account";
  return user.role === "EMPLOYER" ? "/company/dashboard" : "/jobs";
}

export function safeNext(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/") ||
      value.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(value)) return null;
  const origin = "https://internal.invalid";
  const path = value.split(/[?#]/, 1)[0];
  const url = new URL(value, origin);
  if (url.origin !== origin || url.pathname !== path || path.includes("%")) return null;
  if (!destinations.has(path.split("/")[1]) && path !== "/verify-account") return null;
  return url.pathname + url.search;
}

export function afterLogin(next: unknown, user: SessionAccess) {
  const destination = safeNext(next);
  return destination && canEnterPage(destination.split("?")[0], user) ? destination : dashboardFor(user);
}
