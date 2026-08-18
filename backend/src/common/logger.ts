/**
 * common/logger.ts — minimal structured logger.
 *
 * Deliberately tiny: Fastify ships its own logger for HTTP access logs; this
 * one covers service-layer events. In production it prints single-line JSON
 * (easy to ship to any log aggregator); in development it prints readable
 * text.
 */

type Level = "debug" | "info" | "warn" | "error";

const LEVEL_RANK: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface Logger {
  debug(msg: string, fields?: Record<string, unknown>): void;
  info(msg: string, fields?: Record<string, unknown>): void;
  warn(msg: string, fields?: Record<string, unknown>): void;
  error(msg: string, fields?: Record<string, unknown>): void;
  child(fields: Record<string, unknown>): Logger;
}

export function createLogger(opts: { level?: Level; json?: boolean; base?: Record<string, unknown> } = {}): Logger {
  const base = opts.base ?? {};
  const json = opts.json ?? process.env.NODE_ENV === "production";
  const minLevel = LEVEL_RANK[opts.level ?? (process.env.NODE_ENV === "production" ? "info" : "debug")];

  const write = (level: Level, msg: string, fields?: Record<string, unknown>) => {
    if (LEVEL_RANK[level] < minLevel) return;
    const record = { ts: new Date().toISOString(), level, msg, ...base, ...fields };
    const line = JSON.stringify(record);
    const target = level === "error" ? process.stderr : process.stdout;
    target.write(json ? line + "\n" : `${record.ts} ${level.toUpperCase().padEnd(5)} ${msg}${fields && Object.keys(fields).length ? " " + JSON.stringify(fields) : ""}\n`);
  };

  return {
    debug: (m, f) => write("debug", m, f),
    info: (m, f) => write("info", m, f),
    warn: (m, f) => write("warn", m, f),
    error: (m, f) => write("error", m, f),
    child: (fields) => createLogger({ ...opts, base: { ...base, ...fields } }),
  };
}
