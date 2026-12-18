import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const templateExerciseSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Exercise name is required.").max(80),
  defaultSets: z.number().int().min(1).max(20).default(3),
});

const createTemplateSchema = z.object({
  name: z.string().trim().min(1, "Template name is required.").max(80),
  exercises: z.array(templateExerciseSchema).max(30).default([]),
});

export async function GET() {
  return withAuth(async (session) => {
    const templates = await getStore().listTemplates(session.user.id);
    return NextResponse.json({ templates });
  });
}

export async function POST(request: Request) {
  return withAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsed = createTemplateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template." },
        { status: 400 },
      );
    }

    const template = await getStore().createTemplate(
      session.user.id,
      parsed.data,
    );
    return NextResponse.json({ template }, { status: 201 });
  });
}
