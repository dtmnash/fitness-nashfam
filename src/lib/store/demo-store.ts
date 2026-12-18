import { getAdminEmails, isAdminEmail, normalizeEmail } from "@/lib/config";
import {
  STARTER_GOALS,
  computeMacroTotals,
  createClientId,
  formatLocalDate,
  normalizeExerciseName,
  shiftLocalDate,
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
  WorkoutRecord,
  WorkoutWithHistory,
} from "./types";

interface DemoState {
  preferencesByUser: Map<string, UserPreferencesRecord>;
  templatesByUser: Map<string, TemplateRecord[]>;
  workoutsByUser: Map<string, WorkoutRecord[]>;
  mealsByUser: Map<string, MealRecord[]>;
  goalsByUser: Map<string, GoalDefinitionRecord[]>;
  dailyGoalLogsByUser: Map<string, Map<string, string[]>>;
  allowedEmails: Map<string, AllowedEmailRecord>;
}

const globalForDemo = globalThis as unknown as {
  __fitnessDemoState?: DemoState;
};

function seedDemoUser(state: DemoState, userId: string): void {
  if (state.preferencesByUser.has(userId)) return;

  const now = new Date().toISOString();
  const today = formatLocalDate();
  const twoDaysAgo = shiftLocalDate(today, -2);

  state.preferencesByUser.set(userId, {
    userId,
    weightUnit: "lbs",
    theme: "dark",
    defaultRestSeconds: 90,
    targetCalories: 2350,
    targetProtein: 185,
    targetCarbs: 225,
    targetFat: 75,
    starterGoalsSeeded: true,
    updatedAt: now,
  });

  const tplUpperId = "tpl-upper-a";
  const tplLowerId = "tpl-lower-a";

  state.templatesByUser.set(userId, [
    {
      id: tplUpperId,
      userId,
      name: "Upper A",
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
      exercises: [
        { id: "te-1", name: "Barbell Bench Press", defaultSets: 3 },
        { id: "te-2", name: "Chest-Supported Row", defaultSets: 3 },
        { id: "te-3", name: "Incline Dumbbell Press", defaultSets: 3 },
        { id: "te-4", name: "Cable Lateral Raise", defaultSets: 3 },
      ],
    },
    {
      id: tplLowerId,
      userId,
      name: "Lower A",
      sortOrder: 1,
      createdAt: now,
      updatedAt: now,
      exercises: [
        { id: "te-5", name: "Back Squat", defaultSets: 3 },
        { id: "te-6", name: "Romanian Deadlift", defaultSets: 3 },
        { id: "te-7", name: "Walking Lunges", defaultSets: 3 },
        { id: "te-8", name: "Standing Calf Raise", defaultSets: 3 },
      ],
    },
  ]);

  const pastWorkoutId = "wk-seed-upper";
  state.workoutsByUser.set(userId, [
    {
      id: pastWorkoutId,
      userId,
      date: twoDaysAgo,
      templateId: tplUpperId,
      name: "Upper A",
      startedAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
      completedAt: new Date(Date.now() - 47.2 * 3600 * 1000).toISOString(),
      notes: "Felt crisp on bench.",
      exercises: [
        {
          id: "we-seed-1",
          workoutId: pastWorkoutId,
          userId,
          name: "Barbell Bench Press",
          normalizedName: normalizeExerciseName("Barbell Bench Press"),
          sortOrder: 0,
          sets: [
            { id: "s1", weight: 185, reps: 8, completed: true },
            { id: "s2", weight: 185, reps: 8, completed: true },
            { id: "s3", weight: 185, reps: 7, completed: true },
          ],
        },
        {
          id: "we-seed-2",
          workoutId: pastWorkoutId,
          userId,
          name: "Chest-Supported Row",
          normalizedName: normalizeExerciseName("Chest-Supported Row"),
          sortOrder: 1,
          sets: [
            { id: "s4", weight: 135, reps: 10, completed: true },
            { id: "s5", weight: 135, reps: 10, completed: true },
            { id: "s6", weight: 135, reps: 9, completed: true },
          ],
        },
        {
          id: "we-seed-3",
          workoutId: pastWorkoutId,
          userId,
          name: "Incline Dumbbell Press",
          normalizedName: normalizeExerciseName("Incline Dumbbell Press"),
          sortOrder: 2,
          sets: [
            { id: "s7", weight: 65, reps: 10, completed: true },
            { id: "s8", weight: 65, reps: 9, completed: true },
            { id: "s9", weight: 65, reps: 8, completed: true },
          ],
        },
        {
          id: "we-seed-4",
          workoutId: pastWorkoutId,
          userId,
          name: "Cable Lateral Raise",
          normalizedName: normalizeExerciseName("Cable Lateral Raise"),
          sortOrder: 3,
          sets: [
            { id: "s10", weight: 20, reps: 15, completed: true },
            { id: "s11", weight: 20, reps: 14, completed: true },
            { id: "s12", weight: 20, reps: 12, completed: true },
          ],
        },
      ],
    },
  ]);

  state.mealsByUser.set(userId, [
    {
      id: "meal-seed-1",
      userId,
      date: today,
      rawInput: "3 scrambled eggs, 2 turkey sausage links, handful of berries",
      summary: "Eggs, turkey sausage & berries",
      calories: 430,
      protein: 34,
      carbs: 14,
      fat: 26,
      source: "ai",
      createdAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
    },
    {
      id: "meal-seed-2",
      userId,
      date: today,
      rawInput: "Double scoop whey protein with 10oz 2% milk and banana",
      summary: "Whey protein shake & banana",
      calories: 480,
      protein: 56,
      carbs: 44,
      fat: 7,
      source: "ai",
      createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
    },
    {
      id: "meal-seed-3",
      userId,
      date: twoDaysAgo,
      rawInput: "Grilled chicken breast bowl with jasmine rice and avocado",
      summary: "Chicken, rice & avocado bowl",
      calories: 690,
      protein: 54,
      carbs: 62,
      fat: 22,
      source: "ai",
      createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    },
  ]);

  const goals: GoalDefinitionRecord[] = STARTER_GOALS.map((label, idx) => ({
    id: `goal-seed-${idx + 1}`,
    userId,
    label,
    active: true,
    sortOrder: idx,
    createdAt: now,
  }));
  state.goalsByUser.set(userId, goals);

  const logsMap = new Map<string, string[]>();
  logsMap.set(today, ["goal-seed-3"]);
  state.dailyGoalLogsByUser.set(userId, logsMap);
}

