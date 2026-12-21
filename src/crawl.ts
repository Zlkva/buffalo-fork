// Crawling the origin's directory listings, and the cron/queue plumbing around indexing.

import type { Env, IndexJob } from "./env.ts";
import { origin } from "./env.ts";
import * as catalog from "./catalog.ts";
import type { Listed } from "./catalog.ts";

// Listing rows look like: <tr><td><a href="name">name</a></td><td>2026-12-14 22:40Z</td><td>39 GB</td></tr>
const ROW = /<tr><td><a href="([^"]+)">[^<]*<\/a><\/td><td>([^<]*)<\/td><td>([^<]*)<\/td>/g;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

interface Listing {
  dirs: string[]; // absolute decoded paths ending in /
  files: Listed[];
}

async function list(env: Env, dirPath: string): Promise<Listing> {
  const url = origin(env) + dirPath.split("/").map(encodeURIComponent).join("/");
  const res = await fetch(url);
  if (!res.ok) throw new Error(`listing ${dirPath}: HTTP ${res.status}`);
  const html = await res.text();
  const out: Listing = { dirs: [], files: [] };
  for (const m of html.matchAll(ROW)) {
    const href = m[1];
    if (href === "../" || href.startsWith("/") || href.includes("://")) continue;
    const name = decodeURIComponent(href);
    if (name.endsWith("/")) out.dirs.push(dirPath + name);
    else if (/\.mp4$/i.test(name)) out.files.push({ path: dirPath + name, modified: m[2].trim() || null, size: m[3].trim() || null });
  }
  return out;
}

/** Sort key for folders named like "dec_2026"; unknown names sort first (oldest). */
function monthKey(dir: string): number {
  const m = /([a-z]{3})_(\d{4})\/$/i.exec(dir);
  if (!m) return 0;
  const mi = MONTHS.indexOf(m[1].toLowerCase());
  return mi < 0 ? 0 : Number(m[2]) * 12 + mi;
}

export interface CrawlResult {
  mode: "recent" | "full";
  dirs: number;
  files: number;
  added: number;
  gone: number;
  ms: number;
  error?: string;
}

/**
 * "recent": the root listing plus the two newest month folders and any folder not seen before.
 * "full": every folder; files missing from a successfully listed folder are marked gone.
 */
export async function crawl(env: Env, mode: "recent" | "full"): Promise<CrawlResult> {
  const t0 = Date.now();
  const root = env.CRAWL_ROOT;
  const result: CrawlResult = { mode, dirs: 0, files: 0, added: 0, gone: 0, ms: 0 };
  try {
    const top = await list(env, root);
    const known = new Set((await catalog.getState<string[]>(env, "known_dirs")) ?? []);
    const sorted = [...top.dirs].sort((a, b) => monthKey(b) - monthKey(a));
    const targets = mode === "full" ? sorted : sorted.filter((d, i) => i < 2 || !known.has(d));
    const files: Listed[] = [...top.files];
    const listedDirs: string[] = [root];
    for (let i = 0; i < targets.length; i += 6) {
      const batch = await Promise.allSettled(targets.slice(i, i + 6).map((d) => list(env, d)));
      batch.forEach((b, k) => {
        if (b.status === "fulfilled") {
          files.push(...b.value.files);
          listedDirs.push(targets[i + k]);
        }
      });
    }
    result.dirs = listedDirs.length;
    result.files = files.length;
    result.added = await catalog.upsertListed(env, files);
    if (mode === "full") result.gone = await catalog.markGone(env, listedDirs, t0);
    await catalog.setState(env, "known_dirs", [...new Set([...known, ...top.dirs])]);
  } catch (e) {
    result.error = (e as Error).message;
  }
  result.ms = Date.now() - t0;
  await catalog.setState(env, `crawl_${mode}`, { ...result, at: Date.now() });
  if (result.error || result.added || result.gone) {
    await catalog.event(env, "crawl", null, `${mode}: ${result.added} new, ${result.gone} gone, ${result.files} files in ${result.dirs} folders${result.error ? `; error: ${result.error}` : ""}`);
  }
  return result;
}

/** Sends paths to the index queue and marks them queued. */
export async function enqueue(env: Env, paths: string[], reason: string): Promise<number> {
  for (let i = 0; i < paths.length; i += 100) {
    const batch = paths.slice(i, i + 100);
    await env.INDEX_QUEUE.sendBatch(batch.map((path) => ({ body: { path, reason } satisfies IndexJob })));
    await catalog.setStatus(env, batch, "queued");
  }
  return paths.length;
}

/** Picks up work for the queue: recent new files, failed retries, and abandoned runs. */
/** Ready files indexed with older segmenting are rebuilt this many per cron run. */
const RESEGMENT_PER_RUN = 30;

export async function schedule(env: Env): Promise<{ auto: number; retried: number; stale: number; resegment: number }> {
  const now = Date.now();
  const days = Number(env.AUTO_INDEX_DAYS) || 0;
  const rows = async (sql: string, ...args: unknown[]) => (await env.DB.prepare(sql).bind(...args).all<{ path: string; modified: string | null }>()).results;

  let auto: string[] = [];
  if (days > 0) {
    const since = now - days * 86400_000;
    auto = (await rows("SELECT path, modified FROM files WHERE status = 'new' LIMIT 500"))
      .filter((r) => r.modified && Date.parse(r.modified.replace(" ", "T")) >= since)
      .map((r) => r.path);
  }
  const retried = (await rows("SELECT path FROM files WHERE status = 'failed' AND attempts < 3 AND status_at < ? LIMIT 50", now - 3600_000)).map((r) => r.path);
  const stale = (
    await rows(
      "SELECT path FROM files WHERE (status = 'indexing' AND status_at < ?) OR (status = 'queued' AND status_at < ?) LIMIT 50",
      now - catalog.LOCK_STALE_MS,
      now - 6 * 3600_000,
    )
  ).map((r) => r.path);

  const seg = Number(env.SEGMENT_SECONDS) || 6;
  const resegment = (
    await rows("SELECT path FROM files WHERE status = 'ready' AND (segment_seconds IS NULL OR segment_seconds != ?) ORDER BY last_play DESC LIMIT ?", seg, RESEGMENT_PER_RUN)
  ).map((r) => r.path);

  if (auto.length) await enqueue(env, auto, "auto");
  if (resegment.length) await enqueue(env, resegment, "resegment");
  if (retried.length) await enqueue(env, retried, "retry");
  if (stale.length) await enqueue(env, stale, "stale");
  return { auto: auto.length, retried: retried.length, stale: stale.length, resegment: resegment.length };
}
