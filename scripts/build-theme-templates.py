#!/usr/bin/env python3
"""
Build theme/templates/*.json and the section groups for August 7.0 from the
live theme export, so the new theme opens with exactly the content the store
has today (sections, their order, every saved setting, app blocks).

  python3 scripts/build-theme-templates.py [path/to/live/theme/export]

What is added on top of the live files:
  · templates/index.json      the August home intro first, AUX radio, Shop Info last
                              (live image + hours, with the newsletter signup)
  · config/settings_data.json   the header (a static section) with the
    mega-menu panels and mobile promo tiles
  · sections/group-footer.json  footer bar copy, site credit, mobile tab bar
  · scripts/live-updates.json   edits made on the live theme after the export
Everything else is copied as saved. Without the export on disk the script
does nothing.
"""
import json
import os
import re
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THEME = os.path.join(ROOT, "theme")
DEFAULT_EXPORT = os.path.expanduser(
    "~/Downloads/theme_export__august-shop-com-august-shop-main__02DEC2026-0336pm"
)

# Templates that only exist in the August theme.
KEEP = {"page.august-inn.json"}


def load(path):
    with open(path, encoding="utf-8") as fh:
        src = fh.read()
    src = re.sub(r"^\s*/\*.*?\*/", "", src, flags=re.S)
    return json.loads(src)


def dump(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, indent=2, ensure_ascii=False)
        fh.write("\n")


HOME_INTRO = {
    "type": "home-intro",
    "settings": {
        "card_label": "Home",
        "show_announce": True,
        "word_1": "Streetwear,",
        "ink_1": "ink-leather",
        "word_2": "sneakers,",
        "ink_2": "ink-slate",
        "word_3": "art,",
        "ink_3": "ink-madder",
        "word_4": "music.",
        "ink_4": "ink-cobalt",
        "grid_style": "mosaic",
        "grid_title": "In stock now",
        "grid_tag": "New arrivals",
        "collection": "new-arrivals",
        "count": 12,
        "statement": "An amalgamation of streetwear, sneakers, art, and music — new arrivals dropping weekly.",
        "scroll_note": "keep scrolling — up next:",
        "enable_feed": True,
    },
}

HOME_RADIO = {
    "type": "home-radio",
    "settings": {
        "badge": "August AUX",
        "tagline": "A digital space where we curate SoundCloud mixes and Spotify playlists featuring selections created by our staff as well as DJs from Madison and around the world.",
        "submit_text": "Want to be featured?",
        "submit_email": "info@august-shop.com",
        "archive_label": "View Full Archive",
        "show_events": True,
        "events_heading": "Events",
        "events_all_label": "All events",
    },
}

HOME_SHOP_INFO = {
    "type": "home-shop-info",
    "settings": {
        "image": "shopify://shop_images/Screenshot_2026-07-20_at_2.39.32_PM.png",
        "title": "Shop Info",
        "text": "<p><strong>August</strong><br/>414 State St. Madison, WI 53703</p><p><strong>Hours<br/></strong>Monday – Friday: 12PM – 7PM<br/>Saturday: 11PM – 7PM<br/>Sunday: 12PM – 5PM </p><p><strong>Customer Service / Order Inquiries<br/></strong>Please contact us via email:<br/><a href=\"mailto:info@august-shop.com\" target=\"_blank\" title=\"mailto:info@august-shop.com\">info@august-shop.com</a> <br/><a href=\"mailto:orders@august-shop.com\" target=\"_blank\" title=\"mailto:orders@august-shop.com\">orders@august-shop.com<br/></a>CS Hours: 12PM – 7PM Central Time</p>",
        "show_newsletter": True,
        "newsletter_heading": "Newsletter",
        "newsletter_sub": "Join to get special offers, free giveaways, and exclusive drops.",
        "newsletter_placeholder": "Email",
        "newsletter_button": "Join",
        "newsletter_success": "Joined ✓ — see you in the inbox.",
    },
}

