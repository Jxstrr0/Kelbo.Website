/* ======================================================================
   PLAY ANALYTICS (PostHog, anonymous counts only)
   ----------------------------------------------------------------------
   Kelbo, 11 Dec 2026: "see how people actually use the site and play the
   games". Same day: no screen recordings, anywhere ("even seeing that
   sketches out indie game players"). So this file only counts.

   What it does: sends short anonymous notes to PostHog (the studio's
   analytics service, stored in the United States) in its cookieless mode.
   Nothing is stored on the visitor's phone for it, no cookie, no ID.
   PostHog's servers tell visits apart with a code made from the
   connection that changes every day, and throw the IP address away
   before anything is saved. The notes: which page, which game card was
   tapped, Support taps, checkouts started. Never a name, an email, a
   Supporter account, or anything typed into a form.

   No library: each batch of notes is one small POST this file builds
   itself (the same as Prairie Engine Works does), so what leaves the
   phone is exactly what is written here, and the security tag only lets
   the page *send* to one PostHog address (connect-src), never run code
   from it. The key below is PostHog's public project key: it can only
   send notes, not read anything.

   Switching it off: privacy.html has a button that stops the counts on
   this device (localStorage "kelbo.analyticsOff"). Local copies and test
   servers never send anything (LIVE_HOST).

   Before 11 Dec 2026 evening the site used posthog-js with an Allow bar
   for recordings. clearOld() removes what that left on a phone.
   ====================================================================== */
