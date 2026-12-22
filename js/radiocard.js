/* August — AUGUST AUX card (Card 4)
   One-row paginated mix grid. Playback goes through js/sc-player.js:
   SoundCloud tracks play via a hidden Widget iframe behind this custom UI
   (no SC branding); mixes without a track id fall back to their direct
   audio file. */
document.addEventListener("DOMContentLoaded", () => {
  const radioCard = document.querySelector(".card-stack__card--radio");
  if (!radioCard || !window.AugustAux) return;

  const gridEl = radioCard.querySelector("[data-aux-grid]");
  const pagesEl = radioCard.querySelector("[data-aux-pages]");
  const playBtn = radioCard.querySelector("[data-radio-play]");
  const playIcon = playBtn?.querySelector(".radio-hero__play-icon");
  const pauseIcon = playBtn?.querySelector(".radio-hero__pause-icon");
  const titleEl = radioCard.querySelector("[data-radio-title]");
  const subEl = radioCard.querySelector("[data-radio-sub]");
  const radioWrapper = radioCard.querySelector(".radio-card");
  const barEl = radioCard.querySelector("[data-radio-bar]");
  const expandBtn = radioCard.querySelector("[data-radio-expand]");
  const seekEl = radioCard.querySelector("[data-radio-seek]");
  const seekFill = radioCard.querySelector("[data-radio-seek-fill]");
  const timeEl = radioCard.querySelector("[data-radio-time]");
  const prevBtn = radioCard.querySelector("[data-radio-prev]");
  const nextBtn = radioCard.querySelector("[data-radio-next]");

  /* The AUX card owns its audio — no floating mini player anywhere. */
  const MIXES = window.AugustAux.MIXES;
  if (!MIXES.length) return; // theme: AUX blog not configured yet — keep Liquid markup

  const columnCount = () => {
    if (!gridEl) return 3;
    const cols = getComputedStyle(gridEl).gridTemplateColumns.split(" ").filter(Boolean);
    return Math.max(1, cols.length);
  };
  // One row of tiles, matching however many columns the grid currently has.
  // The card itself only pages through the first three rows; the rest lives
  // on the full archive.
  const MAX_PAGES = 3;
  let pageSize = columnCount();
  const pageCount = () => Math.min(MAX_PAGES, Math.max(1, Math.ceil(MIXES.length / pageSize)));
  const archiveLink = radioCard.querySelector("[data-aux-archive]");
  const archiveHref =
    archiveLink?.getAttribute("href") ||
    archiveLink?.getAttribute("data-aux-archive") ||
    window.AugustBootstrap?.urls?.aux ||
    "aux.html";
  const archiveLabel = (archiveLink?.textContent || "").trim() || "View Full Archive";

  let page = 0;
  // Episode numbers repeat across series (AUX NIGHT 001 ×2) — select by
  // the stable key auxdata.js assigns (track id when it has one).
  const keyOf = (m) => m.key || (m.soundcloud ? `sc-${m.soundcloud}` : `no-${m.no}`);
  const hrefOf = (m) => m.url || (m.soundcloud ? `mix.html?sc=${m.soundcloud}` : `mix.html?m=${m.no}`);
  let selectedKey = keyOf(MIXES[0]);

  /* ── Rendering ───────────────────────────────────────────── */
  const renderGrid = () => {
    if (!gridEl) return;
    const slice = MIXES.slice(page * pageSize, page * pageSize + pageSize);
    gridEl.innerHTML = slice
      .map((m) => `
      <a class="radio-cover aux-tile${keyOf(m) === selectedKey ? " is-active" : ""}" href="${hrefOf(m)}" data-aux-no="${keyOf(m)}" aria-label="August ${m.series || "AUX"} ${m.no} — ${m.name}">
        <div class="aux-tile__art"><img src="${m.art}" alt="" loading="lazy" /></div>
        <span class="aux-tile__no">${(m.series || "AUX").toUpperCase()} :: ${m.no} · ${m.genre}</span>
        <span class="aux-tile__title">${m.name}</span>
      </a>`)
      .join("");
  };

  const renderPages = () => {
    if (!pagesEl) return;
    let html = "";
    for (let i = 0; i < pageCount(); i++) {
      html += `<button class="aux-page${i === page ? " is-active" : ""}" type="button" data-aux-page="${i}" aria-label="Page ${i + 1}"${i === page ? ' aria-current="page"' : ""}>${i + 1}</button>`;
    }
    if (archiveHref) {
      const href = String(archiveHref).replace(/"/g, "&quot;");
      const label = String(archiveLabel).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
      html += `<a class="aux-archive__all" href="${href}">${label}</a>`;
    }
    pagesEl.innerHTML = html;
  };

  /* ── Player ──────────────────────────────────────────────── */
  const player = window.AugustPlayer
    ? window.AugustPlayer({
        onPlay: () => syncPlayState(),
        onPause: () => syncPlayState(),
        onEnded: () => {
          syncPlayState();
          const idx = MIXES.findIndex((m) => keyOf(m) === selectedKey);
          const next = MIXES[(idx + 1) % MIXES.length];
          selectMix(keyOf(next));
        },
        onProgress: () => paintProgress(),
        onError: () => syncPlayState(),
      })
    : null;

  const syncPlayState = () => {
    const playing = Boolean(player?.playing);
    if (radioWrapper) radioWrapper.classList.toggle("is-playing", playing);
    // toggleAttribute, not .hidden — the icons are SVG elements, which
    // don't implement the HTMLElement `hidden` property.
    if (playIcon) playIcon.toggleAttribute("hidden", playing);
    if (pauseIcon) pauseIcon.toggleAttribute("hidden", !playing);
    if (playBtn) playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
  };

  const selectMix = (key, autoplay = true) => {
    const idx = MIXES.findIndex((m) => keyOf(m) === key);
    if (idx === -1) return;
    const mix = MIXES[idx];
    selectedKey = key;

    if (titleEl) {
      titleEl.textContent = `${mix.series ? `August ${mix.series}` : "August AUX"} :: ${mix.no}`;
      if (titleEl.tagName === "A") titleEl.setAttribute("href", hrefOf(mix));
    }
    if (subEl) subEl.textContent = mix.name;

    player?.setSource({ soundcloud: mix.soundcloud, src: mix.src }, autoplay);

    renderGrid();
    syncPlayState();
  };

  const togglePlay = () => {
    if (!player) return;
    if (!player.hasSource) {
      selectMix(selectedKey);
      return;
    }
    player.toggle();
  };

  const stepMix = (dir) => {
    const idx = MIXES.findIndex((m) => keyOf(m) === selectedKey);
    const next = MIXES[(idx + dir + MIXES.length) % MIXES.length];
    selectMix(keyOf(next));
  };

  /* ── Expand / collapse (tap the bar, iOS mini-player style) ─ */
  const setExpanded = (open) => {
    if (!barEl) return;
    barEl.classList.toggle("is-expanded", open);
    expandBtn?.setAttribute("aria-expanded", String(open));
    expandBtn?.setAttribute("aria-label", open ? "Collapse player" : "Expand player");
  };

  barEl?.addEventListener("click", (e) => {
    // Buttons and the seek slider do their own thing
    if (e.target.closest("button, a, .radio-seek")) return;
    e.stopPropagation();
    setExpanded(!barEl.classList.contains("is-expanded"));
  });

  expandBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    setExpanded(!barEl.classList.contains("is-expanded"));
  });

  /* ── Seek + time ─────────────────────────────────────────── */
  const fmt = (sec) => {
    if (!Number.isFinite(sec)) return "0:00";
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  const paintProgress = () => {
    if (!player) return;
    const ratio = player.duration ? player.currentTime / player.duration : 0;
    if (seekFill) seekFill.style.width = `${ratio * 100}%`;
    if (seekEl) seekEl.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));
    if (timeEl) timeEl.textContent = `${fmt(player.currentTime)} / ${fmt(player.duration || 0)}`;
  };

  const seekFromEvent = (e) => {
    if (!player?.duration || !seekEl) return;
    const rect = seekEl.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    player.seekRatio(ratio);
    paintProgress();
  };

  if (seekEl) {
    seekEl.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      e.preventDefault();
      try { seekEl.setPointerCapture(e.pointerId); } catch { /* synthetic / inactive pointer */ }
      seekFromEvent(e);
    });
    seekEl.addEventListener("pointermove", (e) => {
      if (!seekEl.hasPointerCapture(e.pointerId)) return;
      seekFromEvent(e);
    });
    seekEl.addEventListener("keydown", (e) => {
      if (!player?.duration) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        player.seekBy(5);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        player.seekBy(-5);
      }
      paintProgress();
    });
  }

  prevBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    stepMix(-1);
  });
  nextBtn?.addEventListener("click", (e) => {
    e.stopPropagation();
    stepMix(1);
  });

  /* ── Events ──────────────────────────────────────────────── */
  gridEl?.addEventListener("click", (e) => {
    const tile = e.target.closest("[data-aux-no]");
    if (!tile) return;
    // Links navigate to mix.html — don't hijack.
    if (tile.tagName === "A") return;
    e.stopPropagation();
    selectMix(tile.getAttribute("data-aux-no"));
  });

  pagesEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-aux-page]");
    if (!btn || btn.disabled) return;
    e.stopPropagation();
    const v = btn.getAttribute("data-aux-page");
    if (v === "prev") page = Math.max(0, page - 1);
    else if (v === "next") page = Math.min(pageCount() - 1, page + 1);
    else page = Number(v);
    renderGrid();
    renderPages();
    // Bring the top of the grid back into view when flipping pages
    gridEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });

  if (playBtn) {
    playBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      togglePlay();
    });
  }

  const eventsEl = radioCard.querySelector("[data-aux-events]");
  if (eventsEl) {
    eventsEl.innerHTML = window.AugustAux.EVENTS.slice(0, 9)
      .map(
        (ev) => `
      <li>
        <a class="aux-event" href="${ev.url || `event.html?e=${ev.id}`}">
          <div class="aux-event__meta">
            <span class="aux-event__series">${ev.series}</span>
            <span class="aux-event__date">${ev.date}</span>
          </div>
          <h3 class="aux-event__title">${ev.title}</h3>
          <p class="aux-event__excerpt">${ev.excerpt}</p>
        </a>
      </li>`
      )
      .join("");
  }

  /* ── Newsletter (prototype: confirm inline, no backend) ──── */
  const newsForm = radioCard.querySelector("[data-aux-newsletter]");
  if (newsForm) {
    newsForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const btn = newsForm.querySelector("button[type=submit]");
      const input = newsForm.querySelector("input[type=email]");
      if (btn) {
        btn.textContent = "Joined ✓";
        btn.disabled = true;
      }
      if (input) input.disabled = true;
    });
  }

  /* ── Init ────────────────────────────────────────────────── */
  const syncPageSize = () => {
    const next = columnCount();
    if (next === pageSize) return;
    const first = page * pageSize;
    pageSize = next;
    page = Math.min(Math.floor(first / pageSize), pageCount() - 1);
    renderGrid();
    renderPages();
  };
  window.addEventListener("resize", syncPageSize);
  if (gridEl && typeof ResizeObserver === "function") {
    new ResizeObserver(syncPageSize).observe(gridEl);
  }
  renderGrid();
  renderPages();
  requestAnimationFrame(syncPageSize);
  // The bar's static markup names an older mix — point it at the newest
  // one (which may have just arrived from the SoundCloud feed).
  if (titleEl) {
    titleEl.textContent = `${MIXES[0].series ? `August ${MIXES[0].series}` : "August AUX"} :: ${MIXES[0].no}`;
    if (titleEl.tagName === "A") titleEl.setAttribute("href", hrefOf(MIXES[0]));
  }
  if (subEl) subEl.textContent = MIXES[0].name;
});
