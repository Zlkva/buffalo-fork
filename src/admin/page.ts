// Admin panel HTML: plain HTML + CSS + vanilla JS, no build step.
// CSS and JS are String.raw so their backslashes survive; the client JS avoids backticks.

import { ICON_LINKS } from "../favicon.ts";

const CSS = String.raw`
:root {
  color-scheme: light dark;
  --bg: #0d0f13; --panel: #15181e; --panel-2: #1b1f27; --line: #252a34; --line-2: #313744;
  --text: #e7e9ee; --dim: #8b93a5; --faint: #5d6577;
  --accent: #6d8dff; --accent-2: #8ea6ff; --ok: #3fb950; --warn: #e3a52f; --bad: #f2554b; --mid: #b07cf7; --new: #4a5263; --track: #0d0f13;
  --radius: 12px; --shadow: 0 10px 30px rgba(0,0,0,.35);
  --ease: cubic-bezier(.2,.8,.2,1);
}
@media (prefers-color-scheme: light) {
  :root { --new:#c3c9d4; --track:#eef0f4; --bg:#f5f6f8; --panel:#fff; --panel-2:#f8f9fb; --line:#e4e7ec; --line-2:#d5dae2; --text:#171a21; --dim:#5f6779; --faint:#98a0b0; --accent:#3f63e8; --accent-2:#2f52d6; --shadow:0 10px 30px rgba(20,30,50,.12); }
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin:0; background:var(--bg); color:var(--text); font:14px/1.45 -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif; }
a { color:var(--accent); text-decoration:none; } a:hover { text-decoration:underline; }
:focus-visible { outline:2px solid var(--accent); outline-offset:2px; border-radius:6px; }
.num, td.num { text-align:right; font-variant-numeric: tabular-nums; white-space:nowrap; }
.dim { color:var(--dim); } .faint { color:var(--faint); } .small { font-size:12px; }

/* buttons & inputs */
.btn { appearance:none; display:inline-flex; align-items:center; gap:7px; height:34px; padding:0 13px; border-radius:9px; border:1px solid var(--line-2);
  background:var(--panel); color:var(--text); font:inherit; font-weight:550; cursor:pointer; white-space:nowrap; position:relative;
  transition: background .15s var(--ease), border-color .15s var(--ease), transform .1s var(--ease), opacity .15s, box-shadow .15s; }
.btn:hover { border-color:var(--accent); background:var(--panel-2); }
.btn:active { transform: scale(.97); }
.btn.primary { background:var(--accent); border-color:var(--accent); color:#fff; } .btn.primary:hover { background:var(--accent-2); }
.btn.danger:hover { border-color:var(--bad); color:var(--bad); }
.btn.danger.solid { background:var(--bad); border-color:var(--bad); color:#fff; }
.btn.ghost { background:transparent; border-color:transparent; } .btn.ghost:hover { background:var(--panel-2); border-color:var(--line); }
.btn.sm { height:28px; padding:0 10px; font-size:12.5px; border-radius:8px; }
.btn.icon { width:34px; padding:0; justify-content:center; } .btn.sm.icon { width:28px; }
.btn[disabled] { opacity:.55; cursor:default; transform:none; }
.btn[data-busy] { color:transparent !important; pointer-events:none; }
.btn[data-busy]::after { content:""; position:absolute; inset:0; margin:auto; width:15px; height:15px; border-radius:50%;
  border:2px solid var(--dim); border-top-color:transparent; animation: spin .7s linear infinite; }
.btn.primary[data-busy]::after { border-color:#fff; border-top-color:transparent; }
svg.i { width:16px; height:16px; flex:none; stroke:currentColor; fill:none; stroke-width:2; stroke-linecap:round; stroke-linejoin:round; }
.field { height:34px; border-radius:9px; border:1px solid var(--line-2); background:var(--panel); color:var(--text); font:inherit; padding:0 11px; transition:border-color .15s, box-shadow .15s; }
.field:focus { outline:none; border-color:var(--accent); box-shadow:0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent); }
.search { position:relative; flex:1 1 220px; min-width:160px; } .search svg { position:absolute; left:10px; top:9px; color:var(--faint); }
.search .field { width:100%; padding-left:32px; }
input[type=checkbox] { width:16px; height:16px; accent-color:var(--accent); cursor:pointer; margin:0; vertical-align:middle; }

/* top bar */
.top { position:sticky; top:0; z-index:20; display:flex; align-items:center; gap:14px; padding:12px 22px;
  background:color-mix(in srgb, var(--bg) 82%, transparent); backdrop-filter:saturate(1.4) blur(12px); -webkit-backdrop-filter:saturate(1.4) blur(12px); border-bottom:1px solid var(--line); }
.brand { display:flex; align-items:center; gap:9px; font-size:17px; font-weight:700; letter-spacing:-.01em; } .brand .e { font-size:22px; }
.top .sp { flex:1; }
.pill { display:inline-flex; align-items:center; gap:7px; height:28px; padding:0 11px; border-radius:20px; background:var(--panel); border:1px solid var(--line); color:var(--dim); font-size:12.5px; white-space:nowrap; }
.menu { position:relative; }
.menu-pop { position:absolute; right:0; top:calc(100% + 6px); min-width:240px; background:var(--panel); border:1px solid var(--line-2); border-radius:12px; padding:6px; box-shadow:var(--shadow);
  opacity:0; transform: translateY(-6px) scale(.98); transform-origin: top right; pointer-events:none; transition: opacity .16s var(--ease), transform .16s var(--ease); z-index:30; }
.menu.open .menu-pop { opacity:1; transform:none; pointer-events:auto; }
.menu-pop button { display:flex; flex-direction:column; align-items:flex-start; gap:1px; width:100%; text-align:left; background:none; border:0; color:var(--text); font:inherit; padding:9px 10px; border-radius:8px; cursor:pointer; }
.menu-pop button:hover { background:var(--panel-2); } .menu-pop button small { display:block; color:var(--dim); font-size:12px; font-weight:400; }
.menu-pop button { font-weight:550; }
.menu-pop hr { border:0; border-top:1px solid var(--line); margin:5px 2px; }

main { max-width:1480px; margin:0 auto; padding:20px 22px 120px; }

/* overview */
.overview { background:var(--panel); border:1px solid var(--line); border-radius:var(--radius); padding:16px 18px; margin-bottom:18px; }
.ov-head { display:flex; align-items:baseline; gap:10px; margin-bottom:10px; } .ov-head .big { font-size:26px; font-weight:700; letter-spacing:-.02em; }
.bar { display:flex; gap:2px; height:10px; border-radius:6px; overflow:hidden; background:var(--track); }
.bar span { height:100%; min-width:3px; transition: width .6s var(--ease); }
.legend { display:flex; flex-wrap:wrap; gap:6px 6px; margin-top:12px; }
.chip { display:inline-flex; align-items:center; gap:7px; height:28px; padding:0 10px; border-radius:20px; border:1px solid var(--line); background:transparent; color:var(--text); font:inherit; font-size:12.5px; cursor:pointer; transition: background .15s, border-color .15s; }
.chip:hover { background:var(--panel-2); } .chip.on { border-color:var(--accent); background:color-mix(in srgb, var(--accent) 12%, transparent); }
.chip b { font-weight:650; font-variant-numeric:tabular-nums; }
.stats { display:grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap:10px; margin-top:16px; }
.stat { background:var(--panel-2); border:1px solid var(--line); border-radius:10px; padding:10px 12px; }
.stat .v { font-size:20px; font-weight:680; letter-spacing:-.01em; font-variant-numeric:tabular-nums; } .stat .k { color:var(--dim); font-size:12px; }
.stat.attn { border-color: color-mix(in srgb, var(--warn) 55%, var(--line)); }

/* layout */
.grid { display:grid; grid-template-columns:minmax(0,1fr) 340px; gap:18px; align-items:start; }
@media (max-width: 1150px) { .grid { grid-template-columns:1fr; } }
.panel { background:var(--panel); border:1px solid var(--line); border-radius:var(--radius); }
.toolbar { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:12px; border-bottom:1px solid var(--line); }
.toolbar .count { margin-left:auto; color:var(--dim); font-size:12.5px; white-space:nowrap; }

/* table */
.tablewrap { max-height: calc(100vh - 230px); min-height: 280px; overflow:auto; overscroll-behavior:contain; }
table { width:100%; border-collapse:separate; border-spacing:0; }
thead th { position:sticky; top:0; z-index:2; background:var(--panel); text-align:left; font-size:11.5px; font-weight:600; letter-spacing:.03em; text-transform:uppercase;
  color:var(--dim); padding:9px 12px; border-bottom:1px solid var(--line); white-space:nowrap; }
thead th.num { text-align:right; }
tbody td { padding:10px 12px; border-bottom:1px solid var(--line); vertical-align:middle; transition: background .2s; }
tbody tr { transition: background .2s; } tbody tr:hover td { background: color-mix(in srgb, var(--accent) 5%, transparent); }
tbody tr.sel td { background: color-mix(in srgb, var(--accent) 10%, transparent); }
tbody tr.flash td { animation: flash 1.4s var(--ease); }
td.chk, th.chk { width:38px; padding-right:0; }
td.name { min-width:240px; } td.name a { color:var(--text); font-weight:550; word-break:break-all; } td.name a:hover { color:var(--accent); text-decoration:none; }
td.name .meta { color:var(--faint); font-size:12px; margin-top:2px; } td.name .err { color:var(--bad); font-size:12px; margin-top:3px; }
td.acts { width:1%; white-space:nowrap; text-align:right; }
.empty { padding:50px 20px; text-align:center; color:var(--dim); }
.skel { height:12px; border-radius:6px; background:linear-gradient(90deg, var(--panel-2) 0%, var(--line) 50%, var(--panel-2) 100%); background-size:200% 100%; animation: shimmer 1.2s linear infinite; }
.pager { display:flex; align-items:center; justify-content:space-between; gap:10px; padding:10px 12px; border-top:1px solid var(--line); color:var(--dim); font-size:12.5px; }

/* status badges */
.badge { display:inline-flex; align-items:center; gap:6px; height:22px; padding:0 9px; border-radius:20px; font-size:12px; font-weight:600; white-space:nowrap;
  background: color-mix(in srgb, currentColor 12%, transparent); }
.badge::before { content:""; width:6px; height:6px; border-radius:50%; background:currentColor; }
.s-ready{color:var(--ok)} .s-failed{color:var(--bad)} .s-indexing,.s-queued{color:var(--warn)} .s-new{color:var(--new)} .s-unsupported{color:var(--mid)} .s-gone{color:var(--faint)}
.s-indexing::before, .s-queued::before { animation: pulse 1.2s ease-in-out infinite; }
.dot { width:8px; height:8px; border-radius:50%; display:inline-block; }

/* activity */
.feed-panel { position:sticky; top:76px; }
.feed-head { display:flex; align-items:center; justify-content:space-between; padding:12px 14px; border-bottom:1px solid var(--line); font-weight:650; }
.feed { max-height: calc(100vh - 160px); overflow:auto; padding:4px 0; }
.ev { display:grid; grid-template-columns: 10px 1fr; gap:10px; padding:9px 14px; animation: rise .35s var(--ease) both; }
.ev + .ev { border-top:1px solid var(--line); }
.ev .dot { margin-top:6px; } .ev .t { font-size:12.5px; word-break:break-word; } .ev .t b { font-weight:600; } .ev .d { color:var(--dim); font-size:12px; margin-top:2px; word-break:break-word; }

/* selection bar */
.selbar { position:fixed; left:50%; bottom:22px; z-index:25; display:flex; align-items:center; gap:8px; padding:8px 8px 8px 16px; border-radius:14px;
  background:var(--panel); border:1px solid var(--line-2); box-shadow:var(--shadow); transform: translate(-50%, 140%); opacity:0; transition: transform .28s var(--ease), opacity .2s; }
.selbar.show { transform: translate(-50%, 0); opacity:1; }
.selbar .n { font-weight:650; margin-right:6px; white-space:nowrap; }

/* dialogs */
dialog { border:1px solid var(--line-2); border-radius:16px; background:var(--panel); color:var(--text); padding:0; box-shadow:var(--shadow);
  opacity:0; transform: translateY(10px) scale(.98); transition: opacity .2s var(--ease), transform .2s var(--ease); }
dialog.show { opacity:1; transform:none; }
dialog::backdrop { background: rgba(5,8,14,.55); backdrop-filter: blur(3px); opacity:0; transition: opacity .2s var(--ease); }
dialog.show::backdrop { opacity:1; }
#dlg { width:min(940px, 96vw); }
.dhd { display:flex; align-items:flex-start; justify-content:space-between; gap:12px; padding:16px 18px; border-bottom:1px solid var(--line); }
.dhd h2 { margin:0; font-size:15.5px; word-break:break-all; } .dhd .sub { color:var(--dim); font-size:12.5px; margin-top:3px; }
.dbd { padding:16px 18px; max-height:74vh; overflow:auto; }
.kv { display:grid; grid-template-columns: 140px 1fr; gap:7px 14px; margin:0; } .kv dt { color:var(--dim); } .kv dd { margin:0; word-break:break-all; }
.dacts { display:flex; flex-wrap:wrap; gap:8px; margin:16px 0 4px; }
.hist { margin-top:14px; } .hist h4 { margin:0 0 6px; font-size:12px; text-transform:uppercase; letter-spacing:.04em; color:var(--dim); }
.player { margin-bottom:16px; border-radius:10px; overflow:hidden; background:#000; }
media-controller, .player video { width:100%; aspect-ratio:16/9; display:block; }
#confirm { width:min(420px, 92vw); } #confirm .dbd p { margin:0 0 4px; } #confirm .row { display:flex; justify-content:flex-end; gap:8px; padding:0 18px 16px; }

/* toasts */
#toasts { position:fixed; right:18px; bottom:18px; z-index:40; display:flex; flex-direction:column; gap:8px; align-items:flex-end; pointer-events:none; }
.toast { display:flex; align-items:center; gap:10px; max-width:420px; padding:11px 14px; border-radius:11px; background:var(--panel); border:1px solid var(--line-2); box-shadow:var(--shadow);
  font-size:13px; pointer-events:auto; animation: toast-in .3s var(--ease) both; }
.toast.out { animation: toast-out .25s var(--ease) both; }
.toast .dot { flex:none; } .toast.ok .dot { background:var(--ok) } .toast.err .dot { background:var(--bad) } .toast.info .dot { background:var(--accent) }

/* refresh indicator */
.sync { display:inline-flex; align-items:center; gap:6px; color:var(--faint); font-size:12px; }
.sync svg { width:13px; height:13px; } .sync.on svg { animation: spin .9s linear infinite; color:var(--accent); }

@keyframes spin { to { transform: rotate(360deg); } }
@keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:.35; transform:scale(.75); } }
@keyframes shimmer { to { background-position: -200% 0; } }
@keyframes rise { from { opacity:0; transform: translateY(6px); } }
@keyframes flash { 0% { background: color-mix(in srgb, var(--accent) 24%, transparent); } 100% { background: transparent; } }
@keyframes toast-in { from { opacity:0; transform: translateY(12px) scale(.97); } }
@keyframes toast-out { to { opacity:0; transform: translateX(24px); } }
@keyframes shake { 20%,60% { transform: translateX(-6px); } 40%,80% { transform: translateX(6px); } }

/* phones: rows become cards */
@media (max-width: 760px) {
  .top { padding:10px 14px; gap:8px; } .top .pill, #synctext { display:none; } .brand { font-size:16px; }
  main { padding:14px 12px 120px; }
  .overview { padding:14px; } .stats { grid-template-columns: repeat(2, 1fr); }
  .tablewrap { max-height:none; overflow:visible; }
  thead { display:none; }
  table, tbody, tr, td { display:block; width:100%; }
  tbody tr { display:grid; grid-template-columns: 28px 1fr auto; gap:4px 8px; padding:12px; border-bottom:1px solid var(--line); }
  tbody td { padding:0; border:0; background:none !important; }
  td.chk { grid-row: 1 / span 2; padding-top:2px; } td.name { grid-column: 2 / 4; min-width:0; }
  td.st { grid-column: 2; } td.acts { grid-column: 3; grid-row: 3; text-align:right; }
  td.num { grid-column: 2; text-align:left; display:inline; font-size:12px; color:var(--dim); }
  td.num[data-k]:not(:empty)::before { content: attr(data-k) " "; color:var(--faint); }
  td.num:empty { display:none; }
  tbody tr.sel { background: color-mix(in srgb, var(--accent) 10%, transparent); }
  .feed-panel { position:static; } .feed { max-height:none; }
  .selbar { left:12px; right:12px; transform: translateY(140%); bottom:12px; flex-wrap:wrap; } .selbar.show { transform:none; }
  #toasts { left:12px; right:12px; align-items:stretch; } .toast { max-width:none; }
  .kv { grid-template-columns: 1fr; gap:2px; } .kv dd { margin-bottom:8px; }
}

@media (prefers-reduced-motion: reduce) { *, *::before, *::after, *::backdrop { animation-duration:.01ms !important; animation-iteration-count:1 !important; transition-duration:.01ms !important; } }
`;