# Mega-menu panels (one per top-level menu item, matched by title) and the
# promo tiles in the mobile menu.
HEADER_BLOCKS = {
    "new": {"type": "mega_panel", "settings": {
        "title": "New Arrivals", "directory": "none", "products_collection": "new-arrivals",
        "editorial_label": "Editorial", "editorial_title": "New\narrivals", "editorial_cta": "Explore →",
        "editorial_link": "shopify://collections/new-arrivals"}},
    "brands": {"type": "mega_panel", "settings": {
        "title": "Brands", "directory": "none", "all_label": "View all brands →",
        "all_link": "shopify://collections/all", "products_collection": "stussy"}},
    "categories": {"type": "mega_panel", "settings": {
        "title": "Categories", "directory": "none", "all_label": "Shop everything →",
        "all_link": "shopify://collections/all", "products_collection": "footwear"}},
    "sale": {"type": "mega_panel", "settings": {
        "title": "Sale", "directory": "none", "products_collection": "sale",
        "editorial_label": "Editorial", "editorial_title": "Sale", "editorial_cta": "Explore →",
        "editorial_link": "shopify://collections/sale"}},
    "color": {"type": "mega_panel", "settings": {
        "title": "Shop by color", "directory": "colors", "all_label": "Browse all colors →",
        "all_link": "shopify://collections/all", "products_collection": "new-arrivals",
        "editorial_label": "Editorial", "editorial_title": "Shop by\ncolor", "editorial_cta": "Explore →",
        "editorial_link": "shopify://collections/all"}},
    "promo_new": {"type": "promo", "settings": {
        "label": "Stüssy", "image": "shopify://shop_images/STUSSY_Q4_HOMEPAGE.jpg",
        "collection": "stussy", "link": "shopify://collections/stussy"}},
    "promo_arc": {"type": "promo", "settings": {
        "label": "Arc'teryx", "image": "shopify://shop_images/MOBILE_HOMEPAGE.jpg",
        "link": "shopify://collections/arcteryx"}},
    "promo_aux": {"type": "promo", "settings": {
        "label": "August AUX", "image": "shopify://shop_images/soundcloud_cover_78_a7da4fcc-2384-4103-8718-55168b02a1ed.png",
        "link": "shopify://blogs/august-aux"}},
    "promo_inn": {"type": "promo", "settings": {
        "label": "August Inn", "image": "shopify://shop_images/2095_Wigwam_St-3.jpg",
        "link": "shopify://blogs/august-inn"}},
}


# Edits made on the live theme after the export was taken (see the file).
LIVE_UPDATES = os.path.join(ROOT, "scripts", "live-updates.json")
applied = []


def apply_updates(rel, data):
    """Lay scripts/live-updates.json over one template / section group."""
    if not os.path.exists(LIVE_UPDATES):
        return data
    with open(LIVE_UPDATES, encoding="utf-8") as fh:
        doc = json.load(fh)
    for group in ("updates", "never_shown_on_live", "august"):
        for key, patch in (doc.get(group, {}).get(rel) or {}).items():
            if key.startswith("_"):
                continue
            section = data.get("sections", {}).get(key)
            if section is None:
                print(f"  ! live-updates.json: {rel} has no section {key}")
                continue
            if "disabled" in patch:
                if patch["disabled"]:
                    section["disabled"] = True
                else:
                    section.pop("disabled", None)
                applied.append(f"{rel}/{key}: {'off' if patch['disabled'] else 'on'}")
            for sid, value in (patch.get("settings") or {}).items():
                section.setdefault("settings", {})[sid] = value
                applied.append(f"{rel}/{key}: {sid}")
            for bid, bpatch in (patch.get("blocks") or {}).items():
                block = section.get("blocks", {}).get(bid)
                if block is None:
                    print(f"  ! live-updates.json: {rel}/{key} has no block {bid}")
                    continue
                for sid, value in (bpatch.get("settings") or {}).items():
                    block.setdefault("settings", {})[sid] = value
                    applied.append(f"{rel}/{key}/{bid}: {sid}")
    return data


# Values saved by older versions of the live theme that its current schemas
# no longer offer. Shopify keeps them on an existing theme but rejects them in
# an upload, so they are mapped to the option that renders the same way.
STALE = {
    "btn uppercase": "btn",
    "caps--link": "btn-text-thick-line",
}
SCHEMA_RE = re.compile(r"{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}", re.S)
_schemas = {}
fixes = []


def schema_for(section_type):
    if section_type not in _schemas:
        path = os.path.join(THEME, "sections", section_type + ".liquid")
        schema = None
        if os.path.exists(path):
            with open(path, encoding="utf-8") as fh:
                m = SCHEMA_RE.search(fh.read())
            if m:
                schema = json.loads(m.group(1))
        _schemas[section_type] = schema
    return _schemas[section_type]


def normalise_settings(where, defs, values):
    for sid in list(values or {}):
        d = defs.get(sid)
        if d is None:
            fixes.append(f"{where}: dropped unknown setting {sid}")
            del values[sid]
            continue
        value = values[sid]
        if d.get("type") in ("select", "radio"):
            options = [o["value"] for o in d.get("options", [])]
            if value not in options:
                new = STALE.get(value)
                if new not in options:
                    new = d.get("default", options[0])
                fixes.append(f"{where}: {sid} {value!r} → {new!r}")
                values[sid] = new
        elif d.get("type") == "range" and isinstance(value, (int, float)):
            clamped = min(max(value, d["min"]), d["max"])
            if clamped != value:
                fixes.append(f"{where}: {sid} {value} → {clamped}")
                values[sid] = clamped


