// Admin authentication: a secret path plus a password, with a signed session cookie.
// The panel is invisible without ADMIN_PATH: every other path under it returns the same 404
// as any unknown URL.

import type { Env } from "../env.ts";

const COOKIE = "buffalo_admin";
const SESSION_SECONDS = 7 * 86400;
const enc = new TextEncoder();

async function hmac(env: Env, msg: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(`buffalo-session|${env.ADMIN_PASSWORD}`), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(msg)));
  return btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Constant-time comparison of two strings (via HMAC so lengths don't leak either). */
async function safeEqual(env: Env, a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([hmac(env, `cmp|${a}`), hmac(env, `cmp|${b}`)]);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export function adminBase(env: Env): string | null {
  const p = env.ADMIN_PATH?.trim();
  if (!p || !env.ADMIN_PASSWORD || p.length < 8 || !p.startsWith("/")) return null;
  return p.replace(/\/+$/, "");
}

export async function isAuthed(env: Env, request: Request): Promise<boolean> {
  const cookie = request.headers.get("Cookie") ?? "";
  const m = new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`).exec(cookie);
  if (!m) return false;
  const [exp, sig] = decodeURIComponent(m[1]).split(".");
  if (!exp || !sig || Number(exp) < Date.now() / 1000) return false;
  return safeEqual(env, sig, await hmac(env, `session|${exp}`));
}

export async function checkPassword(env: Env, password: string): Promise<boolean> {
  const ok = await safeEqual(env, password, env.ADMIN_PASSWORD ?? "");
  if (!ok) await new Promise((r) => setTimeout(r, 750)); // slow down guessing
  return ok;
}

export async function sessionCookie(env: Env, base: string): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const value = `${exp}.${await hmac(env, `session|${exp}`)}`;
  return `${COOKIE}=${encodeURIComponent(value)}; Path=${base}; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export const clearCookie = (base: string) => `${COOKIE}=; Path=${base}; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
