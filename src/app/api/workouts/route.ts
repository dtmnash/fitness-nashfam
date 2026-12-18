import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { formatLocalDate, isValidDateString } from "@/lib/fitness-utils";
import { getStore } from "@/lib/store";

const startWorkoutSchema = z.object({
  date: z.string().optional(),
  templateId: z.string().nullable().optional(),
  name: z.string().trim().max(80).optional(),
});

export async function GET(request: Request) {
  return withAuth(async (session) => {
    const { searchParams } = new URL(request.url);
    const limitParam = Number(searchParams.get("limit") ?? 25);
    const limit = Number.isFinite(limitParam)
      ? Math.max(1, Math.min(100, Math.round(limitParam)))
      : 25;

    const workouts = await getStore().listWorkouts(session.user.id, limit);
    return NextResponse.json({ workouts });
  });
}

export async function POST(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => ({}));
    const parsed = startWorkoutSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workout payload." },
        { status: 400 },
      );
    }

    const date =
      parsed.data.date && isValidDateString(parsed.data.date)
        ? parsed.data.date
        : formatLocalDate();

    const result = await getStore().startWorkout(session.user.id, {
      date,
      templateId: parsed.data.templateId ?? null,
      name: parsed.data.name,
    });

    return NextResponse.json(result, { status: 201 });
  });
}
