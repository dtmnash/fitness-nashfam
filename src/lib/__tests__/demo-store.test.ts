import { describe, expect, it } from "vitest";
import { DemoFitnessStore } from "@/lib/store/demo-store";

describe("DemoFitnessStore end-to-end CRUD", () => {
  it("seeds starter goals for a new user and toggles daily completions", async () => {
    const store = new DemoFitnessStore();
    const userId = "test-user-goals";
    const dash = await store.getDashboard(userId, "2026-12-17");

    expect(dash.goals.map((g) => g.label)).toEqual([
      "Workout Done",
      "Hit Protein",
      "Hydration",
    ]);
    expect(dash.completedGoalIds).toEqual([]);

    const goalId = dash.goals[0]!.id;
    const completed = await store.setDailyGoalCompleted(
      userId,
      "2026-12-17",
      goalId,
      true,
    );
    expect(completed).toEqual([goalId]);
  });

  it("supports template creation, workout start with previous-session lookup, and updateTemplate on finish", async () => {
    const store = new DemoFitnessStore();
    const userId = "test-user-lifts";

    const tpl = await store.createTemplate(userId, {
      name: "Push A",
      exercises: [{ name: "Bench Press", defaultSets: 2 }],
    });

    const first = await store.startWorkout(userId, {
      date: "2026-12-15",
      templateId: tpl.id,
    });
    expect(first.workout.exercises).toHaveLength(1);
    expect(first.previousSessions).toEqual({});

    await store.updateWorkout(userId, first.workout.id, {
      complete: true,
      exercises: [
        {
          id: first.workout.exercises[0]!.id,
          name: "Bench Press",
          sortOrder: 0,
          sets: [
            { id: "s1", weight: 205, reps: 5, completed: true },
            { id: "s2", weight: 205, reps: 5, completed: true },
          ],
        },
      ],
    });

    const second = await store.startWorkout(userId, {
      date: "2026-12-17",
      templateId: tpl.id,
    });
    expect(second.previousSessions["bench press"]?.sets).toHaveLength(2);
    expect(second.previousSessions["bench press"]?.sets[0]?.weight).toBe(205);

    const finished = await store.updateWorkout(userId, second.workout.id, {
      complete: true,
      updateTemplate: true,
      exercises: [
        ...second.workout.exercises.map((ex) => ({
          id: ex.id,
          name: ex.name,
          sortOrder: 0,
          sets: ex.sets,
        })),
        {
          id: "extra-ex",
          name: "Tricep Pushdown",
          sortOrder: 1,
          sets: [
            { id: "t1", weight: 50, reps: 12, completed: true },
            { id: "t2", weight: 50, reps: 12, completed: true },
            { id: "t3", weight: 50, reps: 10, completed: true },
          ],
        },
      ],
    });
    expect(finished?.workout.completedAt).not.toBeNull();

    const updatedTemplates = await store.listTemplates(userId);
    expect(updatedTemplates[0]?.exercises).toHaveLength(2);
    expect(updatedTemplates[0]?.exercises[1]?.name).toBe("Tricep Pushdown");
    expect(updatedTemplates[0]?.exercises[1]?.defaultSets).toBe(3);
  });

  it("supports meal logging, inline macro edits, deletion, and admin allowlist protection", async () => {
    const store = new DemoFitnessStore();
    const userId = "test-user-meals";

    const meal = await store.createMeal(userId, {
      date: "2026-12-17",
      rawInput: "3 eggs and toast",
      summary: "Eggs & toast",
      calories: 390,
      protein: 23,
      carbs: 31,
      fat: 18,
      source: "ai",
    });
    expect(meal.calories).toBe(390);

    const edited = await store.updateMeal(userId, meal.id, {
      calories: 420,
      protein: 25,
    });
    expect(edited?.calories).toBe(420);
    expect(edited?.protein).toBe(25);

    const dash = await store.getDashboard(userId, "2026-12-17");
    expect(dash.macroTotals).toEqual({
      calories: 420,
      protein: 25,
      carbs: 31,
      fat: 18,
    });

    expect(await store.deleteMeal(userId, meal.id)).toBe(true);

    process.env.ADMIN_EMAILS = "dtmnash@gmail.com";
    await store.addAllowedEmail("Guest@NashFam.App", "Guest", "dtmnash@gmail.com");
    expect(await store.isEmailAllowed("guest@nashfam.app")).toBe(true);

    const adminRemove = await store.removeAllowedEmail("dtmnash@gmail.com");
    expect(adminRemove.removed).toBe(false);

    const guestRemove = await store.removeAllowedEmail("guest@nashfam.app");
    expect(guestRemove.removed).toBe(true);
    expect(await store.isEmailAllowed("guest@nashfam.app")).toBe(false);
  });
});
