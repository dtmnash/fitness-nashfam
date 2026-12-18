"use client";

import { useState } from "react";
import { CheckCircle2, X } from "lucide-react";
import type { WeightUnit } from "@/lib/fitness-utils";

interface FinishWorkoutDialogProps {
  open: boolean;
  workoutName: string;
  completedSets: number;
  totalSets: number;
  totalVolume: number;
  weightUnit: WeightUnit;
  templateName: string | null;
  templateChanged: boolean;
  initialNotes: string;
  finishing: boolean;
  onClose: () => void;
  onConfirm: (opts: { notes: string; updateTemplate: boolean }) => Promise<void>;
}

export function FinishWorkoutDialog({
  open,
  workoutName,
  completedSets,
  totalSets,
  totalVolume,
  weightUnit,
  templateName,
  templateChanged,
  initialNotes,
  finishing,
  onClose,
  onConfirm,
}: FinishWorkoutDialogProps) {
  const [notes, setNotes] = useState(initialNotes);
  const [updateTemplate, setUpdateTemplate] = useState(templateChanged);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Finish workout"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
    >
      <div className="w-full max-w-md rounded-t-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" />
            <h3 className="text-base font-semibold">Finish {workoutName}</h3>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-muted)]">Sets Completed</p>
            <p className="tabular-nums mt-0.5 text-xl font-bold">
              {completedSets} / {totalSets}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--bg-elevated)] p-3">
            <p className="text-xs text-[var(--text-muted)]">Total Volume</p>
            <p className="tabular-nums mt-0.5 text-xl font-bold">
              {totalVolume.toLocaleString()}{" "}
              <span className="text-xs font-normal text-[var(--text-muted)]">
                {weightUnit}
              </span>
            </p>
          </div>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-[var(--text-muted)]">
            Session Notes (optional)
          </span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="How did the session feel?"
            className="mt-1.5 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </label>

        {templateName && (
          <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2.5 text-sm">
            <input
              type="checkbox"
              checked={updateTemplate}
              onChange={(e) => setUpdateTemplate(e.target.checked)}
              className="h-4 w-4 accent-emerald-500"
            />
            <span>
              Update <strong>{templateName}</strong> template with today&apos;s
              exercises &amp; set counts
            </span>
          </label>
        )}

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 flex-1 rounded-xl border border-[var(--border-subtle)] text-sm font-medium"
          >
            Keep Lifting
          </button>
          <button
            type="button"
            disabled={finishing}
            onClick={() => onConfirm({ notes, updateTemplate })}
            className="min-h-12 flex-1 rounded-xl bg-emerald-600 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
          >
            {finishing ? "Saving..." : "Complete Workout"}
          </button>
        </div>
      </div>
    </div>
  );
}
