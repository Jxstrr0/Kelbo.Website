// Longlight moved games: one small Cloudflare Worker that answers at the old
// address of a game that has been renamed, so nobody's saves are left behind.
//
// Doghouse became Flare Stack on 18 December 2026 (Kelbo: a Steam name
// clash). Browsers keep a game's saves per address, so a player's tours stay
// filed under https://doghouse.longlight.games even after the game moves.
// This Worker sits on that old address (custom domain doghouse.longlight.games,
// no bindings, workers.dev off) and does three things:
//
//   GET /move.html  a tiny hand-over page. The new game opens it in a hidden
//                   frame; it reads the old address's own saves (localStorage
//                   keys starting `doghouse.` and the IndexedDB `doghouse`
//                   slots), and posts them to the new address only. The new
//                   game checks every tour with its own save checks before
//                   keeping it. Nothing here deletes or changes the old saves,
//                   so they stay as a fallback. Opened on its own (not in a
//                   frame) it just goes to the new address.
//   GET /sw.js      a last service worker for players who installed the old
//                   address: it drops the old offline copies (caches starting
//                   `doghouse-`, never another game's), signs itself off and
//                   reloads the page, which then lands on the new address.
//                   It never touches saves.
//   anything else   a permanent redirect to the same path at the new address.
//
// The two addresses are the same site (longlight.games), so the hidden frame
// sees the old address's real storage (the studio Passport reads its stamps
// the same way). Plain HTML and JS, no packages. Deployed with the Cloudflare
// API, Kelbo's yes typed each time (.github/NOTES.md, "Moved games").
// Tests: .github/scripts/moved-worker.test.mjs.

const MOVED = {
  'doghouse.longlight.games': {
    to: 'https://flarestack.longlight.games',
    keyPrefix: 'doghouse.',
    db: 'doghouse',
    store: 'slots',
    cachePrefix: 'doghouse-',
  },
};

// Runs in the hand-over page. `cfg` is filled in per address. It only reads.
function handOver(cfg) {
  var done = false;
  function send(msg) {
    if (done) return;
    done = true;
    msg.type = 'longlight-moved';
    msg.v = 1;
    msg.from = location.hostname;
    // Only the new address can receive it, whoever framed this page.
    window.parent.postMessage(msg, cfg.to);
  }
  if (window.parent === window) {
    location.replace(cfg.to + '/');
    return;
  }
  var local = {};
  var localOk = true;
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf(cfg.keyPrefix) === 0) local[k] = localStorage.getItem(k);
    }
  } catch (e) {
    localOk = false;
  }
  function finish(slots, slotsOk) {
    send({ ok: localOk && slotsOk, local: local, slots: slots });
  }
  // A slow or stuck database still answers, marked not ok, so the game asks again later.
  setTimeout(function () { finish([], false); }, 4000);
  try {
    if (!window.indexedDB) return finish([], true);
    var req = indexedDB.open(cfg.db);
    req.onupgradeneeded = function () {
      // No database here: don't make one, just say there are no slots.
      req.transaction.abort();
    };
    req.onerror = function (e) {
      // The aborted upgrade above lands here too: that means "none", not a failure.
      var none = req.error && req.error.name === 'AbortError';
      if (e && e.preventDefault) e.preventDefault();
      finish([], none);
    };
    req.onsuccess = function () {
      var db = req.result;
      if (!db.objectStoreNames.contains(cfg.store)) {
        db.close();
        return finish([], true);
      }
      var all = db.transaction(cfg.store).objectStore(cfg.store).getAll();
      all.onsuccess = function () {
        db.close();
        finish(all.result || [], true);
      };
      all.onerror = function () {
        db.close();
        finish([], false);
      };
    };
  } catch (e) {
    finish([], false);
  }
}

// The last service worker for the old address. `cfg.cachePrefix` is filled in.
function lastWorker(cfg) {
  self.addEventListener('install', function () { self.skipWaiting(); });
  self.addEventListener('activate', function (e) {
    e.waitUntil(
      caches.keys()
        .then(function (keys) {
          return Promise.all(keys.filter(function (k) { return k.indexOf(cfg.cachePrefix) === 0; }).map(function (k) { return caches.delete(k); }));
        })
        .then(function () { return self.registration.unregister(); })
        .then(function () { return self.clients.matchAll({ type: 'window' }); })
        .then(function (list) { list.forEach(function (c) { c.navigate(c.url); }); }),
    );
  });
}

const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000',
};

function nonce() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes)).replace(/[^A-Za-z0-9]/g, '');
}

function movePage(cfg) {
  const n = nonce();
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Moved</title></head><body><script nonce="${n}">(${handOver})(${JSON.stringify(cfg)});</script></body></html>`;
  return new Response(body, {
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${n}'; frame-ancestors ${cfg.to}; base-uri 'none'; form-action 'none'`,
    },
  });
}

function workerScript(cfg) {
  return new Response(`// Last service worker for a moved Longlight game: drops its old offline copies and signs off. Never touches saves.\n(${lastWorker})(${JSON.stringify({ cachePrefix: cfg.cachePrefix })});\n`, {
    headers: {
      ...BASE_HEADERS,
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-cache',
    },
  });
}

export default {
  MOVED,
  async fetch(req) {
    const url = new URL(req.url);
    const cfg = Object.hasOwn(MOVED, url.hostname) ? MOVED[url.hostname] : null;
    if (!cfg) return new Response('Not found', { status: 404, headers: BASE_HEADERS });
    const secure = url.protocol === 'https:';
    if (secure && (req.method === 'GET' || req.method === 'HEAD')) {
      if (url.pathname === '/move.html') return movePage(cfg);
      if (url.pathname === '/sw.js') return workerScript(cfg);
    }
    // Everything else, plain HTTP included, goes to the same place at the new address.
    return new Response(null, {
      status: 301,
      headers: { ...BASE_HEADERS, Location: cfg.to + url.pathname + url.search, 'Cache-Control': 'max-age=3600' },
    });
  },
};
