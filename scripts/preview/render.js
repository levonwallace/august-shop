/* Local preview of theme/ — LiquidJS with stand-ins for Shopify's objects.

   This is NOT Shopify. It renders every template with mock products,
   collections, blogs and customers so Liquid runtime errors and layout
   problems show up before a theme is uploaded. Real data, apps, checkout,
   filters and the theme editor only exist on the store.

     npm i --no-save liquidjs@10        (once)
     node scripts/preview/render.js     → dist/preview/*.html
     python3 -m http.server 5599        (from the repo root)
     open http://127.0.0.1:5599/dist/preview/index.html
*/
const { Liquid } = require("liquidjs");
const fs = require("fs");
const path = require("path");

const REPO = path.resolve(__dirname, "..", "..");
const THEME = path.join(REPO, "theme");
// PREVIEW_BARE=1 renders every page again with no images anywhere (no product
// photos, no collection / article images, every image setting empty) and all
// disabled sections switched on — the stress test for unguarded Liquid.
const BARE = process.env.PREVIEW_BARE === "1";
const OUT = path.join(REPO, "dist", BARE ? "preview-bare" : process.env.PREVIEW_NO_HEADER ? "preview-noheader" : "preview");
fs.mkdirSync(OUT, { recursive: true });

const SCHEMA_RE = /{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/;
const read = (p) => fs.readFileSync(p, "utf8");
const loadJson = (p) => JSON.parse(read(p).replace(/^\s*\/\*[\s\S]*?\*\//, ""));
// Shopify-only syntax LiquidJS does not parse.
const prep = (src) =>
  src
    .replace(SCHEMA_RE, "")
    .replace(/posted_successfully\?/g, "posted_successfully")
    .replace(/\.system\?/g, ".system")
    .replace(/^[ \t]*comment[ \t]*\n[\s\S]*?^[ \t]*endcomment[ \t]*$/gm, "")
    .replace(/{%-?\s*render block\s*-?%}/g, "<!-- app block -->");

/* ── mock data ─────────────────────────────────────────────── */
const IMGS = ["home-1.png", "home-2.png", "home-3.png", "home-4.png", "cart-1.png", "cart-2.png", "cart-3.png", "mega-1.png", "mega-2.png", "mega-3.png"];
const BANNERS = ["banner-stussy.jpg", "banner-asics.jpg", "banner-kardo.jpg", "banner-saucony.jpg", "banner-one-of-these-days.jpg", "banner-sorel-needles.jpg", "banner-dr-martens.jpg"];
let bannerN = 0;
function hash(s) { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
const image = (file, w = 1200, h = 1400, alt = "") => ({
  __image: true, src: `/assets/${file}`, url: `/assets/${file}`, width: w, height: h, alt, aspect_ratio: w / h, id: Math.abs(hash(file)),
  presentation: { focal_point: "50% 50%" }, media_type: "image", preview_image: null,
});
const shopImage = (ref) => image(BANNERS[bannerN++ % BANNERS.length], 2000, 1200, path.basename(String(ref)));

const VENDORS = ["Stüssy", "ASICS", "Arc'teryx", "Born X Raised", "Adidas", "Found", "Nike", "Saucony"];
const mkProduct = (i) => {
  const imgs = [0, 1, 2].map((n) => image(IMGS[(i + n) % IMGS.length], 800, 900, `Product ${i} view ${n + 1}`));
  const sizes = i % 4 === 3 ? ["Default Title"] : ["S", "M", "L", "XL"];
  const price = 4800 + i * 1300;
  const compare = i % 3 === 0 ? price + 3000 : null;
  const handle = `product-${i}`;
  const variants = sizes.map((s, n) => ({
    id: 40000 + i * 10 + n, title: s, available: !(n === 3), price, compare_at_price: compare, options: [s], option1: s,
    featured_image: n === 1 ? imgs[1] : null, featured_media: n === 1 ? imgs[1] : null, inventory_quantity: 3 - n, inventory_management: "shopify",
    inventory_policy: "deny", sku: `SKU-${i}-${n}`, requires_shipping: true, selling_plan_allocations: [], store_availabilities: [],
  }));
  imgs.forEach((m) => (m.preview_image = m));
  const p = {
    id: 9000 + i, handle, title: ["Basic Stock Tee", "Gel-Kayano 14", "Beta Jacket", "Paisley Rocker Tee", "Samba OG", "Camp Shirt", "Air Max 1", "ProGrid Omni 9"][i % 8] + (i > 7 ? ` ${i}` : ""),
    vendor: VENDORS[i % VENDORS.length], type: ["Apparel", "Footwear", "Accessories"][i % 3], url: `/dist/preview/product.html?h=${handle}`, available: true,
    price, price_min: price, price_max: price, price_varies: false, compare_at_price: compare, compare_at_price_max: compare, compare_at_price_min: compare,
    featured_image: imgs[0], featured_media: imgs[0], images: imgs, media: imgs, tags: i % 5 === 0 ? ["_badge_New_in", "dept:men"] : ["dept:women"],
    description: "<p>Heavyweight cotton jersey with a relaxed fit. Screen-printed graphic at chest.</p><ul><li>100% cotton</li><li>Made in USA</li></ul>",
    content: "<p>Heavyweight cotton jersey.</p>", options: sizes.length > 1 ? ["Size"] : ["Title"],
    options_with_values: sizes.length > 1 ? [{ name: "Size", position: 1, values: sizes, selected_value: sizes[0] }] : [{ name: "Title", position: 1, values: sizes, selected_value: sizes[0] }],
    has_only_default_variant: sizes.length === 1, variants, selected_or_first_available_variant: variants[0], first_available_variant: variants[0], selected_variant: null,
    collections: [], metafields: { theme: { cutline: { value: i % 2 ? "Black" : "" }, preorder: { value: false }, badge: { value: "" }, siblings: { value: "" } }, reviews: {}, august: {} },
    selling_plan_groups: [], requires_selling_plan: false, created_at: "2026-11-01", published_at: "2026-11-01", template_suffix: "",
  };
  variants.forEach((v) => (v.product = p));
  if (BARE) {
    Object.assign(p, { featured_image: null, featured_media: null, images: [], media: [] });
    variants.forEach((v) => Object.assign(v, { featured_image: null, featured_media: null }));
  }
  return p;
};
const PRODUCTS = Array.from({ length: 16 }, (_, i) => mkProduct(i));
const mkCollection = (handle) => {
  const title = handle.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  const off = Math.abs(hash(handle)) % 6;
  const products = PRODUCTS.slice(off).concat(PRODUCTS.slice(0, off));
  return {
    id: Math.abs(hash(handle)), handle, title, url: `/dist/preview/collection.html?c=${handle}`, products, products_count: products.length, all_products_count: products.length,
    description: `<p>${title} — the full edit, restocked weekly.</p>`, image: image(BANNERS[off % BANNERS.length], 2000, 1200), featured_image: image(BANNERS[off % BANNERS.length], 2000, 1200),
    all_vendors: VENDORS, all_types: ["Apparel", "Footwear"], all_tags: [], tags: [], sort_by: "", default_sort_by: "manual",
    sort_options: [{ value: "manual", name: "Featured" }, { value: "price-ascending", name: "Price, low to high" }, { value: "created-descending", name: "Date, new to old" }],
    filters: [
      { label: "Brand", type: "list", param_name: "filter.p.vendor", active_values: [], values: VENDORS.map((v, n) => ({ label: v, value: v, count: n === 2 ? 0 : 3 + n, active: false, param_name: "filter.p.vendor" })) },
      { label: "Price", type: "price_range", range_max: 42000, min_value: { param_name: "filter.v.price.gte", value: null }, max_value: { param_name: "filter.v.price.lte", value: null }, active_values: [] },
    ],
    current_vendor: null, current_type: null, template_suffix: "", metafields: {},
    ...(BARE ? { image: null, featured_image: null } : {}),
  };
};
// collections['any-handle'] always resolves, like a store that has them all.
const lazy = (make) => {
  const skip = ["toLiquid", "then", "valueOf", "toString", "size", "first", "last"];
  const get = (t, k) => (typeof k !== "string" || !k || skip.includes(k) ? undefined : (t[k] = t[k] || make(k)));
  return new Proxy({}, {
    get,
    has: (t, k) => typeof k === "string" && !skip.includes(k),
    getOwnPropertyDescriptor: (t, k) => { const v = get(t, k); return v === undefined ? undefined : { configurable: true, enumerable: true, writable: true, value: v }; },
  });
};
const collections = lazy(mkCollection);

const mkArticle = (blog, i) => ({
  id: 700 + i, handle: `post-${i}`, title: blog.handle === "august-aux" ? `August AUX 0${78 - i} — Guest Mix` : blog.handle === "events" ? `Aux Night 00${3 - (i % 3)}` : `Field notes ${i + 1}`,
  url: `/dist/preview/article-${blog.handle === "august-aux" ? "mix" : blog.handle === "events" ? "event" : "plain"}.html`, image: image(BANNERS[i % BANNERS.length], 1600, 1600, "cover"),
  author: "August", published_at: `2026-11-${String(20 - i).padStart(2, "0")}`, created_at: `2026-11-${String(20 - i).padStart(2, "0")}`,
  excerpt: "A late-night selection recorded live on State Street.", excerpt_or_content: "<p>A late-night selection recorded live on State Street.</p>",
  content: "<p>A late-night selection recorded live on State Street. Two hours, one take.</p><p>Tracklist coming soon.</p>", tags: ["House", "Live"],
  comments: [{ author: "Sam", content: "Great set.", created_at: "2026-11-21" }], comments_count: 1, comments_enabled: true, comment_post_url: "/blogs/x/comments", moderated: true,
  // Metafield values as Liquid sees them when output directly.
  metafields: { august: { mix_number: 78 - i, mix_title: "Guest Mix", genre: "House", soundcloud_track_id: "1982757851", audio_url: "", series: "Aux Night", event_date: "2026-12-19T21:00:00", venue: "414 State St", ticket_url: "" } },
  user: { first_name: "August", image: null }, blog,
  ...(BARE ? { image: null } : {}),
});
const mkBlog = (handle) => {
  const blog = { id: Math.abs(hash(handle)), handle, title: handle.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), url: `/dist/preview/blog-${handle}.html`, all_tags: ["House", "Live"], tags: [], comments_enabled: true, moderated: true, template_suffix: "" };
  blog.articles = Array.from({ length: 6 }, (_, i) => mkArticle(blog, i));
  blog.articles_count = 6;
  return blog;
};
const blogs = lazy(mkBlog);
const mkPage = (handle) => ({ id: Math.abs(hash(handle)), handle, title: handle.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), url: `/pages/${handle}`, content: "<p>We opened on State Street in 2014. Streetwear, sneakers, art, and music under one roof.</p><h2>Visit</h2><p>414 State St, Madison, WI.</p>", author: "August", template_suffix: "", metafields: {} });
const pages = lazy(mkPage);

const link = (title, url, links = [], object = null, type = "http_link") => ({ title, url, links, object, type, active: false, child_active: false, current: false, child_current: false, levels: links.length ? (links.some((l) => l.links.length) ? 2 : 1) : 0, handle: title.toLowerCase().replace(/\W+/g, "-") });
const cl = (title, h, links = []) => link(title, collections[h].url, links, collections[h], "collection_link");
const linklists = {
  "main-menu": { title: "Main menu", handle: "main-menu", links: [
    cl("New Arrivals", "new-arrivals"),
    link("Brands", "/collections", [cl("Stüssy", "stussy"), cl("ASICS", "asics"), cl("Arc'teryx", "arcteryx"), cl("Adidas", "adidas"), cl("Nike", "nike"), cl("Found", "found")]),
    link("Categories", "/collections/all", [cl("Footwear", "footwear", [cl("Sneakers", "sneakers"), cl("Boots", "boots")]), cl("Apparel", "apparel", [cl("Tees", "tees"), cl("Outerwear", "outerwear"), cl("Pants", "pants")]), cl("Accessories", "accessories", [cl("Hats", "hats"), cl("Bags", "bags")])]),
    cl("Sale", "sale"),
    link("August AUX", blogs["august-aux"].url),
  ] },
  shop: { title: "Shop", handle: "shop", links: [link("About", "/pages/about"), link("Contact", "/pages/contact"), link("FAQ", "/pages/faq"), link("Shipping & Returns", "/policies/refund-policy"), link("Careers", "/pages/careers")] },
  socials: { title: "Socials", handle: "socials", links: [link("Instagram", "https://instagram.com/_augustshop"), link("SoundCloud", "https://soundcloud.com/augustshop"), link("Vimeo", "https://vimeo.com/user81625463")] },
};
Object.values(linklists).forEach((l) => (l.levels = 2));

const mkFont = (handle) => {
  const m = /^(.*)_([ni])(\d)$/.exec(handle || "helvetica_n4") || [null, "helvetica", "n", "4"];
  const family = m[1].split("_").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
  return { __font: true, family, fallback_families: "Arial, sans-serif", weight: Number(m[3]) * 100, style: m[2] === "i" ? "italic" : "normal", system: /helvetica|arial|sans|serif|mono/.test(m[1]) };
};

const resolveUrl = (v) => {
  if (typeof v !== "string") return v;
  let m;
  if ((m = /^shopify:\/\/collections\/(.+)$/.exec(v))) return collections[m[1]].url;
  if ((m = /^shopify:\/\/products\/(.+)$/.exec(v))) return PRODUCTS[0].url;
  if ((m = /^shopify:\/\/blogs\/(.+)$/.exec(v))) return blogs[m[1]].url;
  if ((m = /^shopify:\/\/pages\/(.+)$/.exec(v))) return `/pages/${m[1]}`;
  if ((m = /^shopify:\/\/policies\/(.+)$/.exec(v))) return `/policies/${m[1]}`;
  return v;
};
const resolve = (def, value) => {
  const v = value === undefined ? def.default : value;
  switch (def.type) {
    case "image_picker": return v && !BARE ? shopImage(v) : null;
    case "collection": return v ? collections[v] : null;
    case "product": return v ? PRODUCTS[Math.abs(hash(v)) % PRODUCTS.length] : null;
    case "blog": return v ? blogs[v] : null;
    case "page": return v ? pages[v] : null;
    case "article": return v ? blogs.news.articles[0] : null;
    case "link_list": return v ? linklists[v] || { title: v, handle: v, links: [] } : null;
    case "url": return v ? resolveUrl(v) : null;
    case "font_picker": return mkFont(v);
    case "video_url": return v ? { type: /vimeo/.test(v) ? "vimeo" : "youtube", id: "dQw4w9WgXcQ", toString: () => v } : null;
    case "video": return null;
    case "collection_list": return (v || []).map((h) => collections[h]);
    case "product_list": return (v || []).map((h, i) => PRODUCTS[i % PRODUCTS.length]);
    case "richtext": case "inline_richtext": case "html": case "liquid": case "text": case "textarea": return v == null ? "" : v;
    default: return v === undefined ? null : v;
  }
};
const resolveSettings = (defs, values) => {
  const out = {};
  (defs || []).forEach((d) => { if (d.id) out[d.id] = resolve(d, (values || {})[d.id]); });
  return out;
};

/* ── theme settings ────────────────────────────────────────── */
const gSchema = loadJson(path.join(THEME, "config/settings_schema.json"));
const gData = loadJson(path.join(THEME, "config/settings_data.json")).current;
const gDefs = gSchema.flatMap((g) => g.settings || []);
const makeSettings = (over = {}) => {
  const raw = Object.assign({}, gData, over);
  const out = {};
  gDefs.forEach((d) => {
    if (!d.id) return;
    // The theme indexes collections[...] / blogs[...] with these handles.
    if (["collection", "blog", "page"].includes(d.type)) out[d.id] = raw[d.id] === undefined ? "" : raw[d.id];
    else out[d.id] = resolve(d, raw[d.id]);
  });
  return out;
};

/* ── engine ────────────────────────────────────────────────── */
const sectionSchemas = {};
const sectionSrc = {};
for (const f of fs.readdirSync(path.join(THEME, "sections"))) {
  if (!f.endsWith(".liquid")) continue;
  const src = read(path.join(THEME, "sections", f));
  const m = SCHEMA_RE.exec(src);
  sectionSchemas[f.slice(0, -7)] = m ? JSON.parse(m[1]) : {};
  sectionSrc[f.slice(0, -7)] = prep(src);
}
const engine = new Liquid({
  strictFilters: false, strictVariables: false, jsTruthy: false, lenientIf: true, cache: false,
  fs: {
    readFileSync: (file) => prep(read(file)), existsSync: (file) => fs.existsSync(file),
    readFile: async (file) => prep(read(file)), exists: async (file) => fs.existsSync(file),
    resolve: (root, file) => path.join(THEME, "snippets", file.endsWith(".liquid") ? file : file + ".liquid"),
    contains: () => true, sep: "/", dirname: path.dirname,
  },
  root: [path.join(THEME, "snippets")], extname: ".liquid",
});
const errors = [];
const BUST = Date.now();
const money = (c) => "$" + (Number(c || 0) / 100).toFixed(2);
const F = (name, fn) => engine.registerFilter(name, fn);
F("asset_url", (v) => `/theme/assets/${v}?v=${BUST}`);
F("shopify_asset_url", (v) => `https://cdn.shopify.com/shopifycloud/shopify/assets/themes_support/${v}`);
F("stylesheet_tag", (v) => `<link href="${v}" rel="stylesheet" type="text/css" media="all" />`);
F("script_tag", (v) => `<script src="${v}"></script>`);
// Shopify prints "Liquid error: invalid url input" when image_url is handed
// nothing, so an unguarded call is reported as a render error here.
let CURRENT = "";
F("image_url", (v) => {
  if (v && v.__image) return v.src;
  if (v && v.featured_image) return v.featured_image.src;
  if (v && v.preview_image) return v.preview_image.src;
  if (v && v.image && v.image.__image) return v.image.src;
  if (typeof v === "string" && v) return v;
  errors.push(`${CURRENT}: image_url on a blank value`);
  return "Liquid error: invalid url input";
});
F("img_url", (v) => (v && v.__image ? v.src : ""));
F("image_tag", (v) => `<img src="${v}" alt="">`);
F("money", money); F("money_with_currency", (c) => money(c) + " USD"); F("money_without_trailing_zeros", (c) => money(c).replace(/\.00$/, "")); F("money_without_currency", (c) => (Number(c || 0) / 100).toFixed(2));
F("t", (k) => (String(k).includes("disclaimer") ? "This site is protected by hCaptcha." : k));
const handle = (v) => String(v == null ? "" : v).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-");
F("handle", handle); F("handleize", handle);
F("within", (v) => v);
F("link_to", (v, url) => `<a href="${url}">${v}</a>`);
F("default_errors", (v) => (v ? "<ul><li>Error</li></ul>" : ""));
F("placeholder_svg_tag", (v, cls) => `<svg class="${cls || "placeholder-svg"}" viewBox="0 0 525 525" role="img"><rect width="525" height="525" fill="#e9e7e1"/></svg>`);
F("color_modify", (v, prop, amt) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(v || "").trim());
  if (!m || prop !== "alpha") return v;
  const n = parseInt(m[1], 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${amt})`;
});
F("color_lighten", (v) => v); F("color_darken", (v) => v); F("color_to_rgb", (v) => v); F("color_brightness", () => 128); F("color_extract", () => 0);
F("font_face", (font) => (font && !font.system ? `@font-face { font-family: "${font.family}"; font-weight: ${font.weight}; font-style: ${font.style}; src: local("${font.family}"); }` : ""));
F("font_modify", (font, prop, val) => (font ? Object.assign({}, font, prop === "weight" ? { weight: val === "bolder" ? Math.min(900, font.weight + 300) : val } : { style: val }) : font));
F("font_url", () => "");
F("default_pagination", (p) => (p && p.pages > 1 ? `<span class="page current">1</span> <span class="page"><a href="?page=2">2</a></span> <span class="next"><a href="?page=2">Next →</a></span>` : ""));
F("video_tag", () => `<video controls playsinline class="pdp-gallery__video"></video>`);
F("external_video_url", (v) => v); F("external_video_tag", () => `<iframe class="pdp-gallery__video"></iframe>`); F("model_viewer_tag", () => `<model-viewer class="pdp-gallery__video"></model-viewer>`); F("media_tag", () => "");
F("payment_button", () => `<div class="shopify-payment-button"><button type="button" class="shopify-payment-button__button">Buy with Shop Pay</button></div>`);
F("payment_type_svg_tag", (v) => `<svg viewBox="0 0 38 24" width="38" height="24" aria-label="${v}"><rect width="38" height="24" rx="3" fill="#ddd"/></svg>`);
F("format_code", (v) => String(v).replace(/(.{4})/g, "$1 ").trim());
F("pluralize", (n, a, b) => (Number(n) === 1 ? a : b));
F("md5", (v) => String(Math.abs(hash(v))));
F("url_param_escape", (v) => encodeURIComponent(v)); F("url_for_vendor", (v) => `/collections/vendors?q=${encodeURIComponent(v)}`); F("url_for_type", (v) => `/collections/types?q=${encodeURIComponent(v)}`);
F("time_tag", (v) => `<time>${v}</time>`); F("weight_with_unit", (v) => `${v} g`); F("customer_login_link", (v) => `<a href="/account/login">${v}</a>`);
F("metafield_tag", (v) => (v && v.value) || ""); F("camelize", (v) => v); F("highlight", (v) => v); F("sort_by", (v) => v);
F("structured_data", () => "{}"); F("inline_asset_content", () => ""); F("item_count_for_variant", () => 0); F("preload_tag", () => "");
F("json", (v) => JSON.stringify(v === undefined ? null : v, (k, val) => (k === "product" || k === "blog" || k === "preview_image" ? undefined : k === "image" && val && val.__image ? val.src : val)));

const block = (name, impl) =>
  engine.registerTag(name, {
    parse(tagToken, remainTokens) {
      this.args = tagToken.args;
      this.tpls = [];
      const stream = this.liquid.parser.parseStream(remainTokens).on(`tag:end${name}`, () => stream.stop()).on("template", (t) => this.tpls.push(t)).on("end", () => { throw new Error(`${name} not closed`); });
      stream.start();
    },
    *render(ctx, emitter) { yield* impl.call(this, ctx, emitter); },
  });
block("schema", function* () {});
block("javascript", function* () {});
block("stylesheet", function* () {});
block("style", function* (ctx, emitter) {
  emitter.write("<style data-shopify>");
  yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
  emitter.write("</style>");
});
block("form", function* (ctx, emitter) {
  const type = (/^'([^']+)'/.exec(this.args) || [])[1] || "form";
  const attrs = [];
  const re = /([\w-]+):\s*'([^']*)'/g;
  let m;
  while ((m = re.exec(this.args))) attrs.push(`${m[1]}="${m[2]}"`);
  const action = { product: "/cart/add", customer_login: "/account/login", create_customer: "/account", customer: "/contact#contact_form", contact: "/contact#contact_form", localization: "/localization", cart: "/cart", storefront_password: "/password", new_comment: "/comments", recover_customer_password: "/account/recover", customer_address: "/account/addresses", reset_customer_password: "/account/reset", activate_customer_password: "/account/activate", guest_login: "/account/login" }[type] || "/";
  emitter.write(`<form method="post" action="${action}" accept-charset="UTF-8" ${attrs.join(" ")}><input type="hidden" name="form_type" value="${type}">`);
  ctx.push({ form: { errors: null, posted_successfully: false, id: "new", first_name: "", last_name: "", address1: "", city: "", zip: "", country: "", set_as_default_checkbox: '<input type="checkbox">' } });
  yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
  ctx.pop();
  emitter.write("</form>");
});
block("paginate", function* (ctx, emitter) {
  const m = /by\s+(\S+)/.exec(this.args);
  const size = m ? Number(yield this.liquid.evalValue(m[1], ctx)) || 12 : 12;
  ctx.push({ paginate: { page_size: size, current_page: 1, current_offset: 0, items: 40, pages: Math.ceil(40 / size), parts: [], previous: null, next: { url: "?page=2", title: "Next" } } });
  yield this.liquid.renderer.renderTemplates(this.tpls, ctx, emitter);
  ctx.pop();
});
engine.registerTag("layout", { parse() {}, render() {} });

let uid = 0;
let GROUP_FORCE = false;
function* renderSection(type, key, inst, globals, emitter, prefix) {
  const schema = sectionSchemas[type];
  if (!schema) { errors.push(`missing section ${type}`); return; }
  const bdefs = Object.fromEntries((schema.blocks || []).map((b) => [b.type, b]));
  const blocks = (inst.block_order || []).map((id) => Object.assign({ id }, inst.blocks[id])).filter((b) => !b.disabled && !b.type.startsWith("shopify://")).map((b) => ({
    id: b.id, type: b.type, settings: resolveSettings((bdefs[b.type] || {}).settings, b.settings), shopify_attributes: `data-shopify-editor-block='{"id":"${b.id}"}'`,
  }));
  const section = { id: `${prefix}__${key}`, settings: resolveSettings(schema.settings, inst.settings), blocks, index: ++uid, index0: uid - 1, location: "template" };
  const tag = schema.tag || "div";
  emitter.write(`<${tag} id="shopify-section-${section.id}" class="shopify-section${schema.class ? " " + schema.class : ""}">`);
  try {
    const scope = Object.assign({}, globals, { section });
    const html = yield engine.parseAndRender(sectionSrc[type], scope, { globals: scope });
    emitter.write(html);
  } catch (e) {
    errors.push(`${type}: ${e.message.split("\n")[0]}`);
    emitter.write(`<pre style="color:red">${type}: ${String(e.message).replace(/</g, "&lt;")}</pre>`);
  }
  emitter.write(`</${tag}>`);
}
engine.registerTag("section", {
  parse(token) { this.name = token.args.replace(/['"\s]/g, ""); },
  *render(ctx, emitter) {
    // PREVIEW_NO_HEADER=1: act as if Shopify had dropped the Header section.
    if (process.env.PREVIEW_NO_HEADER && this.name === "header") return;
    const inst = (gData.sections || {})[this.name] || { type: this.name, settings: {} };
    yield* renderSection(this.name, this.name, inst, ctx.globals, emitter, "static");
  },
});
engine.registerTag("sections", {
  parse(token) { this.name = token.args.replace(/['"\s]/g, ""); },
  *render(ctx, emitter) {
    const group = loadJson(path.join(THEME, "sections", this.name + ".json"));
    for (const key of group.order) {
      const inst = group.sections[key];
      if (inst.disabled && !GROUP_FORCE && !BARE) continue;
      yield* renderSection(inst.type, key, inst, ctx.globals, emitter, `sections--1__${this.name}`);
    }
  },
});
async function driveSection(type, key, inst, globals, prefix) {
  const emitter = { html: "", write(s) { this.html += s; } };
  const gen = renderSection(type, key, inst, globals, emitter, prefix);
  let r = gen.next();
  while (!r.done) {
    let v;
    try { v = await r.value; } catch (e) { r = gen.throw(e); continue; }
    r = gen.next(v);
  }
  return emitter.html;
}

/* ── page render ───────────────────────────────────────────── */
const baseGlobals = (pageType, extra, settingsOver) => Object.assign({
  settings: makeSettings(settingsOver),
  shop: { name: "August", url: "https://august-shop.com", email: "info@august-shop.com", money_format: "${{amount}}", money_with_currency_format: "${{amount}} USD", vendors: VENDORS, types: ["Apparel", "Footwear"], customer_accounts_enabled: true, customer_accounts_optional: true, password_message: "Opening soon.", enabled_payment_types: ["visa", "master", "american_express", "shopify_pay"], description: "Streetwear, sneakers, art & music.", currency: "USD", locale: "en", published_locales: [{ iso_code: "en", primary: true }], policies: [] },
  routes: { root_url: "/", cart_url: "/dist/preview/cart.html", cart_add_url: "/cart/add", cart_change_url: "/cart/change", cart_update_url: "/cart/update", search_url: "/dist/preview/search.html", predictive_search_url: "/search/suggest", account_url: "/dist/preview/account.html", account_login_url: "/dist/preview/login.html", account_register_url: "/dist/preview/register.html", account_logout_url: "/account/logout", account_addresses_url: "/dist/preview/addresses.html", account_recover_url: "/account/recover", all_products_collection_url: "/dist/preview/collection.html", collections_url: "/collections", product_recommendations_url: "/recommendations/products" },
  request: { page_type: pageType, design_mode: false, locale: { iso_code: "en", name: "English", root_url: "/", primary: true }, path: "/", host: "august-shop.com", origin: "https://august-shop.com" },
  template: pageType, cart: { item_count: 0, total_price: 0, original_total_price: 0, items: [], currency: { iso_code: "USD", symbol: "$" }, attributes: {}, note: "", requires_shipping: true, cart_level_discount_applications: [], items_subtotal_price: 0 },
  customer: null, collections, blogs, pages, linklists, all_products: {}, articles: {},
  localization: { available_languages: [{ iso_code: "en", endonym_name: "English" }], available_countries: [{ iso_code: "US", name: "United States", currency: { iso_code: "USD", symbol: "$" } }, { iso_code: "CA", name: "Canada", currency: { iso_code: "CAD", symbol: "$" } }], language: { iso_code: "en", endonym_name: "English" }, country: { iso_code: "US", name: "United States", currency: { iso_code: "USD", symbol: "$" } } },
  content_for_header: "<!-- content_for_header -->", content_for_additional_checkout_buttons: "", additional_checkout_buttons: false, powered_by_link: "Powered by Shopify",
  page_title: "August", page_description: "Streetwear, sneakers, art & music.", canonical_url: "https://august-shop.com/", page_image: null, current_tags: null, current_page: 1,
  all_country_option_tags: '<option value="United States" data-provinces="[[&quot;Wisconsin&quot;,&quot;Wisconsin&quot;],[&quot;Illinois&quot;,&quot;Illinois&quot;]]">United States</option><option value="Canada" data-provinces="[]">Canada</option>',
  recommendations: { performed: false, products: [], products_count: 0 }, search: { performed: false, terms: "", results: [], results_count: 0, filters: [], types: ["product"], sort_by: "", sort_options: [], default_sort_by: "relevance" },
  product: null, collection: null, blog: null, article: null, page: null, gift_card: null, handle: "",
}, extra);

// Collect JS errors so a headless run can report them (<meta name="js-errors">).
// Preview-only query params: ?card=2 (home card), ?y=1200 (scroll), ?open=sheet-id.
const ERR_HOOK = `<script>window.__errs=[];addEventListener("error",function(e){window.__errs.push((e.message||"resource")+" @"+(e.filename||(e.target&&(e.target.src||e.target.href))||"")+":"+(e.lineno||""))},true);addEventListener("unhandledrejection",function(e){window.__errs.push("rejection: "+(e.reason&&e.reason.message||e.reason))});addEventListener("load",function(){var q=new URLSearchParams(location.search);setTimeout(function(){try{if(q.get("card")&&window.AugustCardStack)window.AugustCardStack.goTo(+q.get("card"));if(q.get("y")){var el=document.querySelector(q.get("in")||".page-scroll, .home-flow");if(el){el.style.scrollBehavior="auto";el.scrollTop=+q.get("y")}}if(q.get("open")&&window.Sheet)window.Sheet.open(q.get("open"))}catch(e){window.__errs.push("preview: "+e.message)}},400);setTimeout(function(){var m=document.createElement("meta");m.name="js-errors";m.content=JSON.stringify(window.__errs);document.head.appendChild(m)},1500)});</script>`;

async function renderPage(out, { template, pageType, extra = {}, settings = {}, layout = "theme", groups = false }) {
  uid = 0; bannerN = 0; GROUP_FORCE = groups; CURRENT = out;
  const globals = baseGlobals(pageType, extra, settings);
  let content = "";
  const tplPath = path.join(THEME, "templates", template);
  if (template.endsWith(".json")) {
    let data = loadJson(tplPath);
    if (data.parent) data = loadJson(path.join(path.dirname(tplPath), data.parent));
    for (const key of data.order) {
      const inst = data.sections[key];
      if (inst.disabled && !extra.__all && !BARE) continue;
      content += await driveSection(inst.type, key, inst, globals, "template--1");
    }
    if (data.layout) layout = data.layout;
    if (data.layout === false) layout = null;
  } else {
    if (/{%-?\s*layout none/.test(read(tplPath))) layout = null;
    content = await engine.parseAndRender(prep(read(tplPath)), globals, { globals }).catch((e) => { errors.push(`${template}: ${e.message.split("\n")[0]}`); return `<pre>${e.message}</pre>`; });
  }
  let html = content;
  if (layout) {
    const scope = Object.assign({}, globals, { content_for_layout: content });
    html = await engine.parseAndRender(prep(read(path.join(THEME, "layout", layout + ".liquid"))), scope, { globals: scope }).catch((e) => { errors.push(`layout ${layout} (${out}): ${e.message.split("\n")[0]}`); return `<pre>${e.message}</pre>`; });
  }
  html = html.replace("<head>", "<head>" + ERR_HOOK);
  fs.writeFileSync(path.join(OUT, out + ".html"), html);
  return html.length;
}

(async () => {
  const P0 = PRODUCTS[0];
  const coll = collections["new-arrivals"];
  const aux = blogs["august-aux"], events = blogs.events, news = blogs.news;
  const cartItems = PRODUCTS.slice(0, 2).map((p, i) => ({ id: p.variants[0].id, key: `${p.variants[0].id}:abc${i}`, title: p.title, product: p, variant: p.variants[0], quantity: 1 + i, price: p.price, final_price: p.price, original_price: p.price, line_price: p.price * (1 + i), final_line_price: p.price * (1 + i), original_line_price: p.price * (1 + i), image: p.featured_image, url: p.url, vendor: p.vendor, options_with_values: [{ name: "Size", value: "M" }], properties: {}, variant_title: "M", product_title: p.title, selling_plan_allocation: null, line_level_discount_allocations: [], discounts: [], sku: "" }));
  const cartTotal = cartItems.reduce((n, i) => n + i.line_price, 0);
  const cart = { item_count: 3, total_price: cartTotal, original_total_price: cartTotal, items: cartItems, currency: { iso_code: "USD", symbol: "$" }, attributes: {}, note: "", requires_shipping: true, cart_level_discount_applications: [], items_subtotal_price: cartTotal };
  const customer = { id: 1, name: "Alex Rivera", first_name: "Alex", last_name: "Rivera", email: "alex@example.com", orders_count: 1, total_spent: 12000, tags: [], metafields: { august: {} }, addresses: [{ id: 1, first_name: "Alex", last_name: "Rivera", address1: "1 Main St", address2: "", city: "Madison", province: "Wisconsin", province_code: "WI", zip: "53703", country: "United States", phone: "", company: "", name: "Alex Rivera", summary: "1 Main St, Madison" }], addresses_count: 1, default_address: null, orders: [] };
  customer.default_address = customer.addresses[0];
  const order = { id: 5001, name: "#5001", order_number: 5001, created_at: "2026-11-20", financial_status: "paid", financial_status_label: "Paid", fulfillment_status: "fulfilled", fulfillment_status_label: "Fulfilled", total_price: 12000, subtotal_price: 11000, shipping_price: 1000, tax_price: 0, total_discounts: 0, line_items: cartItems, customer_url: "/account/orders/abc", order_status_url: "#", cancelled: false, shipping_address: customer.addresses[0], billing_address: customer.addresses[0], shipping_methods: [{ title: "Standard", price: 1000 }], fulfillments: [{ tracking_company: "UPS", tracking_number: "1Z999", tracking_url: "#", created_at: "2026-11-21" }], discount_applications: [], tax_lines: [], email: "alex@example.com", note: "", item_count: 3, total_net_amount: 12000, cart_level_discount_applications: [], transactions: [] };
  customer.orders = [order];
  const searchRes = { performed: true, terms: "tee", results: PRODUCTS.slice(0, 8).map((p) => Object.assign({ object_type: "product" }, p)).concat([Object.assign({ object_type: "article" }, news.articles[0]), Object.assign({ object_type: "page" }, pages.about)]), results_count: 10, filters: coll.filters, types: ["product"], sort_by: "", sort_options: [], default_sort_by: "relevance" };
  const jobs = [
    ["index", { template: "index.json", pageType: "index" }],
    ["index-scroll", { template: "index.json", pageType: "index", settings: { home_layout: "scroll" } }],
    ["index-all", { template: "index.json", pageType: "index", settings: { home_layout: "scroll" }, extra: { __all: true }, groups: true }],
    ["collection", { template: "collection.json", pageType: "collection", extra: { collection: coll, __all: true } }],
    ["collection-no-usf", { template: "collection.no-usf.json", pageType: "collection", extra: { collection: collections.sale } }],
    ["product", { template: "product.json", pageType: "product", extra: { product: P0, collection: coll, recommendations: { performed: true, products: PRODUCTS.slice(4, 8), products_count: 4 } } }],
    ["product-single", { template: "product.json", pageType: "product", extra: { product: PRODUCTS[3] }, settings: { variant_form: "dropdown", cart_style: "page" } }],
    ["cart", { template: "cart.json", pageType: "cart", extra: { cart }, settings: { cart_notes_enable: true, cart_shipping_enable: true, show_free_shipping_message: true, free_shipping_limit: "225", cart_vendor_enable: true } }],
    ["cart-empty", { template: "cart.json", pageType: "cart" }],
    ["search", { template: "search.json", pageType: "search", extra: { search: searchRes } }],
    ["search-no-usf", { template: "search.no-usf.json", pageType: "search" }],
    ["blog-news", { template: "blog.json", pageType: "blog", extra: { blog: news, __all: true } }],
    ["blog-august-aux", { template: "blog.mixtapes.json", pageType: "blog", extra: { blog: aux } }],
    ["blog-events", { template: "blog.json", pageType: "blog", extra: { blog: events } }],
    ["blog-august-inn", { template: "blog.inn.json", pageType: "blog", extra: { blog: blogs["august-inn"], __all: true } }],
    ["article-plain", { template: "article.json", pageType: "article", extra: { article: news.articles[0], blog: news } }],
    ["article-mix", { template: "article.mixtape.json", pageType: "article", extra: { article: aux.articles[0], blog: aux } }],
    ["article-event", { template: "article.json", pageType: "article", extra: { article: events.articles[0], blog: events } }],
    ["page", { template: "page.json", pageType: "page", extra: { page: pages.terms } }],
    ["page-about", { template: "page.about.json", pageType: "page", extra: { page: pages.about } }],
    ["page-contact", { template: "page.contact.json", pageType: "page", extra: { page: pages.contact } }],
    ["page-faq", { template: "page.faq.json", pageType: "page", extra: { page: pages.faq } }],
    ["page-lookbook", { template: "page.lookbook.json", pageType: "page", extra: { page: pages.lookbook } }],
    ["page-story", { template: "page.story.json", pageType: "page", extra: { page: pages.story } }],
    ["page-team", { template: "page.team.json", pageType: "page", extra: { page: pages.team, __all: true } }],
    ["page-inn", { template: "page.august-inn.json", pageType: "page", extra: { page: pages["august-inn"] } }],
    ["404", { template: "404.json", pageType: "404" }],
    ["list-collections", { template: "list-collections.json", pageType: "list-collections", extra: { __all: true } }],
    ["login", { template: "customers/login.json", pageType: "customers/login" }],
    ["register", { template: "customers/register.json", pageType: "customers/register" }],
    ["account", { template: "customers/account.json", pageType: "customers/account", extra: { customer } }],
    ["addresses", { template: "customers/addresses.json", pageType: "customers/addresses", extra: { customer } }],
    ["order", { template: "customers/order.json", pageType: "customers/order", extra: { customer, order } }],
    ["activate", { template: "customers/activate_account.liquid", pageType: "customers/activate_account" }],
    ["reset", { template: "customers/reset_password.liquid", pageType: "customers/reset_password" }],
    ["password", { template: "password.json", pageType: "password" }],
    ["gift-card", { template: "gift_card.liquid", pageType: "gift_card", extra: { gift_card: { code: "abcd1234efgh5678", balance: 5000, initial_value: 5000, enabled: true, expired: false, expires_on: null, qr_identifier: "shopify-giftcard-v1-ABC", pass_url: "#", currency: "USD", last_four_characters: "5678" } } }],
  ];
  // The same pages with the data a new or sparse store has: no photos, no
  // compare-at price, no posts, no orders. Every optional value is missing.
  const bareProduct = (() => {
    const p = mkProduct(40);
    Object.assign(p, { featured_image: null, featured_media: null, images: [], media: [], compare_at_price: null, compare_at_price_max: null, compare_at_price_min: null, description: "", content: "", tags: [], vendor: "", type: "", metafields: { theme: {}, reviews: {}, august: {} } });
    p.variants.forEach((v) => Object.assign(v, { featured_image: null, featured_media: null, compare_at_price: null, sku: "" }));
    return p;
  })();
  const soldOut = (() => {
    const p = mkProduct(41);
    p.available = false; p.variants.forEach((v) => { v.available = false; v.inventory_quantity = 0; });
    p.selected_or_first_available_variant = p.variants[0]; p.first_available_variant = null;
    return p;
  })();
  const bareColl = Object.assign(mkCollection("empty"), { products: [], products_count: 0, all_products_count: 0, image: null, featured_image: null, description: "", filters: [], all_vendors: [], all_types: [], sort_options: [] });
  const bareBlog = Object.assign(mkBlog("quiet"), { articles: [], articles_count: 0, all_tags: [] });
  const bareArticle = Object.assign(mkArticle(news, 0), { image: null, excerpt: "", excerpt_or_content: "", tags: [], comments: [], comments_count: 0, comments_enabled: false, metafields: { august: {} }, user: {} });
  const newCustomer = { id: 2, name: "", first_name: "", last_name: "", email: "new@example.com", orders_count: 0, total_spent: 0, tags: [], metafields: {}, addresses: [], addresses_count: 0, default_address: null, orders: [] };
  const bareCart = { item_count: 1, total_price: 4800, original_total_price: 4800, items: [Object.assign({}, cartItems[0], { image: null, product: bareProduct, variant: bareProduct.variants[0], vendor: "", options_with_values: [], variant_title: null })], currency: { iso_code: "USD", symbol: "$" }, attributes: {}, note: null, requires_shipping: true, cart_level_discount_applications: [], items_subtotal_price: 4800 };
  jobs.push(
    ["bare-product", { template: "product.json", pageType: "product", extra: { product: bareProduct, __all: true } }],
    ["bare-soldout", { template: "product.json", pageType: "product", extra: { product: soldOut } }],
    ["bare-collection", { template: "collection.json", pageType: "collection", extra: { collection: bareColl, __all: true } }],
    ["bare-collection-nousf", { template: "collection.no-usf.json", pageType: "collection", extra: { collection: bareColl } }],
    ["bare-blog", { template: "blog.json", pageType: "blog", extra: { blog: bareBlog, __all: true } }],
    ["bare-blog-mix", { template: "blog.mixtapes.json", pageType: "blog", extra: { blog: bareBlog, __all: true } }],
    ["bare-article", { template: "article.json", pageType: "article", extra: { article: bareArticle, blog: bareBlog, __all: true } }],
    ["bare-article-mix", { template: "article.mixtape.json", pageType: "article", extra: { article: bareArticle, blog: bareBlog, __all: true } }],
    ["bare-search", { template: "search.json", pageType: "search", extra: { search: { performed: true, terms: "zzz", results: [], results_count: 0, filters: [], types: ["product"], sort_by: "", sort_options: [], default_sort_by: "relevance" } } }],
    ["bare-cart", { template: "cart.json", pageType: "cart", extra: { cart: bareCart, __all: true } }],
    ["bare-account", { template: "customers/account.json", pageType: "customers/account", extra: { customer: newCustomer } }],
    ["bare-addresses", { template: "customers/addresses.json", pageType: "customers/addresses", extra: { customer: newCustomer } }],
    ["bare-home-signed-in", { template: "index.json", pageType: "index", extra: { customer: newCustomer, cart: bareCart, __all: true }, groups: true }],
    ["bare-page-all", { template: "page.team.json", pageType: "page", extra: { page: Object.assign(mkPage("x"), { content: "" }), __all: true }, groups: true }],
  );
  const only = process.argv[2];
  for (const [name, job] of jobs) {
    if (only && !name.startsWith(only)) continue;
    const before = errors.length;
    const size = await renderPage(name, job);
    const html = read(path.join(OUT, name + ".html"));
    const objLeak = (html.replace(/<script[\s\S]*?<\/script>/g, "").match(/\[object Object\]/g) || []).length;
    console.log(`${name.padEnd(20)} ${String(size).padStart(7)} bytes ${errors.length > before ? "ERRORS: " + errors.slice(before).join(" | ") : "ok"}${objLeak ? ` ([object Object] ×${objLeak})` : ""}`);
  }
  if (!only) {
    // Section Rendering API endpoints
    for (const name of ["api-product-quickview", "api-product-grid-item", "api-product-upsell"]) {
      try {
        const scope = Object.assign(baseGlobals("product", { product: P0, recommendations: { performed: true, products: PRODUCTS.slice(1, 4), products_count: 3 } }), { section: { id: name, settings: {}, blocks: [] } });
        const html = await engine.parseAndRender(sectionSrc[name], scope, { globals: scope });
        fs.writeFileSync(path.join(OUT, name + ".html"), html);
        console.log(`${name.padEnd(20)} ${String(html.length).padStart(7)} bytes ok`);
      } catch (e) { errors.push(`${name}: ${e.message.split("\n")[0]}`); console.log(name, "ERROR", e.message.split("\n")[0]); }
    }
  }
  console.log(errors.length ? `\n${errors.length} render errors` : "\nno render errors");
  process.exit(errors.length ? 1 : 0);
})();
