export type WeightUnit = "lbs" | "kg";
export type ThemePreference = "dark" | "light" | "system";
export type MealSource = "ai" | "manual" | "repeat";

export interface TemplateExercise {
  id: string;
  name: string;
  defaultSets: number;
}

export interface WorkoutSet {
  id: string;
  weight: number | null;
  reps: number | null;
  completed: boolean;
}

export interface MacroTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export const STARTER_GOALS = [
  "Workout Done",
  "Hit Protein",
  "Hydration",
] as const;

export function normalizeExerciseName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLowerCase();
}

export function isValidDateString(dateStr: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return false;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function formatLocalDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftLocalDate(dateStr: string, deltaDays: number): string {
  if (!isValidDateString(dateStr)) {
    return formatLocalDate();
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateHeading(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return "Today";
  if (dateStr === shiftLocalDate(todayStr, -1)) return "Yesterday";
  if (dateStr === shiftLocalDate(todayStr, 1)) return "Tomorrow";
  if (!isValidDateString(dateStr)) return dateStr;
  const [year, month, day] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function formatWeightValue(weight: number | null): string {
  if (weight === null || Number.isNaN(weight)) return "—";
  if (weight === 0) return "BW";
  return Number.isInteger(weight) ? String(weight) : String(Number(weight.toFixed(1)));
}

export function formatPreviousSession(
  sets: WorkoutSet[],
  unit: WeightUnit = "lbs",
): string {
  const meaningful = sets.filter(
    (s) => (s.completed && s.reps !== null) || (s.weight !== null && s.reps !== null),
  );
  if (meaningful.length === 0) return "";
  const formattedSets = meaningful
    .slice(0, 5)
    .map((s) => `${formatWeightValue(s.weight)}×${s.reps ?? 0}`);
  const suffix = meaningful.length > 5 ? ` +${meaningful.length - 5}` : "";
  const unitNote = meaningful.some((s) => (s.weight ?? 0) > 0) ? ` ${unit}` : "";
  return `Last: ${formattedSets.join(", ")}${unitNote}${suffix}`;
}

export function computeMacroTotals(
  meals: ReadonlyArray<{
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  }>,
): MacroTotals {
  return meals.reduce<MacroTotals>(
    (acc, meal) => ({
      calories: acc.calories + Math.max(0, Math.round(meal.calories || 0)),
      protein: acc.protein + Math.max(0, Math.round(meal.protein || 0)),
      carbs: acc.carbs + Math.max(0, Math.round(meal.carbs || 0)),
      fat: acc.fat + Math.max(0, Math.round(meal.fat || 0)),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function computeWorkoutVolume(
  exercises: ReadonlyArray<{ sets: ReadonlyArray<WorkoutSet> }>,
): { completedSets: number; totalSets: number; totalVolume: number } {
  let completedSets = 0;
  let totalSets = 0;
  let totalVolume = 0;

  for (const ex of exercises) {
    for (const s of ex.sets) {
      totalSets += 1;
      if (s.completed) {
        completedSets += 1;
        const w = s.weight ?? 0;
        const r = s.reps ?? 0;
        if (w > 0 && r > 0) {
          totalVolume += w * r;
        }
      }
    }
  }

  return {
    completedSets,
    totalSets,
    totalVolume: Math.round(totalVolume),
  };
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function createClientId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
