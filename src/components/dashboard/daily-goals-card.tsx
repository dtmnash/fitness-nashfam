"use client";

import Link from "next/link";
import { Check, SlidersHorizontal } from "lucide-react";
import type { GoalDefinitionRecord } from "@/lib/store/types";

interface DailyGoalsCardProps {
  goals: GoalDefinitionRecord[];
  completedGoalIds: string[];
  onToggleGoal: (goalId: string, nextCompleted: boolean) => void;
}

export function DailyGoalsCard({
  goals,
  completedGoalIds,
  onToggleGoal,
}: DailyGoalsCardProps) {
  const completedSet = new Set(completedGoalIds);
  const doneCount = goals.filter((g) => completedSet.has(g.id)).length;

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Daily Goals</h2>
          <p className="tabular-nums text-xs text-[var(--text-muted)]">
            {doneCount} of {goals.length} complete
          </p>
        </div>
        <Link
          href="/settings"
          className="flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Configure
        </Link>
      </div>

      {goals.length === 0 ? (
        <p className="py-3 text-sm text-[var(--text-muted)]">
          No daily goals active. Add habits in{" "}
          <Link href="/settings" className="text-emerald-500 underline">
            Settings
          </Link>
          .
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {goals.map((goal) => {
            const checked = completedSet.has(goal.id);
            return (
              <button
                key={goal.id}
                type="button"
                role="checkbox"
                aria-checked={checked}
                onClick={() => onToggleGoal(goal.id, !checked)}
                className={`flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] ${
                  checked
                    ? "border-emerald-500/50 bg-emerald-500/10 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 text-[var(--text-primary)] hover:border-emerald-500/30"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                    checked
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-[var(--text-muted)]/40 bg-transparent"
                  }`}
                >
                  {checked && <Check className="h-4 w-4 stroke-[3]" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {goal.label}
                  {!goal.active && (
                    <span className="ml-1.5 text-[11px] text-[var(--text-muted)]">
                      (archived)
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
