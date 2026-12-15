#!/usr/bin/env python3
"""
Port the editor controls ({% schema %}) of the live August theme into the
7.0 theme, section by section.

Why a script: the live store's templates (templates/*.json, section groups)
store every merchant choice against section *types* and setting *ids*. To keep
all of that content — and every control staff already know — the new sections
keep the same type names and the same setting ids. The Liquid, CSS and JS that
render them are new (August design); only the control definitions carry over.

  python3 scripts/port-live-schemas.py [path/to/live/theme/export]

For every theme/sections/<name>.liquid that also exists in the export, the
script reads the export's schema, applies the adjustments in
scripts/schema-patches.json, and writes it as the section's {% schema %} block
(replacing whatever block is there). Run it again any time: it is idempotent.

Without the export on disk the script does nothing — the schemas already in
theme/sections stay as they are.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THEME = os.path.join(ROOT, "theme")
DEFAULT_EXPORT = os.path.expanduser(
    "~/Downloads/theme_export__august-shop-com-august-shop-main__02DEC2026-0336pm"
)
PATCHES = os.path.join(ROOT, "scripts", "schema-patches.json")

SCHEMA_RE = re.compile(r"{%-?\s*schema\s*-?%}(.*?){%-?\s*endschema\s*-?%}", re.S)


def tolerant_json(text):
    """json.loads that forgives trailing commas (a few live schemas have them)."""
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        out, in_str, esc = [], False, False
        for ch in text:
            if in_str:
                out.append(ch)
                if esc:
                    esc = False
                elif ch == "\\":
                    esc = True
                elif ch == '"':
                    in_str = False
                continue
            if ch == '"':
                in_str = True
            out.append(ch)
        cleaned = re.sub(r",(\s*[}\]])", r"\1", "".join(out))
        # The regex above could touch a string only if it held ",}" / ",]"
        # which no schema label does; verify by parsing.
        return json.loads(cleaned)


def read_schema(path):
    with open(path, encoding="utf-8") as fh:
        src = fh.read()
    m = SCHEMA_RE.search(src)
    if not m:
        return None
    return tolerant_json(m.group(1))


def apply_patch(schema, patch):
    for key, value in patch.get("set", {}).items():
        schema[key] = value
    for key in patch.get("unset", []):
        schema.pop(key, None)

    settings = schema.setdefault("settings", [])
    drop = set(patch.get("remove_settings", []))
    if drop:
        settings[:] = [s for s in settings if s.get("id") not in drop]
    for sid, changes in patch.get("update_settings", {}).items():
        for s in settings:
            if s.get("id") == sid:
                s.update(changes)
    # Insert before a given id ("before": "width") or append.
    for group in patch.get("add_settings", []):
        before = group.get("before")
        items = group["settings"]
        idx = next((i for i, s in enumerate(settings) if s.get("id") == before), None)
        if before and idx is not None:
            # keep a preceding header / paragraph with the setting it introduces
            while idx > 0 and settings[idx - 1].get("type") in ("header", "paragraph"):
                idx -= 1
            settings[idx:idx] = items
        else:
            settings.extend(items)
    if patch.get("prepend_settings"):
        settings[0:0] = patch["prepend_settings"]

    blocks = schema.get("blocks", [])
    drop_blocks = set(patch.get("remove_blocks", []))
    if drop_blocks:
        blocks = [b for b in blocks if b.get("type") not in drop_blocks]
    for btype, changes in patch.get("update_blocks", {}).items():
        for b in blocks:
            if b.get("type") == btype:
                for sid, ch in changes.get("update_settings", {}).items():
                    for s in b.get("settings", []):
                        if s.get("id") == sid:
                            s.update(ch)
                b.setdefault("settings", []).extend(changes.get("add_settings", []))
                for k, v in changes.get("set", {}).items():
                    b[k] = v
    blocks.extend(patch.get("add_blocks", []))
    if blocks:
        schema["blocks"] = blocks
    elif "blocks" in schema:
        del schema["blocks"]
    return schema


def clean(schema):
    """Small normalisations so `shopify theme check` is happy."""
    # Empty-string defaults on resource pickers are invalid.
    def fix_settings(settings):
        for s in settings:
            if s.get("type") in (
                "collection", "product", "blog", "page", "article", "link_list",
                "image_picker", "video", "collection_list", "product_list", "url",
                "font_picker",
            ) and s.get("default", None) in ("", None) and "default" in s:
                del s["default"]
    fix_settings(schema.get("settings", []))
    for b in schema.get("blocks", []):
        fix_settings(b.get("settings", []))
    return schema


def write_schema(path, schema):
    with open(path, encoding="utf-8") as fh:
        src = fh.read()
    src = SCHEMA_RE.sub("", src).rstrip() + "\n"
    block = "\n{% schema %}\n" + json.dumps(schema, indent=2, ensure_ascii=False) + "\n{% endschema %}\n"
    with open(path, "w", encoding="utf-8") as fh:
        fh.write(src + block)


def main():
    export = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_EXPORT
    live_sections = os.path.join(export, "sections")
    if not os.path.isdir(live_sections):
        print(f"No live export at {export} — leaving schemas untouched.")
        return 0

    with open(PATCHES, encoding="utf-8") as fh:
        patches = json.load(fh)

    ported, skipped = [], []
    for name in sorted(os.listdir(os.path.join(THEME, "sections"))):
        if not name.endswith(".liquid"):
            continue
        key = name[:-7]
        live = os.path.join(live_sections, name)
        if not os.path.exists(live):
            continue  # August-only section, owns its schema
        schema = read_schema(live)
        if schema is None:
            skipped.append(key)
            continue
        schema = clean(apply_patch(schema, patches.get(key, {})))
        write_schema(os.path.join(THEME, "sections", name), schema)
        ported.append(key)

    # Sections the live theme ships without controls (sign in, create account)
    # keep none: drop the empty placeholder block.
    for key in skipped:
        path = os.path.join(THEME, "sections", key + ".liquid")
        with open(path, encoding="utf-8") as fh:
            src = fh.read()
        m = SCHEMA_RE.search(src)
        if m and m.group(1).strip() in ("", "{}"):
            with open(path, "w", encoding="utf-8") as fh:
                fh.write(SCHEMA_RE.sub("", src).rstrip() + "\n")

    print(f"Ported {len(ported)} schemas from the live export.")
    if skipped:
        print("No schema in export for: " + ", ".join(skipped))
    return 0


if __name__ == "__main__":
    sys.exit(main())
