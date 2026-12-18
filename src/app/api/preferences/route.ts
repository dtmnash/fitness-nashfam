import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const updatePreferencesSchema = z.object({
  weightUnit: z.enum(["lbs", "kg"]).optional(),
  theme: z.enum(["dark", "light", "system"]).optional(),
  defaultRestSeconds: z.number().int().min(0).max(600).optional(),
  targetCalories: z.number().int().min(100).max(15000).nullable().optional(),
  targetProtein: z.number().int().min(10).max(1000).nullable().optional(),
  targetCarbs: z.number().int().min(0).max(2000).nullable().optional(),
  targetFat: z.number().int().min(0).max(1000).nullable().optional(),
});

export async function GET() {
  return withAuth(async (session) => {
    const preferences = await getStore().getPreferences(session.user.id);
    return NextResponse.json({ preferences });
  });
}

export async function PATCH(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsed = updatePreferencesSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid preferences." },
        { status: 400 },
      );
    }

    const preferences = await getStore().updatePreferences(
      session.user.id,
      parsed.data,
    );
    return NextResponse.json({ preferences });
  });
}
