import { and, asc, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { ensureSchema } from "@/db/ensure-schema";
import {
  allowedEmails,
  dailyGoalLogs,
  goalDefinitions,
  meals,
  session as sessionTable,
  templates,
  user as userTable,
  userPreferences,
  workoutExercises,
  workouts,
} from "@/db/schema";
import { getAdminEmails, isAdminEmail, normalizeEmail } from "@/lib/config";
import {
  STARTER_GOALS,
  computeMacroTotals,
  createClientId,
  normalizeExerciseName,
} from "@/lib/fitness-utils";
import type {
  AllowedEmailRecord,
  CreateMealInput,
  DashboardPayload,
  ExerciseSuggestion,
  FitnessStore,
  GoalDefinitionRecord,
  MealRecord,
  PreviousSessionRef,
  RecentMealShortcut,
  TemplateRecord,
  UpdateMealInput,
  UpdatePreferencesInput,
  UpdateWorkoutInput,
  UserPreferencesRecord,
  WorkoutExerciseRecord,
  WorkoutRecord,
  WorkoutWithHistory,
} from "./types";

function mapPreferences(
  row: typeof userPreferences.$inferSelect,
): UserPreferencesRecord {
  return {
    userId: row.userId,
    weightUnit: row.weightUnit,
    theme: row.theme,
    defaultRestSeconds: row.defaultRestSeconds,
    targetCalories: row.targetCalories,
    targetProtein: row.targetProtein,
    targetCarbs: row.targetCarbs,
    targetFat: row.targetFat,
    starterGoalsSeeded: row.starterGoalsSeeded,
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapTemplate(row: typeof templates.$inferSelect): TemplateRecord {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    exercises: row.exercises,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapMeal(row: typeof meals.$inferSelect): MealRecord {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    rawInput: row.rawInput,
    summary: row.summary,
    calories: row.calories,
    protein: row.protein,
    carbs: row.carbs,
    fat: row.fat,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapGoal(row: typeof goalDefinitions.$inferSelect): GoalDefinitionRecord {
  return {
    id: row.id,
    userId: row.userId,
    label: row.label,
    active: row.active,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapWorkoutExercise(
  row: typeof workoutExercises.$inferSelect,
): WorkoutExerciseRecord {
  return {
    id: row.id,
    workoutId: row.workoutId,
    userId: row.userId,
    name: row.name,
    normalizedName: row.normalizedName,
    sortOrder: row.sortOrder,
    sets: row.sets,
  };
}

function mapWorkout(
  row: typeof workouts.$inferSelect,
  exercises: WorkoutExerciseRecord[],
): WorkoutRecord {
  return {
    id: row.id,
    userId: row.userId,
    date: row.date,
    templateId: row.templateId,
    name: row.name,
    startedAt: row.startedAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    notes: row.notes,
    exercises,
  };
}

function didWorkoutDivergeFromTemplate(
  workout: WorkoutRecord,
  template: TemplateRecord | undefined,
): boolean {
  if (!template) return false;
  if (workout.exercises.length !== template.exercises.length) return true;
  return workout.exercises.some((ex, idx) => {
    const tplEx = template.exercises[idx];
    if (!tplEx) return true;
    return (
      normalizeExerciseName(ex.name) !== normalizeExerciseName(tplEx.name) ||
      ex.sets.length !== tplEx.defaultSets
    );
  });
}

export class PostgresFitnessStore implements FitnessStore {
  async ensureUserInitialized(userId: string): Promise<UserPreferencesRecord> {
    await ensureSchema();
    const db = getDb();
    let [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, userId));

    if (!prefs) {
      await db
        .insert(userPreferences)
        .values({
          userId,
          weightUnit: "lbs",
          theme: "dark",
          defaultRestSeconds: 90,
          starterGoalsSeeded: false,
        })
        .onConflictDoNothing();

      [prefs] = await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId));
    }

    if (prefs && !prefs.starterGoalsSeeded) {
      const existingGoals = await db
        .select({ id: goalDefinitions.id })
        .from(goalDefinitions)
        .where(eq(goalDefinitions.userId, userId))
        .limit(1);

      if (existingGoals.length === 0) {
        await db.insert(goalDefinitions).values(
          STARTER_GOALS.map((label, idx) => ({
            id: createClientId(),
            userId,
            label,
            active: true,
            sortOrder: idx,
          })),
        );
      }

      const [updated] = await db
        .update(userPreferences)
        .set({ starterGoalsSeeded: true, updatedAt: new Date() })
        .where(eq(userPreferences.userId, userId))
        .returning();
      if (updated) {
        prefs = updated;
      }
    }

    if (!prefs) {
      throw new Error("Failed to initialize user preferences.");
    }
    return mapPreferences(prefs);
  }

  private async hydrateWorkouts(
    userId: string,
    workoutRows: Array<typeof workouts.$inferSelect>,
  ): Promise<WorkoutRecord[]> {
    if (workoutRows.length === 0) return [];
    const db = getDb();
    const ids = workoutRows.map((w) => w.id);
    const exRows = await db
      .select()
      .from(workoutExercises)
      .where(
        and(
          eq(workoutExercises.userId, userId),
          inArray(workoutExercises.workoutId, ids),
        ),
      )
      .orderBy(asc(workoutExercises.sortOrder));

    const byWorkout = new Map<string, WorkoutExerciseRecord[]>();
    for (const row of exRows) {
      const arr = byWorkout.get(row.workoutId) ?? [];
      arr.push(mapWorkoutExercise(row));
      byWorkout.set(row.workoutId, arr);
    }

    return workoutRows.map((w) => mapWorkout(w, byWorkout.get(w.id) ?? []));
  }

  async getDashboard(userId: string, date: string): Promise<DashboardPayload> {
    const db = getDb();
    const preferences = await this.ensureUserInitialized(userId);

    const [
      dayMealRows,
      recentMealRows,
      goalRows,
      dailyLogRows,
      dayWorkoutRows,
      activeWorkoutRows,
      templateRows,
    ] = await Promise.all([
      db
        .select()
        .from(meals)
        .where(and(eq(meals.userId, userId), eq(meals.date, date)))
        .orderBy(asc(meals.createdAt)),
      db
        .select()
        .from(meals)
        .where(eq(meals.userId, userId))
        .orderBy(desc(meals.createdAt))
        .limit(40),
      db
        .select()
        .from(goalDefinitions)
        .where(eq(goalDefinitions.userId, userId))
        .orderBy(asc(goalDefinitions.sortOrder)),
      db
        .select()
        .from(dailyGoalLogs)
        .where(
          and(eq(dailyGoalLogs.userId, userId), eq(dailyGoalLogs.date, date)),
        )
        .limit(1),
      db
        .select()
        .from(workouts)
        .where(and(eq(workouts.userId, userId), eq(workouts.date, date)))
        .orderBy(desc(workouts.startedAt)),
      db
        .select()
        .from(workouts)
        .where(
          and(eq(workouts.userId, userId), sql`${workouts.completedAt} IS NULL`),
        )
        .orderBy(desc(workouts.startedAt))
        .limit(1),
      db
        .select()
        .from(templates)
        .where(eq(templates.userId, userId))
        .orderBy(asc(templates.sortOrder)),
    ]);

    const mappedDayMeals = dayMealRows.map(mapMeal);

    const seenSummaries = new Set<string>();
    const recentMeals: RecentMealShortcut[] = [];
    for (const m of recentMealRows) {
      const key = m.summary.trim().toLowerCase();
      if (seenSummaries.has(key)) continue;
      seenSummaries.add(key);
      recentMeals.push({
        id: m.id,
        summary: m.summary,
        rawInput: m.rawInput,
        calories: m.calories,
        protein: m.protein,
        carbs: m.carbs,
        fat: m.fat,
      });
      if (recentMeals.length >= 6) break;
    }

    const completedGoalIds = dailyLogRows[0]?.completedGoalIds ?? [];
    const completedSet = new Set(completedGoalIds);
    const goals = goalRows
      .map(mapGoal)
      .filter((g) => g.active || completedSet.has(g.id));

    const combinedWorkouts = new Map<string, typeof workouts.$inferSelect>();
    for (const row of [...dayWorkoutRows, ...activeWorkoutRows]) {
      combinedWorkouts.set(row.id, row);
    }
    const hydratedAll = await this.hydrateWorkouts(userId, [
      ...combinedWorkouts.values(),
    ]);
    const hydratedMap = new Map(hydratedAll.map((w) => [w.id, w]));

    const dayWorkouts = dayWorkoutRows
      .map((r) => hydratedMap.get(r.id))
      .filter((w): w is WorkoutRecord => Boolean(w));
    const activeWorkout = activeWorkoutRows[0]
      ? (hydratedMap.get(activeWorkoutRows[0].id) ?? null)
      : null;

    return {
      date,
      preferences,
      meals: mappedDayMeals,
      macroTotals: computeMacroTotals(mappedDayMeals),
      recentMeals,
      goals,
      completedGoalIds,
      dayWorkouts,
      activeWorkout,
      templates: templateRows.map(mapTemplate),
    };
  }

  async getPreferences(userId: string): Promise<UserPreferencesRecord> {
    return this.ensureUserInitialized(userId);
  }

  async updatePreferences(
    userId: string,
    input: UpdatePreferencesInput,
  ): Promise<UserPreferencesRecord> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const [updated] = await db
      .update(userPreferences)
      .set({
        ...input,
        updatedAt: new Date(),
      })
      .where(eq(userPreferences.userId, userId))
      .returning();

    if (!updated) {
      throw new Error("Preferences record not found.");
    }
    return mapPreferences(updated);
  }

  async createMeal(userId: string, input: CreateMealInput): Promise<MealRecord> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const [created] = await db
      .insert(meals)
      .values({
        id: createClientId(),
        userId,
        date: input.date,
        rawInput: input.rawInput,
        summary: input.summary,
        calories: Math.max(0, Math.round(input.calories)),
        protein: Math.max(0, Math.round(input.protein)),
        carbs: Math.max(0, Math.round(input.carbs)),
        fat: Math.max(0, Math.round(input.fat)),
        source: input.source,
      })
      .returning();
    return mapMeal(created!);
  }

  async updateMeal(
    userId: string,
    mealId: string,
    input: UpdateMealInput,
  ): Promise<MealRecord | null> {
    const db = getDb();
    const patch: Partial<typeof meals.$inferInsert> = {};
    if (input.summary !== undefined) patch.summary = input.summary;
    if (input.calories !== undefined)
      patch.calories = Math.max(0, Math.round(input.calories));
    if (input.protein !== undefined)
      patch.protein = Math.max(0, Math.round(input.protein));
    if (input.carbs !== undefined)
      patch.carbs = Math.max(0, Math.round(input.carbs));
    if (input.fat !== undefined)
      patch.fat = Math.max(0, Math.round(input.fat));

    if (Object.keys(patch).length === 0) {
      const [existing] = await db
        .select()
        .from(meals)
        .where(and(eq(meals.id, mealId), eq(meals.userId, userId)));
      return existing ? mapMeal(existing) : null;
    }

    const [updated] = await db
      .update(meals)
      .set(patch)
      .where(and(eq(meals.id, mealId), eq(meals.userId, userId)))
      .returning();

    return updated ? mapMeal(updated) : null;
  }

  async deleteMeal(userId: string, mealId: string): Promise<boolean> {
    await ensureSchema();
    const db = getDb();
    const deleted = await db
      .delete(meals)
      .where(and(eq(meals.id, mealId), eq(meals.userId, userId)))
      .returning({ id: meals.id });
    return deleted.length > 0;
  }

  async listGoals(userId: string): Promise<GoalDefinitionRecord[]> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const rows = await db
      .select()
      .from(goalDefinitions)
      .where(eq(goalDefinitions.userId, userId))
      .orderBy(asc(goalDefinitions.sortOrder));
    return rows.map(mapGoal);
  }

  async createGoal(userId: string, label: string): Promise<GoalDefinitionRecord> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const existing = await db
      .select({ sortOrder: goalDefinitions.sortOrder })
      .from(goalDefinitions)
      .where(eq(goalDefinitions.userId, userId));
    const maxOrder = existing.reduce((max, g) => Math.max(max, g.sortOrder), -1);

    const [created] = await db
      .insert(goalDefinitions)
      .values({
        id: createClientId(),
        userId,
        label: label.trim(),
        active: true,
        sortOrder: maxOrder + 1,
      })
      .returning();

    return mapGoal(created!);
  }

  async updateGoal(
    userId: string,
    goalId: string,
    input: { label?: string; active?: boolean; sortOrder?: number },
  ): Promise<GoalDefinitionRecord | null> {
    const db = getDb();
    const patch: Partial<typeof goalDefinitions.$inferInsert> = {};
    if (input.label !== undefined) patch.label = input.label.trim();
    if (input.active !== undefined) patch.active = input.active;
    if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;

    const [updated] = await db
      .update(goalDefinitions)
      .set(patch)
      .where(and(eq(goalDefinitions.id, goalId), eq(goalDefinitions.userId, userId)))
      .returning();

    return updated ? mapGoal(updated) : null;
  }

  async deleteGoal(userId: string, goalId: string): Promise<boolean> {
    await ensureSchema();
    const db = getDb();
    const deleted = await db
      .delete(goalDefinitions)
      .where(and(eq(goalDefinitions.id, goalId), eq(goalDefinitions.userId, userId)))
      .returning({ id: goalDefinitions.id });
    return deleted.length > 0;
  }

  async setDailyGoalCompleted(
    userId: string,
    date: string,
    goalId: string,
    completed: boolean,
  ): Promise<string[]> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const [existing] = await db
      .select()
      .from(dailyGoalLogs)
      .where(and(eq(dailyGoalLogs.userId, userId), eq(dailyGoalLogs.date, date)));

    const current = new Set(existing?.completedGoalIds ?? []);
    if (completed) {
      current.add(goalId);
    } else {
      current.delete(goalId);
    }
    const next = [...current];

    if (existing) {
      await db
        .update(dailyGoalLogs)
        .set({ completedGoalIds: next, updatedAt: new Date() })
        .where(
          and(eq(dailyGoalLogs.userId, userId), eq(dailyGoalLogs.date, date)),
        );
    } else {
      await db
        .insert(dailyGoalLogs)
        .values({
          userId,
          date,
          completedGoalIds: next,
        })
        .onConflictDoUpdate({
          target: [dailyGoalLogs.userId, dailyGoalLogs.date],
          set: { completedGoalIds: next, updatedAt: new Date() },
        });
    }

    return next;
  }

  async listTemplates(userId: string): Promise<TemplateRecord[]> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const rows = await db
      .select()
      .from(templates)
      .where(eq(templates.userId, userId))
      .orderBy(asc(templates.sortOrder));
    return rows.map(mapTemplate);
  }

  async createTemplate(
    userId: string,
    input: {
      name: string;
      exercises: Array<{ id?: string; name: string; defaultSets: number }>;
    },
  ): Promise<TemplateRecord> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const existing = await db
      .select({ sortOrder: templates.sortOrder })
      .from(templates)
      .where(eq(templates.userId, userId));
    const maxOrder = existing.reduce((max, t) => Math.max(max, t.sortOrder), -1);

    const [created] = await db
      .insert(templates)
      .values({
        id: createClientId(),
        userId,
        name: input.name.trim(),
        exercises: input.exercises.map((ex) => ({
          id: ex.id || createClientId(),
          name: ex.name.trim(),
          defaultSets: Math.max(1, Math.min(20, Math.round(ex.defaultSets))),
        })),
        sortOrder: maxOrder + 1,
      })
      .returning();

    return mapTemplate(created!);
  }

  async updateTemplate(
    userId: string,
    templateId: string,
    input: {
      name?: string;
      exercises?: Array<{ id?: string; name: string; defaultSets: number }>;
      sortOrder?: number;
    },
  ): Promise<TemplateRecord | null> {
    const db = getDb();
    const patch: Partial<typeof templates.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) patch.name = input.name.trim();
    if (input.sortOrder !== undefined) patch.sortOrder = input.sortOrder;
    if (input.exercises !== undefined) {
      patch.exercises = input.exercises.map((ex) => ({
        id: ex.id || createClientId(),
        name: ex.name.trim(),
        defaultSets: Math.max(1, Math.min(20, Math.round(ex.defaultSets))),
      }));
    }

    const [updated] = await db
      .update(templates)
      .set(patch)
      .where(and(eq(templates.id, templateId), eq(templates.userId, userId)))
      .returning();

    return updated ? mapTemplate(updated) : null;
  }

  async deleteTemplate(userId: string, templateId: string): Promise<boolean> {
    await ensureSchema();
    const db = getDb();
    const deleted = await db
      .delete(templates)
      .where(and(eq(templates.id, templateId), eq(templates.userId, userId)))
      .returning({ id: templates.id });
    return deleted.length > 0;
  }

  async listWorkouts(userId: string, limit = 25): Promise<WorkoutRecord[]> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const rows = await db
      .select()
      .from(workouts)
      .where(eq(workouts.userId, userId))
      .orderBy(desc(workouts.startedAt))
      .limit(limit);
    return this.hydrateWorkouts(userId, rows);
  }

  async startWorkout(
    userId: string,
    input: { date: string; templateId?: string | null; name?: string },
  ): Promise<WorkoutWithHistory> {
    await this.ensureUserInitialized(userId);
    const db = getDb();

    let template: TemplateRecord | undefined;
    if (input.templateId) {
      const [row] = await db
        .select()
        .from(templates)
        .where(
          and(
            eq(templates.id, input.templateId),
            eq(templates.userId, userId),
          ),
        );
      if (row) template = mapTemplate(row);
    }

    const workoutId = createClientId();
    const [createdWorkout] = await db
      .insert(workouts)
      .values({
        id: workoutId,
        userId,
        date: input.date,
        templateId: template ? template.id : null,
        name: input.name?.trim() || template?.name || "Quick Workout",
      })
      .returning();

    const exValues = (template?.exercises ?? []).map((ex, idx) => ({
      id: createClientId(),
      workoutId,
      userId,
      name: ex.name,
      normalizedName: normalizeExerciseName(ex.name),
      sortOrder: idx,
      sets: Array.from({ length: Math.max(1, ex.defaultSets) }, () => ({
        id: createClientId(),
        weight: null,
        reps: null,
        completed: false,
      })),
    }));

    let insertedExercises: WorkoutExerciseRecord[] = [];
    if (exValues.length > 0) {
      const rows = await db
        .insert(workoutExercises)
        .values(exValues)
        .returning();
      insertedExercises = rows.map(mapWorkoutExercise);
    }

    const workout = mapWorkout(createdWorkout!, insertedExercises);
    const previousSessions = await this.getPreviousSessions(
      userId,
      workout.exercises.map((e) => e.normalizedName),
      workout.id,
    );

    return {
      workout,
      previousSessions,
      templateChanged: false,
      templateName: template?.name ?? null,
    };
  }

  async getWorkoutWithHistory(
    userId: string,
    workoutId: string,
  ): Promise<WorkoutWithHistory | null> {
    await this.ensureUserInitialized(userId);
    const db = getDb();
    const [row] = await db
      .select()
      .from(workouts)
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)));
    if (!row) return null;

    const [hydrated] = await this.hydrateWorkouts(userId, [row]);
    if (!hydrated) return null;

    let template: TemplateRecord | undefined;
    if (hydrated.templateId) {
      const [tplRow] = await db
        .select()
        .from(templates)
        .where(
          and(
            eq(templates.id, hydrated.templateId),
            eq(templates.userId, userId),
          ),
        );
      if (tplRow) template = mapTemplate(tplRow);
    }

    const previousSessions = await this.getPreviousSessions(
      userId,
      hydrated.exercises.map((e) => e.normalizedName),
      hydrated.id,
    );

    return {
      workout: hydrated,
      previousSessions,
      templateChanged: didWorkoutDivergeFromTemplate(hydrated, template),
      templateName: template?.name ?? null,
    };
  }

  async updateWorkout(
    userId: string,
    workoutId: string,
    input: UpdateWorkoutInput,
  ): Promise<WorkoutWithHistory | null> {
    const db = getDb();
    const [existing] = await db
      .select()
      .from(workouts)
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)));
    if (!existing) return null;

    const workoutPatch: Partial<typeof workouts.$inferInsert> = {};
    if (input.name !== undefined) {
      workoutPatch.name = input.name.trim() || existing.name;
    }
    if (input.notes !== undefined) {
      workoutPatch.notes = input.notes;
    }
    if (input.complete === true) {
      workoutPatch.completedAt = existing.completedAt ?? new Date();
    } else if (input.complete === false) {
      workoutPatch.completedAt = null;
    }

    if (Object.keys(workoutPatch).length > 0) {
      await db
        .update(workouts)
        .set(workoutPatch)
        .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)));
    }

    if (input.exercises !== undefined) {
      await db
        .delete(workoutExercises)
        .where(
          and(
            eq(workoutExercises.workoutId, workoutId),
            eq(workoutExercises.userId, userId),
          ),
        );

      if (input.exercises.length > 0) {
        await db.insert(workoutExercises).values(
          input.exercises.map((ex, order) => ({
            id: ex.id || createClientId(),
            workoutId,
            userId,
            name: ex.name.trim(),
            normalizedName: normalizeExerciseName(ex.name),
            sortOrder: order,
            sets: ex.sets.map((s) => ({
              id: s.id || createClientId(),
              weight: s.weight,
              reps: s.reps,
              completed: Boolean(s.completed),
            })),
          })),
        );
      }
    }

    if (input.complete && input.updateTemplate && existing.templateId) {
      const currentExercises = await db
        .select()
        .from(workoutExercises)
        .where(
          and(
            eq(workoutExercises.workoutId, workoutId),
            eq(workoutExercises.userId, userId),
          ),
        )
        .orderBy(asc(workoutExercises.sortOrder));

      await db
        .update(templates)
        .set({
          exercises: currentExercises.map((ex) => ({
            id: createClientId(),
            name: ex.name,
            defaultSets: Math.max(1, ex.sets.length),
          })),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(templates.id, existing.templateId),
            eq(templates.userId, userId),
          ),
        );
    }

    return this.getWorkoutWithHistory(userId, workoutId);
  }

  async deleteWorkout(userId: string, workoutId: string): Promise<boolean> {
    await ensureSchema();
    const db = getDb();
    const deleted = await db
      .delete(workouts)
      .where(and(eq(workouts.id, workoutId), eq(workouts.userId, userId)))
      .returning({ id: workouts.id });
    return deleted.length > 0;
  }

  async getPreviousSessions(
    userId: string,
    normalizedNames: string[],
    excludeWorkoutId?: string,
  ): Promise<Record<string, PreviousSessionRef>> {
    const uniqueNames = [...new Set(normalizedNames.filter(Boolean))];
    const result: Record<string, PreviousSessionRef> = {};
    if (uniqueNames.length === 0) return result;

    const db = getDb();
    const conditions = [
      eq(workoutExercises.userId, userId),
      inArray(workoutExercises.normalizedName, uniqueNames),
      isNotNull(workouts.completedAt),
    ];
    if (excludeWorkoutId) {
      conditions.push(ne(workouts.id, excludeWorkoutId));
    }

    const rows = await db
      .select({
        normalizedName: workoutExercises.normalizedName,
        sets: workoutExercises.sets,
        date: workouts.date,
        completedAt: workouts.completedAt,
      })
      .from(workoutExercises)
      .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
      .where(and(...conditions))
      .orderBy(desc(workouts.date), desc(workouts.completedAt));

    for (const row of rows) {
      if (result[row.normalizedName]) continue;
      const validSets = row.sets.filter(
        (s) => s.completed || (s.weight !== null && s.reps !== null),
      );
      if (validSets.length === 0) continue;
      result[row.normalizedName] = {
        normalizedName: row.normalizedName,
        date: row.date,
        sets: validSets,
      };
    }

    return result;
  }

  async getExerciseSuggestions(
    userId: string,
    query = "",
  ): Promise<ExerciseSuggestion[]> {
    const db = getDb();
    const q = normalizeExerciseName(query);
    const map = new Map<string, ExerciseSuggestion>();

    const rows = await db
      .select({
        name: workoutExercises.name,
        normalizedName: workoutExercises.normalizedName,
        sets: workoutExercises.sets,
        date: workouts.date,
      })
      .from(workoutExercises)
      .innerJoin(workouts, eq(workoutExercises.workoutId, workouts.id))
      .where(
        and(eq(workoutExercises.userId, userId), isNotNull(workouts.completedAt)),
      )
      .orderBy(desc(workouts.date), desc(workouts.completedAt))
      .limit(200);

    for (const row of rows) {
      if (map.has(row.normalizedName)) continue;
      if (q && !row.normalizedName.includes(q)) continue;
      const validSets = row.sets.filter(
        (s) => s.completed || (s.weight !== null && s.reps !== null),
      );
      map.set(row.normalizedName, {
        name: row.name,
        normalizedName: row.normalizedName,
        lastDate: row.date,
        lastSets: validSets,
      });
    }

    const tplRows = await db
      .select({ exercises: templates.exercises })
      .from(templates)
      .where(eq(templates.userId, userId));

    for (const tpl of tplRows) {
      for (const ex of tpl.exercises) {
        const norm = normalizeExerciseName(ex.name);
        if (map.has(norm)) continue;
        if (q && !norm.includes(q)) continue;
        map.set(norm, {
          name: ex.name,
          normalizedName: norm,
          lastDate: "",
          lastSets: [],
        });
      }
    }

    return [...map.values()].slice(0, 20);
  }

  async isEmailAllowed(email: string): Promise<boolean> {
    const normalized = normalizeEmail(email);
    if (!normalized) return false;
    if (isAdminEmail(normalized)) return true;

    await ensureSchema();
    const db = getDb();
    const [row] = await db
      .select({ email: allowedEmails.email })
      .from(allowedEmails)
      .where(eq(allowedEmails.email, normalized))
      .limit(1);

    return Boolean(row);
  }

  async listAllowedEmails(): Promise<AllowedEmailRecord[]> {
    await ensureSchema();
    const db = getDb();
    const rows = await db
      .select()
      .from(allowedEmails)
      .orderBy(asc(allowedEmails.email));

    const map = new Map<string, AllowedEmailRecord>();
    for (const row of rows) {
      const normalized = normalizeEmail(row.email);
      map.set(normalized, {
        email: normalized,
        note: row.note,
        addedByEmail: row.addedByEmail,
        createdAt: row.createdAt.toISOString(),
        isAdmin: isAdminEmail(normalized),
      });
    }

    for (const admin of getAdminEmails()) {
      if (!map.has(admin)) {
        map.set(admin, {
          email: admin,
          note: "Admin (ADMIN_EMAILS)",
          addedByEmail: "env",
          createdAt: new Date(0).toISOString(),
          isAdmin: true,
        });
      }
    }

    return [...map.values()].sort((a, b) => a.email.localeCompare(b.email));
  }

  async addAllowedEmail(
    email: string,
    note: string | null,
    addedByEmail: string,
  ): Promise<AllowedEmailRecord> {
    await ensureSchema();
    const db = getDb();
    const normalized = normalizeEmail(email);
    const cleanedNote = note?.trim() || null;
    const cleanedAdder = normalizeEmail(addedByEmail);

    const [row] = await db
      .insert(allowedEmails)
      .values({
        email: normalized,
        note: cleanedNote,
        addedByEmail: cleanedAdder,
      })
      .onConflictDoUpdate({
        target: allowedEmails.email,
        set: {
          note: cleanedNote,
          addedByEmail: cleanedAdder,
        },
      })
      .returning();

    return {
      email: row!.email,
      note: row!.note,
      addedByEmail: row!.addedByEmail,
      createdAt: row!.createdAt.toISOString(),
      isAdmin: isAdminEmail(row!.email),
    };
  }

  async removeAllowedEmail(
    email: string,
  ): Promise<{ removed: boolean; reason?: string }> {
    const normalized = normalizeEmail(email);
    if (isAdminEmail(normalized)) {
      return {
        removed: false,
        reason: "Admin emails configured in ADMIN_EMAILS cannot be removed in-app.",
      };
    }

    await ensureSchema();
    const db = getDb();
    const deleted = await db
      .delete(allowedEmails)
      .where(eq(allowedEmails.email, normalized))
      .returning({ email: allowedEmails.email });

    // Immediately terminate active sessions for the revoked email address.
    const matchedUsers = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(sql`lower(${userTable.email}) = ${normalized}`);

    for (const matched of matchedUsers) {
      await db.delete(sessionTable).where(eq(sessionTable.userId, matched.id));
    }

    return { removed: deleted.length > 0 };
  }
}

let _pgStore: PostgresFitnessStore | null = null;
export function getPostgresStore(): PostgresFitnessStore {
  if (!_pgStore) {
    _pgStore = new PostgresFitnessStore();
  }
  return _pgStore;
}
