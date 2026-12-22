// Tests for the game update emails in the contact form Worker
// (.github/worker/contact-form.js, kind=updates and /confirm).
//
// Plain node:test, no packages. The real Worker runs with a pretend
// Turnstile check, a pretend Resend and a pretend daily counter, so nothing
// is emailed and nothing reaches Cloudflare or Resend. Every address below
// is made up (example.com).
//
// Run: node --test .github/scripts/updates-worker.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../worker/contact-form.js", import.meta.url), "utf8");
const IMPORT = 'import { DurableObject } from "cloudflare:workers";';
const patched = src.replace(IMPORT, "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }");
const { default: worker, SendCounter } = await import("data:text/javascript," + encodeURIComponent(patched));

const SITE = "https://longlight.games";
const API = "https://contact.longlight.games/";

// ---- Pretend services ----------------------------------------------------
let calls = [];              // every call to Resend: { method, path, body }
let resendStatus = () => 200; // what Resend answers, per call
globalThis.fetch = async (url, init = {}) => {
  url = String(url);
  if (url.includes("challenges.cloudflare.com")) return Response.json({ success: init.body.get("response") === "good", hostname: "longlight.games" });
  if (url.startsWith("https://api.resend.com/")) {
    const call = { method: init.method, path: url.slice("https://api.resend.com".length), body: init.body ? JSON.parse(init.body) : null, auth: init.headers.Authorization };
    calls.push(call);
    return Response.json({}, { status: resendStatus(call) });
  }
  throw new Error("unexpected fetch " + url);
};

const store = new Map();
const counter = new SendCounter({ storage: { get: async (k) => store.get(k), put: async (k, v) => void store.set(k, structuredClone(v)) } }, {});
const counterStub = { take: (...a) => counter.take(...a), giveBack: (...a) => counter.giveBack(...a) };
const names = [];
const env = (extra = {}) => ({
  TO: "owner@example.com",
  TURNSTILE_SECRET: "t",
  EMAIL: { send: async () => { throw new Error("the contact mail must not be used for updates"); } },
  SENDS: { idFromName: (n) => (names.push(n), n), get: () => counterStub },
  RESEND_KEY: "re_test",
  SIGNUP_SECRET: "a-long-random-test-secret",
  UPDATES_SEGMENT: "seg-123",
  ...extra,
});

