// D1 catalog: which source files exist, and the state of each one's index.

import type { Env } from "./env.ts";
import type { IndexMeta } from "./vhls/indexer.ts";
import { dirOf, fileName } from "./paths.ts";

export type Status = "new" | "queued" | "indexing" | "ready" | "failed" | "unsupported" | "gone";

export interface FileRow {
  path: string;
  dir: string;
  name: string;
  listed_size: string | null;
  modified: string | null;
  first_seen: number;
  last_seen: number;
  status: Status;
  status_at: number;
  attempts: number;
  error: string | null;
  version: string | null;
  size: number | null;
  etag: string | null;
  duration: number | null;
  segments: number | null;
  index_bytes: number | null;
  codecs: string | null;
  resolution: string | null;
  warnings: string | null;
  indexed_at: number | null;
  index_ms: number | null;
  plays: number;
  last_play: number | null;
  segment_seconds: number | null;
}

export interface Listed {
  path: string;
  size: string | null;
  modified: string | null;
}

/** A lock older than this is considered abandoned (an index run is normally seconds). */
export const LOCK_STALE_MS = 15 * 60 * 1000;

export async function getFile(env: Env, path: string): Promise<FileRow | null> {
  return env.DB.prepare("SELECT * FROM files WHERE path = ?").bind(path).first<FileRow>();
}

export async function ensureFile(env: Env, path: string): Promise<void> {
  const now = Date.now();
  await env.DB.prepare("INSERT OR IGNORE INTO files (path, dir, name, first_seen, last_seen, status, status_at) VALUES (?, ?, ?, ?, ?, 'new', ?)")
    .bind(path, dirOf(path), fileName(path), now, now, now)
    .run();
}

/**
 * Records files seen in a listing. New files start as 'new'; a file whose listing date or size
 * changed after it was indexed goes back to 'new' so it gets re-indexed.
 */
export async function upsertListed(env: Env, files: Listed[]): Promise<number> {
  const now = Date.now();
  let added = 0;
  const stmt = env.DB.prepare(
    `INSERT INTO files (path, dir, name, listed_size, modified, first_seen, last_seen, status, status_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6, 'new', ?6)
     ON CONFLICT(path) DO UPDATE SET
       last_seen = ?6,
       status = CASE
         WHEN files.status = 'gone' THEN 'new'
         WHEN files.status IN ('ready','failed','unsupported') AND (files.modified IS NOT excluded.modified OR files.listed_size IS NOT excluded.listed_size)
              AND files.modified IS NOT NULL THEN 'new'
         ELSE files.status END,
       status_at = CASE WHEN files.status = 'gone' OR (files.status IN ('ready','failed','unsupported') AND files.modified IS NOT NULL
              AND (files.modified IS NOT excluded.modified OR files.listed_size IS NOT excluded.listed_size)) THEN ?6 ELSE files.status_at END,
       attempts = CASE WHEN files.modified IS NOT excluded.modified THEN 0 ELSE files.attempts END,
       listed_size = excluded.listed_size,
       modified = excluded.modified
     RETURNING (first_seen = ?6) AS inserted`,
  );
  for (let i = 0; i < files.length; i += 50) {
    const batch = files.slice(i, i + 50).map((f) => stmt.bind(f.path, dirOf(f.path), fileName(f.path), f.size, f.modified, now));
    const results = await env.DB.batch<{ inserted: number }>(batch);
    for (const r of results) if (r.results[0]?.inserted) added++;
  }
  return added;
}

/** Marks files in fully-crawled directories that were not seen in this crawl as gone. */
export async function markGone(env: Env, dirs: string[], crawlStart: number): Promise<number> {
  let n = 0;
  for (const dir of dirs) {
    const r = await env.DB.prepare("UPDATE files SET status = 'gone', status_at = ? WHERE dir = ? AND last_seen < ? AND status != 'gone'")
      .bind(Date.now(), dir, crawlStart)
      .run();
    n += r.meta.changes ?? 0;
  }
  return n;
}

/** Takes the index lock for a file. Returns false if another run holds a fresh lock. */
export async function tryLock(env: Env, path: string): Promise<boolean> {
  const now = Date.now();
  const r = await env.DB.prepare(
    "UPDATE files SET status = 'indexing', status_at = ?, attempts = attempts + 1 WHERE path = ? AND (status != 'indexing' OR status_at < ?)",
  )
    .bind(now, path, now - LOCK_STALE_MS)
    .run();
  return (r.meta.changes ?? 0) === 1;
}

export async function markReady(env: Env, path: string, meta: IndexMeta, ms: number): Promise<void> {
  await env.DB.prepare(
    `UPDATE files SET status = 'ready', status_at = ?1, error = NULL, attempts = 0, version = ?2, size = ?3, etag = ?4, duration = ?5,
       segments = ?6, index_bytes = ?7, codecs = ?8, resolution = ?9, warnings = ?10, indexed_at = ?1, index_ms = ?11, segment_seconds = ?13 WHERE path = ?12`,
  )
    .bind(Date.now(), meta.version, meta.size, meta.etag, meta.duration, meta.segments, meta.indexBytes, meta.codecs, meta.resolution,
      meta.warnings.length ? meta.warnings.join("; ") : null, ms, path, meta.segmentSeconds)
    .run();
}

export async function markFailed(env: Env, path: string, error: string, unsupported: boolean): Promise<void> {
  await env.DB.prepare("UPDATE files SET status = ?, status_at = ?, error = ? WHERE path = ?")
    .bind(unsupported ? "unsupported" : "failed", Date.now(), error.slice(0, 1000), path)
    .run();
}

export async function setStatus(env: Env, paths: string[], status: Status, extra = ""): Promise<void> {
  const now = Date.now();
  for (let i = 0; i < paths.length; i += 50) {
    await env.DB.batch(paths.slice(i, i + 50).map((p) => env.DB.prepare(`UPDATE files SET status = ?, status_at = ? ${extra} WHERE path = ?`).bind(status, now, p)));
  }
}

export async function clearIndex(env: Env, path: string): Promise<void> {
  await env.DB.prepare(
    "UPDATE files SET status = 'new', status_at = ?, attempts = 0, error = NULL, version = NULL, duration = NULL, segments = NULL, index_bytes = NULL, indexed_at = NULL, index_ms = NULL, warnings = NULL WHERE path = ?",
  )
    .bind(Date.now(), path)
    .run();
}

export async function countPlay(env: Env, path: string): Promise<void> {
  await env.DB.prepare("UPDATE files SET plays = plays + 1, last_play = ? WHERE path = ?").bind(Date.now(), path).run();
}

export async function event(env: Env, kind: string, path: string | null, detail: string | null = null): Promise<void> {
  await env.DB.prepare("INSERT INTO events (at, kind, path, detail) VALUES (?, ?, ?, ?)").bind(Date.now(), kind, path, detail?.slice(0, 2000) ?? null).run();
}

export async function getState<T>(env: Env, key: string): Promise<T | null> {
  const r = await env.DB.prepare("SELECT value FROM state WHERE key = ?").bind(key).first<{ value: string }>();
  return r ? (JSON.parse(r.value) as T) : null;
}

export async function setState(env: Env, key: string, value: unknown): Promise<void> {
  await env.DB.prepare("INSERT INTO state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, JSON.stringify(value)).run();
}
