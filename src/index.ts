// buffalo: virtual HLS for a progressive-MP4 archive.
//
//   fetch     public HLS routes (+ CORS), .mp4 -> .m3u8 redirects, hidden admin panel
//   scheduled every 5 min: crawl the newest folders and queue new VODs; daily: full crawl
//   queue     index one file per message

import type { Env, IndexJob } from "./env.ts";
import { HttpError, notFound, preflight, text, withCors } from "./http.ts";
import { route } from "./paths.ts";
import { handlePublic, robots } from "./public.ts";
import { handleAdmin } from "./admin/routes.ts";
import { crawl, schedule } from "./crawl.ts";
import { indexFile, pruneRetired } from "./indexing.ts";
import { icon } from "./favicon.ts";

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Admin first: it owns its own path and must not get the public CORS headers.
    const admin = await handleAdmin(request, env, ctx);
    if (admin) return admin;

    if (request.method === "OPTIONS") return preflight();
    if (url.pathname === "/robots.txt") return withCors(robots());
    const ic = icon(url.pathname);
    if (ic) return withCors(ic);
    if (request.method !== "GET" && request.method !== "HEAD") return withCors(text("Method not allowed", 405, { Allow: "GET, HEAD, OPTIONS" }));

    const r = route(env, url.pathname);
    if (!r) return withCors(notFound());
    try {
      return withCors(await handlePublic(request, env, ctx, r));
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      console.error(`${url.pathname}:`, e);
      return withCors(text(status === 404 ? "Not found" : "Upstream error", status, { "Cache-Control": "no-store" }));
    }
  },

  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const full = event.cron === "17 18 * * *";
    const res = await crawl(env, full ? "full" : "recent");
    const sched = await schedule(env);
    const pruned = await pruneRetired(env);
    if (full) await env.DB.prepare("DELETE FROM events WHERE at < ?").bind(Date.now() - 14 * 86400_000).run();
    console.log(JSON.stringify({ cron: event.cron, ...res, ...sched, pruned }));
  },

  async queue(batch: MessageBatch<IndexJob>, env: Env): Promise<void> {
    for (const msg of batch.messages) {
      const out = await indexFile(env, msg.body.path, msg.body.reason);
      // Failures are recorded in the catalog and retried by the cron with backoff,
      // so the message is always acknowledged.
      console.log(JSON.stringify(out.ok ? { path: msg.body.path, ok: true, ms: out.ms, segments: out.meta.segments } : { path: msg.body.path, ...out }));
      msg.ack();
    }
  },
} satisfies ExportedHandler<Env, IndexJob>;
