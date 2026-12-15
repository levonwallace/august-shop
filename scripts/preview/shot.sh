#!/bin/bash
# Headless Chrome screenshots of the local preview (needs the server on :5599).
#   scripts/preview/shot.sh index product cart   → dist/preview/shots/*.png (+ -m for phone)
#   scripts/preview/shot.sh "index?card=2" "collection?y=900" "product?open=cart-sheet"
#   SHOT_H=2400 SHOT_MH=2400 …                     taller windows, to see below the fold
# Prints the JavaScript errors each page raised.
root="$(cd "$(dirname "$0")/../.." && pwd)"
CH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
out="$root/dist/preview/shots"; mkdir -p "$out"
prof="${TMPDIR:-/tmp}/august-preview-chrome"
shoot() { # name width height suffix
  local page="${1%%\?*}" q=""; [ "$page" != "$1" ] && q="?${1#*\?}"
  local url="http://127.0.0.1:5599/dist/preview/$page.html$q"
  local file; file="$(echo "$1" | tr '?&=' '___')"
  "$CH" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$prof" --disk-cache-size=1 --window-size=$2,$3 --virtual-time-budget=6000 --screenshot="$out/$file$4.png" "$url" >/dev/null 2>&1
  local errs
  errs=$("$CH" --headless=new --disable-gpu --user-data-dir="$prof" --disk-cache-size=1 --window-size=$2,$3 --virtual-time-budget=6000 --dump-dom "$url" 2>/dev/null | grep -o 'name="js-errors" content="[^"]*"' | cut -c27-400)
  echo "$1$4 ${errs:-\"(no report)\"}"
}
# Phone shots go through a 390px iframe: headless Chrome will not open a
# window narrower than ~500px, so the frame is what gives a true phone viewport.
cat > "$root/dist/preview/_phone.html" <<'HTML'
<!doctype html><meta charset="utf-8"><style>html,body{margin:0;background:#888}iframe{display:block;border:0;width:390px;height:100vh}</style>
<iframe id="f"></iframe>
<script>
  var f = document.getElementById("f");
  var q = new URLSearchParams(location.search), p = q.get("p"); q.delete("p");
  f.src = p + ".html" + (q.toString() ? "?" + q : "");
  f.onload = function () { setTimeout(function () {
    var m = f.contentDocument.querySelector('meta[name="js-errors"]');
    var o = document.createElement("meta"); o.name = "js-errors"; o.content = m ? m.content : "(no report)"; document.head.appendChild(o);
  }, 2500); };
</script>
HTML
for n in "$@"; do
  shoot "$n" 1440 "${SHOT_H:-900}" ""
  page="${n%%\?*}"; q=""; [ "$page" != "$n" ] && q="&${n#*\?}"
  file="$(echo "$n" | tr '?&=' '___')"
  url="http://127.0.0.1:5599/dist/preview/_phone.html?p=$page$q"
  "$CH" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$prof" --disk-cache-size=1 --window-size=390,${SHOT_MH:-844} --virtual-time-budget=8000 --screenshot="$out/$file-m.png" "$url" >/dev/null 2>&1
  sips -c ${SHOT_MH:-844} 390 --cropOffset 0 0 "$out/$file-m.png" >/dev/null 2>&1
  errs=$("$CH" --headless=new --disable-gpu --user-data-dir="$prof" --disk-cache-size=1 --window-size=600,844 --virtual-time-budget=8000 --dump-dom "$url" 2>/dev/null | grep -o 'name="js-errors" content="[^"]*"' | cut -c27-400)
  echo "$n-m ${errs:-(no report)}"
done
