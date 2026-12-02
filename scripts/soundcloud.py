#!/usr/bin/env python3
"""SoundCloud → August mixes, from the account's official RSS feed.

SoundCloud publishes https://feeds.soundcloud.com/users/soundcloud:users:
<id>/sounds.rss for every profile (latest ~20 tracks, newest first, with
the track id in the <guid>, artwork and permalink). No API key, client_id
or OAuth token is needed — unlike the v2 API — so the prototype server
(and the Railway deploy, which runs the same server) can poll it and the
site picks up new releases on its own. Browsers cannot fetch the feed
directly (no CORS), hence this server-side step; the Cloudflare Worker in
cloudflare/soundcloud-feed/ serves the same shape for the Shopify theme.

    python3 scripts/soundcloud.py check   # print the parsed mix feed

Only numbered series tracks become mixes (AUGUST AUX :: 088 …, AUX NIGHT
005: …) — the mix archive is keyed by episode number, so unnumbered
one-offs on the account are skipped.
"""
import html
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from email.utils import parsedate_to_datetime

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, ROOT)
try:
    from storefront import load_env  # reuses the repo .env reader
    _ENV = load_env()
except Exception:  # pragma: no cover — feed defaults work without .env
    _ENV = dict(os.environ)

USER_ID = (_ENV.get("SOUNDCLOUD_USER_ID") or "359694089").strip()  # soundcloud.com/augustshop
FEED_URL = (_ENV.get("SOUNDCLOUD_FEED_URL") or
            f"https://feeds.soundcloud.com/users/soundcloud:users:{USER_ID}/sounds.rss").strip()
UA = "AugustPrototype/1.0 (soundcloud feed)"
ITUNES = {"it": "http://www.itunes.com/dtds/podcast-1.0.dtd"}

KEEP_UPPER = {"AUX", "DJ", "B2B", "EP", "UK"}


def _smart_case(text):
    """Title-case shouted SoundCloud titles; leave real mixed case alone."""
    text = re.sub(r"\s+", " ", (text or "")).strip()
    if not text:
        return text
    alpha = [c for c in text if c.isalpha()]
    if not alpha or sum(c.isupper() for c in alpha) / len(alpha) < 0.6:
        return text
    out = []
    for word in text.split(" "):
        if word.strip("[]()") in KEEP_UPPER:
            out.append(word.upper())
        elif "/" in word and word == word.upper():
            out.append("/".join(w.capitalize() for w in word.split("/")))
        elif word == word.upper() and any(c.isalpha() for c in word):
            out.append(word.capitalize())
        else:
            out.append(word)
    return " ".join(out)


def _genre(raw):
    raw = re.sub(r"\s+", " ", (raw or "")).strip()
    if not raw:
        return ""
    if raw == raw.upper():
        raw = "/".join(part.strip().capitalize() for part in raw.split("/"))
    return raw


def parse_title(raw_title):
    """→ (series, no, name, genre) or None when the track has no number.

    Mirrors theme/snippets/mix-meta.liquid: live titles look like
    "AUGUST AUX :: 078 TRANQUILITY JORDAN MIX [TECHNO]"; the newer series
    is "AUX NIGHT 005: DE'J-RA & KEYLIME".
    """
    title = html.unescape(raw_title or "").strip()
    genre = ""
    if "[" in title and "]" in title:
        genre = _genre(title.split("[", 1)[1].split("]", 1)[0])
        title = title.split("[", 1)[0].strip()

    m = re.match(r"AUX\s+NIGHT\s+(\d{1,3})\s*[:\-–]?\s*(.*)$", title, re.I)
    if m:
        return "AUX Night", m.group(1).zfill(3), _smart_case(m.group(2) or title), genre

    tail = re.sub(r"^AUGUST\s+AUX\s*::\s*", "", title, flags=re.I)
    m = re.match(r"(\d{1,3})\b\s*(.*)$", tail)
    if m:
        return "AUX", m.group(1).zfill(3), _smart_case(m.group(2) or tail), genre
    return None


def _date(raw):
    try:
        d = parsedate_to_datetime(raw)
        return f"{d.strftime('%b')} {d.day}, {d.year}"
    except Exception:
        return ""


def parse_feed(xml_bytes):
    root = ET.fromstring(xml_bytes)
    channel = root.find("channel")
    mixes = []
    for item in channel.findall("item") if channel is not None else []:
        guid = item.findtext("guid") or ""
        m = re.search(r"tracks/(\d+)", guid)
        if not m:
            continue
        parsed = parse_title(item.findtext("title") or "")
        if not parsed:
            continue  # unnumbered one-off — not part of a mix series
        series, no, name, genre = parsed
        image = item.find("it:image", ITUNES)
        art = (image.get("href") if image is not None else "") or ""
        art = art.replace("-t3000x3000", "-t500x500")  # tiles don't need 3000px
        date = _date(item.findtext("pubDate") or "")
        mixes.append({
            "no": no,
            "series": series,
            "name": name or item.findtext("title"),
            "genre": genre,
            "art": art,
            "src": "",
            "soundcloud": m.group(1),
            "scUrl": item.findtext("link") or "",
            "date": date,
            "body": f"{name} — a new August {series} release ({date}). Via SoundCloud.",
        })
    return mixes


def fetch_mixes(timeout=15):
    req = urllib.request.Request(FEED_URL, headers={"User-Agent": UA, "Accept": "application/rss+xml"})
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return parse_feed(res.read())


if __name__ == "__main__":
    if (sys.argv[1] if len(sys.argv) > 1 else "check") != "check":
        print(__doc__)
        sys.exit(1)
    try:
        mixes = fetch_mixes()
    except Exception as exc:
        print(f"✗ SoundCloud feed failed: {exc}")
        sys.exit(1)
    print(f"✓ {FEED_URL}\n  {len(mixes)} numbered mixes (newest first):")
    for mix in mixes:
        print(f"  {mix['series']} {mix['no']}  {mix['name']}  [{mix['genre']}]  sc:{mix['soundcloud']}  {mix['date']}")
    print("\nJSON shape the site consumes (window.AugustSoundcloudMixes):")
    print(json.dumps(mixes[:1], indent=1, ensure_ascii=False))