function createInitialDemoState(): DemoState {
  const allowedEmails = new Map<string, AllowedEmailRecord>();
  const now = new Date().toISOString();

  for (const admin of getAdminEmails()) {
    allowedEmails.set(admin, {
      email: admin,
      note: "Primary Admin",
      addedByEmail: "system",
      createdAt: now,
      isAdmin: true,
    });
  }
  if (!allowedEmails.has("dtmnash@gmail.com")) {
    allowedEmails.set("dtmnash@gmail.com", {
      email: "dtmnash@gmail.com",
      note: "Demo Admin",
      addedByEmail: "system",
      createdAt: now,
      isAdmin: true,
    });
  }
  allowedEmails.set("family@nashfam.app", {
    email: "family@nashfam.app",
    note: "Family Member",
    addedByEmail: "dtmnash@gmail.com",
    createdAt: now,
    isAdmin: false,
  });

  const state: DemoState = {
    preferencesByUser: new Map(),
    templatesByUser: new Map(),
    workoutsByUser: new Map(),
    mealsByUser: new Map(),
    goalsByUser: new Map(),
    dailyGoalLogsByUser: new Map(),
    allowedEmails,
  };

  seedDemoUser(state, "demo-user");
  return state;
}

function getDemoState(): DemoState {
  if (!globalForDemo.__fitnessDemoState) {
    globalForDemo.__fitnessDemoState = createInitialDemoState();
  }
  return globalForDemo.__fitnessDemoState;
}

function clone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

function didWorkoutDivergeFromTemplate(
  workout: WorkoutRecord,
  template: TemplateRecord | undefined,
): boolean {
  if (!template) return false;
  if (workout.exercises.length !== template.exercises.length) return true;
  return workout.exercises.some((ex, index) => {
    const tplEx = template.exercises[index];
    if (!tplEx) return true;
    return (
      normalizeExerciseName(ex.name) !== normalizeExerciseName(tplEx.name) ||
      ex.sets.length !== tplEx.defaultSets
    );
  });
}

export class DemoFitnessStore implements FitnessStore {
  private state(): DemoState {
    return getDemoState();
  }

