import { NextResponse } from "next/server";
import { ensureSchema } from "@/db/ensure-schema";
import {
  getAiModelId,
  getAuthConfigStatus,
  hasAiGatewayAuth,
  isDemoMode,
} from "@/lib/config";

export async function GET() {
  const authStatus = getAuthConfigStatus();
  const demo = isDemoMode();

  let schemaReady = demo;
  let schemaCreated: boolean | undefined;

  if (!demo && process.env.DATABASE_URL?.trim()) {
    try {
      const result = await ensureSchema();
      schemaReady = result.ready;
      schemaCreated = result.created;
    } catch (err) {
      console.error("Health schema check failed:", err);
      schemaReady = false;
    }
  }

  return NextResponse.json({
    ok: demo || (authStatus.configured && schemaReady),
    mode: demo ? "demo" : "production",
    vercelEnv: process.env.VERCEL_ENV ?? "local",
    authConfigured: authStatus.configured,
    missingEnvVars: authStatus.missingEnvVars,
    schemaReady,
    ...(schemaCreated !== undefined ? { schemaCreated } : {}),
    aiGatewayModel: getAiModelId(),
    aiGatewayAuthConfigured: hasAiGatewayAuth(),
  });
}
