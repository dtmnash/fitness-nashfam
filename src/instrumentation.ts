import { isDemoMode } from "@/lib/config";

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (isDemoMode()) return;
  if (!process.env.DATABASE_URL || process.env.DATABASE_URL.trim().length === 0) {
    return;
  }

  const { ensureSchema } = await import("@/db/ensure-schema");
  await ensureSchema().catch((err) => {
    console.error("[instrumentation] ensureSchema failed:", err);
  });
}
