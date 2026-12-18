# August 7.0 — Shopify theme (Scissor Studio)

Online Store 2.0 theme for august-shop.com. It carries the August design from
the prototype in the repo root and **every theme-editor control of the live
theme (Pipeline 7.0.2)**: each live section exists here under the same type
name with the same setting and block ids, so the live templates, section
groups and theme settings load unchanged.

**Never publish this over the live shop without a preview pass** — upload it
as an unpublished theme and check it there first.

## How it is built

- `layout/theme.liquid` renders the prototype's chrome (glass header, footer
  bar, tab bar, sheets) and emits live data into `window.AugustBootstrap`.
  The prototype JS reads that instead of its sample data.
- `sections/*.liquid` are written for this theme. Their `{% schema %}` blocks
  are **not hand-edited**: `scripts/port-live-schemas.py` injects the schema
  of the live section with the same name from the theme export, then applies
  the August additions in `scripts/schema-patches.json`.
- `config/settings_schema.json` + `settings_data.json` come from
  `scripts/build-theme-config.py` (live groups and saved values, the August
  design values, the August groups).
- `templates/*.json` and `sections/group-*.json` come from
  `scripts/build-theme-templates.py`: the live files as saved, plus the home
  intro / AUX radio, the mega-menu panels and the tab bar, plus
  `scripts/live-updates.json` (edits made on the live site after the export).
- `css/` and `js/` in the repo root are copied flat into `assets/` by
  `npm run theme:sync` (`assets/` is git-ignored — always regenerate).
  `css/sections.css` + `js/sections.js` style and drive the ported sections.

No Pipeline Liquid, CSS or JavaScript is copied — only its schema (the
controls) and the store's saved content.

## Build + upload

```bash
npm run theme:zip          # regenerate, validate, check, write dist/August-8.1-2026-theme-scissor-studio.zip
npm run theme:zip -- --downloads   # …and copy it to ~/Downloads
npm run theme:live         # is the saved content still what august-shop.com shows?
npm run theme:preview      # render every template locally → dist/preview/*.html
```

`theme:zip` runs, in order: `port-live-schemas.py` → `build-theme-config.py`
→ `build-theme-templates.py` → `sync-theme-assets.sh` → `validate-theme.py`
(every saved value against every schema) → `shopify theme check` → zip.
The three generators need the live theme export in `~/Downloads`; without it
they leave the generated files as they are.

Shopify admin → Online Store → Themes → **Add theme → Upload zip file**. It
lands as an unpublished theme. **Customize** to edit, **Preview** to view.

The zip is built from the *contents* of this folder so `layout/theme.liquid`
sits at the zip root. Zipping the folder in Finder adds a wrapper directory
and Shopify rejects it (`missing template 'layout/theme.liquid'`).

## Keeping content current

The templates are a snapshot of the live theme. Before a hand-off:

1. `npm run theme:live` — compares the theme's saved sections, images, links
   and copy with the public storefront, page by page.
2. Carry any difference into `scripts/live-updates.json` (or download a fresh
   export and point `build-theme-templates.py` at it), rebuild, re-run.

## Local preview

`scripts/preview/render.js` renders every template with LiquidJS and mock
products / collections / posts / customers, so Liquid errors and layout
problems show up before an upload. `scripts/preview/shot.sh` takes desktop
and phone screenshots with headless Chrome and prints JavaScript errors. It
is a stand-in, not Shopify: real data, apps, checkout, storefront filtering
and the theme editor only exist on the store.

## Render budget (why pages stayed blank / 404-looking in the editor)

Every product the page mentions is rendered twice — once as markup, once
as catalog JSON for the prototype JS — and Liquid stops rendering (the
footer group vanishes from the editor sidebar) when a page asks for too
much. Keep to this budget:

- `snippets/product-json-lite` for anything that repeats on every page:
  the mega-menu tiles (12 per panel) and the site-wide floor in
  `layout/theme.liquid` (24 products).
- `snippets/product-json` (full: tags, variants, metafields) only where
  the filters need it: the PLP / search (`per_page`, default 48) and the
  home feed (36).
- Never `paginate … by 250` a collection just to serialise it.

## Theme editor

- Non-home templates render inside `.page-scroll` (`layout/theme.liquid`);
  the home card stack scrolls itself.
- Section wrappers for header / footer / tab bar / home cover the `.page`
  stage (`theme-live.css`) so the editor can outline and scroll to them.
- In design mode a re-rendered chrome or home section reloads the preview
  (the prototype JS boots once); selecting a home card block jumps the
  stack to that card.

## Pre-loaded content

Everything the live theme has saved is loaded as saved: all JSON templates
(home, collection, product, cart, search, blogs, articles, pages, customer
pages, 404, password), the header / footer / overlay section groups and
their market variants, theme settings, and the app embeds and app blocks
(Klaviyo, Redo, Infinite Color Search, Sezzle, Afterpay). App blocks render
once the apps are installed on the store, which they already are.

On top of that:

