#!/usr/bin/env bash
# Smoke test against a running buffalo (default: production).
#   ./scripts/smoke.sh [base-url] [origin-path-of-an-mp4]
set -uo pipefail
B="${1:-https://buffalo.ipat8.com}"
P="${2:-/vods/public/dec_2026/9_no-title_1796776185_000.mp4}"
M="${P%.mp4}.m3u8"
ok() { printf '  \033[32m✓\033[0m %s\n' "$1"; } ; bad() { printf '  \033[31m✗\033[0m %s\n' "$1"; FAIL=1; } ; FAIL=0
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

# (Cloudflare's managed robots.txt may prepend its own content-signal text)
curl -s "$B/robots.txt" | grep -q '^Disallow: /$' && ok "robots.txt" || bad "robots.txt"
[ "$(code "$B/")" = 404 ] && ok "/ is 404" || bad "/ should be 404"
[ "$(code -X OPTIONS "$B$P")" = 204 ] && ok "CORS preflight" || bad "CORS preflight"
loc=$(curl -s -o /dev/null -w '%{redirect_url}' "$B$P"); [[ "$loc" == *.m3u8 ]] && ok ".mp4 redirects to .m3u8" || bad ".mp4 redirect ($loc)"
t=$(curl -s -o /tmp/buffalo-master -w '%{http_code} %{time_total}' "$B$M"); [[ "$t" == 200* ]] && ok "master playlist ($t s, includes first-play indexing)" || bad "master playlist ($t)"
grep -q 'CODECS=' /tmp/buffalo-master && ok "CODECS advertised" || bad "no CODECS in master"
media="$(dirname "$M")/$(grep -v '^#' /tmp/buffalo-master | grep . | tail -1)"
seg=$(curl -s "$B$media" | grep -m1 '/f/0.m4s'); [ -n "$seg" ] && ok "media playlist" || bad "media playlist"
segurl="$B$(dirname "$media")/$seg"
t=$(curl -s -o /tmp/buffalo-seg0 -w '%{http_code} %{size_download} %{time_starttransfer}' "$segurl"); [[ "$t" == 200* ]] && ok "segment 0 (status bytes ttfb: $t)" || bad "segment 0 ($t)"
[ "$(curl -s -H 'Range: bytes=0-99' -o /dev/null -w '%{http_code}' "$segurl")" = 206 ] && ok "segment Range request" || bad "segment Range"
if command -v ffmpeg >/dev/null; then
  ffmpeg -v error -t 30 -i "$B$M" -f null - && ok "ffmpeg decodes 30 s of HLS" || bad "ffmpeg decode"
fi
exit $FAIL
