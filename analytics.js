/* ======================================================================
   PLAY ANALYTICS (PostHog)
   ----------------------------------------------------------------------
   Kelbo, 11 Dec 2026: "see how people actually use the site and play the
   games". main.js loads this file on every page, once the page has
   finished loading and the phone is idle, so it never slows the sky down.

   Two levels, and the visitor decides the second one:

   1. Anonymous counts, for everyone (no banner needed). PostHog runs in
      cookieless mode: nothing is stored on the visitor's phone, no cookie,
      no ID. PostHog's servers count visitors with a hash that changes every
      day and throw the IP address away before anything is saved. What we
      send: which page, which game card was tapped, Support taps. Never a
      name, an email, a Supporter account, or anything typed into a form.

   2. Screen recordings, only after "Allow". A small bar asks once. Allow
      turns on PostHog's session replay (a recording of the page, with
      everything typed hidden) and lets PostHog remember this device
      between visits. "No thanks" keeps level 1 only. The choice is kept
      on this device (localStorage "kelbo.analytics") and can be changed
      any time on privacy.html.

   Never recorded, even after Allow: the account, support, thanks,
   contact and work pages (sign-in, payments and forms live there).

   Switching it all off: privacy.html has a button that stops even the
   anonymous counts on this device (localStorage "kelbo.analyticsOff").
   Browsers that send Global Privacy Control or Do Not Track get level 1
   only and never see the bar.

   The PostHog library is a copy on this site (assets/vendor/, version
   1.458.8, Apache 2.0 licence, POSTHOG-LICENSE.txt), not loaded from
   PostHog, so the security tag only lets the page *send* to PostHog
   (connect-src, one host), never run code from it. The settings PostHog
   would normally fetch are written here too (REMOTE below), so the page
   makes no other request. The key below is PostHog's public project
   key: it can only send events, not read anything.
   ====================================================================== */
