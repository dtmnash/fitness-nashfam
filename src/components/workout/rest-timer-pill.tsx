"use client";

import { useEffect } from "react";
import { Timer, X } from "lucide-react";
import { formatElapsedSeconds } from "@/lib/fitness-utils";

interface RestTimerPillProps {
  remainingSeconds: number | null;
  onAdjust: (deltaSeconds: number) => void;
  onDismiss: () => void;
}

export function RestTimerPill({
  remainingSeconds,
  onAdjust,
  onDismiss,
}: RestTimerPillProps) {
  const finishedFlash = remainingSeconds === 0;

  useEffect(() => {
    if (remainingSeconds !== 0) return;
    const t = window.setTimeout(() => {
      onDismiss();
    }, 3000);
    return () => window.clearTimeout(t);
  }, [remainingSeconds, onDismiss]);

  if (remainingSeconds === null) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border px-3.5 py-2 shadow-2xl backdrop-blur md:bottom-6 ${
        finishedFlash
          ? "border-emerald-500 bg-emerald-600 text-white"
          : "border-amber-500/40 bg-[var(--bg-card)]/95 text-[var(--text-primary)]"
      }`}
    >
      <Timer
        className={`h-4 w-4 ${
          finishedFlash ? "text-white" : "text-amber-500"
        }`}
      />
      <span className="tabular-nums min-w-[44px] text-sm font-bold">
        {remainingSeconds === 0
          ? "Go!"
          : formatElapsedSeconds(remainingSeconds)}
      </span>

      {remainingSeconds > 0 && (
        <>
          <button
            type="button"
            onClick={() => onAdjust(-15)}
            className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold hover:opacity-80"
          >
            -15s
          </button>
          <button
            type="button"
            onClick={() => onAdjust(30)}
            className="rounded-full bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold hover:opacity-80"
          >
            +30s
          </button>
        </>
      )}

      <button
        type="button"
        aria-label="Skip rest timer"
        onClick={onDismiss}
        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-black/15"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
