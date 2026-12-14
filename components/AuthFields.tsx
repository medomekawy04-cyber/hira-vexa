"use client";

import { useId, useRef, useState, type ComponentProps, type ReactNode } from "react";
import VexaIcon, { type VexaIconName } from "./VexaIcon";
import styles from "./auth.module.css";

type FieldLabel = { label: string; icon: VexaIconName; hint?: string };

export function AuthInput({ label, icon, hint, type = "text", onInput, onInvalid, ...input }: FieldLabel & ComponentProps<"input">) {
  const uid = useId();
  const [revealed, setRevealed] = useState(false);
  const password = type === "password";
  return (
    <div className={styles.field}>
      <label htmlFor={uid}>{label}</label>
      <div className={styles.control}>
        <VexaIcon name={icon} width="18" height="18" />
        <input
          {...input}
          id={uid}
          type={password && revealed ? "text" : type}
          data-password={password || undefined}
          aria-describedby={hint ? uid + "-hint" : undefined}
          onInput={(event) => {
            event.currentTarget.setCustomValidity("");
            onInput?.(event);
          }}
          onInvalid={(event) => {
            const field = event.currentTarget;
            if (field.validity.valueMissing) field.setCustomValidity("الحقل ده مطلوب.");
            else if (field.validity.typeMismatch && type === "email") field.setCustomValidity("اكتب عنوان بريد إلكتروني صحيح.");
            else if (field.validity.tooShort) field.setCustomValidity(`اكتب ${field.minLength} أحرف على الأقل.`);
            else if (field.validity.patternMismatch && hint) field.setCustomValidity(hint);
            onInvalid?.(event);
          }}
        />
        {password && (
          <button type="button" className={styles.visibility} aria-label={revealed ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"} aria-pressed={revealed} aria-controls={uid} onClick={() => setRevealed(!revealed)}>
            <VexaIcon name={revealed ? "eyeOff" : "eye"} width="18" height="18" />
          </button>
        )}
      </div>
      {hint && <p id={uid + "-hint"} className={styles.hint}>{hint}</p>}
    </div>
  );
}

export function AuthSelect({ label, icon, children, ...props }: FieldLabel & ComponentProps<"select">) {
  const uid = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={uid}>{label}</label>
      <div className={styles.control}>
        <VexaIcon name={icon} width="18" height="18" />
        <select {...props} id={uid}>{children}</select>
      </div>
    </div>
  );
}

export function AuthNotice({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "success" | "info" }) {
  return <div className={styles.notice} data-tone={tone} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

export function useAuthSubmission() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try { await work(); }
    finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return { busy, run };
}
