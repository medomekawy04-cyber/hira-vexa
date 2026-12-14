"use client";

import { useSavedJobsState, toggleSavedJob } from "../lib/savedJobs";
import VexaIcon from "./VexaIcon";

export default function SaveJobButton({ jobId, compact = false }: { jobId: number; compact?: boolean }) {
  const { ids, status, busy, message } = useSavedJobsState();
  const isSaved = ids.includes(jobId);
  const label = status === "loading" ? "جاري التحميل..." : status === "guest" ? "سجل الدخول للحفظ" : status === "error" ? "إعادة المحاولة" : isSaved ? "إزالة من المحفوظات" : "حفظ الوظيفة";

  return (
    <div>
      <button
        type="button"
        aria-label={compact ? label : undefined}
        title={compact ? label : undefined}
        aria-pressed={isSaved}
        disabled={status === "loading" || busy}
        onClick={() => void toggleSavedJob(jobId)}
        className={compact ? "vexa-ui-button vexa-social-action" : "vexa-ui-button w-full"}
      >
        <VexaIcon name="bookmark" width={19} height={19} fill={isSaved ? "currentColor" : "none"} />
        {!compact && label}
      </button>
      {!compact && message && <p role="alert" className="mt-2 text-sm text-red-600">{message}</p>}
    </div>
  );
}
