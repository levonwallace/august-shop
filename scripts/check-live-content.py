#!/usr/bin/env python3
"""Is the theme's saved content still what the live storefront shows?

The theme's templates are generated from a theme export, and the live theme
keeps being edited after an export is taken. This fetches the public
storefront and checks, section by section, that

  * every section the live page renders is switched on in theme/templates
    (and the other way round),
  * the images, links and copy saved in the theme appear in the live HTML.

Anything it prints is a difference to carry over (scripts/live-updates.json)
or a setting the live theme saves but never shows.

    python3 scripts/check-live-content.py            # fetch + compare
    python3 scripts/check-live-content.py --cached   # reuse the last fetch

Read-only: it only issues GET requests for public pages.
"""
import html
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
THEME = ROOT / "theme"
CACHE = ROOT / "dist" / "live-check"
SITE = "https://august-shop.com"
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"

# live page → the template family it renders with. Where a family has
# several templates (page.contact, blog.inn…) the one whose sections match
# the live page is picked.
PAGES = [
    ("/", "index"),
    ("/collections/new-arrivals", "collection"),
    ("/collections/sale", "collection"),
    ("@product", "product"),  # first product linked from the home page
    ("/cart", "cart"),
    ("/search?q=stussy", "search"),
    ("/collections", "list-collections"),
    ("/blogs/august-aux", "blog"),
    ("/blogs/august-inn", "blog"),
    ("/blogs/events", "blog"),
    ("/blogs/news", "blog"),
    ("@article", "article"),  # first article linked from /blogs/august-aux
    ("/pages/contact", "page"),
    ("/pages/designers", "page"),
    ("/pages/return-policy", "page"),
    ("/pages/shipping-policy", "page"),
    ("/pages/pickup-in-store", "page"),
    ("/404-check", "404"),
]
# Sections that only exist in the new theme.
AUGUST_ONLY = {"home-intro", "home-radio", "home-shop-info", "tabbar"}
# Saved by the live theme, never printed by its Liquid — not a difference.
NOT_RENDERED_ON_LIVE = {
    ("section-featured-images", "mobile_image"),
    ("section-featured-images", "description"),
}
# Only shown when its switch is on: {setting: switch}.
GATED = {"video_link": "enable_video"}


def august_only():
    """Setting ids and block types this theme adds on top of the live schemas."""
    ids, blocks = {}, {}
    patches = json.loads((ROOT / "scripts" / "schema-patches.json").read_text())
    for section, patch in patches.items():
        found = set()
        for key in ("add_settings", "prepend_settings"):
            for item in patch.get(key, []):
                for setting in item.get("settings", [item]):
                    if "id" in setting:
                        found.add(setting["id"])
        ids[section] = found
        blocks[section] = {b["type"] for b in patch.get("add_blocks", [])}
    return ids, blocks


AUGUST_IDS, AUGUST_BLOCKS = august_only()

# Values that are class names / tokens rather than copy.
TOKEN = re.compile(r"^[\w#:.\-/@ ]*$")


def load(path):
    text = Path(path).read_text()
    return json.loads(re.sub(r"^\s*/\*.*?\*/", "", text, flags=re.S))


def fetch(path, cached):
    CACHE.mkdir(parents=True, exist_ok=True)
    name = re.sub(r"\W+", "_", path).strip("_") or "home"
    file = CACHE / f"{name}.html"
    if cached and file.exists():
        return file.read_text()
    req = urllib.request.Request(SITE + path, headers={"User-Agent": UA})
    try:
        with urllib.request.urlopen(req, timeout=30) as res:
            body = res.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as err:  # 404 pages still carry the theme
        body = err.read().decode("utf-8", "replace")
    file.write_text(body)
    return body


def norm(text):
    text = re.sub(r"<[^>]+>", " ", str(text))
    text = html.unescape(text).replace("\u00a0", " ")
    return re.sub(r"\s+", " ", text).strip().lower()


def live_sections(page):
    """{section key: html} for every section on a live page."""
    out = {}
    marks = list(re.finditer(r'id="shopify-section-([^"]+)"', page))
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(page)
        out[m.group(1).split("__")[-1]] = page[m.start():end]
    return out


def compare(label, key, section, live_html, issues):
    visible = norm(re.sub(r"<(script|style|svg|noscript|template)[\s\S]*?</\1>", "", live_html))

    stype = section["type"]

    def walk(settings, where):
        for sid, value in settings.items():
            if not isinstance(value, str) or not value:
                continue
            if sid in AUGUST_IDS.get(stype, ()) or (stype, sid) in NOT_RENDERED_ON_LIVE:
                continue
            if sid in GATED and not settings.get(GATED[sid]):
                continue
            if value.startswith("shopify://shop_images/"):
                name = value.rsplit("/", 1)[-1]
                if name not in live_html and name.rsplit(".", 1)[0] not in live_html:
                    issues.append(f"{label} · {key} · {where}: image {name} ({sid}) is not on the live page")
            elif value.startswith("shopify://"):
                target = "/" + value[len("shopify://"):]
                if target not in live_html:
                    issues.append(f"{label} · {key} · {where}: link {target} ({sid}) is not on the live page")
            elif re.match(r"^(https?:|mailto:|/)\S+$", value):
                if value not in html.unescape(live_html):
                    issues.append(f"{label} · {key} · {where}: link {value[:80]} ({sid}) is not on the live page")
            elif not TOKEN.match(value) or (" " in value.strip() and not value.startswith(("palette--", "btn", "text--", "align--"))):
                text = norm(value)
                if len(text) > 3 and text not in visible:
                    issues.append(f"{label} · {key} · {where}: copy “{text[:70]}” ({sid}) is not on the live page")

    walk(section.get("settings", {}), "settings")
    for bid in section.get("block_order", []):
        block = section["blocks"][bid]
        if block.get("disabled") or block["type"].startswith("shopify://"):
            continue  # app blocks render whatever the app decides
        if block["type"] in AUGUST_BLOCKS.get(stype, ()):
            continue
        walk(block.get("settings", {}), f"{block['type']} block")