const ICONS = String.raw`
<svg style="display:none" xmlns="http://www.w3.org/2000/svg">
 <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
 <symbol id="i-play" viewBox="0 0 24 24"><path d="M7 5v14l11-7z" fill="currentColor" stroke="none"/></symbol>
 <symbol id="i-bolt" viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></symbol>
 <symbol id="i-refresh" viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></symbol>
 <symbol id="i-trash" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></symbol>
 <symbol id="i-queue" viewBox="0 0 24 24"><path d="M4 6h16M4 12h10M4 18h7M17 15l3 3-3 3"/></symbol>
 <symbol id="i-dots" viewBox="0 0 24 24"><circle cx="5" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="19" cy="12" r="1.3" fill="currentColor"/></symbol>
 <symbol id="i-x" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
 <symbol id="i-chev" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
 <symbol id="i-out" viewBox="0 0 24 24"><path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/></symbol>
 <symbol id="i-link" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></symbol>
</svg>`;

export function loginPage(base: string, error = ""): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>buffalo</title>${ICON_LINKS}<style>${CSS}
.login { min-height:100vh; display:grid; place-items:center; padding:20px; }
.box { width:min(360px, 100%); background:var(--panel); border:1px solid var(--line); border-radius:16px; padding:26px; box-shadow:var(--shadow); animation: rise .4s var(--ease) both; }
.box .brand { justify-content:center; font-size:20px; margin-bottom:18px; } .box .brand .e { font-size:30px; }
.box .field { width:100%; height:40px; margin-bottom:12px; } .box .btn { width:100%; justify-content:center; height:40px; }
.box .msg { color:var(--bad); font-size:13px; margin:-4px 0 12px; text-align:center; }
.box.err { animation: shake .4s var(--ease); }
</style></head><body><div class="login">
<form class="box${error ? " err" : ""}" method="post" action="${base}/login" onsubmit="this.querySelector('.btn').setAttribute('data-busy','')">
<div class="brand"><span class="e">🦬</span>buffalo</div>
${error ? `<div class="msg">${error}</div>` : ""}
<input class="field" type="password" name="password" placeholder="Password" autofocus autocomplete="current-password" required>
<button class="btn primary">Sign in</button></form></div></body></html>`;
}

const SCRIPT = String.raw`
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const bytes = (b) => b == null ? "" : b >= 1e9 ? (b/1e9).toFixed(2)+" GB" : b >= 1e6 ? (b/1e6).toFixed(1)+" MB" : Math.round(b/1e3)+" KB";
const hrs = (s) => s == null ? "" : s >= 3600 ? (s/3600).toFixed(1)+" h" : Math.max(1, Math.round(s/60))+" min";
const ago = (t) => { if (!t) return ""; const s = (Date.now()-t)/1000; return s < 45 ? "just now" : s < 3600 ? Math.round(s/60)+"m ago" : s < 86400 ? Math.round(s/3600)+"h ago" : Math.round(s/86400)+"d ago"; };
const icon = (n, cls) => '<svg class="i' + (cls ? " " + cls : "") + '"><use href="#i-' + n + '"/></svg>';
const STATUS = ["ready","queued","indexing","new","failed","unsupported","gone"];
const COLORS = { ready:"var(--ok)", queued:"var(--warn)", indexing:"var(--warn)", new:"var(--new)", failed:"var(--bad)", unsupported:"var(--mid)", gone:"var(--faint)" };
const LABEL = { ready:"Ready", queued:"Queued", indexing:"Indexing", new:"Not indexed", failed:"Failed", unsupported:"Unsupported", gone:"Gone" };
const EVCOLOR = { indexed:"var(--ok)", failed:"var(--bad)", unsupported:"var(--mid)", crawl:"var(--accent)", deleted:"var(--faint)", reindex:"var(--warn)" };

