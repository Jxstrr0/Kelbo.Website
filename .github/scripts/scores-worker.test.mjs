// Tests for the leaderboard Worker (.github/worker/scores.js).
//
// Plain node:test, no packages. The Worker runs here as it does in
// Cloudflare, with a real SQLite database in memory in place of D1, so the
// SQL itself is tested. No real player or score is involved.
//
// Run: node --test .github/scripts/scores-worker.test.mjs

import { test, beforeEach, afterEach, mock } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/scores.js";

const SCHEMA = readFileSync(new URL("../worker/scores-schema.sql", import.meta.url), "utf8");
const API = "https://scores.longlight.games";
const SITE = "https://flarestack.longlight.games";
const L = worker.limits;
// 22 December 2026, 9 in the morning in Saskatoon.
const NOW = Date.parse("2026-12-22T15:00:00Z");
const TODAY = "2026-12-22";
const YESTERDAY = "2026-12-21";

// ---- D1 stand-in --------------------------------------------------------
class Statement {
  constructor(d1, sql, args) { this.d1 = d1; this.sql = sql; this.args = args || []; }
  bind(...args) { return new Statement(this.d1, this.sql, args); }
  async first() { this.d1.check(); return this.d1.db.prepare(this.sql).get(...this.args) ?? null; }
  async all() { this.d1.check(); this.d1.reads++; return { results: this.d1.db.prepare(this.sql).all(...this.args) }; }
  async run() { this.d1.check(); const r = this.d1.db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(r.changes) } }; }
}
class FakeD1 {
  constructor() { this.db = new DatabaseSync(":memory:"); this.db.exec(SCHEMA); this.down = false; this.reads = 0; }
  check() { if (this.down) throw new Error("D1_ERROR: daily limit reached for someone@example.com"); }
  prepare(sql) { return new Statement(this, sql); }
  async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; }
  rows(sql) { return this.db.prepare(sql).all(); }
}

let env;
beforeEach(() => { L.reset(); env = { DB: new FakeD1() }; mock.timers.enable({ apis: ["Date"], now: NOW }); });
afterEach(() => mock.timers.reset());

const ABC = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
/** A different player key for each number. */
const key = (n) => ("2".repeat(16) + ABC[Math.floor(n / 31 / 31) % 31] + ABC[Math.floor(n / 31) % 31] + ABC[n % 31]).slice(-16);

