import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { formatLocalDate, isValidDateString } from "@/lib/fitness-utils";
import { getStore } from "@/lib/store";

const createMealSchema = z.object({
  date: z.string().optional(),
  rawInput: z.string().trim().max(500).optional(),
  summary: z.string().trim().min(1, "Meal label is required.").max(100),
  calories: z.number().int().min(0).max(10000),
  protein: z.number().int().min(0).max(500),
  carbs: z.number().int().min(0).max(1000),
  fat: z.number().int().min(0).max(500),
  source: z.enum(["manual", "repeat"]).default("manual"),
});

export async function POST(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsed = createMealSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid meal payload." },
        { status: 400 },
      );
    }

    const date =
      parsed.data.date && isValidDateString(parsed.data.date)
        ? parsed.data.date
        : formatLocalDate();

    const meal = await getStore().createMeal(session.user.id, {
      date,
      rawInput: parsed.data.rawInput?.trim() || parsed.data.summary,
      summary: parsed.data.summary,
      calories: parsed.data.calories,
      protein: parsed.data.protein,
      carbs: parsed.data.carbs,
      fat: parsed.data.fat,
      source: parsed.data.source,
    });

    return NextResponse.json({ meal }, { status: 201 });
  });
}
