"use client";

import type { MacroTotals } from "@/lib/fitness-utils";
import type { UserPreferencesRecord } from "@/lib/store/types";

interface MacroStripProps {
  totals: MacroTotals;
  preferences: UserPreferencesRecord;
}

export function MacroStrip({ totals, preferences }: MacroStripProps) {
  const items = [
    {
      label: "Calories",
      unit: "kcal",
      value: totals.calories,
      target: preferences.targetCalories,
      barColor: "bg-emerald-500",
    },
    {
      label: "Protein",
      unit: "g",
      value: totals.protein,
      target: preferences.targetProtein,
      barColor: "bg-sky-500",
    },
    {
      label: "Carbs",
      unit: "g",
      value: totals.carbs,
      target: preferences.targetCarbs,
      barColor: "bg-amber-500",
    },
    {
      label: "Fat",
      unit: "g",
      value: totals.fat,
      target: preferences.targetFat,
      barColor: "bg-rose-500",
    },
  ];

  return (
    <section
      aria-label="Daily nutrition totals"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4"
    >
      {items.map((item) => {
        const hasTarget = item.target !== null && item.target > 0;
        const pct = hasTarget
          ? Math.min(100, Math.round((item.value / item.target!) * 100))
          : 0;
        const remaining = hasTarget ? item.target! - item.value : 0;

        return (
          <div
            key={item.label}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 py-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                {item.label}
              </span>
              {hasTarget && (
                <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
                  / {item.target}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="tabular-nums text-2xl font-bold tracking-tight">
                {item.value}
              </span>
              <span className="text-xs text-[var(--text-muted)]">
                {item.unit}
              </span>
            </div>
            {hasTarget && (
              <div className="mt-2">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      remaining < 0 ? "bg-amber-500" : item.barColor
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="mt-1 tabular-nums text-[11px] text-[var(--text-muted)]">
                  {remaining >= 0
                    ? `${remaining} ${item.unit} left`
                    : `${Math.abs(remaining)} ${item.unit} over`}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
