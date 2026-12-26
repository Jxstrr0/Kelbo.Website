// Tests for the cloud saves Worker (.github/worker/saves.js).
//
// Plain node:test, no packages. The Worker runs here as it does in
// Cloudflare, with a real SQLite database in memory in place of D1, so the
// SQL itself is tested. No real save or code is involved.
//
// Run: node --test .github/scripts/saves-worker.test.mjs

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/saves.js";

const SCHEMA = readFileSync(new URL("../worker/saves-schema.sql", import.meta.url), "utf8");
const API = "https://saves.longlight.games";
const PEW = "https://pew.longlight.games";
const CODE = "K7QF2MXP9WCDHT4R";
const CODE2 = "23456789ABCDEFGH";

// ---- D1 stand-in (reports size_after like D1 does) ----------------------
class Statement {
  constructor(d1, sql, args) { this.d1 = d1; this.sql = sql; this.args = args || []; }
  bind(...args) { return new Statement(this.d1, this.sql, args); }
  async first() { this.d1.check(); return this.d1.db.prepare(this.sql).get(...this.args) ?? null; }
  async run() { this.d1.check(); const r = this.d1.db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(r.changes), size_after: this.d1.size() } }; }
}
class FakeD1 {
  constructor() {
    this.db = new DatabaseSync(":memory:"); this.db.exec(SCHEMA);
    // D1 refuses a row of more than 2,000,000 bytes, so this one does too.
    this.db.exec("CREATE TRIGGER row_size BEFORE UPDATE ON saves WHEN LENGTH(NEW.body) + COALESCE(LENGTH(NEW.prev), 0) > 2000000 BEGIN SELECT RAISE(ABORT, 'row too big'); END");
    this.extra = 0; this.down = false;
  }
  check() { if (this.down) throw new Error("D1_ERROR: daily limit reached for someone@example.com"); }
  prepare(sql) { return new Statement(this, sql); }
  async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; }
  size() { return 100000 + this.extra; }
  rows(sql, ...args) { return this.db.prepare(sql).all(...args); }
}

let env;
beforeEach(() => { worker.limits.reset(); env = { DB: new FakeD1() }; });

const backup = (n = 1) => "PEW1:" + "Ab9_-".repeat(n) + "xYz";
function call(method, path, { body, origin = PEW, ip = "203.0.113.9", raw, headers = {} } = {}) {
  const init = { method, headers: { "CF-Connecting-IP": ip, ...headers } };
  if (origin) init.headers.Origin = origin;
  if (raw !== undefined) init.body = raw;
  else if (body !== undefined) { init.body = JSON.stringify(body); init.headers["Content-Type"] = "application/json"; }
  const waits = [];
  return worker.fetch(new Request(API + path, init), env, { waitUntil: (p) => waits.push(p) }).then(async (r) => { await Promise.all(waits); return r; });
}
const put = (code, save, opts) => call("PUT", `/v1/pew/${code}`, { body: { savedAt: Date.now(), code: save }, ...opts });

test("a copy goes up and comes back", async () => {
  const r = await put(CODE, backup());
  assert.equal(r.status, 200);
  assert.deepEqual((await r.json()).ok, true);
  const g = await call("GET", `/v1/pew/${CODE}`);
  assert.equal(g.status, 200);
  const data = await g.json();
  assert.equal(data.code, backup());
  assert.ok(Number.isSafeInteger(data.savedAt));
  assert.equal(g.headers.get("Access-Control-Allow-Origin"), PEW);
  assert.equal(g.headers.get("Cache-Control"), "no-store");
  assert.equal(g.headers.get("X-Content-Type-Options"), "nosniff");
});

