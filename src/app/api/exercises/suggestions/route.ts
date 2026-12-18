import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api-helpers";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  return withAuth(async (session) => {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q") ?? "";
    const suggestions = await getStore().getExerciseSuggestions(
      session.user.id,
      q,
    );
    return NextResponse.json({ suggestions });
  });
}
