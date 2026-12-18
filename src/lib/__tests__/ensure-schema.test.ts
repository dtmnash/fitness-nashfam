import { beforeEach, describe, expect, it } from "vitest";
import {
  REQUIRED_TABLES,
  SCHEMA_DDL_STATEMENTS,
  _resetSchemaCacheForTests,
  ensureSchema,
} from "@/db/ensure-schema";

describe("ensureSchema automatic bootstrap", () => {
  beforeEach(() => {
    _resetSchemaCacheForTests();
  });

  it("skips DDL statements when all required tables already exist", async () => {
    const calls: string[] = [];
    const runner = async (sql: string) => {
      calls.push(sql);
      return REQUIRED_TABLES.map((name) => ({ table_name: name }));
    };

    const first = await ensureSchema(runner);
    const second = await ensureSchema(runner);

    expect(first).toEqual({ ready: true, created: false });
    expect(second).toEqual({ ready: true, created: false });
    expect(calls).toHaveLength(1);
  });

  it("runs all CREATE TABLE and CREATE INDEX DDL statements when tables are missing", async () => {
    const calls: string[] = [];
    const runner = async (sql: string) => {
      calls.push(sql);
      if (sql.includes("information_schema.tables")) {
        return [{ table_name: "user" }];
      }
      return [];
    };

    const res = await ensureSchema(runner);

    expect(res).toEqual({ ready: true, created: true });
    expect(calls).toHaveLength(1 + SCHEMA_DDL_STATEMENTS.length);
  });

  it("resets cache on failure so the next call retries cleanly", async () => {
    let attempt = 0;
    const runner = async (sql: string) => {
      attempt += 1;
      if (attempt === 1) {
        throw new Error("Transient Neon cold-start failure");
      }
      if (sql.includes("information_schema.tables")) {
        return [];
      }
      return [];
    };

    await expect(ensureSchema(runner)).rejects.toThrow(
      "Transient Neon cold-start failure",
    );

    const retry = await ensureSchema(runner);
    expect(retry).toEqual({ ready: true, created: true });
  });
});
