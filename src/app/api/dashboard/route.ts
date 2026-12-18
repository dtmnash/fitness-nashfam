import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api-helpers";
import { formatLocalDate, isValidDateString } from "@/lib/fitness-utils";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  return withAuth(async (session) => {
    const { searchParams } = new URL(request.url);
    const requestedDate = searchParams.get("date");
    const date =
      requestedDate && isValidDateString(requestedDate)
        ? requestedDate
        : formatLocalDate();

    const payload = await getStore().getDashboard(session.user.id, date);
    return NextResponse.json(payload);
  });
}
