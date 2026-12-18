import { neon } from "@neondatabase/serverless";

export const REQUIRED_TABLES = [
  "user",
  "session",
  "account",
  "verification",
  "allowed_emails",
  "user_preferences",
  "templates",
  "workouts",
  "workout_exercises",
  "meals",
  "goal_definitions",
  "daily_goal_logs",
] as const;

export const SCHEMA_DDL_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS "user" (
    "id" text PRIMARY KEY NOT NULL,
    "name" text NOT NULL,
    "email" text NOT NULL UNIQUE,
    "email_verified" boolean DEFAULT false NOT NULL,
    "image" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "verification" (
    "id" text PRIMARY KEY NOT NULL,
    "identifier" text NOT NULL,
    "value" text NOT NULL,
    "expires_at" timestamp NOT NULL,
    "created_at" timestamp DEFAULT now(),
    "updated_at" timestamp DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS "allowed_emails" (
    "email" text PRIMARY KEY NOT NULL,
    "note" text,
    "added_by_email" text,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "session" (
    "id" text PRIMARY KEY NOT NULL,
    "expires_at" timestamp NOT NULL,
    "token" text NOT NULL UNIQUE,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    "ip_address" text,
    "user_agent" text,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade
  )`,
  `CREATE TABLE IF NOT EXISTS "account" (
    "id" text PRIMARY KEY NOT NULL,
    "account_id" text NOT NULL,
    "provider_id" text NOT NULL,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "access_token" text,
    "refresh_token" text,
    "id_token" text,
    "access_token_expires_at" timestamp,
    "refresh_token_expires_at" timestamp,
    "scope" text,
    "password" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "user_preferences" (
    "user_id" text PRIMARY KEY NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "weight_unit" text DEFAULT 'lbs' NOT NULL,
    "theme" text DEFAULT 'dark' NOT NULL,
    "default_rest_seconds" integer DEFAULT 90 NOT NULL,
    "target_calories" integer,
    "target_protein" integer,
    "target_carbs" integer,
    "target_fat" integer,
    "starter_goals_seeded" boolean DEFAULT false NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "templates" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "name" text NOT NULL,
    "exercises" jsonb NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "workouts" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "date" text NOT NULL,
    "template_id" text REFERENCES "public"."templates"("id") ON DELETE set null,
    "name" text NOT NULL,
    "started_at" timestamp DEFAULT now() NOT NULL,
    "completed_at" timestamp,
    "notes" text
  )`,
  `CREATE TABLE IF NOT EXISTS "workout_exercises" (
    "id" text PRIMARY KEY NOT NULL,
    "workout_id" text NOT NULL REFERENCES "public"."workouts"("id") ON DELETE cascade,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "name" text NOT NULL,
    "normalized_name" text NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "sets" jsonb NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "meals" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "date" text NOT NULL,
    "raw_input" text NOT NULL,
    "summary" text NOT NULL,
    "calories" integer NOT NULL,
    "protein" integer NOT NULL,
    "carbs" integer NOT NULL,
    "fat" integer NOT NULL,
    "source" text DEFAULT 'ai' NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "goal_definitions" (
    "id" text PRIMARY KEY NOT NULL,
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "label" text NOT NULL,
    "active" boolean DEFAULT true NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp DEFAULT now() NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS "daily_goal_logs" (
    "user_id" text NOT NULL REFERENCES "public"."user"("id") ON DELETE cascade,
    "date" text NOT NULL,
    "completed_goal_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
    "updated_at" timestamp DEFAULT now() NOT NULL,
    CONSTRAINT "daily_goal_logs_user_id_date_pk" PRIMARY KEY("user_id", "date")
  )`,
  `CREATE INDEX IF NOT EXISTS "account_user_id_idx" ON "account" USING btree ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "goal_definitions_user_sort_idx" ON "goal_definitions" USING btree ("user_id", "sort_order")`,
  `CREATE INDEX IF NOT EXISTS "meals_user_date_idx" ON "meals" USING btree ("user_id", "date")`,
  `CREATE INDEX IF NOT EXISTS "session_user_id_idx" ON "session" USING btree ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "templates_user_id_idx" ON "templates" USING btree ("user_id")`,
  `CREATE INDEX IF NOT EXISTS "verification_identifier_idx" ON "verification" USING btree ("identifier")`,
  `CREATE INDEX IF NOT EXISTS "workout_exercises_workout_sort_idx" ON "workout_exercises" USING btree ("workout_id", "sort_order")`,
  `CREATE INDEX IF NOT EXISTS "workout_exercises_user_norm_idx" ON "workout_exercises" USING btree ("user_id", "normalized_name")`,
  `CREATE INDEX IF NOT EXISTS "workouts_user_date_idx" ON "workouts" USING btree ("user_id", "date")`,
  `CREATE INDEX IF NOT EXISTS "workouts_user_completed_idx" ON "workouts" USING btree ("user_id", "completed_at")`,
];

export type SqlRunner = (statement: string) => Promise<Record<string, unknown>[]>;

export interface EnsureSchemaResult {
  ready: boolean;
  created: boolean;
}

let _ensurePromise: Promise<EnsureSchemaResult> | null = null;

function createNeonRunner(): SqlRunner {
  const url = process.env.DATABASE_URL;
  if (!url || url.trim().length === 0) {
    throw new Error("DATABASE_URL is not configured.");
  }
  const sql = neon(url);
  return async (statement: string) => {
    const rows = await sql.query(statement);
    return Array.isArray(rows) ? (rows as Record<string, unknown>[]) : [];
  };
}

async function runEnsureSchema(runner: SqlRunner): Promise<EnsureSchemaResult> {
  const existingRows = await runner(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
  );
  const existingTables = new Set(
    existingRows
      .map((row) => row.table_name)
      .filter((name): name is string => typeof name === "string"),
  );

  const missing = REQUIRED_TABLES.some((table) => !existingTables.has(table));
  if (!missing) {
    return { ready: true, created: false };
  }

  for (const ddl of SCHEMA_DDL_STATEMENTS) {
    await runner(ddl);
  }

  return { ready: true, created: true };
}

export async function ensureSchema(
  customRunner?: SqlRunner,
): Promise<EnsureSchemaResult> {
  if (!_ensurePromise) {
    const runner = customRunner ?? createNeonRunner();
    _ensurePromise = runEnsureSchema(runner).catch((err) => {
      _ensurePromise = null;
      throw err;
    });
  }
  return _ensurePromise;
}

export function _resetSchemaCacheForTests(): void {
  _ensurePromise = null;
}
