/* ======================================================================
   OFFLINE HELPER (service worker)
   ----------------------------------------------------------------------
   main.js registers this file. It sits between the site and the
   internet and keeps a copy of every page and file you open, so the site
   still loads with no signal (on a plane, out at the lake).

   Online, pages, code and data always come from the internet first, so
   new changes show up straight away like before. Only when that fails
   does it hand back the saved copy. Pictures get a short head start to
   check for a newer version (PICTURE_WAIT below), then the saved copy
   shows. Fonts and sounds (the rest of assets/) hardly ever change, so
   their saved copy shows at once and a fresh one is fetched quietly. The weather, air quality and aurora checks go straight to
   the internet as usual (they have their own short memory in main.js).

   It must stay in the site's top folder: it can only look after pages in
   its own folder and below. If it ever gets stuck, change CACHE below
   ("longlight-7") and the old copies are thrown away.
   ====================================================================== */
const CACHE = "longlight-7";

// How long (in milliseconds) a picture that is already saved may take to
// check for a newer version. An unchanged picture answers in a blink
// ("304, same as before", with nothing to download).
const PICTURE_WAIT = 1200;

// Saved as soon as the helper is installed, so these work offline even
// if they haven't been opened yet.
// Saved on the first visit, so the site opens offline. The trading desk's
// and the Passport's own code and data (about 110 KB) are left out on
// purpose: most visitors never open them, and a slow phone shouldn't
// download them up front. They are still saved the first time those pages
// are opened (see "keep" below), and their pages are in the list.
const CORE = [
  "./",
  "index.html",
  "games.html",
  "workbench.html",
  "lab.html",
  "lab-item.html",
  "game.html",
  "trading.html",
  "tools.html",
  "about.html",
  "whats-new.html",
  "2026.html",
  "year.css",
  "devlog.html",
  "press.html",
  "gallery.html",
  "contact.html",
  "support.html",
  "thanks.html",
  "account.html",
  "other.html",
  "privacy.html",
  "analytics.js",
  "work.html",
  "journal.html",
  "agent-fleet.html",
  "briefs.html",
  "passport.html",
  "404.html",
  "style.css",
  "game-look.css",
  "main.js",
  "extras.js",
  "supporter.js",
  "assets/press/longlight-logo-dark.svg",
  "projects.json",
  "lab.json",
  "now.json",
  "devlog.json",
  "site.webmanifest",
  "assets/icon.svg",
  "assets/favicon.svg",
  "assets/icon-180.png",
  "assets/icon-192.png",
  "assets/fonts/schibsted-grotesk-latin.woff2",
  "assets/fonts/sofia-sans-extra-condensed-latin.woff2",
];

self.addEventListener("install", (event) => {
  // One missing file shouldn't stop the rest being saved.
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(CORE.map((url) => cache.add(url).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  // Throw away copies saved by an older version of this file.
  // Only our own "longlight-" caches: never touch another prefix, in case
  // anything else ever shares this origin.
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((k) => k.startsWith("longlight-") && k !== CACHE)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return; // the contact form and the like go straight through
  const url = new URL(request.url);
  if (url.origin !== location.origin) return; // weather and other sites: not ours to save
  if (url.pathname.endsWith(".mp4")) return; // game clips: let the browser stream them itself
  if (url.pathname.includes("/low-orbit/tiles/")) return; // Low Orbit's close-up Earth pictures: 19 MB in all, too much to keep

  // Pictures, fonts and sounds (everything in assets/): the saved copy
  // straight away, and a fresh copy fetched quietly and saved for next
  // time. So the studio sting plays on the tap and with no signal.
  // Game pictures get replaced under the same name, so for those the site
  // is asked first ("no-cache" = is mine still the newest?), and the saved
  // copy only steps in when that is slow or there's no signal. Before
  // this, a new cover showed the old picture for one more visit.
  if (url.pathname.includes("/assets/")) {
    const picture = /\.(jpg|png|webp)$/.test(url.pathname);
    event.respondWith(caches.match(request, { ignoreSearch: true }).then((saved) => {
      const fresh = fetch(request, picture ? { cache: "no-cache" } : {})
        .then((response) => keep(request, response, event));
      if (!saved) return fresh;
      event.waitUntil(fresh.catch(() => {}));
      if (!picture) return saved;
      const late = new Promise((done) => setTimeout(() => done(saved), PICTURE_WAIT));
      return Promise.race([fresh.then((r) => (r.ok ? r : saved), () => saved), late]);
    }));
    return;
  }

  // Low Orbit's code is a dozen files that must match each other, so it asks each time if its copy is still the newest
  const matched = /\/low-orbit\/js\//.test(url.pathname) ? { cache: "no-cache" } : {};
  event.respondWith(
    fetch(request, matched)
      .then((response) => keep(request, response, event))
      .catch(() =>
        // No signal: the saved copy (ignoring ?at= and ?v= on the end),
        // or the home page for a page that was never opened. (lab-item.html
        // itself is always saved, so it never gets as far as "own" below.)
        caches.match(request, { ignoreSearch: true }).then((saved) => {
          if (saved) return saved;
          if (request.mode === "navigate") {
            // A game's or Lab item's own page (made by the deploy) that was
            // never opened: the saved page that draws any of them.
            const own = url.pathname.match(/\/(game|lab)-([a-z0-9-]+)\.html$/);
            if (own) return Response.redirect(new URL(own[1] === "game" ? "game.html?g=" + own[2] : "lab-item.html?p=" + own[2], url), 302);
            return caches.match("index.html");
          }
          return Response.error();
        })
      )
  );
});

// Saves a good answer for later and passes it on. waitUntil keeps the
// helper awake until the copy is written.
function keep(request, response, event) {
  if (response.status === 200) {
    const copy = response.clone();
    // Saved under the address without its "?..." part, so each page is kept
    // once however it was asked for. (Before, index.html?x=1, ?x=2 and so on
    // were each saved as a separate copy, with no limit.)
    const url = new URL(request.url);
    url.search = "";
    event.waitUntil(caches.open(CACHE).then((cache) => cache.put(url.href, copy)).catch(() => {}));
  }
  return response;
}
