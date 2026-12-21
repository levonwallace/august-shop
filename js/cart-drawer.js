/* August — the bag flow, shared by the local prototype and the theme.
     add to bag          → centered "added to bag" card
     card "View cart"    → right-side cart drawer
     Bag icon / tab      → right-side cart drawer
     drawer "Continue"   → bag page → checkout
   Cart type "page" / "compatible" (Theme settings → Cart) opt out. */
(() => {
  const boot = window.AugustBootstrap || {};
  const cfg = boot.options?.cart || {};
  if (cfg.style === "page" || cfg.style === "compatible") return;

  // Cents. The prototype has no theme settings, so it uses the store's $225.
  const limitSetting = Number(cfg.freeShippingLimit);
  const FREE_LIMIT = Number.isFinite(limitSetting) ? limitSetting : 22500;
  const FREE_ON = cfg.freeShipping !== false && FREE_LIMIT > 0;
  const FREE_MSG = cfg.freeShippingMessage || "Spend ||amount|| more for free shipping";
  const FREE_DONE = "You’ve unlocked free shipping";
  const CART_HREF = boot.routes?.cart || "cart.html";

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (amount) =>
    window.AugustCatalog?.money ? window.AugustCatalog.money(amount) : "$" + Number(amount || 0).toFixed(2);
  const onBagPage = () => !!$("[data-cart-list]");
  const countLabel = (n) => `${n} item${n === 1 ? "" : "s"}`;

  const CLOSE_BTN = `
    <button class="sheet__close" type="button" aria-label="Close" data-sheet-close>
      <svg viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M1 1l10 10M11 1L1 11" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
    </button>`;

  const freeHtml = () => `
    <div class="cart-free cart-free--bag" data-bag-free data-limit="${FREE_LIMIT}" data-message="${esc(FREE_MSG)}" data-done="${FREE_DONE}">
      <span data-bag-free-text></span>
      <div class="cart-free__bar" aria-hidden="true"><span></span></div>
    </div>`;

  const mount = (id, className, inner) => {
    const sheet = document.createElement("div");
    sheet.className = className;
    sheet.id = id;
    sheet.setAttribute("data-sheet", "");
    sheet.setAttribute("data-drag", "false");
    sheet.setAttribute("aria-labelledby", id + "-title");
    sheet.innerHTML = `<div class="sheet__backdrop" data-sheet-close></div><div class="sheet__panel" data-sheet-panel>${inner}</div>`;
    document.body.appendChild(sheet);
    window.Sheet?.register?.(sheet);
    return sheet;
  };

  /* The card: the product page already renders #atb-sheet (with the section's
     own wording), other pages get the same markup from here. */
  const ensureCard = () => {
    const card =
      document.getElementById("atb-sheet") ||
      mount(
        "atb-sheet",
        "sheet",
        `<header class="sheet__header">
          <div>
            <span class="sheet-confirm__badge">
              <span class="sheet-confirm__badge-dot" aria-hidden="true"></span>
              <span data-atb-badge>Added to bag</span>
            </span>
            <h2 class="sheet__title" id="atb-sheet-title">Nice pick</h2>
          </div>${CLOSE_BTN}
        </header>
        <div class="sheet__body">
          <div class="sheet-confirm">
            <div class="sheet-confirm__thumb"></div>
            <div class="sheet-confirm__meta">
              <p class="sheet-confirm__title"></p>
              <p class="sheet-confirm__sub"></p>
            </div>
          </div>
        </div>
        <footer class="sheet__footer">
          <div class="btn-row">
            <button type="button" class="btn btn--ghost" data-sheet-close>Continue shopping</button>
            <a class="btn btn--primary" href="${esc(CART_HREF)}">View cart</a>
          </div>
        </footer>`
      );
    card.classList.add("sheet--card");
    const view = $(".sheet__footer a", card);
    if (view) {
      view.setAttribute("data-bag-view", "");
      view.textContent = "View cart";
    }
    const body = $(".sheet__body", card);
    if (body && !$("[data-bag-card-count]", card)) {
      body.insertAdjacentHTML("beforeend", '<p class="bag-card__count" data-bag-card-count></p>');
    }
    if (body && FREE_ON && !$("[data-bag-free], [data-atb-free]", card)) {
      body.insertAdjacentHTML("beforeend", freeHtml());
    }
    if (body && !$("[data-atb-error]", card)) {
      body.insertAdjacentHTML("beforeend", '<p class="sheet-confirm__error" data-atb-error hidden role="alert"></p>');
    }
    return card;
  };

  const ensureDrawer = () =>
    document.getElementById("bag-sheet") ||
    mount(
      "bag-sheet",
      "sheet sheet--drawer bag-sheet",
      `<header class="sheet__header">
        <div>
          <h2 class="sheet__title" id="bag-sheet-title">Your bag</h2>
          <span class="bag-sheet__count" data-bag-count></span>
        </div>${CLOSE_BTN}
      </header>
      <div class="sheet__body">
        ${FREE_ON ? freeHtml() : ""}
        <div class="bag-sheet__lines" data-bag-lines></div>
        <div class="bag-sheet__subtotal"><span>Subtotal</span><span data-bag-subtotal></span></div>
      </div>
      <footer class="sheet__footer">
        <div class="btn-row">
          <button type="button" class="btn btn--ghost" data-sheet-close>Continue shopping</button>
          <a class="btn btn--primary" href="${esc(CART_HREF)}" data-bag-continue>Continue to bag</a>
        </div>
      </footer>`
    );

  const paintFree = () => {
    const subtotal = window.AugustCart?.subtotal?.() || 0;
    $$("#bag-sheet [data-bag-free], #atb-sheet [data-bag-free], #atb-sheet [data-atb-free]").forEach((el) => {
      const limit = (Number(el.getAttribute("data-limit")) || FREE_LIMIT) / 100;
      const left = Math.max(0, limit - subtotal);
      const label = $("[data-bag-free-text], [data-atb-free-text]", el);
      if (label) {
        label.textContent =
          left > 0
            ? (el.getAttribute("data-message") || FREE_MSG).replace("||amount||", money(left))
            : el.getAttribute("data-done") || FREE_DONE;
      }
      el.style.setProperty("--pct", (limit > 0 ? Math.min(100, (subtotal / limit) * 100) : 100) + "%");
    });
  };

  const paintCount = () => {
    const n = window.AugustCart?.count?.() || 0;
    $$("[data-bag-count]").forEach((el) => (el.textContent = n ? countLabel(n) : ""));
    $$("[data-bag-card-count]").forEach((el) => (el.textContent = n ? `${countLabel(n)} in your bag` : ""));
    $$("[data-cart-count]:not(.cart-page__count)").forEach((el) => {
      el.textContent = String(n);
      if (el.classList.contains("bag-link__count")) el.hidden = n === 0;
    });
    $$(".tabbar__badge").forEach((b) => {
      b.textContent = String(n);
      b.hidden = n === 0;
    });
  };

  const lineHtml = (item, index) => {
    const known = window.AugustCatalog?.byId?.(item.id) || {};
    const title = item.title || known.title || "Item";
    const img = item.img || known.img || "";
    const price = Number(item.price ?? known.price) || 0;
    const meta = [item.brand || known.brand, item.size].filter(Boolean).join(" · ");
    return `<div class="bag-line" data-bag-line="${index}">
      <span class="bag-line__thumb">${img ? `<img src="${esc(img)}" alt="" width="72" height="72">` : ""}</span>
      <span class="bag-line__info">
        <span class="bag-line__title">${item.url ? `<a href="${esc(item.url)}">${esc(title)}</a>` : esc(title)}</span>
        ${meta ? `<span class="bag-line__meta">${esc(meta)}</span>` : ""}
        <span class="cart-line__qty">
          <button type="button" data-bag-qty="-1" aria-label="Decrease quantity">−</button>
          <input class="cart-line__qty-input" type="number" inputmode="numeric" min="1" max="99" value="${item.qty}" aria-label="Quantity" data-bag-qty-input>
          <button type="button" data-bag-qty="1" aria-label="Increase quantity">+</button>
        </span>
      </span>
      <span class="bag-line__side">
        <span class="bag-line__price">${money(price * item.qty)}</span>
        <button type="button" class="bag-line__remove" data-bag-remove>Remove</button>
      </span>
    </div>`;
  };

  const paint = () => {
    const drawer = ensureDrawer();
    const items = window.AugustCart?.items?.() || [];
    const lines = $("[data-bag-lines]", drawer);
    if (lines) {
      lines.innerHTML = items.length ? items.map(lineHtml).join("") : '<p class="bag-line__more">Your bag is empty</p>';
    }
    const sub = $("[data-bag-subtotal]", drawer);
    if (sub) sub.textContent = money(window.AugustCart?.subtotal?.() || 0);
    paintFree();
    paintCount();
    window.AugustBag?.refresh?.(); // theme: offers + banner (sections.js)
  };

  const setQty = (index, next) => {
    const item = window.AugustCart?.items?.()[index];
    if (!item) return;
    const qty = Math.max(0, Math.min(99, Math.floor(Number(next)) || 0));
    // Theme lines are addressed by Ajax key, prototype lines by position.
    Promise.resolve(window.AugustCart.setQuantity(item.key ?? index, qty)).catch(paint);
  };

  /* Sheets stack by DOM order, so one bag surface is open at a time. */
  const show = (id) => {
    ["atb-sheet", "bag-sheet", "quick-view-sheet"].forEach((other) => {
      if (other !== id) window.Sheet?.close?.(other);
    });
    window.Sheet?.open?.(id);
  };

  const open = () => {
    paint();
    show("bag-sheet");
    return true;
  };

  /* info: { title, brand, variant, price, img, qty } — or a /cart/add.js line. */
  const added = (info = {}) => {
    const card = ensureCard();
    const line = info.product_title
      ? {
          title: info.product_title,
          brand: info.vendor,
          variant: info.variant_title,
          price: Number(info.final_price) / 100,
          img: info.image,
        }
      : info;
    const set = (sel, text) => {
      const el = $(sel, card);
      if (el) el.textContent = text;
    };
    set("[data-atb-badge]", card.dataset.badge || $("[data-atb-badge]", card)?.textContent);
    set(".sheet-confirm__title", line.title || "");
    set(
      ".sheet-confirm__sub",
      [
        line.brand,
        line.variant && line.variant !== "Default Title" ? line.variant : "",
        line.qty > 1 ? `× ${line.qty}` : "",
        line.price ? money(line.price) : "",
      ]
        .filter(Boolean)
        .join(" · ")
    );
    const thumb = $(".sheet-confirm__thumb", card);
    if (thumb) thumb.innerHTML = line.img ? `<img src="${esc(line.img)}" alt="">` : "";
    const confirm = $(".sheet-confirm", card);
    if (confirm) confirm.hidden = false;
    const error = $("[data-atb-error]", card);
    if (error) error.hidden = true;
    paintFree();
    paintCount();
    window.AugustBag?.refresh?.();
    show("atb-sheet");
  };

  const failed = (message) => {
    const card = ensureCard();
    const badge = $("[data-atb-badge]", card);
    if (badge) {
      card.dataset.badge = card.dataset.badge || badge.textContent;
      badge.textContent = "Couldn’t add";
    }
    const confirm = $(".sheet-confirm", card);
    if (confirm) confirm.hidden = true;
    const error = $("[data-atb-error]", card);
    if (error) {
      error.textContent = message || "Something went wrong — try again.";
      error.hidden = false;
    }
    show("atb-sheet");
  };

  const isBagLink = (link) => {
    if (link.hasAttribute("data-bag-continue")) return false;
    try {
      const path = new URL(link.href, location.href).pathname.replace(/\/$/, "");
      return /\/cart(\.html)?$/.test(path);
    } catch {
      return false;
    }
  };

  const wire = () => {
    ensureDrawer();
    ensureCard();
    paint();

    document.addEventListener("click", (e) => {
      const row = e.target.closest("[data-bag-line]");
      if (row) {
        const index = Number(row.getAttribute("data-bag-line"));
        const step = e.target.closest("[data-bag-qty]");
        const item = window.AugustCart?.items?.()[index];
        if (step && item) setQty(index, item.qty + Number(step.getAttribute("data-bag-qty")));
        if (e.target.closest("[data-bag-remove]")) setQty(index, 0);
      }
      const link = e.target.closest("a[href]");
      // On the bag page the icon just stays a link.
      if (!link || onBagPage() || !isBagLink(link) || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      open();
    });

    document.addEventListener("change", (e) => {
      const input = e.target.closest?.("[data-bag-qty-input]");
      if (input) setQty(Number(input.closest("[data-bag-line]").getAttribute("data-bag-line")), input.value);
    });

    window.addEventListener("august:cart-changed", paint);
  };

  window.AugustBag = Object.assign(window.AugustBag || {}, { open, added, failed, paint });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", wire);
  } else {
    wire();
  }
})();
