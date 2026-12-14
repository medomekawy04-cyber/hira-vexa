import Link from "next/link";
import type { ReactNode } from "react";
import VexaIcon from "./VexaIcon";

const tabs = [
  { href: "/jobs", icon: "bag", label: "استكشف الوظائف" },
  { href: "/saved-jobs", icon: "bookmark", label: "المحفوظات" },
  { href: "/applications", icon: "layers", label: "طلباتي" },
] as const;

export default function VexaJobTabs({ current, seeker, children }: {
  current?: typeof tabs[number]["href"];
  seeker: boolean;
  children?: ReactNode;
}) {
  return (
    <nav aria-label="أقسام الوظائف" className="vexa-page-tabs">
      {(seeker ? tabs : tabs.slice(0, 1)).map(tab => (
        <Link key={tab.href} href={tab.href} aria-current={current === tab.href ? "page" : undefined} className="vexa-ui-button">
          <VexaIcon name={tab.icon} />{tab.label}
        </Link>
      ))}
      {children}
    </nav>
  );
}
