"use client";

import { useEffect, useRef, useState, type MouseEventHandler, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";

import robotPortrait from "../public/vexa-support-robot.webp";

type Message = {
  role: "user" | "assistant";
  content: string;
};

const openSupportEvent = "vexa:open-support";

export function VexaSupportButton({ children, className, onClick }: {
  children: ReactNode;
  className?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <button
      type="button"
      className={className}
      onClick={(event) => {
        onClick?.(event);
        window.dispatchEvent(new Event(openSupportEvent));
      }}
    >
      {children}
    </button>
  );
}

function focusPanel(button: HTMLButtonElement | null) {
  button?.focus({ preventScroll: true });
}

export default function VexaAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsLogin, setNeedsLogin] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const showSupport = () => setOpen(true);
    window.addEventListener(openSupportEvent, showSupport);
    return () => window.removeEventListener(openSupportEvent, showSupport);
  }, []);

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "أهلاً بيك في الدعم الفني لـ Hire Vexa. أقدر أساعدك في استخدام المنصة. أنا مساعد آلي، وليس موظف دعم مباشر.",
    },
  ]);

  function closeSupport() {
    setOpen(false);
    launcherRef.current?.focus({ preventScroll: true });
  }

  async function sendMessage() {
    if (!input.trim() || loading) return;

    const updatedMessages: Message[] = [
      ...messages,
      {
        role: "user",
        content: input.trim(),
      },
    ];

    setMessages(updatedMessages);
    setInput("");
    setLoading(true);
    setError("");
    setNeedsLogin(false);

    try {
      const response = await fetch("/api/support", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: updatedMessages.slice(-8),
        }),
      });

      const data = await response.json();

      if (response.status === 401) {
        setMessages(messages);
        setInput(input);
        setNeedsLogin(true);
        return;
      }
      if (!response.ok) {
        throw new Error("Support request failed");
      }

      setMessages([
        ...updatedMessages,
        {
          role: "assistant",
          content: data.reply,
        },
      ]);

    } catch {
      setMessages(messages);
      setInput(input);
      setError(
        "تعذر الاتصال بالدعم الفني الآلي. حاول مرة أخرى."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      dir="rtl"
      id="vexa-support"
      className="vexa-support-widget text-slate-900"
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.stopPropagation();
          closeSupport();
        }
      }}
    >
      {open && (
        <section id="vexa-support-panel" aria-label="محادثة الدعم الفني الآلي" className="vexa-support-panel flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">

          <header className="flex items-center gap-3 bg-gradient-to-l from-[#4630b8] to-[#20153f] p-4 text-white">

            <Image src={robotPortrait} alt="" width={40} height={40} unoptimized className="size-10 shrink-0 object-contain" />

            <div className="min-w-0 flex-1">
              <h2 className="font-bold">
                الدعم الفني
              </h2>

              <p className="text-xs text-blue-100">
                مساعد آلي لاستخدام المنصة
              </p>
            </div>

            <button
              ref={focusPanel}
              type="button"
              aria-label="إغلاق المحادثة"
              onClick={closeSupport}
              className="grid size-9 shrink-0 place-items-center rounded-lg text-2xl hover:bg-white/15"
            >
              ×
            </button>

          </header>

          <div
            aria-live="polite"
            className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain bg-slate-50 p-4"
          >
            {messages.map((message, index) => (
              <div
                key={index}
                className={`max-w-[90%] whitespace-pre-wrap rounded-2xl p-3 text-sm leading-7 ${
                  message.role === "user"
                    ? "self-end bg-blue-600 text-white"
                    : "self-start bg-white text-slate-700"
                }`}
              >
                {message.content}
              </div>
            ))}

            {loading && (
              <p className="animate-pulse text-sm text-slate-500">
                المساعد يكتب الآن...
              </p>
            )}

            {needsLogin && (
              <p role="status" className="text-sm text-slate-700">
                <Link href="/login" className="text-blue-700 underline">سجّل الدخول</Link> لإرسال رسالتك لمساعد الدعم.
              </p>
            )}
            {error && (
              <p className="text-sm text-red-600">
                {error}
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex gap-2 border-t border-slate-200 p-3"
          >
            <input
              type="text"
              aria-label="استفسارك"
              value={input}
              maxLength={1000}
              disabled={loading}
              onChange={(e) =>
                setInput(e.target.value)
              }
              placeholder="اكتب استفسارك..."
              className="vexa-ui-field flex-1 text-base sm:text-sm"
            />

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="vexa-ui-primary"
            >
              إرسال
            </button>

          </form>

          <p className="px-3 pb-3 text-center text-xs text-slate-500">
            مساعد آلي - لا تشارك بياناتك الحساسة
          </p>

        </section>
      )}

      <button
        ref={launcherRef}
        aria-expanded={open}
        aria-controls={open ? "vexa-support-panel" : undefined}
        aria-label={open ? "إغلاق مساعد الدعم" : "افتح مساعد الدعم الآلي"}
        title={open ? "إغلاق مساعد الدعم" : "مساعد الدعم الآلي"}
        type="button"
        onClick={() => open ? closeSupport() : setOpen(true)}
        className="vexa-support-launcher"
      >
        <Image
          src={robotPortrait}
          alt=""
          width={48}
          height={48}
          loading="eager"
          unoptimized
          className="vexa-support-portrait"
        />
        <span aria-hidden="true" className="vexa-support-ai">
          AI
        </span>
      </button>

    </div>
  );
}
