# Handoff — state as of Dec 21, 2026

Context for picking this up on another machine or with a remote agent. Keep
tokens, contact details and vendor account info out of the repo.

## Setup on a fresh clone

```bash
git config core.hooksPath scripts/git-hooks   # blocks .env files and tokens
cp .env.example .env                          # then fill in the Storefront values
npm run dev                                   # http://localhost:5173
npm run theme:sync                            # before any theme push or zip
npm run theme:check
```

- `.env` is not in git. On a remote agent, add the `SHOPIFY_*` variables as
  environment secrets. Without them the site uses the sample catalog.
- `css/` and `js/` are the source of truth. Most of `theme/assets` is generated
  and ignored (including `bag.css` and `cart-drawer.js`), so sync before uploading.
- `node_modules/`, `dist/` (theme zips) and `data/` are not in git.

## Do not run `npm run theme:zip` yet

It regenerates theme config and templates from the Dec 2 export and overwrites
later hand edits (disabled chat and colour-search embeds, mobile "Read more" on
collection descriptions, the "August Shop" store name). Run `npm run theme:sync`
and zip the contents of `theme/` directly instead.

## Recent work

- Bag flow: "Added to bag" card → side drawer → full-width bag page → Shopify
  checkout. Editable quantities, Ship selected by default, free shipping at $225.
- Movable banner, add-ons, sign-up offer, promo tags, capitalization and footer
  fixes.
- Signed-out visitors see "Sign in" (desktop) instead of an avatar; the demo user
  and demo images are gone.
- Brand banners have no "Shop now" button; on mobile their titles sit top left.
- Two-button rows in sheets and the bag no longer overflow on narrow phones.
- Desktop "Everything" view: the headline sits under the first row of products.
  The Shopify theme home uses the large-photo layout, so it should not change there.

## Not verified / open

- None of the recent work has been tested on a real Shopify theme. Upload as an
  unpublished theme and check quick add, drawer, bag page, sign-up flow, footer.
  The live store still runs its old theme.
- Add-ons need an add-ons collection, and the sign-up offer needs its discount
  code (default `SHIP10`) in Shopify admin. Setup steps are in `theme/README.md`.
- Confirm Shopify shipping rates also use the $225 free-shipping threshold.
- Checkout is Shopify's standard one. Ship/Pickup on the bag page is only saved
  as an order attribute, so shoppers choose the delivery method again.
- Theme generators need updating to match the current theme before the next export.
- `august-shop.code-workspacex.code-workspace` looks like a stray file.
