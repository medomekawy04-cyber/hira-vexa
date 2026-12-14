"use client";

import { createContext, useContext } from "react";
import FeedView from "../app/feed/FeedView";

export const HomeFeedAccountContext = createContext<string | null>(null);

export default function VexaHomeFeed() {
  const actorId = useContext(HomeFeedAccountContext);
  if (!actorId) return null;
  return (
    <section id="home-feed" aria-label="آخر المنشورات" className="vexa-wrap py-3 sm:py-5">
      <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 [&_.vexa-social-page]:min-h-0">
        <FeedView key={actorId} home />
      </div>
    </section>
  );
}