test("the itch.io copy of a game can restore, never write (10 Dec 2026: itch copies keep no cloud code)", async () => {
  const ITCH = "https://html-classic.itch.zone";
  const pre = await call("OPTIONS", `/v1/pew/${CODE}`, { origin: ITCH });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("Access-Control-Allow-Origin"), ITCH);
  assert.equal(pre.headers.get("Access-Control-Allow-Methods"), "GET, OPTIONS");
  assert.equal((await put(CODE, backup())).status, 200);
  assert.equal((await put(CODE, backup(2), { origin: ITCH })).status, 403, "another itch game can't overwrite a copy");
  const g = await call("GET", `/v1/pew/${CODE}`, { origin: ITCH });
  assert.equal(g.status, 200);
  assert.equal(g.headers.get("Access-Control-Allow-Origin"), ITCH);
  assert.equal((await g.json()).code, backup());
  // A game with no itch copy doesn't answer itch at all.
  assert.equal((await call("GET", `/v1/funded/${CODE}`, { origin: ITCH })).status, 403);
  // Flare Stack's itch copy restores too (21 Dec 2026).
  const fs = await call("OPTIONS", `/v1/flarestack/${CODE}`, { origin: ITCH });
  assert.equal(fs.headers.get("Access-Control-Allow-Origin"), ITCH);
  // the game's own address still gets its own answer, and other sites still don't get in
  assert.equal((await call("GET", `/v1/pew/${CODE}`)).headers.get("Access-Control-Allow-Origin"), PEW);
  assert.equal((await call("GET", `/v1/pew/${CODE}`, { origin: "https://other.itch.zone" })).status, 403);
});

test("dashes and small letters in the code are fine", async () => {
  await put("k7qf-2mxp-9wcd-ht4r", backup());
  assert.equal((await call("GET", `/v1/pew/${CODE}`)).status, 200);
});

test("an unknown code is a plain 404", async () => {
  const r = await call("GET", `/v1/pew/${CODE2}`);
  assert.equal(r.status, 404);
});

test("the table holds no codes, only hashes, and nothing extra that was sent", async () => {
  await call("PUT", `/v1/pew/${CODE}`, { body: { savedAt: 1, code: backup(), cloud: CODE, name: "<b>x</b>" } });
  const [row] = env.DB.rows("SELECT * FROM saves");
  assert.equal(row.game, "pew");
  assert.match(row.id, /^[0-9a-f]{64}$/);
  const all = JSON.stringify(env.DB.rows("SELECT * FROM saves"));
  assert.ok(!all.includes(CODE));
  assert.ok(!all.includes("<b>"));
  assert.deepEqual(Object.keys(JSON.parse(row.body)).sort(), ["code", "receivedAt", "savedAt"]);
});

test("games are kept apart: the same code in another game finds nothing", async () => {
  await put(CODE, backup());
  const r = await call("GET", `/v1/scrapline/${CODE}`, { origin: "https://scrapline.longlight.games" });
  assert.equal(r.status, 404);
});

test("a save for another game is refused", async () => {
  const r = await put(CODE, "SCR1:abc");
  assert.equal(r.status, 400);
  assert.equal(env.DB.rows("SELECT * FROM saves").length, 0);
});

test("letters a backup code can't hold are refused (no markup rides along)", async () => {
  for (const bad of ["PEW1:<script>", "PEW1:a b", "PEW1:\"x\"", "PEW1:", "PEW1:\u0000", "PEW1:é"]) {
    const r = await put(CODE, bad);
    assert.equal(r.status, 400, bad);
  }
});

test("bad times, bad JSON and bad shapes are refused", async () => {
  for (const savedAt of [-1, 1.5, 9e15, "1", null]) {
    const r = await call("PUT", `/v1/pew/${CODE}`, { body: { savedAt, code: backup() } });
    assert.equal(r.status, 400);
  }
  assert.equal((await call("PUT", `/v1/pew/${CODE}`, { raw: "{nope" })).status, 400);
  assert.equal((await call("PUT", `/v1/pew/${CODE}`, { body: [backup()] })).status, 400);
  assert.equal((await call("PUT", `/v1/pew/${CODE}`, { body: { savedAt: 1, code: { a: 1 } } })).status, 400);
});

test("bad codes and unknown games are refused", async () => {
  for (const c of ["K7QF2MXP9WCDHT4", "K7QF2MXP9WCDHT40", "K7QF2MXP9WCDHT4I", "K7QF2MXP9WCDHT4R0"]) {
    assert.ok([400, 404].includes((await call("GET", `/v1/pew/${c}`)).status), c);
  }
  assert.equal((await call("GET", `/v1/nosuchgame/${CODE}`)).status, 404);
  assert.equal((await call("GET", `/v1/__proto__/${CODE}`)).status, 404);
  assert.equal((await call("GET", `/v1/constructor/${CODE}`)).status, 404);
  assert.equal((await call("GET", `/v2/pew/${CODE}`)).status, 404);
  assert.equal((await call("GET", `/`)).status, 404);
});

