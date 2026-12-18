"use client";

import { useEffect, useState } from "react";
import { Plus, Search, X } from "lucide-react";
import {
  formatPreviousSession,
  normalizeExerciseName,
  type WeightUnit,
} from "@/lib/fitness-utils";
import type { ExerciseSuggestion } from "@/lib/store/types";

interface AddExerciseSheetProps {
  open: boolean;
  weightUnit: WeightUnit;
  onClose: () => void;
  onAdd: (exerciseName: string) => void;
}

export function AddExerciseSheet({
  open,
  weightUnit,
  onClose,
  onAdd,
}: AddExerciseSheetProps) {
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<ExerciseSuggestion[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/exercises/suggestions?q=${encodeURIComponent(query.trim())}`,
        );
        if (!res.ok || cancelled) return;
        const body = (await res.json()) as {
          suggestions: ExerciseSuggestion[];
        };
        if (!cancelled) setSuggestions(body.suggestions);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 60);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  if (!open) return null;

  const trimmed = query.trim();
  const normalizedTyped = normalizeExerciseName(trimmed);
  const exactExists = suggestions.some(
    (s) => s.normalizedName === normalizedTyped,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add exercise"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
    >
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-base font-semibold">Add Exercise</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && trimmed) {
                e.preventDefault();
                onAdd(trimmed);
                onClose();
              }
            }}
            placeholder="Search past lifts or type a new movement..."
            className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] pl-10 pr-4 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto pr-0.5">
          {trimmed && !exactExists && (
            <button
              type="button"
              onClick={() => {
                onAdd(trimmed);
                onClose();
              }}
              className="flex min-h-12 w-full items-center justify-between rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-left text-sm font-semibold text-emerald-600 dark:text-emerald-400"
            >
              <span>Add &ldquo;{trimmed}&rdquo;</span>
              <Plus className="h-4 w-4" />
            </button>
          )}

          {loading && suggestions.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              Loading exercises...
            </p>
          ) : suggestions.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--text-muted)]">
              Type an exercise name above to add it to this session.
            </p>
          ) : (
            suggestions.map((item) => {
              const lastStr = formatPreviousSession(
                item.lastSets,
                weightUnit,
              );
              return (
                <button
                  key={item.normalizedName}
                  type="button"
                  onClick={() => {
                    onAdd(item.name);
                    onClose();
                  }}
                  className="flex min-h-12 w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 text-left transition hover:border-emerald-500/50"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-medium">{item.name}</p>
                    {lastStr && (
                      <p className="truncate text-xs text-[var(--text-muted)]">
                        {lastStr}
                      </p>
                    )}
                  </div>
                  <Plus className="h-4 w-4 shrink-0 text-emerald-500" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
