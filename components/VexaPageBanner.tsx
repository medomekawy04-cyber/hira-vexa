import Image from "next/image";
import feedArt from "../public/vexa-banner-feed.webp";
import jobsArt from "../public/vexa-banner-jobs.webp";
import storiesArt from "../public/vexa-banner-stories.webp";
import chatArt from "../public/vexa-banner-chat.webp";
import type { ReactNode } from "react";
import VexaIcon, { type VexaIconName } from "./VexaIcon";

const icons = { feed: "users", jobs: "bag", stories: "story", chat: "chat" } as const;

const art = { feed: feedArt, jobs: jobsArt, stories: storiesArt, chat: chatArt };

type BannerProps = {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
} & ({ kind: keyof typeof icons; icon?: never } | { icon: VexaIconName; kind?: never });

export default function VexaPageBanner({ kind, icon, title, description, actions }: BannerProps) {
  return (
    <header className="vexa-page-banner">
      <div className="vexa-page-banner-copy">
        <span className="vexa-icon-tile"><VexaIcon name={kind ? icons[kind] : icon} /></span>
        <div><h1>{title}</h1>{description && <p>{description}</p>}</div>
      </div>
      {actions ? <div className="vexa-page-banner-actions">{actions}</div> :
        kind && <span className="vexa-page-banner-art" aria-hidden="true">
          <Image src={art[kind]} alt="" unoptimized />
        </span>}
    </header>
  );
}