// ---------- API
async function api(path, body) {
  const r = await fetch(BASE + "/api" + path, body ? { method:"POST", headers:{ "Content-Type":"application/json", "X-Buffalo":"1" }, body: JSON.stringify(body) } : {});
  if (r.status === 401) { location.reload(); throw new Error("signed out"); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || ("HTTP " + r.status)); return j;
}

// ---------- toasts
function toast(msg, kind) {
  const t = document.createElement("div"); t.className = "toast " + (kind || "info");
  t.innerHTML = '<span class="dot"></span><span></span>'; t.lastChild.textContent = msg;
  $("#toasts").append(t);
  setTimeout(() => { t.classList.add("out"); t.addEventListener("animationend", () => t.remove(), { once:true }); }, kind === "err" ? 6000 : 3500);
}

// ---------- animated dialogs
function openDialog(d) { if (!d.open) { d.showModal(); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("show"))); } }
function closeDialog(d) {
  if (!d.open) return; d.classList.remove("show");
  const done = () => { if (d.open) d.close(); };
  d.addEventListener("transitionend", done, { once:true }); setTimeout(done, 260);
}
$$("dialog").forEach((d) => {
  d.addEventListener("cancel", (e) => { e.preventDefault(); closeDialog(d); });
  d.addEventListener("click", (e) => { if (e.target === d) closeDialog(d); });
});
function confirmBox(title, text, okLabel, danger) {
  const d = $("#confirm");
  $("#confirm h2").textContent = title; $("#confirm p").textContent = text;
  const ok = $("#confirm [data-ok]"); ok.textContent = okLabel; ok.className = "btn " + (danger ? "danger solid" : "primary");
  openDialog(d);
  return new Promise((resolve) => {
    const fin = (v) => { ok.onclick = null; $("#confirm [data-cancel]").onclick = null; d.removeEventListener("close", onClose); closeDialog(d); resolve(v); };
    const onClose = () => fin(false);
    ok.onclick = () => fin(true); $("#confirm [data-cancel]").onclick = () => fin(false);
    d.addEventListener("close", onClose);
    setTimeout(() => ok.focus(), 50);
  });
}

