import { Output, generateText } from "ai";
import { z } from "zod";
import { getAiModelId, hasAiGatewayAuth, isDemoMode } from "@/lib/config";

export const parsedMealSchema = z.object({
  summary: z
    .string()
    .min(1)
    .max(80)
    .describe("Short cleaned-up meal label, 2 to 6 words."),
  calories: z.number().int().min(0).max(10000),
  protein: z.number().int().min(0).max(500),
  carbs: z.number().int().min(0).max(1000),
  fat: z.number().int().min(0).max(500),
});

export type ParsedMeal = z.infer<typeof parsedMealSchema>;

const DEMO_FOOD_KEYWORDS: Array<{
  pattern: RegExp;
  cal: number;
  p: number;
  c: number;
  f: number;
  label: string;
}> = [
  { pattern: /\begg/i, cal: 75, p: 6, c: 1, f: 5, label: "Eggs" },
  { pattern: /\bturkey sausage/i, cal: 110, p: 11, c: 1, f: 7, label: "Turkey sausage" },
  { pattern: /\bsausage/i, cal: 170, p: 10, c: 1, f: 14, label: "Sausage" },
  { pattern: /\bbacon/i, cal: 90, p: 6, c: 0, f: 7, label: "Bacon" },
  { pattern: /\bchicken/i, cal: 240, p: 42, c: 0, f: 6, label: "Chicken" },
  { pattern: /\bsteak|beef/i, cal: 340, p: 36, c: 0, f: 20, label: "Beef" },
  { pattern: /\bsalmon|fish/i, cal: 290, p: 32, c: 0, f: 17, label: "Salmon" },
  { pattern: /\bprotein|whey|shake/i, cal: 150, p: 28, c: 4, f: 2, label: "Protein shake" },
  { pattern: /\bgreek yogurt|yogurt/i, cal: 150, p: 17, c: 8, f: 4, label: "Greek yogurt" },
  { pattern: /\brice/i, cal: 210, p: 4, c: 45, f: 1, label: "Rice" },
  { pattern: /\boats|oatmeal/i, cal: 180, p: 6, c: 32, f: 3, label: "Oatmeal" },
  { pattern: /\btoast|bread|bagel/i, cal: 160, p: 5, c: 30, f: 2, label: "Bread" },
  { pattern: /\bbanana/i, cal: 105, p: 1, c: 27, f: 0, label: "Banana" },
  { pattern: /\bberr(y|ies)/i, cal: 50, p: 1, c: 12, f: 0, label: "Berries" },
  { pattern: /\bavocado/i, cal: 160, p: 2, c: 8, f: 15, label: "Avocado" },
  { pattern: /\bpeanut butter|almond butter/i, cal: 190, p: 7, c: 6, f: 16, label: "Nut butter" },
  { pattern: /\bmilk/i, cal: 120, p: 8, c: 12, f: 5, label: "Milk" },
  { pattern: /\bsalad|greens|broccoli|veggie/i, cal: 70, p: 3, c: 10, f: 2, label: "Greens" },
  { pattern: /\bburger/i, cal: 540, p: 32, c: 40, f: 28, label: "Burger" },
  { pattern: /\bpizza/i, cal: 310, p: 13, c: 36, f: 12, label: "Pizza" },
];

export function estimateMealFallback(rawInput: string): ParsedMeal {
  const cleaned = rawInput.trim().replace(/\s+/g, " ");
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  const matchedLabels: string[] = [];

  for (const item of DEMO_FOOD_KEYWORDS) {
    const match = cleaned.match(item.pattern);
    if (!match) continue;
    const prefix = cleaned.slice(Math.max(0, (match.index ?? 0) - 6), match.index ?? 0);
    const numMatch = prefix.match(/(\d+)\s*$/);
    const count = numMatch ? Math.min(6, Math.max(1, Number(numMatch[1]))) : 1;
    const multiplier =
      item.label === "Eggs" || item.label === "Bacon" || item.label === "Pizza"
        ? count
        : count > 1 && count <= 3
          ? count
          : 1;
    calories += item.cal * multiplier;
    protein += item.p * multiplier;
    carbs += item.c * multiplier;
    fat += item.f * multiplier;
    matchedLabels.push(item.label);
  }

  if (matchedLabels.length === 0) {
    calories = 380;
    protein = 24;
    carbs = 38;
    fat = 14;
  }

  const words = cleaned.split(" ").slice(0, 6).join(" ");
  const summary =
    words.length > 0
      ? words.charAt(0).toUpperCase() + words.slice(1)
      : "Quick Meal";

  return {
    summary: summary.slice(0, 60),
    calories: Math.round(calories),
    protein: Math.round(protein),
    carbs: Math.round(carbs),
    fat: Math.round(fat),
  };
}

export async function parseMealInput(rawInput: string): Promise<{
  parsed: ParsedMeal;
  usedFallback: boolean;
}> {
  const cleaned = rawInput.trim();
  if (!cleaned) {
    throw new Error("Meal description cannot be empty.");
  }

  if (isDemoMode() && !hasAiGatewayAuth()) {
    return {
      parsed: estimateMealFallback(cleaned),
      usedFallback: true,
    };
  }

  try {
    const model = getAiModelId();
    const { output } = await generateText({
      model,
      output: Output.object({
        schema: parsedMealSchema,
      }),
      system: [
        "You are a fast, practical nutrition estimator for a personal fitness tracker.",
        "Given a plain-text meal description, estimate total calories and macronutrients (protein, carbs, fat in grams) using standard US portion sizes unless quantities are specified.",
        "Return whole integers for calories, protein, carbs, and fat, and a concise 2 to 6 word cleaned-up summary label (for example: 'Eggs, turkey sausage & berries').",
      ].join(" "),
      prompt: cleaned,
    });

    const validated = parsedMealSchema.parse({
      summary: output.summary.trim(),
      calories: Math.round(output.calories),
      protein: Math.round(output.protein),
      carbs: Math.round(output.carbs),
      fat: Math.round(output.fat),
    });

    return { parsed: validated, usedFallback: false };
  } catch (err) {
    if (isDemoMode()) {
      return {
        parsed: estimateMealFallback(cleaned),
        usedFallback: true,
      };
    }
    throw err;
  }
}
