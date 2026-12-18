import { describe, expect, it } from "vitest";
import {
  computeMacroTotals,
  computeWorkoutVolume,
  formatDateHeading,
  formatPreviousSession,
  isValidDateString,
  normalizeExerciseName,
  shiftLocalDate,
} from "@/lib/fitness-utils";

describe("fitness-utils", () => {
  it("normalizes exercise names case-insensitively and collapses whitespace", () => {
    expect(normalizeExerciseName("  Barbell   Bench Press ")).toBe(
      "barbell bench press",
    );
    expect(normalizeExerciseName("barbell bench press")).toBe(
      "barbell bench press",
    );
  });

  it("validates and shifts YYYY-MM-DD local dates cleanly", () => {
    expect(isValidDateString("2026-12-17")).toBe(true);
    expect(isValidDateString("2026-02-29")).toBe(false);
    expect(isValidDateString("not-a-date")).toBe(false);

    expect(shiftLocalDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftLocalDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("formats date headings for Today, Yesterday, Tomorrow, and older dates", () => {
    expect(formatDateHeading("2026-12-17", "2026-12-17")).toBe("Today");
    expect(formatDateHeading("2026-12-16", "2026-12-17")).toBe("Yesterday");
    expect(formatDateHeading("2026-12-18", "2026-12-17")).toBe("Tomorrow");
    expect(formatDateHeading("2026-12-10", "2026-12-17")).toContain("Dec 10");
  });

  it("formats previous session reference including bodyweight sets", () => {
    expect(
      formatPreviousSession(
        [
          { id: "1", weight: 225, reps: 5, completed: true },
          { id: "2", weight: 225, reps: 5, completed: true },
          { id: "3", weight: 225, reps: 4, completed: true },
        ],
        "lbs",
      ),
    ).toBe("Last: 225×5, 225×5, 225×4 lbs");

    expect(
      formatPreviousSession(
        [{ id: "1", weight: 0, reps: 12, completed: true }],
        "lbs",
      ),
    ).toBe("Last: BW×12");

    expect(
      formatPreviousSession(
        [{ id: "1", weight: null, reps: null, completed: false }],
        "lbs",
      ),
    ).toBe("");
  });

  it("computes macro totals and completed workout volume", () => {
    expect(
      computeMacroTotals([
        { calories: 430, protein: 34, carbs: 14, fat: 26 },
        { calories: 480, protein: 56, carbs: 44, fat: 7 },
      ]),
    ).toEqual({ calories: 910, protein: 90, carbs: 58, fat: 33 });

    expect(
      computeWorkoutVolume([
        {
          sets: [
            { id: "a", weight: 185, reps: 8, completed: true },
            { id: "b", weight: 185, reps: 8, completed: false },
            { id: "c", weight: 135, reps: 10, completed: true },
          ],
        },
      ]),
    ).toEqual({
      completedSets: 2,
      totalSets: 3,
      totalVolume: 185 * 8 + 135 * 10,
    });
  });
});
