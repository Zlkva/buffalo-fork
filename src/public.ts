// Public routes: playlists, init/media segments, .mp4 redirects, robots.txt.

import type { Env } from "./env.ts";
import { origin } from "./env.ts";
import * as catalog from "./catalog.ts";
import { HttpError, bytesResponse, notFound, parseRange, text } from "./http.ts";
import { ensureIndexed, loadMeta } from "./indexing.ts";
import { keyPrefix, masterUrl, mediaRelative, originUrl, type Route } from "./paths.ts";
import { clipPlan, parseRecord, planSegment } from "./vhls/boxes.ts";
import { passthrough, streamPlan } from "./origin.ts";

const IMMUTABLE = "public, max-age=31536000, immutable";
const REVALIDATE = "public, max-age=0, must-revalidate";
const M3U8 = "application/vnd.apple.mpegurl";

const segtabCache = new Map<string, Promise<DataView>>();

function segtab(env: Env, path: string, ver: string): Promise<DataView> {
  const key = `${keyPrefix(path)}/${ver}/segtab.bin`;
  let p = segtabCache.get(key);
  if (!p) {
    p = (async () => {
      const obj = await env.INDEX.get(key);
      if (!obj) throw new HttpError(404, "no such index version");
      const b = new Uint8Array(await obj.arrayBuffer());
      return new DataView(b.buffer, b.byteOffset, b.byteLength);
    })();
    p.catch(() => segtabCache.delete(key));
    segtabCache.set(key, p);
    if (segtabCache.size > 100) segtabCache.delete(segtabCache.keys().next().value as string);
  }
  return p;
}

function pendingResponse() {
  return text("Index is being built, retry shortly", 503, { "Retry-After": "3", "Cache-Control": "no-store" });
}

export async function handlePublic(request: Request, env: Env, ctx: ExecutionContext, r: Route): Promise<Response> {
  switch (r.kind) {
    case "mp4": {
      // Files that can't be indexed (e.g. already fragmented) are passed through as-is.
      const row = await catalog.getFile(env, r.path);
      if (row?.status === "unsupported") return passthrough(request, originUrl(origin(env), r.path));
      const u = new URL(request.url);
      return new Response(null, { status: 302, headers: { Location: masterUrl(r.path) + u.search, "Cache-Control": "public, max-age=300" } });
    }

    case "master": {
      const meta = await ensureIndexed(env, ctx, r.path);
      if (meta === "pending") return pendingResponse();
      if (!meta) {
        const row = await catalog.getFile(env, r.path);
        return row?.status === "unsupported" ? new Response(null, { status: 302, headers: { Location: masterUrl(r.path).replace(/\.m3u8$/, ".mp4") + "?raw" } }) : notFound();
      }
      ctx.waitUntil(catalog.countPlay(env, r.path).catch(() => {}));
      const attrs = [`BANDWIDTH=${meta.bandwidth}`, `AVERAGE-BANDWIDTH=${meta.averageBandwidth}`];
      if (meta.resolution) attrs.push(`RESOLUTION=${meta.resolution}`);
      if (meta.codecs) attrs.push(`CODECS="${meta.codecs}"`);
      const body = ["#EXTM3U", "#EXT-X-VERSION:7", "#EXT-X-INDEPENDENT-SEGMENTS", `#EXT-X-STREAM-INF:${attrs.join(",")}`, mediaRelative(r.path), ""].join("\n");
      return bytesResponse(request, new TextEncoder().encode(body), new Headers({ "Content-Type": M3U8, "Cache-Control": REVALIDATE }));
    }

    case "media": {
      const meta = await ensureIndexed(env, ctx, r.path);
      if (meta === "pending") return pendingResponse();
      if (!meta) return notFound();
      const obj = await env.INDEX.get(`${keyPrefix(r.path)}/${meta.version}/index.m3u8`);
      if (!obj) return notFound();
      return bytesResponse(request, new Uint8Array(await obj.arrayBuffer()), new Headers({ "Content-Type": M3U8, "Cache-Control": REVALIDATE }));
    }

    case "init": {
      const obj = await env.INDEX.get(`${keyPrefix(r.path)}/${r.ver}/init.mp4`);
      if (!obj) return notFound();
      return bytesResponse(request, new Uint8Array(await obj.arrayBuffer()), new Headers({ "Content-Type": "video/mp4", "Cache-Control": IMMUTABLE }));
    }

    case "segment":
      return serveSegment(request, env, ctx, r.path, r.ver, r.n);
  }
}

async function serveSegment(request: Request, env: Env, ctx: ExecutionContext, path: string, ver: string, n: number): Promise<Response> {
  const cache = caches.default;
  const keyUrl = new URL(request.url);
  keyUrl.search = "";
  const cacheKey = new Request(keyUrl.toString(), { method: "GET" });
  const wantsRange = request.headers.has("Range");
  if (!wantsRange) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const meta = await loadMeta(env, path);
  // only the current version is served: an old version may describe different origin bytes
  if (!meta || meta.version !== ver) return notFound();
  const tab = await segtab(env, path, ver);
  if (n >= tab.getUint32(0)) return notFound();
  const recOffset = Number(tab.getBigUint64(4 + n * 12));
  const recLength = tab.getUint32(4 + n * 12 + 8);
  const recObj = await env.INDEX.get(`${keyPrefix(path)}/${ver}/segments.bin`, { range: { offset: recOffset, length: recLength } });
  if (!recObj) return notFound();
  const rec = parseRecord(new Uint8Array(await recObj.arrayBuffer()), meta.tracks.length);
  const plan = planSegment(n, meta.tracks.map((t) => t.id), rec);
  const length = plan.reduce((a, p) => a + ("bytes" in p ? p.bytes.length : p.src[1] - p.src[0]), 0);

  const headers = new Headers({ "Content-Type": "video/mp4", "Cache-Control": IMMUTABLE, "Accept-Ranges": "bytes" });
  const range = parseRange(request.headers.get("Range"), length);
  if (range === "bad") {
    headers.set("Content-Range", `bytes */${length}`);
    return new Response(null, { status: 416, headers });
  }
  if (range) headers.set("Content-Range", `bytes ${range[0]}-${range[1]}/${length}`);
  const status = range ? 206 : 200;
  if (request.method === "HEAD") {
    headers.set("Content-Length", String(range ? range[1] - range[0] + 1 : length));
    return new Response(null, { status, headers });
  }

  const { body, length: bodyLength } = await streamPlan(originUrl(origin(env), path), rec.srcStart, range ? clipPlan(plan, range[0], range[1]) : plan);
  headers.set("Content-Length", String(bodyLength));
  if (!range) {
    const [toClient, toCache] = body.tee();
    ctx.waitUntil(cache.put(cacheKey, new Response(toCache, { headers: new Headers(headers) })).catch(() => {}));
    return new Response(toClient, { status, headers });
  }
  return new Response(body, { status, headers });
}

export const robots = () => text("User-agent: *\nDisallow: /\n", 200, { "Cache-Control": "public, max-age=86400" });
