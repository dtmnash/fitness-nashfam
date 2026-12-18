import { isDemoMode } from "@/lib/config";
import { getDemoStore } from "./demo-store";
import { getPostgresStore } from "./postgres-store";
import type { FitnessStore } from "./types";

export * from "./types";

export function getStore(): FitnessStore {
  if (isDemoMode()) {
    return getDemoStore();
  }
  return getPostgresStore();
}
