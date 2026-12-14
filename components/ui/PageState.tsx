import type { ReactNode } from "react";
import VexaIcon, { type VexaIconName } from "../VexaIcon";

export function PageSkeleton({ label = "جاري تحميل الصفحة…" }: { label?: string }) {
  return (
    <div className="vexa-skeleton" role="status">
      <span className="sr-only">{label}</span>
      {[1, 2, 3].map((row) => (
        <div className="vexa-ui-panel" key={row} aria-hidden="true">
          <span aria-hidden="true" />
          <span aria-hidden="true" />
        </div>
      ))}
    </div>
  );
}

export default function PageState({ icon, title, description, children }: {
  icon: VexaIconName;
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <main className="vexa-ui-panel vexa-state" aria-labelledby="page-state-title">
      <span className="vexa-icon-tile"><VexaIcon name={icon} /></span>
      <h1 id="page-state-title">{title}</h1>
      <p>{description}</p>
      {children && <div className="vexa-state-actions">{children}</div>}
    </main>
  );
}