async function call(method, path, { body, raw, origin = SITE, ip = "203.0.113.9", base = API } = {}) {
  const init = { method, headers: { "CF-Connecting-IP": ip } };
  if (origin) init.headers.Origin = origin;
  if (raw !== undefined) init.body = raw;
  else if (body !== undefined) init.body = JSON.stringify(body);
  const waits = [];
  const res = await worker.fetch(new Request(base + path, init), env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  return { status: res.status, headers: res.headers, data: res.status === 204 ? null : await res.json() };
}
const entry = (n, score, more = {}) => ({ key: key(n), name: `Hand ${n}`, score, assisted: false, ...more });
const post = (n, score, { day = TODAY, ip = `198.51.100.${n % 250}`, ...more } = {}) => call("POST", `/v1/flarestack/${day}`, { body: entry(n, score, more), ip });
const board = (day = TODAY, score) => call("GET", `/v1/flarestack/${day}${score === undefined ? "" : `?score=${score}`}`);

test("scores come back best first, with equal scores sharing a place", async () => {
  await post(1, 900);
  await post(2, 1200, { assisted: true });
  await post(3, 1200);
  const r = await post(4, 700);
  assert.equal(r.status, 200);
  assert.equal(r.data.players, 4);
  assert.equal(r.data.place, 4);
  assert.deepEqual(r.data.rows.map((x) => [x.rank, x.score, x.assisted]), [[1, 1200, true], [1, 1200, false], [3, 900, false], [4, 700, false]]);
  assert.equal(r.data.rows[0].name, "Hand 2");
});

test("reading a board needs no key and says where a score stands", async () => {
  for (let i = 0; i < 15; i++) await post(i, 1000 + i);
  const r = await board(TODAY, 1003);
  assert.equal(r.data.rows.length, L.TOP);
  assert.equal(r.data.players, 15);
  assert.equal(r.data.place, 12);
  assert.equal((await board()).data.place, null);
});

test("an empty board is a board, not an error", async () => {
  assert.deepEqual((await board()).data, { day: TODAY, players: 0, rows: [], place: null });
});

test("only the first score of the day counts; the name can change, a few times", async () => {
  await post(1, 800);
  const r = await post(1, 1500, { name: "Dusty" });
  assert.equal(r.data.players, 1);
  assert.equal(r.data.rows[0].score, 800);
  assert.equal(r.data.rows[0].name, "Dusty");
  for (let i = 1; i <= L.MAX_RENAMES + 5; i++) await post(1, 800, { name: `Dusty ${i}` });
  assert.equal(env.DB.rows("SELECT renames FROM scores")[0].renames, L.MAX_RENAMES);
});

test("the day turns over at midnight in Saskatoon, and only today and yesterday are open", async () => {
  assert.equal((await post(1, 900, { day: YESTERDAY })).status, 200);
  assert.equal((await post(1, 900, { day: "2026-12-20" })).status, 410);
  assert.equal((await post(1, 900, { day: "2026-12-23" })).status, 410);
  assert.equal((await board("2026-12-20")).status, 410);
  mock.timers.setTime(Date.parse("2026-12-23T05:59:00Z"));
  assert.equal((await board("2026-12-23")).status, 410);
  mock.timers.setTime(Date.parse("2026-12-23T06:00:00Z"));
  assert.equal((await board("2026-12-23")).status, 200);
});

test("a score the game can't give is refused", async () => {
  for (const score of [-1, 1601, 12.5, "900", null, Infinity]) assert.equal((await post(1, score)).status, 400, String(score));
  assert.equal((await post(1, 900, { assisted: "no" })).status, 400);
  assert.equal(env.DB.rows("SELECT * FROM scores").length, 0);
});

test("ordinary names are taken, tidied up", () => {
  const ok = L.cleanName;
  for (const name of ["Dusty", "Jo", "Zoé", "Mary-Ann", "O'Brien", "Rig 42", "Peacock", "Hancock", "Cassidy", "Grape", "Raccoon", "Nigeria", "Spicy", "Nazim", "Swank", "Titan", "Dickson", "Essex", "Therapist", "Bass Player", "Cumin", "Kelbo", "Driller 1"]) assert.equal(ok(name), name, name);
  assert.equal(ok("  Big   Red "), "Big Red");
  assert.equal(ok("O\u2019Brien"), "O'Brien");
});

test("rude names are refused, spelled the usual sneaky ways too", () => {
  // In ROT13, like the Worker's own list.
  const rot = (s) => s.replace(/[a-z]/gi, (c) => { const b = c <= "Z" ? 65 : 97; return String.fromCharCode(((c.charCodeAt(0) - b + 13) % 26) + b); });
  for (const name of ["Shpx", "s h p x", "SHHHPX", "Fu1g", "f-u-1-g", "@55".replace("@", "4"), "Ovt Qvpx", "OvtQvpx", "Qvpxf", "Shpxre", "Ovgpu", "Fuíg", "Cbea 99", "A1ttre", "Anmv", "4qzva", "Ybatyvtug"]) assert.equal(L.cleanName(rot(name)), null, name);
});

test("a name can't hold a link, an email, a phone number or odd characters", async () => {
  for (const name of ["", " ", "A", "123", "a@b", "www.x.co", "555 0199", "Al 55501", "Thirteen Char", "<b>hi</b>", "Hi\u202Eyou", "\u{1F600}\u{1F600}", "\u0414\u0430", null, 5, ["Al"], "x".repeat(500)]) assert.equal(L.cleanName(name), null, String(name));
  const r = await post(1, 900, { name: "a@b" });
  assert.equal(r.status, 422);
  assert.deepEqual(r.data, { error: "name" });
  assert.equal(env.DB.rows("SELECT * FROM scores").length, 0);
});

test("a name can be tried before there is a score to send", async () => {
  const ask = (name) => call("POST", "/v1/flarestack/name", { body: { name } });
  assert.deepEqual((await ask("  Big  Red ")).data, { name: "Big Red" });
  assert.equal((await ask("a@b")).status, 422);
  assert.equal((await call("POST", "/v1/flarestack/name", { raw: "null" })).status, 422);
  assert.equal((await call("GET", "/v1/flarestack/name")).status, 405);
});

test("a player whose name was taken down stays on the board without one", async () => {
  await post(1, 900);
  env.DB.db.exec("INSERT INTO nameless SELECT id FROM scores; UPDATE scores SET name = ''");
  L.reset();
  assert.equal((await post(1, 900, { name: "Back Again" })).data.rows[0].name, "");
  assert.equal((await post(1, 900, { name: "Back Again", day: YESTERDAY })).data.rows[0].name, "");
});

test("bad bodies are refused", async () => {
  const at = `/v1/flarestack/${TODAY}`;
  assert.equal((await call("POST", at, { raw: "{" })).status, 400);
  assert.equal((await call("POST", at, { raw: "[]" })).status, 400);
  assert.equal((await call("POST", at)).status, 400);
  assert.equal((await call("POST", at, { body: { ...entry(1, 900), pad: "x".repeat(600) } })).status, 400);
  assert.equal((await call("POST", at, { body: { ...entry(1, 900), key: "short" } })).status, 400);
});

test("leaving deletes every score that player sent, and nobody else's", async () => {
  await post(1, 900);
  await post(1, 950, { day: YESTERDAY });
  await post(2, 800);
  assert.equal((await call("POST", "/v1/flarestack/forget", { body: { key: key(1) } })).status, 200);
  const left = await board();
  assert.equal(left.data.players, 1);
  assert.equal(left.data.rows[0].score, 800);
  assert.equal((await board(YESTERDAY)).data.players, 0);
  assert.equal((await call("GET", "/v1/flarestack/forget")).status, 405);
});

test("the tables hold no keys and no addresses", async () => {
  await post(1, 900, { ip: "203.0.113.77" });
  const all = JSON.stringify([env.DB.rows("SELECT * FROM scores"), env.DB.rows("SELECT * FROM usage")]);
  assert.ok(!all.includes(key(1)));
  assert.ok(!all.includes("203.0.113.77"));
});

test("other sites, other games, other methods and plain http are turned away", async () => {
  assert.equal((await call("GET", `/v1/flarestack/${TODAY}`, { origin: "https://evil.example" })).status, 403);
  assert.equal((await call("POST", `/v1/flarestack/${TODAY}`, { body: entry(1, 900), origin: null })).status, 403);
  assert.equal((await call("GET", `/v1/flarestack/${TODAY}`, { origin: null })).status, 200);
  assert.equal((await call("GET", `/v1/constructor/${TODAY}`)).status, 404);
  assert.equal((await call("DELETE", `/v1/flarestack/${TODAY}`)).status, 405);
  assert.equal((await call("GET", `/v1/flarestack/${TODAY}`, { base: "http://scores.longlight.games" })).status, 400);
  const pre = await call("OPTIONS", `/v1/flarestack/${TODAY}`);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("Access-Control-Allow-Origin"), SITE);
});

