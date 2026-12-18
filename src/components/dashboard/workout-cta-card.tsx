"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ChevronRight,
  Clock,
  Dumbbell,
  Play,
  Plus,
  X,
} from "lucide-react";
import {
  computeWorkoutVolume,
  formatElapsedSeconds,
  type WeightUnit,
} from "@/lib/fitness-utils";
import type { TemplateRecord, WorkoutRecord } from "@/lib/store/types";

interface WorkoutCtaCardProps {
  date: string;
  weightUnit: WeightUnit;
  activeWorkout: WorkoutRecord | null;
  dayWorkouts: WorkoutRecord[];
  templates: TemplateRecord[];
  onStartWorkout: (templateId: string | null, name?: string) => Promise<void>;
  starting: boolean;
}

export function WorkoutCtaCard({
  weightUnit,
  activeWorkout,
  dayWorkouts,
  templates,
  onStartWorkout,
  starting,
}: WorkoutCtaCardProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!activeWorkout) return;
    const update = () => {
      const diff = Math.floor(
        (Date.now() - new Date(activeWorkout.startedAt).getTime()) / 1000,
      );
      setElapsedSec(Math.max(0, diff));
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [activeWorkout]);

  const completedToday = dayWorkouts.filter((w) => w.completedAt !== null);

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
      {activeWorkout ? (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              In Progress ·{" "}
              <span className="tabular-nums">
                {formatElapsedSeconds(elapsedSec)}
              </span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
              {activeWorkout.name}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {
                computeWorkoutVolume(activeWorkout.exercises).completedSets
              }{" "}
              of {computeWorkoutVolume(activeWorkout.exercises).totalSets} sets
              logged
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/workout/${activeWorkout.id}`}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 sm:flex-none"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume Workout
            </Link>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold tracking-tight">
              Training Session
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              {completedToday.length > 0
                ? `${completedToday.length} workout logged for this day`
                : "Start from a template or log an ad-hoc lift."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            disabled={starting}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white transition hover:bg-emerald-500 active:scale-[0.99] disabled:opacity-60"
          >
            <Dumbbell className="h-4 w-4" />
            {starting ? "Starting..." : "Start Workout"}
          </button>
        </div>
      )}

      {completedToday.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-[var(--border-subtle)] pt-3">
          {completedToday.map((w) => {
            const stats = computeWorkoutVolume(w.exercises);
            return (
              <Link
                key={w.id}
                href={`/workout/${w.id}`}
                className="flex min-h-12 items-center justify-between rounded-xl bg-[var(--bg-elevated)]/70 px-3.5 py-2.5 transition hover:bg-[var(--bg-elevated)]"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{w.name}</p>
                  <p className="tabular-nums text-xs text-[var(--text-muted)]">
                    {w.exercises.length} exercises · {stats.completedSets} sets
                    {stats.totalVolume > 0
                      ? ` · ${stats.totalVolume.toLocaleString()} ${weightUnit} vol`
                      : ""}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              </Link>
            );
          })}
        </div>
      )}

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Choose workout"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
        >
          <div className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-2xl sm:rounded-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Start Workout</h3>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPickerOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {templates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  disabled={starting}
                  onClick={async () => {
                    setPickerOpen(false);
                    await onStartWorkout(tpl.id);
                  }}
                  className="flex min-h-14 w-full items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-4 py-3 text-left transition hover:border-emerald-500/50"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-sm font-semibold">{tpl.name}</p>
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {tpl.exercises.length > 0
                        ? tpl.exercises.map((e) => e.name).join(" · ")
                        : "Empty template"}
                    </p>
                  </div>
                  <Play className="h-4 w-4 shrink-0 text-emerald-500" />
                </button>
              ))}

              <button
                type="button"
                disabled={starting}
                onClick={async () => {
                  setPickerOpen(false);
                  await onStartWorkout(null, "Quick Workout");
                }}
                className="flex min-h-14 w-full items-center justify-between rounded-xl border border-dashed border-[var(--border-subtle)] px-4 py-3 text-left transition hover:border-emerald-500/50 hover:bg-[var(--bg-elevated)]/40"
              >
                <div>
                  <p className="text-sm font-semibold">Quick Blank Workout</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    Add exercises as you go
                  </p>
                </div>
                <Plus className="h-4 w-4 text-emerald-500" />
              </button>
            </div>

            {templates.length === 0 && (
              <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
                Want preset routines?{" "}
                <Link
                  href="/templates"
                  className="font-medium text-emerald-500 underline"
                >
                  Create a template
                </Link>
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
