/**
 * Type declarations for tests/apply-migrations.js (plain JS — strict TS tests
 * import it from the phase-3 harness).
 */
import type { IMemDb } from "pg-mem";

export const MIGRATIONS_DIR: string;

export function readMigration(name: string): string;

export function createMemDb(): IMemDb;

export function transformForPgMem(sql: string): string;

export function splitStatements(sql: string): string[];

export interface AppliedResult {
  applied: string[];
  skipped: { statement: string; error: string }[];
}

export function applyStatements(
  db: IMemDb,
  sql: string,
  opts?: { failFast?: boolean },
): AppliedResult;

export function setUpFromMigrations(db: IMemDb, notes: string[]): IMemDb;