- **Home**: the August intro (lockup, hero tile, statement) opens the page
  and the AUX radio closes it; the live sections sit between them in their
  live order. With *Theme settings → August — Home → Layout* on "Card stack"
  every image-led section is a card and runs of other sections share a card;
  "Scrolling page" lays the same sections out top to bottom.
- **Header**: "Menu item extras" and "Promo" blocks add product tiles, an
  editorial card and mobile promo tiles to the store's `main-menu`.
- **Footer**: footer-bar copy, the site credit and the mobile tab bar.
- **Design values** that differ from the live theme on purpose: white page /
  ink colors, Helvetica, sentence case, pill buttons, layout gutters, card
  ratio. They are ordinary theme settings and can be changed in the editor.

Images referenced as `shopify://shop_images/<file>` resolve from the
store's Files library, so they only work on the August store itself.

## One-time checks after upload

1. Preview home, a collection, a product, the bag, search, AUX and an
   account page on desktop and phone before publishing.
2. Open **Customize** once: every section should list its controls and no
   section should show an error badge.
3. *Theme settings → August — Welcome offer* is off. If it is switched on,
   create the matching discount code under Discounts first.
4. *Theme settings → August — Pickup store* holds the address / hours used by
   the bag and account pages.
5. Page and blog template assignments (`page.contact`, `blog.inn`, …) are
   stored on the page, not the theme, and keep working because the template
   names are the same as on the live theme.

## August pre-export checklist

Before building the next Liquid export:

1. Confirm the header section setting `main_menu_linklist` is `main-menu`.
2. Confirm the wordmark setting reads `August Shop`.
3. Confirm the `Shop by color` header panel and Infinite Color Search app embed are not present in `config/settings_data.json`.
4. Confirm the Shopify Inbox chat app embed is not present in `config/settings_data.json`.
5. Confirm Redo remains present as an app embed and the product template keeps the Redo product app block where needed.
6. Confirm the banner (`marquee`) lives in the header section group (`sections/group-header.json`), not as a static section, so it can be moved, hidden or reordered in the editor.
7. Confirm `Theme settings → August — Bag & offers` is set up (see below).
8. Run `npm run theme:sync` after source CSS/JS edits so `theme/assets/` matches the repo root.
9. Run `npm run theme:check` before packaging.

## Promotions without Shopify Plus

This theme can show promotion messaging, free-shipping progress, account prompts,
and promotion eligibility in the cart. It cannot create a fully custom Shopify
checkout without Shopify Plus checkout extensibility or a checkout-capable app.

Use native Shopify discounts where possible: automatic discounts, discount
codes, free-shipping discounts, and customer-segmented offers. For free gifts or
tag-aware discount logic, use a discount app or Shopify Functions-backed app.
The theme exposes the product tag convention:

- `excluded-from-promotions` keeps an item out of theme promo messaging.
- `free-gift` identifies gift products that may be handled by a discount app.

Account or phone signup offers should be implemented as a customer/account or
SMS marketing flow that issues a discount code, then surfaced in cart copy. The
theme should continue to treat checkout as Shopify-owned unless the store is on
Plus or an approved checkout app provides the customization.

## Bag & offers (Dec 2026 meeting notes)

Theme settings → **August — Bag & offers**:

- **Banner in bag** (`bag_banner_enable`): the header banner text is repeated in the
  bag page and the bag sheet, so a sale or special offer is seen again before checkout.
- **Add-ons** (`bag_addons_collection`, `bag_addons_limit`): products from the add-ons collection are offered
  in the bag as one-tap adds. Items already in the bag step aside.
- **Low-price promo limit** (`bag_promo_threshold`, default $50): items under it count
  as eligible for bag promotions.
- **Sign-up offer** (`signup_offer_*`): e.g. 10% off shipping for creating an account
  with a phone number. The card walks the shopper through account → phone → ready,
  then the Checkout button becomes `/checkout?discount=<code>`.
  Setup: first create the discount code (default `SHIP10`) in Shopify admin. The native
  Free shipping discount is all-or-nothing; a percentage off shipping needs a
  discount app or a Shopify Function-backed app.

The bag sheet (`snippets/bag-sheet.liquid`, `AugustBag.open()` in `js/sections.js`)
opens right after a quick add, quick view or add-on, showing the offers and the
free-shipping progress bar immediately. The product page uses its own added-to-bag
sheet with the same data.

Product tags: `excluded-from-promotions` keeps an item out of promo messaging;
`free-gift` marks items allowed to run the gift promotion. Both are exposed to
the theme through the catalog JSON (`promo`) and the bootstrap (`bag.promo`).
Shoppers never see the tag names.

Works without Shopify Plus: the theme shows and tracks the promotions; the
discounts themselves are ordinary Shopify discounts.

## Capitalization and banner modules

- Titles, nav labels, footer links and all major buttons use Title Case
  (`nav-label` snippet, `titleCaseButtons()` in `js/sections.js`, CSS capitalize).
- Banner text (announcement chip, marquee, bag banner) is ALL CAPS via CSS.
- The wordmark is **August Shop** (header and footer, text rather than a logo image).

