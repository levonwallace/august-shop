#!/usr/bin/env python3
"""
Consistency checks for theme/ that `shopify theme check` does not make:

  · every section type used by a template or section group exists
  · every saved setting id exists in that section's (or block's) schema
  · select values are valid options, ranges are within bounds and on step
  · block types exist (app blocks need an "@app" block in the schema),
    block limits and max_blocks are respected
  · sections placed in a group are allowed there (enabled_on / disabled_on)
  · settings_data.json only holds settings that settings_schema.json defines
  · every asset, snippet and section the Liquid refers to exists
  · every setting id the Liquid reads is defined

  python3 scripts/validate-theme.py     (exit code 1 on any error)
"""
import glob
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THEME = os.path.join(ROOT, "theme")
SCHEMA_RE = re.compile(r"{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}", re.S)
errors, warnings = [], []


def err(msg):
    errors.append(msg)


def warn(msg):
    warnings.append(msg)


def read(path):
    with open(path, encoding="utf-8") as fh:
        return fh.read()


def load_json(path):
    src = re.sub(r"^\s*/\*.*?\*/", "", read(path), flags=re.S)
    return json.loads(src)


def check_value(where, setting, value):
    t = setting.get("type")
    if t == "select" or t == "radio":
        options = [o["value"] for o in setting.get("options", [])]
        if value not in options:
            err(f"{where}: {setting['id']}={value!r} is not one of {options}")
    elif t == "range":
        if not isinstance(value, (int, float)) or isinstance(value, bool):
            err(f"{where}: {setting['id']}={value!r} should be a number")
            return
        lo, hi, step = setting["min"], setting["max"], setting.get("step", 1)
        if value < lo or value > hi:
            err(f"{where}: {setting['id']}={value} outside {lo}..{hi}")
        else:
            steps = (value - lo) / step
            if abs(steps - round(steps)) > 1e-6:
                err(f"{where}: {setting['id']}={value} is off the step {step}")
    elif t == "checkbox":
        if not isinstance(value, bool):
            err(f"{where}: {setting['id']}={value!r} should be true/false")
    elif t == "number":
        if value is not None and not isinstance(value, (int, float)):
            err(f"{where}: {setting['id']}={value!r} should be a number")


def check_schema(where, settings):
    ids = set()
    for s in settings:
        t = s.get("type")
        if t in ("header", "paragraph"):
            if "content" not in s:
                err(f"{where}: {t} without content")
            continue
        sid = s.get("id")
        if not sid:
            err(f"{where}: setting without id ({s})")
            continue
        if sid in ids:
            err(f"{where}: duplicate setting id {sid}")
        ids.add(sid)
        if "label" not in s:
            err(f"{where}: {sid} has no label")
        if t == "range":
            lo, hi, step = s.get("min"), s.get("max"), s.get("step", 1)
            if lo is None or hi is None:
                err(f"{where}: range {sid} needs min and max")
                continue
            count = (hi - lo) / step
            if count > 100 + 1e-6:
                err(f"{where}: range {sid} has {count:.0f} steps (max 101 values)")
            if "default" not in s:
                err(f"{where}: range {sid} needs a default")
        if t in ("select", "radio") and not s.get("options"):
            err(f"{where}: {sid} has no options")
        if "default" in s:
            check_value(where + " default", s, s["default"])
            check_default(where, s)
        elif t == "font_picker":
            err(f"{where}: font_picker {sid} needs a default")
        if t == "video_url" and not s.get("accept"):
            err(f"{where}: video_url {sid} needs accept")
    return ids


# Setting types Shopify refuses a default for (or restricts it).
NO_DEFAULT = {"image_picker", "collection", "product", "blog", "page", "article",
              "collection_list", "product_list", "video", "metaobject", "metaobject_list"}


