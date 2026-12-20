// Admin panel HTML (no build step: plain HTML + a little vanilla JS).

const STYLE = `
:root { color-scheme: light dark; --bg:#0f1115; --panel:#171a21; --line:#262b36; --text:#e6e8ee; --dim:#8b93a7; --accent:#5b8cff; --ok:#3fb950; --warn:#d29922; --bad:#f85149; --mid:#a371f7; }
@media (prefers-color-scheme: light) { :root { --bg:#f6f7f9; --panel:#fff; --line:#e3e6ec; --text:#1b1f27; --dim:#626b7f; } }
* { box-sizing: border-box; }
body { margin:0; background:var(--bg); color:var(--text); font:14px/1.45 -apple-system, system-ui, "Segoe UI", sans-serif; }
header { display:flex; align-items:center; gap:12px; padding:14px 20px; border-bottom:1px solid var(--line); position:sticky; top:0; background:var(--bg); z-index:5; flex-wrap:wrap; }
header h1 { font-size:17px; margin:0 12px 0 0; }
header .sp { flex:1; }
button, select, input { font:inherit; color:inherit; background:var(--panel); border:1px solid var(--line); border-radius:7px; padding:6px 10px; }
button { cursor:pointer; } button:hover { border-color:var(--accent); } button.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
button.danger:hover { border-color:var(--bad); color:var(--bad); }
main { padding:18px 20px 60px; max-width:1500px; margin:0 auto; }
.cards { display:grid; grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:10px; margin-bottom:18px; }
.card { background:var(--panel); border:1px solid var(--line); border-radius:10px; padding:10px 12px; }
.card .v { font-size:21px; font-weight:650; } .card .k { color:var(--dim); font-size:12px; }
.row { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin:10px 0; }
.grid { display:grid; grid-template-columns: minmax(0,1fr) 360px; gap:16px; }
@media (max-width: 1100px) { .grid { grid-template-columns: 1fr; } }
table { width:100%; border-collapse:collapse; background:var(--panel); border:1px solid var(--line); border-radius:10px; overflow:hidden; }
th, td { text-align:left; padding:7px 9px; border-bottom:1px solid var(--line); vertical-align:top; }
th { color:var(--dim); font-weight:550; font-size:12px; position:sticky; top:62px; background:var(--panel); }
td.name { max-width:520px; word-break:break-word; } td.num { text-align:right; white-space:nowrap; font-variant-numeric:tabular-nums; }
tr:hover td { background:color-mix(in srgb, var(--accent) 6%, transparent); }
.badge { display:inline-block; padding:1px 8px; border-radius:20px; font-size:12px; border:1px solid currentColor; white-space:nowrap; }
.s-ready{color:var(--ok)} .s-failed{color:var(--bad)} .s-indexing,.s-queued{color:var(--warn)} .s-new{color:var(--dim)} .s-unsupported{color:var(--mid)} .s-gone{color:var(--dim);opacity:.6}
.dim { color:var(--dim); } .small { font-size:12px; } a { color:var(--accent); }
.acts button { padding:2px 7px; font-size:12px; margin:1px; }
.feed { background:var(--panel); border:1px solid var(--line); border-radius:10px; padding:8px 12px; max-height:70vh; overflow:auto; }
.feed div { padding:5px 0; border-bottom:1px solid var(--line); font-size:12.5px; word-break:break-word; }
dialog { background:var(--panel); color:var(--text); border:1px solid var(--line); border-radius:12px; width:min(920px,95vw); padding:0; }
dialog::backdrop { background:rgba(0,0,0,.55); }
dialog .hd { display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-bottom:1px solid var(--line); gap:10px; }
dialog .bd { padding:14px 16px; max-height:75vh; overflow:auto; }
dl { display:grid; grid-template-columns:150px 1fr; gap:4px 12px; margin:0; } dt { color:var(--dim); } dd { margin:0; word-break:break-all; }
media-controller, .player video { width:100%; aspect-ratio:16/9; background:#000; border-radius:8px; display:block; }
#toast { position:fixed; bottom:18px; left:50%; transform:translateX(-50%); background:var(--panel); border:1px solid var(--line); padding:9px 14px; border-radius:9px; display:none; z-index:20; }
.pager { display:flex; gap:8px; align-items:center; justify-content:flex-end; margin-top:8px; }
`;