test("only GET, PUT and OPTIONS", async () => {
  for (const m of ["POST", "DELETE", "PATCH"]) assert.equal((await call(m, `/v1/pew/${CODE}`, { raw: "{}" })).status, 405);
  const o = await call("OPTIONS", `/v1/pew/${CODE}`);
  assert.equal(o.status, 204);
  assert.equal(o.headers.get("Access-Control-Allow-Methods"), "GET, PUT, OPTIONS");
});

test("a page on another site is turned away", async () => {
  for (const origin of ["https://evil.example", "https://scrapline.longlight.games", "http://pew.longlight.games", "null"]) {
    assert.equal((await put(CODE, backup(), { origin })).status, 403, origin);
    assert.equal((await call("GET", `/v1/pew/${CODE}`, { origin })).status, 403, origin);
  }
});

test("plain HTTP is refused", async () => {
  const r = await worker.fetch(new Request(`http://saves.longlight.games/v1/pew/${CODE}`), env, {});
  assert.equal(r.status, 400);
});

test("a copy over the game's size limit is refused, even with a false length", async () => {
  const max = worker.limits.GAMES.pew.maxBytes;
  assert.equal((await put(CODE, "PEW1:" + "a".repeat(max))).status, 413);
  const big = "PEW1:" + "a".repeat(max + 4096);
  assert.equal((await put(CODE, big)).status, 413);
  assert.equal((await call("PUT", `/v1/pew/${CODE}`, { raw: JSON.stringify({ savedAt: 1, code: big }), headers: { "Content-Length": "10" } })).status, 413);
  assert.equal((await put(CODE, "PEW1:" + "a".repeat(max - 10))).status, 200);
  assert.equal(env.DB.rows("SELECT * FROM saves").length, 1);
});

test("an unchanged copy is not written again", async () => {
  await put(CODE, backup());
  const before = env.DB.rows("SELECT received_at FROM saves")[0].received_at;
  const r = await put(CODE, backup());
  assert.equal((await r.json()).unchanged, true);
  assert.equal(env.DB.rows("SELECT received_at FROM saves")[0].received_at, before);
});

test("a copy sent with `over` only replaces the copy it names", async () => {
  const send = async (n, over, code = CODE) => {
    const r = await call("PUT", `/v1/pew/${code}`, { body: { savedAt: n, code: backup(n), over } });
    return { status: r.status, ...(await r.json()) };
  };
  const age = (ms) => env.DB.db.exec(`UPDATE saves SET received_at = received_at - ${ms}`);
  const up = async () => (await (await call("GET", `/v1/pew/${CODE}`)).json()).code;
  const first = await send(1, 0);
  assert.equal(first.status, 200, "0 means there was no copy");
  assert.equal((await (await call("GET", `/v1/pew/${CODE}`)).json()).receivedAt, first.receivedAt);
  age(5000); // the first copy came five seconds ago
  const mine = first.receivedAt - 5000;
  const theirs = await send(2, mine);
  assert.equal(theirs.status, 200);
  const late = await send(3, mine);
  assert.equal(late.status, 409, "this phone hasn't seen the other one's copy");
  assert.equal(late.receivedAt, theirs.receivedAt);
  assert.equal(await up(), backup(2));
  assert.equal((await send(4, 0)).status, 409, "nor a phone that thinks there is none");
  assert.equal((await send(2, 1)).status, 200, "the same copy again is always fine");
  assert.equal((await send(5, 7, CODE2)).status, 409, "the copy it named is gone");
  for (const over of [-1, 1.5, "1", null]) assert.equal((await send(6, over)).status, over === null ? 200 : 400, String(over));
  assert.equal((await send(7, undefined)).status, 200, "without it a send replaces, as before");
});

