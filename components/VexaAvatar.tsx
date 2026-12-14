"use client";

import { useState } from "react";

export default function VexaAvatar({ name, userId, own, className = "" }: {
  name: string;
  userId?: string | null;
  own?: boolean;
  className?: string;
}) {
  const source = own ? "/api/profile-avatar" : userId
    ? `/api/people?id=${encodeURIComponent(userId)}&media=avatar`
    : undefined;
  const [failedSource, setFailedSource] = useState<string>();
  return (
    <span aria-hidden="true" className={`vexa-avatar ${className}`}>
      {name.trim().charAt(0) || "؟"}
      {source && failedSource !== source && (
        // This private endpoint requires the browser's session cookie.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source} alt="" width={48} height={48} loading="lazy" onError={() => setFailedSource(source)} />
      )}
    </span>
  );
}