def check_group(label, data, live, issues, seen):
    for key in data["order"]:
        section = data["sections"][key]
        if section["type"] in AUGUST_ONLY:
            continue
        seen.add(key)
        on_live = key in live
        if section.get("disabled") and on_live:
            issues.append(f"{label} · {key} ({section['type']}): off in the theme, ON on the live site")
        elif not section.get("disabled") and not on_live:
            issues.append(f"{label} · {key} ({section['type']}): on in the theme, not rendered on the live site")
        if on_live and not section.get("disabled"):
            compare(label, key, section, live[key], issues)


def pick_template(family, live):
    """The template of this family whose sections best match the live page."""
    best, best_score = None, -(10 ** 6)
    for path in sorted((THEME / "templates").glob(f"{family}*.json")):
        if path.stem != family and not path.stem.startswith(family + "."):
            continue
        data = load(path)
        if "sections" not in data or "order" not in data:
            continue
        keys = [k for k in data["order"] if not data["sections"][k].get("disabled")]
        score = sum(1 for k in keys if k in live) - sum(1 for k in keys if k not in live)
        if score > best_score or (score == best_score and path.stem == family):
            best, best_score = path, score
    return best


def reverse(label, key, section, live_html, issues):
    """Live → theme: links and images on the live section the theme lacks."""
    if key == "main":
        return  # the page's own content (posts, results, line items), not settings
    saved = json.dumps(section, ensure_ascii=False)
    has_products = "/products/" in live_html
    for href in dict.fromkeys(re.findall(r'href="(/(?:collections|pages|blogs)/[^"?#]+)', live_html)):
        if has_products or "/vendors" in href or "/tagged/" in href or re.match(r"/blogs/[^/]+/.", href):
            continue  # product cards and their brand links come from the catalog
        if "shopify:/" + href not in saved and href not in saved:
            issues.append(f"{label} · {key}: the live section links to {href}, the theme does not")
    if not has_products:
        for name in dict.fromkeys(re.findall(r"/cdn/shop/files/([^?\"\s&]+)", live_html)):
            if name not in saved:
                issues.append(f"{label} · {key}: the live section shows {name}, the theme does not")


def main():
    cached = "--cached" in sys.argv
    issues = []
    checked = []
    groups = {g: load(THEME / "sections" / f"{g}.json") for g in ("group-header", "group-footer", "group-overlay")}
    pages_cache = {}
    for path, family in PAGES:
        if path == "@product":
            m = re.search(r'href="((?:/collections/[^"/]+)?/products/(?!giftcard)[^"?#]+)', pages_cache.get("/", ""))
            path = m.group(1) if m else None
        elif path == "@article":
            m = re.search(r'href="(/blogs/august-aux/[^"?#]+)', pages_cache.get("/blogs/august-aux", ""))
            path = m.group(1) if m else None
        if not path:
            print(f"no live {family} link found to check")
            continue
        try:
            page = fetch(path, cached)
        except Exception as err:  # network trouble is not a content difference
            print(f"could not fetch {path}: {err}")
            continue
        pages_cache[path] = page
        theme_name = re.search(r'"schema_name":"([^"]+)","schema_version":"([^"]+)"', page)
        live = live_sections(page)
        seen = set()
        if path == "/":
            print(f"live theme: {' '.join(theme_name.groups()) if theme_name else 'unknown'} — {len(live)} sections on the home page")
            for name, data in groups.items():
                check_group(name, data, live, issues, seen)
            # Static sections saved in theme settings rather than a template
            # (the header). The marquee is in the header group now.
            current = load(THEME / "config" / "settings_data.json")["current"]
            for key, section in (current.get("sections") or {}).items():
                if key in live:
                    compare("theme settings", key, section, live[key], issues)
                    seen.add(key)
        template = pick_template(family, live)
        if not template:
            continue
        data = load(template)
        label = f"{template.stem} ({path})"
        checked.append(label)
        check_group(label, data, live, issues, seen)
        for key, section in data["sections"].items():
            if key in live and not section.get("disabled") and section["type"] not in AUGUST_ONLY:
                reverse(label, key, section, live[key], issues)
        in_groups = set().union(*(g["sections"].keys() for g in groups.values()))
        # Static sections (the header) are saved in theme settings.
        in_groups |= set((load(THEME / "config" / "settings_data.json")["current"].get("sections") or {}).keys())
        for key in live:
            # Live Shop Info is the "double" image+text block; August rebuilds it
            # as home-shop-info (photo, hours, newsletter).
            if key == "double" and "home_shop_info" in data.get("sections", {}):
                continue
            if key not in seen and key not in in_groups and key != "marquee":
                issues.append(f"{label} · {key}: on the live page, not in the theme template")
    print("checked: " + ", ".join(checked))
    if issues:
        print(f"\n{len(issues)} difference(s) from the live site:")
        for line in issues:
            print("  -", line)
    else:
        print("\nTheme content matches the live site on every page checked.")
    return 1 if issues else 0


if __name__ == "__main__":
    sys.exit(main())
