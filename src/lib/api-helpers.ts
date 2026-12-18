import { NextResponse } from "next/server";
import { requireAuthorizedSession, type AuthorizedSession } from "@/lib/session";

export async function withAuth(
  handler: (session: AuthorizedSession) => Promise<NextResponse>,
): Promise<NextResponse> {
  const authResult = await requireAuthorizedSession();
  if (!authResult.ok) {
    return NextResponse.json(
      {
        error: authResult.error,
        ...(authResult.missingEnvVars
          ? { missingEnvVars: authResult.missingEnvVars }
          : {}),
      },
      { status: authResult.status },
    );
  }

  try {
    return await handler(authResult.session);
  } catch (err) {
    console.error("API route error:", err);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function withAdminAuth(
  handler: (session: AuthorizedSession) => Promise<NextResponse>,
): Promise<NextResponse> {
  return withAuth(async (session) => {
    if (!session.isAdmin) {
      return NextResponse.json(
        { error: "Admin privileges required." },
        { status: 403 },
      );
    }
    return handler(session);
  });
}
