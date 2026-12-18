"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Dumbbell,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  computeWorkoutVolume,
  createClientId,
  formatLocalDate,
  type TemplateExercise,
  type WeightUnit,
} from "@/lib/fitness-utils";
import type {
  ExerciseSuggestion,
  TemplateRecord,
  WorkoutRecord,
} from "@/lib/store/types";

interface TemplatesViewProps {
  initialTemplates: TemplateRecord[];
  initialWorkouts: WorkoutRecord[];
  suggestions: ExerciseSuggestion[];
  weightUnit: WeightUnit;
}

export function TemplatesView({
  initialTemplates,
  initialWorkouts,
  suggestions,
  weightUnit,
}: TemplatesViewProps) {
  const router = useRouter();
  const [templates, setTemplates] = useState<TemplateRecord[]>(initialTemplates);
  const [workouts] = useState<WorkoutRecord[]>(initialWorkouts);
  const [startingId, setStartingId] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [formName, setFormName] = useState("");
  const [formExercises, setFormExercises] = useState<TemplateExercise[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function openNewTemplate() {
    setEditingId("new");
    setFormName("");
    setFormExercises([{ id: createClientId(), name: "", defaultSets: 3 }]);
    setErrorMsg(null);
  }

  function openEditTemplate(tpl: TemplateRecord) {
    setEditingId(tpl.id);
    setFormName(tpl.name);
    setFormExercises(
      tpl.exercises.length > 0
        ? tpl.exercises.map((e) => ({ ...e }))
        : [{ id: createClientId(), name: "", defaultSets: 3 }],
    );
    setErrorMsg(null);
  }

  function moveExercise(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= formExercises.length) return;
    setFormExercises((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item!);
      return next;
    });
  }

  async function handleSaveTemplate(e: FormEvent) {
    e.preventDefault();
    const cleanedName = formName.trim();
    const cleanedExercises = formExercises
      .map((ex) => ({
        id: ex.id,
        name: ex.name.trim(),
        defaultSets: Math.max(1, Math.min(20, Math.round(ex.defaultSets || 3))),
      }))
      .filter((ex) => ex.name.length > 0);

    if (!cleanedName) {
      setErrorMsg("Enter a template name.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const isNew = editingId === "new";
      const res = await fetch(
        isNew ? "/api/templates" : `/api/templates/${editingId}`,
        {
          method: isNew ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: cleanedName,
            exercises: cleanedExercises,
          }),
        },
      );
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        template?: TemplateRecord;
      };
      if (!res.ok || !body.template) {
        setErrorMsg(body.error || "Could not save template.");
        return;
      }

      if (isNew) {
        setTemplates((prev) => [...prev, body.template!]);
      } else {
        setTemplates((prev) =>
          prev.map((t) => (t.id === body.template!.id ? body.template! : t)),
        );
      }
      setEditingId(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTemplate(id: string) {
    const res = await fetch(`/api/templates/${id}`, { method: "DELETE" });
    if (res.ok) {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      if (editingId === id) setEditingId(null);
    }
  }

  async function handleStartFromTemplate(templateId: string) {
    setStartingId(templateId);
    try {
      const res = await fetch("/api/workouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: formatLocalDate(),
          templateId,
        }),
      });
      if (!res.ok) return;
      const body = (await res.json()) as { workout: { id: string } };
      router.push(`/workout/${body.workout.id}`);
    } finally {
      setStartingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold tracking-tight">
            Workout Templates
          </h1>
          <p className="text-xs text-[var(--text-muted)]">
            Reusable routines for fast 1-tap gym starts.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewTemplate}
          className="flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
        >
          <Plus className="h-4 w-4" />
          New Template
        </button>
      </div>

      {editingId !== null && (
        <form
          onSubmit={handleSaveTemplate}
          className="rounded-2xl border border-emerald-500/40 bg-[var(--bg-card)] p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">
              {editingId === "new" ? "Create Template" : "Edit Template"}
            </h2>
            <button
              type="button"
              aria-label="Close template editor"
              onClick={() => setEditingId(null)}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-[var(--text-muted)]">
              Template Name
            </span>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Upper A, Push Day, Full Body"
              className="mt-1.5 min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm font-medium focus:border-emerald-500 focus:outline-none"
            />
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Exercises &amp; Default Sets
              </span>
              <button
                type="button"
                onClick={() =>
                  setFormExercises((prev) => [
                    ...prev,
                    { id: createClientId(), name: "", defaultSets: 3 },
                  ])
                }
                className="flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/10"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Exercise
              </button>
            </div>

            <datalist id="exercise-suggestions-list">
              {suggestions.map((s) => (
                <option key={s.normalizedName} value={s.name} />
              ))}
            </datalist>

            {formExercises.map((ex, idx) => (
              <div
                key={ex.id}
                className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 p-2 sm:flex-nowrap"
              >
                <input
                  type="text"
                  list="exercise-suggestions-list"
                  value={ex.name}
                  onChange={(e) =>
                    setFormExercises((prev) =>
                      prev.map((row) =>
                        row.id === ex.id
                          ? { ...row, name: e.target.value }
                          : row,
                      ),
                    )
                  }
                  placeholder={`Exercise ${idx + 1} (e.g. Barbell Bench Press)`}
                  className="min-h-11 min-w-[180px] flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-sm focus:border-emerald-500 focus:outline-none"
                />

                <label className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1.5 text-xs text-[var(--text-muted)]">
                  <span>Sets</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    aria-label={`Default sets for exercise ${idx + 1}`}
                    value={ex.defaultSets}
                    onChange={(e) =>
                      setFormExercises((prev) =>
                        prev.map((row) =>
                          row.id === ex.id
                            ? {
                                ...row,
                                defaultSets: Math.max(
                                  1,
                                  Math.min(20, Number(e.target.value) || 1),
                                ),
                              }
                            : row,
                        ),
                      )
                    }
                    className="tabular-nums w-10 bg-transparent text-center text-sm font-semibold text-[var(--text-primary)] focus:outline-none"
                  />
                </label>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Move up"
                    disabled={idx === 0}
                    onClick={() => moveExercise(idx, -1)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-card)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move down"
                    disabled={idx === formExercises.length - 1}
                    onClick={() => moveExercise(idx, 1)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-card)] disabled:opacity-30"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Remove exercise row"
                    onClick={() =>
                      setFormExercises((prev) =>
                        prev.filter((row) => row.id !== ex.id),
                      )
                    }
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-red-500">
              {errorMsg}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingId(null)}
              className="min-h-11 rounded-xl border border-[var(--border-subtle)] px-4 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Template"}
            </button>
          </div>
        </form>
      )}

      {templates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center">
          <Dumbbell className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
          <p className="mt-2 text-sm font-medium">No templates created yet</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Save your regular routines (e.g., Upper A, Lower A) for 1-tap starts.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="flex flex-col justify-between rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-semibold">{tpl.name}</h2>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Edit ${tpl.name}`}
                      onClick={() => openEditTemplate(tpl)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${tpl.name}`}
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/15 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <ul className="mt-2 space-y-1 text-xs text-[var(--text-muted)]">
                  {tpl.exercises.length === 0 ? (
                    <li>No exercises</li>
                  ) : (
                    tpl.exercises.map((ex) => (
                      <li key={ex.id} className="flex justify-between gap-2">
                        <span className="truncate">{ex.name}</span>
                        <span className="tabular-nums shrink-0">
                          {ex.defaultSets} sets
                        </span>
                      </li>
                    ))
                  )}
                </ul>
              </div>

              <button
                type="button"
                disabled={startingId === tpl.id}
                onClick={() => handleStartFromTemplate(tpl.id)}
                className="mt-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600/15 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-600 hover:text-white dark:text-emerald-400"
              >
                <Play className="h-4 w-4 fill-current" />
                {startingId === tpl.id ? "Starting..." : "Start Workout"}
              </button>
            </div>
          ))}
        </div>
      )}

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <h2 className="mb-3 text-sm font-semibold tracking-tight">
          Recent Workouts
        </h2>
        {workouts.length === 0 ? (
          <p className="py-4 text-sm text-[var(--text-muted)]">
            No workouts logged yet.
          </p>
        ) : (
          <div className="space-y-2">
            {workouts.map((w) => {
              const stats = computeWorkoutVolume(w.exercises);
              return (
                <Link
                  key={w.id}
                  href={`/workout/${w.id}`}
                  className="flex min-h-12 items-center justify-between rounded-xl bg-[var(--bg-elevated)]/60 px-3.5 py-2.5 transition hover:bg-[var(--bg-elevated)]"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {w.name}
                      </span>
                      {w.completedAt === null && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                          In Progress
                        </span>
                      )}
                    </div>
                    <p className="tabular-nums text-xs text-[var(--text-muted)]">
                      {w.date} · {stats.completedSets} sets
                      {stats.totalVolume > 0
                        ? ` · ${stats.totalVolume.toLocaleString()} ${weightUnit}`
                        : ""}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
