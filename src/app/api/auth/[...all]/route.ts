import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse } from "next/server";
import { ensureSchema } from "@/db/ensure-schema";
import { getAuth } from "@/lib/auth";
import { getAuthConfigStatus } from "@/lib/config";

async function handle(method: "GET" | "POST", request: Request) {
  const status = getAuthConfigStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        error: "Authentication is not configured yet.",
        missingEnvVars: status.missingEnvVars,
      },
      { status: 503 },
    );
  }

  await ensureSchema();
  const handler = toNextJsHandler(getAuth());
  return handler[method](request);
}

export async function GET(request: Request) {
  return handle("GET", request);
}

export async function POST(request: Request) {
  return handle("POST", request);
}