def check_default(where, s):
    t, sid, d = s.get("type"), s.get("id"), s["default"]
    if t in NO_DEFAULT:
        err(f"{where}: {t} {sid} cannot have a default")
    elif t == "url" and d not in ("/collections", "/collections/all"):
        err(f"{where}: url {sid} default must be /collections or /collections/all")
    elif t == "link_list" and d not in ("main-menu", "footer"):
        err(f"{where}: link_list {sid} default must be main-menu or footer")
    elif t == "richtext" and d and not re.match(r"\s*<(p|ul|ol|h[1-6])[\s>]", d):
        err(f"{where}: richtext {sid} default must be wrapped in <p>, a list or a heading")
    elif t == "inline_richtext" and re.search(r"<(p|div|ul|ol|h[1-6])[\s>]", str(d)):
        err(f"{where}: inline_richtext {sid} default cannot contain block tags")
    elif t in ("color", "color_background") and t == "color" and d and not re.match(r"^(#[0-9a-fA-F]{3,8}|rgba?\(.*\)|transparent)$", str(d)):
        err(f"{where}: color {sid} default {d!r} is not a color")
    elif t in ("text", "textarea", "html", "liquid") and not isinstance(d, str):
        err(f"{where}: {t} {sid} default must be a string")


def check_names(where, schema):
    """Editor limits Shopify enforces on upload."""
    name = schema.get("name")
    if isinstance(name, str) and len(name) > 25:
        err(f"{where}: name {name!r} is longer than 25 characters")
    if schema.get("enabled_on") and schema.get("disabled_on"):
        err(f"{where}: enabled_on and disabled_on cannot both be set")
    if schema.get("templates") and (schema.get("enabled_on") or schema.get("disabled_on")):
        err(f"{where}: templates cannot be combined with enabled_on / disabled_on")
    if schema.get("max_blocks", 0) > 50:
        err(f"{where}: max_blocks is over 50")
    if schema.get("tag") not in (None, "article", "aside", "div", "footer", "header", "section"):
        err(f"{where}: tag {schema['tag']!r} is not allowed")
    for b in schema.get("blocks", []):
        if isinstance(b.get("name"), str) and len(b["name"]) > 25:
            err(f"{where}: block name {b['name']!r} is longer than 25 characters")
    defs = {x["id"]: x for x in schema.get("settings", []) if "id" in x}
    bdefs = {b["type"]: {x["id"]: x for x in b.get("settings", []) if "id" in x} for b in schema.get("blocks", [])}
    for preset in schema.get("presets", []):
        if len(preset.get("name", "")) > 25:
            err(f"{where}: preset name {preset['name']!r} is longer than 25 characters")
        for sid, value in (preset.get("settings") or {}).items():
            if sid not in defs:
                err(f"{where}: preset sets unknown setting {sid}")
            else:
                check_value(f"{where} preset", defs[sid], value)
        for pb in preset.get("blocks", []):
            for sid, value in (pb.get("settings") or {}).items():
                if sid not in bdefs.get(pb["type"], {}):
                    err(f"{where}: preset block {pb['type']} sets unknown setting {sid}")
                else:
                    check_value(f"{where} preset block {pb['type']}", bdefs[pb["type"]][sid], value)


