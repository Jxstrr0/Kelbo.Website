// Tests for the sky feed Worker (.github/worker/sky.js).
//
// Plain node:test, no packages. The Worker runs here with a pretend fetch
// and a pretend Cloudflare cache, so nothing reaches the real weather sites.
//
// Run: node --test .github/scripts/sky-worker.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import worker, { PARTS } from "../worker/sky.js";

const API = "https://sky.longlight.games/v1/saskatoon";
const SITE = "https://longlight.games";

class FakeCache {
  constructor() { this.store = new Map(); }
  async match(req) { const r = this.store.get(req.url); return r ? r.clone() : undefined; }
  async put(req, res) { this.store.set(req.url, res.clone()); }
}

// A pretend web: every source answers with its own name, unless told to fail.
function fakeWeb({ fail = [] } = {}) {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    const name = Object.keys(PARTS).find((n) => PARTS[n][0] === url);
    if (!name || fail.includes(name)) return new Response("nope", { status: 503 });
    if (name === "kp") return Response.json(Array.from({ length: 100 }, (_, i) => ({ estimated_kp: i % 9 })));
    return Response.json({ from: name });
  };
  return { fetchFn, calls };
}

const ask = (init = {}, deps) => worker.fetch(new Request(API, { headers: { Origin: SITE }, ...init }), {}, { waitUntil() {} }, deps);

test("one answer holds every part, each as its source sent it", async () => {
  const web = fakeWeb();
  const res = await ask({}, { fetch: web.fetchFn, cache: new FakeCache() });
  assert.equal(res.status, 200);
  const body = await res.json();
  for (const name of ["weather", "air", "kpCast", "clouds", "alerts", "iss"]) assert.deepEqual(body[name], { from: name });
  assert.equal(body.kp.length, 30, "the Kp list is cut to its last 30 rows");
  assert.equal(body.kp[29].estimated_kp, 99 % 9);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), SITE);
  assert.match(res.headers.get("Cache-Control"), /max-age=300/);
});

test("a second visit is answered from the cache, without asking the sources", async () => {
  const web = fakeWeb();
  const cache = new FakeCache();
  await ask({}, { fetch: web.fetchFn, cache });
  const first = web.calls.length;
  assert.equal(first, Object.keys(PARTS).length);
  await ask({}, { fetch: web.fetchFn, cache });
  assert.equal(web.calls.length, first);
});

test("a source that fails gives null, and the rest still arrive", async () => {
  const web = fakeWeb({ fail: ["iss", "weather"] });
  const body = await (await ask({}, { fetch: web.fetchFn, cache: new FakeCache() })).json();
  assert.equal(body.iss, null);
  assert.equal(body.weather, null);
  assert.deepEqual(body.air, { from: "air" });
});

test("one source that hangs doesn't hold up the rest, and its late answer is kept", async () => {
  const web = fakeWeb();
  const cache = new FakeCache();
  await ask({}, { fetch: web.fetchFn, cache }); // everything is in the cache...
  cache.store.delete("https://sky.longlight.games/cache/iss"); // ...but the orbit
  let answer;
  const hang = () => new Promise((done) => { answer = () => done(Response.json({ from: "iss" })); });
  const waits = [];
  const ctx = { waitUntil: (p) => waits.push(p) };
  const from = Date.now();
  const res = await worker.fetch(new Request(API, { headers: { Origin: SITE } }), {}, ctx, { fetch: hang, cache });
  assert.ok(Date.now() - from < 4000, "well under the five seconds a source may take");
  const body = await res.json();
  assert.deepEqual(body.weather, { from: "weather" });
  assert.equal(body.iss, null);
  answer();
  await Promise.all(waits);
  const next = await (await ask({}, { fetch: async () => { throw new Error("asked again"); }, cache })).json();
  assert.deepEqual(next.iss, { from: "iss" });
});

test("a failure is not kept, so the next visit tries again", async () => {
  const cache = new FakeCache();
  await ask({}, { fetch: fakeWeb({ fail: ["air"] }).fetchFn, cache });
  const body = await (await ask({}, { fetch: fakeWeb().fetchFn, cache })).json();
  assert.deepEqual(body.air, { from: "air" });
});

test("only GET on /v1/saskatoon; other pages and methods are refused", async () => {
  const deps = { fetch: fakeWeb().fetchFn, cache: null };
  assert.equal((await ask({ method: "POST", body: "x" }, deps)).status, 405);
  const other = await worker.fetch(new Request("https://sky.longlight.games/v1/elsewhere"), {}, {}, deps);
  assert.equal(other.status, 404);
  const pre = await ask({ method: "OPTIONS" }, deps);
  assert.equal(pre.status, 204);
});

test("only the studio site gets the browser's go-ahead", async () => {
  const deps = { fetch: fakeWeb().fetchFn, cache: null };
  const res = await worker.fetch(new Request(API, { headers: { Origin: "https://evil.example" } }), {}, {}, deps);
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), null);
});

// The page reads each part with the same code it used on the source's own
// answer, so the Worker must ask for exactly what main.js asks for. This
// rebuilds main.js's addresses with Saskatoon's numbers and compares.
test("the Worker asks the same addresses as main.js", () => {
  const src = readFileSync(new URL("../../main.js", import.meta.url), "utf8");
  const yxe = src.match(/const YXE = (\{[^}]*\})/);
  assert.ok(yxe, "YXE not found in main.js");
  const YXE = Function(`return (${yxe[1]})`)();
  const box = [YXE.lon - 0.03, YXE.lat - 0.02, YXE.lon + 0.03, YXE.lat + 0.02].map((n) => n.toFixed(3)).join(",");
  const built = [...src.matchAll(/const url = (`[^`]*`(?:\s*\+\s*"[^"]*")*);/g)].map((m) => Function("YXE", "box", `return ${m[1]}`)(YXE, box));
  const literals = [...src.matchAll(/"(https:\/\/(?:services\.swpc\.noaa\.gov|celestrak\.org)\/[^"]+)"/g)].map((m) => m[1]);
  const pageUrls = new Set([...built, ...literals]);
  for (const [name, [url]] of Object.entries(PARTS)) assert.ok(pageUrls.has(url), `${name}: main.js no longer asks for ${url}`);
});
