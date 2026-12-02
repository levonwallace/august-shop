/* August — unified mix player backend
   SoundCloud tracks play through a hidden SoundCloud Widget iframe
   (https://w.soundcloud.com/player/api.js) so the visible UI stays
   August's own player — no SoundCloud artwork, logo, or comments.
   A direct audio file (audio_url / prototype stand-ins) is the fallback
   when a mix has no SoundCloud track. Never feed a SoundCloud stream
   URL to <audio>: it fails CORS — the Widget API is the supported path.

   Usage:
     const player = window.AugustPlayer({
       onPlay, onPause, onEnded, onProgress, onError,
     });
     player.setSource({ soundcloud: "1982757851", src: "" }, autoplay);
     player.toggle(); player.seekRatio(0.5); player.seekBy(-5);
     player.playing / player.duration / player.currentTime / player.hasSource
*/
(() => {
  let apiPromise = null;

  const loadApi = () => {
    if (window.SC && window.SC.Widget) return Promise.resolve(window.SC);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://w.soundcloud.com/player/api.js";
      script.async = true;
      script.onload = () =>
        window.SC && window.SC.Widget ? resolve(window.SC) : reject(new Error("SoundCloud Widget API unavailable"));
      script.onerror = () => reject(new Error("SoundCloud Widget API failed to load"));
      document.head.appendChild(script);
    });
    // Allow a later retry if the CDN hiccups.
    apiPromise.catch(() => { apiPromise = null; });
    return apiPromise;
  };

  const trackUrl = (value) => {
    const v = String(value || "").trim();
    if (!v) return "";
    if (/^https?:\/\//i.test(v)) return v;
    return `https://api.soundcloud.com/tracks/${v}`;
  };

  const widgetSrc = (url) =>
    "https://w.soundcloud.com/player/?" +
    new URLSearchParams({
      url,
      auto_play: "false",
      hide_related: "true",
      show_comments: "false",
      show_user: "false",
      show_reposts: "false",
      show_teaser: "false",
      visual: "false",
    }).toString();

  window.AugustPlayer = (handlers = {}) => {
    const audio = new Audio();
    audio.preload = "metadata";

    let mode = null; // "sc" | "audio"
    let playing = false;
    let durationSec = 0;
    let positionSec = 0;
    let source = { soundcloud: "", src: "" };

    let widget = null;
    let widgetReady = false;
    let pendingPlay = false;
    let pendingUrl = "";

    const emitProgress = () => handlers.onProgress?.(positionSec, durationSec);
    const setPlaying = (next) => {
      if (playing === next) return;
      playing = next;
      if (next) handlers.onPlay?.();
      else handlers.onPause?.();
    };

    /* ── SoundCloud backend ────────────────────────────────── */
    const refreshDuration = () => {
      if (!widget) return;
      widget.getDuration((ms) => {
        if (Number.isFinite(ms) && ms > 0) durationSec = ms / 1000;
        emitProgress();
      });
    };

    const bindWidget = () => {
      const E = window.SC.Widget.Events;
      widget.bind(E.READY, () => {
        widgetReady = true;
        refreshDuration();
        if (pendingUrl) {
          const url = pendingUrl;
          pendingUrl = "";
          widget.load(url, {
            auto_play: pendingPlay,
            hide_related: true,
            show_comments: false,
            show_user: false,
            show_reposts: false,
            visual: false,
            callback: refreshDuration,
          });
          return;
        }
        if (pendingPlay) widget.play();
      });
      // Guarded by mode: pausing the widget to switch to a direct file
      // must not flip the (now audio-driven) play state.
      widget.bind(E.PLAY, () => { if (mode === "sc") setPlaying(true); });
      widget.bind(E.PAUSE, () => { if (mode === "sc") setPlaying(false); });
      widget.bind(E.FINISH, () => {
        if (mode !== "sc") return;
        positionSec = 0;
        setPlaying(false);
        emitProgress();
        handlers.onEnded?.();
      });
      widget.bind(E.PLAY_PROGRESS, (e) => {
        if (mode !== "sc") return;
        if (Number.isFinite(e.currentPosition)) positionSec = e.currentPosition / 1000;
        if (Number.isFinite(e.duration) && e.duration > 0) durationSec = e.duration / 1000;
        emitProgress();
      });
      widget.bind(E.SEEK, (e) => {
        if (mode !== "sc") return;
        if (Number.isFinite(e.currentPosition)) positionSec = e.currentPosition / 1000;
        emitProgress();
      });
      if (E.ERROR) {
        widget.bind(E.ERROR, (err) => {
          setPlaying(false);
          handlers.onError?.(err);
          // Fall back to a direct file if this mix has one.
          if (source.src && mode === "sc") playAudio(source.src, pendingPlay);
        });
      }
    };

    const playSoundCloud = (value, autoplay) => {
      const url = trackUrl(value);
      if (!url) return;
      pendingPlay = Boolean(autoplay);

      if (widget && widgetReady) {
        durationSec = 0;
        positionSec = 0;
        emitProgress();
        widget.load(url, {
          auto_play: pendingPlay,
          hide_related: true,
          show_comments: false,
          show_user: false,
          show_reposts: false,
          visual: false,
          callback: refreshDuration,
        });
        return;
      }

      if (widget) {
        // Still loading its first track — swap once READY fires.
        pendingUrl = url;
        return;
      }

      const iframe = document.createElement("iframe");
      iframe.className = "august-sc-frame";
      iframe.title = "August AUX player";
      iframe.setAttribute("aria-hidden", "true");
      iframe.setAttribute("tabindex", "-1");
      iframe.setAttribute("allow", "autoplay");
      iframe.style.cssText =
        "position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none;border:0;";
      iframe.src = widgetSrc(url);
      document.body.appendChild(iframe);

      loadApi()
        .then(() => {
          widget = window.SC.Widget(iframe);
          bindWidget();
        })
        .catch((err) => {
          handlers.onError?.(err);
          if (source.src) playAudio(source.src, pendingPlay);
        });
    };

    /* ── Direct-audio backend ──────────────────────────────── */
    const playAudio = (src, autoplay) => {
      mode = "audio";
      if (widget) { try { widget.pause(); } catch { /* not ready yet */ } }
      pendingPlay = false;
      if (audio.getAttribute("src") !== src) audio.src = src;
      if (autoplay) audio.play().catch(() => {});
    };

    audio.addEventListener("play", () => { if (mode === "audio") setPlaying(true); });
    audio.addEventListener("pause", () => { if (mode === "audio") setPlaying(false); });
    audio.addEventListener("ended", () => {
      if (mode !== "audio") return;
      positionSec = 0;
      setPlaying(false);
      handlers.onEnded?.();
    });
    audio.addEventListener("timeupdate", () => {
      if (mode !== "audio") return;
      positionSec = audio.currentTime || 0;
      if (Number.isFinite(audio.duration) && audio.duration > 0) durationSec = audio.duration;
      emitProgress();
    });
    audio.addEventListener("loadedmetadata", () => {
      if (mode !== "audio") return;
      durationSec = audio.duration || 0;
      emitProgress();
    });
    audio.addEventListener("error", () => {
      if (mode === "audio") handlers.onError?.(new Error("Audio failed to load"));
    });

    /* ── Public API ────────────────────────────────────────── */
    const player = {
      setSource(next = {}, autoplay = false) {
        source = {
          soundcloud: String(next.soundcloud || "").trim(),
          src: String(next.src || "").trim(),
        };
        positionSec = 0;
        durationSec = 0;
        setPlaying(false);
        emitProgress();

        if (source.soundcloud) {
          mode = "sc";
          audio.pause();
          playSoundCloud(source.soundcloud, autoplay);
        } else if (source.src) {
          playAudio(source.src, autoplay);
        } else {
          mode = null;
        }
      },
      play() {
        if (mode === "sc") {
          pendingPlay = true;
          if (widget && widgetReady) widget.play();
          else if (!widget && source.soundcloud) playSoundCloud(source.soundcloud, true);
        } else if (mode === "audio") {
          audio.play().catch(() => {});
        }
      },
      pause() {
        pendingPlay = false;
        if (mode === "sc" && widget) { try { widget.pause(); } catch { /* noop */ } }
        if (mode === "audio") audio.pause();
      },
      toggle() {
        if (playing) player.pause();
        else player.play();
      },
      seekTo(sec) {
        if (!Number.isFinite(sec)) return;
        const target = durationSec ? Math.min(durationSec, Math.max(0, sec)) : Math.max(0, sec);
        positionSec = target;
        emitProgress();
        if (mode === "sc" && widget && widgetReady) widget.seekTo(Math.round(target * 1000));
        else if (mode === "audio" && Number.isFinite(audio.duration)) audio.currentTime = target;
      },
      seekRatio(ratio) {
        if (!durationSec) return;
        player.seekTo(Math.min(1, Math.max(0, ratio)) * durationSec);
      },
      seekBy(deltaSec) {
        player.seekTo(positionSec + deltaSec);
      },
      get playing() { return playing; },
      get duration() { return durationSec; },
      get currentTime() { return positionSec; },
      get hasSource() { return Boolean(mode); },
      get mode() { return mode; },
    };
    return player;
  };
})();
