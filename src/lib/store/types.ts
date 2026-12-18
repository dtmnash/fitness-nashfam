import type {
  MacroTotals,
  MealSource,
  TemplateExercise,
  ThemePreference,
  WeightUnit,
  WorkoutSet,
} from "@/lib/fitness-utils";

export interface UserPreferencesRecord {
  userId: string;
  weightUnit: WeightUnit;
  theme: ThemePreference;
  defaultRestSeconds: number;
  targetCalories: number | null;
  targetProtein: number | null;
  targetCarbs: number | null;
  targetFat: number | null;
  starterGoalsSeeded: boolean;
  updatedAt: string;
}

export interface TemplateRecord {
  id: string;
  userId: string;
  name: string;
  exercises: TemplateExercise[];
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkoutExerciseRecord {
  id: string;
  workoutId: string;
  userId: string;
  name: string;
  normalizedName: string;
  sortOrder: number;
  sets: WorkoutSet[];
}

export interface WorkoutRecord {
  id: string;
  userId: string;
  date: string;
  templateId: string | null;
  name: string;
  startedAt: string;
  completedAt: string | null;
  notes: string | null;
  exercises: WorkoutExerciseRecord[];
}

export interface PreviousSessionRef {
  normalizedName: string;
  date: string;
  sets: WorkoutSet[];
}

export interface WorkoutWithHistory {
  workout: WorkoutRecord;
  previousSessions: Record<string, PreviousSessionRef>;
  templateChanged: boolean;
  templateName: string | null;
}

export interface MealRecord {
  id: string;
  userId: string;
  date: string;
  rawInput: string;
  summary: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: MealSource;
  createdAt: string;
}

export interface RecentMealShortcut {
  id: string;
  summary: string;
  rawInput: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface GoalDefinitionRecord {
  id: string;
  userId: string;
  label: string;
  active: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface AllowedEmailRecord {
  email: string;
  note: string | null;
  addedByEmail: string | null;
  createdAt: string;
  isAdmin: boolean;
}

export interface ExerciseSuggestion {
  name: string;
  normalizedName: string;
  lastDate: string;
  lastSets: WorkoutSet[];
}

export interface DashboardPayload {
  date: string;
  preferences: UserPreferencesRecord;
  meals: MealRecord[];
  macroTotals: MacroTotals;
  recentMeals: RecentMealShortcut[];
  goals: GoalDefinitionRecord[];
  completedGoalIds: string[];
  dayWorkouts: WorkoutRecord[];
  activeWorkout: WorkoutRecord | null;
  templates: TemplateRecord[];
}

export interface CreateMealInput {
  date: string;
  rawInput: string;
  summary: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: MealSource;
}

export interface UpdateMealInput {
  summary?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
}

export interface UpdatePreferencesInput {
  weightUnit?: WeightUnit;
  theme?: ThemePreference;
  defaultRestSeconds?: number;
  targetCalories?: number | null;
  targetProtein?: number | null;
  targetCarbs?: number | null;
  targetFat?: number | null;
}

export interface UpdateWorkoutInput {
  name?: string;
  notes?: string | null;
  exercises?: Array<{
    id: string;
    name: string;
    sortOrder: number;
    sets: WorkoutSet[];
  }>;
  complete?: boolean;
  updateTemplate?: boolean;
}

export interface FitnessStore {
  ensureUserInitialized(userId: string): Promise<UserPreferencesRecord>;

  getDashboard(userId: string, date: string): Promise<DashboardPayload>;

  getPreferences(userId: string): Promise<UserPreferencesRecord>;
  updatePreferences(
    userId: string,
    input: UpdatePreferencesInput,
  ): Promise<UserPreferencesRecord>;

  createMeal(userId: string, input: CreateMealInput): Promise<MealRecord>;
  updateMeal(
    userId: string,
    mealId: string,
    input: UpdateMealInput,
  ): Promise<MealRecord | null>;
  deleteMeal(userId: string, mealId: string): Promise<boolean>;

  listGoals(userId: string): Promise<GoalDefinitionRecord[]>;
  createGoal(userId: string, label: string): Promise<GoalDefinitionRecord>;
  updateGoal(
    userId: string,
    goalId: string,
    input: { label?: string; active?: boolean; sortOrder?: number },
  ): Promise<GoalDefinitionRecord | null>;
  deleteGoal(userId: string, goalId: string): Promise<boolean>;
  setDailyGoalCompleted(
    userId: string,
    date: string,
    goalId: string,
    completed: boolean,
  ): Promise<string[]>;

  listTemplates(userId: string): Promise<TemplateRecord[]>;
  createTemplate(
    userId: string,
    input: { name: string; exercises: Array<{ id?: string; name: string; defaultSets: number }> },
  ): Promise<TemplateRecord>;
  updateTemplate(
    userId: string,
    templateId: string,
    input: {
      name?: string;
      exercises?: Array<{ id?: string; name: string; defaultSets: number }>;
      sortOrder?: number;
    },
  ): Promise<TemplateRecord | null>;
  deleteTemplate(userId: string, templateId: string): Promise<boolean>;

  listWorkouts(userId: string, limit?: number): Promise<WorkoutRecord[]>;
  startWorkout(
    userId: string,
    input: { date: string; templateId?: string | null; name?: string },
  ): Promise<WorkoutWithHistory>;
  getWorkoutWithHistory(
    userId: string,
    workoutId: string,
  ): Promise<WorkoutWithHistory | null>;
  updateWorkout(
    userId: string,
    workoutId: string,
    input: UpdateWorkoutInput,
  ): Promise<WorkoutWithHistory | null>;
  deleteWorkout(userId: string, workoutId: string): Promise<boolean>;

  getPreviousSessions(
    userId: string,
    normalizedNames: string[],
    excludeWorkoutId?: string,
  ): Promise<Record<string, PreviousSessionRef>>;
  getExerciseSuggestions(
    userId: string,
    query?: string,
  ): Promise<ExerciseSuggestion[]>;

  isEmailAllowed(email: string): Promise<boolean>;
  listAllowedEmails(): Promise<AllowedEmailRecord[]>;
  addAllowedEmail(
    email: string,
    note: string | null,
    addedByEmail: string,
  ): Promise<AllowedEmailRecord>;
  removeAllowedEmail(email: string): Promise<{ removed: boolean; reason?: string }>;
}
