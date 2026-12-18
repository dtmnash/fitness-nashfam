import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const updateGoalSchema = z.object({
  label: z.string().trim().min(1).max(80).optional(),
  active: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const json = await request.json().catch(() => null);
    const parsed = updateGoalSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid goal update." },
        { status: 400 },
      );
    }

    const goal = await getStore().updateGoal(session.user.id, id, parsed.data);
    if (!goal) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }
    return NextResponse.json({ goal });
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const deleted = await getStore().deleteGoal(session.user.id, id);
    if (!deleted) {
      return NextResponse.json({ error: "Goal not found." }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  });
}
