import { NextResponse } from "next/server";
import {
  getAiModelId,
  getAuthConfigStatus,
  hasAiGatewayAuth,
  isDemoMode,
} from "@/lib/config";

export async function GET() {
  const authStatus = getAuthConfigStatus();
  const demo = isDemoMode();

  return NextResponse.json({
    ok: demo || authStatus.configured,
    mode: demo ? "demo" : "production",
    vercelEnv: process.env.VERCEL_ENV ?? "local",
    authConfigured: authStatus.configured,
    missingEnvVars: authStatus.missingEnvVars,
    aiGatewayModel: getAiModelId(),
    aiGatewayAuthConfigured: hasAiGatewayAuth(),
  });
}
