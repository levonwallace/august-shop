/* August — SoundCloud auto-pickup feed (Cloudflare Worker)
   Polls the augustshop SoundCloud RSS feed and serves it as JS/JSON in
   the mix shape js/auxdata.js consumes, so new releases appear on the
   site with no code, metafield, or Shopify edits.

     GET /soundcloud.js    → window.AugustSoundcloudMixes = [...]
     GET /soundcloud.json  → { mixes: [...], source }

   Deploy:  cd cloudflare/soundcloud-feed && npx wrangler deploy
   Then paste the workers.dev URL + /soundcloud.js into the theme:
   Theme settings → Catalog → SoundCloud feed URL.

   Parsing mirrors scripts/soundcloud.py — keep the two in sync.
   Only numbered series tracks become mixes (AUGUST AUX :: 088 …,
   AUX NIGHT 005: …); unnumbered one-offs are skipped because the mix
   archive is keyed by episode number. */

const USER_ID = "359694089"; // soundcloud.com/augustshop
const FEED_URL = `https://feeds.soundcloud.com/users/soundcloud:users:${USER_ID}/sounds.rss`;
const CACHE_SECONDS = 900; // SoundCloud's own RSS ttl is 60 min

const KEEP_UPPER = new Set(["AUX", "DJ", "B2B", "EP", "UK"]);

const decode = (s) =>
  String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .trim();

const smartCase = (text) => {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  const alpha = [...clean].filter((c) => /[a-z]/i.test(c));
  if (!alpha.length || alpha.filter((c) => c === c.toUpperCase()).length / alpha.length < 0.6) return clean;
  return clean
    .split(" ")
    .map((word) => {
      if (KEEP_UPPER.has(word.replace(/[\[\]()]/g, ""))) return word.toUpperCase();
      if (word.includes("/") && word === word.toUpperCase())
        return word.split("/").map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join("/")
                .replace(/^./, (c) => c.toUpperCase());
      if (word === word.toUpperCase() && /[a-z]/i.test(word))
        return word.charAt(0) + word.slice(1).toLowerCase();
      return word;
    })
    .join(" ");
};

const smartGenre = (raw) => {
  const clean = String(raw || "").replace(/\s+/g, " ").trim();
  if (!clean || clean !== clean.toUpperCase()) return clean;
  return clean.split("/").map((p) => {
    const w = p.trim().toLowerCase();
    return w.charAt(0).toUpperCase() + w.slice(1);
  }).join("/");
};

function parseTitle(rawTitle) {
  let title = decode(rawTitle);
  let genre = "";
  if (title.includes("[") && title.includes("]")) {
    genre = smartGenre(title.split("[")[1].split("]")[0]);
    title = title.split("[")[0].trim();
  }
  let m = title.match(/AUX\s+NIGHT\s+(\d{1,3})\s*[:\-–]?\s*(.*)$/i);
  if (m) return { series: "AUX Night", no: m[1].padStart(3, "0"), name: smartCase(m[2] || title), genre };
  const tail = title.replace(/^AUGUST\s+AUX\s*::\s*/i, "");
  m = tail.match(/(\d{1,3})\b\s*(.*)$/);
  if (m) return { series: "AUX", no: m[1].padStart(3, "0"), name: smartCase(m[2] || tail), genre };
  return null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function parseFeed(xml) {
  const mixes = [];
  for (const item of xml.match(/<item>[\s\S]*?<\/item>/g) || []) {
    const pick = (re) => (item.match(re) || [])[1] || "";
    const trackId = (pick(/tracks\/(\d+)/) || "").trim();
    if (!trackId) continue;
    const parsed = parseTitle(pick(/<title>([\s\S]*?)<\/title>/));
    if (!parsed) continue;
    const d = new Date(pick(/<pubDate>([\s\S]*?)<\/pubDate>/));
    const date = isNaN(d) ? "" : `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
    mixes.push({
      no: parsed.no,
      series: parsed.series,
      name: parsed.name,
      genre: parsed.genre,
      art: pick(/<itunes:image href="([^"]+)"/).replace("-t3000x3000", "-t500x500"),
      src: "",
      soundcloud: trackId,
      scUrl: decode(pick(/<link>([\s\S]*?)<\/link>/)),
      date,
      body: `${parsed.name} — a new August ${parsed.series} release (${date}). Via SoundCloud.`,
    });
  }
  return mixes;
}

async function buildResponse(request) {
  const url = new URL(request.url);
  let mixes = [];
  let source = FEED_URL;
  try {
    const res = await fetch(FEED_URL, { headers: { "User-Agent": "AugustShop/1.0 (soundcloud feed)" } });
    if (!res.ok) throw new Error(`feed HTTP ${res.status}`);
    mixes = parseFeed(await res.text());
  } catch (err) {
    source = `error: ${err.message}`;
  }
  const isJson = url.pathname.endsWith(".json");
  const body = isJson
    ? JSON.stringify({ mixes, source })
    : `window.AugustSoundcloudMixes = ${JSON.stringify(mixes)};\n`;
  return new Response(body, {
    headers: {
      "Content-Type": isJson ? "application/json; charset=utf-8" : "application/javascript; charset=utf-8",
      "Cache-Control": `public, max-age=${CACHE_SECONDS}`,
      "Access-Control-Allow-Origin": "*",
    },
  });
}

export default {
  async fetch(request, env, ctx) {
    const cache = caches.default;
    const cached = await cache.match(request);
    if (cached) return cached;
    const res = await buildResponse(request);
    if (res.headers.get("Cache-Control")) ctx.waitUntil(cache.put(request, res.clone()));
    return res;
  },
};
