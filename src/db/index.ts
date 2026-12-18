import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url || url.trim().length === 0) {
    throw new Error("DATABASE_URL is not configured.");
  }
  const sql = neon(url);
  return drizzle(sql, { schema });
}

export type AppDb = ReturnType<typeof createDb>;

let _db: AppDb | null = null;

export function getDb(): AppDb {
  if (!_db) {
    _db = createDb();
  }
  return _db;
}