## Redo sync check

Redo is currently included as an app embed in `config/settings_data.json`, and
the product template includes a Redo product app block. That is enough for the
theme export to preserve the installed app surface. A separate Redo API is only
needed if August wants custom backend behavior outside the app embed, such as
server-side warranty/returns automation or custom syncing not handled by Redo's
Shopify app.

## Controls

Every live section keeps its live controls. August adds:

| Where | Added |
| --- | --- |
| Header | wordmark, menu label, search placeholder, extra mobile menu; `Menu item extras` and `Promo` blocks |
| Marquee | motion (always / auto) |
| Footer / Sub footer | tagline, "more" label, sheet title; site credit |
| Home | **Home intro** and **Home radio** sections |
| Collection / Search | page copy and filter-sheet options |
| Product | button and sheet labels; `Ask AI` block |
| Bag | copy, pickup / ship labels, `@app` block |
| Blog / Article | archive and article design (plain · mix · event) and their labels |
| Theme settings | August — Home, Brand, Catalog, Pickup store, Welcome offer; SoundCloud + Spotify links |

## Product tags (optional)

Department, category and type are inferred from the product title/type.
Override with tags when the guess is wrong:

- `dept:men` · `dept:women` · `dept:unisex`
- `cat:shoes` · `cat:apparel` · `cat:accessories` · `cat:objects`
- `type:sneakers` (free text, used for sub-filters)

## Metafields

### Live store (namespace `theme`) — already populated

These are the Pipeline theme's metafields the store has been using; the
theme reads them without any setup.

| Owner | Key | Type | Used for |
| --- | --- | --- | --- |
| Product | `cutline` | text | colorway name under the PDP title, card suffix, `Color` line-item property when the color is not in the title |
| Product | `siblings` | text (collection handle) | colorway swatches on the PDP — every product in that collection is one color of the style |
| Product | `badge` | text | card badge (also honours `_badge_New_in` style tags) |
| Product | `preorder` | boolean | "Pre-order" button + badge, `Sale type: Pre-order` line-item property |

### August (namespace `august`) — optional

Create these in Settings → Custom data. Enable storefront access.

| Owner | Key | Type | Used for |
| --- | --- | --- | --- |
| Product | `short_description` | multi-line text | buy-box blurb (falls back to truncated description) |
| Article (AUX blog) | `mix_number`, `mix_title`, `genre` | text | tile + player labels |
| Article (AUX blog) | `audio_url` | URL | native player source |
| Article (AUX blog) | `soundcloud_track_id` | text | Custom player source — played via hidden SoundCloud Widget iframe (`js/sc-player.js`), no SC branding; `audio_url` is the fallback if the track can't load |
| Theme setting | `soundcloud_feed_url` | URL (`…/soundcloud.js`) | Auto-pickup: the feed Worker (`cloudflare/soundcloud-feed/`) polls the SoundCloud account RSS; new numbered releases (AUX / AUX Night) merge into the AUX card on load. Feed-only mixes link to SoundCloud until an article exists for them; an article with the same number/track id takes over its slot |
| Article (events blog) | `event_date` | date | card date / upcoming logic |
| Article (events blog) | `venue`, `series`, `ticket_url` | text / URL | facts + RSVP |
| Customer | `member_since` | date | "Member since" on account |
| Customer | `homepage`, `preferred_brands`, `swipes` | json | Your feed (see below) |

Customer JSON shapes:

```json
{ "enabled": true, "department": "men", "category": "shoes", "saleOnly": true }
["Vans", "Hoka"]
{ "likes": [], "skips": [], "items": [] }
```

Writes still need an app proxy; until then the feed persists in
`localStorage` per device.

## Page map

| Prototype | Theme |
| --- | --- |
| `index.html` | `templates/index.json` → `home-intro`, the live home sections, `home-radio` |
| `collection.html` / `sale.html` | `templates/collection*.json` → `collection-hero`, `collection` |
| search | `templates/search*.json` → `search` |
| `product.html` | `templates/product*.json` → `product`, `related`, … |
| `cart.html` | `templates/cart.json` → `cart` |
| `aux.html` / `events.html` | `templates/blog*.json` → `blog` |
| `mix.html` / `event.html` | `templates/article*.json` → `article` |
| `inn.html` | `templates/blog.inn.json` (live) · `templates/page.august-inn.json` |
| `account.html`, `order.html` | `templates/customers/*.json` → `customer-*` |
| header | `sections/header.liquid` → `snippets/site-header.liquid` (static section; saved settings in `config/settings_data.json`) |
| announcement bar / footer / tab bar / popups | `sections/group-header.json`, `group-footer.json`, `group-overlay.json` |

## Class names

Do not rename `.product-card`, `.site-header`, `.tabbar`, `.sheet`,
`.home-lockup`, `.card-stack`, `.swipe-more`, `.plp-main`, `.buy-box`.
CSS and JS bind to these; the Liquid uses the prototype classes verbatim.