(() => {
  "use strict";

  const TOKEN = "phc_pu8YscfDveLzvjrL9YFFZUVsnMKpKj5unJZwBQKvpbAP";
  const URL_IN = "https://us.i.posthog.com/i/v0/e/";
  const OFF_KEY = "kelbo.analyticsOff";      // "1": no analytics at all on this device
  const LIVE_HOST = "longlight.games";       // local copies and test servers never send anything
  const WAIT = 1500;                          // notes go out together 1.5 s after the first
  const MAX = 200;                            // at most 200 notes a page, so a loop can't flood the free plan
  // The only part of an address worth keeping after "?": which game page.
  // Everything else (sign-in links, payment ids, sky previews) is cut off.
  const KEEP_PARAMS = ["g"];

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} },
  };

  // What the old Allow bar and posthog-js kept: the answer and, after
  // Allow, PostHog's stored id. Neither is used any more.
  function clearOld() {
    try {
      for (const k of Object.keys(localStorage)) {
        if (/^(__ph_opt_in_out_)?kelbo\.analytics$|^(ph_)?kelbo\.posthog/.test(k)) localStorage.removeItem(k);
      }
    } catch (e) {}
  }

  // An address with only the allowed parts after "?" and nothing after "#".
  function cleanUrl(value) {
    if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return "";
    try {
      const u = new URL(value);
      const keep = new URLSearchParams();
      for (const k of KEEP_PARAMS) if (u.searchParams.has(k)) keep.set(k, u.searchParams.get(k));
      u.search = keep.toString();
      u.hash = "";
      return u.toString();
    } catch (e) {
      return value.split(/[?#]/)[0];
    }
  }

  // Only plain facts leave: a number, true or false, or a short plain word.
  function clean(props) {
    const out = {};
    if (!props || typeof props !== "object") return out;
    for (const k of Object.keys(props)) {
      const v = props[k];
      if (!/^[a-z_]{1,24}$/.test(k)) continue;
      if (typeof v === "boolean" || (typeof v === "number" && isFinite(v))) out[k] = v;
      else if (typeof v === "string" && /^[\w .:+-]{1,40}$/.test(v)) out[k] = v;
    }
    return out;
  }

  // The facts every note shares: where it was sent from and the kind of device.
  let base = null;
  function shared() {
    if (base) return base;
    const ua = navigator.userAgent || "";
    const ref = cleanUrl(document.referrer);
    let tz = "";
    try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) {}
    let refHost = "$direct";
    try { if (ref) refHost = new URL(ref).hostname; } catch (e) {}
    base = {
      distinct_id: "$posthog_cookieless",    // cookieless: PostHog makes the daily code itself
      $cookieless_mode: true,
      $process_person_profile: false,
      $lib: "longlight-lite",
      token: TOKEN,
      $host: location.host,
      $raw_user_agent: ua,                   // PostHog needs it to make the daily code, then drops it
      $timezone: tz,
      $browser_language: navigator.language || "",
      $device_type: /iPad|Tablet/i.test(ua) ? "Tablet" : /Mobi|iPhone|iPod|Android/i.test(ua) ? "Mobile" : "Desktop",
      $os: /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /CrOS/.test(ua) ? "Chrome OS" : /Mac OS X/.test(ua) ? "Mac OS X" : /Linux/.test(ua) ? "Linux" : "",
      $browser: /Edg\//.test(ua) ? "Microsoft Edge" : /Firefox\/|FxiOS/.test(ua) ? "Firefox" : /Chrome\/|CriOS/.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "",
      $screen_width: screen.width,
      $screen_height: screen.height,
      $viewport_width: innerWidth,
      $viewport_height: innerHeight,
      $referrer: ref || "$direct",
      $referring_domain: refHost,
      site: LIVE_HOST,
    };
    return base;
  }

  const on = () => location.hostname === LIVE_HOST && store.get(OFF_KEY) !== "1";
  const queue = [];
  let sent = 0;
  let timer = 0;

  function send(beacon) {
    clearTimeout(timer);
    timer = 0;
    if (!queue.length) return;
    const body = JSON.stringify({ api_key: TOKEN, batch: queue.splice(0), sent_at: new Date().toISOString() });
    try {
      // The page is going away: a beacon outlives it.
      if (beacon && navigator.sendBeacon) { navigator.sendBeacon(URL_IN, new Blob([body], { type: "text/plain" })); return; }
      fetch(URL_IN, { method: "POST", body, headers: { "Content-Type": "text/plain" }, keepalive: true, credentials: "omit" }).catch(() => {});
    } catch (e) {}   // offline or blocked: the notes are dropped, never kept
  }

  function track(name, props) {
    if (!on() || sent >= MAX || typeof name !== "string" || !/^\$?[a-z_]{1,32}$/.test(name)) return;
    sent++;
    const url = cleanUrl(location.href);
    const p = Object.assign(clean(props), shared(), { $current_url: url, $pathname: location.pathname });
    queue.push({ event: name, properties: p, timestamp: new Date().toISOString() });
    if (!timer) timer = setTimeout(send, WAIT);
  }

  /* ---- what we count: taps on games and on Support ---- */
  const NOT_GAMES = new Set(["account", "saves", "sky", "contact", "assets", "www"]);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const from = location.pathname.replace(/^.*\//, "") || "index.html";
    const buy = target.closest("[data-supporter-buy]");
    if (buy) { track("checkout_started", { kind: buy.dataset.supporterBuy === "monthly" ? "supporter_monthly" : "supporter_once", from }); return; }
    // A game page's "Play here" is a button, with the game's address in data-play-here.
    const link = target.closest("a[href], [data-play-here]");
    if (!link || link.closest(".player")) return;   // the open player's "New tab" is the same play
    let url;
    try { url = new URL(link.href || link.dataset.playHere, location.href); } catch (e) { return; }
    const game = url.hostname.match(/^([a-z0-9-]+)\.longlight\.games$/);
    if (game && !NOT_GAMES.has(game[1])) track("game_opened", { game: game[1], from });
    else if (url.hostname === location.hostname && /(^|\/)support\.html$/.test(url.pathname) && from !== "support.html") track("support_tapped", { from });
  }, true);
  document.addEventListener("submit", (event) => {
    const form = event.target instanceof Element ? event.target : null;
    if (form && form.matches("[data-tip-form]")) track("checkout_started", { kind: "tip", from: "support.html" });
  }, true);

  // A phone often never says goodbye: send what is waiting whenever the page is put away.
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") send(true); });
  window.addEventListener("pagehide", () => { track("$pageleave"); send(true); });

  // privacy.html's "Turn off all analytics": nothing is sent from now on.
  function turnOff() { queue.length = 0; store.set(OFF_KEY, "1"); paintControls(); }
  function turnOn() { store.set(OFF_KEY, null); paintControls(); }
  const status = () => (store.get(OFF_KEY) === "1" ? "off" : "on");

  window.LLAnalytics = { track, turnOff, turnOn, status };

  /* ---- privacy.html's switch: [data-analytics-status] shows where this
     device stands, [data-analytics="off|on"] buttons change it ---- */
  const STATUS_WORDS = {
    on: "Anonymous counts are on for this device.",
    off: "Analytics are off for this device. Nothing is sent.",
  };
  function paintControls() {
    const now = status();
    document.querySelectorAll("[data-analytics-status]").forEach((el) => { el.textContent = STATUS_WORDS[now]; });
    document.querySelectorAll("[data-analytics]").forEach((b) => { b.hidden = b.dataset.analytics === now; });
  }
  document.addEventListener("click", (event) => {
    const b = event.target instanceof Element ? event.target.closest("[data-analytics]") : null;
    if (b) (b.dataset.analytics === "off" ? turnOff : turnOn)();
  });

  clearOld();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintControls, { once: true });
  else paintControls();
  track("$pageview");
})();
