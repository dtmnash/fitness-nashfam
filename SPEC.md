# SPEC.md — Lightweight Personal Fitness Tracker

## 1. Product Vision & UX Principles
A fast, single-user web app for tracking lifts, estimated calories/macros, and daily habits.
- **Mobile-first, desktop-ready:** Designed for one-handed gym use (large tap targets, minimal typing) while syncing cleanly to desktop for end-of-day review.
- **Speed over precision:** Every interaction (logging a set, entering a meal, checking a habit) should take under 10 seconds.
- **Single-user simplicity:** Simple Google Sign-In (or single-user auth) with cloud sync so phone and desktop stay in lockstep.

## 2. Suggested Stack
- **Frontend:** Next.js (App Router), React, Tailwind CSS
- **Backend / Sync:** Firebase (Auth + Firestore) *or* Supabase (Auth + Postgres)
- **AI Parsing:** Google Gemini API (called server-side via Next.js Route Handler using Structured Outputs / JSON schema)

## 3. Core Modules & Workflows

### A. Today Dashboard (Home View)
- **Date Switcher:** Defaults to Today; allows stepping back to view/edit past days.
- **Calorie & Macro Strip:** Running daily total of estimated Calories, Protein (g), Carbs (g), and Fat (g).
- **Daily Goals (Checkboxes):** Simple yes/no toggles (e.g., "Workout Done", "Hit Protein", "Hydration"). Configurable in a lightweight Settings view; resets daily.
- **Quick Meal Input:** Always-accessible text box at the top or bottom of the dashboard.
- **Workout CTA:** "Start Workout" button (or "Resume Workout" if one is in progress).

### B. Hybrid Lift Tracker
- **Templates for Main Lifts:** Create/edit reusable templates (e.g., Upper A, Lower A). Starting a template pre-populates the session with those exercises.
- **Previous Session Reference:** Each exercise displays the last logged weight and reps inline (e.g., `Last: 225 x 5`) so progression is immediately visible.
- **Quick-Add for Everything Else:** Mid-workout `+ Add Exercise` button to log ad-hoc movements, accessories, or conditioning without editing a template.
- **Set Logging:** Minimal row per set (`Set #`, `Weight`, `Reps`, `Done` checkbox) with a `+ Add Set` button.

### C. AI Meal & Macro Logger
- **Input:** Single open text box (e.g., *"3 scrambled eggs, 2 turkey sausage links, handful of berries"*).
- **Backend Extraction:** Sends the text to a Gemini API route that returns strict JSON:
  - `summary` (cleaned-up short label)
  - `calories` (number)
  - `protein` (number, grams)
  - `carbs` (number, grams)
  - `fat` (number, grams)
- **Human-in-the-Loop Edit:** Entries appear in today's meal log immediately after parsing with **inline-editable numbers**, allowing a 2-second manual override if the AI estimate feels off.

## 4. High-Level Data Model
- `templates`: `{ id, name, exercises: [{ name, defaultSets }] }`
- `workouts`: `{ id, date, templateId?, startedAt, completedAt?, exercises: [{ name, sets: [{ weight, reps, completed }] }] }`
- `meals`: `{ id, date, rawInput, summary, calories, protein, carbs, fat, createdAt }`
- `goalDefinitions`: `{ id, label, active, sortOrder }`
- `dailyGoalLogs`: `{ date, completedGoalIds: [] }`

## 5. Explicit Non-Goals (Out of Scope for v1)
- **No food database or barcode scanner:** Rely strictly on Gemini text parsing + manual edits.
- **No micronutrient tracking:** Calories and P/C/F only.
- **No social features:** No feeds, sharing, or leaderboards.
- **No complex analytics/charts in v1:** Focus on clean daily logging and last-session lift lookup first.
- **No offline-first conflict resolution:** Standard cloud sync is sufficient (basic browser caching is fine).