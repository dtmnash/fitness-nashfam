"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { DailyGoalsCard } from "@/components/dashboard/daily-goals-card";
import { MacroStrip } from "@/components/dashboard/macro-strip";
import { MealLoggerCard } from "@/components/dashboard/meal-logger-card";
import { WorkoutCtaCard } from "@/components/dashboard/workout-cta-card";
import { useTheme } from "@/components/theme-provider";
import {
  computeMacroTotals,
  formatDateHeading,
  formatLocalDate,
  shiftLocalDate,
} from "@/lib/fitness-utils";
import type { DashboardPayload } from "@/lib/store/types";

interface TodayDashboardProps {
  initialData: DashboardPayload;
}

export function TodayDashboard({ initialData }: TodayDashboardProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const [todayDate, setTodayDate] = useState(initialData.date);
  const [selectedDate, setSelectedDate] = useState(initialData.date);
  const [data, setData] = useState<DashboardPayload>(initialData);
  const [loadingDate, setLoadingDate] = useState(false);
  const [startingWorkout, setStartingWorkout] = useState(false);

  const loadDate = useCallback(async (dateStr: string) => {
    setLoadingDate(true);
    try {
      const res = await fetch(`/api/dashboard?date=${encodeURIComponent(dateStr)}`);
      if (res.status === 401 || res.status === 403) {
        router.push("/sign-in");
        return;
      }
      if (!res.ok) return;
      const next = (await res.json()) as DashboardPayload;
      setData(next);
    } finally {
      setLoadingDate(false);
    }
  }, [router]);

  useEffect(() => {
    // Sync client browser local date on mount (e.g., evening US timezone vs UTC server)
    const clientToday = formatLocalDate();
    if (clientToday === initialData.date) return;

    let cancelled = false;
    void (async () => {
      const res = await fetch(
        `/api/dashboard?date=${encodeURIComponent(clientToday)}`,
      );
      if (!res.ok || cancelled) return;
      const next = (await res.json()) as DashboardPayload;
      if (cancelled) return;
      setTodayDate(clientToday);
      setSelectedDate(clientToday);
      setData(next);
    })();

    return () => {
      cancelled = true;
    };
  }, [initialData.date]);

  useEffect(() => {
    const stored = window.localStorage.getItem("nashfam-fitness-theme");
    if (!stored && data.preferences.theme) {
      setTheme(data.preferences.theme);
    }
  }, [data.preferences.theme, setTheme]);

  function changeDate(nextDate: string) {
    setSelectedDate(nextDate);
    void loadDate(nextDate);
  }

  async function handleStartWorkout(templateId: string | null, name?: string) {
    setStartingWorkout(true);
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: selectedDate,
          templateId,
          name,
        }),
      });
      if (!res.ok) return;
      const payload = (await res.json()) as { workout: { id: string } };
      router.push(`/workout/${payload.workout.id}`);
    } finally {
      setStartingWorkout(false);
    }
  }

  async function handleToggleGoal(goalId: string, nextCompleted: boolean) {
    const prevIds = data.completedGoalIds;
    const nextIds = nextCompleted
      ? [...new Set([...prevIds, goalId])]
      : prevIds.filter((id) => id !== goalId);

    setData((prev) => ({ ...prev, completedGoalIds: nextIds }));

    const res = await fetch("/api/goals/daily", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: selectedDate,
        goalId,
        completed: nextCompleted,
      }),
    });

    if (!res.ok) {
      setData((prev) => ({ ...prev, completedGoalIds: prevIds }));
      return;
    }

    const updated = (await res.json()) as { completedGoalIds: string[] };
    setData((prev) => ({
      ...prev,
      completedGoalIds: updated.completedGoalIds,
    }));
  }

  async function handleParseMeal(rawInput: string) {
    const res = await fetch("/api/meals/parse", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawInput, date: selectedDate }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      meal?: DashboardPayload["meals"][number];
      usedFallback?: boolean;
    };
    if (!res.ok || !body.meal) {
      throw new Error(body.error || "Could not parse meal.");
    }
    const createdMeal = body.meal;
    setData((prev) => {
      const meals = [...prev.meals, createdMeal];
      return {
        ...prev,
        meals,
        macroTotals: computeMacroTotals(meals),
        recentMeals: [
          {
            id: createdMeal.id,
            summary: createdMeal.summary,
            rawInput: createdMeal.rawInput,
            calories: createdMeal.calories,
            protein: createdMeal.protein,
            carbs: createdMeal.carbs,
            fat: createdMeal.fat,
          },
          ...prev.recentMeals.filter(
            (r) =>
              r.summary.trim().toLowerCase() !==
              createdMeal.summary.trim().toLowerCase(),
          ),
        ].slice(0, 6),
      };
    });
    return { usedFallback: body.usedFallback };
  }

  async function handleAddManualMeal(input: {
    summary: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    source: "manual" | "repeat";
    rawInput?: string;
  }) {
    const res = await fetch("/api/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...input, date: selectedDate }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      error?: string;
      meal?: DashboardPayload["meals"][number];
    };
    if (!res.ok || !body.meal) {
      throw new Error(body.error || "Could not save meal.");
    }
    const createdMeal = body.meal;
    setData((prev) => {
      const meals = [...prev.meals, createdMeal];
      return {
        ...prev,
        meals,
        macroTotals: computeMacroTotals(meals),
      };
    });
  }

  async function handleUpdateMeal(
    mealId: string,
    patch: {
      summary?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
    },
  ) {
    const res = await fetch(`/api/meals/${mealId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return;
    const body = (await res.json()) as {
      meal: DashboardPayload["meals"][number];
    };
    setData((prev) => {
      const meals = prev.meals.map((m) => (m.id === mealId ? body.meal : m));
      return {
        ...prev,
        meals,
        macroTotals: computeMacroTotals(meals),
      };
    });
  }

  async function handleDeleteMeal(mealId: string) {
    const res = await fetch(`/api/meals/${mealId}`, { method: "DELETE" });
    if (!res.ok) return;
    setData((prev) => {
      const meals = prev.meals.filter((m) => m.id !== mealId);
      return {
        ...prev,
        meals,
        macroTotals: computeMacroTotals(meals),
      };
    });
  }

  const heading = formatDateHeading(selectedDate, todayDate);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => changeDate(shiftLocalDate(selectedDate, -1))}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] transition hover:bg-[var(--bg-elevated)]"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <label className="relative flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3.5 text-sm font-semibold">
            <CalendarDays className="h-4 w-4 text-emerald-500" />
            <span>{heading}</span>
            <span className="tabular-nums text-xs font-normal text-[var(--text-muted)]">
              {selectedDate}
            </span>
            <input
              type="date"
              aria-label="Pick date"
              value={selectedDate}
              onChange={(e) => {
                if (e.target.value) changeDate(e.target.value);
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
            />
          </label>

          <button
            type="button"
            aria-label="Next day"
            onClick={() => changeDate(shiftLocalDate(selectedDate, 1))}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] transition hover:bg-[var(--bg-elevated)]"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {loadingDate && (
            <span className="text-xs text-[var(--text-muted)]">Syncing...</span>
          )}
          {selectedDate !== todayDate && (
            <button
              type="button"
              onClick={() => changeDate(todayDate)}
              className="min-h-10 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
            >
              Jump to Today
            </button>
          )}
        </div>
      </div>

      <MacroStrip totals={data.macroTotals} preferences={data.preferences} />

      <WorkoutCtaCard
        date={selectedDate}
        weightUnit={data.preferences.weightUnit}
        activeWorkout={data.activeWorkout}
        dayWorkouts={data.dayWorkouts}
        templates={data.templates}
        onStartWorkout={handleStartWorkout}
        starting={startingWorkout}
      />

      <DailyGoalsCard
        goals={data.goals}
        completedGoalIds={data.completedGoalIds}
        onToggleGoal={handleToggleGoal}
      />

      <MealLoggerCard
        meals={data.meals}
        recentMeals={data.recentMeals}
        onParseMeal={handleParseMeal}
        onAddManualMeal={handleAddManualMeal}
        onUpdateMeal={handleUpdateMeal}
        onDeleteMeal={handleDeleteMeal}
      />
    </div>
  );
}