async function signUp(fields, { origin = SITE, e = env() } = {}) {
  const body = new URLSearchParams({ kind: "updates", "cf-turnstile-response": "good", ...fields }).toString();
  const res = await worker.fetch(new Request(API, { method: "POST", body, headers: { Origin: origin, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" } }), e);
  return { status: res.status, json: await res.json() };
}
const linkIn = (call) => new URL(call.body.text.match(/https:\/\/contact\.longlight\.games\/confirm\?\S+/)[0]);

// ---- Tests ---------------------------------------------------------------
test("signing up emails a confirm link and adds nobody yet", async () => {
  calls = []; store.clear();
  const r = await signUp({ email: "FAN@example.com" });
  assert.equal(r.status, 200);
  assert.equal(r.json.success, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, "/emails");
  assert.deepEqual(calls[0].body.to, ["fan@example.com"]);
  assert.equal(calls[0].auth, "Bearer re_test");
  assert.equal(linkIn(calls[0]).searchParams.get("e"), "fan@example.com");
  assert.ok(!r.json.message.includes("fan@"), "the answer never repeats the address");
});

test("the confirm link shows a Yes button, and only the button signs up", async () => {
  calls = []; store.clear();
  await signUp({ email: "fan@example.com" });
  const link = linkIn(calls[0]);
  calls = [];
  const get = await worker.fetch(new Request(link.href), env());
  assert.equal(get.status, 200);
  const html = await get.text();
  assert.ok(html.includes("Yes, send me updates"));
  assert.equal(calls.length, 0, "opening the link adds nobody");

  const post = await worker.fetch(new Request(API + "confirm", { method: "POST", body: link.searchParams.toString(), headers: { "Content-Type": "application/x-www-form-urlencoded" } }), env());
  assert.equal(post.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, "/contacts");
  assert.deepEqual(calls[0].body, { email: "fan@example.com", unsubscribed: false, segments: [{ id: "seg-123" }] });
});

test("an address already on Resend is switched back on and put in the segment", async () => {
  calls = []; store.clear();
  await signUp({ email: "back@example.com" });
  const link = linkIn(calls[0]);
  calls = [];
  resendStatus = (c) => (c.path === "/contacts" ? 409 : c.path.includes("/segments/") ? 409 : 200);
  const post = await worker.fetch(new Request(API + "confirm", { method: "POST", body: link.searchParams.toString() }), env());
  resendStatus = () => 200;
  assert.equal(post.status, 200);
  assert.deepEqual(calls.map((c) => c.method + " " + c.path), ["POST /contacts", "PATCH /contacts/back%40example.com", "POST /contacts/back%40example.com/segments/seg-123"]);
});

test("a changed address, a forged signature or an old link signs nobody up", async () => {
  calls = []; store.clear();
  await signUp({ email: "fan@example.com" });
  const link = linkIn(calls[0]);
  calls = [];
  const bad = [
    { ...Object.fromEntries(link.searchParams), e: "someone-else@example.com" },
    { ...Object.fromEntries(link.searchParams), s: "A".repeat(43) },
    { ...Object.fromEntries(link.searchParams), u: String(Math.floor(Date.now() / 1000) - 10) },
  ];
  for (const q of bad) {
    const res = await worker.fetch(new Request(API + "confirm", { method: "POST", body: new URLSearchParams(q).toString() }), env());
    assert.equal(res.status, 400);
  }
  assert.equal(calls.length, 0);
  // A different secret can't check this link either.
  const res = await worker.fetch(new Request(link.href), env({ SIGNUP_SECRET: "another-secret" }));
  assert.equal(res.status, 400);
});

test("refusals: other pages, no human check, bad address, not set up", async () => {
  calls = []; store.clear();
  assert.equal((await signUp({ email: "fan@example.com" }, { origin: "https://ontherecord.longlight.games" })).status, 403);
  assert.equal((await signUp({ email: "fan@example.com", "cf-turnstile-response": "bad" })).status, 403);
  for (const email of ["", "not-an-address", "a@example.com, c@example.com", "a<b>@example.com"]) {
    assert.equal((await signUp({ email })).status, 400, email);
  }
  const off = await signUp({ email: "fan@example.com" }, { e: env({ RESEND_KEY: undefined }) });
  assert.equal(off.status, 503);
  assert.equal(calls.length, 0);
});

test("confirm emails have their own daily cap, and a failed send hands its place back", async () => {
  calls = []; store.clear(); names.length = 0;
  resendStatus = () => 500;
  assert.equal((await signUp({ email: "fan@example.com" })).status, 502);
  resendStatus = () => 200;
  assert.ok(names.every((n) => n === "updates"), "uses the updates counter, not the contact form's");
  for (let i = 0; i < 40; i++) assert.equal((await signUp({ email: `f${i}@example.com` })).status, 200);
  assert.equal((await signUp({ email: "late@example.com" })).status, 429);
});

test("the key also works saved as resend_key (small letters)", async () => {
  calls = []; store.clear();
  const r = await signUp({ email: "fan@example.com" }, { e: env({ RESEND_KEY: undefined, resend_key: "re_lower" }) });
  assert.equal(r.status, 200);
  assert.equal(calls[0].auth, "Bearer re_lower");
});

test("one address gets at most two confirm emails a day, and the box doesn't say so", async () => {
  calls = []; store.clear();
  const answers = [];
  for (const email of ["one@example.com", "one@example.com", "ONE@example.com", "one+again@example.com"]) answers.push(await signUp({ email }));
  assert.equal(calls.length, 2);
  for (const r of answers) assert.deepEqual(r, answers[0]);
  await signUp({ email: "two@example.com" });
  assert.equal(calls.length, 3, "someone else still gets theirs");
  assert.ok(!JSON.stringify([...store.values()]).includes("example.com"), "the count keeps no address");
});

test("a failed send gives that address its place back", async () => {
  calls = []; store.clear();
  resendStatus = () => 500;
  await signUp({ email: "one@example.com" });
  await signUp({ email: "one@example.com" });
  resendStatus = () => 200;
  calls = [];
  await signUp({ email: "one@example.com" });
  assert.equal(calls.length, 1);
});
