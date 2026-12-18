export type AuthConfigStatus = {
  configured: boolean;
  missingEnvVars: string[];
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isDemoMode(): boolean {
  if (process.env.VERCEL_ENV === "production") {
    return false;
  }
  return process.env.DEMO_MODE === "true";
}

export function getAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS ?? "";
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of raw.split(",")) {
    const normalized = normalizeEmail(part);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  }
  return result;
}

export function isAdminEmail(email: string): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return getAdminEmails().includes(normalized);
}

export function getAuthConfigStatus(): AuthConfigStatus {
  const required = [
    "DATABASE_URL",
    "BETTER_AUTH_SECRET",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
  ] as const;

  const missingEnvVars = required.filter((key) => {
    const value = process.env[key];
    return !value || value.trim().length === 0;
  });

  return {
    configured: missingEnvVars.length === 0,
    missingEnvVars: [...missingEnvVars],
  };
}

export function getAiModelId(): string {
  const configured = process.env.AI_GATEWAY_MODEL?.trim();
  return configured && configured.length > 0 ? configured : "google/gemini-3-flash";
}

export function hasAiGatewayAuth(): boolean {
  return Boolean(
    process.env.VERCEL === "1" ||
      process.env.VERCEL_OIDC_TOKEN?.trim() ||
      process.env.AI_GATEWAY_API_KEY?.trim(),
  );
}