// ---------- busy buttons
async function busy(btn, fn) {
  if (btn) { btn.setAttribute("data-busy", ""); btn.disabled = true; }
  try { return await fn(); } finally { if (btn && btn.isConnected) { btn.removeAttribute("data-busy"); btn.disabled = false; } }
}

// ---------- animated numbers
function setNum(el, value, fmt) {
  const from = Number(el.dataset.v || 0); el.dataset.v = value;
  if (!isFinite(value) || from === value || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = fmt(value); return; }
  const t0 = performance.now(), dur = 500;
  const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(from + (value - from) * e); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ---------- state
const state = { offset: 0, limit: 100, sel: new Set(), status: "", dir: "", q: "", sort: "modified", dirsLoaded: false, rows: [], lastSig: {}, loadedOnce: false };

// ---------- summary
async function summary() {
  const s = await api("/summary"); const st = s.status, t = s.totals || {};
  const total = STATUS.filter((k) => k !== "gone").reduce((a, k) => a + (st[k] || 0), 0);
  setNum($("#ov-total"), total, (v) => Math.round(v).toLocaleString());
  setNum($("#ov-pct"), total ? (st.ready || 0) / total * 100 : 0, (v) => v.toFixed(1) + "% indexed");
  $("#bar").innerHTML = STATUS.filter((k) => k !== "gone" && st[k]).map((k) => '<span title="' + LABEL[k] + ": " + st[k] + '" style="background:' + COLORS[k] + ';width:' + (st[k] / total * 100) + '%"></span>').join("");
  $("#legend").innerHTML = '<button class="chip' + (state.status === "" ? " on" : "") + '" data-status="">All <b>' + total.toLocaleString() + "</b></button>" +
    STATUS.filter((k) => st[k]).map((k) => '<button class="chip' + (state.status === k ? " on" : "") + '" data-status="' + k + '"><span class="dot" style="background:' + COLORS[k] + '"></span>' + LABEL[k] + " <b>" + st[k].toLocaleString() + "</b></button>").join("");
  const stat = (id, k, attn) => { const el = $("#" + id); el.closest(".stat").classList.toggle("attn", !!attn); return el; };
  setNum(stat("st-hours"), Math.round((t.seconds || 0) / 3600), (v) => Math.round(v).toLocaleString());
  setNum(stat("st-bytes"), t.index_bytes || 0, (v) => bytes(v));
  setNum(stat("st-plays"), t.plays || 0, (v) => Math.round(v).toLocaleString());
  setNum(stat("st-avg"), (t.avg_ms || 0) / 1000, (v) => v ? v.toFixed(1) + " s" : "—");
  setNum(stat("st-stale", 0, s.stale), s.stale || 0, (v) => Math.round(v).toLocaleString());
  const c = s.crawl;
  $("#crawlpill").innerHTML = '<span class="dot" style="background:' + (c.recent && c.recent.error ? "var(--bad)" : "var(--ok)") + '"></span>crawled ' + (c.recent ? ago(c.recent.at) : "never") +
    ' · ' + s.config.segmentSeconds + ' s segments';
  $("#crawlpill").title = "Full crawl " + (c.full ? ago(c.full.at) : "never") + " · auto-index files ≤ " + s.config.autoIndexDays + " days old" + (c.recent && c.recent.error ? " · last error: " + c.recent.error : "");
  const feed = $("#feed"), seen = new Set($$(".ev", feed).map((e) => e.dataset.k));
  feed.innerHTML = s.events.map((e) => { const k = e.at + e.kind + (e.path || ""); return '<div class="ev" data-k="' + esc(k) + '"' + (seen.has(k) || !state.loadedOnce ? ' style="animation:none"' : "") + '><span class="dot" style="background:' + (EVCOLOR[e.kind] || "var(--faint)") + '"></span><div><div class="t"><b>' + esc(e.kind) + "</b> " + (e.path ? esc(e.path.split("/").pop()) : "") + '</div><div class="d">' + esc(e.detail || "") + " · " + ago(e.at) + "</div></div></div>"; }).join("") || '<div class="empty small">No activity yet</div>';
  if (!state.dirsLoaded) {
    state.dirsLoaded = true; const sel = $("#f-dir");
    s.dirs.sort((a, b) => b.dir.localeCompare(a.dir)).forEach((d) => { const o = document.createElement("option"); o.value = d.dir; o.textContent = d.dir.replace(s.config.crawlRoot, "").replace(/\/$/, "") + "  (" + d.ready + "/" + d.files + ")"; sel.append(o); });
  }
}

// ---------- files table
function skeleton() {
  $("#rows").innerHTML = Array.from({ length: 8 }, () => '<tr><td class="chk"></td><td class="name"><div class="skel" style="width:' + (40 + Math.random() * 40) + '%"></div><div class="skel" style="width:30%;margin-top:7px;height:9px"></div></td><td><div class="skel" style="width:60px"></div></td><td colspan="5"><div class="skel"></div></td><td></td></tr>').join("");
}
function rowHtml(f) {
  const sel = state.sel.has(f.path);
  const action = f.status === "ready"
    ? '<button class="btn sm" data-play="' + esc(f.path) + '" title="Play">' + icon("play") + "Play</button>"
    : (f.status === "unsupported" || f.status === "gone") ? ""
    : '<button class="btn sm" data-one="index-now" data-path="' + esc(f.path) + '" title="Index this file now">' + icon("bolt") + "Index</button>";
  return '<tr data-path="' + esc(f.path) + '"' + (sel ? ' class="sel"' : "") + '>' +
    '<td class="chk"><input type="checkbox" aria-label="Select" data-path="' + esc(f.path) + '"' + (sel ? " checked" : "") + "></td>" +
    '<td class="name"><a href="#" data-detail="' + esc(f.path) + '">' + esc(f.name) + '</a><div class="meta">' + esc(f.dir.replace(/^\/vods\/public\//, "").replace(/\/$/, "")) + " · " + esc((f.modified || "").replace("Z", " UTC")) + "</div>" + (f.error ? '<div class="err">' + esc(f.error) + "</div>" : "") + "</td>" +
    '<td class="st"><span class="badge s-' + f.status + '">' + LABEL[f.status] + '</span><div class="faint small" style="margin-top:3px">' + ago(f.status_at) + "</div></td>" +
    '<td class="num" data-k="Size">' + esc(f.listed_size || "") + '</td><td class="num" data-k="Length">' + hrs(f.duration) + '</td><td class="num" data-k="Segments">' + (f.segments != null ? f.segments.toLocaleString() : "") +
    '</td><td class="num" data-k="Index">' + bytes(f.index_bytes) + '</td><td class="num" data-k="Plays">' + (f.plays || "") + "</td>" +
    '<td class="acts">' + action + ' <button class="btn sm icon ghost" data-detail="' + esc(f.path) + '" title="Details">' + icon("dots") + "</button></td></tr>";
}
async function files(opts) {
  if (!state.loadedOnce || (opts && opts.skeleton)) skeleton();
  const p = new URLSearchParams({ status: state.status, dir: state.dir, q: state.q, sort: state.sort, offset: state.offset, limit: state.limit });
  const r = await api("/files?" + p);
  // flash rows whose status changed since the last refresh
  const changed = new Set(r.rows.filter((f) => state.lastSig[f.path] && state.lastSig[f.path] !== f.status + f.status_at).map((f) => f.path));
  r.rows.forEach((f) => (state.lastSig[f.path] = f.status + f.status_at));
  state.rows = r.rows;
  $("#rows").innerHTML = r.rows.length ? r.rows.map(rowHtml).join("") : '<tr><td colspan="9"><div class="empty">No files match these filters.</div></td></tr>';
  changed.forEach((p) => { const tr = $('#rows tr[data-path="' + CSS.escape(p) + '"]'); if (tr) tr.classList.add("flash"); });
  $("#count").textContent = r.total ? r.total.toLocaleString() + " file" + (r.total === 1 ? "" : "s") : "";
  $("#pageinfo").textContent = r.total ? (state.offset + 1).toLocaleString() + "–" + Math.min(state.offset + state.limit, r.total).toLocaleString() + " of " + r.total.toLocaleString() : "";
  $("#prev").disabled = state.offset === 0; $("#next").disabled = state.offset + state.limit >= r.total;
  syncSelection();
}
function syncSelection() {
  const boxes = $$("#rows input[type=checkbox]"), on = boxes.filter((b) => b.checked).length, all = $("#selall");
  all.checked = boxes.length > 0 && on === boxes.length; all.indeterminate = on > 0 && on < boxes.length;
  $("#selbar").classList.toggle("show", state.sel.size > 0);
  $("#seln").textContent = state.sel.size + " selected";
}

// ---------- details dialog
function player(path) {
  const src = path.replace(/\.mp4$/i, ".m3u8").split("/").map(encodeURIComponent).join("/");
  return '<div class="player"><media-controller><hls-video slot="media" src="' + esc(src) + '" playsinline crossorigin></hls-video><media-control-bar><media-play-button></media-play-button><media-seek-backward-button seekoffset="30"></media-seek-backward-button><media-seek-forward-button seekoffset="60"></media-seek-forward-button><media-time-range></media-time-range><media-time-display showduration></media-time-display><media-mute-button></media-mute-button><media-fullscreen-button></media-fullscreen-button></media-control-bar></media-controller></div>';
}
async function detail(path, play) {
  const d = await api("/file?path=" + encodeURIComponent(path)); const f = d.row, m = d.meta;
  $("#dlg-title").textContent = f.name; $("#dlg-sub").innerHTML = '<span class="badge s-' + f.status + '">' + LABEL[f.status] + "</span> " + esc(f.dir);
  const kv = [["Playlist", '<a href="' + esc(d.playlist) + '" target="_blank" rel="noreferrer">' + esc(location.origin + d.playlist) + "</a>"],
    ["Origin", '<a href="' + esc(d.origin) + '" target="_blank" rel="noreferrer">' + esc(d.origin) + "</a>"],
    ["Listed", esc((f.listed_size || "") + " · " + (f.modified || ""))]];
  if (f.error) kv.push(["Error", '<span style="color:var(--bad)">' + esc(f.error) + "</span>"]);
  if (m) kv.push(["Index", esc(m.segments.toLocaleString() + " segments · " + hrs(m.duration) + " · " + (m.segmentSeconds || "?") + " s target · " + bytes(m.indexBytes))],
    ["Media", esc((m.codecs || "?") + " · " + (m.resolution || "?") + " · peak " + (m.bandwidth / 1e6).toFixed(1) + " Mbps, avg " + (m.averageBandwidth / 1e6).toFixed(1) + " Mbps")],
    ["Source", esc(bytes(m.size) + " · ETag " + (m.etag || "none"))], ["Indexed", esc(new Date(m.indexedAt).toLocaleString() + (f.index_ms ? " in " + (f.index_ms / 1000).toFixed(1) + " s" : "") + " · version " + m.version)]);
  if (m && m.warnings.length) kv.push(["Warnings", esc(m.warnings.join("; "))]);
  kv.push(["Plays", f.plays + (f.last_play ? " · last " + ago(f.last_play) : "")]);
  $("#dlg-body").innerHTML = (play && m ? player(path) : "") + '<dl class="kv">' + kv.map(([k, v]) => "<dt>" + k + "</dt><dd>" + v + "</dd>").join("") + "</dl>" +
    '<div class="dacts">' + (m && !play ? '<button class="btn primary" data-play="' + esc(path) + '">' + icon("play") + "Play</button>" : "") +
    '<button class="btn" data-one="index-now" data-path="' + esc(path) + '">' + icon("bolt") + "Index now</button>" +
    '<button class="btn" data-one="reindex" data-path="' + esc(path) + '">' + icon("refresh") + "Re-index</button>" +
    '<button class="btn danger" data-one="delete" data-path="' + esc(path) + '">' + icon("trash") + "Delete index</button></div>" +
    '<div class="hist"><h4>History</h4>' + (d.events.map((e) => '<div class="ev" style="padding:6px 0;animation:none"><span class="dot" style="background:' + (EVCOLOR[e.kind] || "var(--faint)") + '"></span><div><div class="t"><b>' + esc(e.kind) + '</b></div><div class="d">' + esc(e.detail || "") + " · " + ago(e.at) + "</div></div></div>").join("") || '<div class="faint small">None</div>') + "</div>";
  openDialog($("#dlg"));
}
$("#dlg").addEventListener("close", () => { $("#dlg-body").innerHTML = ""; });

// ---------- actions
const BULK = {
  "crawl-recent": ["Crawl recent folders", null, (r) => "Crawl: " + r.added + " new files" + (r.auto + r.retried + r.resegment ? ", queued " + (r.auto + r.retried + r.resegment) : "")],
  "crawl-full": ["Full crawl", null, (r) => "Full crawl: " + r.files.toLocaleString() + " files, " + r.added + " new, " + r.gone + " gone"],
  "queue-all": ["Queue all unindexed files?", "Every file that hasn't been indexed goes to the queue (3 at a time). Each one reads its moov from the origin once.", (r) => "Queued " + r.queued.toLocaleString() + " files"],
  "retry-failed": ["Retry failed files?", "Failed files go back to the queue with their attempt count reset.", (r) => "Queued " + r.queued + " failed files"],
  "retry-unsupported": ["Retry unsupported files?", "Useful after an indexer upgrade. Files that are still unsupported will be marked again.", (r) => "Queued " + r.queued + " files"],
};
const ONE = {
  "index-now": [null, null, (r) => r.ok ? "Indexed: " + r.segments.toLocaleString() + " segments in " + (r.ms / 1000).toFixed(1) + " s" : "Couldn't index: " + r.error],
  "reindex": ["Re-index this file?", "Its index is deleted and rebuilt from the queue. Until then it indexes on first play.", (r) => "Re-index queued"],
  "delete": ["Delete this index?", "It will be rebuilt the next time someone plays the file.", (r) => "Index deleted"],
};
const SEL = {
  queue: ["Queue {n} files?", "They'll be indexed in the background, 3 at a time.", (r) => "Queued " + r.queued + " files"],
  reindex: ["Re-index {n} files?", "Their indexes are deleted and rebuilt from the queue.", (r) => "Re-index queued for " + r.queued + " files"],
  delete: ["Delete {n} indexes?", "They'll be rebuilt when played.", (r) => "Deleted " + r.deleted + " indexes"],
};

document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("button, a[data-detail], [data-menu]"); if (!t) { $$(".menu.open").forEach((m) => m.classList.remove("open")); return; }
  if (t.dataset.menu !== undefined) { t.closest(".menu").classList.toggle("open"); ev.stopPropagation(); return; }
  $$(".menu.open").forEach((m) => m.classList.remove("open"));
  try {
    if (t.dataset.detail) { ev.preventDefault(); await busy(t.tagName === "BUTTON" ? t : null, () => detail(t.dataset.detail, false)); }
    else if (t.dataset.play) { await busy(t, () => detail(t.dataset.play, true)); }
    else if (t.dataset.status !== undefined && t.classList.contains("chip")) { state.status = t.dataset.status; $("#f-status").value = state.status; state.offset = 0; $$("#legend .chip").forEach((c) => c.classList.toggle("on", c === t)); await files({ skeleton: true }); }
    else if (t.dataset.bulk) {
      const [title, text, msg] = BULK[t.dataset.bulk];
      if (text && !(await confirmBox(title, text, "Continue"))) return;
      const r = await busy(t.closest(".menu") ? $("[data-menu]") : t, () => api("/action", { action: t.dataset.bulk }));
      toast(msg(r), "ok"); refresh();
    } else if (t.dataset.one) {
      const a = t.dataset.one, path = t.dataset.path, [title, text, msg] = ONE[a];
      if (title && !(await confirmBox(title, text, a === "delete" ? "Delete" : "Re-index", a === "delete"))) return;
      if (a === "index-now") toast("Indexing " + path.split("/").pop() + "…", "info");
      const r = await busy(t, () => api("/action", { action: a, paths: [path] }));
      toast(msg(r), r.ok === false ? "err" : "ok");
      await refresh(); if ($("#dlg").open) detail(path, false);
    } else if (t.dataset.sel) {
      const n = state.sel.size; if (!n) return;
      const [title, text, msg] = SEL[t.dataset.sel];
      if (!(await confirmBox(title.replace("{n}", n), text, t.dataset.sel === "delete" ? "Delete" : "Continue", t.dataset.sel === "delete"))) return;
      const r = await busy(t, () => api("/action", { action: t.dataset.sel, paths: [...state.sel] }));
      state.sel.clear(); toast(msg(r), "ok"); refresh();
    } else if (t.id === "selclear") { state.sel.clear(); $$("#rows input[type=checkbox]").forEach((c) => { c.checked = false; c.closest("tr").classList.remove("sel"); }); syncSelection(); }
  } catch (e) { toast("Error: " + e.message, "err"); }
});
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.type === "checkbox" && t.dataset.path) { t.checked ? state.sel.add(t.dataset.path) : state.sel.delete(t.dataset.path); t.closest("tr").classList.toggle("sel", t.checked); syncSelection(); }
  if (t.id === "selall") { $$("#rows input[type=checkbox]").forEach((c) => { c.checked = t.checked; c.closest("tr").classList.toggle("sel", t.checked); t.checked ? state.sel.add(c.dataset.path) : state.sel.delete(c.dataset.path); }); syncSelection(); }
  if (t.id === "f-status") { state.status = t.value; $$("#legend .chip").forEach((c) => c.classList.toggle("on", c.dataset.status === state.status)); }
  if (t.id === "f-dir") state.dir = t.value;
  if (t.id === "f-sort") state.sort = t.value;
  if (["f-status", "f-dir", "f-sort"].includes(t.id)) { state.offset = 0; files({ skeleton: true }); }
});
let qh; $("#f-q").addEventListener("input", (e) => { clearTimeout(qh); qh = setTimeout(() => { state.q = e.target.value; state.offset = 0; files({ skeleton: true }); }, 250); });
document.addEventListener("keydown", (e) => { if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); $("#f-q").focus(); } });
$("#prev").onclick = () => { state.offset = Math.max(0, state.offset - state.limit); files({ skeleton: true }); $(".tablewrap").scrollTop = 0; };
$("#next").onclick = () => { state.offset += state.limit; files({ skeleton: true }); $(".tablewrap").scrollTop = 0; };

