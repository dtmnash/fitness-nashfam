import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const createGoalSchema = z.object({
  label: z.string().trim().min(1, "Goal label is required.").max(80),
});

export async function GET() {
  return withAuth(async (session) => {
    const goals = await getStore().listGoals(session.user.id);
    return NextResponse.json({ goals });
  });
}

export async function POST(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsed = createGoalSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid goal." },
        { status: 400 },
      );
    }

    const goal = await getStore().createGoal(session.user.id, parsed.data.label);
    return NextResponse.json({ goal }, { status: 201 });
  });
}
