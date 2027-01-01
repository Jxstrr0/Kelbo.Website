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

// ---- main.js and briefs.js: US market days -----------------------------
const marketDays = () => slice("main.js", "function easterSunday(", "/* ---------- Market light on");
test("the site knows the same market days as the robots", () => {
  const page = vm.createContext({ Intl });
  vm.runInContext(marketDays() + slice("briefs.js", "function nextMarketDay(", "/* ---------- The trading day strip"), page);
  for (let year = 2026; year <= 2040; year++) {
    assert.deepEqual([...page.marketHolidays(year)], robots.marketHolidays(year));
  }
  assert.equal(page.isMarketDay("2026-12-25"), false);
  assert.equal(page.isMarketDay("2026-12-28"), true);
  assert.equal(page.nextMarketDay("2026-12-25"), "Monday");
  assert.equal(page.nextMarketDay("2027-01-17"), "Tuesday"); // the Sunday before Martin Luther King Jr. Day
});

test("the market light knows holidays, weekends and early closes, and a page left open keeps up", () => {
  const clock = clockAt("2026-12-23T14:29:00Z");
  const node = { classList: { toggle: (name, on) => { node.lit = on; } } };
  let tick; // what the page runs every minute
  const page = vm.createContext({
    Intl, Date: clock.Date, now: () => new clock.Date(), YXE: {},
    document: { querySelector: () => node }, setInterval: (run) => { tick = run; },
  });
  vm.runInContext("const partsSeen = new Map(), partsFormats = {};" + slice("main.js", "function localParts(", '// "6:41 PM"')
    + marketDays() + slice("main.js", "function setUpMarketLight(", "/* ---------- USD/CAD"), page);
  page.setUpMarketLight();
  const at = (iso, open) => {
    clock.ms = Date.parse(iso);
    tick();
    assert.equal(node.textContent, open ? "Market open" : "Market closed", iso);
    assert.equal(node.lit, open, iso);
  };
  at("2026-12-23T09:29-05:00", false);
  at("2026-12-23T09:30-05:00", true); // an ordinary Wednesday
  at("2026-12-23T15:59-05:00", true);
  at("2026-12-23T16:00-05:00", false);
  at("2026-12-24T12:59-05:00", true); // Christmas Eve closes at 1:00
  at("2026-12-24T13:00-05:00", false);
  at("2026-12-25T11:00-05:00", false); // Christmas
  at("2026-12-26T11:00-05:00", false); // Saturday
  at("2026-12-28T11:00-05:00", true);
  at("2026-12-31T15:00-05:00", true); // New Year's Eve is a full day
  at("2027-01-01T11:00-05:00", false); // New Year's Day, a Friday
  at("2027-01-04T11:00-05:00", true);
  at("2026-11-25T15:00-05:00", true);
  at("2026-11-26T11:00-05:00", false); // Thanksgiving
  at("2026-11-27T12:00-05:00", true); // the day after closes at 1:00
  at("2026-11-27T14:00-05:00", false);
  at("2029-11-23T14:00-05:00", false); // the earliest that Friday can be
  at("2028-11-17T14:00-05:00", true); // the Friday the week before
  at("2026-07-02T15:00-04:00", true);
  at("2026-07-03T11:00-04:00", false); // July 4 is a Saturday, so the day off is Friday
  at("2028-07-03T14:00-04:00", false); // an early close
  at("2027-12-24T11:00-05:00", false); // Christmas is a Saturday, so the day off is Friday
});

test("the briefs page's session line knows an early close", () => {
  const clock = clockAt("2026-12-24T12:00-05:00");
  const parts = {};
  const part = (name) => (parts[name] ??= { style: {}, querySelector: part });
  const page = vm.createContext({ Intl, Date: clock.Date, document: { querySelector: part } });
  vm.runInContext('const SK_ZONE = "America/Regina", ET_ZONE = "America/New_York";' + marketDays()
    + slice("briefs.js", "function nextMarketDay(", "/* ---------- The briefs ----------"), page);
  const says = (iso) => { clock.ms = Date.parse(iso); page.drawSession(); return parts["[data-session-status]"].textContent; };
  assert.equal(says("2026-12-24T12:00-05:00"), "Market open. Closes in 1 h 0 min, at 12:00 pm.");
  assert.equal(says("2026-12-24T13:00-05:00"), "Closed for the day at 12:00 pm. After-hours trading runs until 4:00 pm.");
  assert.equal(parts['[data-tick="close"]'].textContent, "Close 12:00 pm");
  assert.match(says("2026-12-24T17:00-05:00"), /^Closed for the day\. /);
  assert.equal(says("2026-12-23T12:00-05:00"), "Market open. Closes in 4 h 0 min, at 3:00 pm.");
  assert.match(says("2026-12-25T12:00-05:00"), /^Closed today for a US market holiday/);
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

// ---- main.js: who may be offered the last game played ------------------
test("Continue forgets a game that left, and keeps a Supporter game for Supporters", async () => {
  const wrote = [];
  const page = vm.createContext({
    URL, location: { href: "https://longlight.games/", hostname: "longlight.games" },
    LAST_KEY: "last", writeJSON: (key, value) => wrote.push([key, value]),
    yes: false, asks: 0, askSupporter: async () => { page.asks += 1; return page.yes; },
  });
  vm.runInContext(slice("main.js", "async function mayContinue(", '// "projects" is every project'), page);
  const games = [
    { link: "https://open.longlight.games/" },
    { link: "https://level2.longlight.games/", supporters: true },
    { title: "No link" },
  ];
  assert.equal(await page.mayContinue("https://open.longlight.games/?a=1", games), true);
  assert.equal(await page.mayContinue("https://longlight.games/low-orbit/", games), true);
  assert.equal(page.asks, 0); // a public game never asks the Worker
  assert.equal(await page.mayContinue("https://level2.longlight.games/", games), false);
  assert.equal(wrote.length, 0); // kept, in case they sign in later
  page.yes = true;
  assert.equal(await page.mayContinue("https://level2.longlight.games/", games), true);
  assert.equal(await page.mayContinue("https://gone.longlight.games/", games), false);
  assert.deepEqual(wrote, [["last", null]]);
});
