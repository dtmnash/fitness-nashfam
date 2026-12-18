import { NextResponse } from "next/server";
import { z } from "zod";
import { withAdminAuth } from "@/lib/api-helpers";
import { normalizeEmail } from "@/lib/config";
import { getStore } from "@/lib/store";

const addEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  note: z.string().trim().max(80).nullable().optional(),
});

const deleteEmailSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export async function GET() {
  return withAdminAuth(async () => {
    const allowedEmails = await getStore().listAllowedEmails();
    return NextResponse.json({ allowedEmails });
  });
}

export async function POST(request: Request) {
  return withAdminAuth(async (session) => {
    const json = await request.json().catch(() => null);
    const parsed = addEmailSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email." },
        { status: 400 },
      );
    }

    const record = await getStore().addAllowedEmail(
      normalizeEmail(parsed.data.email),
      parsed.data.note ?? null,
      session.user.email,
    );

    return NextResponse.json({ allowedEmail: record }, { status: 201 });
  });
}

export async function DELETE(request: Request) {
  return withAdminAuth(async () => {
    const json = await request.json().catch(() => null);
    const parsed = deleteEmailSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email." },
        { status: 400 },
      );
    }

    const result = await getStore().removeAllowedEmail(
      normalizeEmail(parsed.data.email),
    );
    if (!result.removed) {
      return NextResponse.json(
        { error: result.reason ?? "Email not found in allowlist." },
        { status: result.reason ? 400 : 404 },
      );
    }

    return NextResponse.json({ ok: true });
  });
}
