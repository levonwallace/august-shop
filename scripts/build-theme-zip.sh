#!/usr/bin/env bash
# Build the uploadable Shopify theme zip from /theme.
#
#   npm run theme:zip                 → dist/August-8.1-2026-theme-scissor-studio.zip
#   npm run theme:zip -- --downloads  → …and a copy in ~/Downloads
#   npm run theme:zip -- ~/Desktop/out.zip
#
# Order matters: schemas → theme settings → templates (all three read the
# live theme export and do nothing without it) → assets → validation → zip.
# Any validation error stops the build; a broken zip is never written.
#
# Shopify rejects zips whose top level is a folder ("missing template
# layout/theme.liquid"), so we zip the *contents* of theme/, and skip
# the macOS resource forks Finder adds.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
name="August-8.1-2026-theme-scissor-studio.zip"
out="$root/dist/$name"
copy_to=""
for arg in "$@"; do
  case "$arg" in
    --downloads) copy_to="$HOME/Downloads/$name" ;;
    *) out="$arg" ;;
  esac
done

step() { printf '→ %s\n' "$1"; }

step "live schemas"
python3 "$root/scripts/port-live-schemas.py" | tail -1
step "theme settings"
python3 "$root/scripts/build-theme-config.py" | tail -1
step "templates + section groups"
python3 "$root/scripts/build-theme-templates.py" | tail -1
step "assets"
bash "$root/scripts/sync-theme-assets.sh" >/dev/null

step "JavaScript syntax"
if command -v node >/dev/null 2>&1; then
  for f in "$root"/theme/assets/*.js; do
    node --check "$f" || { echo "✗ syntax error in $(basename "$f")"; exit 1; }
  done
fi

step "saved values against schemas"
python3 "$root/scripts/validate-theme.py" | tail -1
python3 "$root/scripts/validate-theme.py" >/dev/null || {
  echo "✗ validate-theme.py reported errors — run: python3 scripts/validate-theme.py"; exit 1; }

if command -v shopify >/dev/null 2>&1; then
  step "shopify theme check"
  shopify theme check --path "$root/theme" --fail-level error >/dev/null 2>&1 || {
    echo "✗ theme check reported errors — run: shopify theme check --path theme"; exit 1; }
else
  echo "  (Shopify CLI not installed — skipping theme check)"
fi

mkdir -p "$(dirname "$out")"
rm -f "$out"
(
  cd "$root/theme"
  zip -r -X -q "$out" \
    assets config layout locales sections snippets templates \
    -x "*.DS_Store" -x "__MACOSX/*" -x "*/.gitkeep" -x "*/._*"
)

# Sanity: what Shopify looks for, where it looks for it.
listing="$(unzip -Z1 "$out")"
for must in layout/theme.liquid config/settings_schema.json config/settings_data.json templates/index.json locales/en.default.json; do
  grep -qx "$must" <<<"$listing" || { echo "✗ $must is not at the zip root"; exit 1; }
done
if grep -qE '(^|/)(\.DS_Store|__MACOSX|\._)' <<<"$listing"; then
  echo "✗ macOS metadata found in the zip"; exit 1
fi
unzip -tq "$out" >/dev/null || { echo "✗ zip failed its integrity test"; exit 1; }
bytes=$(stat -f%z "$out" 2>/dev/null || stat -c%s "$out")
if [ "$bytes" -gt 52428800 ]; then
  echo "✗ zip is over Shopify's 50 MB upload limit"; exit 1
fi

echo "✓ $(du -h "$out" | cut -f1)  $out  ($(wc -l <<<"$listing" | tr -d ' ') files)"
if [ -n "$copy_to" ]; then
  cp -f "$out" "$copy_to"
  echo "✓ copied to $copy_to"
fi
echo "  Upload: Shopify admin → Online Store → Themes → Add theme → Upload zip file"
