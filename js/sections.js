/* August 7.0 — behaviour for the theme sections.
   One file for everything the Shopify-editor sections add on top of the
   prototype scripts: header options, popups, announcement bar, tabs,
   slideshow, video / image / page modals, product-card extras (hover
   slideshow, quick add, quick view), collection toolbar, related and
   recently viewed products, cart notes and shipping estimates, and the
   theme-editor events. Loaded by the theme only. */
(() => {
  const boot = window.AugustBootstrap || {};
  const opts = boot.options || {};
  const routes = boot.routes || {};
  const designMode = !!(boot.designMode || (window.Shopify && window.Shopify.designMode));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch {
        return fallback;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {}
    },
  };
  const isMobile = () => window.matchMedia("(max-width: 900px)").matches;
  const scroller = () => $(".page-scroll") || document.scrollingElement || document.documentElement;

  const formatMoney = (cents) => {
    const amount = Number(cents) / 100;
    if (window.AugustCatalog && window.AugustCatalog.money) return window.AugustCatalog.money(amount);
    const format = (boot.shop && boot.shop.moneyFormat) || "${{amount}}";
    const fixed = amount.toFixed(2);
    return format
      .replace(/\{\{\s*amount_no_decimals\s*\}\}/, String(Math.round(amount)))
      .replace(/\{\{\s*amount_with_comma_separator\s*\}\}/, fixed.replace(".", ","))
      .replace(/\{\{\s*amount\s*\}\}/, fixed)
      .replace(/<[^>]+>/g, "");
  };

  const fetchHtml = (url) =>
    fetch(url, { credentials: "same-origin" })
      .then((r) => (r.ok ? r.text() : ""))
      .then((text) => new DOMParser().parseFromString(text, "text/html"))
      .catch(() => null);

  /* ── Targeting (announcement + popup blocks) ─────────────── */
  const matchesTarget = (el) => {
    const url = el.getAttribute("data-target-url");
    if (url && !location.pathname.includes(url) && !location.href.includes(url)) return false;
    const ref = el.getAttribute("data-target-referrer");
    if (ref && !(document.referrer || "").includes(ref)) return false;
    const device = el.getAttribute("data-target-device");
    if (device === "mobile" && !isMobile()) return false;
    if (device === "desktop" && isMobile()) return false;
    return true;
  };

  /* ── Header options ──────────────────────────────────────── */
  const wireHeader = () => {
    const header = $("[data-header]");
    if (!header) return;
    const mode = header.getAttribute("data-header-sticky") || "sticky";
    const sc = scroller();
    let last = 0;
    const onScroll = () => {
      const y = sc.scrollTop || 0;
      header.classList.toggle("is-scrolled", y > 24);
      if (mode === "static") {
        header.classList.toggle("is-away", y > 120);
      } else if (mode === "directional") {
        if (y > last + 6 && y > 160) header.classList.add("is-away");
        else if (y < last - 6 || y < 80) header.classList.remove("is-away");
      }
      last = y;
    };
    if (sc && !header.dataset.sxScroll) {
      header.dataset.sxScroll = "1";
      sc.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
    }

    // The desktop "Menu" button (drawer header style) drives the same drawer.
    $$("[data-nav-toggle-extra]", header).forEach((btn) => {
      if (btn.dataset.sxWired) return;
      btn.dataset.sxWired = "1";
      btn.addEventListener("click", () => {
        const main = $("[data-nav-toggle]", header);
        if (main) main.click();
      });
    });

    // Color → Sale text: menu links that point at the sale collection.
    const salePath = routes.sale ? routes.sale.replace(/\/$/, "") : "";
    $$(".nav-links a, .mobile-nav__links a, [data-mega-links] a").forEach((a) => {
      const href = (a.getAttribute("href") || "").split("?")[0].replace(/\/$/, "");
      const isSale = (salePath && href === salePath) || /(^|\s)sale(\s|$)/i.test(a.textContent.trim());
      a.classList.toggle("is-highlight", isSale);
    });
  };

  /* ── Subfooter → the footer's info sheet ─────────────────── */
  const placeSubfooter = () => {
    const sub = $("[data-subfooter]");
    const slot = $("[data-subfooter-slot]");
    if (!sub) return;
    if (slot) {
      slot.innerHTML = "";
      slot.appendChild(sub);
    }
    sub.hidden = false;
  };

  /* ── Footer columns: accordions on phones, open on desktop ─ */
  const openDesktopDetails = () => {
    if (isMobile()) return;
    $$("details[data-desktop-open]").forEach((d) => {
      d.open = true;
    });
  };

  /* ── Announcement bar (header group) ─────────────────────── */
  const timers = new Set();
  const every = (ms, fn) => {
    const id = setInterval(fn, ms);
    timers.add(id);
    return id;
  };

  const paintFreeShipping = () => {
    const nodes = $$("[data-free-shipping]");
    if (!nodes.length) return;
    const total = window.AugustCart && window.AugustCart.subtotal ? Math.round(window.AugustCart.subtotal() * 100) : (boot.cart && boot.cart.total_price) || 0;
    nodes.forEach((el) => {
      const limit = Number(el.getAttribute("data-limit")) || 0;
      const left = Math.max(0, limit - total);
      el.textContent =
        left > 0
          ? (el.getAttribute("data-message") || "").replace("||amount||", formatMoney(left))
          : el.getAttribute("data-done") || "";
    });
  };

  const wireAnnouncement = () => {
    $$("[data-announce]").forEach((bar) => {
      const items = $$("[data-announce-item]", bar).filter((item) => {
        const ok = designMode || matchesTarget(item);
        if (!ok) item.remove();
        return ok;
      });
      if (!items.length) {
        bar.hidden = true;
        return;
      }
      bar.hidden = false;
      if (bar.getAttribute("data-layout") === "marquee") return;
      let index = Math.max(0, items.findIndex((i) => i.classList.contains("is-active")));
      const show = (i) => {
        index = (i + items.length) % items.length;
        items.forEach((item, n) => item.classList.toggle("is-active", n === index));
      };
      show(index);
      bar.sxShow = (item) => show(items.indexOf(item));
      if (items.length > 1 && !designMode) {
        const speed = (Number(bar.getAttribute("data-speed")) || 5) * 1000;
        every(speed, () => show(index + 1));
      }
    });
    paintFreeShipping();
  };

  /* ── Popups (overlay group) ──────────────────────────────── */
  const POPUP_KEY = "august:popups";
  const popupSeen = () => store.get(POPUP_KEY, {});
  const dismissPopup = (el, days) => {
    el.classList.remove("is-open");
    const seen = popupSeen();
    seen[el.getAttribute("data-popup")] = Date.now() + days * 864e5;
    store.set(POPUP_KEY, seen);
  };

  const wirePopups = () => {
    const seen = popupSeen();
    $$("[data-popup]").forEach((el, n) => {
      if (el.dataset.sxWired) return;
      el.dataset.sxWired = "1";
      const id = el.getAttribute("data-popup");
      const isCookie = el.hasAttribute("data-popup-cookie");

      $$("[data-popup-close]", el).forEach((btn) => btn.addEventListener("click", () => dismissPopup(el, 14)));

      if (isCookie) {
        const privacy = () => window.Shopify && window.Shopify.customerPrivacy;
        const answer = (granted) => {
          const api = privacy();
          if (api && api.setTrackingConsent) {
            api.setTrackingConsent({ analytics: granted, marketing: granted, preferences: granted, sale_of_data: granted }, () => {});
          }
          dismissPopup(el, 365);
        };
        const accept = $("[data-cookie-accept]", el);
        const decline = $("[data-cookie-decline]", el);
        if (accept) accept.addEventListener("click", () => answer(true));
        if (decline) decline.addEventListener("click", () => answer(false));
        if (designMode) return;
        if (seen[id] && seen[id] > Date.now()) return;
        const open = () => {
          const api = privacy();
          // Shopify decides whether this visitor needs a banner at all.
          if (api && api.shouldShowBanner && !api.shouldShowBanner()) return;
          el.classList.add("is-open");
        };
        if (window.Shopify && window.Shopify.loadFeatures) {
          window.Shopify.loadFeatures([{ name: "consent-tracking-api", version: "0.1" }], (err) => {
            if (!err) open();
            else el.classList.add("is-open");
          });
        } else {
          open();
        }
        return;
      }

      // A newsletter popup that was just submitted reopens with its message.
      if ($("[data-popup-success]", el)) {
        el.classList.add("is-open");
        const s = popupSeen();
        s[id] = Date.now() + 365 * 864e5;
        store.set(POPUP_KEY, s);
        return;
      }
      if (designMode) return;
      if (!matchesTarget(el)) return;
      if (seen[id] && seen[id] > Date.now()) return;

      const open = () => el.classList.add("is-open");
      // "Delay appearance": immediately · 10 seconds · page bottom · idle 1 minute
      const trigger = el.getAttribute("data-trigger") || "always";
      if (trigger === "delayed") {
        setTimeout(open, 10000);
      } else if (trigger === "bottom") {
        const sc = scroller();
        const onScroll = () => {
          if (sc.scrollTop + sc.clientHeight < sc.scrollHeight - 120) return;
          sc.removeEventListener("scroll", onScroll);
          open();
        };
        sc.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
      } else if (trigger === "idle") {
        let t = null;
        const events = ["pointermove", "pointerdown", "keydown", "wheel", "touchstart"];
        const stop = () => events.forEach((evt) => document.removeEventListener(evt, reset, true));
        const reset = () => {
          clearTimeout(t);
          t = setTimeout(() => {
            stop();
            open();
          }, 60000);
        };
        events.forEach((evt) => document.addEventListener(evt, reset, { capture: true, passive: true }));
        reset();
      } else {
        setTimeout(open, 1200 + n * 400);
      }
    });
  };

  /* ── Tabs ────────────────────────────────────────────────── */
  const activateTab = (root, id) => {
    $$("[data-tab]", root).forEach((tab) => {
      const on = tab.getAttribute("data-tab") === id;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
    });
    $$("[data-tab-panel]", root).forEach((panel) => {
      const on = panel.getAttribute("data-tab-panel") === id;
      panel.classList.toggle("is-active", on);
      panel.hidden = !on;
    });
  };

  /* ── Modals: video, image lightbox, page ─────────────────── */
  let modal = null;
  const closeModal = () => {
    if (!modal) return;
    modal.classList.remove("is-open");
    $(".sx-modal__frame", modal).innerHTML = "";
    document.removeEventListener("keydown", onModalKey);
  };
  function onModalKey(e) {
    if (e.key === "Escape") closeModal();
  }
  const openModal = (kind, fill) => {
    if (!modal) {
      modal = document.createElement("div");
      modal.className = "sx-modal";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.innerHTML = '<div class="sx-modal__frame"></div><button class="sx-modal__close" type="button" aria-label="Close">&times;</button>';
      modal.addEventListener("click", (e) => {
        if (e.target === modal || e.target.closest(".sx-modal__close")) closeModal();
      });
      document.body.appendChild(modal);
    }
    const frame = $(".sx-modal__frame", modal);
    frame.className = "sx-modal__frame" + (kind ? " is-" + kind : "");
    frame.innerHTML = "";
    fill(frame);
    modal.classList.add("is-open");
    document.addEventListener("keydown", onModalKey);
    $(".sx-modal__close", modal).focus();
  };

  const openVideo = (btn) => {
    const type = btn.getAttribute("data-video-type");
    const id = btn.getAttribute("data-video-id");
    const url = btn.getAttribute("data-video-url") || "";
    let src = "";
    if (type === "youtube" && id) src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`;
    else if (type === "vimeo" && id) src = `https://player.vimeo.com/video/${id}?autoplay=1`;
    openModal("", (frame) => {
      if (src) {
        const iframe = document.createElement("iframe");
        iframe.src = src;
        iframe.allow = "autoplay; fullscreen; picture-in-picture";
        iframe.allowFullscreen = true;
        iframe.title = btn.getAttribute("aria-label") || "Video";
        frame.appendChild(iframe);
      } else if (url) {
        const video = document.createElement("video");
        video.src = url;
        video.controls = true;
        video.autoplay = true;
        video.playsInline = true;
        frame.appendChild(video);
      }
    });
  };

  const openImage = (src, alt) =>
    openModal("image", (frame) => {
      const img = document.createElement("img");
      img.src = src;
      img.alt = alt || "";
      frame.appendChild(img);
    });

  const openPage = (url, title) =>
    openModal("page", (frame) => {
      frame.innerHTML = `<h2 class="sx-title"></h2><div class="sx-rte" data-page-body>Loading…</div>`;
      $(".sx-title", frame).textContent = title || "";
      fetchHtml(url).then((doc) => {
        const body = $("[data-page-body]", frame);
        if (!body) return;
        const source = doc && (doc.querySelector(".story__body") || doc.querySelector(".rte") || doc.querySelector(".sx-rte") || doc.querySelector("#main"));
        if (source) body.innerHTML = source.innerHTML;
        else body.innerHTML = `<p><a href="${url}">Open ${title || "page"}</a></p>`;
      });
    });

  /* ── Slideshow (scrolling layout) ────────────────────────── */
  const wireSlideshows = () => {
    $$("[data-slideshow]").forEach((root) => {
      if (root.dataset.sxWired) return;
      root.dataset.sxWired = "1";
      const track = $("[data-slideshow-track]", root);
      if (!track) return;
      const dots = $$("[data-slide-to]", root);
      const count = track.children.length;
      const current = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      const go = (i) => {
        const idx = (i + count) % count;
        track.scrollTo({ left: idx * track.clientWidth, behavior: "smooth" });
      };
      const paint = () => {
        const idx = current();
        dots.forEach((dot, n) => dot.classList.toggle("is-active", n === idx));
      };
      track.addEventListener("scroll", () => requestAnimationFrame(paint), { passive: true });
      dots.forEach((dot) => dot.addEventListener("click", () => go(Number(dot.getAttribute("data-slide-to")))));
      root.sxGo = go;
      const speed = Number(root.getAttribute("data-autoplay"));
      if (speed > 0 && count > 1 && !designMode) {
        let paused = false;
        root.addEventListener("pointerenter", () => (paused = true));
        root.addEventListener("pointerleave", () => (paused = false));
        every(speed, () => {
          if (!paused && root.offsetParent) go(current() + 1);
        });
      }
    });

    // Card-stack slideshow: slides are cards; autoplay advances the stack
    // while one of them is on screen.
    const auto = $("[data-card-autoplay]");
    if (auto && !designMode && !window.sxCardAuto) {
      window.sxCardAuto = true;
      const speed = Number(auto.getAttribute("data-card-autoplay")) || 0;
      if (speed > 0) {
        let touched = false;
        ["pointerdown", "wheel", "keydown"].forEach((evt) => document.addEventListener(evt, () => (touched = true), { passive: true, once: true }));
        every(speed, () => {
          const stack = window.AugustCardStack;
          if (!stack || touched) return;
          const cards = $$("[data-card]");
          const active = cards[stack.active];
          if (!active || !active.hasAttribute("data-card-autoplay")) return;
          const next = cards[stack.active + 1];
          if (next && next.hasAttribute("data-card-autoplay")) stack.goTo(stack.active + 1);
          else stack.goTo(cards.findIndex((c) => c.hasAttribute("data-card-autoplay")));
        });
      }
    }
  };

  /* ── Scrolling promotion / logo marquee ──────────────────── */
  const wireMarquees = () => {
    $$("[data-marquee]").forEach((el) => {
      const track = $(".sx-marquee__track", el);
      if (!track || el.dataset.sxWired) return;
      el.dataset.sxWired = "1";
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      // Only scroll when there is something to scroll past.
      const dup = $(".sx-marquee__dup", track);
      const natural = dup ? track.scrollWidth - dup.scrollWidth : track.scrollWidth;
      const fits = natural <= el.clientWidth;
      el.classList.toggle("is-static", fits && !el.hasAttribute("data-marquee-always"));
      if ((fits && !el.hasAttribute("data-marquee-always")) || reduce) {
        track.style.animation = "none";
        if (dup) dup.hidden = true;
        track.style.justifyContent = "center";
        track.style.width = "100%";
      }
    });
  };

  /* ── Shop the look ───────────────────────────────────────── */
  const showLook = (root, id) => {
    root.classList.add("is-open");
    $$("[data-look-dot]", root).forEach((d) => d.classList.toggle("is-active", d.getAttribute("data-look-dot") === id));
    $$("[data-look-product]", root).forEach((p) => p.classList.toggle("is-active", p.getAttribute("data-look-product") === id));
  };

  /* ── Scroll animations (Layout → Animations) ─────────────── */
  const wireReveal = () => {
    if (!opts.animationsScroll || designMode) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;
    const root = $(".page-scroll");
    if (!root) return;
    const vh = window.innerHeight;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      },
      { root, rootMargin: "0px 0px -8% 0px" }
    );
    $$(".page-scroll > .shopify-section > .sx > .sx-w").forEach((el) => {
      if (el.classList.contains("sx-reveal")) return;
      if (el.querySelector("[data-pdp], [data-plp], [data-cart-list], form[action*='/account']")) return;
      if (el.getBoundingClientRect().top < vh * 0.9) return;
      el.classList.add("sx-reveal");
      io.observe(el);
    });
  };

  /* Parallax images: banners drift a little slower than the page. */
  const wireParallax = () => {
    if (!opts.parallax || designMode) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = $(".page-scroll");
    if (!root || root.dataset.sxParallax) return;
    const media = $$(".page-scroll .sx-banner > .sx-banner__media, .page-scroll .sx-banner > img.sx-banner__media");
    if (!media.length) return;
    root.dataset.sxParallax = "1";
    let ticking = false;
    const paint = () => {
      ticking = false;
      const vh = window.innerHeight;
      media.forEach((el) => {
        const box = el.parentElement.getBoundingClientRect();
        if (box.bottom < 0 || box.top > vh) return;
        const progress = (box.top + box.height / 2 - vh / 2) / vh;
        el.style.transform = `translate3d(0, ${(progress * -24).toFixed(1)}px, 0) scale(1.08)`;
      });
    };
    root.addEventListener(
      "scroll",
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(paint);
      },
      { passive: true }
    );
    paint();
  };

  /* ── Product cards ───────────────────────────────────────── */
  // Hover slideshow (Product card → Images in slideshow / Slideshow delay)
  const cycleState = new WeakMap();
  const startCycle = (media) => {
    if (!opts.animationsHover || cycleState.has(media)) return;
    const img = $("img", media);
    const list = (media.getAttribute("data-cycle") || "").split("|").filter(Boolean);
    if (!img || !list.length) return;
    const original = { src: img.getAttribute("src"), srcset: img.getAttribute("srcset") };
    const frames = [original.src].concat(list);
    let i = 0;
    const delay = (Number(media.getAttribute("data-cycle-delay")) || 1.5) * 1000;
    const tick = () => {
      i = (i + 1) % frames.length;
      img.removeAttribute("srcset");
      img.src = frames[i];
    };
    const first = setTimeout(tick, Math.min(500, delay));
    const id = setInterval(tick, delay);
    cycleState.set(media, { id, first, original, img });
  };
  const stopCycle = (media) => {
    const state = cycleState.get(media);
    if (!state) return;
    clearInterval(state.id);
    clearTimeout(state.first);
    state.img.src = state.original.src;
    if (state.original.srcset) state.img.setAttribute("srcset", state.original.srcset);
    cycleState.delete(media);
  };
  if (window.matchMedia("(hover: hover)").matches) {
    document.addEventListener("pointerover", (e) => {
      const media = e.target.closest && e.target.closest("[data-cycle]");
      if (media) startCycle(media);
    });
    document.addEventListener("pointerout", (e) => {
      const media = e.target.closest && e.target.closest("[data-cycle]");
      if (media && !media.contains(e.relatedTarget)) stopCycle(media);
    });
  }

  const flash = (el, text) => {
    if (!el) return;
    el.classList.add("is-done");
    if (text) el.setAttribute("data-flash", text);
    setTimeout(() => el.classList.remove("is-done"), 1400);
  };

  const quickAdd = (el) => {
    const id = Number(el.getAttribute("data-quick-add"));
    if (!id || !window.AugustCart || !window.AugustCart.addVariant) return;
    if (el.classList.contains("is-busy")) return;
    el.classList.add("is-busy");
    window.AugustCart.addVariant(id, 1)
      .then(() => {
        flash(el);
        if (opts.cart && opts.cart.style === "page") location.href = routes.cart || "/cart";
        else if (opensBagSheet() && !el.closest("[data-cart-addons]")) openBag();
      })
      .catch(() => {
        const card = el.closest("a[href]");
        if (card) location.href = card.href;
      })
      .finally(() => el.classList.remove("is-busy"));
  };

  /* Quick view: the product's quick-view section in a sheet. */
  const ensureQuickSheet = () => {
    let sheet = document.getElementById("quick-view-sheet");
    if (sheet) return sheet;
    sheet = document.createElement("div");
    sheet.className = "sheet sheet--large";
    sheet.id = "quick-view-sheet";
    sheet.setAttribute("data-sheet", "");
    sheet.setAttribute("aria-label", "Quick view");
    sheet.innerHTML =
      '<div class="sheet__backdrop" data-sheet-close></div>' +
      '<div class="sheet__panel" role="dialog" aria-modal="true">' +
      '<div class="sheet__grabber" aria-hidden="true"></div>' +
      '<header class="sheet__header"><div><p class="sheet__eyebrow">Quick view</p></div>' +
      '<button class="sheet__close" type="button" aria-label="Close" data-sheet-close>&times;</button></header>' +
      '<div class="sheet__body" data-quick-view-slot></div></div>';
    document.body.appendChild(sheet);
    if (window.Sheet && window.Sheet.register) window.Sheet.register(sheet);
    return sheet;
  };

  const quickView = (el) => {
    const url = el.getAttribute("data-quick-view");
    if (!url || !window.Sheet) {
      if (url) location.href = url;
      return;
    }
    const sheet = ensureQuickSheet();
    const slot = $("[data-quick-view-slot]", sheet);
    slot.innerHTML = '<p class="sx-empty">Loading…</p>';
    window.Sheet.open("quick-view-sheet");
    fetchHtml(url + (url.includes("?") ? "&" : "?") + "section_id=api-product-quickview").then((doc) => {
      const body = doc && doc.querySelector("[data-quick-view-body]");
      if (!body) {
        location.href = url;
        return;
      }
      slot.innerHTML = "";
      slot.appendChild(document.importNode(body, true));
      const form = $("[data-quick-form]", slot);
      const select = form && $("select[name='id']", form);
      if (select) {
        select.addEventListener("change", () => {
          const opt = select.selectedOptions[0];
          const price = $("[data-quick-price]", slot);
          const image = $("[data-quick-image]", slot);
          if (price && opt.dataset.price) price.textContent = opt.dataset.price;
          if (image && opt.dataset.image) image.src = opt.dataset.image;
        });
      }
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const data = new FormData(form);
          const id = Number(data.get("id"));
          const properties = {};
          data.forEach((value, key) => {
            const m = /^properties\[(.+)\]$/.exec(key);
            if (m && value) properties[m[1]] = value;
          });
          const btn = $("button[type='submit']", form);
          const error = $("[data-quick-error]", form);
          if (error) error.hidden = true;
          if (btn) btn.disabled = true;
          window.AugustCart.addVariant(id, 1, Object.keys(properties).length ? properties : undefined)
            .then(() => {
              if (opts.cart && opts.cart.style === "page") {
                location.href = routes.cart || "/cart";
                return;
              }
              if (btn) btn.textContent = "Added ✓";
              setTimeout(() => {
                window.Sheet.close("quick-view-sheet");
                if (opensBagSheet()) openBag();
              }, 700);
            })
            .catch((err) => {
              if (error) {
                error.textContent = (err && err.message) || "Couldn’t add that — try again.";
                error.hidden = false;
              }
            })
            .finally(() => {
              if (btn) btn.disabled = false;
            });
        });
      }
    });
  };

  /* ── Collection toolbar ──────────────────────────────────── */
  const LAYOUT_KEY = "august:plp-layout";
  const applyGridLayout = () => {
    const grid = $("[data-product-grid][data-cols]");
    if (!grid) return;
    const saved = store.get(LAYOUT_KEY, {});
    const base = Number(grid.getAttribute("data-cols")) || 4;
    const setCols = (prefix, n) => {
      Array.from(grid.classList)
        .filter((c) => c.indexOf(prefix) === 0)
        .forEach((c) => grid.classList.remove(c));
      grid.classList.add(prefix + n);
    };
    if ($("[data-layout]")) {
      const roomy = saved.desktop === "roomy";
      setCols("cols-d-", roomy ? Math.max(2, base - 1) : base);
      $$("[data-layout]").forEach((btn) => {
        if (btn.closest("[data-announce]")) return;
        const on = btn.getAttribute("data-layout") === (roomy ? "roomy" : "default");
        btn.classList.toggle("is-active", on);
        btn.setAttribute("aria-pressed", on ? "true" : "false");
      });
    }
    if ($("[data-layout-mobile]") && saved.mobile) {
      setCols("cols-m-", saved.mobile);
    }
    const current = (Array.from(grid.classList).find((c) => c.indexOf("cols-m-") === 0) || "cols-m-2").slice(7);
    $$("[data-layout-mobile]").forEach((btn) => {
      const on = btn.getAttribute("data-layout-mobile") === String(current);
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };

  /* ── Related, complementary and recently viewed products ─── */
  const RECENT_KEY = "august:recent";
  const rememberProduct = () => {
    const p = boot.product;
    if (!p || !p.handle || boot.template !== "product") return;
    const list = store.get(RECENT_KEY, []).filter((h) => h !== p.handle);
    list.unshift(p.handle);
    store.set(RECENT_KEY, list.slice(0, 24));
  };

  const reveal = (el) => {
    const root = el.closest("[data-related-root]");
    if (root) root.hidden = false;
  };

  const wireRelated = () => {
    $$("[data-related][data-url]").forEach((panel) => {
      if (panel.dataset.sxWired) return;
      panel.dataset.sxWired = "1";
      const show = () => {
        reveal(panel);
        const tab = $("[data-related-tab]", panel.closest("[data-related-root]") || document);
        if (tab) tab.hidden = false;
      };
      if ($("[data-related-items]", panel) && $("[data-related-items]", panel).children.length) {
        show();
        return;
      }
      fetchHtml(panel.getAttribute("data-url")).then((doc) => {
        const items = doc && doc.querySelector("[data-related-items]");
        if (!items || !items.children.length) return;
        panel.innerHTML = "";
        panel.appendChild(document.importNode(items, true));
        show();
        document.dispatchEvent(new CustomEvent("august:products-added", { detail: { root: panel } }));
      });
    });

    $$("[data-complementary][data-url]").forEach((block) => {
      if (block.dataset.sxWired) return;
      block.dataset.sxWired = "1";
      block.hidden = true;
      fetchHtml(block.getAttribute("data-url")).then((doc) => {
        const result = doc && doc.querySelector("[data-complementary-result]");
        const list = $("[data-complementary-list]", block);
        if (!result || !result.children.length || !list) return;
        list.innerHTML = result.innerHTML;
        block.hidden = false;
      });
    });

    $$("[data-recent]").forEach((panel) => {
      if (panel.dataset.sxWired) return;
      panel.dataset.sxWired = "1";
      const limit = Number(panel.getAttribute("data-limit")) || 4;
      const minimum = Number(panel.getAttribute("data-minimum")) || 1;
      const exclude = panel.getAttribute("data-exclude") || "";
      const handles = store
        .get(RECENT_KEY, [])
        .filter((h) => h && h !== exclude)
        .slice(0, limit);
      const list = $("[data-recent-items]", panel);
      if (!list || handles.length < minimum) return;
      const root = routes.root && routes.root !== "/" ? routes.root.replace(/\/$/, "") : "";
      Promise.all(
        handles.map((handle) =>
          fetchHtml(`${root}/products/${encodeURIComponent(handle)}?section_id=api-product-grid-item`).then((doc) => {
            const card = doc && doc.querySelector("[data-api-card]");
            return card && card.firstElementChild ? document.importNode(card.firstElementChild, true) : null;
          })
        )
      ).then((cards) => {
        const found = cards.filter(Boolean);
        if (found.length < minimum) return;
        list.innerHTML = "";
        found.forEach((card) => list.appendChild(card));
        reveal(panel);
        const scope = panel.closest("[data-related-root]") || document;
        const tab = $("[data-recent-tab]", scope);
        if (tab) tab.hidden = false;
        // Recently viewed is the only tab with products: show it.
        const relatedTab = $("[data-related-tab]", scope);
        const tabs = panel.closest("[data-sx-tabs]");
        if (tabs && panel.hasAttribute("data-tab-panel") && (!relatedTab || relatedTab.hidden)) activateTab(tabs, "recent");
        document.dispatchEvent(new CustomEvent("august:products-added", { detail: { root: panel } }));
      });
    });
  };

  /* ── Cart: notes and shipping estimates ──────────────────── */
  const wireCartExtras = () => {
    const note = $("[data-cart-note]");
    if (note && !note.dataset.sxWired) {
      note.dataset.sxWired = "1";
      let t = null;
      const save = () => {
        if (window.AugustCart && window.AugustCart.setNote) window.AugustCart.setNote(note.value).catch(() => {});
      };
      note.addEventListener("input", () => {
        clearTimeout(t);
        t = setTimeout(save, 600);
      });
      note.addEventListener("change", save);
    }

    const ship = $("[data-cart-ship]");
    if (!ship || ship.dataset.sxWired) return;
    ship.dataset.sxWired = "1";
    const country = $("[data-ship-country]", ship);
    const provinceWrap = $("[data-ship-province-wrap]", ship);
    const province = $("[data-ship-province]", ship);
    const zip = $("[data-ship-zip]", ship);
    const rates = $("[data-ship-rates]", ship);
    const submit = $("[data-ship-submit]", ship);
    const paintProvinces = () => {
      if (!country || !province) return;
      let list = [];
      try {
        list = JSON.parse((country.selectedOptions[0] && country.selectedOptions[0].getAttribute("data-provinces")) || "[]");
      } catch {}
      province.innerHTML = "";
      list.forEach((pair) => {
        const o = document.createElement("option");
        o.value = pair[0];
        o.textContent = pair[1];
        province.appendChild(o);
      });
      if (provinceWrap) provinceWrap.hidden = list.length === 0;
    };
    if (country) {
      const preferred = Array.from(country.options).find((o) => o.value === "United States");
      if (preferred && country.selectedIndex <= 0) country.value = preferred.value;
      country.addEventListener("change", paintProvinces);
      paintProvinces();
    }
    if (submit) {
      submit.addEventListener("click", () => {
        if (!rates) return;
        rates.textContent = "Checking…";
        const params = new URLSearchParams();
        params.set("shipping_address[country]", country ? country.value : "");
        params.set("shipping_address[province]", province && !provinceWrap.hidden ? province.value : "");
        params.set("shipping_address[zip]", zip ? zip.value.trim() : "");
        fetch(`/cart/shipping_rates.json?${params.toString()}`, { credentials: "same-origin" })
          .then((r) => r.json().then((data) => ({ ok: r.ok, data })))
          .then(({ ok, data }) => {
            rates.innerHTML = "";
            if (!ok) {
              const messages = [];
              Object.keys(data || {}).forEach((key) => messages.push(`${key} ${[].concat(data[key]).join(", ")}`));
              rates.textContent = messages.join(" · ") || "Couldn’t estimate shipping for that address.";
              return;
            }
            const list = (data && data.shipping_rates) || [];
            if (!list.length) {
              rates.textContent = "No shipping options for that address.";
              return;
            }
            list.forEach((rate) => {
              const row = document.createElement("div");
              row.className = "cart-ship__rate";
              const name = document.createElement("span");
              name.textContent = rate.name;
              const price = document.createElement("span");
              price.textContent = Number(rate.price) === 0 ? "Free" : formatMoney(Math.round(Number(rate.price) * 100));
              row.appendChild(name);
              row.appendChild(price);
              rates.appendChild(row);
            });
          })
          .catch(() => {
            rates.textContent = "Couldn’t estimate shipping right now.";
          });
      });
    }
  };

  /* ── Featured posts: play a SoundCloud mix from its card ─── */
  let scPlayer = null;
  let scButton = null;
  const paintScButton = (btn, playing) => {
    if (!btn) return;
    const play = $(".is-play", btn);
    const pause = $(".is-pause", btn);
    if (play) play.hidden = playing;
    if (pause) pause.hidden = !playing;
    btn.classList.toggle("is-playing", playing);
    const label = $("[data-sc-label]", btn);
    if (label) label.textContent = playing ? "Pause" : "Play";
  };
  const toggleSc = (btn) => {
    if (!window.AugustPlayer) return;
    if (!scPlayer) {
      scPlayer = window.AugustPlayer({
        onPlay: () => paintScButton(scButton, true),
        onPause: () => paintScButton(scButton, false),
        onEnded: () => paintScButton(scButton, false),
        onError: () => paintScButton(scButton, false),
      });
    }
    if (scButton === btn) {
      scPlayer.toggle();
      return;
    }
    paintScButton(scButton, false);
    scButton = btn;
    scPlayer.setSource({ soundcloud: btn.getAttribute("data-sc-play"), src: "" }, true);
  };

  /* ── Delegated clicks ────────────────────────────────────── */
  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!t.closest) return;

    const tab = t.closest("[data-sx-tabs] [data-tab]");
    if (tab) {
      activateTab(tab.closest("[data-sx-tabs]"), tab.getAttribute("data-tab"));
      return;
    }

    const quick = t.closest("[data-quick-add]");
    if (quick) {
      e.preventDefault();
      e.stopPropagation();
      quickAdd(quick);
      return;
    }
    const view = t.closest("[data-quick-view]");
    if (view) {
      e.preventDefault();
      e.stopPropagation();
      quickView(view);
      return;
    }

    const video = t.closest("[data-video-url]");
    if (video) {
      e.preventDefault();
      openVideo(video);
      return;
    }

    const alt = t.closest("[data-alt-toggle]");
    if (alt) {
      e.preventDefault();
      e.stopPropagation();
      alt.classList.toggle("is-open");
      return;
    }

    const zoom = t.closest("[data-lightbox-src]");
    if (zoom && !t.closest("a, button")) {
      // On phones the gallery is a swipe carousel; pinch-zoom covers it.
      if (zoom.closest("[data-pdp-gallery]") && isMobile()) return;
      e.preventDefault();
      openImage(zoom.getAttribute("data-lightbox-src"), zoom.getAttribute("alt"));
      return;
    }

    const page = t.closest("[data-page-modal]");
    if (page) {
      e.preventDefault();
      openPage(page.getAttribute("data-page-modal"), page.getAttribute("data-page-title"));
      return;
    }

    const share = t.closest("[data-share]");
    if (share) {
      e.preventDefault();
      const url = new URL(share.getAttribute("data-share-url") || location.href, location.origin).href;
      const title = share.getAttribute("data-share-title") || document.title;
      const done = () => {
        const label = share.textContent;
        share.textContent = share.getAttribute("data-copied") || "Link copied";
        setTimeout(() => (share.textContent = label), 1600);
      };
      if (navigator.share) navigator.share({ title, url }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(done).catch(() => {});
      return;
    }

    const more = t.closest("[data-desc-more]");
    if (more) {
      const card = more.closest("[data-desc]");
      if (!card) return;
      const collapsed = card.classList.toggle("is-collapsed");
      more.textContent = collapsed ? more.getAttribute("data-more") || "Read more" : more.getAttribute("data-less") || "Read less";
      return;
    }

    const dot = t.closest("[data-look-dot]");
    if (dot) {
      showLook(dot.closest("[data-look]"), dot.getAttribute("data-look-dot"));
      return;
    }
    const lookClose = t.closest("[data-look-close]");
    if (lookClose) {
      const look = lookClose.closest("[data-look]");
      look.classList.remove("is-open");
      $$("[data-look-dot]", look).forEach((d) => d.classList.remove("is-active"));
      return;
    }

    const layout = t.closest("[data-layout]");
    if (layout && layout.tagName === "BUTTON") {
      const saved = store.get(LAYOUT_KEY, {});
      saved.desktop = layout.getAttribute("data-layout");
      store.set(LAYOUT_KEY, saved);
      applyGridLayout();
      return;
    }
    const layoutMobile = t.closest("[data-layout-mobile]");
    if (layoutMobile) {
      const saved = store.get(LAYOUT_KEY, {});
      saved.mobile = layoutMobile.getAttribute("data-layout-mobile");
      store.set(LAYOUT_KEY, saved);
      applyGridLayout();
      return;
    }
    const side = t.closest("[data-side-toggle]");
    if (side) {
      const nav = $("[data-side]");
      if (!nav) return;
      nav.hidden = !nav.hidden;
      side.setAttribute("aria-expanded", nav.hidden ? "false" : "true");
      return;
    }

    const sc = t.closest("[data-sc-play]");
    if (sc) {
      e.preventDefault();
      e.stopPropagation();
      toggleSc(sc);
      return;
    }

    const print = t.closest("[data-gift-print]");
    if (print) window.print();
  });

  // Keyboard access for the card buttons that are spans inside a link.
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const el = e.target.closest && e.target.closest("[data-quick-add], [data-quick-view]");
    if (!el) return;
    e.preventDefault();
    if (el.hasAttribute("data-quick-add")) quickAdd(el);
    else quickView(el);
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!t.matches) return;
    if (t.matches("[data-autosubmit]")) {
      if (t.form) t.form.submit();
      return;
    }
    if (t.matches("[data-sort-by]")) {
      const url = new URL(location.href);
      url.searchParams.set("sort_by", t.value);
      url.searchParams.delete("page");
      location.href = url.toString();
    }
  });

  document.addEventListener("august:cart-changed", paintFreeShipping);

  /* ── Bag: offers, promotions and the bag sheet ──────────────
     "Cart opens instantly with the promotions and free shipping showing."
     The product page has its own added-to-bag sheet (august-live.js); a quick
     add from a card, quick view or add-on opens this one. Both show the same
     offers: the header banner, promotion status, free-shipping progress.
     Promotions without Shopify Plus: the theme can show and track them, the
     discount itself is an ordinary Shopify discount (see theme/README.md). */
  const bagCfg = boot.bag || {};
  const PROMO_LIMIT = Number(bagCfg.threshold) || 50;
  const escHtml = (v) =>
    String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* "gift" · "excluded" · "eligible" · "" for one cart line. Tags come from
     the catalog JSON / bootstrap; price decides the rest. */
  const promoOf = (item) => {
    const id = String(item && item.id);
    const catalog = window.AugustCatalog && window.AugustCatalog.byId ? window.AugustCatalog.byId(id) : null;
    const flag = (bagCfg.promo && bagCfg.promo[id]) || (catalog && catalog.promo) || "";
    if (flag === "gift") return "gift";
    if (flag === "excluded") return "excluded";
    const price = Number(item && item.price) || 0;
    return price > 0 && price < PROMO_LIMIT ? "eligible" : "";
  };
  const promoState = (items) =>
    (items || []).reduce(
      (acc, item) => {
        const kind = promoOf(item);
        if (kind) acc[kind] += Number(item.qty) || 1;
        return acc;
      },
      { eligible: 0, gift: 0, excluded: 0 }
    );

  /* The header banner's own text (Marquee chip, else the first announcement). */
  const bannerText = () => {
    if (bagCfg.banner === false) return "";
    const tpl = $("[data-announce-template]");
    const chip = tpl && tpl.content ? tpl.content.querySelector(".announce-chip") : $(".announce-chip");
    let text = "";
    if (chip) {
      const part = chip.querySelector(".announce-chip__text, .announce-chip__track > span");
      text = (part || chip).textContent;
    }
    if (!text) {
      const item = $("[data-announce-item]");
      text = item ? item.textContent : "";
    }
    return text.replace(/\s+/g, " ").trim();
  };
  const paintBanner = () => {
    const text = bannerText();
    $$("[data-bag-banner]").forEach((el) => {
      el.textContent = text;
      el.hidden = !text;
    });
  };

  const paintBagOffers = () => {
    const cart = window.AugustCart;
    const items = cart && cart.items ? cart.items() : [];
    const state = promoState(items);
    const text = state.gift
      ? "Gift item added. Qualifying discounts apply at checkout."
      : state.eligible
        ? `${state.eligible} low-price item${state.eligible === 1 ? "" : "s"} eligible for bag promotions.`
        : `Add eligible items under ${formatMoney(PROMO_LIMIT * 100)} to unlock bag promotions and gifts.`;
    $$("[data-bag-promo-text]").forEach((el) => {
      el.textContent = text;
    });
    paintBanner();
    const subtotal = cart && cart.subtotal ? Math.round(cart.subtotal() * 100) : (boot.cart && boot.cart.total_price) || 0;
    $$("[data-bag-free]").forEach((el) => {
      const limit = Number(el.getAttribute("data-limit")) || 0;
      const left = Math.max(0, limit - subtotal);
      const label = $("[data-bag-free-text]", el);
      if (label) {
        label.textContent =
          left > 0
            ? (el.getAttribute("data-message") || "Spend ||amount|| more for free shipping").replace("||amount||", formatMoney(left))
            : el.getAttribute("data-done") || "You’ve unlocked free shipping";
      }
      el.style.setProperty("--pct", (limit > 0 ? Math.min(100, (subtotal / limit) * 100) : 100) + "%");
    });
  };

  const opensBagSheet = () => {
    const style = opts.cart && opts.cart.style;
    return style !== "page" && style !== "compatible" && boot.template !== "cart" && !!$("#bag-sheet");
  };

  const openBag = () => {
    const sheet = $("#bag-sheet");
    if (!sheet || !window.Sheet) return false;
    const items = window.AugustCart && window.AugustCart.items ? window.AugustCart.items() : [];
    const lines = $("[data-bag-lines]", sheet);
    if (lines) {
      const shown = items.slice(-4).reverse();
      const more = items.length - shown.length;
      lines.innerHTML =
        shown
          .map((item) => {
            const meta = [item.brand, item.size, item.qty > 1 ? `× ${item.qty}` : ""].filter(Boolean).join(" · ");
            const img = item.img ? `<img src="${escHtml(item.img)}" alt="" width="64" height="64" loading="lazy">` : "";
            return (
              `<div class="bag-line"><span class="bag-line__thumb">${img}</span>` +
              `<span class="bag-line__info"><span class="bag-line__title">${escHtml(item.title)}</span>` +
              `<span class="bag-line__meta">${escHtml(meta)}</span></span>` +
              `<span class="bag-line__price">${formatMoney(Math.round((Number(item.price) || 0) * 100 * (Number(item.qty) || 1)))}</span></div>`
            );
          })
          .join("") + (more > 0 ? `<p class="bag-line__more">+ ${more} more in your bag</p>` : "");
    }
    paintBagOffers();
    window.Sheet.open("bag-sheet");
    return true;
  };

  window.AugustBag = { open: openBag, promoOf, promoState, paintBanner, refresh: paintBagOffers };
  document.addEventListener("august:cart-changed", paintBagOffers);

  /* ── Button labels typed in ALL CAPS ─────────────────────────
     Major buttons read "Shop Now" / "Happy Holidays Start Here", not
     "SHOP NOW". CSS (text-transform: capitalize) capitalises every word but
     cannot lower-case the rest, so a label that was saved in capitals in
     the theme editor is lower-cased here first. Banners and announcements
     stay in capitals on purpose (they are not buttons). */
  const BUTTON_SEL = ".btn, .sx-btn, .brand-banner__cta, .offer__join";
  const titleCaseButtons = (root = document) => {
    $$(BUTTON_SEL, root).forEach((el) => {
      if (el.children.length || el.classList.contains("uppercase") || el.hasAttribute("data-keep-case")) return;
      const label = el.textContent.trim();
      if (label.length < 4 || label !== label.toUpperCase() || !/[A-Z]{3,}/.test(label)) return;
      el.textContent = el.textContent.replace(label, label.toLowerCase());
    });
  };

  /* ── Boot ────────────────────────────────────────────────── */
  const init = () => {
    titleCaseButtons();
    paintBagOffers();
    wireHeader();
    placeSubfooter();
    openDesktopDetails();
    wireAnnouncement();
    wirePopups();
    wireSlideshows();
    wireMarquees();
    applyGridLayout();
    rememberProduct();
    wireRelated();
    wireCartExtras();
    wireReveal();
    wireParallax();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  /* ── Theme editor ────────────────────────────────────────── */
  if (designMode) {
    // Sections whose scripts bind once at load: reload the preview so the
    // editor always shows a working header, footer, home and bag.
    const RELOAD =
      "[data-header], .site-footer, [data-subfooter], [data-tabbar], [data-announce-template], [data-scroll-note], " +
      ".radio-card, [data-pdp], [data-plp], [data-cart-list], [data-cart-summary], .account-page";
    const needsReload = (el) => !!(el && el.querySelector && el.querySelector(RELOAD));
    const recompose = () => {
      if (window.AugustComposeHome) window.AugustComposeHome();
      if (window.AugustCardStack && window.AugustCardStack.refresh) window.AugustCardStack.refresh();
    };
    const showInStack = (el) => {
      const stack = window.AugustCardStack;
      if (!stack || !el) return;
      const idx = stack.indexOf(el.querySelector("[data-card]") || el);
      if (idx >= 0) stack.goTo(idx);
    };
    const rewire = () => {
      if (window.AugustAnnounce) window.AugustAnnounce();
      init();
    };

    document.addEventListener("shopify:section:load", (e) => {
      if (needsReload(e.target)) {
        location.reload();
        return;
      }
      recompose();
      rewire();
      showInStack(e.target);
    });
    document.addEventListener("shopify:section:unload", () => {
      setTimeout(() => {
        recompose();
      }, 0);
    });
    document.addEventListener("shopify:section:reorder", () => {
      // Composed cards hold several sections; rebuild from the new order.
      location.reload();
    });
    document.addEventListener("shopify:section:select", (e) => {
      showInStack(e.target);
      if (!e.target.closest("[data-card-stack]") && e.target.scrollIntoView) {
        const first = e.target.firstElementChild;
        if (first && !first.closest(".site-header, .site-footer, .sheet")) e.target.scrollIntoView({ block: "start", behavior: "smooth" });
      }
      const sheet = e.target.querySelector && e.target.querySelector(".footer-sheet");
      if (sheet && window.Sheet) window.Sheet.open(sheet.id);
      $$("[data-popup]", e.target).forEach((p) => p.classList.remove("is-open"));
    });
    document.addEventListener("shopify:section:deselect", (e) => {
      const sheet = e.target.querySelector && e.target.querySelector(".footer-sheet");
      if (sheet && window.Sheet) window.Sheet.close(sheet.id);
      $$("[data-popup]", e.target).forEach((p) => p.classList.remove("is-open"));
    });
    document.addEventListener("shopify:block:select", (e) => {
      const el = e.target;
      // Card-stack cards (featured brands, slides)
      if (el.closest("[data-card-stack]")) showInStack(el.hasAttribute("data-card") ? el : el.closest("[data-card]") || el);
      // Popups
      const popup = el.closest("[data-popup]");
      if (popup) {
        $$("[data-popup]").forEach((p) => p.classList.toggle("is-open", p === popup));
        return;
      }
      // Announcement bar
      const item = el.closest("[data-announce-item]");
      if (item) {
        const bar = item.closest("[data-announce]");
        if (bar && bar.sxShow) bar.sxShow(item);
        return;
      }
      // Tabs
      if (el.matches("[data-tab]")) activateTab(el.closest("[data-sx-tabs]"), el.getAttribute("data-tab"));
      // Slideshow
      const slide = el.closest("[data-slideshow-track] > *");
      if (slide) {
        const root = slide.closest("[data-slideshow]");
        if (root && root.sxGo) root.sxGo(Array.from(slide.parentElement.children).indexOf(slide));
      }
      // Shop the look
      if (el.matches("[data-look-dot]")) showLook(el.closest("[data-look]"), el.getAttribute("data-look-dot"));
      // Accordions
      const acc = el.closest("details");
      if (acc && !acc.matches("[data-sheet] details")) acc.open = true;
      // Footer blocks live in the info sheet
      const sheet = el.closest(".footer-sheet");
      if (sheet && window.Sheet) window.Sheet.open(sheet.id);
      // Header mega-menu blocks: open the menu they belong to
      if (el.scrollIntoView && !el.closest("[data-card-stack], .site-header, .sheet, [data-popup]")) {
        el.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    });
    document.addEventListener("shopify:block:deselect", (e) => {
      const popup = e.target.closest("[data-popup]");
      if (popup) popup.classList.remove("is-open");
    });
  }
})();
