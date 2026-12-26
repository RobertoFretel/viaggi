import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { drizzle } from "drizzle-orm/bun-sqlite";

import * as schema from "./schema";
import { createTablesSql } from "./schema";

const dbPath = resolve(process.env.DB_PATH ?? "data/app.sqlite");
mkdirSync(dirname(dbPath), { recursive: true });

const sqlite = new Database(dbPath);
sqlite.exec("PRAGMA journal_mode = WAL;");
sqlite.exec("PRAGMA foreign_keys = ON;");

export const db = drizzle(sqlite, { schema });
export { schema };

export function createTables(): void {
  for (const sql of createTablesSql) {
    sqlite.exec(sql);
  }
}

createTables();