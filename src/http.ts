// CORS, small response helpers, and Range parsing.

// Same CORS surface remora exposes, so buffalo is a drop-in for players that use it.
export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Range, Content-Type",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Type, ETag, Last-Modified",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

export function withCors(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(CORS)) out.headers.set(k, v);
  return out;
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: { ...CORS, "Access-Control-Max-Age": "3600" } });
}

export const text = (body: string, status = 200, headers: Record<string, string> = {}) =>
  new Response(body, { status, headers: { "Content-Type": "text/plain;charset=UTF-8", ...headers } });

export const notFound = () => text("Not found", 404);

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json", ...headers } });

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Single-range Range header against a known length: [start, end] inclusive, null for none, "bad" if unsatisfiable. */
export function parseRange(header: string | null, length: number): [number, number] | null | "bad" {
  const m = header && /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  let start: number, end: number;
  if (m[1]) {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), length - 1) : length - 1;
  } else {
    start = Math.max(0, length - Number(m[2]));
    end = length - 1;
  }
  return start > end || start >= length ? "bad" : [start, end];
}

/** Serves an in-memory body, honouring Range and HEAD. */
export function bytesResponse(request: Request, body: Uint8Array, headers: Headers): Response {
  headers.set("Accept-Ranges", "bytes");
  const range = parseRange(request.headers.get("Range"), body.length);
  if (range === "bad") {
    headers.set("Content-Range", `bytes */${body.length}`);
    return new Response(null, { status: 416, headers });
  }
  let slice = body;
  if (range) {
    slice = body.subarray(range[0], range[1] + 1);
    headers.set("Content-Range", `bytes ${range[0]}-${range[1]}/${body.length}`);
  }
  headers.set("Content-Length", String(slice.length));
  return new Response(request.method === "HEAD" ? null : slice, { status: range ? 206 : 200, headers });
}
