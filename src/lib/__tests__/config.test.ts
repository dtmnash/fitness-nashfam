import { afterEach, describe, expect, it } from "vitest";
import {
  getAdminEmails,
  getAuthConfigStatus,
  isAdminEmail,
  isDemoMode,
} from "@/lib/config";

describe("config & security guards", () => {
  const origEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("never allows demo mode when VERCEL_ENV is production", () => {
    process.env.DEMO_MODE = "true";
    process.env.VERCEL_ENV = "preview";
    expect(isDemoMode()).toBe(true);

    process.env.VERCEL_ENV = "production";
    expect(isDemoMode()).toBe(false);
  });

  it("parses and deduplicates ADMIN_EMAILS case-insensitively", () => {
    process.env.ADMIN_EMAILS = " DTMNash@gmail.com , other@nashfam.app , dtmnash@gmail.com ";
    expect(getAdminEmails()).toEqual([
      "dtmnash@gmail.com",
      "other@nashfam.app",
    ]);
    expect(isAdminEmail("dtmnash@gmail.com")).toBe(true);
    expect(isAdminEmail("someone@gmail.com")).toBe(false);
  });

  it("reports missing auth env var names without exposing values", () => {
    delete process.env.DATABASE_URL;
    delete process.env.BETTER_AUTH_SECRET;
    process.env.GOOGLE_CLIENT_ID = "client-id";
    delete process.env.GOOGLE_CLIENT_SECRET;

    const status = getAuthConfigStatus();
    expect(status.configured).toBe(false);
    expect(status.missingEnvVars).toEqual([
      "DATABASE_URL",
      "BETTER_AUTH_SECRET",
      "GOOGLE_CLIENT_SECRET",
    ]);
  });
});
