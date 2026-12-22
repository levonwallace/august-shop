#!/usr/bin/env python3
"""
Build theme/config/settings_schema.json and settings_data.json for August 7.0.

Theme settings follow the same rule as the sections (port-live-schemas.py):
every group and setting id the live theme has is kept, so staff find the
controls where they already are and the store's saved choices carry over.
August's own groups (home layout, catalog, pickup store, chrome, accents,
welcome offer) are appended after them.

  python3 scripts/build-theme-config.py [path/to/live/theme/export]

settings_data.json = the live store's saved values, with the August design
values for the few settings where the redesign deliberately differs (fonts,
page/ink colors, button radius, page spacing). Those are listed in DESIGN.
Without the export on disk the script does nothing.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(ROOT, "theme", "config")
DEFAULT_EXPORT = os.path.expanduser(
    "~/Downloads/theme_export__august-shop-com-august-shop-main__02DEC2026-0336pm"
)


def load(path):
    with open(path, encoding="utf-8") as fh:
        src = fh.read()
    src = re.sub(r"^\s*/\*.*?\*/", "", src, flags=re.S)
    return json.loads(src)


H = lambda content, info=None: {"type": "header", "content": content, **({"info": info} if info else {})}
P = lambda content: {"type": "paragraph", "content": content}

# August design values that replace the live store's saved values.
DESIGN = {
    # White page, near-black ink, white glass chrome.
    "color_body_bg": "#ffffff",
    "color_body_text": "#0f0f0f",
    "color_header_bg": "#ffffff",
    "color_header_text": "#0f0f0f",
    "color_nav_border": "#0f0f0f",
    "color_footer_bg": "#ffffff",
    "color_footer_text": "#0f0f0f",
    "color_sub_footer_bg": "#ffffff",
    "color_sub_footer_text": "#6b6b66",
    "color_announcement_bg": "#ffffff",
    "color_announcement_text": "#0f0f0f",
    "color_bg_light": "#f6f4ef",
    # Helvetica Neue throughout, sentence case, pill buttons.
    "font_heading_family": "helvetica_n4",
    "font_body_family": "helvetica_n4",
    "font_accent_family": "helvetica_n4",
    "type_nav_font": "body_normal",
    "type_button_font": "body_normal",
    "type_kicker_font": "accent_bold",
    "font_uppercase_spacing": 100,
    "font_heading_uppercase": False,
    "font_body_uppercase": False,
    "font_accent_uppercase": True,
    "type_nav_uppercase": False,
    "type_button_uppercase": False,
    "type_kicker_uppercase": True,
    "font_heading_size": 100,
    "font_body_size": 100,
    "font_accent_size": 100,
    "button_radius": 30,
    "layout_gutter": 20,
    "layout_outer": 32,
    "collection_text_alignment": "text-left",
    # Product card: the August tile (310 × 340) and ink badges.
    "product_card_wh_ratio": 0.9,
    "color_badge": "#0f0f0f",
    "color_badge_text": "#ffffff",
}

AUGUST_GROUPS = [
    {
        "name": "August — Home",
        "settings": [
            {
                "type": "select", "id": "home_layout", "label": "Home page layout", "default": "stack",
                "info": "Card stack: every section on the home page becomes a full-screen card you swipe through (banners, featured brands and slides are one card each; product rows and text are gathered into scrolling cards). Scrolling page: sections stack down the page like the other templates.",
                "options": [{"value": "stack", "label": "Card stack"}, {"value": "scroll", "label": "Scrolling page"}],
            },
        ],
    },
    {
        "name": "August — Brand",
        "settings": [
            {"type": "image_picker", "id": "og_image", "label": "Social share image", "info": "1200×630. Used when a page has no image of its own."},
            {"type": "image_picker", "id": "avatar_default", "label": "Default avatar", "info": "Shown to signed-in shoppers in the header and on the account page. Leave empty to show their initials."},
            H("Accents", "The August palette used by the chrome, bag and account pages. Section colors come from the Color group above."),
            {"type": "color", "id": "color_muted", "label": "Muted text", "default": "#6b6b66"},
            {"type": "color", "id": "color_link", "label": "Link / cobalt", "default": "#2b55a8"},
            {"type": "color", "id": "color_verdigris", "label": "Verdigris (primary buttons)", "default": "#24382d"},
            {"type": "color", "id": "color_verdigris_soft", "label": "Verdigris (soft)", "default": "#4a6f5e"},
            {"type": "color", "id": "color_madder", "label": "Madder", "default": "#a8432e"},
            {"type": "color", "id": "color_cognac", "label": "Cognac", "default": "#b0703a"},
            {"type": "color", "id": "color_ochre", "label": "Ochre", "default": "#d9a326"},
            {"type": "color", "id": "color_dot", "label": "Live dot", "default": "#4fbf7a"},
            H("Chrome"),
            {"type": "range", "id": "ui_scale", "min": 60, "max": 100, "step": 5, "unit": "%", "label": "Desktop UI scale", "default": 75},
            {"type": "range", "id": "radius_card", "min": 0, "max": 24, "step": 1, "unit": "px", "label": "Card radius", "default": 6},
            {"type": "range", "id": "radius_chrome", "min": 0, "max": 24, "step": 1, "unit": "px", "label": "Header / footer radius", "default": 8},
        ],
    },
    {
        "name": "August — Catalog",
        "settings": [
            P("Collections and blogs behind the menu, filters, search and the Radio card. Navigation comes from the menus chosen in the Header and Footer sections. Optional product tags dept:men / dept:women and cat:shoes / cat:apparel / cat:accessories / cat:objects refine filtering (falls back to product type)."),
            {"type": "collection", "id": "everything_collection", "label": "Everything", "info": "Defaults to all products."},
            {"type": "collection", "id": "new_collection", "label": "New arrivals"},
            {"type": "collection", "id": "sale_collection", "label": "Sale"},
            {"type": "collection", "id": "footwear_collection", "label": "Footwear"},
            {"type": "collection", "id": "apparel_collection", "label": "Apparel"},
            {"type": "collection", "id": "accessories_collection", "label": "Accessories"},
            {"type": "collection", "id": "objects_collection", "label": "Objects"},
            H("Editorial"),
            {"type": "blog", "id": "aux_blog", "label": "AUX mixes blog"},
            {"type": "blog", "id": "events_blog", "label": "Events blog"},
            {"type": "checkbox", "id": "show_events", "label": "Show events", "default": False, "info": "Shows the Events menu link and the Events list on the Radio card. Leave this off while you are not running events. The blog and its posts stay in place."},
            {"type": "page", "id": "inn_page", "label": "August Inn page", "info": "Give this page the “august-inn” template. Leave empty to use the blog below."},
            {"type": "blog", "id": "inn_blog", "label": "August Inn blog"},
            H("SoundCloud"),
            {"type": "textarea", "id": "soundcloud_map", "label": "Mix number → SoundCloud track id", "info": "One per line, e.g. 078=1982757851. Used when a mix post has no august.soundcloud_track_id metafield."},
            {"type": "text", "id": "soundcloud_feed_url", "label": "SoundCloud feed URL", "info": "Optional JSON feed for the Radio card."},
        ],
    },
    {
        "name": "August — Pickup store",
        "settings": [
            {"type": "text", "id": "store_name", "label": "Store name", "default": "August"},
            {"type": "text", "id": "store_address", "label": "Address", "default": "414 State St, Madison, WI 53703", "info": "Comma-separated; the street is used on its own in short copy."},
            {"type": "text", "id": "store_hours", "label": "Hours", "default": "Mon–Sat 12–7 · Sun 12–5"},
            {"type": "url", "id": "store_map_url", "label": "Map link"},
            {"type": "text", "id": "store_lat", "label": "Latitude", "default": "43.07492"},
            {"type": "text", "id": "store_lng", "label": "Longitude", "default": "-89.38755"},
        ],
    },
    {
        "name": "August — Welcome offer",
        "settings": [
            P("A one-time welcome card with an email signup. Off by default — the live store's popups are switched off. The Popups section (Overlay group) has the cookie, text and newsletter popups."),
            {"type": "checkbox", "id": "offer_enable", "label": "Show welcome offer", "default": False},
            {"type": "text", "id": "offer_eyebrow", "label": "Eyebrow", "default": "Join the club"},
            {"type": "text", "id": "offer_heading", "label": "Heading", "default": "10% off"},
            {"type": "text", "id": "offer_lede", "label": "Lede", "default": "Join to get special offers, free giveaways, and exclusive drops."},
            {"type": "text", "id": "offer_code", "label": "Discount code", "default": "CLUB10", "info": "Create the matching code under Discounts."},
            {"type": "text", "id": "offer_success", "label": "Success message", "default": "Success! Use code CLUB10 to save 10%."},
            {"type": "text", "id": "offer_fine", "label": "Fine print", "default": "One use · new subscribers"},
            {"type": "range", "id": "offer_delay", "label": "Delay", "min": 500, "max": 9500, "step": 500, "unit": "ms", "default": 1500},
        ],
    },
    {
        "name": "August — Bag & offers",
        "settings": [
            P("What the bag and the added-to-bag sheet say about promotions. Shopify's checkout cannot be customised without Shopify Plus, so everything here happens before checkout: offers are repeated in the bag, add-ons are offered in the bag, and discount codes are attached to the checkout link."),
            H("Banner offer"),
            {"type": "checkbox", "id": "bag_banner_enable", "label": "Repeat the banner in the bag", "default": True, "info": "Shows the header banner (Marquee or Announcement bar) under “Current offers” in the bag and the added-to-bag sheet."},
            H("Add-ons"),
            {"type": "collection", "id": "bag_addons_collection", "label": "Add-ons collection", "info": "Single-variant products from this collection are offered in the bag as one-tap add-ons, before checkout. Products with sizes link to their page instead."},
            {"type": "text", "id": "bag_addons_heading", "label": "Add-ons heading", "default": "Add to your order"},
            {"type": "range", "id": "bag_addons_limit", "label": "Add-ons shown", "min": 1, "max": 8, "step": 1, "default": 4},
            H("Promotion tags", "Product tags the bag understands. “excluded-from-promotions” keeps a product out of promotions. “free-gift” marks a gift product."),
            {"type": "range", "id": "bag_promo_threshold", "label": "Low-price promotion limit", "min": 10, "max": 200, "step": 5, "unit": "$", "default": 50, "info": "Items under this price count as eligible for bag promotions unless tagged excluded-from-promotions."},
            H("Sign-up offer", "A discount for creating an account with a phone number. The theme shows the offer, says what is missing, and attaches the code to the checkout link once the customer qualifies."),
            {"type": "checkbox", "id": "signup_offer_enable", "label": "Show the sign-up offer", "default": False, "info": "Create the matching discount code under Discounts first, then switch this on."},
            {"type": "text", "id": "signup_offer_code", "label": "Discount code", "default": "SHIP10", "info": "Shopify's built-in Free shipping discount is all-or-nothing. A percentage off shipping needs a discount app; otherwise use an Amount off order code and change the wording below."},
            {"type": "text", "id": "signup_offer_heading", "label": "Heading", "default": "10% off shipping"},
            {"type": "text", "id": "signup_offer_lede", "label": "Message (not signed in)", "default": "Create an account with your phone number to take 10% off shipping on this order."},
            {"type": "text", "id": "signup_offer_cta_account", "label": "Button (not signed in)", "default": "Create account"},
            {"type": "checkbox", "id": "signup_offer_phone", "label": "Require a phone number", "default": True, "info": "When on, the offer unlocks once the customer's account has a phone number."},
            {"type": "text", "id": "signup_offer_phone_text", "label": "Message (no phone yet)", "default": "Add a phone number to your account to unlock it."},
            {"type": "text", "id": "signup_offer_cta_phone", "label": "Button (no phone yet)", "default": "Add phone number"},
            {"type": "text", "id": "signup_offer_ready", "label": "Message (unlocked)", "default": "Unlocked. Code [code] is added when you check out.", "info": "[code] is replaced with the discount code."},
        ],
    },
]

AUGUST_VALUES = {
    "home_layout": "stack",
    "color_muted": "#6b6b66",
    "color_link": "#2b55a8",
    "color_verdigris": "#24382d",
    "color_verdigris_soft": "#4a6f5e",
    "color_madder": "#a8432e",
    "color_cognac": "#b0703a",
    "color_ochre": "#d9a326",
    "color_dot": "#4fbf7a",
    "ui_scale": 75,
    "radius_card": 6,
    "radius_chrome": 8,
    "everything_collection": "all",
    "new_collection": "new-arrivals",
    "sale_collection": "sale",
    "footwear_collection": "footwear",
    "apparel_collection": "apparel",
    "accessories_collection": "accessories",
    "objects_collection": "objects",
    "aux_blog": "august-aux",
    "events_blog": "events",
    "show_events": False,
    "inn_blog": "august-inn",
    "soundcloud_map": "078=1982757851\n077=1963030907\n076=1942371275",
    "store_name": "August",
    "store_address": "414 State St, Madison, WI 53703",
    "store_hours": "Mon–Sat 12–7 · Sun 12–5",
    "store_map_url": "https://maps.google.com/?q=414+State+St,+Madison,+WI+53703",
    "store_lat": "43.07492",
    "store_lng": "-89.38755",
    "offer_enable": False,
    "offer_eyebrow": "Join the club",
    "offer_heading": "10% off",
    "offer_lede": "Join to get special offers, free giveaways, and exclusive drops.",
    "offer_code": "CLUB10",
    "offer_success": "Success! Use code CLUB10 to save 10%.",
    "offer_fine": "One use · new subscribers",
    "offer_delay": 1500,
    "og_image": "shopify://shop_images/AUGUST-logo_Friz_Quadrata_526a41c6-ee41-4ba4-ad76-f1a926d7296c.png",
    "social_soundcloud_link": "https://soundcloud.com/augustshop",
    # Cart drawer: open on the right with item count + free-shipping progress.
    "cart_style": "drawer",
    "cart_show_quantity": True,
    "show_free_shipping_message": True,
    "message": "Spend ||amount|| more for free shipping",
    "free_shipping_limit": "225",  # matches the announcement banner
}


def main():
    export = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_EXPORT
    if not os.path.isdir(os.path.join(export, "config")):
        print(f"No live export at {export} — leaving theme/config untouched.")
        return 0

    schema = load(os.path.join(export, "config", "settings_schema.json"))
    data = load(os.path.join(export, "config", "settings_data.json"))
    current = data["current"]
    if isinstance(current, str):
        current = data["presets"][current]

    out = []
    for group in schema:
        if group.get("name") == "theme_info":
            out.append({
                "name": "theme_info",
                "theme_name": "August",
                "theme_version": "8.1.0",
                "theme_author": "Scissor Studio",
                "theme_documentation_url": "https://help.shopify.com/manual/online-store/themes",
                "theme_support_url": "https://august-shop.com/pages/contact",
            })
            continue
        settings = group.get("settings", [])
        for s in settings:
            # Help links pointed at the old theme vendor's docs.
            for key in ("info", "label", "content"):
                if key in s and "groupthought.com" in s[key]:
                    s[key] = re.sub(r"\[([^\]]+)\]\(https://groupthought\.com[^)]*\)", r"\1", s[key])
                    if s[key].startswith("Learn about "):
                        del s[key]
            if s.get("id") == "button_radius":
                s["max"] = 30
            if s.get("id") == "color_highlight_link":
                s["info"] = "Menu links to the sale collection, and sale prices."
            if s.get("id") == "cart_style":
                s["default"] = "drawer"
                s["info"] = "Drawer and Popup: adding a product shows the added-to-bag card; View cart or the bag icon opens the drawer. Page: adding goes straight to the bag. App compatible page: the product form posts to the cart the standard way, for apps that need it."
        if group.get("name") == "Social media":
            idx = next(i for i, s in enumerate(settings) if s.get("id") == "social_snapchat_link") + 1
            settings[idx:idx] = [
                {"type": "text", "id": "social_soundcloud_link", "label": "SoundCloud"},
                {"type": "text", "id": "social_spotify_link", "label": "Spotify"},
            ]
        # Drop headers that introduce nothing (a trailing or doubled header).
        cleaned = []
        for i, s in enumerate(settings):
            nxt = settings[i + 1] if i + 1 < len(settings) else None
            if s.get("type") == "header" and (nxt is None or nxt.get("type") == "header"):
                continue
            cleaned.append(s)
        group["settings"] = cleaned
        out.append(group)
    out.extend(AUGUST_GROUPS)

    # ---- settings_data ----------------------------------------------------
    known = {}
    for group in out:
        for s in group.get("settings", []):
            if "id" in s:
                known[s["id"]] = s
    values = {}
    for key, value in current.items():
        if key in known:
            values[key] = value
    values.update(DESIGN)
    values.update(AUGUST_VALUES)
    for key in list(values):
        if key not in known:
            raise SystemExit(f"value for unknown setting: {key}")
        s = known[key]
        if s["type"] == "range":
            lo, hi = s["min"], s["max"]
            if not (lo <= values[key] <= hi):
                raise SystemExit(f"{key}={values[key]} outside {lo}..{hi}")
        if s["type"] == "select":
            opts = [o["value"] for o in s["options"]]
            if values[key] not in opts:
                raise SystemExit(f"{key}={values[key]!r} not an option")

    # Defaults follow the shipped values, so "reset to default" returns to
    # this design rather than the old theme's.
    for key, value in values.items():
        s = known[key]
        if s["type"] in ("color", "checkbox", "range", "select", "font_picker"):
            s["default"] = value

    result = {"current": dict(values)}
    # App embeds the store has switched on (Klaviyo, Redo, …) keep working.
    if current.get("blocks"):
        result["current"]["blocks"] = current["blocks"]
    # The announcement chip (Marquee) is a section in the Header group now —
    # build-theme-templates.py writes it to sections/group-header.json — so
    # it is movable in the editor. Only static sections (the header) are
    # saved here.

    os.makedirs(CONFIG, exist_ok=True)
    with open(os.path.join(CONFIG, "settings_schema.json"), "w", encoding="utf-8") as fh:
        json.dump(out, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    with open(os.path.join(CONFIG, "settings_data.json"), "w", encoding="utf-8") as fh:
        json.dump(result, fh, indent=2, ensure_ascii=False)
        fh.write("\n")
    print(f"Wrote {len(out)} setting groups, {len(values)} saved values, "
          f"{len(result['current'].get('blocks', {}))} app embeds.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
