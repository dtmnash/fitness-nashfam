"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Dumbbell, ShieldAlert } from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface SignInCardProps {
  errorCode: string | null;
  authConfigured: boolean;
  missingEnvVars: string[];
  isDemo: boolean;
}

export function SignInCard({
  errorCode,
  authConfigured,
  missingEnvVars,
  isDemo,
}: SignInCardProps) {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const isNotAuthorized =
    errorCode === "EMAIL_NOT_ALLOWED" ||
    errorCode === "not_authorized" ||
    errorCode === "Failed_to_create_user";

  async function handleGoogleSignIn() {
    setLoading(true);
    setLocalError(null);
    try {
      const res = await authClient.signIn.social({
        provider: "google",
        callbackURL: "/",
        errorCallbackURL: "/sign-in",
      });
      if (res?.error) {
        setLocalError(res.error.message || "Could not start Google sign-in.");
        setLoading(false);
      }
    } catch {
      setLocalError("Unable to reach authentication server.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 sm:p-8 shadow-xl">
      <div className="mb-6 flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
          <Dumbbell className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            NashFam Fitness
          </h1>
          <p className="text-sm text-[var(--text-muted)]">
            Private lifts, macros & daily habits
          </p>
        </div>
      </div>

      {isNotAuthorized && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-sm text-red-700 dark:text-red-300"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">Google account not authorized</p>
            <p className="mt-0.5 text-xs opacity-90">
              Your email address is not on the authorized allowlist for{" "}
              <span className="font-medium">fitness.nashfam.app</span>. Ask an
              admin to add your email in Settings, then try again.
            </p>
          </div>
        </div>
      )}

      {!isNotAuthorized && errorCode && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-sm text-amber-800 dark:text-amber-300"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-medium">Sign-in could not complete</p>
            <p className="mt-0.5 text-xs opacity-90">Error: {errorCode}</p>
          </div>
        </div>
      )}

      {localError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300"
        >
          {localError}
        </div>
      )}

      {!authConfigured && !isDemo && (
        <div className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
          <p className="font-semibold">Missing configuration variables:</p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 font-mono">
            {missingEnvVars.map((envName) => (
              <li key={envName}>{envName}</li>
            ))}
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={handleGoogleSignIn}
        disabled={loading || (!authConfigured && !isDemo)}
        className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
          <path
            fill="currentColor"
            d="M21.35 11.1H12v3.8h5.35c-.25 1.35-1.5 3.95-5.35 3.95-3.22 0-5.85-2.67-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.57-2.48C16.68 4.4 14.55 3.5 12 3.5 7.03 3.5 3 7.53 3 12.5s4.03 9 9 9c5.2 0 8.65-3.65 8.65-8.8 0-.6-.07-1.05-.15-1.6z"
          />
        </svg>
        {loading ? "Connecting to Google..." : "Continue with Google"}
      </button>

      {isDemo && (
        <Link
          href="/"
          className="mt-3 flex min-h-12 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 text-sm font-medium transition hover:opacity-90"
        >
          Enter Preview Demo Mode
        </Link>
      )}

      <p className="mt-5 text-center text-xs text-[var(--text-muted)]">
        Access is restricted to invited email addresses.
      </p>
    </div>
  );
}
