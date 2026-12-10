import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import type { AppEnv } from "../../src/lib/types";

type BindValue = string | number | null | Uint8Array;

class MockD1PreparedStatement {
  private params: BindValue[] = [];

  constructor(
    private readonly db: DatabaseSync,
    private readonly sql: string
  ) {}

  bind(...values: BindValue[]): MockD1PreparedStatement {
    const next = new MockD1PreparedStatement(this.db, this.sql);
    next.params = values.map((v) => (v === undefined ? null : v));
    return next;
  }

  async first<T = Record<string, unknown>>(colName?: string): Promise<T | null> {
    const stmt = this.db.prepare(this.sql);
    const row = stmt.get(...this.params) as Record<string, unknown> | undefined;
    if (!row) return null;
    if (colName) return (row[colName] as T) ?? null;
    return row as T;
  }

  async all<T = Record<string, unknown>>(): Promise<{
    results: T[];
    success: boolean;
    meta: Record<string, unknown>;
  }> {
    const stmt = this.db.prepare(this.sql);
    const rows = stmt.all(...this.params) as T[];
    return { results: rows, success: true, meta: { changes: 0 } };
  }

  async run(): Promise<{
    success: boolean;
    results: unknown[];
    meta: { changes: number; last_row_id: number };
  }> {
    const stmt = this.db.prepare(this.sql);
    const info = stmt.run(...this.params);
    return {
      success: true,
      results: [],
      meta: {
        changes: Number(info.changes ?? 0),
        last_row_id: Number(info.lastInsertRowid ?? 0),
      },
    };
  }
}

export class MockD1Database {
  public readonly sqlite: DatabaseSync;

  constructor() {
    this.sqlite = new DatabaseSync(":memory:");
    this.sqlite.exec("PRAGMA foreign_keys = ON;");
  }

  prepare(sql: string): MockD1PreparedStatement {
    return new MockD1PreparedStatement(this.sqlite, sql);
  }

  async batch<T = unknown>(
    statements: MockD1PreparedStatement[]
  ): Promise<Array<{ success: boolean; results: T[]; meta: Record<string, unknown> }>> {
    this.sqlite.exec("BEGIN");
    try {
      const results = [];
      for (const stmt of statements) {
        const res = await stmt.run();
        results.push({
          success: res.success,
          results: res.results as T[],
          meta: res.meta,
        });
      }
      this.sqlite.exec("COMMIT");
      return results;
    } catch (err) {
      this.sqlite.exec("ROLLBACK");
      throw err;
    }
  }

  async exec(sql: string): Promise<{ count: number; duration: number }> {
    this.sqlite.exec(sql);
    return { count: 1, duration: 0 };
  }
}

export function createTestEnv(options?: { seed?: boolean; catalog2024?: boolean }): {
  env: AppEnv;
  db: MockD1Database;
} {
  const db = new MockD1Database();
  const root = resolve(process.cwd());
  const migration1 = readFileSync(resolve(root, "migrations/0001_init.sql"), "utf8");
  db.sqlite.exec(migration1);

  if (options?.seed !== false) {
    const seedSql = readFileSync(resolve(root, "seeds/0001_htvtc_demo.sql"), "utf8");
    db.sqlite.exec(seedSql);
  }

  const migration2 = readFileSync(
    resolve(root, "migrations/0002_ctdt_2024_and_taxonomy.sql"),
    "utf8"
  );
  db.sqlite.exec(migration2);

  if (options?.catalog2024) {
    const catalogSql = readFileSync(
      resolve(root, "seeds/0002_ctdt_2024_catalog.sql"),
      "utf8"
    );
    db.sqlite.exec(catalogSql);
  }

  const mockAssets = {
    fetch: async () => new Response("Not Found", { status: 404 }),
  } as unknown as Fetcher;

  const env: AppEnv = {
    DB: db as unknown as D1Database,
    ASSETS: mockAssets,
    SESSION_SECRET: "test-session-secret-htvtc-elib-2026",
    ADMIN_API_TOKEN: "test-admin-token-htvtc-elib-2026",
  };

  return { env, db };
}

export function extractSessionCookie(res: Response): string {
  const setCookie = res.headers.get("set-cookie") ?? "";
  const pair = setCookie.split(";")[0] ?? "";
  return pair;
}