  async ensureUserInitialized(userId: string): Promise<UserPreferencesRecord> {
    const st = this.state();
    if (!st.preferencesByUser.has(userId)) {
      if (userId === "demo-user") {
        seedDemoUser(st, userId);
      } else {
        const now = new Date().toISOString();
        st.preferencesByUser.set(userId, {
          userId,
          weightUnit: "lbs",
          theme: "dark",
          defaultRestSeconds: 90,
          targetCalories: null,
          targetProtein: null,
          targetCarbs: null,
          targetFat: null,
          starterGoalsSeeded: true,
          updatedAt: now,
        });
        st.templatesByUser.set(userId, []);
        st.workoutsByUser.set(userId, []);
        st.mealsByUser.set(userId, []);
        st.goalsByUser.set(
          userId,
          STARTER_GOALS.map((label, idx) => ({
            id: createClientId(),
            userId,
            label,
            active: true,
            sortOrder: idx,
            createdAt: now,
          })),
        );
        st.dailyGoalLogsByUser.set(userId, new Map());
      }
    }
    return clone(st.preferencesByUser.get(userId)!);
  }

  async getDashboard(userId: string, date: string): Promise<DashboardPayload> {
    const preferences = await this.ensureUserInitialized(userId);
    const st = this.state();

    const allMeals = st.mealsByUser.get(userId) ?? [];
    const meals = allMeals
      .filter((m) => m.date === date)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

    const seenSummaries = new Set<string>();
    const recentMeals: RecentMealShortcut[] = [];
    for (const m of [...allMeals].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt),
    )) {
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

    const logsForUser = st.dailyGoalLogsByUser.get(userId) ?? new Map();
    const completedGoalIds = clone(logsForUser.get(date) ?? []);
    const completedSet = new Set(completedGoalIds);

    const allGoals = [...(st.goalsByUser.get(userId) ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const goals = allGoals.filter((g) => g.active || completedSet.has(g.id));

    const allWorkouts = st.workoutsByUser.get(userId) ?? [];
    const dayWorkouts = allWorkouts
      .filter((w) => w.date === date)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const activeWorkout =
      [...allWorkouts]
        .filter((w) => w.completedAt === null)
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0] ?? null;

    const templates = [...(st.templatesByUser.get(userId) ?? [])].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );

    return clone({
      date,
      preferences,
      meals,
      macroTotals: computeMacroTotals(meals),
      recentMeals,
      goals,
      completedGoalIds,
      dayWorkouts,
      activeWorkout,
      templates,
    });
  }

  async getPreferences(userId: string): Promise<UserPreferencesRecord> {
    return this.ensureUserInitialized(userId);
  }

  async updatePreferences(
    userId: string,
    input: UpdatePreferencesInput,
  ): Promise<UserPreferencesRecord> {
    const current = await this.ensureUserInitialized(userId);
    const updated: UserPreferencesRecord = {
      ...current,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.state().preferencesByUser.set(userId, updated);
    return clone(updated);
  }

  async createMeal(userId: string, input: CreateMealInput): Promise<MealRecord> {
    await this.ensureUserInitialized(userId);
    const meal: MealRecord = {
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
      createdAt: new Date().toISOString(),
    };
    const list = this.state().mealsByUser.get(userId) ?? [];
    list.push(meal);
    this.state().mealsByUser.set(userId, list);
    return clone(meal);
  }

  async updateMeal(
    userId: string,
    mealId: string,
    input: UpdateMealInput,
  ): Promise<MealRecord | null> {
    const list = this.state().mealsByUser.get(userId) ?? [];
    const idx = list.findIndex((m) => m.id === mealId);
    if (idx === -1) return null;
    const existing = list[idx]!;
    const updated: MealRecord = {
      ...existing,
      summary: input.summary !== undefined ? input.summary : existing.summary,
      calories:
        input.calories !== undefined
          ? Math.max(0, Math.round(input.calories))
          : existing.calories,
      protein:
        input.protein !== undefined
          ? Math.max(0, Math.round(input.protein))
          : existing.protein,
      carbs:
        input.carbs !== undefined
          ? Math.max(0, Math.round(input.carbs))
          : existing.carbs,
      fat:
        input.fat !== undefined
          ? Math.max(0, Math.round(input.fat))
          : existing.fat,
    };
    list[idx] = updated;
    return clone(updated);
  }

  async deleteMeal(userId: string, mealId: string): Promise<boolean> {
    const list = this.state().mealsByUser.get(userId) ?? [];
    const next = list.filter((m) => m.id !== mealId);
    if (next.length === list.length) return false;
    this.state().mealsByUser.set(userId, next);
    return true;
  }

  async listGoals(userId: string): Promise<GoalDefinitionRecord[]> {
    await this.ensureUserInitialized(userId);
    return clone(
      [...(this.state().goalsByUser.get(userId) ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    );
  }

  async createGoal(userId: string, label: string): Promise<GoalDefinitionRecord> {
    await this.ensureUserInitialized(userId);
    const list = this.state().goalsByUser.get(userId) ?? [];
    const maxOrder = list.reduce((max, g) => Math.max(max, g.sortOrder), -1);
    const goal: GoalDefinitionRecord = {
      id: createClientId(),
      userId,
      label: label.trim(),
      active: true,
      sortOrder: maxOrder + 1,
      createdAt: new Date().toISOString(),
    };
    list.push(goal);
    this.state().goalsByUser.set(userId, list);
    return clone(goal);
  }

  async updateGoal(
    userId: string,
    goalId: string,
    input: { label?: string; active?: boolean; sortOrder?: number },
  ): Promise<GoalDefinitionRecord | null> {
    const list = this.state().goalsByUser.get(userId) ?? [];
    const idx = list.findIndex((g) => g.id === goalId);
    if (idx === -1) return null;
    const updated: GoalDefinitionRecord = {
      ...list[idx]!,
      ...input,
      label: input.label !== undefined ? input.label.trim() : list[idx]!.label,
    };
    list[idx] = updated;
    return clone(updated);
  }

  async deleteGoal(userId: string, goalId: string): Promise<boolean> {
    const list = this.state().goalsByUser.get(userId) ?? [];
    const next = list.filter((g) => g.id !== goalId);
    if (next.length === list.length) return false;
    this.state().goalsByUser.set(userId, next);
    return true;
  }

  async setDailyGoalCompleted(
    userId: string,
    date: string,
    goalId: string,
    completed: boolean,
  ): Promise<string[]> {
    await this.ensureUserInitialized(userId);
    const logs =
      this.state().dailyGoalLogsByUser.get(userId) ??
      new Map<string, string[]>();
    const current = new Set<string>(logs.get(date) ?? []);
    if (completed) {
      current.add(goalId);
    } else {
      current.delete(goalId);
    }
    const next = [...current];
    logs.set(date, next);
    this.state().dailyGoalLogsByUser.set(userId, logs);
    return next;
  }

  async listTemplates(userId: string): Promise<TemplateRecord[]> {
    await this.ensureUserInitialized(userId);
    return clone(
      [...(this.state().templatesByUser.get(userId) ?? [])].sort(
        (a, b) => a.sortOrder - b.sortOrder,
      ),
    );
  }

  async createTemplate(
    userId: string,
    input: {
      name: string;
      exercises: Array<{ id?: string; name: string; defaultSets: number }>;
    },
  ): Promise<TemplateRecord> {
    await this.ensureUserInitialized(userId);
    const list = this.state().templatesByUser.get(userId) ?? [];
    const maxOrder = list.reduce((max, t) => Math.max(max, t.sortOrder), -1);
    const now = new Date().toISOString();
    const template: TemplateRecord = {
      id: createClientId(),
      userId,
      name: input.name.trim(),
      exercises: input.exercises.map((ex) => ({
        id: ex.id || createClientId(),
        name: ex.name.trim(),
        defaultSets: Math.max(1, Math.min(20, Math.round(ex.defaultSets))),
      })),
      sortOrder: maxOrder + 1,
      createdAt: now,
      updatedAt: now,
    };
    list.push(template);
    this.state().templatesByUser.set(userId, list);
    return clone(template);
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
    const list = this.state().templatesByUser.get(userId) ?? [];
    const idx = list.findIndex((t) => t.id === templateId);
    if (idx === -1) return null;
    const existing = list[idx]!;
    const updated: TemplateRecord = {
      ...existing,
      name: input.name !== undefined ? input.name.trim() : existing.name,
      sortOrder:
        input.sortOrder !== undefined ? input.sortOrder : existing.sortOrder,
      exercises:
        input.exercises !== undefined
          ? input.exercises.map((ex) => ({
              id: ex.id || createClientId(),
              name: ex.name.trim(),
              defaultSets: Math.max(1, Math.min(20, Math.round(ex.defaultSets))),
            }))
          : existing.exercises,
      updatedAt: new Date().toISOString(),
    };
    list[idx] = updated;
    return clone(updated);
  }

  async deleteTemplate(userId: string, templateId: string): Promise<boolean> {
    const list = this.state().templatesByUser.get(userId) ?? [];
    const next = list.filter((t) => t.id !== templateId);
    if (next.length === list.length) return false;
    this.state().templatesByUser.set(userId, next);
    return true;
  }

  async listWorkouts(userId: string, limit = 25): Promise<WorkoutRecord[]> {
    await this.ensureUserInitialized(userId);
    const list = [...(this.state().workoutsByUser.get(userId) ?? [])].sort(
      (a, b) => b.startedAt.localeCompare(a.startedAt),
    );
    return clone(list.slice(0, limit));
  }

  async startWorkout(
    userId: string,
    input: { date: string; templateId?: string | null; name?: string },
  ): Promise<WorkoutWithHistory> {
    await this.ensureUserInitialized(userId);
    const st = this.state();
    const templates = st.templatesByUser.get(userId) ?? [];
    const template = input.templateId
      ? templates.find((t) => t.id === input.templateId)
      : undefined;

    const workoutId = createClientId();
    const now = new Date().toISOString();
    const workout: WorkoutRecord = {
      id: workoutId,
      userId,
      date: input.date,
      templateId: template ? template.id : null,
      name: input.name?.trim() || template?.name || "Quick Workout",
      startedAt: now,
      completedAt: null,
      notes: null,
      exercises: (template?.exercises ?? []).map((ex, index) => ({
        id: createClientId(),
        workoutId,
        userId,
        name: ex.name,
        normalizedName: normalizeExerciseName(ex.name),
        sortOrder: index,
        sets: Array.from({ length: Math.max(1, ex.defaultSets) }, () => ({
          id: createClientId(),
          weight: null,
          reps: null,
          completed: false,
        })),
      })),
    };

    const list = st.workoutsByUser.get(userId) ?? [];
    list.push(workout);
    st.workoutsByUser.set(userId, list);

    const previousSessions = await this.getPreviousSessions(
      userId,
      workout.exercises.map((e) => e.normalizedName),
      workout.id,
    );

    return clone({
      workout,
      previousSessions,
      templateChanged: false,
      templateName: template?.name ?? null,
    });
  }

  async getWorkoutWithHistory(
    userId: string,
    workoutId: string,
  ): Promise<WorkoutWithHistory | null> {
    await this.ensureUserInitialized(userId);
    const st = this.state();
    const workout = (st.workoutsByUser.get(userId) ?? []).find(
      (w) => w.id === workoutId,
    );
    if (!workout) return null;

    const template = workout.templateId
      ? (st.templatesByUser.get(userId) ?? []).find(
          (t) => t.id === workout.templateId,
        )
      : undefined;

    const previousSessions = await this.getPreviousSessions(
      userId,
      workout.exercises.map((e) => e.normalizedName),
      workout.id,
    );

    return clone({
      workout,
      previousSessions,
      templateChanged: didWorkoutDivergeFromTemplate(workout, template),
      templateName: template?.name ?? null,
    });
  }

  async updateWorkout(
    userId: string,
    workoutId: string,
    input: UpdateWorkoutInput,
  ): Promise<WorkoutWithHistory | null> {
    const st = this.state();
    const list = st.workoutsByUser.get(userId) ?? [];
    const idx = list.findIndex((w) => w.id === workoutId);
    if (idx === -1) return null;

    const existing = list[idx]!;
    const updated: WorkoutRecord = {
      ...existing,
      name: input.name !== undefined ? input.name.trim() || existing.name : existing.name,
      notes: input.notes !== undefined ? input.notes : existing.notes,
      completedAt:
        input.complete === true
          ? existing.completedAt ?? new Date().toISOString()
          : input.complete === false
            ? null
            : existing.completedAt,
      exercises:
        input.exercises !== undefined
          ? input.exercises.map((ex, order) => ({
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
            }))
          : existing.exercises,
    };

    list[idx] = updated;

    if (input.complete && input.updateTemplate && updated.templateId) {
      const templates = st.templatesByUser.get(userId) ?? [];
      const tplIdx = templates.findIndex((t) => t.id === updated.templateId);
      if (tplIdx !== -1) {
        const tpl = templates[tplIdx]!;
        templates[tplIdx] = {
          ...tpl,
          exercises: updated.exercises.map((ex) => ({
            id: createClientId(),
            name: ex.name,
            defaultSets: Math.max(1, ex.sets.length),
          })),
          updatedAt: new Date().toISOString(),
        };
      }
    }

    return this.getWorkoutWithHistory(userId, workoutId);
  }

  async deleteWorkout(userId: string, workoutId: string): Promise<boolean> {
    const list = this.state().workoutsByUser.get(userId) ?? [];
    const next = list.filter((w) => w.id !== workoutId);
    if (next.length === list.length) return false;
    this.state().workoutsByUser.set(userId, next);
    return true;
  }

  async getPreviousSessions(
    userId: string,
    normalizedNames: string[],
    excludeWorkoutId?: string,
  ): Promise<Record<string, PreviousSessionRef>> {
    const result: Record<string, PreviousSessionRef> = {};
    const wanted = new Set(normalizedNames.filter(Boolean));
    if (wanted.size === 0) return result;

    const workouts = [...(this.state().workoutsByUser.get(userId) ?? [])]
      .filter((w) => w.completedAt !== null && w.id !== excludeWorkoutId)
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.completedAt ?? "").localeCompare(a.completedAt ?? "");
      });

    for (const w of workouts) {
      for (const ex of w.exercises) {
        if (!wanted.has(ex.normalizedName) || result[ex.normalizedName]) {
          continue;
        }
        const validSets = ex.sets.filter(
          (s) => s.completed || (s.weight !== null && s.reps !== null),
        );
        if (validSets.length === 0) continue;
        result[ex.normalizedName] = {
          normalizedName: ex.normalizedName,
          date: w.date,
          sets: clone(validSets),
        };
      }
    }

    return result;
  }

  async getExerciseSuggestions(
    userId: string,
    query = "",
  ): Promise<ExerciseSuggestion[]> {
    const q = normalizeExerciseName(query);
    const map = new Map<string, ExerciseSuggestion>();

    const workouts = [...(this.state().workoutsByUser.get(userId) ?? [])]
      .filter((w) => w.completedAt !== null)
      .sort((a, b) => b.date.localeCompare(a.date));

    for (const w of workouts) {
      for (const ex of w.exercises) {
        if (map.has(ex.normalizedName)) continue;
        if (q && !ex.normalizedName.includes(q)) continue;
        const validSets = ex.sets.filter(
          (s) => s.completed || (s.weight !== null && s.reps !== null),
        );
        map.set(ex.normalizedName, {
          name: ex.name,
          normalizedName: ex.normalizedName,
          lastDate: w.date,
          lastSets: clone(validSets),
        });
      }
    }

    for (const tpl of this.state().templatesByUser.get(userId) ?? []) {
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
    return this.state().allowedEmails.has(normalized);
  }

  async listAllowedEmails(): Promise<AllowedEmailRecord[]> {
    const entries = new Map<string, AllowedEmailRecord>();
    for (const [email, rec] of this.state().allowedEmails.entries()) {
      entries.set(email, {
        ...rec,
        isAdmin: isAdminEmail(email) || rec.isAdmin,
      });
    }
    for (const admin of getAdminEmails()) {
      if (!entries.has(admin)) {
        entries.set(admin, {
          email: admin,
          note: "Environment Admin",
          addedByEmail: "env",
          createdAt: new Date().toISOString(),
          isAdmin: true,
        });
      }
    }
    return [...entries.values()].sort((a, b) =>
      a.email.localeCompare(b.email),
    );
  }

  async addAllowedEmail(
    email: string,
    note: string | null,
    addedByEmail: string,
  ): Promise<AllowedEmailRecord> {
    const normalized = normalizeEmail(email);
    const record: AllowedEmailRecord = {
      email: normalized,
      note: note?.trim() || null,
      addedByEmail: normalizeEmail(addedByEmail),
      createdAt: new Date().toISOString(),
      isAdmin: isAdminEmail(normalized),
    };
    this.state().allowedEmails.set(normalized, record);
    return clone(record);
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
    const deleted = this.state().allowedEmails.delete(normalized);
    return { removed: deleted };
  }
}

let _demoStore: DemoFitnessStore | null = null;
export function getDemoStore(): DemoFitnessStore {
  if (!_demoStore) {
    _demoStore = new DemoFitnessStore();
  }
  return _demoStore;
}
