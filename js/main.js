/* Tiny interactions for the UX prototype */
document.addEventListener("DOMContentLoaded", () => {
  /* Theme: nested menu sub-sub-links arrive as panel.columns
     [{ head, href, items: [{ label, href }] }] — render them in the same
     directory grid the prototype uses for brands / categories. Long
     columns are split so the grid stays scannable. */
  const COL_MAX = 14;
  const columnsHtml = (columns) => {
    const cols = columns || [];
    const cls = cols.length > 3 ? "brand-dir brand-dir--cats" : "brand-dir";
    return `<div class="${cls}" data-menu-dir>${cols
      .map(
        (col) => `
      <div class="brand-dir__col">
        ${col.image ? `<img class="morph-col-img" src="${col.image}" alt="" loading="lazy" />` : ""}
        ${
          col.head
            ? col.href
              ? `<a class="brand-dir__head" href="${col.href}">${col.head}</a>`
              : `<p class="brand-dir__head">${col.head}</p>`
            : ""
        }
        <div class="brand-dir__items${(col.items || []).length > COL_MAX ? " brand-dir__items--split" : ""}">
          ${(col.items || []).map((i) => `<a href="${i.href}">${i.label}</a>`).join("")}
        </div>
      </div>`
      )
      .join("")}</div>`;
  };
  const linksHtml = (links) =>
    `<div class="brand-dir brand-dir--links" data-menu-dir><div class="brand-dir__col">${(links || [])
      .map((i) => `<a href="${i.href}">${i.label}</a>`)
      .join("")}</div></div>`;

  /* ── Smart color search ──────────────────────────────────────
     Swatch picker for color-aware filters. Products are matched
     on the colourway in their title — "(Ultra Violet/Black)",
     "(White/White/Ftw Silver)" — so it works on the local catalog with no
     extra data; Shop.search fills in when the local match is thin. */
  const MENU_COLORS = [
    { key: "black", label: "Black", hex: "#141414", terms: ["black", "noir", "obsidian", "onyx", "jet"] },
    { key: "white", label: "White", hex: "#ffffff", terms: ["white", "ivory", "blanc", "bone", "chalk"] },
    { key: "cream", label: "Cream", hex: "#f1e9d6", terms: ["cream", "ecru", "oatmeal", "natural", "off white", "off-white", "vanilla", "eggshell"] },
    { key: "grey", label: "Grey", hex: "#9a9a96", terms: ["grey", "gray", "charcoal", "heather", "ash", "slate", "graphite", "silver", "cement", "pewter", "smoke"] },
    { key: "navy", label: "Navy", hex: "#1f2a4a", terms: ["navy", "midnight", "marine", "ink"] },
    { key: "blue", label: "Blue", hex: "#3b63b8", terms: ["blue", "cobalt", "indigo", "denim", "royal", "sky", "azure", "teal", "aqua", "turquoise", "petrol"] },
    { key: "green", label: "Green", hex: "#3d6b4a", terms: ["green", "forest", "sage", "moss", "emerald", "mint", "pine", "jade", "evergreen"] },
    { key: "olive", label: "Olive", hex: "#6b6a3c", terms: ["olive", "army", "military", "khaki", "fatigue"] },
    { key: "brown", label: "Brown", hex: "#6b4a2e", terms: ["brown", "chocolate", "mocha", "coffee", "cognac", "espresso", "walnut", "tobacco", "bark", "bison", "earth"] },
    { key: "tan", label: "Tan", hex: "#c9ad7f", terms: ["tan", "beige", "sand", "camel", "stone", "taupe", "wheat", "khaki", "dune", "sahara", "nude"] },
    { key: "red", label: "Red", hex: "#b33a2c", terms: ["red", "burgundy", "maroon", "wine", "crimson", "cherry", "scarlet", "oxblood", "brick"] },
    { key: "orange", label: "Orange", hex: "#e07a2f", terms: ["orange", "rust", "coral", "peach", "clay", "terracotta", "apricot", "tangerine"] },
    { key: "yellow", label: "Yellow", hex: "#e3c23c", terms: ["yellow", "mustard", "gold", "lemon", "sunshine", "butter", "citron"] },
    { key: "pink", label: "Pink", hex: "#e8a3b8", terms: ["pink", "rose", "blush", "salmon", "magenta", "fuchsia"] },
    { key: "purple", label: "Purple", hex: "#6e4a9e", terms: ["purple", "violet", "lavender", "lilac", "plum", "grape", "mauve", "amethyst"] },
    { key: "multi", label: "Multi", hex: "conic-gradient(#e07a2f, #e3c23c, #3d6b4a, #3b63b8, #6e4a9e, #b33a2c, #e07a2f)", terms: ["multi", "multicolor", "multi-color", "rainbow", "print", "allover", "tie dye", "tie-dye", "camo"] },
  ];
  const colorOf = (key) => MENU_COLORS.find((c) => c.key === key);
  // Prototype: the PLP search; theme: /search (routes come from AugustBootstrap).
  const searchHref = (term) => {
    const r = window.AugustBootstrap?.routes;
    return r?.search
      ? `${r.search}?q=${encodeURIComponent(term)}&type=product`
      : `collection.html?q=${encodeURIComponent(term)}`;
  };
  const colorMatch = (p, color) => {
    if (!p || !color) return false;
    const title = String(p.title || "").toLowerCase();
    // Prefer the colourway in parentheses; fall back to the whole title.
    const m = title.match(/\(([^)]+)\)\s*$/);
    const hay = ` ${(m ? m[1] : title).replace(/[\/,+&-]/g, " ")} `;
    return color.terms.some((t) => hay.includes(` ${t} `) || hay.includes(` ${t}s `));
  };
  const colorPickerHtml = (active) =>
    `<div class="color-picker" data-color-picker role="group" aria-label="Smart color search">${MENU_COLORS.map(
      (c) =>
        `<button type="button" class="color-chip${c.key === active ? " is-active" : ""}" data-color="${c.key}" aria-pressed="${c.key === active}">
          <span class="color-chip__dot" style="background:${c.hex}" aria-hidden="true"></span><span class="color-chip__label">${c.label}</span>
        </button>`
    ).join("")}</div>`;

  /* ── Inject mobile-only sheets used by the tab bar ────────────
     Kept here (not in each HTML page) so they stay in sync. */
  const injectMobileSheets = () => {
    if (!document.getElementById("search-sheet")) {
      const search = document.createElement("div");
      search.className = "sheet sheet--large";
      search.id = "search-sheet";
      search.setAttribute("data-sheet", "");
      search.setAttribute("aria-labelledby", "search-sheet-title");
      search.innerHTML = `
        <div class="sheet__backdrop" data-sheet-close></div>
        <div class="sheet__panel" data-sheet-panel>
          <div class="sheet__grabber" aria-hidden="true"></div>
          <header class="sheet__header">
            <h2 class="sheet__title" id="search-sheet-title">Search</h2>
            <button class="sheet__close" type="button" aria-label="Close" data-sheet-close>
              <svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
            </button>
          </header>
          <div class="sheet__body">
            <label class="sheet-search">
              <svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><circle cx="6" cy="6" r="4.25" stroke="currentColor" stroke-width="1.4"/><path d="M9.2 9.2L12 12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
              <input type="search" placeholder="Search products, brands, colors…" autofocus />
            </label>
            <div class="sheet-section">
              <p class="sheet-section__label">Popular</p>
              <div class="sheet-chips">
                <button type="button" class="sheet-chip" data-search-chip>Air Max</button>
                <button type="button" class="sheet-chip" data-search-chip>Samba</button>
                <button type="button" class="sheet-chip" data-search-chip>Carhartt WIP</button>
                <button type="button" class="sheet-chip" data-search-chip>Nike</button>
                <button type="button" class="sheet-chip" data-search-chip>Birkenstock</button>
                <button type="button" class="sheet-chip" data-search-chip>Sporty &amp; Rich</button>
              </div>
            </div>
            <div class="sheet-section" data-search-live hidden>
              <p class="sheet-section__label">Results</p>
              <div class="sheet-list" data-search-results></div>
              <a class="sheet-list__row" data-search-all href="collection.html">See all results</a>
            </div>
            <div class="sheet-section" data-search-idle>
              <p class="sheet-section__label">Recent</p>
              <div class="sheet-list" data-search-recents></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(search);
    }

    if (!document.getElementById("profile-sheet")) {
      const profile = document.createElement("div");
      profile.className = "sheet";
      profile.id = "profile-sheet";
      profile.setAttribute("data-sheet", "");
      profile.setAttribute("aria-labelledby", "profile-sheet-title");
      profile.innerHTML = `
        <div class="sheet__backdrop" data-sheet-close></div>
        <div class="sheet__panel" data-sheet-panel>
          <div class="sheet__grabber" aria-hidden="true"></div>
          <header class="sheet__header">
            <h2 class="sheet__title" id="profile-sheet-title">Account</h2>
            <button class="sheet__close" type="button" aria-label="Close" data-sheet-close>
              <svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
            </button>
          </header>
          <div class="sheet__body" data-profile-sheet-body>
            <!-- Hydrated by profile.js -->
          </div>
        </div>
      `;
      document.body.appendChild(profile);
    }
  };

  injectMobileSheets();

  /* ── Live navigation (prototype) ─────────────────────────────────
     scripts/dev-server.py emits window.AugustLiveMenu from the store's
     `main-menu` (same source the theme's header.liquid reads). Rebuild the
     desktop links, morph-menu tabs and mobile menu from it; the prototype's
     own panel extras (product pools, editorial card, colour links) are
     merged in by label, like the theme's "Menu item extras" blocks. */
  const handleize = (t) =>
    String(t || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const navLabel = (t) => {
    const s = String(t || "").trim();
    if (!s) return s;
    // Every word starts with a capital (theme/snippets/nav-label.liquid does
    // the same): the live menu's SHOP BY COLOR becomes "Shop By Color".
    const shout = s === s.toUpperCase() && /[A-Z]{3,}/.test(s);
    return s
      .split(/(\s+)/)
      .map((w) => {
        if (!w.trim()) return w;
        const word = shout ? w.toLowerCase() : w;
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join("");
  };
  const CAT_PAGES = { apparel: "apparel", footwear: "shoes", accessories: "accessories", objects: "objects" };
  const liveHref = (item) => {
    const url = item.url || "/";
    const title = item.title || "";
    let m;
    if (url === "/" || url === "") return "index.html";
    if (/^\/\?InfiniteColorSearch/i.test(url)) return "collection.html";
    if ((m = url.match(/^\/collections\/([a-z0-9-]+)\/?$/i))) {
      const h = m[1].toLowerCase();
      if (h === "all") return "collection.html";
      if (h === "new-arrivals") return "collection.html";
      if (h === "sale") return "sale.html";
      if (CAT_PAGES[h]) return `collection.html?cat=${CAT_PAGES[h]}`;
      const page = /clearance|sale/.test(h) ? "sale.html" : "collection.html";
      return `${page}?collection=${encodeURIComponent(h)}&title=${encodeURIComponent(title)}`;
    }
    if ((m = url.match(/^\/products\/([a-z0-9-]+)/i))) return `product.html?h=${encodeURIComponent(m[1])}`;
    if (/^\/blogs\/events/i.test(url)) return "events.html";
    if (/^\/blogs\/august-aux/i.test(url)) return "aux.html";
    if (/^\/blogs\/august-inn/i.test(url)) return "inn.html";
    if (/^\/pages\/august-inn/i.test(url)) return "inn.html";
    if (/^\/account/i.test(url)) return "account.html";
    if (/^\/cart/i.test(url)) return "cart.html";
    if (/^https?:\/\//i.test(url)) return url;
    return `https://august-shop.com${url}`;
  };

  const applyLiveMenu = () => {
    const live = window.AugustLiveMenu;
    if (!live || !Array.isArray(live.items) || !live.items.length) return;
    const extras = window.AugustProtoPanels || {};
    const built = {};
    const nav = [];
    live.items.forEach((item) => {
      const key = handleize(item.title);
      if (key === "shop-by-color") return;
      const kids = item.items || [];
      const extra = extras[key];
      const links = kids.map((k) => ({ label: navLabel(k.title), href: liveHref(k) }));
      const hasGrand = kids.some((k) => (k.items || []).length);
      const columns = hasGrand
        ? kids.map((k) => ({
            head: navLabel(k.title),
            href: k.url && k.url !== "/" ? liveHref(k) : "",
            items: (k.items || []).map((g) => ({ label: navLabel(g.title), href: liveHref(g) })),
          }))
        : [];
      const href = item.url && item.url !== "/" ? liveHref(item) : extra?.href || "collection.html";
      const isPanel = kids.length > 0 || !!(extra && (extra.links?.length || extra.pool || extra.colors));
      nav.push({ key, label: navLabel(item.title), href, panel: isPanel });
      if (!isPanel) return;
      built[key] = {
        label: navLabel(item.title),
        href,
        all: extra?.all || `Shop all ${navLabel(item.title).toLowerCase()} →`,
        directory: "none",
        colors: !!extra?.colors,
        links: kids.length ? links : extra?.links || [],
        columns,
        pool: extra?.pool || (key === "sale" ? "sale" : key === "new-arrivals" ? "new" : "all"),
        editorial: extra?.editorial || { label: "Editorial", title: navLabel(item.title), cta: "Explore →", href },
      };
      // Product tiles: the panel's own collection (new-arrivals, sale…) via the
      // Storefront proxy, so the tiles match what the live site is pushing.
      const cm = (item.url || "").match(/^\/collections\/([a-z0-9-]+)\/?$/i);
      if (cm && cm[1] !== "all" && window.AugustShop?.byCollection) {
        window.AugustShop.byCollection(cm[1], 12).then((res) => {
          const hits = (Array.isArray(res) ? res : res?.products || []).filter((p) => p.img);
          if (hits.length) built[key].products = hits;
        });
      }
    });
    if (!Object.keys(built).length) return;

    const btn = (n) =>
      `<button type="button" aria-expanded="false" data-mega-trigger="${n.key}">${n.label}</button>`;
    const link = (n) => `<a href="${n.href}">${n.label}</a>`;
    document.querySelectorAll(".nav-links").forEach((el) => {
      el.innerHTML = nav.map((n) => (n.panel ? btn(n) : link(n))).join("");
    });
    document.querySelectorAll(".morph-menu__nav").forEach((el) => {
      el.innerHTML = nav.filter((n) => n.panel).map(btn).join("");
    });
    document.querySelectorAll(".mobile-nav__links").forEach((el) => {
      const keep = [...el.querySelectorAll("a")].filter((a) => /cart\.html|account\.html/.test(a.getAttribute("href") || ""));
      el.innerHTML =
        nav
          .map((n) => `<a href="${n.href}"${n.panel ? ` data-mobile-dir="${n.key}"` : ""}>${n.label}</a>`)
          .join("") + keep.map((a) => a.outerHTML).join("");
    });
    window.AugustMegaPanels = built;
    document.documentElement.classList.add("has-live-menu");
  };

  const MEGA_TILES = 12;
  function fillMegaProducts(poolKey, curated) {
    if (!window.AugustCatalog) return;
    const all = window.AugustCatalog.PRODUCTS;
    const pool =
      Array.isArray(curated) && curated.length
        ? curated
        : poolKey === "sale"
          ? all.filter((p) => p.sale)
          : poolKey === "new"
            ? all.filter((p) => p.cat === "shoes")
            : all;
    const items = window.AugustCatalog.unique(pool);
    // Two rows of four on desktop. The markup ships with one row; clone the
    // first tile up to MEGA_TILES so every page (and the theme) gets both rows.
    const grid = document.querySelector(".morph-products");
    if (grid) {
      const want = Number(grid.dataset.megaTiles) || MEGA_TILES;
      const have = grid.querySelectorAll(".mega-product").length;
      const tpl = grid.querySelector(".mega-product");
      if (tpl) {
        for (let n = have; n < want; n++) grid.appendChild(tpl.cloneNode(true));
      }
    }
    grid?.querySelector(".morph-products__empty")?.remove();
    document.querySelectorAll(".mega-product").forEach((el, i) => {
      // Don't repeat products to pad the later rows; show a partial row instead.
      el.hidden = !items.length || (items.length >= 4 && i >= items.length);
      const p = items[i % Math.max(items.length, 1)];
      if (!p) return;
      el.href = window.AugustCatalog.href(p);
      const img = el.querySelector("img");
      if (img) {
        img.src = p.img;
        img.alt = p.title;
      }
      const price = el.querySelector(".mega-product__price");
      const title = el.querySelector(".mega-product__title");
      if (price) price.innerHTML = window.AugustCatalog.priceHtml(p);
      if (title) title.textContent = p.title;
    });
  }

  // Prototype's static mega panels — also the per-label "extras" merged into
  // the live menu (pools, editorial card, colour links, "all" labels).
  const protoPanels = {
    "new-arrivals": {
      label: "New arrivals",
      all: "Shop all new arrivals →",
      href: "collection.html",
      links: [
        { label: "This week", href: "collection.html" },
        { label: "Footwear", href: "collection.html?cat=shoes" },
        { label: "Apparel", href: "collection.html?cat=apparel" },
        { label: "Accessories", href: "collection.html?cat=accessories" },
        { label: "Men", href: "collection.html?dept=men" },
        { label: "Women", href: "collection.html?dept=women" },
      ],
      pool: "new",
    },
    brands: {
      label: "Brands",
      all: "View all brands →",
      href: "collection.html",
      links: [],
      pool: "all",
    },
    categories: {
      label: "Categories",
      all: "Shop all categories →",
      href: "collection.html",
      links: [],
      pool: "all",
    },
    sale: {
      label: "Sale",
      all: "Shop all sale →",
      href: "sale.html",
      links: [
        { label: "All sale", href: "sale.html" },
        { label: "Footwear sale", href: "sale.html?cat=shoes" },
        { label: "Apparel sale", href: "sale.html?cat=apparel" },
        { label: "Accessories sale", href: "sale.html?cat=accessories" },
        { label: "Men's sale", href: "sale.html?dept=men" },
        { label: "Women's sale", href: "sale.html?dept=women" },
      ],
      pool: "sale",
    },
  };
  window.AugustProtoPanels = protoPanels;
  applyLiveMenu();

  // Mobile nav (the live menu, when present, has already rebuilt .mobile-nav__links)
  const toggle = document.querySelector("[data-nav-toggle]");
  const panel = document.querySelector("[data-mobile-nav]");
  if (toggle && panel) {
    // Blurred scrim behind the open sheet; a sibling of .site-header so it
    // layers under the header/tab bar (z 40) but over the page.
    const header = toggle.closest(".site-header") || panel.parentElement;
    let scrim = document.querySelector(".mobile-nav__scrim");
    if (!scrim && header && header.parentElement) {
      scrim = document.createElement("div");
      scrim.className = "mobile-nav__scrim";
      scrim.setAttribute("aria-hidden", "true");
      header.parentElement.insertBefore(scrim, header);
    }
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
      panel.hidden = !open;
      panel.classList.toggle("is-open", open);
      document.body.classList.toggle("nav-open", open);
    };
    setOpen(false);
    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    if (scrim) scrim.addEventListener("click", () => setOpen(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") setOpen(false);
    });

    const dirToggles = [];
    const wireMobileDir = (label, html) => {
      // Theme: <a data-mobile-dir="brands">; prototype: match by link text
      const nav =
        panel.querySelector(`.mobile-nav__links a[data-mobile-dir="${label}"]`) ||
        [...panel.querySelectorAll(".mobile-nav__links a")].find(
          (a) => !a.hasAttribute("data-mobile-dir") && a.textContent.trim().toLowerCase() === label
        );
      if (!nav || !html) return;
      dirToggles.push(nav);
      nav.addEventListener("click", (e) => {
        e.preventDefault();
        const attr = `data-mobile-${label}`;
        let dir = panel.querySelector(`[${attr}]`);
        if (!dir) {
          nav.insertAdjacentHTML("afterend", html);
          dir = nav.nextElementSibling;
          dir?.classList.add("brand-dir--mobile");
          dir?.setAttribute(attr, "");
        } else {
          dir.hidden = !dir.hidden;
        }
        nav.classList.toggle("is-open", !dir?.hidden);
      });
    };
    const themePanels = window.AugustMegaPanels;
    if (themePanels) {
      Object.entries(themePanels).forEach(([key, data]) => {
        const explicit = data.directory && data.directory !== "none" ? data.directory : null;
        if (explicit === "colors" || data.colors) {
          const links = data.links?.length
            ? data.links
            : MENU_COLORS.map((c) => ({ label: c.label, href: searchHref(c.label) }));
          wireMobileDir(key, linksHtml(links));
        } else if (explicit === "brands" && window.AugustCatalog) {
          wireMobileDir(key, window.AugustCatalog.brandDirHtml());
        } else if (explicit === "categories" && window.AugustCatalog) {
          wireMobileDir(key, window.AugustCatalog.catDirHtml());
        } else if (data.columns && data.columns.length) {
          wireMobileDir(key, columnsHtml(data.columns));
        } else if (data.links && data.links.length) {
          wireMobileDir(key, linksHtml(data.links));
        }
      });
    } else if (window.AugustCatalog) {
      wireMobileDir("brands", window.AugustCatalog.brandDirHtml());
      wireMobileDir("categories", window.AugustCatalog.catDirHtml());
    }

    panel.addEventListener("click", (e) => {
      const link = e.target.closest("a");
      if (!link || dirToggles.includes(link)) return;
      setOpen(false);
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setOpen(false);
    });
  }

  // Expanding mega menu (island-morph-card)
  const header = document.querySelector(".site-header");
  const morph = document.querySelector("[data-morph-menu]");
  const backdrop = document.querySelector("[data-mega-backdrop]");
  const megaTriggers = document.querySelectorAll("[data-mega-trigger]");
  const megaClose = document.querySelectorAll("[data-mega-close]");
  const megaLabel = document.querySelector("[data-mega-label]");
  const megaLinks = document.querySelector("[data-mega-links]");
  const megaAll = document.querySelector("[data-mega-all]");

  // Theme: sections/header.liquid emits window.AugustMegaPanels; prototype:
  // the live menu (applyLiveMenu above) or the static protoPanels.
  const megaPanels = window.AugustMegaPanels || protoPanels;

  const headerDesktop = document.querySelector(".header-desktop");

  let megaSection = null;
  let previewSeq = 0;
  const setMegaOpen = (open, section) => {
    if (!header || !morph) return;
    if (open && section) megaSection = section;
    previewSeq += 1; // cancel any in-flight in-menu preview
    header.classList.toggle("is-mega-open", open);
    document.body.classList.toggle("mega-open", open);
    morph.setAttribute("aria-hidden", String(!open));
    if (headerDesktop) {
      if (open) headerDesktop.setAttribute("inert", "");
      else headerDesktop.removeAttribute("inert");
    }
    if (backdrop) {
      backdrop.hidden = !open;
      backdrop.setAttribute("aria-hidden", String(!open));
    }

    megaTriggers.forEach((btn) => {
      const active = open && btn.getAttribute("data-mega-trigger") === section;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-expanded", String(active));
    });

    const megaBody = document.querySelector(".morph-menu__body");
    const panelData = (open && section && megaPanels[section]) || null;
    const hasColumns = !!(panelData?.columns && panelData.columns.length);
    // Colour picker panels keep the tiles layout; the swatches live in the links column.
    const isColors = !!(panelData && (panelData.colors || panelData.directory === "colors"));
    const directory = isColors
      ? null
      : panelData?.directory && panelData.directory !== "none"
        ? panelData.directory
        : hasColumns
          ? "menu"
          : section === "brands" || section === "categories"
            ? section
            : null;
    const isDirectory = !!(open && directory);
    megaBody?.classList.toggle("is-directory", isDirectory);

    if (panelData) {
      const data = panelData;
      if (megaLabel) {
        megaLabel.textContent = data.label;
        megaLabel.hidden = isDirectory;
      }
      if (megaAll) {
        megaAll.textContent = data.all;
        megaAll.href = data.href || "collection.html";
        megaAll.hidden = isDirectory;
      }
      if (data.editorial) {
        const ed = document.querySelector("[data-mega-editorial]");
        if (ed) {
          if (data.editorial.href) ed.href = data.editorial.href;
          const set = (sel, text) => {
            const el = ed.querySelector(sel);
            if (el && text != null) el.textContent = text;
          };
          set("[data-mega-editorial-label]", data.editorial.label);
          set("[data-mega-editorial-title]", data.editorial.title);
          set("[data-mega-editorial-cta]", data.editorial.cta);
          // Theme: the header's "Image" blocks give the card a photo, an
          // overlay, a shape and the title / button styling chosen there.
          const e = data.editorial;
          let img = ed.querySelector("img[data-mega-editorial-img]");
          if (e.image) {
            if (!img) {
              img = document.createElement("img");
              img.setAttribute("data-mega-editorial-img", "");
              img.alt = "";
              ed.prepend(img);
            }
            if (img.getAttribute("src") !== e.image) img.src = e.image;
            ed.style.setProperty("--ov", String(e.overlay || 0));
            ed.style.setProperty("--ov-color", e.overlayColor || "#000");
            if (e.ratio > 0) ed.style.setProperty("--ed-ratio", String(e.ratio));
            else ed.style.removeProperty("--ed-ratio");
          } else if (img) {
            img.remove();
          }
          ed.classList.toggle("has-image", !!e.image);
          if (ed.dataset.edClasses) ed.classList.remove(...ed.dataset.edClasses.split(" ").filter(Boolean));
          const extra = [e.titleColor, e.buttonStyle ? "cta--" + e.buttonStyle : "", e.buttonColor ? "cta-" + e.buttonColor : ""]
            .filter(Boolean)
            .join(" ");
          ed.dataset.edClasses = extra;
          if (extra) ed.classList.add(...extra.split(" "));
        }
      }
      if (megaLinks) {
        if (isColors) {
          megaLinks.innerHTML = colorPickerHtml();
        } else if (directory === "menu") {
          megaLinks.innerHTML = columnsHtml(data.columns);
        } else if (directory === "brands" && window.AugustCatalog) {
          megaLinks.innerHTML = window.AugustCatalog.brandDirHtml();
        } else if (directory === "categories" && window.AugustCatalog) {
          megaLinks.innerHTML = window.AugustCatalog.catDirHtml();
        } else {
          megaLinks.innerHTML = data.links
            .map((item) =>
              typeof item === "string"
                ? `<a href="collection.html">${item}</a>`
                : `<a href="${item.href}">${item.label}</a>`
            )
            .join("");
        }
      }
      if (!isDirectory) fillMegaProducts(data.pool, data.products);
    }
  };

  megaTriggers.forEach((btn) => {
    btn.addEventListener("click", () => {
      const section = btn.getAttribute("data-mega-trigger");
      const already =
        header.classList.contains("is-mega-open") &&
        btn.getAttribute("aria-expanded") === "true";
      setMegaOpen(!already, section);
    });
  });

  megaClose.forEach((btn) => {
    btn.addEventListener("click", () => setMegaOpen(false));
  });

  // ── Browse inside the menu ─────────────────────────────────────
  // Sub-links, directory entries and column heads preview their products in
  // the tile grid instead of leaving the page. Product tiles, "Shop all" and
  // the editorial card still navigate. Works on prototype URLs
  // (collection.html?brand=…) and theme URLs (/collections/handle).
  // Products for a swatch: local colourway match first, Shop.search to top up.
  const colorProducts = async (color) => {
    const Cat = window.AugustCatalog;
    const Shop = window.AugustShop;
    const local = Cat ? Cat.PRODUCTS.filter((p) => colorMatch(p, color)) : [];
    if (local.length >= 8 || !Shop?.search) return local;
    try {
      const extra = await Shop.search(color.label, 24);
      const list = (Array.isArray(extra) ? extra : extra?.products || []).filter((p) => colorMatch(p, color));
      const seen = new Set(local.map((p) => String(p.id)));
      return local.concat(list.filter((p) => !seen.has(String(p.id))));
    } catch {
      return local;
    }
  };

  const menuPreviewFetch = (href) => {
    const Shop = window.AugustShop;
    const Cat = window.AugustCatalog;
    let u;
    try {
      u = new URL(href, location.href);
    } catch {
      return null;
    }
    if (u.origin !== location.origin) return null;
    const q = u.searchParams;
    const path = u.pathname;
    const local = (fn) => Promise.resolve(Cat ? Cat.PRODUCTS.filter(fn) : []);
    const asList = (r) => (Array.isArray(r) ? r : r?.products || []);
    const term = q.get("q");
    if (term) {
      // Colour links (collection.html?q=Black) match the colourway locally;
      // anything else is a plain search.
      const color = MENU_COLORS.find((c) => c.label.toLowerCase() === term.trim().toLowerCase());
      if (color) return colorProducts(color);
      return Shop?.search ? Shop.search(term, 24).then(asList) : local(() => false);
    }
    const brand = q.get("brand") || (/\/collections\/vendors\/?$/.test(path) ? q.get("q") : null);
    if (brand) {
      return Shop?.byBrand
        ? Shop.byBrand(brand, 24).then(asList)
        : local((p) => (Cat ? Cat.brandMatch(p.brand, [brand]) : p.brand === brand));
    }
    if (q.get("cat")) {
      const c = q.get("cat");
      return local((p) => p.cat === c);
    }
    if (q.get("type")) {
      const t = q.get("type");
      return local((p) => p.type === t);
    }
    const coll = q.get("collection") || (path.match(/\/collections\/([^/?#]+)\/?$/) || [])[1] || "";
    if (coll && coll !== "all" && coll !== "vendors" && Shop?.byCollection) {
      return Shop.byCollection(coll, 24).then(asList);
    }
    if (/sale\.html$/.test(path) || /sale|clearance/i.test(coll) || q.get("sale")) return local((p) => p.sale);
    if (/collection\.html$/.test(path) || coll === "all") return local(() => true);
    return null;
  };

  const previewInMenu = (a, fetcher) => {
    const label = a.textContent.trim();
    const href = a.getAttribute("href");
    const megaBody = document.querySelector(".morph-menu__body");
    const grid = document.querySelector(".morph-products");
    if (megaBody?.classList.contains("is-directory") && megaLinks) {
      // Collapse the directory to the clicked entry's column, with a way back.
      const col = a.closest(".brand-dir__col");
      const siblings = col ? [...col.querySelectorAll("a:not(.brand-dir__head)")] : [a];
      const parent = megaPanels[megaSection] || {};
      megaLinks.innerHTML =
        `<a class="morph-links__back" href="${parent.href || "#"}" data-mega-back>← ${parent.label || "Back"}</a>` +
        siblings
          .map(
            (s) =>
              `<a href="${s.getAttribute("href")}"${s === a ? ' class="is-active"' : ""}>${s.textContent.trim()}</a>`
          )
          .join("");
      megaBody.classList.remove("is-directory");
      if (megaLabel) megaLabel.hidden = false;
      if (megaAll) megaAll.hidden = false;
    } else if (megaLinks) {
      megaLinks.querySelectorAll("a").forEach((l) => l.classList.toggle("is-active", l === a));
    }
    if (megaLabel) megaLabel.textContent = label;
    if (megaAll) {
      megaAll.textContent = `Shop all ${label} →`;
      megaAll.href = href;
    }
    grid?.classList.add("is-loading");
    const seq = ++previewSeq;
    fetcher
      .then((items) => (items || []).filter((p) => p && p.img))
      .catch(() => [])
      .then((list) => {
        if (seq !== previewSeq) return;
        grid?.classList.remove("is-loading");
        fillMegaProducts("all", list);
        if (!list.length && grid) {
          grid.insertAdjacentHTML(
            "beforeend",
            `<p class="morph-products__empty">Nothing to preview here yet. <a href="${href}">Open ${label} →</a></p>`
          );
        }
      });
  };

  if (morph) {
    morph.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-color]");
      if (chip && morph.contains(chip)) {
        const color = colorOf(chip.getAttribute("data-color"));
        if (!color) return;
        morph.querySelectorAll("[data-color]").forEach((c) => {
          const on = c === chip;
          c.classList.toggle("is-active", on);
          c.setAttribute("aria-pressed", String(on));
        });
        if (megaLabel) megaLabel.textContent = color.label;
        if (megaAll) {
          megaAll.textContent = `Shop all ${color.label.toLowerCase()} →`;
          megaAll.href = searchHref(color.label);
        }
        const grid = document.querySelector(".morph-products");
        grid?.classList.add("is-loading");
        const seq = ++previewSeq;
        colorProducts(color)
          .catch(() => [])
          .then((list) => {
            if (seq !== previewSeq) return;
            grid?.classList.remove("is-loading");
            const items = (list || []).filter((p) => p && p.img);
            fillMegaProducts("all", items);
            if (!items.length && grid) {
              grid.insertAdjacentHTML(
                "beforeend",
                `<p class="morph-products__empty">Nothing in ${color.label.toLowerCase()} right now. <a href="${megaAll?.href || "collection.html"}">Search ${color.label.toLowerCase()} →</a></p>`
              );
            }
          });
        return;
      }
      const a = e.target.closest("a");
      if (!a || !morph.contains(a)) return;
      if (a.hasAttribute("data-mega-back")) {
        e.preventDefault();
        setMegaOpen(true, megaSection);
        return;
      }
      if (!a.closest("[data-mega-links]")) return; // tiles, "Shop all", editorial, wordmark navigate
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new-tab intent
      const fetcher = menuPreviewFetch(a.getAttribute("href") || "");
      if (!fetcher) return;
      e.preventDefault();
      previewInMenu(a, fetcher);
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", () => setMegaOpen(false));
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") setMegaOpen(false);
  });

  // Size pills + gallery thumbs
  document.querySelectorAll("[data-size-group], .pdp-thumbs").forEach((group) => {
    group.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn || !group.contains(btn)) return;
      group.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
    });
  });

  // Tabs
  document.querySelectorAll("[data-tabs]").forEach((root) => {
    const buttons = root.querySelectorAll("[data-tab]");
    const panels = root.querySelectorAll("[data-panel]");
    buttons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-tab");
        buttons.forEach((b) => b.classList.toggle("is-active", b === btn));
        panels.forEach((p) => p.classList.toggle("is-active", p.getAttribute("data-panel") === id));
      });
    });
  });

  /* ══════════════════════════════════════════════════════════
     LIVE STORE LAYER — real catalog everywhere.
     Port note: PLP → Liquid collection templates + filter params;
     bag badge → cart item_count; search → /search?q=.
     ══════════════════════════════════════════════════════════ */

  /* ── Bag badge: live count on every page ─────────────────── */
  const syncBadges = () => {
    if (!window.AugustCart) return;
    const n = window.AugustCart.count();
    document.querySelectorAll(".tabbar__badge").forEach((b) => {
      b.textContent = String(n);
      b.hidden = n === 0;
    });
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      if (el.closest("[data-cart-list], .cart-page__count")) return;
      el.textContent = String(n);
      if (el.classList.contains("bag-link__count")) el.hidden = n === 0;
    });
    document.querySelectorAll("[data-bag-count]").forEach((el) => {
      el.textContent = n > 0 ? `${n} item${n === 1 ? "" : "s"}` : "";
    });
  };
  syncBadges();
  window.addEventListener("august:cart-changed", syncBadges);

  /* ── Search: live results from august-shop.com via /api/search ── */
  const goSearch = (q) => {
    const query = String(q || "").trim();
    if (query) location.href = `collection.html?q=${encodeURIComponent(query)}`;
  };

  const paintSuggest = (host, products, q, opts = {}) => {
    if (!host) return;
    const Shop = window.AugustShop;
    const chips = Shop?.suggestChipsHtml?.(q) || "";
    const rows = products.length && Shop ? products.map((p) => Shop.resultRow(p)).join("") : "";
    const seeAll =
      opts.seeAll === false
        ? ""
        : `<a class="sheet-list__row" href="collection.html?q=${encodeURIComponent(q)}">See all results</a>`;
    if (!chips && !products.length) {
      host.innerHTML =
        opts.pending || !q ? "" : `<p class="search-suggest__empty">No matches for “${q}”</p>`;
      return;
    }
    host.innerHTML = chips + rows + seeAll;
  };

  const bindLiveSearch = (input, panel) => {
    let timer = 0;
    let seq = 0;
    const run = async () => {
      const q = input.value.trim();
      const live = document.querySelector("[data-search-live]");
      const idle = document.querySelector("[data-search-idle]");
      const all = document.querySelector("[data-search-all]");
      if (q.length < 2) {
        if (panel) {
          panel.hidden = true;
          panel.innerHTML = "";
        }
        if (live) live.hidden = true;
        if (idle) idle.hidden = false;
        return;
      }
      const ticket = ++seq;
      if (panel) {
        panel.hidden = false;
        paintSuggest(panel, [], q, { pending: true });
      }
      const results = document.querySelector("[data-search-results]");
      if (results) paintSuggest(results, [], q, { seeAll: false, pending: true });
      if (all) all.href = `collection.html?q=${encodeURIComponent(q)}`;
      if (live) live.hidden = false;
      if (idle) idle.hidden = true;
      const products = await window.AugustShop.search(q, 8);
      if (ticket !== seq) return;
      if (panel) paintSuggest(panel, products, q);
      if (results) paintSuggest(results, products, q, { seeAll: false });
    };
    input.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(run, 180);
    });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        goSearch(input.value);
      } else if (e.key === "Escape" && panel) {
        panel.hidden = true;
      }
    });
    input.addEventListener("focus", () => {
      if (input.value.trim().length >= 2) run();
    });
  };

  document.querySelectorAll('input[type="search"]').forEach((input) => {
    const field = input.closest(".search-field");
    let panel = null;
    if (field && !input.closest("[data-sheet]")) {
      const host = field.parentElement;
      if (host) {
        host.classList.add("search-host");
        panel = host.querySelector(".search-suggest");
        if (!panel) {
          panel = document.createElement("div");
          panel.className = "search-suggest";
          panel.hidden = true;
          field.insertAdjacentElement("afterend", panel);
        }
      }
    }
    bindLiveSearch(input, panel);
  });

  document.addEventListener("pointerdown", (e) => {
    document.querySelectorAll(".search-suggest").forEach((panel) => {
      if (!panel.hidden && !panel.parentElement.contains(e.target)) panel.hidden = true;
    });
  });

  document.querySelectorAll("[data-search-chip]").forEach((chip) => {
    chip.addEventListener("click", () => goSearch(chip.textContent));
  });

  if (window.AugustCatalog) {
    const recents = document.querySelector("[data-search-recents]");
    if (recents) {
      recents.innerHTML = window.AugustCatalog.PRODUCTS.slice(0, 4)
        .map(
          (p) => `
        <a class="sheet-list__row" href="${window.AugustCatalog.href(p)}">
          <span>${p.title}</span>
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true"><path d="M3 1l4 4-4 4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </a>`
        )
        .join("");
    }
    const firstPanel = megaPanels[Object.keys(megaPanels)[0]];
    fillMegaProducts(firstPanel?.pool || "new", firstPanel?.products);
  }

  /* ── PLP: render the grid from the real catalog ───────────── */
  const grid = document.querySelector(".plp-main .product-grid");
  if (grid && window.AugustCatalog) {
    const params = new URLSearchParams(location.search);
    const isSalePage = /sale\.html$/i.test(location.pathname) || !!grid.closest("[data-plp-sale]");
    const catParam = params.get("cat");
    const catAlias = catParam === "footwear" ? "shoes" : catParam;

    const state = {
      q: (params.get("q") || "").toLowerCase(),
      dept: params.get("dept") || "all",
      cats: catAlias && catAlias !== "all" ? [catAlias] : [],
      sale: isSalePage || params.get("sale") === "1",
      feed: !!params.get("feed"),
      brands: params.get("brand") ? [params.get("brand")] : [],
      collection: (params.get("collection") || "").toLowerCase(),
      collectionTitle: params.get("title") || "",
      type: params.get("type") || "",
      sort: params.get("sort") || "featured",
      price: null,
      colors: params.get("color") ? [params.get("color")] : [],
      sizes: params.get("size") ? [params.get("size")] : [],
    };

    if (params.get("price")) {
      const token = params.get("price");
      const [min, max] = token.split("-").map(Number);
      if (!Number.isNaN(min) && !Number.isNaN(max)) state.price = { min, max, token };
    }

    const sheet = document.getElementById("filter-sheet");
    const brandHost =
      sheet?.querySelector("[data-filter-brands]") ||
      sheet?.querySelector("[data-filter-brand]")?.parentElement;
    // Theme: Liquid already rendered this collection's vendors as chips
    if (brandHost && !brandHost.querySelector("[data-filter-brand]")) {
      brandHost.setAttribute("data-filter-brands", "");
      brandHost.innerHTML = window.AugustCatalog
        .brands()
        .map(
          (b) =>
            `<button type="button" class="sheet-chip${state.brands.includes(b) ? " is-selected" : ""}" data-filter-brand="${b}">${b}</button>`
        )
        .join("");
    }

    let liveHits = null;
    let liveHitsRaw = null;

    const matches = (p) => {
      if (state.q && !liveHits && !(`${p.brand} ${p.title}`.toLowerCase().includes(state.q))) return false;
      if (state.dept !== "all" && p.dept !== state.dept && p.dept !== "unisex") return false;
      if (state.cats.length && !state.cats.includes(p.cat)) return false;
      if (state.type && p.type !== state.type) return false;
      if (state.sale && !p.sale) return false;
      if (state.brands.length && !window.AugustCatalog.brandMatch(p.brand, state.brands)) return false;
      if (state.price && (p.price < state.price.min || p.price > state.price.max)) return false;
      if (state.colors.length && !state.colors.some((key) => colorMatch(p, colorOf(key)))) return false;
      if (state.sizes.length) {
        const sizes = Array.isArray(p.sizes) ? p.sizes.map((s) => String(s).toLowerCase()) : [];
        if (!state.sizes.some((size) => sizes.includes(String(size).toLowerCase()))) return false;
      }
      return true;
    };

    const sorted = (items) => {
      const out = [...items];
      if (state.sort === "price-asc") out.sort((a, b) => a.price - b.price);
      else if (state.sort === "price-desc") out.sort((a, b) => b.price - a.price);
      else if (state.sort === "newest") out.reverse();
      return out;
    };

    const islandText = (n) => {
      const dept = state.dept === "men" ? "Men's " : state.dept === "women" ? "Women's " : "";
      const typeName = state.type ? window.AugustCatalog.typeLabel(state.type) : "";
      const cat =
        typeName ||
        (state.cats.length === 1
          ? state.cats[0] === "shoes"
            ? "footwear"
            : state.cats[0]
          : "everything");
      const sale = state.sale ? " on sale" : "";
      const count = `${n} product${n === 1 ? "" : "s"}`;
      if (state.q) return `Results for “${state.q}” · ${count}`;
      if (state.collection) {
        const name = state.collectionTitle || state.collection.replace(/-/g, " ");
        const extra = state.dept !== "all" || state.cats.length || state.type || state.price ? ` — ${dept}${cat}` : "";
        return `${name}${extra}${state.sale && !/sale|clearance/i.test(name) ? sale : ""} · ${count}`;
      }
      if (state.feed) return `Your feed — ${dept}${cat}${sale} · ${count}`;
      if (state.brands.length === 1 && !state.cats.length && state.dept === "all" && !state.type)
        return `${state.brands[0]}${sale} · ${count}`;
      if (state.dept !== "all" || state.cats.length || state.type || state.sale || state.brands.length || state.price || state.colors.length || state.sizes.length)
        return `${dept}${cat}${sale}${state.brands.length ? " · " + state.brands.join(", ") : ""} · ${count}`;
      // Theme: the collection section renders its own intro (title/description)
      const serverDefault = document.querySelector(".plp-intro__island p")?.getAttribute("data-island-default");
      if (serverDefault) return serverDefault;
      return `New arrivals from Nike, Adidas, Carhartt WIP, and more · ${count}`;
    };

    const activeFilterCount = () => {
      let n = 0;
      if (state.dept !== "all") n += 1;
      if (state.cats.length) n += 1;
      if (state.type) n += 1;
      if (state.brands.length) n += 1;
      if (state.price) n += 1;
      if (state.colors.length) n += 1;
      if (state.sizes.length) n += 1;
      if (state.sort !== "featured") n += 1;
      if (state.sale && !isSalePage) n += 1;
      return n;
    };

    const readSheet = () => {
      if (!sheet) return;
      state.brands = [...sheet.querySelectorAll("[data-filter-brand].is-selected")].map((c) =>
        c.getAttribute("data-filter-brand")
      );
      state.cats = [...sheet.querySelectorAll("[data-filter-cat].is-selected")].map((c) => {
        const v = c.getAttribute("data-filter-cat");
        return v === "footwear" ? "shoes" : v;
      });
      state.colors = [...sheet.querySelectorAll("[data-filter-color].is-active")].map((c) => c.getAttribute("data-filter-color"));
      state.sizes = [...sheet.querySelectorAll("[data-filter-size].is-selected")].map((c) => c.getAttribute("data-filter-size"));
      state.dept =
        sheet.querySelector("[data-filter-dept].is-selected")?.getAttribute("data-filter-dept") || "all";
      const priceChip = sheet.querySelector("[data-filter-price].is-selected");
      if (priceChip) {
        const token = priceChip.getAttribute("data-filter-price");
        const [min, max] = token.split("-").map(Number);
        state.price = { min, max, token };
      } else {
        state.price = null;
      }
      state.sort =
        sheet.querySelector("[data-filter-sort].is-active")?.getAttribute("data-filter-sort") || "featured";
      const saleToggle = sheet.querySelector("[data-filter-sale]");
      if (saleToggle) state.sale = isSalePage || saleToggle.checked;
    };

    const syncSheet = () => {
      if (!sheet) return;
      sheet.querySelectorAll("[data-filter-sort]").forEach((row) => {
        const on = row.getAttribute("data-filter-sort") === state.sort;
        row.classList.toggle("is-active", on);
        row.setAttribute("aria-checked", String(on));
      });
      sheet.querySelectorAll("[data-filter-dept]").forEach((chip) => {
        chip.classList.toggle("is-selected", chip.getAttribute("data-filter-dept") === state.dept);
      });
      sheet.querySelectorAll("[data-filter-cat]").forEach((chip) => {
        const v =
          chip.getAttribute("data-filter-cat") === "footwear"
            ? "shoes"
            : chip.getAttribute("data-filter-cat");
        chip.classList.toggle("is-selected", state.cats.includes(v));
      });
      sheet.querySelectorAll("[data-filter-brand]").forEach((chip) => {
        const value = chip.getAttribute("data-filter-brand");
        chip.classList.toggle("is-selected", window.AugustCatalog.brandMatch(value, state.brands));
      });
      sheet.querySelectorAll("[data-filter-color]").forEach((chip) => {
        const on = state.colors.includes(chip.getAttribute("data-filter-color"));
        chip.classList.toggle("is-active", on);
        chip.setAttribute("aria-pressed", String(on));
      });
      sheet.querySelectorAll("[data-filter-size]").forEach((chip) => {
        chip.classList.toggle("is-selected", state.sizes.includes(chip.getAttribute("data-filter-size")));
      });
      sheet.querySelectorAll("[data-filter-price]").forEach((chip) => {
        chip.classList.toggle("is-selected", state.price?.token === chip.getAttribute("data-filter-price"));
      });
      const saleToggle = sheet.querySelector("[data-filter-sale]");
      if (saleToggle) saleToggle.checked = state.sale;
    };

    const renderPLP = () => {
      const Cat = window.AugustCatalog;
      const pool = Cat.visible(liveHitsRaw || liveHits || Cat.PRODUCTS);
      let items = pool.filter(matches);
      items = state.sort === "featured" ? Cat.prefer(items) : sorted(items);
      grid.innerHTML = items.length
        ? items.map(Cat.cardHtml).join("")
        : '<p class="plp-empty">Nothing matches — try another search or clear a filter.</p>';
      const island = document.querySelector(".plp-intro__island p");
      if (island) island.textContent = islandText(items.length);
      const eyebrow = document.querySelector("[data-filter-eyebrow]");
      if (eyebrow) eyebrow.textContent = `${items.length} product${items.length === 1 ? "" : "s"}`;
      const countBadge = document.querySelector("[data-filter-count]");
      if (countBadge) {
        const n = activeFilterCount();
        countBadge.textContent = String(n);
        countBadge.hidden = n === 0;
      }
    };

    syncSheet();

    const heading = document.querySelector(".plp-main > h1");
    if (heading && state.brands.length === 1) heading.textContent = state.brands[0];
    if (state.brands.length === 1) document.title = `${state.brands[0]} — August`;
    if (state.collection && state.collectionTitle) {
      if (heading) heading.textContent = state.collectionTitle;
      document.title = `${state.collectionTitle} — August`;
    }

    const mergeBrandHits = (live) => {
      const local = window.AugustCatalog.PRODUCTS.filter((p) =>
        window.AugustCatalog.brandMatch(p.brand, state.brands)
      );
      const seen = new Set();
      const out = [];
      for (const p of [...(live || []), ...local]) {
        const key = p.handle || p.id || p.title;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(p);
      }
      return out;
    };

    const cardMatchesPref = (card, detail) => {
      const id = card.getAttribute("data-product-id") || "";
      const href = card.getAttribute("href") || "";
      let pid = "";
      let handle = "";
      try {
        const params = new URL(href, location.href).searchParams;
        pid = params.get("p") || "";
        handle = params.get("h") || "";
      } catch {}
      const keys = [
        detail?.id,
        detail?.handle,
        detail?.product?.id,
        detail?.product?.handle,
        detail?.item?.id,
        detail?.item?.handle,
      ]
        .filter(Boolean)
        .map(String);
      if (keys.length && keys.some((k) => k === id || k === pid || k === handle)) return true;
      return window.AugustCatalog.isHidden({ id: id || pid, handle });
    };

    const refreshFromPrefs = (e) => {
      const detail = e?.detail;
      grid.querySelectorAll(".product-card").forEach((card) => {
        if (cardMatchesPref(card, detail)) card.remove();
      });
      renderPLP();
    };

    window.addEventListener("august:swipe", refreshFromPrefs);
    window.addEventListener("august:profile-changed", refreshFromPrefs);

    if (state.q && window.AugustShop) {
      grid.innerHTML = '<p class="plp-empty">Searching the shop…</p>';
      window.AugustShop.search(state.q, 48).then((hits) => {
        liveHitsRaw = hits.length ? hits : null;
        liveHits = liveHitsRaw ? window.AugustCatalog.visible(hits) : null;
        hits.forEach((p) => window.AugustShop.remember(p));
        renderPLP();
      });
    } else if (state.collection && window.AugustShop?.byCollection) {
      grid.innerHTML = '<p class="plp-empty">Loading…</p>';
      window.AugustShop.byCollection(state.collection, 48).then((res) => {
        const hits = Array.isArray(res) ? res : res?.products || [];
        if (!state.collectionTitle && res?.title) {
          state.collectionTitle = res.title;
          if (heading) heading.textContent = res.title;
          document.title = `${res.title} — August`;
        }
        hits.forEach((p) => window.AugustShop.remember?.(p));
        liveHitsRaw = hits.length ? hits : null;
        liveHits = liveHitsRaw ? window.AugustCatalog.visible(liveHitsRaw) : null;
        if (!liveHitsRaw) {
          grid.innerHTML = '<p class="plp-empty">This collection is empty right now.</p>';
          return;
        }
        renderPLP();
      });
    } else if (state.brands.length && window.AugustShop?.byBrand) {
      grid.innerHTML = '<p class="plp-empty">Loading this brand…</p>';
      window.AugustShop.byBrand(state.brands[0], 48).then((hits) => {
        liveHitsRaw = mergeBrandHits(hits);
        liveHits = window.AugustCatalog.visible(liveHitsRaw);
        renderPLP();
      });
    } else {
      renderPLP();
    }

    const exclusiveSelect = (chips, target) => {
      const on = !target.classList.contains("is-selected");
      chips.forEach((c) => c.classList.remove("is-selected"));
      if (on) target.classList.add("is-selected");
    };

    sheet?.addEventListener("click", (e) => {
      const sort = e.target.closest("[data-filter-sort]");
      const chip = e.target.closest(".sheet-chip, .color-chip");
      if (sort) {
        sheet.querySelectorAll("[data-filter-sort]").forEach((row) => {
          const on = row === sort;
          row.classList.toggle("is-active", on);
          row.setAttribute("aria-checked", String(on));
        });
        readSheet();
        renderPLP();
        return;
      }
      if (!chip || !sheet.contains(chip)) return;
      if (chip.hasAttribute("data-filter-color")) {
        chip.classList.toggle("is-active");
        chip.setAttribute("aria-pressed", chip.classList.contains("is-active") ? "true" : "false");
      } else if (chip.hasAttribute("data-filter-dept")) {
        sheet.querySelectorAll("[data-filter-dept]").forEach((c) => c.classList.toggle("is-selected", c === chip));
      } else if (chip.hasAttribute("data-filter-price")) {
        exclusiveSelect([...sheet.querySelectorAll("[data-filter-price]")], chip);
      } else {
        chip.classList.toggle("is-selected");
      }
      readSheet();
      renderPLP();
    });

    sheet?.querySelector("[data-filter-sale]")?.addEventListener("change", () => {
      readSheet();
      renderPLP();
    });

    sheet?.querySelector("[data-filter-apply]")?.addEventListener("click", () => {
      readSheet();
      renderPLP();
    });

    sheet?.querySelector("[data-filter-clear]")?.addEventListener("click", () => {
      state.dept = "all";
      state.cats = [];
      state.type = "";
      state.brands = [];
      state.colors = [];
      state.sizes = [];
      state.sort = "featured";
      state.price = null;
      state.sale = isSalePage;
      syncSheet();
      renderPLP();
    });
  }

  /* ── Home: shelves render from the real catalog ───────────── */
  // Theme: the home section renders curated collections server-side
  // ([data-card-stack] + [data-shelf-curated]) — leave them alone.
  const homeCurated = !!document.querySelector(".page--home [data-shelf-curated]");
  if (document.querySelector(".page--home") && window.AugustCatalog && !homeCurated) {
    const all = window.AugustCatalog.PRODUCTS;
    const unique = window.AugustCatalog.unique;
    const shoes = unique(all.filter((p) => p.cat === "shoes"));
    const apparel = unique(all.filter((p) => p.cat === "apparel" || p.cat === "accessories"));

    const paintCard = (el, p) => {
      if (!el || !p) return;
      el.href = `product.html?p=${p.id}`;
      const img = el.querySelector("img");
      if (img) {
        img.src = p.img;
        img.alt = p.title;
        const set = window.AugustCatalog.srcset(p.img);
        if (set) {
          img.srcset = set;
          // Hero tile spans ~62% of desktop; everything else renders small.
          img.sizes = el.classList.contains("home-tile--hero")
            ? "(min-width: 901px) 62vw, 75vw"
            : "(min-width: 901px) 24vw, 70vw";
        }
      }
      const brand = el.querySelector(".product-card__brand");
      const title = el.querySelector(".product-card__title");
      const price = el.querySelector(".product-card__price");
      if (brand) brand.textContent = p.brand;
      if (title) title.textContent = p.title;
      if (price) price.innerHTML = window.AugustCatalog.priceHtml(p);
    };

    document.querySelectorAll(".home-grid .home-tile").forEach((tile, i) => {
      paintCard(tile, shoes[i % shoes.length]);
    });

    const shelves = document.querySelectorAll(".home-statement__grid");
    const pools = [apparel, shoes.slice().reverse(), unique(all.filter((p) => p.sale))];
    shelves.forEach((shelf, s) => {
      const pool = pools[s] || all;
      shelf.querySelectorAll(".product-card").forEach((card, i) => {
        paintCard(card, pool[i % pool.length]);
      });
    });
  }

  /* Safety net: leftover generic product.html links get a real product */
  if (window.AugustCatalog) {
    document.querySelectorAll('a[href="product.html"]').forEach((a, i) => {
      const p = window.AugustCatalog.PRODUCTS[i % window.AugustCatalog.PRODUCTS.length];
      if (p) a.href = window.AugustCatalog.href(p);
    });
  }
});