test("two copies sent with `over` in the same moment can't both land", async () => {
  await put(CODE, backup(1));
  env.DB.db.exec("UPDATE saves SET received_at = 1000");
  // Both look before either writes: hold each write back until both have looked.
  const batch = env.DB.batch.bind(env.DB);
  let waiting = 0, go;
  const both = new Promise((ok) => { go = ok; });
  env.DB.batch = async (list) => { if (++waiting === 2) go(); await both; return batch(list); };
  const [a, b] = await Promise.all([2, 3].map((n) => call("PUT", `/v1/pew/${CODE}`, { body: { savedAt: n, code: backup(n), over: 1000 } })));
  assert.deepEqual([a.status, b.status].sort(), [200, 409]);
  const kept = JSON.parse(env.DB.rows("SELECT body FROM saves")[0].body).code;
  assert.equal(kept, backup(a.status === 200 ? 2 : 3));
});

test("the copy from an earlier day is kept as prev", async () => {
  await put(CODE, backup(1));
  env.DB.db.exec("UPDATE saves SET day = '2026-01-01'");
  await put(CODE, backup(2));
  let [row] = env.DB.rows("SELECT * FROM saves");
  assert.equal(JSON.parse(row.prev).code, backup(1));
  assert.equal(row.prev_day, "2026-01-01");
  // A second copy the same day leaves prev alone.
  await put(CODE, backup(3));
  [row] = env.DB.rows("SELECT * FROM saves");
  assert.equal(JSON.parse(row.prev).code, backup(1));
  assert.equal(JSON.parse(row.body).code, backup(3));
});

test("a save too big to sit beside the day before's still goes up, day after day (26 Dec 2026)", async () => {
  const FL = "https://frontierlab.longlight.games";
  const max = worker.limits.GAMES.frontierlab.maxBytes;
  const send = async (letter, size) => (await call("PUT", `/v1/frontierlab/${CODE}`, { origin: FL, body: { savedAt: 1, code: ("FL39:" + letter.repeat(size)).slice(0, size) } })).status;
  const later = () => env.DB.db.exec("UPDATE saves SET day = '2026-01-01'");
  assert.equal(await send("a", max), 200);
  later();
  assert.equal(await send("b", max), 200, "the first copy of the next day");
  assert.equal(await send("c", max), 200, "and one after it");
  let [row] = env.DB.rows("SELECT * FROM saves");
  assert.equal(JSON.parse(row.body).code.at(-1), "c");
  assert.equal(row.prev, null);
  assert.equal(row.prev_day, null);
  // A smaller save keeps the day before's, until the two outgrow the row.
  assert.equal(await send("d", 900 * 1024), 200);
  later();
  assert.equal(await send("e", 900 * 1024), 200);
  [row] = env.DB.rows("SELECT * FROM saves");
  assert.equal(JSON.parse(row.prev).code.at(-1), "d");
  assert.equal(row.prev_day, "2026-01-01");
  assert.equal(await send("f", 1100 * 1024), 200, "the save grew the same day");
  assert.equal(env.DB.rows("SELECT prev FROM saves")[0].prev, null);
});

test("one address gets only so many writes in ten minutes", async () => {
  const { PUT } = worker.limits.RATE;
  for (let i = 0; i < PUT; i++) assert.equal((await put(CODE, backup(1 + (i % 3)))).status, 200);
  const r = await put(CODE, backup());
  assert.equal(r.status, 429);
  assert.equal((await put(CODE, backup(), { ip: "198.51.100.7" })).status, 200);
});

test("two people playing one game at one address don't use up the reads or the writes", async () => {
  // Each phone looks, then sends, about every ten seconds for ten minutes.
  for (let i = 0; i < 60; i++) {
    for (const code of [CODE, CODE2]) {
      assert.notEqual((await call("GET", `/v1/pew/${code}`)).status, 429);
      assert.equal((await put(code, backup(1 + (i % 3)))).status, 200);
    }
  }
});

