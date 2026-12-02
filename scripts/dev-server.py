#!/usr/bin/env python3
"""August dev server — static files + a thin Shopify proxy.

Browsers cannot call august-shop.com from localhost (CORS), so /api/*
forwards search and product lookups to the live store. The catalog is
cached from products.json so full-text search can return more than the
10-item Shopify suggest cap.
"""
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import storefront  # noqa: E402  (reads .env; optional)
import soundcloud  # noqa: E402  (SoundCloud RSS → mixes; no credentials)


SHOP = "https://august-shop.com"
UA = "AugustPrototype/1.0 (local search proxy)"
HTML_TAG = re.compile(r"<[^>]+>")
CACHE_LOCK = threading.Lock()
PRODUCTS = []
PRODUCTS_BY_HANDLE = {}
CACHE_READY = False
CACHE_EVENT = threading.Event()
LIVE_CATALOG = []


def shop_get(path_qs, timeout=12):
    req = urllib.request.Request(
        SHOP + path_qs,
        headers={"User-Agent": UA, "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return json.loads(res.read().decode("utf-8"))


def strip_html(s):
    if not s:
        return ""
    return re.sub(r"\s+", " ", HTML_TAG.sub(" ", s)).strip()


def tags_of(p):
    tags = p.get("tags") or []
    if isinstance(tags, str):
        return [t.strip() for t in tags.split(",") if t.strip()]
    return list(tags)


def img_src(url):
    if not url:
        return ""
    if url.startswith("//"):
        return "https:" + url
    return url


def infer_dept(tags, title=""):
    blob = " ".join(tags + [title]).lower()
    if "women" in blob:
        return "women"
    if "men" in blob:
        return "men"
    return "unisex"


def infer_cat(tags, ptype=""):
    blob = " ".join(tags + [ptype]).lower()
    if re.search(r"sneaker|footwear|shoe|boot|sandal|slipper", blob):
        return "shoes"
    if re.search(r"hat|bag|wallet|sock|jewel|accessori", blob):
        return "accessories"
    return "apparel"


def sizes_from(p):
    for opt in p.get("options") or []:
        if str(opt.get("name") or "").lower() == "size":
            return list(opt.get("values") or [])
    return []


def normalize_catalog(p):
    tags = tags_of(p)
    images = [img_src(i.get("src")) for i in (p.get("images") or []) if i.get("src")]
    variants = p.get("variants") or []
    price = 0.0
    compare = None
    if variants:
        try:
            price = float(variants[0].get("price") or 0)
        except (TypeError, ValueError):
            price = 0.0
        raw = variants[0].get("compare_at_price")
        try:
            compare = float(raw) if raw else None
        except (TypeError, ValueError):
            compare = None
    handle = p.get("handle") or ""
    title = p.get("title") or ""
    return {
        "id": "h:" + handle,
        "handle": handle,
        "title": title,
        "brand": p.get("vendor") or "",
        "price": price,
        "compare": compare if compare and compare > price else None,
        "sale": bool((compare and compare > price) or "Sale" in tags),
        "img": images[0] if images else "",
        "images": images,
        "tags": tags,
        "type": p.get("product_type") or "",
        "dept": infer_dept(tags, title),
        "cat": infer_cat(tags, p.get("product_type") or ""),
        "body": strip_html(p.get("body_html") or ""),
        "sizes": sizes_from(p),
    }


def normalize_suggest(p):
    tags = tags_of(p)
    handle = p.get("handle") or ""
    title = p.get("title") or ""
    try:
        price = float(p.get("price") or 0)
    except (TypeError, ValueError):
        price = 0.0
    try:
        compare = float(p.get("compare_at_price_max") or 0)
    except (TypeError, ValueError):
        compare = 0.0
    img = img_src(p.get("image") or (p.get("featured_image") or {}).get("url"))
    return {
        "id": "h:" + handle,
        "handle": handle,
        "title": title,
        "brand": p.get("vendor") or "",
        "price": price,
        "compare": compare if compare > price else None,
        "sale": bool(compare > price or "Sale" in tags),
        "img": img,
        "images": [img] if img else [],
        "tags": tags,
        "type": p.get("type") or "",
        "dept": infer_dept(tags, title),
        "cat": infer_cat(tags, p.get("type") or ""),
        "body": strip_html(p.get("body") or ""),
        "sizes": [],
    }


def normalize_ajax(p):
    handle = p.get("handle") or ""
    title = p.get("title") or ""
    tags = tags_of(p)
    images = [img_src(src) for src in (p.get("images") or [])]
    feat = img_src(p.get("featured_image") or "")
    if feat and feat not in images:
        images.insert(0, feat)
    price = float(p.get("price") or 0) / 100.0
    raw_c = p.get("compare_at_price")
    compare = float(raw_c) / 100.0 if raw_c else None
    return {
        "id": "h:" + handle,
        "handle": handle,
        "title": title,
        "brand": p.get("vendor") or "",
        "price": price,
        "compare": compare if compare and compare > price else None,
        "sale": bool((compare and compare > price) or "Sale" in tags),
        "img": images[0] if images else "",
        "images": images,
        "tags": tags,
        "type": p.get("type") or "",
        "dept": infer_dept(tags, title),
        "cat": infer_cat(tags, p.get("type") or ""),
        "body": strip_html(p.get("description") or ""),
        "sizes": sizes_from(p),
    }


def haystack(p):
    return " ".join(
        [
            p.get("title") or "",
            p.get("brand") or "",
            p.get("type") or "",
            p.get("handle") or "",
            " ".join(p.get("tags") or []),
            p.get("body") or "",
        ]
    ).lower()


def score_product(p, q, tokens):
    hay = haystack(p)
    title = (p.get("title") or "").lower()
    brand = (p.get("brand") or "").lower()
    score = 0
    if q and q in hay:
        score += 12
    if q and q in title:
        score += 16
    if q and q in brand:
        score += 10
    for t in tokens:
        if t in title:
            score += 6
        elif t in brand:
            score += 4
        elif t in hay:
            score += 2
    return score


def brand_key(name):
    return re.sub(r"[^a-z0-9]+", "", (name or "").lower())


def filter_brand(brand, limit):
    key = brand_key(brand)
    if not key:
        return []
    out = []
    with CACHE_LOCK:
        pool = list(PRODUCTS)
    for p in pool:
        if brand_key(p.get("brand")) == key:
            out.append(p)
            if len(out) >= limit:
                break
    return out


def collection_products(handle, limit):
    handle = re.sub(r"[^a-z0-9-]+", "", (handle or "").lower())
    if not handle:
        return []
    try:
        data = shop_get(
            "/collections/%s/products.json?limit=%s" % (urllib.parse.quote(handle), min(250, limit)),
            timeout=12,
        )
        return [normalize_catalog(p) for p in (data.get("products") or [])]
    except Exception as exc:
        sys.stderr.write("collection %s failed: %s\n" % (handle, exc))
        return []


def search_cache(q, limit):
    tokens = [t for t in re.split(r"\s+", q) if t]
    scored = []
    with CACHE_LOCK:
        pool = list(PRODUCTS)
    for p in pool:
        s = score_product(p, q, tokens)
        if s > 0:
            scored.append((s, p))
    scored.sort(key=lambda x: -x[0])
    return [p for _, p in scored[:limit]]


def merge_results(primary, extra, limit):
    out = []
    seen = set()
    for p in primary + extra:
        handle = p.get("handle")
        if not handle or handle in seen:
            continue
        if not p.get("img") and handle in PRODUCTS_BY_HANDLE:
            cached = PRODUCTS_BY_HANDLE[handle]
            if cached.get("img"):
                p = dict(p)
                p["img"] = cached["img"]
                p["images"] = cached.get("images") or p.get("images") or []
        seen.add(handle)
        out.append(p)
        if len(out) >= limit:
            break
    return out


FULL_CATALOG_LOADED = False
SC_MIXES = []
SC_FETCHED_AT = 0.0
SC_TTL = int(os.environ.get("SOUNDCLOUD_CACHE_SECONDS") or 900)


def soundcloud_mixes():
    """Latest SoundCloud releases, cached. New tracks appear on their own;
    a failed poll serves the last good fetch (or an empty list)."""
    global SC_FETCHED_AT
    if SC_MIXES and time.time() - SC_FETCHED_AT < SC_TTL:
        return SC_MIXES
    try:
        fresh = soundcloud.fetch_mixes()
        SC_MIXES[:] = fresh
        SC_FETCHED_AT = time.time()
        sys.stderr.write("soundcloud: %s mixes from the account feed\n" % len(fresh))
    except Exception as exc:
        sys.stderr.write("soundcloud feed failed (%s) — serving %s cached\n" % (exc, len(SC_MIXES)))
        if not SC_MIXES:
            return []
    return SC_MIXES


MENU = None  # live main-menu (Storefront) → /api/menu.js
MENU_EVENT = threading.Event()


def refresh_menu():
    """Pull the store's `main-menu` so the prototype nav matches the live site."""
    global MENU
    if not storefront.configured():
        MENU_EVENT.set()
        return
    try:
        MENU = storefront.menu(os.environ.get("SHOPIFY_MAIN_MENU", "main-menu"))
        sys.stderr.write("storefront: menu %s → %s top-level items\n" % (MENU and MENU["handle"], len(MENU["items"]) if MENU else 0))
    except storefront.StorefrontError as exc:
        sys.stderr.write("storefront menu failed (%s) — prototype keeps its static nav\n" % exc)
    finally:
        MENU_EVENT.set()


def refresh_from_storefront():
    """Real catalog + availability via the Storefront API (.env / Railway vars).

    Two passes so the prototype never waits on the whole store (7k+ products,
    ~70s): first the newest in-stock products (what the UI renders — ready in
    a few seconds), then, once per process, the full catalog for search /
    product lookups. Periodic refreshes only redo the fast pass.
    """
    global CACHE_READY, FULL_CATALOG_LOADED
    try:
        fetched = storefront.products(limit=storefront.PROTOTYPE_LIMIT + 100, query="available_for_sale:true")
    except storefront.StorefrontError as exc:
        sys.stderr.write("storefront catalog failed (%s) — falling back to products.json\n" % exc)
        return False
    # The Headless channel also sees products staged for upcoming drops
    # (in stock, no photos yet, not published to the Online Store). Skip
    # anything without an image so the prototype only shows shoppable items.
    live = [p for p in fetched if p.get("img")][: storefront.PROTOTYPE_LIMIT]
    skipped = len(fetched) - len([p for p in fetched if p.get("img")])
    with CACHE_LOCK:
        LIVE_CATALOG[:] = live
        for p in live:
            PRODUCTS_BY_HANDLE[p["handle"]] = p
        if not PRODUCTS:
            PRODUCTS[:] = live
        CACHE_READY = True
    CACHE_EVENT.set()
    sys.stderr.write("storefront: prototype catalog = %s newest in stock (%s unreleased, no image, skipped)\n" % (len(live), skipped))

    if FULL_CATALOG_LOADED or os.environ.get("CATALOG_FULL", "1") == "0":
        return True
    try:
        collected = storefront.products()
    except storefront.StorefrontError as exc:
        sys.stderr.write("storefront full catalog failed (%s) — keeping the in-stock set\n" % exc)
        return True
    with CACHE_LOCK:
        PRODUCTS[:] = collected
        PRODUCTS_BY_HANDLE.clear()
        PRODUCTS_BY_HANDLE.update({p["handle"]: p for p in collected})
        FULL_CATALOG_LOADED = True
    sys.stderr.write("storefront: cached %s products for search / lookups\n" % len(collected))
    return True


def refresh_catalog():
    global CACHE_READY
    if storefront.configured() and refresh_from_storefront():
        return
    page = 1
    collected = []
    while page <= 10:
        try:
            data = shop_get(f"/products.json?limit=250&page={page}", timeout=20)
        except Exception as exc:
            sys.stderr.write("catalog page %s failed: %s\n" % (page, exc))
            break
        batch = data.get("products") or []
        if not batch:
            break
        collected.extend(normalize_catalog(p) for p in batch)
        page += 1
        time.sleep(0.05)
    by_handle = {p["handle"]: p for p in collected if p.get("handle")}
    with CACHE_LOCK:
        PRODUCTS[:] = collected
        PRODUCTS_BY_HANDLE.clear()
        PRODUCTS_BY_HANDLE.update(by_handle)
        CACHE_READY = True
    CACHE_EVENT.set()
    sys.stderr.write("cached %s products from august-shop.com\n" % len(collected))


# Never serve secrets or tooling: .env, .git, data/ (Storefront snapshots), etc.
BLOCKED_DIRS = {"scripts", "data", "node_modules", "dist"}


def is_blocked(url_path):
    parts = [p for p in urllib.parse.unquote(url_path).replace("\\", "/").split("/") if p]
    if any(p.startswith(".") for p in parts):
        return True
    return bool(parts) and parts[0] in BLOCKED_DIRS


class NoCacheHandler(SimpleHTTPRequestHandler):
    def send_head(self):
        if is_blocked(urllib.parse.urlparse(self.path).path):
            self.send_error(404)
            return None
        return super().send_head()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))

    def _json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _js(self, source):
        body = source.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/menu.js":
            # Loaded before js/main.js: the live main-menu drives the nav
            # (desktop links, morph menu panels, mobile menu). Without the
            # Storefront API the prototype keeps its static nav.
            if not storefront.configured():
                self._js("/* Storefront API not configured (.env) — static nav */\n")
                return
            MENU_EVENT.wait(timeout=10)
            if not MENU:
                self._js("/* live menu not available — static nav */\n")
                return
            self._js("window.AugustLiveMenu = %s;\n" % json.dumps(MENU, ensure_ascii=False))
            return
        if parsed.path in ("/api/soundcloud.js", "/api/soundcloud.json"):
            # Loaded before js/auxdata.js: new SoundCloud releases merge
            # into the mix archive automatically (see auxdata.js).
            mixes = soundcloud_mixes()
            if parsed.path.endswith(".json"):
                self._json({"mixes": mixes, "source": soundcloud.FEED_URL})
            else:
                self._js("window.AugustSoundcloudMixes = %s;\n" % json.dumps(mixes, ensure_ascii=False))
            return
        if parsed.path == "/api/catalog.js":
            # Loaded before js/catalog.js: swaps the sample catalog for the
            # real shop when the Storefront API is configured.
            if not storefront.configured():
                self._js("/* Storefront API not configured (.env) — using the sample catalog */\n")
                return
            CACHE_EVENT.wait(timeout=20)
            with CACHE_LOCK:
                live = list(LIVE_CATALOG)
            if not live:
                self._js("/* Storefront catalog not ready — using the sample catalog */\n")
                return
            self._js("window.AugustLiveCatalog = %s;\n" % json.dumps(live, ensure_ascii=False))
            return
        if parsed.path == "/api/search":
            qs = urllib.parse.parse_qs(parsed.query)
            q = (qs.get("q") or [""])[0].strip()
            brand = (qs.get("brand") or [""])[0].strip()
            try:
                limit = max(1, min(48, int((qs.get("limit") or ["24"])[0])))
            except ValueError:
                limit = 24
            collection = (qs.get("collection") or [""])[0].strip().lower()
            if collection:
                collection = re.sub(r"[^a-z0-9-]+", "", collection)
                title = collection.replace("-", " ").title()
                items = None
                if storefront.configured():
                    try:
                        # over-fetch: unreleased (image-less) products are dropped below
                        found = storefront.collection_products(collection, min(250, limit * 3))
                        if found:
                            title = found["title"]
                            items = [p for p in found["products"] if p.get("img")]
                    except storefront.StorefrontError as exc:
                        sys.stderr.write("storefront collection %s failed: %s\n" % (collection, exc))
                if items is None:
                    items = collection_products(collection, limit)
                self._json({"collection": collection, "title": title, "products": items[:limit], "cached": CACHE_READY})
                return
            if brand:
                coll = collection_products(
                    re.sub(r"[^a-z0-9]+", "-", brand.lower()).strip("-"), limit
                )
                cached = filter_brand(brand, limit)
                self._json(
                    {
                        "q": q,
                        "brand": brand,
                        "products": merge_results(coll, cached, limit),
                        "cached": CACHE_READY,
                    }
                )
                return
            if len(q) < 2:
                self._json({"products": [], "q": q})
                return
            suggested = []
            try:
                params = urllib.parse.urlencode(
                    {
                        "q": q,
                        "resources[type]": "product",
                        "resources[limit]": "10",
                    }
                )
                data = shop_get("/search/suggest.json?" + params)
                raw = (
                    ((data.get("resources") or {}).get("results") or {}).get("products")
                    or []
                )
                suggested = [normalize_suggest(p) for p in raw]
            except Exception as exc:
                sys.stderr.write("suggest failed: %s\n" % exc)
            extra = search_cache(q.lower(), limit)
            self._json(
                {
                    "q": q,
                    "products": merge_results(suggested, extra, limit),
                    "cached": CACHE_READY,
                }
            )
            return

        if parsed.path == "/api/product":
            qs = urllib.parse.parse_qs(parsed.query)
            handle = (qs.get("handle") or [""])[0].strip()
            if not handle or not re.match(r"^[a-z0-9-]+$", handle):
                self._json({"error": "bad handle"}, 400)
                return
            if storefront.configured():
                try:
                    found = storefront.product(handle)
                    if found:
                        self._json({"product": found})
                        return
                except storefront.StorefrontError as exc:
                    sys.stderr.write("storefront product failed: %s\n" % exc)
            try:
                raw = shop_get("/products/%s.js" % urllib.parse.quote(handle))
                self._json({"product": normalize_ajax(raw)})
            except urllib.error.HTTPError as exc:
                cached = PRODUCTS_BY_HANDLE.get(handle)
                if cached:
                    self._json({"product": cached})
                else:
                    self._json({"error": "not found"}, exc.code if exc.code in (404, 410) else 502)
            except Exception as exc:
                cached = PRODUCTS_BY_HANDLE.get(handle)
                if cached:
                    self._json({"product": cached})
                else:
                    self._json({"error": str(exc)}, 502)
            return

        super().do_GET()


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    os.chdir(os.path.join(os.path.dirname(__file__), ".."))
    # Catalog: fetched once at boot; on a long-running deploy (Railway) set
    # CATALOG_REFRESH_SECONDS so stock / new arrivals stay current.
    refresh_every = int(os.environ.get("CATALOG_REFRESH_SECONDS") or 0)

    def refresh_loop():
        while True:
            try:
                refresh_catalog()
            except Exception as exc:  # never let the refresher die
                sys.stderr.write("catalog refresh failed: %s\n" % exc)
                CACHE_EVENT.set()
            if refresh_every <= 0:
                return
            time.sleep(refresh_every)

    threading.Thread(target=refresh_menu, daemon=True).start()
    threading.Thread(target=refresh_loop, daemon=True).start()
    # Localhost only by default; HOST=0.0.0.0 to test from a phone on the LAN.
    host = os.environ.get("HOST", "127.0.0.1")
    server = ThreadingHTTPServer((host, port), NoCacheHandler)
    print(f"Serving with no-store caching on :{port}")
    print("Shopify proxy: /api/search?q=|brand=|collection=  /api/product?handle=  /api/catalog.js  /api/menu.js")
    print("SoundCloud feed: /api/soundcloud.js  /api/soundcloud.json (auto new releases, %ss cache)" % SC_TTL)
    if storefront.configured():
        print("Storefront API: %s (API %s) — prototype uses the live catalog" % (storefront.DOMAIN, storefront.VERSION))
    else:
        print("Storefront API: not configured (.env) — prototype uses the sample catalog")
    server.serve_forever()
