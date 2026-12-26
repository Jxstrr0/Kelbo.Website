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
import * as robots from "./market-days.mjs";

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

// ---- main.js: sunrise and sunset ---------------------------------------
function skyAt(lat, lon, tz) {
  const page = vm.createContext({ Intl, localStorage: storage(lat === undefined ? {} : { "kelbo.sky": JSON.stringify({ lat, lon }) }) });
  vm.runInContext(slice("main.js", "const YXE = {", "// Lets you preview a time of day") + "\nthis.YXE = YXE;", page);
  if (tz) page.YXE.tz = tz;
  return (iso) => {
    const t = new Date(iso), day = page.sunDay(t), set = page.sunsetOf(t, day);
    return { rise: day.rise && page.clock(new Date(day.rise)), set: set && page.clock(new Date(set)), inHours: set && (set - t) / 3600000 };
  };
}

test("Saskatoon's sunrise and sunset, winter and summer", () => {
  const sky = skyAt();
  const december = sky("2026-12-21T12:00-06:00");
  assert.equal(december.rise, "9:14 AM");
  assert.equal(december.set, "4:57 PM");
  assert.equal(sky("2027-06-21T12:00-06:00").set, "9:32 PM");
  // The minute the sun comes up belongs to today's sunset, not last night's.
  assert.equal(sky("2027-06-21T04:45:30-06:00").set, "9:32 PM");
});

test("where the sun sets after midnight, or not at all, the sky says so", () => {
  const reykjavik = skyAt(64.1, -21.9, "Atlantic/Reykjavik");
  const day = reykjavik("2027-06-21T15:00Z");
  assert.match(day.set, /^12:0\d AM$/);
  assert.ok(day.inHours > 9 && day.inHours < 9.2, "tonight's, not tomorrow's");
  const late = reykjavik("2027-06-22T00:01Z");
  assert.ok(late.inHours > 0 && late.inHours < 0.2, "a minute past midnight it is about to set");
  const tromso = skyAt(69.6, 19, "Europe/Oslo");
  assert.deepEqual(tromso("2027-06-21T10:00Z"), { rise: null, set: null, inHours: null });
  assert.deepEqual(tromso("2026-12-21T11:00Z"), { rise: null, set: null, inHours: null });
});

// ---- briefs.js: US market holidays -------------------------------------
test("the briefs page knows the same market days as the robots", () => {
  const page = vm.createContext({ Intl });
  vm.runInContext(slice("briefs.js", "function easterSunday(", "/* ---------- The trading day strip"), page);
  for (let year = 2026; year <= 2040; year++) {
    assert.deepEqual([...page.marketHolidays(year)], robots.marketHolidays(year));
  }
  assert.equal(page.isMarketDay("2026-12-25"), false);
  assert.equal(page.isMarketDay("2026-12-28"), true);
  assert.equal(page.nextMarketDay("2026-12-25"), "Monday");
  assert.equal(page.nextMarketDay("2027-01-17"), "Tuesday"); // the Sunday before Martin Luther King Jr. Day
});

// ---- scan.js: is the weekly scan old? ----------------------------------
test("a scan is old once the next one should have come", () => {
  const clock = clockAt("2026-11-07T18:00:00Z");
  const page = vm.createContext({ Date: clock.Date });
  vm.runInContext(slice("scan.js", "function scanIsOld(", "// 12.34"), page);
  assert.equal(page.scanIsOld("2026-10-30"), false); // the Saturday the next one lands
  clock.ms = Date.parse("2026-12-26T18:00:00Z");
  assert.equal(page.scanIsOld("2026-10-30"), true);
  assert.equal(page.scanIsOld(""), false);
});