test("only so many new codes a day, per game and in all, but known codes still save", async () => {
  const day = new Date().toISOString().slice(0, 10);
  env.DB.db.prepare("INSERT INTO usage (day, game, new_saves) VALUES (?, 'pew', ?)").run(day, worker.limits.NEW_CODES_PER_GAME_PER_DAY - 1);
  assert.equal((await put(CODE, backup())).status, 200);
  assert.equal((await put(CODE2, backup())).status, 429);
  assert.equal((await put(CODE, backup(2))).status, 200);
  // Another game still has room, until the total runs out.
  const scr = (code) => call("PUT", `/v1/scrapline/${code}`, { origin: "https://scrapline.longlight.games", body: { savedAt: 1, code: "SCR1:abc" } });
  assert.equal((await scr(CODE2)).status, 200);
  env.DB.db.prepare("INSERT INTO usage (day, game, new_saves) VALUES (?, 'funded', ?)").run(day, worker.limits.NEW_CODES_PER_DAY);
  assert.equal((await scr("ABCDEFGHJKMNPQRS")).status, 429);
});

test("one address starts only a few new codes a day, and keeps no address", async () => {
  const codes = ["ABCDEFGHJKMNPQRS", "BCDEFGHJKMNPQRST", "CDEFGHJKMNPQRSTU", "DEFGHJKMNPQRSTUV"];
  for (let i = 0; i < worker.limits.NEW_CODES_PER_ADDRESS_PER_DAY; i++) assert.equal((await put(codes[i], backup())).status, 200);
  assert.equal((await put(codes[3], backup())).status, 429);
  assert.equal((await put(codes[3], backup(), { ip: "198.51.100.7" })).status, 200, "another address still can");
  assert.equal((await put(codes[0], backup(2))).status, 200, "a code that has a copy always saves");
  const rows = env.DB.rows("SELECT game FROM usage").map((r) => r.game);
  assert.ok(rows.every((g) => !g.includes("203.0.113") && !g.includes("198.51")), "only fingerprints are kept");
});

test("strangers using up the day's new codes can't lock out a player's first backup (red-team round, 9 Dec 2026)", async () => {
  // 413 junk codes from 250 addresses, as in the round's proof.
  let made = 0;
  for (let a = 0; a < 250 && made < 413; a++) {
    for (let k = 0; k < 2 && made < 413; k++, made++) {
      const code = ("23456789ABCDEFGH" + made.toString(31).toUpperCase().replace(/[01ILO]/g, "Z")).slice(-16);
      await put(code.replace(/[^2-9A-HJKMNP-Z]/g, "Z"), backup(), { ip: `10.0.${a >> 8}.${a & 255}` });
    }
  }
  const day = new Date().toISOString().slice(0, 10);
  const total = env.DB.rows("SELECT SUM(new_saves) AS n FROM usage WHERE day = ? AND game NOT LIKE 'a:%'", day)[0].n;
  assert.ok(total >= worker.limits.NEW_CODES_PER_GAME_PER_DAY, `junk filled the shared count (${total})`);
  assert.equal((await put(CODE, backup(), { ip: "192.0.2.44" })).status, 200, "a player's first backup still goes up");
  assert.equal((await put(CODE2, backup(), { ip: "192.0.2.44" })).status, 429, "but only one past the shared counts");
  // Past the day's ceiling even a first-timer waits.
  env.DB.db.prepare("INSERT INTO usage (day, game, new_saves) VALUES (?, 'funded', ?)").run(day, worker.limits.NEW_CODES_CEILING_PER_DAY);
  assert.equal((await put("HJKMNPQRSTUVWXYZ", backup(), { ip: "192.0.2.45" })).status, 429);
});

test("a filling database stops new codes, then all writes", async () => {
  await put(CODE, backup());
  env.DB.extra = worker.limits.SOFT_BYTES;
  await put(CODE, backup(2)); // a write reports the new size
  assert.equal((await put(CODE2, backup())).status, 503);
  env.DB.db.exec("UPDATE saves SET day = '2026-01-01'");
  assert.equal((await put(CODE, backup(3))).status, 200);
  assert.equal(env.DB.rows("SELECT prev FROM saves")[0].prev, null, "no prev copy past the soft limit");
  env.DB.extra = worker.limits.HARD_BYTES;
  await put(CODE, backup(4));
  assert.equal((await put(CODE, backup(5))).status, 503);
  assert.equal((await call("GET", `/v1/pew/${CODE}`)).status, 200, "reading still works");
});

