import { DatabaseSync } from "node:sqlite";
import { dirname } from "node:path";
import { DB_PATH } from "../config.ts";
import { SCHEMA_SQL } from "./schema.ts";

let dbInstance: DatabaseSync | null = null;

export function getDb(customPath?: string): DatabaseSync {
  if (dbInstance && !customPath) return dbInstance;
  const target = customPath || DB_PATH;
  if (target !== ":memory:") {
    Deno.mkdirSync(dirname(target), { recursive: true });
  }
  const db = new DatabaseSync(target);
  db.exec("PRAGMA foreign_keys = ON;");
  if (target !== ":memory:") {
    db.exec("PRAGMA journal_mode = WAL;");
  }
  db.exec(SCHEMA_SQL);
  if (!customPath) dbInstance = db;
  return db;
}

export function setDbForTests(db: DatabaseSync): void {
  dbInstance = db;
}

export function withTransaction<T>(fn: (db: DatabaseSync) => T): T {
  const db = getDb();
  db.exec("BEGIN IMMEDIATE;");
  try {
    const result = fn(db);
    db.exec("COMMIT;");
    return result;
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}