export function loginPage(base: string, error = ""): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>buffalo</title><style>${STYLE}
.box{max-width:340px;margin:18vh auto;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:22px}
.box input{width:100%;margin:12px 0}</style></head><body>
<form class="box" method="post" action="${base}/login"><h1 style="margin:0;font-size:18px">buffalo</h1>
${error ? `<p style="color:var(--bad)">${error}</p>` : ""}
<input type="password" name="password" placeholder="Password" autofocus autocomplete="current-password" required>
<button class="primary" style="width:100%">Sign in</button></form></body></html>`;
}

export function panelPage(base: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>buffalo admin</title><style>${STYLE}</style>
<script type="module" src="https://cdn.jsdelivr.net/npm/media-chrome@4.19.5/+esm"></script>
<script type="module" src="https://cdn.jsdelivr.net/npm/hls-video-element@1.5.12/+esm"></script>
</head><body>
<header>
  <h1>🦬 buffalo</h1>
  <button data-bulk="crawl-recent" title="Check the newest folders now">Crawl recent</button>
  <button data-bulk="crawl-full" title="List every folder">Full crawl</button>
  <button data-bulk="queue-all" title="Queue every file that hasn't been indexed">Queue all new</button>
  <button data-bulk="retry-failed">Retry failed</button>
  <button data-bulk="retry-unsupported" title="Re-try files marked unsupported (e.g. after an indexer upgrade)">Retry unsupported</button>
  <span class="sp"></span>
  <span class="dim small" id="crawlinfo"></span>
  <a href="${base}/logout">Sign out</a>
</header>
<main>
  <div class="cards" id="cards"></div>
  <div class="grid">
    <section>
      <div class="row">
        <select id="f-status"><option value="">All statuses</option>${["new", "queued", "indexing", "ready", "failed", "unsupported", "gone"].map((s) => `<option>${s}</option>`).join("")}</select>
        <select id="f-dir"><option value="">All folders</option></select>
        <input id="f-q" placeholder="Search names" size="24">
        <select id="f-sort"><option value="modified">Newest</option><option value="name">Name</option><option value="plays">Most played</option><option value="status">Status</option></select>
        <span class="sp" style="flex:1"></span>
        <span class="dim small" id="selinfo"></span>
        <button data-sel="queue">Queue selected</button>
        <button data-sel="reindex">Re-index selected</button>
        <button data-sel="delete" class="danger">Delete selected</button>
      </div>
      <table><thead><tr><th><input type="checkbox" id="selall"></th><th>File</th><th>Status</th><th class="num">Listed</th><th class="num">Length</th><th class="num">Segs</th><th class="num">Index</th><th class="num">Plays</th><th></th></tr></thead>
      <tbody id="rows"></tbody></table>
      <div class="pager"><span class="dim small" id="count"></span><button id="prev">‹ Prev</button><button id="next">Next ›</button></div>
    </section>
    <aside>
      <h3 style="margin:6px 0 8px">Activity</h3>
      <div class="feed" id="feed"></div>
    </aside>
  </div>
</main>
<dialog id="dlg"><div class="hd"><strong id="dlg-title"></strong><button onclick="dlg.close()">Close</button></div><div class="bd" id="dlg-body"></div></dialog>
<div id="toast"></div>
<script>
const BASE = ${JSON.stringify(base)};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mb = (b) => b == null ? "" : b >= 1e9 ? (b/1e9).toFixed(2)+" GB" : (b/1e6).toFixed(1)+" MB";
const hrs = (s) => s == null ? "" : s >= 3600 ? (s/3600).toFixed(1)+" h" : Math.round(s/60)+" min";
const ago = (t) => { if (!t) return ""; const s = (Date.now()-t)/1000; return s < 60 ? Math.round(s)+"s ago" : s < 3600 ? Math.round(s/60)+"m ago" : s < 86400 ? Math.round(s/3600)+"h ago" : Math.round(s/86400)+"d ago"; };
const toast = (m) => { const t = $("#toast"); t.textContent = m; t.style.display = "block"; clearTimeout(t._h); t._h = setTimeout(() => t.style.display = "none", 3500); };
async function api(path, body) {
  const r = await fetch(BASE + "/api" + path, body ? { method: "POST", headers: { "Content-Type": "application/json", "X-Buffalo": "1" }, body: JSON.stringify(body) } : {});
  if (r.status === 401) { location.reload(); throw new Error("signed out"); }
  const j = await r.json(); if (!r.ok) throw new Error(j.error || r.status); return j;
}
const state = { offset: 0, limit: 100, sel: new Set(), dirsLoaded: false };

async function summary() {
  const s = await api("/summary"); const st = s.status, t = s.totals || {};
  const card = (k, v) => '<div class="card"><div class="v">'+v+'</div><div class="k">'+k+'</div></div>';
  $("#cards").innerHTML = [
    card("files", Object.entries(st).filter(([k]) => k !== "gone").reduce((a,[,n]) => a+n, 0)),
    card("ready", st.ready || 0), card("queued / indexing", (st.queued||0)+" / "+(st.indexing||0)),
    card("not indexed yet", st.new || 0), card("failed", st.failed || 0), card("unsupported", st.unsupported || 0),
    card("hours indexed", Math.round((t.seconds||0)/3600)), card("index storage", mb(t.index_bytes||0)),
    card("playlist loads", t.plays || 0), card("avg index time", t.avg_ms ? (t.avg_ms/1000).toFixed(1)+" s" : "—"),
  ].join("");
  const c = s.crawl; $("#crawlinfo").textContent = "recent crawl " + (c.recent ? ago(c.recent.at) + (c.recent.error ? " ⚠ " + c.recent.error : "") : "never") + " · full " + (c.full ? ago(c.full.at) : "never") + " · auto-index ≤ " + s.config.autoIndexDays + " days";
  $("#feed").innerHTML = s.events.map((e) => '<div><span class="dim">'+ago(e.at)+'</span> <b>'+esc(e.kind)+'</b> '+(e.path ? esc(e.path.split("/").pop())+' ' : '')+'<span class="dim">'+esc(e.detail)+'</span></div>').join("") || '<div class="dim">No activity yet</div>';
  if (!state.dirsLoaded) {
    state.dirsLoaded = true;
    const sel = $("#f-dir");
    s.dirs.sort((a, b) => b.dir.localeCompare(a.dir)).forEach((d) => { const o = document.createElement("option"); o.value = d.dir; o.textContent = d.dir.replace(s.config.crawlRoot, "") + " (" + d.ready + "/" + d.files + ")"; sel.append(o); });
  }
}

async function files() {
  const p = new URLSearchParams({ status: $("#f-status").value, dir: $("#f-dir").value, q: $("#f-q").value, sort: $("#f-sort").value, offset: state.offset, limit: state.limit });
  const r = await api("/files?" + p);
  $("#count").textContent = r.total ? (state.offset+1) + "–" + Math.min(state.offset+state.limit, r.total) + " of " + r.total : "No files";
  $("#prev").disabled = state.offset === 0; $("#next").disabled = state.offset + state.limit >= r.total;
  $("#rows").innerHTML = r.rows.map((f) => {
    const enc = encodeURIComponent(f.path);
    return '<tr><td><input type="checkbox" data-path="'+esc(f.path)+'"'+(state.sel.has(f.path)?" checked":"")+'></td>'+
      '<td class="name"><a href="#" data-detail="'+esc(f.path)+'">'+esc(f.name)+'</a><div class="dim small">'+esc(f.dir)+' · '+esc(f.modified||"")+(f.error ? ' · <span style="color:var(--bad)">'+esc(f.error)+'</span>' : '')+'</div></td>'+
      '<td><span class="badge s-'+f.status+'">'+f.status+'</span><div class="dim small">'+ago(f.status_at)+'</div></td>'+
      '<td class="num">'+esc(f.listed_size||"")+'</td><td class="num">'+hrs(f.duration)+'</td><td class="num">'+(f.segments??"")+'</td><td class="num">'+mb(f.index_bytes)+'</td><td class="num">'+f.plays+'</td>'+
      '<td class="acts">'+(f.status === "ready" ? '<button data-play="'+esc(f.path)+'">▶</button>' : '')+'<button data-one="index-now" data-path="'+esc(f.path)+'" title="Index now (waits for the result)">Index</button></td></tr>';
  }).join("");
  $("#selinfo").textContent = state.sel.size ? state.sel.size + " selected" : "";
}

function player(path) {
  const src = path.replace(/\\.mp4$/i, ".m3u8").split("/").map(encodeURIComponent).join("/");
  return '<media-controller><hls-video slot="media" src="'+esc(src)+'" playsinline crossorigin></hls-video><media-control-bar><media-play-button></media-play-button><media-seek-backward-button seekoffset="30"></media-seek-backward-button><media-seek-forward-button seekoffset="60"></media-seek-forward-button><media-time-range></media-time-range><media-time-display showduration></media-time-display><media-mute-button></media-mute-button><media-fullscreen-button></media-fullscreen-button></media-control-bar></media-controller>';
}

async function detail(path, play) {
  const d = await api("/file?path=" + encodeURIComponent(path)); const f = d.row, m = d.meta;
  $("#dlg-title").textContent = f.name;
  const rows = [["Status", '<span class="badge s-'+f.status+'">'+f.status+'</span> '+ago(f.status_at)+(f.attempts ? " · attempts "+f.attempts : "")],
    ["Playlist", '<a href="'+esc(d.playlist)+'" target="_blank">'+esc(location.origin + d.playlist)+'</a>'],
    ["Origin", '<a href="'+esc(d.origin)+'" target="_blank" rel="noreferrer">'+esc(d.origin)+'</a>'],
    ["Listed", esc((f.listed_size||"")+" · "+(f.modified||""))], ["Error", esc(f.error||"—")]];
  if (m) rows.push(["Index", m.segments+" segments · "+hrs(m.duration)+" · target "+m.targetDuration+" s · "+mb(m.indexBytes)+" · v"+m.version],
    ["Media", esc((m.codecs||"?")+" · "+(m.resolution||"?")+" · peak "+(m.bandwidth/1e6).toFixed(1)+" Mbps, avg "+(m.averageBandwidth/1e6).toFixed(1)+" Mbps")],
    ["Source", esc(mb(m.size)+" · etag "+(m.etag||"none"))], ["Indexed", esc(m.indexedAt)+(f.index_ms ? " in "+(f.index_ms/1000).toFixed(1)+" s" : "")],
    ["Warnings", esc(m.warnings.join("; ") || "—")]);
  rows.push(["Plays", f.plays + (f.last_play ? " · last "+ago(f.last_play) : "")]);
  $("#dlg-body").innerHTML = (play && m ? '<div class="player" style="margin-bottom:14px">'+player(path)+'</div>' : "") +
    '<dl>'+rows.map(([k,v]) => '<dt>'+k+'</dt><dd>'+v+'</dd>').join("")+'</dl>'+
    '<div class="row" style="margin-top:14px">'+(m && !play ? '<button data-play="'+esc(path)+'">▶ Play</button>' : '')+'<button data-one="index-now" data-path="'+esc(path)+'">Index now</button><button data-one="reindex" data-path="'+esc(path)+'">Re-index</button><button class="danger" data-one="delete" data-path="'+esc(path)+'">Delete index</button></div>'+
    '<h4>History</h4>'+(d.events.map((e) => '<div class="small"><span class="dim">'+ago(e.at)+'</span> <b>'+esc(e.kind)+'</b> '+esc(e.detail)+'</div>').join("") || '<div class="dim small">None</div>');
  if (!$("#dlg").open) $("#dlg").showModal();
}
$("#dlg").addEventListener("close", () => { $("#dlg-body").innerHTML = ""; });

document.addEventListener("click", async (ev) => {
  const t = ev.target.closest("button, a[data-detail]"); if (!t) return;
  try {
    if (t.dataset.detail) { ev.preventDefault(); await detail(t.dataset.detail, false); }
    else if (t.dataset.play) await detail(t.dataset.play, true);
    else if (t.dataset.bulk) { t.disabled = true; toast("Working…"); const r = await api("/action", { action: t.dataset.bulk }); toast(JSON.stringify(r)); t.disabled = false; refresh(); }
    else if (t.dataset.one) {
      const a = t.dataset.one, path = t.dataset.path;
      if (a === "delete" && !confirm("Delete the index for this file? It will be rebuilt on next play.")) return;
      t.disabled = true; if (a === "index-now") toast("Indexing… (reads the moov from the origin)");
      const r = await api("/action", { action: a, paths: [path] });
      toast(a === "index-now" ? (r.ok ? "Indexed: " + r.segments + " segments in " + (r.ms/1000).toFixed(1) + " s" : "Failed: " + r.error) : JSON.stringify(r));
      t.disabled = false; refresh(); if ($("#dlg").open) detail(path, false);
    } else if (t.dataset.sel) {
      if (!state.sel.size) return toast("Select some files first");
      if (t.dataset.sel === "delete" && !confirm("Delete " + state.sel.size + " index(es)?")) return;
      const r = await api("/action", { action: t.dataset.sel, paths: [...state.sel] }); state.sel.clear(); toast(JSON.stringify(r)); refresh();
    }
  } catch (e) { toast("Error: " + e.message); t.disabled = false; }
});
document.addEventListener("change", (ev) => {
  const t = ev.target;
  if (t.dataset && t.dataset.path && t.type === "checkbox") { t.checked ? state.sel.add(t.dataset.path) : state.sel.delete(t.dataset.path); $("#selinfo").textContent = state.sel.size ? state.sel.size + " selected" : ""; }
  if (t.id === "selall") { document.querySelectorAll("#rows input[type=checkbox]").forEach((c) => { c.checked = t.checked; t.checked ? state.sel.add(c.dataset.path) : state.sel.delete(c.dataset.path); }); $("#selinfo").textContent = state.sel.size ? state.sel.size + " selected" : ""; }
  if (["f-status","f-dir","f-sort"].includes(t.id)) { state.offset = 0; files(); }
});
let qh; $("#f-q").addEventListener("input", () => { clearTimeout(qh); qh = setTimeout(() => { state.offset = 0; files(); }, 250); });
$("#prev").onclick = () => { state.offset = Math.max(0, state.offset - state.limit); files(); };
$("#next").onclick = () => { state.offset += state.limit; files(); };
const refresh = () => Promise.all([summary(), files()]).catch((e) => toast("Error: " + e.message));
refresh(); setInterval(() => { if (!document.hidden && !$("#dlg").open) refresh(); }, 15000);
</script></body></html>`;
}
