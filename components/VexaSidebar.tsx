import Link from "next/link";
import VexaIcon, { type VexaIconName } from "./VexaIcon";
import { canEnterPage, type SessionAccess } from "../lib/auth-policy";

type Item = { href: string; label: string; icon: VexaIconName };
type Group = { label: string; items: Item[] };

const community: Group = {
  label: "المجتمع",
  items: [
    { href: "/feed", label: "المنشورات", icon: "feed" },
    { href: "/stories", label: "القصص", icon: "story" },
    { href: "/groups", label: "المجموعات", icon: "users" },
    { href: "/connect", label: "شبكة التواصل", icon: "userPlus" },
    { href: "/chat", label: "المحادثات", icon: "chat" },
  ],
};

const seeker: Group[] = [
  {
    label: "الوظائف",
    items: [
      { href: "/jobs", label: "تصفّح الوظائف", icon: "bag" },
      { href: "/applications", label: "طلبات التوظيف", icon: "feed" },
      { href: "/saved-jobs", label: "الوظائف المحفوظة", icon: "bookmark" },
    ],
  },
  community,
  {
    label: "الأدوات المهنية",
    items: [
      { href: "/career", label: "مسيرتي", icon: "chart" },
      { href: "/learn", label: "التعليم", icon: "book" },
      { href: "/salary", label: "المرتب والمصروفات", icon: "wallet" },
      { href: "/vexa-ai", label: "المساعد الذكي", icon: "bot" },
    ],
  },
];

const employer: Group[] = [
  {
    label: "إدارة الشركة",
    items: [
      { href: "/company/dashboard", label: "لوحة الشركة", icon: "building" },
      { href: "/company/jobs", label: "إدارة الوظائف", icon: "bag" },
      { href: "/company/applications", label: "طلبات المتقدمين", icon: "feed" },
      { href: "/company/verification", label: "توثيق الشركة", icon: "shield" },
      { href: "/company/ads", label: "الإعلانات", icon: "megaphone" },
      { href: "/jobs", label: "تصفّح الوظائف", icon: "search" },
      { href: "/vexa-ai", label: "المساعد الذكي", icon: "bot" },
    ],
  },
  community,
];

const admin: Group[] = [
  {
    label: "الإدارة",
    items: [
      { href: "/admin/dashboard", label: "لوحة الإدارة", icon: "chart" },
      { href: "/admin/employer-verification", label: "توثيق الشركات", icon: "shield" },
      { href: "/jobs", label: "عرض الوظائف", icon: "bag" },
    ],
  },
];

export default function VexaSidebar({ account, pathname, onNavigate }: {
  account: SessionAccess;
  pathname: string;
  onNavigate?: () => void;
}) {
  const { role } = account;
  const groups = role === "ADMIN" ? admin : role === "EMPLOYER" ? employer : seeker;
  const accountItems: Item[] = [
    ...(role === "ADMIN" ? [] : [
      { href: role === "EMPLOYER" ? "/people" : "/profile", label: role === "EMPLOYER" ? "ملف الشركة" : "ملفي الشخصي", icon: "person" } as const,
      { href: "/billing", label: "الباقات والاشتراكات", icon: "wallet" } as const,
    ]),
    { href: "/settings", label: "الإعدادات", icon: "settings" },
  ];
  const visibleGroups = [...groups, { label: "الحساب", items: accountItems }]
    .map(({ label, items }) => ({ label, items: items.filter(({ href }) => canEnterPage(href, account)) }))
    .filter(({ items }) => items.length > 0);

  return (
    <nav className="vexa-sidebar" aria-label="أقسام مساحة العمل">
      {visibleGroups.map(({ label, items }) => (
        <section className="vexa-sidebar-group" key={label} aria-label={label}>
          <p>{label}</p>
          {items.map(({ href, label, icon }) => {
            const active = pathname === href || pathname.startsWith(href + "/");
            return (
              <Link key={href} href={href} prefetch={false} aria-current={active ? "page" : undefined} className="vexa-side-link" onClick={onNavigate}>
                <VexaIcon name={icon} width="18" height="18" />{label}
              </Link>
            );
          })}
        </section>
      ))}
      <Link href="/" className="vexa-side-link vexa-landing-link" onClick={onNavigate}>
        <VexaIcon name="home" width="18" height="18" /> الصفحة الرئيسية
      </Link>
    </nav>
  );
}
