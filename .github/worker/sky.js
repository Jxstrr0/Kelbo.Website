// Longlight sky feed: one Cloudflare Worker that fetches Saskatoon's sky
// data (weather, smoke, aurora, the cloud forecast, weather alerts and the
// space station's orbit) for everyone, and hands it to the site's pages in
// one answer. Live at https://sky.longlight.games/ (speed audit, Kelbo,
// 8 December 2026).
//
//   GET /v1/saskatoon   { at, weather, air, kp, kpCast, clouds, alerts, iss }
//
// Why: before this, every visitor's phone asked six outside sites for the
// same Saskatoon numbers. Open-Meteo sometimes answered "too many requests",
// CelesTrak asks for no more than one orbit fetch every two hours, and each
// visitor's address went to all six. Now Cloudflare asks each source at most
// once per its TTL below (per data centre) and the pages ask only this.
//
// Each part is the source's own JSON, as main.js would have fetched it, so
// main.js reads it with the same code ("pick" in cachedFetch). The one change:
// NOAA's minute-by-minute Kp list is cut to its last 30 rows, the only ones
// the page reads. A source that can't be reached gives null for its part,
// and the page then asks that source itself, as before. One slow source
// doesn't hold up the rest: they wait REST_MS for it, and its answer is
// still kept for the next visit when it comes.
//
// Visitors who switched to "See your sky" (their own spot) don't use this:
// it only knows Saskatoon. No keys, no database, no storage but Cloudflare's
// own cache. Only GET, only HTTPS; anyone may read it (the data is public).
//
// The URLs below must match the ones in main.js (loadWeather, loadAir,
// loadKp, loadKpCast, loadClouds, loadAlerts, ISS_URL) with Saskatoon's
// numbers in them. The test (.github/scripts/sky-worker.test.mjs) checks
// they do. Deployed with the Cloudflare API, Kelbo's yes each time
// (.github/NOTES.md, "Sky feed").

// Saskatoon, the same numbers as YXE in main.js
const LAT = 52.1332;
const LON = -106.67;
const BOX = [LON - 0.03, LAT - 0.02, LON + 0.03, LAT + 0.02].map((n) => n.toFixed(3)).join(",");

const MIN = 60;
// name: [source URL, how long Cloudflare keeps it, in seconds]
export const PARTS = {
  weather: [
    `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
      + "&current=temperature_2m,weather_code,cloud_cover,cloud_cover_high,snow_depth,wind_speed_10m,"
      + "wind_direction_10m,relative_humidity_2m,precipitation&hourly=precipitation&past_hours=2&forecast_hours=1",
    10 * MIN,
  ],
  air: [`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${LAT}&longitude=${LON}&current=pm2_5`, 15 * MIN],
  kp: ["https://services.swpc.noaa.gov/json/planetary_k_index_1m.json", 5 * MIN],
  kpCast: ["https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json", 60 * MIN],
  clouds: [
    `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}`
      + "&hourly=cloud_cover&forecast_days=8&timeformat=unixtime&timezone=GMT",
    60 * MIN,
  ],
  alerts: [`https://api.weather.gc.ca/collections/weather-alerts/items?f=json&lang=en&skipGeometry=true&limit=20&bbox=${BOX}`, 10 * MIN],
  iss: ["https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json", 6 * 60 * MIN],
};

// The pages that may read it from a browser: the studio site, and a local
// copy for testing.
const ORIGINS = ["https://longlight.games", "https://www.longlight.games", "http://localhost:8765"];
const WAIT_MS = 5000; // a source slower than this counts as unreachable this time
const REST_MS = 1500; // once one part is in, how long the answer waits for the others
const BROWSER_SECONDS = 5 * MIN; // how long a browser may keep the whole answer

function headers(request, extra) {
  const h = {
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "cross-origin",
    Vary: "Origin",
    ...(extra || {}),
  };
  const origin = request.headers.get("Origin");
  if (origin && ORIGINS.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

// One part: from Cloudflare's cache if it's fresh, else from its source
// (then kept for its TTL). Never throws: a failure is null.
async function part(name, cache, fetchFn, waitUntil) {
  const [url, ttl] = PARTS[name];
  const key = new Request("https://sky.longlight.games/cache/" + name);
  try {
    const kept = cache && (await cache.match(key));
    if (kept) return await kept.json();
  } catch (e) {}
  let data = null;
  try {
    const res = await fetchFn(url, {
      headers: { Accept: "application/json", "User-Agent": "longlight-sky/1 (+https://longlight.games/)" },
      signal: AbortSignal.timeout(WAIT_MS),
    });
    if (!res.ok) return null;
    data = await res.json();
  } catch (e) {
    return null;
  }
  if (name === "kp" && Array.isArray(data)) data = data.slice(-30);
  if (cache) {
    const copy = new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json", "Cache-Control": `max-age=${ttl}` } });
    const save = cache.put(key, copy).catch(() => {});
    if (waitUntil) waitUntil(save);
  }
  return data;
}

export default {
  async fetch(request, env, ctx, deps) {
    const fetchFn = (deps && deps.fetch) || fetch;
    const cache = deps && "cache" in deps ? deps.cache : typeof caches !== "undefined" ? caches.default : null;
    const url = new URL(request.url);
    if (url.protocol !== "https:") return new Response(JSON.stringify({ error: "https only" }), { status: 400, headers: headers(request) });
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: headers(request, { "Access-Control-Allow-Methods": "GET", "Access-Control-Max-Age": "86400" }) });
    }
    if (request.method !== "GET") return new Response(JSON.stringify({ error: "GET only" }), { status: 405, headers: headers(request, { Allow: "GET" }) });
    if (url.pathname !== "/v1/saskatoon") return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: headers(request) });

    const waitUntil = ctx && ctx.waitUntil ? ctx.waitUntil.bind(ctx) : null;
    const names = Object.keys(PARTS);
    const got = {};
    const parts = names.map((n) => part(n, cache, fetchFn, waitUntil).then((data) => { got[n] = data; return data; }));
    if (waitUntil) waitUntil(Promise.all(parts));
    let timer;
    const oneIsIn = Promise.any(parts.map((p) => p.then((data) => data ?? Promise.reject(new Error("nothing"))))).catch(() => {});
    await Promise.race([Promise.all(parts), oneIsIn.then(() => new Promise((done) => { timer = setTimeout(done, REST_MS); }))]);
    clearTimeout(timer);
    const body = { at: new Date().toISOString() };
    for (const n of names) body[n] = got[n] ?? null;
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: headers(request, { "Cache-Control": `public, max-age=${BROWSER_SECONDS}` }),
    });
  },
};
