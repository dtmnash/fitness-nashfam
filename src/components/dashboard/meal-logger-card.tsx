"use client";

import { useState, type FormEvent } from "react";
import { Loader2, PenLine, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import type { MealRecord, RecentMealShortcut } from "@/lib/store/types";

interface MealLoggerCardProps {
  meals: MealRecord[];
  recentMeals: RecentMealShortcut[];
  onParseMeal: (rawInput: string) => Promise<{ usedFallback?: boolean }>;
  onAddManualMeal: (input: {
    summary: string;
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
    source: "manual" | "repeat";
    rawInput?: string;
  }) => Promise<void>;
  onUpdateMeal: (
    mealId: string,
    patch: {
      summary?: string;
      calories?: number;
      protein?: number;
      carbs?: number;
      fat?: number;
    },
  ) => Promise<void>;
  onDeleteMeal: (mealId: string) => Promise<void>;
}

function MealRow({
  meal,
  onUpdate,
  onDelete,
}: {
  meal: MealRecord;
  onUpdate: MealLoggerCardProps["onUpdateMeal"];
  onDelete: MealLoggerCardProps["onDeleteMeal"];
}) {
  const [summary, setSummary] = useState(meal.summary);
  const [calories, setCalories] = useState(String(meal.calories));
  const [protein, setProtein] = useState(String(meal.protein));
  const [carbs, setCarbs] = useState(String(meal.carbs));
  const [fat, setFat] = useState(String(meal.fat));
  const [savedFlash, setSavedFlash] = useState(false);

  async function commitPatch() {
    const nextSummary = summary.trim() || meal.summary;
    const nextCal = Math.max(0, Math.round(Number(calories) || 0));
    const nextP = Math.max(0, Math.round(Number(protein) || 0));
    const nextC = Math.max(0, Math.round(Number(carbs) || 0));
    const nextF = Math.max(0, Math.round(Number(fat) || 0));

    if (
      nextSummary === meal.summary &&
      nextCal === meal.calories &&
      nextP === meal.protein &&
      nextC === meal.carbs &&
      nextF === meal.fat
    ) {
      return;
    }

    setSummary(nextSummary);
    setCalories(String(nextCal));
    setProtein(String(nextP));
    setCarbs(String(nextC));
    setFat(String(nextF));

    await onUpdate(meal.id, {
      summary: nextSummary,
      calories: nextCal,
      protein: nextP,
      carbs: nextC,
      fat: nextF,
    });
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  }

  return (
    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            aria-label="Meal summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            onBlur={commitPatch}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.currentTarget.blur();
              }
            }}
            className="w-full rounded-md bg-transparent px-1 py-0.5 text-sm font-medium focus:bg-[var(--bg-card)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
          {meal.rawInput && meal.rawInput !== meal.summary && (
            <p className="mt-0.5 truncate px-1 text-[11px] text-[var(--text-muted)]">
              {meal.rawInput}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {savedFlash && (
            <span className="text-[11px] font-medium text-emerald-500">
              Saved
            </span>
          )}
          <button
            type="button"
            aria-label={`Delete ${meal.summary}`}
            onClick={() => onDelete(meal.id)}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-red-500/15 hover:text-red-500"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-4 gap-2">
        {[
          { label: "Cal", value: calories, setValue: setCalories },
          { label: "P (g)", value: protein, setValue: setProtein },
          { label: "C (g)", value: carbs, setValue: setCarbs },
          { label: "F (g)", value: fat, setValue: setFat },
        ].map((field) => (
          <label
            key={field.label}
            className="flex flex-col rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5"
          >
            <span className="text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              {field.label}
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              aria-label={`${meal.summary} ${field.label}`}
              value={field.value}
              onChange={(e) => field.setValue(e.target.value)}
              onBlur={commitPatch}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.currentTarget.blur();
                }
              }}
              className="tabular-nums mt-0.5 w-full bg-transparent text-sm font-semibold focus:outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

export function MealLoggerCard({
  meals,
  recentMeals,
  onParseMeal,
  onAddManualMeal,
  onUpdateMeal,
  onDeleteMeal,
}: MealLoggerCardProps) {
  const [rawInput, setRawInput] = useState("");
  const [parsing, setParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);

  const [manualSummary, setManualSummary] = useState("");
  const [manualCal, setManualCal] = useState("");
  const [manualP, setManualP] = useState("");
  const [manualC, setManualC] = useState("");
  const [manualF, setManualF] = useState("");
  const [savingManual, setSavingManual] = useState(false);

  async function handleAiSubmit(e: FormEvent) {
    e.preventDefault();
    const text = rawInput.trim();
    if (!text || parsing) return;
    setParsing(true);
    setErrorMsg(null);
    try {
      await onParseMeal(text);
      setRawInput("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not parse meal.",
      );
    } finally {
      setParsing(false);
    }
  }

  async function handleManualSubmit(e: FormEvent) {
    e.preventDefault();
    const label = manualSummary.trim();
    if (!label || savingManual) return;
    setSavingManual(true);
    setErrorMsg(null);
    try {
      await onAddManualMeal({
        summary: label,
        calories: Math.max(0, Math.round(Number(manualCal) || 0)),
        protein: Math.max(0, Math.round(Number(manualP) || 0)),
        carbs: Math.max(0, Math.round(Number(manualC) || 0)),
        fat: Math.max(0, Math.round(Number(manualF) || 0)),
        source: "manual",
      });
      setManualSummary("");
      setManualCal("");
      setManualP("");
      setManualC("");
      setManualF("");
      setShowManual(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not save manual meal.",
      );
    } finally {
      setSavingManual(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Meal Log</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Describe a meal for instant macro estimates — tap any number to
            override.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowManual((prev) => !prev)}
          className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[var(--text-muted)] transition hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <PenLine className="h-3.5 w-3.5" />
          {showManual ? "Hide Manual" : "Manual"}
        </button>
      </div>

      <form onSubmit={handleAiSubmit} className="flex gap-2">
        <input
          type="text"
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
          placeholder='e.g. "3 scrambled eggs, 2 turkey sausage links, berries"'
          aria-label="Describe meal for AI macro estimation"
          className="min-h-12 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={parsing || !rawInput.trim()}
          className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
        >
          {parsing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          <span className="hidden sm:inline">
            {parsing ? "Parsing..." : "Log Meal"}
          </span>
        </button>
      </form>

      {errorMsg && (
        <p role="alert" className="mt-2 text-xs text-red-500">
          {errorMsg}
        </p>
      )}

      {showManual && (
        <form
          onSubmit={handleManualSubmit}
          className="mt-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-3 space-y-2.5"
        >
          <input
            type="text"
            required
            value={manualSummary}
            onChange={(e) => setManualSummary(e.target.value)}
            placeholder="Meal name (e.g. Greek Yogurt + Honey)"
            className="min-h-11 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={manualCal}
              onChange={(e) => setManualCal(e.target.value)}
              placeholder="Cal"
              className="tabular-nums min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={manualP}
              onChange={(e) => setManualP(e.target.value)}
              placeholder="P (g)"
              className="tabular-nums min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={manualC}
              onChange={(e) => setManualC(e.target.value)}
              placeholder="C (g)"
              className="tabular-nums min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={manualF}
              onChange={(e) => setManualF(e.target.value)}
              placeholder="F (g)"
              className="tabular-nums min-h-11 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowManual(false)}
              className="min-h-10 rounded-lg px-3 text-xs font-medium text-[var(--text-muted)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingManual || !manualSummary.trim()}
              className="min-h-10 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {savingManual ? "Saving..." : "Save Manual Meal"}
            </button>
          </div>
        </form>
      )}

      {recentMeals.length > 0 && (
        <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
          <span className="shrink-0 text-[11px] font-medium text-[var(--text-muted)]">
            Re-log:
          </span>
          {recentMeals.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() =>
                onAddManualMeal({
                  summary: item.summary,
                  rawInput: item.rawInput,
                  calories: item.calories,
                  protein: item.protein,
                  carbs: item.carbs,
                  fat: item.fat,
                  source: "repeat",
                })
              }
              className="flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 px-3 py-1 text-xs font-medium transition hover:border-emerald-500/50"
            >
              <RotateCcw className="h-3 w-3 text-emerald-500" />
              <span className="max-w-[160px] truncate">{item.summary}</span>
              <span className="tabular-nums text-[var(--text-muted)]">
                {item.calories}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {meals.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-sm text-[var(--text-muted)]">
            No meals logged for this day yet.
          </p>
        ) : (
          meals.map((meal) => (
            <MealRow
              key={meal.id}
              meal={meal}
              onUpdate={onUpdateMeal}
              onDelete={onDeleteMeal}
            />
          ))
        )}
      </div>
    </section>
  );
}
