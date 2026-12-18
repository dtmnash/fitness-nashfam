"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  Flag,
  Plus,
  Trash2,
} from "lucide-react";
import { AddExerciseSheet } from "@/components/workout/add-exercise-sheet";
import { FinishWorkoutDialog } from "@/components/workout/finish-workout-dialog";
import { RestTimerPill } from "@/components/workout/rest-timer-pill";
import {
  computeWorkoutVolume,
  createClientId,
  formatElapsedSeconds,
  formatPreviousSession,
  normalizeExerciseName,
  type WeightUnit,
  type WorkoutSet,
} from "@/lib/fitness-utils";
import type {
  PreviousSessionRef,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutWithHistory,
} from "@/lib/store/types";

interface ActiveWorkoutViewProps {
  initialData: WorkoutWithHistory;
  weightUnit: WeightUnit;
  defaultRestSeconds: number;
}

export function ActiveWorkoutView({
  initialData,
  weightUnit,
  defaultRestSeconds,
}: ActiveWorkoutViewProps) {
  const router = useRouter();
  const [workout, setWorkout] = useState<WorkoutRecord>(initialData.workout);
  const [previousSessions, setPreviousSessions] = useState<
    Record<string, PreviousSessionRef>
  >(initialData.previousSessions);
  const [templateChanged, setTemplateChanged] = useState(
    initialData.templateChanged,
  );
  const [templateName, setTemplateName] = useState(initialData.templateName);

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const [elapsedSec, setElapsedSec] = useState(0);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const isCompleted = workout.completedAt !== null;

  useEffect(() => {
    if (isCompleted) return;
    const update = () => {
      const diff = Math.floor(
        (Date.now() - new Date(workout.startedAt).getTime()) / 1000,
      );
      setElapsedSec(Math.max(0, diff));
    };
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [workout.startedAt, isCompleted]);

  useEffect(() => {
    if (restSecondsLeft === null || restSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setRestSecondsLeft((prev) => {
        if (prev === null) return null;
        return prev > 0 ? prev - 1 : 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [restSecondsLeft]);

  const persistWorkout = useCallback(
    async (
      nextWorkout: WorkoutRecord,
      extra?: { complete?: boolean; updateTemplate?: boolean; notes?: string },
    ) => {
      setSaveState("saving");
      try {
        const res = await fetch(`/api/workouts/${nextWorkout.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: nextWorkout.name,
            notes: extra?.notes !== undefined ? extra.notes : nextWorkout.notes,
            exercises: nextWorkout.exercises.map((ex, idx) => ({
              id: ex.id,
              name: ex.name,
              sortOrder: idx,
              sets: ex.sets,
            })),
            ...(extra?.complete !== undefined
              ? { complete: extra.complete }
              : {}),
            ...(extra?.updateTemplate !== undefined
              ? { updateTemplate: extra.updateTemplate }
              : {}),
          }),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as WorkoutWithHistory;
        setPreviousSessions(body.previousSessions);
        setTemplateChanged(body.templateChanged);
        setTemplateName(body.templateName);
        setSaveState("saved");
        return body;
      } catch {
        setSaveState("idle");
        return null;
      }
    },
    [],
  );

  function scheduleAutosave(nextWorkout: WorkoutRecord) {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => {
      void persistWorkout(nextWorkout);
    }, 350);
  }

  function commitImmediate(nextWorkout: WorkoutRecord) {
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    setWorkout(nextWorkout);
    void persistWorkout(nextWorkout);
  }

  function updateExerciseList(
    updater: (exercises: WorkoutExerciseRecord[]) => WorkoutExerciseRecord[],
    immediate = false,
  ) {
    const nextExercises = updater(workout.exercises).map((ex, idx) => ({
      ...ex,
      sortOrder: idx,
    }));
    const nextWorkout = { ...workout, exercises: nextExercises };
    setWorkout(nextWorkout);
    if (immediate) {
      commitImmediate(nextWorkout);
    } else {
      scheduleAutosave(nextWorkout);
    }
  }

  function handleAddExercise(name: string) {
    const norm = normalizeExerciseName(name);
    const prev = previousSessions[norm];
    const defaultCount = prev ? Math.max(1, Math.min(5, prev.sets.length)) : 3;

    const newExercise: WorkoutExerciseRecord = {
      id: createClientId(),
      workoutId: workout.id,
      userId: workout.userId,
      name: name.trim(),
      normalizedName: norm,
      sortOrder: workout.exercises.length,
      sets: Array.from({ length: defaultCount }, () => ({
        id: createClientId(),
        weight: null,
        reps: null,
        completed: false,
      })),
    };
    updateExerciseList((prevList) => [...prevList, newExercise], true);
  }

  function handleCopyLast(exerciseId: string) {
    updateExerciseList((list) =>
      list.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const prevRef = previousSessions[ex.normalizedName];
        if (!prevRef || prevRef.sets.length === 0) return ex;
        const nextSets: WorkoutSet[] = ex.sets.map((s, idx) => {
          const fallback = prevRef.sets[idx] ?? prevRef.sets[prevRef.sets.length - 1];
          return {
            ...s,
            weight: s.weight ?? fallback?.weight ?? null,
            reps: s.reps ?? fallback?.reps ?? null,
          };
        });
        return { ...ex, sets: nextSets };
      }),
    true);
  }

  function handleSetInputChange(
    exerciseId: string,
    setId: string,
    field: "weight" | "reps",
    raw: string,
  ) {
    const parsed =
      raw.trim() === ""
        ? null
        : field === "weight"
          ? Math.max(0, Number(raw))
          : Math.max(0, Math.round(Number(raw)));

    if (parsed !== null && Number.isNaN(parsed)) return;

    updateExerciseList(
      (list) =>
        list.map((ex) =>
          ex.id !== exerciseId
            ? ex
            : {
                ...ex,
                sets: ex.sets.map((s) =>
                  s.id !== setId ? s : { ...s, [field]: parsed },
                ),
              },
        ),
      false,
    );
  }

  function handleToggleSetDone(
    exerciseId: string,
    setId: string,
    placeholderWeight: number | null,
    placeholderReps: number | null,
  ) {
    let becameDone = false;
    updateExerciseList(
      (list) =>
        list.map((ex) => {
          if (ex.id !== exerciseId) return ex;
          return {
            ...ex,
            sets: ex.sets.map((s) => {
              if (s.id !== setId) return s;
              const nextCompleted = !s.completed;
              if (nextCompleted) becameDone = true;
              return {
                ...s,
                weight:
                  nextCompleted && s.weight === null
                    ? placeholderWeight
                    : s.weight,
                reps:
                  nextCompleted && s.reps === null ? placeholderReps : s.reps,
                completed: nextCompleted,
              };
            }),
          };
        }),
      true,
    );

    if (becameDone && !isCompleted && defaultRestSeconds > 0) {
      setRestSecondsLeft(defaultRestSeconds);
    }
  }

  function handleAddSet(exerciseId: string) {
    updateExerciseList(
      (list) =>
        list.map((ex) =>
          ex.id !== exerciseId
            ? ex
            : {
                ...ex,
                sets: [
                  ...ex.sets,
                  {
                    id: createClientId(),
                    weight: null,
                    reps: null,
                    completed: false,
                  },
                ],
              },
        ),
      true,
    );
  }

  function handleRemoveSet(exerciseId: string, setId: string) {
    updateExerciseList(
      (list) =>
        list.map((ex) =>
          ex.id !== exerciseId
            ? ex
            : {
                ...ex,
                sets: ex.sets.filter((s) => s.id !== setId),
              },
        ),
      true,
    );
  }

  function handleRemoveExercise(exerciseId: string) {
    updateExerciseList(
      (list) => list.filter((ex) => ex.id !== exerciseId),
      true,
    );
  }

  async function handleFinishConfirm(opts: {
    notes: string;
    updateTemplate: boolean;
  }) {
    setFinishing(true);
    try {
      const updated = await persistWorkout(workout, {
        complete: true,
        updateTemplate: opts.updateTemplate,
        notes: opts.notes,
      });
      if (updated) {
        setFinishOpen(false);
        router.push("/");
      }
    } finally {
      setFinishing(false);
    }
  }

  async function handleDiscardWorkout() {
    const res = await fetch(`/api/workouts/${workout.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      router.push("/");
    }
  }

  const dismissRestTimer = useCallback(() => {
    setRestSecondsLeft(null);
  }, []);

  const stats = useMemo(
    () => computeWorkoutVolume(workout.exercises),
    [workout.exercises],
  );

  return (
    <div className="space-y-4 pb-16">
      <div className="sticky top-14 z-20 -mx-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Link
              href="/"
              aria-label="Back to Today"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0 flex-1">
              <input
                type="text"
                aria-label="Workout name"
                value={workout.name}
                onChange={(e) => {
                  const next = { ...workout, name: e.target.value };
                  setWorkout(next);
                  scheduleAutosave(next);
                }}
                className="w-full truncate rounded-lg bg-transparent px-1 text-base font-bold tracking-tight focus:bg-[var(--bg-card)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <div className="flex items-center gap-2 px-1 text-xs text-[var(--text-muted)]">
                {isCompleted ? (
                  <span className="text-emerald-500 font-medium">
                    Completed ({workout.date})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 tabular-nums text-amber-500 font-medium">
                    <Clock className="h-3 w-3" />
                    {formatElapsedSeconds(elapsedSec)}
                  </span>
                )}
                <span>·</span>
                <span className="tabular-nums">
                  {stats.completedSets}/{stats.totalSets} sets
                </span>
                {saveState === "saving" && <span>· Saving...</span>}
                {saveState === "saved" && (
                  <span className="text-emerald-500">· Saved</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {!confirmDiscard ? (
              <button
                type="button"
                aria-label="Discard workout"
                onClick={() => setConfirmDiscard(true)}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:border-red-500/40 hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleDiscardWorkout}
                className="min-h-10 rounded-xl bg-red-600 px-3 text-xs font-semibold text-white"
              >
                Confirm Delete
              </button>
            )}

            {!isCompleted ? (
              <button
                type="button"
                onClick={() => setFinishOpen(true)}
                className="flex min-h-10 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                <Flag className="h-4 w-4" />
                Finish
              </button>
            ) : (
              <Link
                href="/"
                className="flex min-h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white"
              >
                Done
              </Link>
            )}
          </div>
        </div>
      </div>

      {workout.exercises.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center">
          <p className="text-sm font-medium">No exercises added yet</p>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Tap below to add your first movement.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {workout.exercises.map((exercise) => {
            const prevRef = previousSessions[exercise.normalizedName];
            const lastText = prevRef
              ? formatPreviousSession(prevRef.sets, weightUnit)
              : "";

            return (
              <section
                key={exercise.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold">
                      {exercise.name}
                    </h2>
                    {lastText ? (
                      <p className="mt-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        {lastText}
                      </p>
                    ) : (
                      <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                        No prior session logged
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {prevRef && prevRef.sets.length > 0 && (
                      <button
                        type="button"
                        onClick={() => handleCopyLast(exercise.id)}
                        className="flex min-h-9 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium transition hover:border-emerald-500/40"
                      >
                        <Copy className="h-3.5 w-3.5 text-emerald-500" />
                        Copy Last
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Remove ${exercise.name}`}
                      onClick={() => handleRemoveExercise(exercise.id)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/15 hover:text-red-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mb-1.5 grid grid-cols-[36px_1fr_1fr_52px_32px] items-center gap-2 px-1 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                  <span>Set</span>
                  <span>Weight ({weightUnit})</span>
                  <span>Reps</span>
                  <span className="text-center">Done</span>
                  <span />
                </div>

                <div className="space-y-2">
                  {exercise.sets.map((setItem, idx) => {
                    const prevSet =
                      prevRef?.sets[idx] ??
                      prevRef?.sets[prevRef.sets.length - 1] ??
                      null;
                    const priorRowSet = idx > 0 ? exercise.sets[idx - 1] : null;
                    const phWeight =
                      prevSet?.weight ?? priorRowSet?.weight ?? null;
                    const phReps = prevSet?.reps ?? priorRowSet?.reps ?? null;

                    return (
                      <div
                        key={setItem.id}
                        className={`grid grid-cols-[36px_1fr_1fr_52px_32px] items-center gap-2 rounded-xl px-1 py-1 transition ${
                          setItem.completed ? "bg-emerald-500/10" : ""
                        }`}
                      >
                        <span className="tabular-nums text-center text-sm font-semibold text-[var(--text-muted)]">
                          {idx + 1}
                        </span>

                        <input
                          type="number"
                          inputMode="decimal"
                          step="any"
                          min={0}
                          aria-label={`${exercise.name} set ${idx + 1} weight`}
                          value={setItem.weight ?? ""}
                          placeholder={phWeight !== null ? String(phWeight) : "0"}
                          onChange={(e) =>
                            handleSetInputChange(
                              exercise.id,
                              setItem.id,
                              "weight",
                              e.target.value,
                            )
                          }
                          className="tabular-nums min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-center text-base font-semibold placeholder:text-[var(--text-muted)]/60 focus:border-emerald-500 focus:outline-none"
                        />

                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          aria-label={`${exercise.name} set ${idx + 1} reps`}
                          value={setItem.reps ?? ""}
                          placeholder={phReps !== null ? String(phReps) : "0"}
                          onChange={(e) =>
                            handleSetInputChange(
                              exercise.id,
                              setItem.id,
                              "reps",
                              e.target.value,
                            )
                          }
                          className="tabular-nums min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-center text-base font-semibold placeholder:text-[var(--text-muted)]/60 focus:border-emerald-500 focus:outline-none"
                        />

                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={setItem.completed}
                          aria-label={`Mark ${exercise.name} set ${idx + 1} done`}
                          onClick={() =>
                            handleToggleSetDone(
                              exercise.id,
                              setItem.id,
                              phWeight,
                              phReps,
                            )
                          }
                          className={`flex h-12 w-full items-center justify-center rounded-xl border transition active:scale-95 ${
                            setItem.completed
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-emerald-500/50"
                          }`}
                        >
                          <Check className="h-5 w-5 stroke-[2.75]" />
                        </button>

                        <button
                          type="button"
                          aria-label={`Delete set ${idx + 1}`}
                          onClick={() => handleRemoveSet(exercise.id, setItem.id)}
                          className="flex h-9 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => handleAddSet(exercise.id)}
                  className="mt-3 flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-muted)] transition hover:border-emerald-500/40 hover:text-[var(--text-primary)]"
                >
                  <Plus className="h-4 w-4" />
                  Add Set
                </button>
              </section>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setAddExerciseOpen(true)}
        className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-500/15 dark:text-emerald-400"
      >
        <Plus className="h-5 w-5" />
        Add Exercise
      </button>

      {addExerciseOpen && (
        <AddExerciseSheet
          open={addExerciseOpen}
          weightUnit={weightUnit}
          onClose={() => setAddExerciseOpen(false)}
          onAdd={handleAddExercise}
        />
      )}

      {finishOpen && (
        <FinishWorkoutDialog
          open={finishOpen}
          workoutName={workout.name}
          completedSets={stats.completedSets}
          totalSets={stats.totalSets}
          totalVolume={stats.totalVolume}
          weightUnit={weightUnit}
          templateName={templateName}
          templateChanged={templateChanged}
          initialNotes={workout.notes ?? ""}
          finishing={finishing}
          onClose={() => setFinishOpen(false)}
          onConfirm={handleFinishConfirm}
        />
      )}

      <RestTimerPill
        remainingSeconds={restSecondsLeft}
        onAdjust={(delta) =>
          setRestSecondsLeft((prev) =>
            prev === null ? null : Math.max(5, prev + delta),
          )
        }
        onDismiss={dismissRestTimer}
      />
    </div>
  );
}
