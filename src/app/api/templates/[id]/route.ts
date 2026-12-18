import { NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

const templateExerciseSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1).max(80),
  defaultSets: z.number().int().min(1).max(20).default(3),
});

const updateTemplateSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  exercises: z.array(templateExerciseSchema).max(30).optional(),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const json = await request.json().catch(() => null);
    const parsed = updateTemplateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid template update." },
        { status: 400 },
      );
    }

    const template = await getStore().updateTemplate(
      session.user.id,
      id,
      parsed.data,
    );
    if (!template) {
      return NextResponse.json(
        { error: "Template not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ template });
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return withAuth(async (session) => {
    const { id } = await context.params;
    const deleted = await getStore().deleteTemplate(session.user.id, id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Template not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  });
}
