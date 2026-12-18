import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const setSchema = z.object({
  id: z.string().min(1),
  weight: z.number().min(0).max(5000).nullable(),
  reps: z.number().int().min(0).max(1000).nullable(),
  completed: z.boolean(),
});

const exerciseSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  sortOrder: z.number().int().min(0).max(200),
  sets: z.array(setSchema).max(30),
});

const updateWorkoutSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  notes: z.string().max(1000).nullable().optional(),
  exercises: z.array(exerciseSchema).max(40).optional(),
  complete: z.boolean().optional(),
  updateTemplate: z.boolean().optional(),
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const result = await getStore().getWorkoutWithHistory(session.user.id, id);
    if (!result) {
      return NextResponse.json(
        { error: "Workout not found." },
        { status: 404 },
      );
    }
    return NextResponse.json(result);
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const json = await request.json().catch(() => null);
    const parsed = updateWorkoutSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workout update." },
        { status: 400 },
      );
    }

    const result = await getStore().updateWorkout(
      session.user.id,
      id,
      parsed.data,
    );
    if (!result) {
      return NextResponse.json(
        { error: "Workout not found." },
        { status: 404 },
      );
    }
    return NextResponse.json(result);
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const deleted = await getStore().deleteWorkout(session.user.id, id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Workout not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  });
}
