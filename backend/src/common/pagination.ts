/**
 * common/pagination.ts — safe pagination parsing. Hard caps prevent
 * unbounded scans; every endpoint using pagination returns `{ rows, total }`
 * so the UI can render a pager without extra calls.
 */

export interface Pagination {
  offset: number;
  limit: number;
}

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 500;

export function parsePagination(raw: { offset?: unknown; limit?: unknown }): Pagination {
  const limit = clampInt(raw.limit, DEFAULT_LIMIT, 1, MAX_LIMIT);
  const offset = clampInt(raw.offset, 0, 0, 1_000_000);
  return { offset, limit };
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const n = Number(value);
    if (Number.isInteger(n)) return Math.min(Math.max(n, min), max);
  }
  return fallback;
}
