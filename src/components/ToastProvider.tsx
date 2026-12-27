"use client";

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/format";
import { AlertIcon, CheckIcon, InfoIcon } from "./Icons";

type Tone = "success" | "error" | "info";
type Toast = { id: number; message: string; tone: Tone };

const ToastContext = createContext<{ toast: (message: string, tone?: Tone) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);

  const toast = useCallback((message: string, tone: Tone = "success") => {
    const id = ++nextId.current;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-0 top-20 z-[130] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cn(
              "animate-pop flex max-w-md items-center gap-2.5 rounded-full border px-4 py-2.5 text-sm font-semibold shadow-[var(--shadow-pop)]",
              t.tone === "success" && "border-basil/20 bg-white text-ink",
              t.tone === "error" && "border-danger/25 bg-white text-danger",
              t.tone === "info" && "border-line bg-white text-ink-soft"
            )}
          >
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white",
                t.tone === "success" && "bg-basil",
                t.tone === "error" && "bg-danger",
                t.tone === "info" && "bg-ink-soft"
              )}
            >
              {t.tone === "success" && <CheckIcon size={14} />}
              {t.tone === "error" && <AlertIcon size={14} />}
              {t.tone === "info" && <InfoIcon size={14} />}
            </span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside ToastProvider");
  return ctx;
}
