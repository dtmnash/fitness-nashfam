import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { isValidDateString } from "@/lib/fitness-utils";
import { getStore } from "@/lib/store";

const dailyGoalSchema = z.object({
  date: z.string().refine(isValidDateString, "Invalid date."),
  goalId: z.string().min(1),
  completed: z.boolean(),
});

export async function PUT(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsed = dailyGoalSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid toggle request." },
        { status: 400 },
      );
    }

    const completedGoalIds = await getStore().setDailyGoalCompleted(
      session.user.id,
      parsed.data.date,
      parsed.data.goalId,
      parsed.data.completed,
    );

    return NextResponse.json({ completedGoalIds });
  });
}