test("a copy untouched for a year is deleted when new codes arrive", async () => {
  await put(CODE, backup());
  env.DB.db.exec(`UPDATE saves SET received_at = ${Date.now() - 400 * 864e5}`);
  await put(CODE2, backup());
  assert.equal(env.DB.rows("SELECT * FROM saves").length, 1);
  assert.equal((await call("GET", `/v1/pew/${CODE}`)).status, 404);
});

test("sending the same copy again keeps it for another year", async () => {
  await call("PUT", `/v1/pew/${CODE}`, { body: { savedAt: 1234, code: backup() } });
  const long = Date.now() - 360 * 864e5;
  env.DB.db.exec(`UPDATE saves SET received_at = ${long}`);
  const r = await put(CODE, backup());
  assert.equal((await r.json()).unchanged, true);
  assert.ok(env.DB.rows("SELECT received_at FROM saves")[0].received_at > long + 300 * 864e5);
  const back = await (await call("GET", `/v1/pew/${CODE}`)).json();
  assert.equal(back.code, backup());
  assert.equal(back.savedAt, 1234, "the save itself is no newer than it was");
  assert.equal(back.receivedAt, env.DB.rows("SELECT received_at FROM saves")[0].received_at);
});

test("a database error says nothing about why", async () => {
  env.DB.down = true;
  const r = await put(CODE, backup());
  assert.equal(r.status, 503);
  const text = await r.text();
  assert.ok(!/D1|example|limit/.test(text), text);
});

test("every game in the table has an HTTPS longlight.games origin and a prefix", () => {
  for (const [id, g] of Object.entries(worker.limits.GAMES)) {
    assert.match(g.origin, /^https:\/\/[a-z]+\.longlight\.games$/, id);
    for (const p of [].concat(g.prefix)) assert.ok(typeof p === "string" && p.length >= 2, id);
    assert.ok(g.maxBytes > 0 && g.maxBytes < 1.9e6, id);
    if (g.files) assert.ok(Object.hasOwn(worker.limits.GAMES, g.files), id);
  }
});

test("Late Checkout's LC2: backup goes up from its own address and comes back (11 Dec 2026)", async () => {
  const LC = "https://latecheckout.longlight.games";
  const code = "LC2:z" + "Ab9_-".repeat(4) + ".abc1234";
  const key = "KCKT2345MCKT2345";
  const up = await call("PUT", `/v1/latecheckout/${key}`, { body: { savedAt: Date.now(), code }, origin: LC, ip: "203.0.113.77" });
  assert.equal(up.status, 200);
  const down = await call("GET", `/v1/latecheckout/${key}`, { origin: LC, ip: "203.0.113.77" });
  assert.equal(down.status, 200);
  assert.equal((await down.json()).code, code);
  const old = await call("PUT", `/v1/latecheckout/${key}`, { body: { savedAt: Date.now(), code: "LC1:" + code.slice(4) }, origin: LC, ip: "203.0.113.77" });
  assert.equal(old.status, 400);
  const elsewhere = await call("PUT", `/v1/latecheckout/${key}`, { body: { savedAt: Date.now(), code }, ip: "203.0.113.77" });
  assert.notEqual(elsewhere.status, 200);
});

test("Tired Metal's TM1: backup goes up from its own address and comes back (25 Dec 2026)", async () => {
  const TM = "https://tiredmetal.longlight.games";
  const code = "TM1:z" + "Ab9_-".repeat(4) + ".abc1234";
  const key = "TMTM2345TMTM2345";
  const up = await call("PUT", `/v1/tiredmetal/${key}`, { body: { savedAt: Date.now(), code }, origin: TM, ip: "203.0.113.78" });
  assert.equal(up.status, 200);
  const down = await call("GET", `/v1/tiredmetal/${key}`, { origin: TM, ip: "203.0.113.78" });
  assert.equal((await down.json()).code, code);
  const elsewhere = await call("PUT", `/v1/tiredmetal/${key}`, { body: { savedAt: Date.now(), code }, ip: "203.0.113.78" });
  assert.notEqual(elsewhere.status, 200);
});