// ---------- refresh loop
async function refresh() {
  $("#sync").classList.add("on");
  try { await Promise.all([summary(), files()]); state.loadedOnce = true; $("#synctext").textContent = "Updated " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
  catch (e) { toast("Couldn't refresh: " + e.message, "err"); }
  finally { $("#sync").classList.remove("on"); }
}
refresh();
setInterval(() => { if (!document.hidden && !$("#dlg").open && !$("#confirm").open) refresh(); }, 15000);
`;

export function panelPage(base: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>buffalo admin</title>${ICON_LINKS}<style>${CSS}</style>
<script type="module" src="https://cdn.jsdelivr.net/npm/media-chrome@4.19.5/+esm"></script>
<script type="module" src="https://cdn.jsdelivr.net/npm/hls-video-element@1.5.12/+esm"></script>
</head><body>${ICONS}
<header class="top">
  <div class="brand"><span class="e">🦬</span>buffalo</div>
  <span class="pill" id="crawlpill">loading…</span>
  <span class="sp"></span>
  <span class="sync" id="sync"><svg class="i"><use href="#i-refresh"/></svg><span id="synctext"></span></span>
  <div class="menu">
    <button class="btn" data-menu>Actions<svg class="i"><use href="#i-chev"/></svg></button>
    <div class="menu-pop">
      <button data-bulk="crawl-recent">Crawl recent<small>Check the newest folders now</small></button>
      <button data-bulk="crawl-full">Full crawl<small>List every folder in the archive</small></button>
      <hr>
      <button data-bulk="queue-all">Queue all unindexed<small>Index everything in the background</small></button>
      <button data-bulk="retry-failed">Retry failed</button>
      <button data-bulk="retry-unsupported">Retry unsupported<small>After an indexer upgrade</small></button>
    </div>
  </div>
  <a class="btn ghost icon" href="${base}/logout" title="Sign out"><svg class="i"><use href="#i-out"/></svg></a>
</header>
<main>
  <section class="overview">
    <div class="ov-head"><span class="big" id="ov-total">–</span><span class="dim">files</span><span class="sp" style="flex:1"></span><span class="dim small" id="ov-pct"></span></div>
    <div class="bar" id="bar"></div>
    <div class="legend" id="legend"></div>
    <div class="stats">
      <div class="stat"><div class="v" id="st-hours">–</div><div class="k">hours indexed</div></div>
      <div class="stat"><div class="v" id="st-bytes">–</div><div class="k">index storage</div></div>
      <div class="stat"><div class="v" id="st-plays">–</div><div class="k">playlist loads</div></div>
      <div class="stat"><div class="v" id="st-avg">–</div><div class="k">avg index time</div></div>
      <div class="stat"><div class="v" id="st-stale">–</div><div class="k">rebuilding (old segmenting)</div></div>
    </div>
  </section>
  <div class="grid">
    <section class="panel">
      <div class="toolbar">
        <label class="search"><svg class="i"><use href="#i-search"/></svg><input class="field" id="f-q" placeholder="Search files  ( / )" autocomplete="off"></label>
        <select class="field" id="f-status" aria-label="Status"><option value="">All statuses</option>${["ready", "queued", "indexing", "new", "failed", "unsupported", "gone"].map((s) => `<option value="${s}">${({ new: "Not indexed" } as Record<string, string>)[s] ?? s[0].toUpperCase() + s.slice(1)}</option>`).join("")}</select>
        <select class="field" id="f-dir" aria-label="Folder"><option value="">All folders</option></select>
        <select class="field" id="f-sort" aria-label="Sort"><option value="modified">Newest</option><option value="name">Name</option><option value="plays">Most played</option><option value="status">Status</option></select>
        <span class="count" id="count"></span>
      </div>
      <div class="tablewrap">
        <table>
          <thead><tr><th class="chk"><input type="checkbox" id="selall" aria-label="Select all"></th><th>File</th><th>Status</th><th class="num">Size</th><th class="num">Length</th><th class="num">Segments</th><th class="num">Index</th><th class="num">Plays</th><th></th></tr></thead>
          <tbody id="rows"></tbody>
        </table>
      </div>
      <div class="pager"><span id="pageinfo"></span><span><button class="btn sm" id="prev">‹ Prev</button> <button class="btn sm" id="next">Next ›</button></span></div>
    </section>
    <aside class="panel feed-panel">
      <div class="feed-head">Activity</div>
      <div class="feed" id="feed"></div>
    </aside>
  </div>
</main>

<div class="selbar" id="selbar" role="region" aria-label="Selection">
  <span class="n" id="seln"></span>
  <button class="btn sm" data-sel="queue"><svg class="i"><use href="#i-queue"/></svg>Queue</button>
  <button class="btn sm" data-sel="reindex"><svg class="i"><use href="#i-refresh"/></svg>Re-index</button>
  <button class="btn sm danger" data-sel="delete"><svg class="i"><use href="#i-trash"/></svg>Delete</button>
  <button class="btn sm icon ghost" id="selclear" title="Clear selection"><svg class="i"><use href="#i-x"/></svg></button>
</div>

<dialog id="dlg" aria-labelledby="dlg-title">
  <div class="dhd"><div><h2 id="dlg-title"></h2><div class="sub" id="dlg-sub"></div></div><button class="btn icon ghost" onclick="closeDialog(this.closest('dialog'))" title="Close"><svg class="i"><use href="#i-x"/></svg></button></div>
  <div class="dbd" id="dlg-body"></div>
</dialog>
<dialog id="confirm"><div class="dhd"><h2></h2></div><div class="dbd"><p class="dim"></p></div><div class="row"><button class="btn" data-cancel>Cancel</button><button class="btn primary" data-ok>OK</button></div></dialog>
<div id="toasts" aria-live="polite"></div>

<script>const BASE = ${JSON.stringify(base)};</script>
<script>${SCRIPT}</script>
</body></html>`;
}
