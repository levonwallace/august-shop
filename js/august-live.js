/* August — live-theme adapter
   Loaded only by layout/theme.liquid (after catalog.js, auxdata.js,
   shopify-bridge.js, shopify.js; before main.js). Does nothing unless
   window.AugustBootstrap.live is set.

   What it does:
     • rewrites prototype hrefs (collection.html?cat=…, product.html?p=…,
       mix.html?m=…) to Shopify routes — on load and for JS-rendered DOM
     • points AugustShop.search / product at Predictive Search and
       /products/<handle>.js
     • PDP: variant resolution from the segmented option groups, Ajax
       add-to-bag, confirmation sheet
     • Cart: writes the pickup/ship choice to a cart attribute
     • Auth buttons (data-profile-action) → Shopify account routes
     • Search Enter / chips → /search?q=

   liquid:asset keep */
(() => {
  const boot = window.AugustBootstrap;
  if (!boot || !boot.live) return;

  const R = boot.routes || {};
  const rootPath = (R.root || "/").replace(/\/$/, "");
  const pad = (no) => String(no == null ? "" : no).padStart(3, "0");
  const withQuery = (base, params) => {
    const s = params.toString();
    if (!s) return base;
    return base + (base.includes("?") ? "&" : "?") + s;
  };
  const searchUrl = (q) => `${R.search || "/search"}?q=${encodeURIComponent(q)}&type=product`;

  /* ── Prototype URL → Shopify URL ─────────────────────────── */
  const collectionUrl = (q, isSalePage) => {
    if (q.get("q")) return searchUrl(q.get("q"));
    if (q.get("brand")) return `${R.vendors || rootPath + "/collections/vendors"}?q=${encodeURIComponent(q.get("brand"))}`;

    const sale = isSalePage || q.get("sale") === "1";
    let base = sale ? R.sale || R.all : R.all || rootPath + "/collections/all";
    const rest = new URLSearchParams();
    const cat = q.get("cat");
    if (cat) {
      const key = cat === "footwear" ? "shoes" : cat;
      if (!sale && R.cats && R.cats[key]) base = R.cats[key];
      else rest.set("cat", key);
    }
    ["dept", "type", "feed", "sort", "price"].forEach((k) => {
      if (q.get(k)) rest.set(k, q.get(k));
    });
    return withQuery(base, rest);
  };

  const rewrite = (raw) => {
    if (!raw || /^(https?:|mailto:|tel:|sms:|#|\/|javascript:)/i.test(raw)) return null;
    const m = raw.match(/^([a-z0-9_-]+\.html)(\?[^#]*)?(#.*)?$/i);
    if (!m) return null;
    const file = m[1].toLowerCase();
    const q = new URLSearchParams((m[2] || "").replace(/^\?/, ""));
    const hash = m[3] || "";
    switch (file) {
      case "index.html":
        return (R.root || "/") + hash;
      case "cart.html":
        return (R.cart || "/cart") + hash;
      case "account.html":
        return (R.account || "/account") + hash;
      case "order.html":
        return (R.account || "/account") + "#orders";
      case "aux.html":
        return (R.aux || R.root || "/") + hash;
      case "events.html":
        return (R.events || R.root || "/") + hash;
      case "inn.html":
        return (R.inn || R.root || "/") + hash;
      case "mix.html": {
        const no = pad(q.get("m"));
        const mix = (boot.mixes || []).find((x) => pad(x.no) === no);
        return mix?.url || R.aux || R.root || "/";
      }
      case "event.html": {
        const id = q.get("e");
        const ev = (boot.events || []).find((x) => String(x.id) === String(id));
        return ev?.url || R.events || R.root || "/";
      }
      case "product.html": {
        const handle = q.get("h");
        if (handle) return `${rootPath}/products/${encodeURIComponent(handle)}`;
        const p = window.AugustCatalog?.byId?.(q.get("p"));
        if (p?.url) return p.url;
        if (p?.handle) return `${rootPath}/products/${encodeURIComponent(p.handle)}`;
        return R.all || rootPath + "/collections/all";
      }
      case "sale.html":
        return collectionUrl(q, true) + hash;
      case "collection.html":
        return collectionUrl(q, false) + hash;
      default:
        return null;
    }
  };

  const fixAnchor = (a) => {
    const raw = a.getAttribute("href");
    const to = rewrite(raw);
    if (to && to !== raw) a.setAttribute("href", to);
  };
  const scan = (node) => {
    if (!node || node.nodeType !== 1) return;
    if (node.matches?.("a[href]")) fixAnchor(node);
    node.querySelectorAll?.("a[href]").forEach(fixAnchor);
  };
  new MutationObserver((muts) => {
    muts.forEach((m) => {
      if (m.type === "attributes") fixAnchor(m.target);
      m.addedNodes.forEach(scan);
    });
  }).observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["href"],
  });

  /* ── Lookups the prototype code falls back to ───────────── */
  window.AugustLive = {
    rewrite,
    searchUrl,
    lookup(key) {
      const k = String(key == null ? "" : key);
      if (!k) return null;
      const line = window.AugustCart?.items?.().find((i) => String(i.id) === k || String(i.variantId) === k);
      if (line) return { ...line };
      if (boot.product && String(boot.product.id) === k) return boot.product;
      return null;
    },
  };

  /* ── AugustShop → Shopify storefront endpoints ──────────── */
  const sized = (url, w) => (url ? url + (url.includes("?") ? "&" : "?") + "width=" + w : "");
  const catFromType = (type) => {
    const t = String(type || "").toLowerCase();
    if (/shoe|sneaker|boot|sandal|footwear/.test(t)) return "shoes";
    if (/bag|hat|cap|beanie|sock|wallet|accessor|jewel|belt|glass/.test(t)) return "accessories";
    if (/object|home|book|candle|incense|print|zine|art/.test(t)) return "objects";
    return "apparel";
  };
  const mapPredictive = (p) => {
    const price = Number(p.price);
    const compare = Number(p.compare_at_price_max || 0);
    return {
      id: String(p.id),
      handle: p.handle,
      url: p.url,
      title: p.title,
      brand: p.vendor || "",
      price,
      compare,
      sale: compare > price,
      available: p.available !== false,
      img: sized(p.featured_image?.url, 600),
      cat: catFromType(p.type),
      type: "",
      variants: (p.variants || []).map((v) => ({
        id: v.id,
        title: v.title,
        available: v.available,
        price: Number(v.price),
      })),
    };
  };
  const mapProductJs = (p) => {
    const sizeOpt = (p.options || []).find((o) => /size/i.test(o.name));
    return {
      id: String(p.id),
      variantId: p.variants?.[0]?.id,
      handle: p.handle,
      url: `${rootPath}/products/${p.handle}`,
      title: p.title,
      brand: p.vendor || "",
      price: Number(p.price) / 100,
      compare: Number(p.compare_at_price || 0) / 100,
      sale: Number(p.compare_at_price || 0) > Number(p.price),
      available: !!p.available,
      img: sized(p.featured_image, 600),
      images: (p.images || []).slice(0, 5).map((u) => sized(u, 900)),
      sizes: sizeOpt ? sizeOpt.values : [],
      cat: catFromType(p.type),
      type: "",
      body: String(p.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
      variants: (p.variants || []).map((v) => ({
        id: v.id,
        title: v.title,
        available: v.available,
        price: Number(v.price) / 100,
        options: v.options,
      })),
    };
  };

  const patchShop = () => {
    const Shop = window.AugustShop;
    if (!Shop) return;
    Shop.href = (p) =>
      p?.url ||
      (p?.handle ? `${rootPath}/products/${encodeURIComponent(p.handle)}` : R.all || rootPath + "/collections/all");

    const localSearch = (query, limit) => {
      const needle = query.toLowerCase();
      return (window.AugustCatalog?.PRODUCTS || [])
        .filter((p) => `${p.brand} ${p.title}`.toLowerCase().includes(needle))
        .slice(0, limit);
    };

    Shop.search = async (q, limit = 10) => {
      const query = String(q || "").trim();
      if (query.length < 2) return [];
      // On /search the section already rendered the full result set.
      if (boot.template === "search" && boot.searchTerms && query.toLowerCase() === String(boot.searchTerms).toLowerCase()) {
        return (window.AugustCatalog?.PRODUCTS || []).slice(0, Math.max(limit, 250));
      }
      try {
        const params = new URLSearchParams({
          q: query,
          "resources[type]": "product",
          "resources[limit]": String(Math.min(Math.max(limit, 1), 10)),
          "resources[options][unavailable_products]": "last",
          "resources[options][fields]": "title,product_type,variants.title,vendor,tag",
        });
        const res = await fetch(`${R.predictive || "/search/suggest"}?${params}`, {
          headers: { Accept: "application/json" },
          credentials: "same-origin",
        });
        if (!res.ok) throw new Error("predictive " + res.status);
        const data = await res.json();
        const hits = (data.resources?.results?.products || []).map(mapPredictive);
        hits.forEach((p) => Shop.remember(p));
        return hits.length ? hits : localSearch(query, limit);
      } catch {
        return localSearch(query, limit);
      }
    };

    Shop.byBrand = async (brand, limit = 48) => {
      const name = String(brand || "").trim();
      if (!name || !window.AugustCatalog) return [];
      return window.AugustCatalog.PRODUCTS.filter((p) =>
        window.AugustCatalog.brandMatch(p.brand, [name])
      ).slice(0, limit);
    };

    // Collection landing pages are Liquid-rendered in the theme; this is only
    // used by the mega menu to preview a collection's products in place.
    Shop.byCollection = async (handle, limit = 12) => {
      const h = String(handle || "").trim().toLowerCase();
      if (!h) return { title: "", products: [] };
      try {
        const res = await fetch(`${rootPath}/collections/${encodeURIComponent(h)}/products.json?limit=${limit}`, {
          headers: { Accept: "application/json" },
          credentials: "same-origin",
        });
        if (!res.ok) throw new Error("collection " + res.status);
        const data = await res.json();
        const products = (data.products || [])
          .map((p) => {
            const v = (p.variants || [])[0] || {};
            const price = Number(v.price || 0);
            const compare = Number(v.compare_at_price || 0);
            return Shop.remember({
              id: String(p.id),
              handle: p.handle,
              url: `${rootPath}/products/${p.handle}`,
              title: p.title,
              brand: p.vendor || "",
              price,
              compare,
              sale: compare > price,
              available: (p.variants || []).some((x) => x.available),
              img: sized(p.images?.[0]?.src, 600),
              cat: catFromType(p.product_type),
              type: "",
            });
          })
          .filter((p) => p.img);
        return { title: "", products };
      } catch {
        return { title: "", products: [] };
      }
    };

    Shop.product = async (handle) => {
      const hit = Shop.cached("h:" + handle) || Shop.cached(handle);
      if (hit && hit.variants) return hit;
      const res = await fetch(`${rootPath}/products/${encodeURIComponent(handle)}.js`, {
        headers: { Accept: "application/json" },
        credentials: "same-origin",
      });
      if (!res.ok) throw new Error("product " + res.status);
      return Shop.remember(mapProductJs(await res.json()));
    };
  };
  patchShop();

  /* ── Capture-phase interceptors (run before main.js / profile.js) ── */
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Enter") return;
      const input = e.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "search") return;
      if (input.hasAttribute("data-brand-query")) return; // account brand picker
      const q = input.value.trim();
      if (!q) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      location.href = searchUrl(q);
    },
    true
  );

  document.addEventListener(
    "click",
    (e) => {
      const chip = e.target.closest("[data-search-chip]");
      if (chip) {
        e.preventDefault();
        e.stopImmediatePropagation();
        location.href = searchUrl(chip.textContent.trim());
        return;
      }
      const action = e.target.closest("[data-profile-action]");
      if (!action) return;
      const a = action.getAttribute("data-profile-action");
      const to = a === "create" ? R.register : a === "signin" ? R.login : a === "signout" ? R.logout : null;
      if (!to) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (a === "signout") {
        try {
          localStorage.removeItem("august_user");
          localStorage.setItem("august_signed_out", "1");
        } catch {}
      }
      location.href = to;
    },
    true
  );

  /* ── Page wiring ────────────────────────────────────────── */
  const money = (n) =>
    window.AugustCatalog?.money ? window.AugustCatalog.money(Number(n) || 0) : "$" + (Number(n) || 0).toFixed(2);

  const wirePdp = () => {
    const pdp = boot.product;
    const form = document.querySelector("[data-pdp-form]");
    if (!pdp || !form) return;

    const idInput = form.querySelector("[data-pdp-variant]");
    const atb = form.querySelector("[data-pdp-atb]");
    const dynamic = form.querySelector("[data-pdp-dynamic]");
    const qtyInput = form.querySelector("[data-pdp-qty]");
    const priceEl = document.querySelector("[data-pdp-price]");
    const gallery = document.querySelector("[data-pdp-gallery]");
    const legacyImage = gallery ? null : document.querySelector("[data-pdp-image]");
    const thumbs = document.querySelector("[data-pdp-thumbs]");
    const groups = [...form.querySelectorAll("[data-option-index]")];

    const valueOf = (g) =>
      g.tagName === "SELECT" ? g.value : g.querySelector(".is-active")?.getAttribute("data-value") ?? "";
    const selected = () => groups.map(valueOf);
    const findVariant = () => {
      if (!groups.length) return pdp.variants.find((v) => String(v.id) === String(idInput?.value)) || pdp.variants[0] || null;
      const sel = selected();
      return pdp.variants.find((v) => (v.options || []).every((o, i) => String(o) === String(sel[i]))) || null;
    };

    /* Gallery: "slides" shows one media at a time (thumbnails switch it);
       "stack" shows them all and scrolls to the chosen one. */
    const cells = gallery ? [...gallery.querySelectorAll("[data-media-id]")] : [];
    const showMedia = (id, user) => {
      if (!id) return;
      const target = cells.find((c) => c.dataset.mediaId === String(id));
      if (!target) return;
      cells.forEach((c) => {
        const on = c === target;
        c.classList.toggle("is-active", on);
        if (!on) c.querySelectorAll("video").forEach((v) => v.pause());
      });
      thumbs?.querySelectorAll("[data-thumb-media]").forEach((b) => {
        b.classList.toggle("is-active", b.getAttribute("data-thumb-media") === String(id));
      });
      const scroller = gallery.querySelector("[data-pdp-track]");
      const scrolls = scroller && scroller.scrollWidth > scroller.clientWidth + 4;
      if (scrolls) {
        scroller.scrollTo({ left: target.offsetLeft - (scroller.clientWidth - target.offsetWidth) / 2, behavior: user ? "smooth" : "auto" });
      } else if (user && gallery.dataset.pdpGallery === "stack") {
        target.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    };
    const showLegacyImage = (src) => {
      if (!legacyImage || !src) return;
      legacyImage.src = src;
      legacyImage.removeAttribute("srcset");
    };

    /* Parts of the page that depend on the variant (stock left, pickup) are
       re-rendered by Shopify and swapped in. */
    let refreshToken = 0;
    const refreshVariantParts = (v) => {
      const parts = [...document.querySelectorAll("[data-variant-refresh]")];
      if (!parts.length || !pdp.sectionId || !pdp.url) return;
      const token = ++refreshToken;
      fetch(`${pdp.url}?variant=${v.id}&section_id=${encodeURIComponent(pdp.sectionId)}`)
        .then((r) => (r.ok ? r.text() : Promise.reject()))
        .then((html) => {
          if (token !== refreshToken) return;
          const doc = new DOMParser().parseFromString(html, "text/html");
          parts.forEach((el) => {
            const fresh = doc.querySelector(`[data-variant-refresh="${el.getAttribute("data-variant-refresh")}"]`);
            if (fresh) el.innerHTML = fresh.innerHTML;
          });
        })
        .catch(() => {});
    };

    const paint = (user) => {
      const v = findVariant();
      groups.forEach((g) => {
        const label = g.closest(".buy-box__option")?.querySelector("[data-option-current]");
        if (label) label.textContent = valueOf(g);
      });
      if (!v) {
        if (atb) {
          atb.disabled = true;
          atb.textContent = atb.dataset.soldout || "Unavailable";
        }
        if (dynamic) dynamic.hidden = true;
        return;
      }
      if (idInput) {
        idInput.value = v.id;
        idInput.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (atb) {
        atb.disabled = !v.available;
        atb.textContent = v.available ? `${atb.dataset.label || "Add to bag"} — ${money(v.price)}` : atb.dataset.soldout || "Sold out";
      }
      if (dynamic) dynamic.hidden = !v.available;
      if (priceEl) {
        priceEl.innerHTML =
          v.compare > v.price ? `<span class="price-was">${money(v.compare)}</span> ${money(v.price)}` : money(v.price);
      }
      if (gallery) {
        if (user && v.mediaId) showMedia(v.mediaId, true);
      } else if (v.img) {
        showLegacyImage(v.img);
      }
      if (user) {
        try {
          const url = new URL(location.href);
          url.searchParams.set("variant", v.id);
          history.replaceState(history.state, "", url);
        } catch {}
        refreshVariantParts(v);
      }
    };

    groups.forEach((g) => {
      if (g.tagName === "SELECT") {
        g.addEventListener("change", () => paint(true));
        return;
      }
      g.addEventListener("segmented:change", () => paint(true));
      if (g.hasAttribute("data-segmented")) return;
      g.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-value]");
        if (!btn || !g.contains(btn)) return;
        g.querySelectorAll("button[data-value]").forEach((b) => {
          const on = b === btn;
          b.classList.toggle("is-active", on);
          b.setAttribute("aria-checked", on ? "true" : "false");
        });
        paint(true);
      });
    });

    /* Grey out option values that have no purchasable variant with the rest
       of the current selection. */
    const markAvailability = () => {
      const sel = selected();
      groups.forEach((g, gi) => {
        if (g.tagName === "SELECT") return;
        g.querySelectorAll("button[data-value]").forEach((b) => {
          const val = b.getAttribute("data-value");
          const ok = pdp.variants.some(
            (v) => v.available && String(v.options[gi]) === String(val) && v.options.every((o, i) => i === gi || String(o) === String(sel[i]))
          );
          b.classList.toggle("is-soldout", !ok);
        });
      });
    };
    form.addEventListener("click", () => setTimeout(markAvailability, 0));

    thumbs?.addEventListener("click", (e) => {
      const media = e.target.closest("[data-thumb-media]");
      if (media) {
        showMedia(media.getAttribute("data-thumb-media"), true);
        return;
      }
      const btn = e.target.closest("[data-thumb]");
      if (!btn) return;
      showLegacyImage(btn.getAttribute("data-thumb"));
      thumbs.querySelectorAll(".pdp-thumbs__btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    });

    /* Mobile carousel: keep the thumbnails in step with the swipe position. */
    const track = gallery?.querySelector("[data-pdp-track]");
    if (track && thumbs) {
      let raf = 0;
      track.addEventListener(
        "scroll",
        () => {
          if (raf) return;
          raf = requestAnimationFrame(() => {
            raf = 0;
            if (track.scrollWidth <= track.clientWidth + 4) return;
            const mid = track.scrollLeft + track.clientWidth / 2;
            const near = cells.reduce((best, c) => {
              const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
              return !best || d < best.d ? { c, d } : best;
            }, null);
            if (!near) return;
            thumbs.querySelectorAll("[data-thumb-media]").forEach((b) => {
              b.classList.toggle("is-active", b.getAttribute("data-thumb-media") === near.c.dataset.mediaId);
            });
          });
        },
        { passive: true }
      );
    }

    /* Quantity stepper */
    form.addEventListener("click", (e) => {
      const step = e.target.closest("[data-qty-minus], [data-qty-plus]");
      if (!step || !qtyInput) return;
      const next = (parseInt(qtyInput.value, 10) || 1) + (step.hasAttribute("data-qty-plus") ? 1 : -1);
      qtyInput.value = Math.max(1, next);
    });

    const sheet = document.getElementById("atb-sheet");
    const sheetTitle = sheet?.querySelector(".sheet-confirm__title");
    const sheetSub = sheet?.querySelector(".sheet-confirm__sub");
    const sheetThumb = sheet?.querySelector(".sheet-confirm__thumb img");
    const sheetErr = sheet?.querySelector("[data-atb-error]");
    const sheetBadge = sheet?.querySelector("[data-atb-badge]");
    const badgeText = sheetBadge?.textContent;
    const sheetFree = sheet?.querySelector("[data-atb-free]");
    const paintSheetFree = () => {
      if (!sheetFree || !window.AugustCart) return;
      const limit = Number(sheetFree.dataset.limit) / 100 || 0;
      const subtotal = window.AugustCart.subtotal ? window.AugustCart.subtotal() : 0;
      const left = Math.max(0, limit - subtotal);
      const text = sheetFree.querySelector("[data-atb-free-text]");
      if (text) {
        text.textContent =
          left > 0
            ? (sheetFree.dataset.message || "Spend ||amount|| more for free shipping").replace("||amount||", money(left))
            : sheetFree.dataset.done || "You’ve unlocked free shipping";
      }
      sheetFree.style.setProperty("--pct", (limit > 0 ? Math.min(100, (subtotal / limit) * 100) : 100) + "%");
    };

    /* Line-item properties and the selling plan travel with the add, exactly
       as a normal form post would send them. */
    const lineExtras = () => {
      const properties = {};
      let sellingPlan = "";
      new FormData(form).forEach((value, key) => {
        const m = /^properties\[(.+)\]$/.exec(key);
        if (m && value !== "") properties[m[1]] = value;
        if (key === "selling_plan" && value) sellingPlan = value;
      });
      return { properties, sellingPlan };
    };

    const cartStyle = boot.options?.cart?.style || "pop";

    form.addEventListener("submit", async (e) => {
      // "compatible": let the browser post the form the standard way.
      if (cartStyle === "compatible") return;
      e.preventDefault();
      const v = findVariant();
      if (!v || !v.available) return;
      if (cartStyle === "page") {
        try {
          const extras = lineExtras();
          await window.AugustCart.addVariant(v.id, Math.max(1, parseInt(qtyInput?.value, 10) || 1), extras.properties, extras.sellingPlan);
          location.href = boot.routes?.cart || "/cart";
        } catch (err) {
          if (atb) atb.textContent = err?.message || "Couldn't add — try again";
        }
        return;
      }
      const qty = Math.max(1, parseInt(qtyInput?.value, 10) || 1);
      if (sheetErr) sheetErr.hidden = true;
      if (sheetBadge) sheetBadge.textContent = "Adding…";
      try {
        const Cart = window.AugustCart;
        if (!Cart?.addVariant) throw new Error("Cart unavailable");
        const extras = lineExtras();
        await Cart.addVariant(v.id, qty, extras.properties, extras.sellingPlan);
        if (sheetBadge) sheetBadge.textContent = badgeText || "Added to bag";
        if (sheetTitle) sheetTitle.textContent = pdp.title;
        if (sheetSub) {
          const bits = [pdp.brand, v.title !== "Default Title" ? v.title : "", qty > 1 ? `× ${qty}` : "", money(v.price)].filter(Boolean);
          sheetSub.textContent = bits.join(" · ");
        }
        if (sheetThumb && (v.img || pdp.img)) sheetThumb.src = v.img || pdp.img;
        paintSheetFree();
      } catch (err) {
        if (sheetBadge) sheetBadge.textContent = "Couldn't add";
        if (sheetErr) {
          sheetErr.textContent = err?.message || "Something went wrong — try again.";
          sheetErr.hidden = false;
        }
      }
    });

    paint(false);
    markAvailability();
  };

  const wireCart = () => {
    const root = document.querySelector("[data-cart-fulfill]");
    if (!root) return;
    root.addEventListener("segmented:change", (e) => {
      const value = e.detail?.value === "ship" ? "ship" : "pickup";
      window.AugustCart?.setAttributes?.({ fulfillment: value }).catch(() => {});
    });
  };

  const start = () => {
    scan(document.documentElement);
    wirePdp();
    wireCart();
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
