// Tests for the moved-games Worker (.github/worker/moved.js): the old
// address of a renamed game hands saves over and sends people on.
// Plain node:test, no packages, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import worker from "../worker/moved.js";

const OLD = "https://doghouse.longlight.games";
const NEW = "https://flarestack.longlight.games";
const get = (url, init) => worker.fetch(new Request(url, init));

test("every old address points at an HTTPS longlight.games address and names its own storage", () => {
  for (const [host, cfg] of Object.entries(worker.MOVED)) {
    assert.match(host, /^[a-z]+\.longlight\.games$/);
    assert.match(cfg.to, /^https:\/\/[a-z]+\.longlight\.games$/);
    assert.notEqual(new URL(cfg.to).hostname, host);
    assert.match(cfg.keyPrefix, /^[a-z]+\.$/);
    assert.match(cfg.cachePrefix, /^[a-z]+-$/);
  }
});

test("pages, deep links and plain HTTP go to the same place at the new address", async () => {
  for (const [from, to] of [
    [OLD + "/", NEW + "/"],
    [OLD + "/?seed=12", NEW + "/?seed=12"],
    [OLD + "/passport-stamp.html", NEW + "/passport-stamp.html"],
    ["http://doghouse.longlight.games/move.html", NEW + "/move.html"],
  ]) {
    const res = await get(from);
    assert.equal(res.status, 301, from);
    assert.equal(res.headers.get("Location"), to, from);
  }
  assert.equal((await get(OLD + "/move.html", { method: "POST" })).status, 301);
  assert.equal((await get("https://other.longlight.games/")).status, 404);
});

test("the hand-over page may only be framed by the new address and runs only its own script", async () => {
  const res = await get(OLD + "/move.html");
  assert.equal(res.status, 200);
  const csp = res.headers.get("Content-Security-Policy");
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, new RegExp(`frame-ancestors ${NEW.replace(/\./g, "\\.")};`));
  const n = csp.match(/'nonce-([A-Za-z0-9]+)'/)[1];
  const html = await res.text();
  assert.ok(html.includes(`<script nonce="${n}">`));
  assert.equal(res.headers.get("Cache-Control"), "no-store");
  // A fresh nonce every time.
  const again = (await get(OLD + "/move.html")).headers.get("Content-Security-Policy");
  assert.notEqual(again, csp);
});

// Runs the hand-over page's script against a pretend browser.
function runPage(html, { framed = true, local = {}, slots = null, failLocal = false } = {}) {
  const script = html.match(/<script nonce="[^"]+">([\s\S]*)<\/script>/)[1];
  const posted = [];
  let replaced = null;
  const storage = {
    get length() { if (failLocal) throw new Error("blocked"); return Object.keys(local).length; },
    key: (i) => Object.keys(local)[i],
    getItem: (k) => local[k],
  };
  const indexedDB = {
    open() {
      const req = { result: null, error: null, transaction: { abort() { req.error = { name: "AbortError" }; } } };
      setTimeout(() => {
        if (slots === null) {
          req.onupgradeneeded();
          req.onerror({ preventDefault() {} });
          return;
        }
        req.result = {
          objectStoreNames: { contains: (s) => s === "slots" },
          close() {},
          transaction: () => ({ objectStore: () => ({ getAll() {
            const g = {};
            setTimeout(() => { g.result = slots; g.onsuccess(); });
            return g;
          } }) }),
        };
        req.onsuccess();
      });
      return req;
    },
  };
  const parent = { postMessage: (msg, origin) => posted.push({ msg, origin }) };
  const win = {};
  win.parent = framed ? parent : win;
  win.indexedDB = indexedDB;
  const ctx = vm.createContext({
    window: win, localStorage: storage, indexedDB, setTimeout,
    location: { hostname: "doghouse.longlight.games", replace: (u) => { replaced = u; } },
  });
  vm.runInContext(script, ctx);
  return new Promise((resolve) => setTimeout(() => resolve({ posted, replaced }), 20));
}

test("in a frame it posts the old saves to the new address only, untouched", async () => {
  const html = await (await get(OLD + "/move.html")).text();
  const local = { "doghouse.tour.v1": "{\"v\":10}", "doghouse.tips.v1": "[]", "kelbo.theme": "dark" };
  const slots = [{ slot: 1, savedAt: 5, save: { v: 10 } }];
  const { posted } = await runPage(html, { local, slots });
  assert.equal(posted.length, 1);
  assert.equal(posted[0].origin, NEW);
  const m = posted[0].msg;
  assert.equal(m.type, "longlight-moved");
  assert.equal(m.ok, true);
  assert.deepEqual(Object.keys(m.local).sort(), ["doghouse.tips.v1", "doghouse.tour.v1"]);
  assert.deepEqual(JSON.parse(JSON.stringify(m.slots)), slots);
});

test("no saves at all is an ok, empty answer; blocked storage is not ok", async () => {
  const html = await (await get(OLD + "/move.html")).text();
  const empty = await runPage(html, {});
  assert.equal(empty.posted[0].msg.ok, true);
  assert.deepEqual(JSON.parse(JSON.stringify(empty.posted[0].msg.slots)), []);
  const blocked = await runPage(html, { failLocal: true, slots: [] });
  assert.equal(blocked.posted[0].msg.ok, false);
});

test("opened on its own, the hand-over page just goes to the new address", async () => {
  const html = await (await get(OLD + "/move.html")).text();
  const { posted, replaced } = await runPage(html, { framed: false });
  assert.equal(posted.length, 0);
  assert.equal(replaced, NEW + "/");
});

test("the last service worker only clears the old game's offline copies, never saves", async () => {
  const res = await get(OLD + "/sw.js");
  assert.equal(res.status, 200);
  assert.match(res.headers.get("Content-Type"), /javascript/);
  const src = await res.text();
  assert.ok(src.includes('"cachePrefix":"doghouse-"'));
  assert.ok(!/localStorage|indexedDB/.test(src));
  const handlers = {};
  const deleted = [];
  let unregistered = false;
  const navigated = [];
  const ctx = vm.createContext({
    self: {
      addEventListener: (t, f) => { handlers[t] = f; },
      skipWaiting() {},
      registration: { unregister: async () => { unregistered = true; } },
      clients: { matchAll: async () => [{ url: OLD + "/", navigate: (u) => navigated.push(u) }] },
    },
    caches: {
      keys: async () => ["doghouse-0.7.0.1-abc", "scr-cache", "flarestack-1"],
      delete: async (k) => { deleted.push(k); return true; },
    },
  });
  vm.runInContext(src, ctx);
  let wait;
  handlers.activate({ waitUntil: (p) => { wait = p; } });
  await wait;
  assert.deepEqual(deleted, ["doghouse-0.7.0.1-abc"]);
  assert.ok(unregistered);
  assert.deepEqual(navigated, [OLD + "/"]);
});