def main():
    sections = {}
    for path in sorted(glob.glob(os.path.join(THEME, "sections", "*.liquid"))):
        name = os.path.basename(path)[:-7]
        m = SCHEMA_RE.search(read(path))
        schema = json.loads(m.group(1)) if m else None
        sections[name] = schema
        if schema is None:
            continue
        check_schema(f"sections/{name}", schema.get("settings", []))
        check_names(f"sections/{name}", schema)
        types = []
        for b in schema.get("blocks", []):
            types.append(b["type"])
            if b["type"] == "@app":
                continue
            if "name" not in b:
                err(f"sections/{name}: block {b['type']} has no name")
            check_schema(f"sections/{name} block {b['type']}", b.get("settings", []))
        if len(types) != len(set(types)):
            err(f"sections/{name}: duplicate block types")
        for preset in schema.get("presets", []):
            for pb in preset.get("blocks", []):
                if pb["type"] not in types:
                    err(f"sections/{name}: preset block type {pb['type']} is not defined")
        if schema.get("presets") and (schema.get("enabled_on") or {}).get("groups") == []:
            err(f"sections/{name}: presets with empty enabled_on")

    def check_instance(where, key, inst, group_type=None):
        stype = inst.get("type")
        if stype not in sections:
            err(f"{where}: section type {stype!r} does not exist")
            return
        schema = sections[stype]
        if schema is None:
            if inst.get("settings") or inst.get("blocks"):
                err(f"{where}/{key}: {stype} has no schema but the template saves settings")
            return
        if group_type:
            enabled = (schema.get("enabled_on") or {}).get("groups")
            disabled = (schema.get("disabled_on") or {}).get("groups") or []
            if enabled is not None and group_type not in enabled and "*" not in enabled:
                err(f"{where}/{key}: {stype} is not enabled in the {group_type} group")
            if group_type in disabled or "*" in disabled:
                err(f"{where}/{key}: {stype} is disabled in the {group_type} group")
        defs = {s["id"]: s for s in schema.get("settings", []) if "id" in s}
        for sid, value in (inst.get("settings") or {}).items():
            if sid not in defs:
                err(f"{where}/{key} ({stype}): unknown setting {sid}")
            else:
                check_value(f"{where}/{key} ({stype})", defs[sid], value)
        bdefs = {b["type"]: b for b in schema.get("blocks", [])}
        counts = {}
        blocks = inst.get("blocks") or {}
        order = inst.get("block_order") or []
        if sorted(order) != sorted(blocks.keys()):
            err(f"{where}/{key}: block_order does not match blocks")
        for bid, block in blocks.items():
            btype = block["type"]
            if btype.startswith("shopify://apps/"):
                if "@app" not in bdefs:
                    err(f"{where}/{key} ({stype}): app block but the section has no @app block")
                continue
            if btype not in bdefs:
                err(f"{where}/{key} ({stype}): unknown block type {btype}")
                continue
            counts[btype] = counts.get(btype, 0) + 1
            sdefs = {s["id"]: s for s in bdefs[btype].get("settings", []) if "id" in s}
            for sid, value in (block.get("settings") or {}).items():
                if sid not in sdefs:
                    err(f"{where}/{key} ({stype}) block {btype}: unknown setting {sid}")
                else:
                    check_value(f"{where}/{key} ({stype}) block {btype}", sdefs[sid], value)
        for btype, n in counts.items():
            limit = bdefs[btype].get("limit")
            if limit and n > limit:
                err(f"{where}/{key} ({stype}): {n} {btype} blocks, limit {limit}")
        if schema.get("max_blocks") and len(blocks) > schema["max_blocks"]:
            err(f"{where}/{key} ({stype}): {len(blocks)} blocks, max_blocks {schema['max_blocks']}")

    json_files = sorted(glob.glob(os.path.join(THEME, "templates", "**", "*.json"), recursive=True))
    json_files += sorted(glob.glob(os.path.join(THEME, "sections", "*.json")))
    for path in json_files:
        rel = os.path.relpath(path, THEME)
        data = load_json(path)
        group_type = data.get("type") if rel.startswith("sections") else None
        if "parent" in data:
            parent = os.path.join(os.path.dirname(path), data["parent"])
            if not os.path.exists(parent):
                err(f"{rel}: parent {data['parent']} does not exist")
            else:
                group_type = load_json(parent).get("type") if rel.startswith("sections") else None
        else:
            order = data.get("order", [])
            if sorted(order) != sorted(data.get("sections", {}).keys()):
                err(f"{rel}: order does not match sections")
        if data.get("layout") not in (None, False) and not os.path.exists(os.path.join(THEME, "layout", f"{data['layout']}.liquid")):
            err(f"{rel}: layout {data['layout']} does not exist")
        if len(data.get("sections", {})) > 25:
            err(f"{rel}: {len(data['sections'])} sections (Shopify allows 25 per template)")
        for key, inst in data.get("sections", {}).items():
            if len(inst.get("blocks") or {}) > 50:
                err(f"{rel}/{key}: {len(inst['blocks'])} blocks (Shopify allows 50 per section)")
            check_instance(rel, key, inst, group_type)

    # ---- theme settings ---------------------------------------------------
    schema = load_json(os.path.join(THEME, "config", "settings_schema.json"))
    gdefs = {}
    for group in schema:
        if group.get("name") == "theme_info":
            for key in ("theme_name", "theme_version", "theme_author", "theme_documentation_url"):
                if not group.get(key):
                    err(f"settings_schema: theme_info.{key} missing")
            continue
        ids = check_schema(f"settings_schema [{group.get('name')}]", group.get("settings", []))
        for s in group.get("settings", []):
            if "id" in s:
                if s["id"] in gdefs:
                    err(f"settings_schema: duplicate id {s['id']}")
                gdefs[s["id"]] = s
    data = load_json(os.path.join(THEME, "config", "settings_data.json"))["current"]
    for key, value in data.items():
        if key in ("sections", "blocks", "content_for_index"):
            continue
        if key not in gdefs:
            err(f"settings_data: unknown setting {key}")
        else:
            check_value("settings_data", gdefs[key], value)
    for key, inst in (data.get("sections") or {}).items():
        check_instance("settings_data", key, inst)

    # ---- references in Liquid --------------------------------------------
    liquid = glob.glob(os.path.join(THEME, "**", "*.liquid"), recursive=True)
    snippets = {os.path.basename(p)[:-7] for p in glob.glob(os.path.join(THEME, "snippets", "*.liquid"))}
    assets = set(os.listdir(os.path.join(THEME, "assets"))) if os.path.isdir(os.path.join(THEME, "assets")) else set()
    used_global = set()
    for path in liquid:
        rel = os.path.relpath(path, THEME)
        src = read(path)
        body = SCHEMA_RE.sub("", src)
        for name in re.findall(r"{%-?\s*(?:render|include)\s+'([^']+)'", body):
            if name not in snippets:
                err(f"{rel}: snippet {name!r} does not exist")
        for name in re.findall(r"{%-?\s*section\s+'([^']+)'", body):
            if name not in sections:
                err(f"{rel}: section {name!r} does not exist")
        for name in re.findall(r"{%-?\s*sections\s+'([^']+)'", body):
            if not os.path.exists(os.path.join(THEME, "sections", name + ".json")):
                err(f"{rel}: section group {name!r} does not exist")
        for name in re.findall(r"'([^']+)'\s*\|\s*asset_(?:url|img_url)", body):
            if assets and name not in assets:
                err(f"{rel}: asset {name!r} does not exist")
        used_global.update(re.findall(r"(?<![\w.])settings\.([a-z_0-9]+)", body))
        if rel.startswith("sections") and "{{ content_for_header }}" in body:
            err(f"{rel}: content_for_header belongs in a layout")
    for sid in sorted(used_global - set(gdefs)):
        err(f"Liquid reads settings.{sid} but settings_schema.json does not define it")
    for sid in sorted(set(gdefs) - used_global):
        dynamic = re.match(r"^(custom_social_(icon|link)_\d|social_[a-z]+_link)$", sid)
        if not dynamic:
            warn(f"settings_schema: {sid} is defined but no Liquid reads it")

    for layout in ("theme", "password"):
        src = read(os.path.join(THEME, "layout", f"{layout}.liquid"))
        for needle in ("{{ content_for_header }}", "{{ content_for_layout }}"):
            if needle not in src:
                err(f"layout/{layout}.liquid: missing {needle}")

    for w in warnings:
        print("warning:", w)
    for e in errors:
        print("ERROR:", e)
    print(f"{len(errors)} errors, {len(warnings)} warnings — "
          f"{len(sections)} sections, {len(json_files)} templates/groups checked.")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
