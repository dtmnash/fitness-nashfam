import { describe, expect, it } from "vitest";
import { estimateMealFallback, parsedMealSchema } from "@/lib/ai/parse-meal";

describe("meal parsing schema & fallback estimator", () => {
  it("validates structured meal output schema", () => {
    const valid = parsedMealSchema.parse({
      summary: "Eggs & turkey sausage",
      calories: 430,
      protein: 34,
      carbs: 14,
      fat: 26,
    });
    expect(valid.summary).toBe("Eggs & turkey sausage");

    expect(() =>
      parsedMealSchema.parse({
        summary: "",
        calories: -10,
        protein: 10,
        carbs: 10,
        fat: 10,
      }),
    ).toThrow();
  });

  it("estimates common foods deterministically when demo fallback runs", () => {
    const result = estimateMealFallback(
      "3 scrambled eggs, 2 turkey sausage links, berries",
    );
    expect(result.calories).toBeGreaterThan(250);
    expect(result.protein).toBeGreaterThan(20);
    expect(result.summary.length).toBeGreaterThan(0);
  });
});