(() => {
  "use strict";

  const TOKEN = "phc_pu8YscfDveLzvjrL9YFFZUVsnMKpKj5unJZwBQKvpbAP";
  const API = "https://us.i.posthog.com";
  const LIB = "assets/vendor/posthog-1.458.8.js";
  const RECORDER = "assets/vendor/posthog-recorder-1.458.8.js";
  const CONSENT_KEY = "kelbo.analytics";     // PostHog keeps the visitor's Allow / No thanks here
  const OFF_KEY = "kelbo.analyticsOff";      // "1": no analytics at all on this device
  const LIVE_HOST = "longlight.games";       // local copies and test servers never send anything
  // Pages that are never recorded: sign-in, payments and forms.
  // GitHub Pages also serves each page without its ".html" (/account), so
  // the ending is optional here: both addresses are the same page.
  const NO_REPLAY = /(^|\/)(account|support|thanks|contact|work)(\.html)?\/?$/;
  // The only part of an address worth keeping after "?": which game page.
  // Everything else (sign-in links, payment ids, sky previews) is cut off.
  const KEEP_PARAMS = ["g"];
  // The settings posthog-js would otherwise download from PostHog at every
  // page load. Written here so nothing is fetched and nothing can change
  // without a pull request: no autocapture, no heatmaps, no surveys, no
  // console or network capture; recordings mask every text box and never
  // record a canvas.
  const REMOTE = {
    analytics: { endpoint: "/i/v0/e/" },
    autocapture_opt_out: true,
    autocaptureExceptions: false,
    captureDeadClicks: false,
    capturePerformance: false,
    conversations: false,
    defaultIdentifiedOnly: true,
    elementsChainAsString: true,
    errorTracking: { autocaptureExceptions: false, suppressionRules: [] },
    hasFeatureFlags: false,
    heatmaps: false,
    logs: { captureConsoleLogs: false },
    productTours: false,
    sessionRecording: {
      endpoint: "/s/",
      recorderVersion: "v2",
      scriptConfig: { script: "posthog-recorder" },
      masking: { maskAllInputs: true },
      consoleLogRecordingEnabled: false,
      networkPayloadCapture: null,
      recordCanvas: false,
      canvasFps: null,
      canvasQuality: null,
      sampleRate: null,
      minimumDurationMilliseconds: null,
      linkedFlag: null,
      eventTriggers: [],
      urlTriggers: [],
      urlBlocklist: [],
      triggerMatchType: null,
      version: 1,
    },
    siteApps: [],
    supportedCompression: ["gzip", "gzip-js"],
    surveys: false,
  };

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} },
  };
  // Global Privacy Control or Do Not Track: anonymous counts only, never asked.
  const privacySignal = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === "1" || window.doNotTrack === "1";

  // An address with only the allowed parts after "?" and nothing after "#".
  function cleanUrl(value) {
    if (typeof value !== "string" || !/^https?:\/\//i.test(value)) return value;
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
  // Last check before anything leaves the phone: every address in the
  // event (current page, referrer, first page) is cleaned the same way.
  function beforeSend(event) {
    if (!event || store.get(OFF_KEY) === "1") return null;   // switched off on privacy.html: drop it
    for (const bag of [event.properties, event.$set, event.$set_once]) {
      if (!bag || typeof bag !== "object") continue;
      for (const k of Object.keys(bag)) bag[k] = cleanUrl(bag[k]);
    }
    // A recording notes the page's address too (inside its own data, not
    // as a property), so cut those the same way.
    const frames = event.event === "$snapshot" && event.properties && event.properties.$snapshot_data;
    if (Array.isArray(frames)) {
      for (const frame of frames) {
        const data = frame && frame.data;
        if (!data || typeof data !== "object") continue;
        if (typeof data.href === "string") data.href = cleanUrl(data.href);
        if (data.payload && typeof data.payload === "object" && typeof data.payload.href === "string") data.payload.href = cleanUrl(data.payload.href);
      }
    }
    if (event.properties) event.properties.site = LIVE_HOST;   // which Longlight address sent it
    return event;
  }

  let ph = null;          // the PostHog instance once it's loaded
  const queue = [];       // events asked for before it loaded
  let recorderLoading = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  // Recordings: only with Allow, only on pages that may be recorded.
  function maybeRecord() {
    if (!ph || privacySignal() || ph.get_explicit_consent_status() !== "granted" || NO_REPLAY.test(location.pathname)) return;
    if (!recorderLoading) recorderLoading = loadScript(RECORDER).catch(() => null);
    recorderLoading.then(() => { try { ph.startSessionRecording(); } catch (e) {} });
  }

  function track(name, props) {
    if (ph) { try { ph.capture(name, props || {}); } catch (e) {} }
    else if (queue.length < 20) queue.push([name, props]);
  }

  function start() {
    if (ph || store.get(OFF_KEY) === "1" || location.hostname !== LIVE_HOST) return;
    loadScript(LIB).then(() => {
      const posthog = window.posthog;
      if (!posthog || typeof posthog.init !== "function") return;
      (window._POSTHOG_REMOTE_CONFIG = window._POSTHOG_REMOTE_CONFIG || {})[TOKEN] = { config: REMOTE, siteApps: [] };
      posthog.init(TOKEN, {
        api_host: API,
        ui_host: "https://us.posthog.com",
        // Cookieless until the visitor says Allow (see the top of this file).
        cookieless_mode: "on_reject",
        opt_out_capturing_by_default: true,
        consent_persistence_name: CONSENT_KEY,
        opt_out_capturing_persistence_type: "localStorage",
        persistence: "localStorage",
        persistence_name: "kelbo.posthog",
        cross_subdomain_cookie: false,
        respect_dnt: true,
        person_profiles: "identified_only",   // we never call identify(): every visitor stays anonymous
        // Only what we ask for: page views, leaving a page, and our own events.
        autocapture: false,
        capture_pageview: true,
        capture_pageleave: true,
        rageclick: false,
        capture_dead_clicks: false,
        capture_heatmaps: false,
        capture_exceptions: false,
        capture_performance: false,
        disable_surveys: true,
        disable_product_tours: true,
        disable_conversations: true,
        disable_web_experiments: true,
        advanced_disable_flags: true,
        mask_personal_data_properties: true,
        // Never fetch and run code from PostHog: the recorder is our own copy.
        disable_external_dependency_loading: true,
        disable_session_recording: true,      // maybeRecord() turns it on after Allow
        session_recording: {
          maskAllInputs: true,
          maskTextSelector: "[data-ph-mask]",
          recordCrossOriginIframes: false,
        },
        before_send: beforeSend,
      });
      ph = posthog;
      while (queue.length) { const [n, p] = queue.shift(); track(n, p); }
      maybeRecord();
      showBar();
      document.dispatchEvent(new CustomEvent("ll-analytics"));
    }).catch(() => {});
  }

  /* ---- the consent bar: two equal buttons, asked once ---- */
  function showBar() {
    if (!ph || ph.get_explicit_consent_status() !== "pending" || privacySignal()) return;
    if (document.querySelector(".consent-bar")) return;
    const bar = document.createElement("section");
    bar.className = "consent-bar";
    bar.setAttribute("aria-label", "Screen recordings");
    const p = document.createElement("p");
    p.className = "consent-bar__words";
    p.append(
      "Help make Longlight better? Allow anonymous screen recordings of your visits so Kelbo can see where things get confusing. Anything you type stays hidden. ",
    );
    const more = document.createElement("a");
    more.href = "privacy.html";
    more.textContent = "Privacy";
    p.append(more);
    const row = document.createElement("div");
    row.className = "consent-bar__buttons";
    const yes = document.createElement("button");
    yes.type = "button";
    yes.className = "button consent-bar__button";
    yes.textContent = "Allow";
    const no = document.createElement("button");
    no.type = "button";
    no.className = "button consent-bar__button";
    no.textContent = "No thanks";
    yes.addEventListener("click", () => { allow(); bar.remove(); });
    no.addEventListener("click", () => { decline(); bar.remove(); });
    row.append(yes, no);
    bar.append(p, row);
    document.body.append(bar);
  }

  function allow() {
    if (privacySignal()) return;
    store.set(OFF_KEY, null);
    if (!ph) { start(); return; }
    ph.opt_in_capturing();
    maybeRecord();
    document.dispatchEvent(new CustomEvent("ll-analytics"));
  }
  function decline() {
    if (ph) {
      try { ph.stopSessionRecording(); } catch (e) {}
      ph.opt_out_capturing();
    } else store.set(CONSENT_KEY, "0");
    document.dispatchEvent(new CustomEvent("ll-analytics"));
  }
  // privacy.html's "Turn off all analytics": nothing is sent from now on.
  function turnOff() {
    decline();
    store.set(OFF_KEY, "1");
    try { if (ph) ph.reset(); } catch (e) {}
    document.dispatchEvent(new CustomEvent("ll-analytics"));
  }
  function turnOn() {
    store.set(OFF_KEY, null);
    if (!ph) start();
    document.dispatchEvent(new CustomEvent("ll-analytics"));
  }
  // "off", "signal" (the browser asks not to be tracked), "recording"
  // (Allow), "anonymous" (No thanks or not asked yet).
  function status() {
    if (store.get(OFF_KEY) === "1") return "off";
    if (privacySignal()) return "signal";
    if (ph) return ph.get_explicit_consent_status() === "granted" ? "recording" : "anonymous";
    return store.get(CONSENT_KEY) === "1" ? "recording" : "anonymous";
  }

  /* ---- what we count: taps on games and on Support ---- */
  const NOT_GAMES = new Set(["account", "saves", "sky", "contact", "assets", "www"]);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const from = location.pathname.replace(/^.*\//, "") || "index.html";
    const buy = target.closest("[data-supporter-buy]");
    if (buy) { track("checkout_started", { kind: buy.dataset.supporterBuy === "monthly" ? "supporter_monthly" : "supporter_once", from }); return; }
    const link = target.closest("a[href]");
    if (!link) return;
    let url;
    try { url = new URL(link.href, location.href); } catch (e) { return; }
    const game = url.hostname.match(/^([a-z0-9-]+)\.longlight\.games$/);
    if (game && !NOT_GAMES.has(game[1])) track("game_opened", { game: game[1], from });
    else if (url.hostname === location.hostname && /(^|\/)support\.html$/.test(url.pathname) && from !== "support.html") track("support_tapped", { from });
  }, true);
  document.addEventListener("submit", (event) => {
    const form = event.target instanceof Element ? event.target : null;
    if (form && form.matches("[data-tip-form]")) track("checkout_started", { kind: "tip", from: "support.html" });
  }, true);

  window.LLAnalytics = { track, allow, decline, turnOff, turnOn, status };

  /* ---- privacy.html's switches: [data-analytics-status] shows where this
     device stands, [data-analytics="allow|decline|off|on"] buttons change it ---- */
  const STATUS_WORDS = {
    recording: "Anonymous counts and screen recordings are on for this device (you chose Allow).",
    anonymous: "Only anonymous counts are on for this device. Screen recordings are off.",
    signal: "Your browser asks sites not to track it, so only anonymous counts are on. Screen recordings stay off.",
    off: "All analytics are off for this device. Nothing is sent.",
  };
  function paintControls() {
    const now = status();
    document.querySelectorAll("[data-analytics-status]").forEach((el) => { el.textContent = STATUS_WORDS[now]; });
    document.querySelectorAll("[data-analytics]").forEach((b) => {
      const what = b.dataset.analytics;
      b.hidden = (what === "allow" && now !== "anonymous") || (what === "decline" && now !== "recording") ||
        (what === "off" && now === "off") || (what === "on" && now !== "off");
    });
  }
  document.addEventListener("click", (event) => {
    const b = event.target instanceof Element ? event.target.closest("[data-analytics]") : null;
    if (!b) return;
    const act = { allow, decline, off: turnOff, on: turnOn }[b.dataset.analytics];
    if (act) { act(); document.querySelector(".consent-bar")?.remove(); paintControls(); }
  });
  document.addEventListener("ll-analytics", paintControls);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paintControls, { once: true });
  else paintControls();

  // Wait for the page to finish and the phone to be idle.
  const go = () => (window.requestIdleCallback ? requestIdleCallback(start, { timeout: 4000 }) : setTimeout(start, 1500));
  if (document.readyState === "complete") go();
  else window.addEventListener("load", go, { once: true });
})();