def normalise(rel, data):
    for key, inst in (data.get("sections") or {}).items():
        schema = schema_for(inst.get("type"))
        if not schema:
            continue
        where = f"{rel}/{key}"
        defs = {s["id"]: s for s in schema.get("settings", []) if "id" in s}
        normalise_settings(where, defs, inst.get("settings"))
        bdefs = {b["type"]: b for b in schema.get("blocks", [])}
        for block in (inst.get("blocks") or {}).values():
            b = bdefs.get(block["type"])
            if not b:
                continue
            sdefs = {s["id"]: s for s in b.get("settings", []) if "id" in s}
            normalise_settings(f"{where} block {block['type']}", sdefs, block.get("settings"))
    return data


def main():
    export = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_EXPORT
    src_templates = os.path.join(export, "templates")
    if not os.path.isdir(src_templates):
        print(f"No live export at {export} — leaving templates untouched.")
        return 0

    out_templates = os.path.join(THEME, "templates")
    # Clear JSON templates the live theme does not have (except August's own).
    for base, _dirs, files in os.walk(out_templates):
        for name in files:
            if name.endswith(".json") and name not in KEEP:
                os.remove(os.path.join(base, name))

    count = 0
    for base, _dirs, files in os.walk(src_templates):
        for name in files:
            if not name.endswith(".json"):
                continue  # .liquid templates are written for this theme
            rel = os.path.relpath(os.path.join(base, name), src_templates)
            data = apply_updates("templates/" + rel, load(os.path.join(base, name)))
            if rel == "index.json":
                sections = {"home_intro": HOME_INTRO}
                sections.update(data["sections"])
                sections["home_radio"] = HOME_RADIO
                shop_info = dict(HOME_SHOP_INFO)
                shop_info["settings"] = dict(HOME_SHOP_INFO["settings"])
                live_shop = sections.get("double") or {}
                live_blocks = live_shop.get("blocks") or {}
                live_image = ((live_blocks.get("image") or {}).get("settings") or {}).get("image")
                live_text = (live_blocks.get("text") or {}).get("settings") or {}
                if live_image:
                    shop_info["settings"]["image"] = live_image
                if live_text.get("title"):
                    shop_info["settings"]["title"] = live_text["title"]
                if live_text.get("text"):
                    shop_info["settings"]["text"] = live_text["text"]
                sections.pop("double", None)
                sections["home_shop_info"] = shop_info
                data["sections"] = sections
                order = ["home_intro"] + [k for k in data["order"] if k != "double"] + ["home_radio", "home_shop_info"]
                data["order"] = order
            dump(os.path.join(out_templates, rel), normalise("templates/" + rel, data))
            count += 1

    # ---- section groups ---------------------------------------------------
    src_sections = os.path.join(export, "sections")
    out_sections = os.path.join(THEME, "sections")
    groups = 0
    for name in sorted(os.listdir(src_sections)):
        if not name.endswith(".json"):
            continue
        data = apply_updates("sections/" + name, load(os.path.join(src_sections, name)))
        if name == "group-header.json":
            # The header is rendered statically by layout/theme.liquid, so
            # it leaves the group (which keeps the announcement bar) and its
            # saved settings + blocks go to config/settings_data.json.
            header = data["sections"].pop("header")
            data["order"] = [k for k in data["order"] if k != "header"]
            # The Marquee (the scrolling promotion chip) used to be a static
            # section saved in theme settings, which the editor cannot move.
            # It now sits in this group so it can be moved, hidden, removed
            # or duplicated like any other banner.
            live_config = os.path.join(export, "config", "settings_data.json")
            marquee = None
            if os.path.exists(live_config):
                marquee = ((load(live_config).get("current") or {}).get("sections") or {}).get("marquee")
            if marquee and "marquee" not in data["sections"]:
                marquee = json.loads(json.dumps(marquee))
                marquee.setdefault("settings", {})["motion"] = "auto"
                data["sections"]["marquee"] = marquee
                data["order"].append("marquee")
            header["settings"].update({
                "wordmark": "August Shop",
                "menu_label": "Menu",
                "search_placeholder": "Search",
            })
            blocks = header.setdefault("blocks", {})
            order = header.setdefault("block_order", [])
            for key, block in HEADER_BLOCKS.items():
                blocks[key] = block
                order.append(key)
            header = normalise("sections/" + name, {"sections": {"header": header}, "order": ["header"]})["sections"]["header"]
            config_path = os.path.join(THEME, "config", "settings_data.json")
            config = load(config_path)
            config["current"].setdefault("sections", {})["header"] = header
            dump(config_path, config)
        if name == "group-footer.json":
            data["sections"]["footer"]["settings"].update({
                "tagline": "Madison, WI",
                "more_label": "Info",
                "sheet_title": "Info & help",
            })
            data["sections"]["subfooter"]["settings"]["credit"] = "Site by Scissor Studio"
            data["sections"]["tabbar"] = {"type": "tabbar", "settings": {}}
            data["order"].append("tabbar")
        dump(os.path.join(out_sections, name), normalise("sections/" + name, data))
        groups += 1

    for line in fixes:
        print("  fixed", line)

    for line in applied:
        print("  live update", line)

    print(f"Wrote {count} templates and {groups} section group files.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