test("Nosebleed Stakes' NBS1: backup goes up from its own address and comes back (26 Dec 2026)", async () => {
  const NBS = "https://nbs.longlight.games";
  const code = "NBS1:z" + "Ab9_-".repeat(4) + ".abc1234";
  const key = "NBSN2345NBSN2345";
  const up = await call("PUT", `/v1/nbs/${key}`, { body: { savedAt: Date.now(), code }, origin: NBS, ip: "203.0.113.79" });
  assert.equal(up.status, 200);
  const down = await call("GET", `/v1/nbs/${key}`, { origin: NBS, ip: "203.0.113.79" });
  assert.equal((await down.json()).code, code);
  const elsewhere = await call("PUT", `/v1/nbs/${key}`, { body: { savedAt: Date.now(), code }, ip: "203.0.113.79" });
  assert.notEqual(elsewhere.status, 200);
});

test("Doghouse's slots (DOG1: codes joined with $) go up from its own address and come back (17 Dec 2026)", async () => {
  const DH = "https://doghouse.longlight.games";
  const code = "DOG1:z" + "Ab9_-".repeat(4) + ".abc1234$1$DOG1:y" + "Cd8_-".repeat(4) + ".def5678$3";
  const key = "DGHS2345MDGH2345";
  const up = await call("PUT", `/v1/doghouse/${key}`, { body: { savedAt: Date.now(), code }, origin: DH, ip: "203.0.113.78" });
  assert.equal(up.status, 200);
  const down = await call("GET", `/v1/doghouse/${key}`, { origin: DH, ip: "203.0.113.78" });
  assert.equal(down.status, 200);
  assert.equal((await down.json()).code, code);
  const other = await call("PUT", `/v1/doghouse/${key}`, { body: { savedAt: Date.now(), code: "HD1:" + code.slice(5) }, origin: DH, ip: "203.0.113.78" });
  assert.equal(other.status, 400);
  const elsewhere = await call("PUT", `/v1/doghouse/${key}`, { body: { savedAt: Date.now(), code }, ip: "203.0.113.78" });
  assert.notEqual(elsewhere.status, 200);
});

test("Flare Stack (Doghouse until 18 Dec 2026) brings back copies made as Doghouse, and takes FLR1: codes", async () => {
  const FS = "https://flarestack.longlight.games";
  const DH = "https://doghouse.longlight.games";
  const old = "DOG1:z" + "Ab9_-".repeat(4) + ".abc1234$1";
  const key = "FXRS2345MFXR2345";
  const up = await call("PUT", `/v1/doghouse/${key}`, { body: { savedAt: Date.now(), code: old }, origin: DH, ip: "203.0.113.79" });
  assert.equal(up.status, 200);
  // The same cloud code at the new address finds the copy made as Doghouse.
  const down = await call("GET", `/v1/flarestack/${key}`, { origin: FS, ip: "203.0.113.79" });
  assert.equal(down.status, 200);
  assert.equal(down.headers.get("Access-Control-Allow-Origin"), FS);
  assert.equal((await down.json()).code, old);
  // New codes start FLR1:, and the old address can still read them back.
  const fresh = "FLR1:y" + "Cd8_-".repeat(4) + ".def5678$2";
  const up2 = await call("PUT", `/v1/flarestack/${key}`, { body: { savedAt: Date.now(), code: fresh }, origin: FS, ip: "203.0.113.79" });
  assert.equal(up2.status, 200);
  const back = await call("GET", `/v1/doghouse/${key}`, { origin: DH, ip: "203.0.113.79" });
  assert.equal((await back.json()).code, fresh);
  // Another game's code, another site, or a bare prefix are still refused.
  const other = await call("PUT", `/v1/flarestack/${key}`, { body: { savedAt: Date.now(), code: "HD1:" + fresh.slice(5) }, origin: FS, ip: "203.0.113.79" });
  assert.equal(other.status, 400);
  const bare = await call("PUT", `/v1/flarestack/${key}`, { body: { savedAt: Date.now(), code: "FLR1:" }, origin: FS, ip: "203.0.113.79" });
  assert.equal(bare.status, 400);
  const wrong = await call("GET", `/v1/flarestack/${key}`, { origin: "https://hulldown.longlight.games", ip: "203.0.113.79" });
  assert.equal(wrong.status, 403);
});