test("one address can add only so many players a day, and a day only so many in all", async () => {
  for (let i = 0; i < L.MAX_ROWS_PER_ADDRESS; i++) assert.equal((await post(i, 900, { ip: "203.0.113.5" })).status, 200);
  assert.equal((await post(500, 900, { ip: "203.0.113.5" })).status, 429);
  // Someone already on the board isn't turned away.
  assert.equal((await post(0, 900, { ip: "203.0.113.5" })).status, 200);
  env.DB.db.exec(`UPDATE usage SET n = ${L.MAX_ROWS} WHERE who = 'flarestack'`);
  assert.equal((await post(501, 900, { ip: "203.0.113.6" })).status, 429);
});

test("too many calls from one address are slowed down", async () => {
  let last;
  for (let i = 0; i <= L.RATE.GET; i++) last = await board();
  assert.equal(last.status, 429);
  mock.timers.tick(L.RATE.windowMs);
  assert.equal((await board()).status, 200);
});

test("a board is read from the database at most once a minute until a score comes in", async () => {
  await post(1, 900);
  const before = env.DB.reads;
  for (let i = 0; i < 10; i++) await board();
  assert.equal(env.DB.reads, before);
  await post(2, 950);
  assert.equal((await board()).data.players, 2);
  mock.timers.tick(61_000);
  const again = env.DB.reads;
  await board();
  assert.equal(env.DB.reads, again + 1);
});

test("old scores and address fingerprints are swept out", async () => {
  await post(1, 900);
  mock.timers.setTime(NOW + (L.KEEP_DAYS + 1) * 864e5);
  await post(2, 900, { day: "2027-01-22" });
  assert.equal(env.DB.rows("SELECT * FROM scores").length, 1);
  assert.ok(env.DB.rows("SELECT * FROM usage").every((u) => u.day === "2027-01-22"));
});

test("a database that says no gives a plain answer with nothing private in it", async () => {
  env.DB.down = true;
  const r = await post(1, 900);
  assert.equal(r.status, 503);
  assert.deepEqual(r.data, { error: "try again later" });
});

test("a whole IPv6 home counts as one address, so it can't fill the board", async () => {
  let taken = 0;
  for (let i = 0; i < 40; i++) taken += (await post(i, 900, { ip: `2001:db8:1:2::${i.toString(16)}` })).status === 200;
  assert.equal(taken, L.MAX_ROWS_PER_ADDRESS);
  assert.equal((await post(41, 900, { ip: "2001:db8:1:3::1" })).status, 200, "the house next door still can");
  // The same network however it is written.
  assert.notEqual((await post(42, 900, { ip: "2001:0db8:0001:0002:0:0:0:9" })).status, 200);
});

test("forgetting a key that holds nothing doesn't read the board again", async () => {
  await post(1, 900);
  await board();
  const before = env.DB.reads;
  for (let i = 0; i < 10; i++) {
    await call("POST", "/v1/flarestack/forget", { body: { key: key(500 + i) } });
    await board();
  }
  assert.equal(env.DB.reads, before);
});
