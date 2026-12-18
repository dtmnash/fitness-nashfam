import { NextResponse } from "next/server";
import { z } from "zod";
import { parseMealInput } from "@/lib/ai/parse-meal";
import { withAuth } from "@/lib/api-helpers";
import { formatLocalDate, isValidDateString } from "@/lib/fitness-utils";
import { getStore } from "@/lib/store";

const parseMealRequestSchema = z.object({
  rawInput: z.string().trim().min(1, "Enter a meal description.").max(500),
  date: z.string().optional(),
});

export async function POST(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsedBody = parseMealRequestSchema.safeParse(json);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid meal input." },
        { status: 400 },
      );
    }

    const date =
      parsedBody.data.date && isValidDateString(parsedBody.data.date)
        ? parsedBody.data.date
        : formatLocalDate();

    try {
      const { parsed, usedFallback } = await parseMealInput(
        parsedBody.data.rawInput,
      );
      const meal = await getStore().createMeal(session.user.id, {
        date,
        rawInput: parsedBody.data.rawInput,
        summary: parsed.summary,
        calories: parsed.calories,
        protein: parsed.protein,
        carbs: parsed.carbs,
        fat: parsed.fat,
        source: "ai",
      });

      return NextResponse.json({ meal, usedFallback }, { status: 201 });
    } catch (err) {
      console.error("Meal parse error:", err);
      return NextResponse.json(
        {
          error:
            "AI meal parsing failed. You can use Manual entry right below while this clears.",
        },
        { status: 502 },
      );
    }
  });
}
