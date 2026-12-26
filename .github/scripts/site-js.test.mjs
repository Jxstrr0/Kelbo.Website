// Tests for small pieces of the site's own scripts: the page's sums and
// rules that need no browser. Each test takes a slice of the real file and
// runs it with pretend stand-ins for the browser, so nothing is copied.
//
// Plain node:test, no packages, no network.
//
// Run: node --test .github/scripts/site-js.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = (file) => readFileSync(new URL("../../" + file, import.meta.url), "utf8");
// The part of a file from one line's start up to another's.
function slice(file, from, to) {
  const src = read(file);
  const a = src.indexOf("\n" + from), b = src.indexOf("\n" + to, a + 1);
  assert.ok(a >= 0 && b > a, `${file}: "${from}" to "${to}" not found`);
  return src.slice(a, b);
}
// A clock that only moves when told to.
function clockAt(iso) {
  const clock = { ms: Date.parse(iso) };
  clock.Date = class extends Date {
    constructor(...args) { if (args.length) super(...args); else super(clock.ms); }
    static now() { return clock.ms; }
  };
  return clock;
}
function storage(start = {}) {
  const kept = new Map(Object.entries(start));
  return { getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
}

// ---- main.js: what a page fetches and keeps ----------------------------
function fetching(iso, kept) {
  const clock = clockAt(iso);
  const asked = [];
  const answers = {};
  const page = vm.createContext({
    Date: clock.Date, localStorage: storage(kept), YXE: { home: true },
    fetch: async (url) => { asked.push(url); const a = answers[url]; return a === undefined ? { ok: false, status: 503 } : { ok: true, json: async () => structuredClone(a) }; },
  });
  vm.runInContext(slice("main.js", "const SKY_FEED_URL", "function loadWeather()") + "\nthis.FEED = SKY_FEED_URL;", page);
  return { clock, asked, answers, page, get: (key, ms, url) => page.cachedFetch(key, ms, url, (d) => d.v) };
}
const WEATHER = "https://api.open-meteo.com/v1/forecast?current=x";

test("a page left open asks the sky feed again, but its parts share one request", async () => {
  const p = fetching("2026-12-28T16:00:00Z");
  p.answers[p.page.FEED] = { weather: { v: "clear" }, air: { v: 3 } };
  assert.equal(await p.get("w", 15 * 60000, WEATHER), "clear");
  assert.equal(await p.get("a", 15 * 60000, "https://air-quality-api.open-meteo.com/v1/air-quality"), 3);
  assert.equal(p.asked.length, 1);
  p.answers[p.page.FEED] = { weather: { v: "blizzard" } };
  p.clock.ms += 15 * 60000 + 1000;
  assert.equal(await p.get("w", 15 * 60000, WEATHER), "blizzard");
  assert.equal(p.asked.length, 2);
});

test("an answer saved while the clock was ahead isn't kept until that date", async () => {
  const at = Date.parse("2027-01-28T16:00:00Z");
  const p = fetching("2026-12-28T16:00:00Z", { w: JSON.stringify({ at, data: "31 degrees" }), ok: JSON.stringify({ at: Date.parse("2026-12-28T15:50:00Z"), data: "kept" }) });
  p.answers[p.page.FEED] = { weather: { v: "snow" } };
  assert.equal(await p.get("w", 15 * 60000, WEATHER), "snow");
  assert.equal(await p.get("ok", 15 * 60000, WEATHER), "kept");
});
