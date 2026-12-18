import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const updateMealSchema = z.object({
  summary: z.string().trim().min(1).max(100).optional(),
  calories: z.number().int().min(0).max(10000).optional(),
  protein: z.number().int().min(0).max(500).optional(),
  carbs: z.number().int().min(0).max(1000).optional(),
  fat: z.number().int().min(0).max(500).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const json = await request.json().catch(() => null);
    const parsed = updateMealSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid meal update." },
        { status: 400 },
      );
    }

    const updated = await getStore().updateMeal(
      session.user.id,
      id,
      parsed.data,
    );
    if (!updated) {
      return NextResponse.json({ error: "Meal not found." }, { status: 404 });
    }
    return NextResponse.json({ meal: updated });
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const deleted = await getStore().deleteMeal(session.user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Meal not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  });
}
