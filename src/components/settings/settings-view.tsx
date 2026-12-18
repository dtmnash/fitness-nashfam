"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { authClient } from "@/lib/auth-client";
import type { ThemePreference, WeightUnit } from "@/lib/fitness-utils";
import type {
  AllowedEmailRecord,
  GoalDefinitionRecord,
  UserPreferencesRecord,
} from "@/lib/store/types";

interface SettingsViewProps {
  userName: string;
  userEmail: string;
  isAdmin: boolean;
  isDemo: boolean;
  initialPreferences: UserPreferencesRecord;
  initialGoals: GoalDefinitionRecord[];
  initialAllowedEmails: AllowedEmailRecord[];
}

export function SettingsView({
  userName,
  userEmail,
  isAdmin,
  isDemo,
  initialPreferences,
  initialGoals,
  initialAllowedEmails,
}: SettingsViewProps) {
  const router = useRouter();
  const { setTheme } = useTheme();

  const [prefs, setPrefs] = useState<UserPreferencesRecord>(initialPreferences);
  const [targetCal, setTargetCal] = useState(
    initialPreferences.targetCalories !== null
      ? String(initialPreferences.targetCalories)
      : "",
  );
  const [targetP, setTargetP] = useState(
    initialPreferences.targetProtein !== null
      ? String(initialPreferences.targetProtein)
      : "",
  );
  const [targetC, setTargetC] = useState(
    initialPreferences.targetCarbs !== null
      ? String(initialPreferences.targetCarbs)
      : "",
  );
  const [targetF, setTargetF] = useState(
    initialPreferences.targetFat !== null
      ? String(initialPreferences.targetFat)
      : "",
  );
  const [targetsSaved, setTargetsSaved] = useState(false);

  const [goals, setGoals] = useState<GoalDefinitionRecord[]>(initialGoals);
  const [newGoalLabel, setNewGoalLabel] = useState("");
  const [addingGoal, setAddingGoal] = useState(false);

  const [allowedEmails, setAllowedEmails] =
    useState<AllowedEmailRecord[]>(initialAllowedEmails);
  const [newEmail, setNewEmail] = useState("");
  const [newNote, setNewNote] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [addingEmail, setAddingEmail] = useState(false);

  async function patchPreferences(patch: Partial<UserPreferencesRecord>) {
    const res = await fetch("/api/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return;
    const body = (await res.json()) as { preferences: UserPreferencesRecord };
    setPrefs(body.preferences);
  }

  async function handleSaveTargets(e: FormEvent) {
    e.preventDefault();
    const toNum = (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return null;
      const n = Math.round(Number(trimmed));
      return Number.isFinite(n) && n >= 0 ? n : null;
    };

    await patchPreferences({
      targetCalories: toNum(targetCal),
      targetProtein: toNum(targetP),
      targetCarbs: toNum(targetC),
      targetFat: toNum(targetF),
    });
    setTargetsSaved(true);
    window.setTimeout(() => setTargetsSaved(false), 1500);
  }

  async function handleClearTargets() {
    setTargetCal("");
    setTargetP("");
    setTargetC("");
    setTargetF("");
    await patchPreferences({
      targetCalories: null,
      targetProtein: null,
      targetCarbs: null,
      targetFat: null,
    });
  }

  async function handleAddGoal(e: FormEvent) {
    e.preventDefault();
    const label = newGoalLabel.trim();
    if (!label || addingGoal) return;
    setAddingGoal(true);
    try {
      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label }),
      });
      if (!res.ok) return;
      const body = (await res.json()) as { goal: GoalDefinitionRecord };
      setGoals((prev) => [...prev, body.goal]);
      setNewGoalLabel("");
    } finally {
      setAddingGoal(false);
    }
  }

  async function handleUpdateGoal(
    goalId: string,
    patch: { label?: string; active?: boolean; sortOrder?: number },
  ) {
    const res = await fetch(`/api/goals/${goalId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) return;
    const body = (await res.json()) as { goal: GoalDefinitionRecord };
    setGoals((prev) =>
      prev
        .map((g) => (g.id === goalId ? body.goal : g))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    );
  }

  async function handleMoveGoal(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= goals.length) return;
    const a = goals[index]!;
    const b = goals[target]!;
    const next = [...goals];
    next[index] = { ...b, sortOrder: a.sortOrder };
    next[target] = { ...a, sortOrder: b.sortOrder };
    setGoals(next.sort((x, y) => x.sortOrder - y.sortOrder));

    await Promise.all([
      fetch(`/api/goals/${a.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sortOrder: b.sortOrder }),
      }),
      fetch(`/api/goals/${b.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sortOrder: a.sortOrder }),
      }),
    ]);
  }

  async function handleDeleteGoal(goalId: string) {
    const res = await fetch(`/api/goals/${goalId}`, { method: "DELETE" });
    if (res.ok) {
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
    }
  }

  async function handleAddAllowedEmail(e: FormEvent) {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!email || addingEmail) return;
    setAddingEmail(true);
    setEmailError(null);
    try {
      const res = await fetch("/api/admin/allowed-emails", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, note: newNote.trim() || null }),
      });
      const body = (await res.json().catch(() => ({}))) as {
        error?: string;
        allowedEmail?: AllowedEmailRecord;
      };
      if (!res.ok || !body.allowedEmail) {
        setEmailError(body.error || "Could not add email.");
        return;
      }
      setAllowedEmails((prev) => {
        const filtered = prev.filter(
          (item) => item.email !== body.allowedEmail!.email,
        );
        return [...filtered, body.allowedEmail!].sort((a, b) =>
          a.email.localeCompare(b.email),
        );
      });
      setNewEmail("");
      setNewNote("");
    } finally {
      setAddingEmail(false);
    }
  }

  async function handleRemoveAllowedEmail(email: string) {
    setEmailError(null);
    const res = await fetch("/api/admin/allowed-emails", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      setEmailError(body.error || "Could not remove email.");
      return;
    }
    setAllowedEmails((prev) => prev.filter((item) => item.email !== email));
  }

  async function handleSignOut() {
    if (isDemo) {
      router.push("/sign-in");
      return;
    }
    await authClient.signOut();
    router.push("/sign-in");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight">Settings</h1>
        <p className="text-xs text-[var(--text-muted)]">
          Customize daily habits, targets, units, and access.
        </p>
      </div>

      {/* Daily Goals Manager */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-3">
        <div>
          <h2 className="text-sm font-semibold">Daily Goals</h2>
          <p className="text-xs text-[var(--text-muted)]">
            Simple daily yes/no checkboxes shown on your Today dashboard.
          </p>
        </div>

        <form onSubmit={handleAddGoal} className="flex gap-2">
          <input
            type="text"
            value={newGoalLabel}
            onChange={(e) => setNewGoalLabel(e.target.value)}
            placeholder="Add new daily habit (e.g. Creatine 5g)"
            className="min-h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={addingGoal || !newGoalLabel.trim()}
            className="flex min-h-11 items-center gap-1 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Add
          </button>
        </form>

        <div className="space-y-2">
          {goals.map((goal, idx) => (
            <div
              key={goal.id}
              className={`flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3 py-2 ${
                goal.active ? "" : "opacity-60"
              }`}
            >
              <input
                type="text"
                aria-label={`Edit goal ${goal.label}`}
                defaultValue={goal.label}
                onBlur={(e) => {
                  const val = e.target.value.trim();
                  if (val && val !== goal.label) {
                    void handleUpdateGoal(goal.id, { label: val });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
                className="min-h-9 min-w-0 flex-1 rounded-lg bg-transparent px-1 text-sm font-medium focus:bg-[var(--bg-card)] focus:outline-none"
              />

              <button
                type="button"
                aria-label="Move goal up"
                disabled={idx === 0}
                onClick={() => handleMoveGoal(idx, -1)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-card)] disabled:opacity-30"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Move goal down"
                disabled={idx === goals.length - 1}
                onClick={() => handleMoveGoal(idx, 1)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-card)] disabled:opacity-30"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label={goal.active ? "Archive goal" : "Restore goal"}
                title={goal.active ? "Archive goal" : "Restore goal"}
                onClick={() =>
                  handleUpdateGoal(goal.id, { active: !goal.active })
                }
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-card)]"
              >
                {goal.active ? (
                  <Archive className="h-4 w-4" />
                ) : (
                  <ArchiveRestore className="h-4 w-4 text-emerald-500" />
                )}
              </button>
              <button
                type="button"
                aria-label={`Delete goal ${goal.label}`}
                onClick={() => handleDeleteGoal(goal.id)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-red-500"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Daily Targets */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">
              Optional Daily Macro Targets
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Leave blank to show running totals only.
            </p>
          </div>
          {targetsSaved && (
            <span className="text-xs font-medium text-emerald-500">
              Saved
            </span>
          )}
        </div>

        <form onSubmit={handleSaveTargets} className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "Calories", val: targetCal, set: setTargetCal },
              { label: "Protein (g)", val: targetP, set: setTargetP },
              { label: "Carbs (g)", val: targetC, set: setTargetC },
              { label: "Fat (g)", val: targetF, set: setTargetF },
            ].map((field) => (
              <label
                key={field.label}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2"
              >
                <span className="block text-[11px] text-[var(--text-muted)]">
                  {field.label}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={field.val}
                  onChange={(e) => field.set(e.target.value)}
                  placeholder="Optional"
                  className="tabular-nums mt-0.5 w-full bg-transparent text-sm font-semibold focus:outline-none"
                />
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={handleClearTargets}
              className="min-h-10 rounded-xl border border-[var(--border-subtle)] px-3.5 text-xs font-medium"
            >
              Clear Targets
            </button>
            <button
              type="submit"
              className="min-h-10 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              Save Targets
            </button>
          </div>
        </form>
      </section>

      {/* Preferences */}
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 space-y-4">
        <h2 className="text-sm font-semibold">App Preferences</h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <p className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
              Weight Unit
            </p>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--bg-elevated)] p-1">
              {(["lbs", "kg"] as WeightUnit[]).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => patchPreferences({ weightUnit: unit })}
                  className={`min-h-9 rounded-lg text-xs font-semibold uppercase transition ${
                    prefs.weightUnit === unit
                      ? "bg-emerald-600 text-white"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
              Theme
            </p>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-elevated)] p-1">
              {(["dark", "light", "system"] as ThemePreference[]).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTheme(t);
                    void patchPreferences({ theme: t });
                  }}
                  className={`min-h-9 rounded-lg text-xs font-semibold capitalize transition ${
                    prefs.theme === t
                      ? "bg-emerald-600 text-white"
                      : "text-[var(--text-muted)]"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
              Rest Timer
            </p>
            <select
              aria-label="Default rest timer"
              value={prefs.defaultRestSeconds}
              onChange={(e) =>
                patchPreferences({
                  defaultRestSeconds: Number(e.target.value),
                })
              }
              className="min-h-11 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 text-sm font-medium focus:outline-none"
            >
              <option value={0}>Off</option>
              <option value={60}>60 seconds</option>
              <option value={90}>90 seconds</option>
              <option value={120}>2 minutes</option>
              <option value={180}>3 minutes</option>
            </select>
          </div>
        </div>
      </section>

      {/* Admin Allowlist Card */}
      {isAdmin && (
        <section className="rounded-2xl border border-emerald-500/30 bg-[var(--bg-card)] p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="text-sm font-semibold">
                Authorized Users (Allowlist)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Only Google accounts matching these emails can sign in. Removing
                an email revokes their sessions immediately.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleAddAllowedEmail}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="name@gmail.com"
              aria-label="Authorized email address"
              className="min-h-11 flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Note (optional)"
              aria-label="User note"
              className="min-h-11 sm:w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 text-sm focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={addingEmail || !newEmail.trim()}
              className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <UserPlus className="h-4 w-4" />
              Allow
            </button>
          </form>

          {emailError && (
            <p role="alert" className="text-xs text-red-500">
              {emailError}
            </p>
          )}

          <div className="space-y-2">
            {allowedEmails.map((entry) => (
              <div
                key={entry.email}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/50 px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-medium">
                      {entry.email}
                    </span>
                    {entry.isAdmin && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                        Admin
                      </span>
                    )}
                  </div>
                  {entry.note && (
                    <p className="truncate text-xs text-[var(--text-muted)]">
                      {entry.note}
                    </p>
                  )}
                </div>

                {!entry.isAdmin && (
                  <button
                    type="button"
                    aria-label={`Remove ${entry.email}`}
                    onClick={() => handleRemoveAllowedEmail(entry.email)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-red-500/15 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Account */}
      <section className="flex flex-col gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-semibold">{userName}</p>
          <p className="text-xs text-[var(--text-muted)]">{userEmail}</p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 text-sm font-medium transition hover:border-red-500/40 hover:text-red-500"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </section>
    </div>
  );
}
