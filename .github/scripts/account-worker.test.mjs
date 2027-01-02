// Tests for the account Worker (.github/worker/account.js): tips, sign-in
// links, the Supporter checkout, Stripe's webhook and /api/me.
//
// Plain node:test, no packages. The Worker runs here as it does in
// Cloudflare, with two stand-ins: a real SQLite database in memory in place
// of D1 (so the SQL itself is tested), and a pretend Stripe, Resend and
// Turnstile in place of the internet. No real key, email or payment is
// involved; the keys below are made-up test shapes.
//
// Run: node --test .github/scripts/account-worker.test.mjs

import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHmac } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import worker from "../worker/account.js";

const SCHEMA = readFileSync(new URL("../worker/account-schema.sql", import.meta.url), "utf8");
const API = "https://account.longlight.games";
const SITE = "https://longlight.games";
const GAME = "https://scrapline.longlight.games";
const HOOK_SECRET = "whsec_" + "test-only-not-a-real-secret";

// ---- D1 stand-in ------------------------------------------------------
class Statement {
  constructor(db, sql, args) { this.db = db; this.sql = sql; this.args = args || []; }
  bind(...args) { return new Statement(this.db, this.sql, args); }
  async first() { return this.db.prepare(this.sql).get(...this.args) ?? null; }
  async run() { const r = this.db.prepare(this.sql).run(...this.args); return { success: true, meta: { changes: Number(r.changes) } }; }
  async all() { return { results: this.db.prepare(this.sql).all(...this.args) }; }
}
class FakeD1 {
  constructor() { this.db = new DatabaseSync(":memory:"); this.db.exec(SCHEMA); }
  prepare(sql) { return new Statement(this.db, sql); }
  async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; }
  rows(sql, ...args) { return this.db.prepare(sql).all(...args); }
}

// ---- The pretend internet ---------------------------------------------
let env, net;
const realFetch = globalThis.fetch;
beforeEach(() => {
  net = { subMore: {}, subs: {}, calls: [], emails: [], subStatus: "active", checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test_1", stripeDown: false, mailDown: false, human: { success: true, hostname: "longlight.games" } };
  env = {
    DB: new FakeD1(),
    STRIPE_KEY: "rk_test_" + "madeUpForTests",
    STRIPE_WEBHOOK_SECRET: HOOK_SECRET,
    RESEND_API_KEY: "re_" + "madeUpForTests",
  };
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url);
    const body = typeof init.body === "string" ? init.body : init.body ? init.body.toString() : "";
    const call = { host: url.host, path: url.pathname, method: init.method || "GET", query: url.searchParams, form: new URLSearchParams(body), body, headers: init.headers || {} };
    net.calls.push(call);
    if (net.hangs === url.host) return new Promise((_, no) => init.signal && init.signal.addEventListener("abort", () => no(init.signal.reason)));
    const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
    if (url.host === "api.stripe.com") {
      if (net.stripeDown) return json({ error: { type: "api_error", message: "Something about someone@example.com" } }, 500);
      if (url.pathname === "/v1/prices") return json({ data: [
        { id: "price_once", lookup_key: "supporter_once", type: "one_time", currency: "cad", unit_amount: 1500 },
        { id: "price_month", lookup_key: "supporter_monthly", type: "recurring", recurring: { interval: "month" }, currency: "cad", unit_amount: 300 },
      ] });
      if (url.pathname === "/v1/customers") return json({ id: "cus_1" });
      if (url.pathname === "/v1/checkout/sessions") return json({ id: "cs_test_1", url: net.checkoutUrl });
      if (url.pathname === "/v1/billing_portal/sessions") return json({ url: "https://billing.stripe.com/p/session/test_1" });
      if (url.pathname.startsWith("/v1/subscriptions/")) return json({ id: url.pathname.split("/").pop(), status: net.subs[url.pathname.split("/").pop()] || net.subStatus, ...net.subMore });
      return json({ error: { type: "invalid_request_error" } }, 404);
    }
    if (url.host === "api.resend.com") {
      if (net.mailDown) return json({ message: "no" }, 500);
      const mail = JSON.parse(body);
      net.emails.push(mail);
      return json({ id: "email_1" });
    }
    if (url.host === "challenges.cloudflare.com") return json(net.human);
    throw new Error("Unexpected request to " + url.host);
  };
});
test.after(() => { globalThis.fetch = realFetch; });

// ---- Helpers ----------------------------------------------------------
const ctx = { waitUntil() {} };
let ipCount = 0;
function call(path, { method = "GET", origin = SITE, body, cookie, ip, type = "application/json", headers = {} } = {}) {
  const h = { ...headers };
  if (origin) h.Origin = origin;
  if (cookie) h.Cookie = cookie;
  h["CF-Connecting-IP"] = ip || "203.0.113." + (ipCount++ % 250);
  const init = { method, headers: h };
  if (body !== undefined) { init.body = typeof body === "string" ? body : JSON.stringify(body); if (type) h["Content-Type"] = type; }
  return worker.fetch(new Request(API + path, init), env, ctx);
}
const post = (path, body, more) => call(path, { method: "POST", body, ...more });
const codeIn = (mail) => (mail.text.match(/#t=([A-Za-z0-9_-]{43})/) || [])[1];
// Sign in as an address and hand back the cookie to send from then on.
async function signIn(email = "player@example.com") {
  const asked = await post("/api/login", { email });
  assert.equal(asked.status, 200);
  const code = codeIn(net.emails.at(-1));
  const res = await post("/api/login/verify", { token: code });
  assert.equal(res.status, 200);
  const set = res.headers.get("Set-Cookie");
  return { cookie: set.split(";")[0], set, code };
}
// A message signed the way Stripe signs them.
function hook(event, { secret = HOOK_SECRET, at = Math.floor(Date.now() / 1000) } = {}) {
  const raw = JSON.stringify({ livemode: false, ...event });
  const sig = createHmac("sha256", secret).update(`${at}.${raw}`).digest("hex");
  return worker.fetch(new Request(API + "/stripe/webhook", { method: "POST", body: raw, headers: { "Stripe-Signature": `t=${at},v1=${sig}` } }), env, ctx);
}
const user = (email = "player@example.com") => env.DB.rows("SELECT * FROM users WHERE email = ?", email)[0];
const me = async (cookie, origin = SITE) => (await call("/api/me", { cookie, origin })).json();
// Sign in, start a checkout (which makes the Stripe customer), and return the cookie.
async function signedInWithCustomer(kind = "once") {
  const s = await signIn();
  const res = await post("/api/checkout", { kind }, { cookie: s.cookie });
  assert.equal(res.status, 200);
  return s;
}
const paidOnce = (id = "evt_1", pi = "pi_1") => ({ id, type: "checkout.session.completed", data: { object: { id: "cs_1", mode: "payment", payment_status: "paid", customer: "cus_1", payment_intent: pi, metadata: { kind: "supporter_once" } } } });
const paidMonthly = (id = "evt_2", sub = "sub_1") => ({ id, type: "checkout.session.completed", data: { object: { id: "cs_2", mode: "subscription", payment_status: "paid", customer: "cus_1", subscription: sub, metadata: { kind: "supporter_monthly" } } } });

// ---- Config -----------------------------------------------------------
test("config says test mode, the tip limits and the prices, and nothing secret", async () => {
  const res = await call("/api/config");
  const data = await res.json();
  assert.equal(data.mode, "test");
  assert.deepEqual(data.tip, { currency: "cad", min: 200, max: 50000, suggested: [300, 500, 1000] });
  assert.deepEqual(data.prices, { once: { amount: 1500, currency: "cad" }, monthly: { amount: 300, currency: "cad" } });
  const text = JSON.stringify(data);
  assert.ok(!/rk_|sk_|whsec_|re_|price_/.test(text), "no key or Stripe id in the answer");
});

test("config says live only with a live key, and off with none", async () => {
  env.STRIPE_KEY = "rk_live_" + "madeUpForTests";
  assert.equal((await (await call("/api/config")).json()).mode, "live");
  env.STRIPE_KEY = "";
  assert.equal((await (await call("/api/config")).json()).mode, "off");
  env.STRIPE_KEY = "pk_test_" + "aPublishableKeyIsNotEnough";
  assert.equal((await (await call("/api/config")).json()).mode, "off");
});

// ---- Tips -------------------------------------------------------------
test("a tip gives a Stripe Checkout address for that amount in CAD", async () => {
  const res = await post("/api/tip", { amount: 500 });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).url, "https://checkout.stripe.com/c/pay/cs_test_1");
  const sent = net.calls.find((c) => c.path === "/v1/checkout/sessions").form;
  assert.equal(sent.get("mode"), "payment");
  assert.equal(sent.get("line_items[0][price_data][unit_amount]"), "500");
  assert.equal(sent.get("line_items[0][price_data][currency]"), "cad");
  assert.equal(sent.get("success_url"), "https://longlight.games/thanks.html?pay=test&for=tip");
  assert.equal(sent.get("cancel_url"), "https://longlight.games/support.html?pay=test");
  assert.equal(sent.get("customer"), null, "a tip needs no account");
  assert.ok(![...sent.keys()].some((k) => k.startsWith("payment_method_types")), "payment methods are left to Stripe");
});

test("a tip outside C$2 to C$500, or not a whole number of cents, is refused", async () => {
  for (const amount of [199, 50001, 0, -500, 5.5, "500", null, 1e9]) {
    const res = await post("/api/tip", { amount });
    assert.equal(res.status, 400, `amount ${amount}`);
  }
  assert.equal(net.calls.filter((c) => c.path === "/v1/checkout/sessions").length, 0);
});

test("posts only work from longlight.games, as JSON", async () => {
  assert.equal((await post("/api/tip", { amount: 500 }, { origin: "https://example.com" })).status, 403);
  assert.equal((await post("/api/tip", { amount: 500 }, { origin: GAME })).status, 403, "a game page can't start a payment");
  assert.equal((await post("/api/tip", { amount: 500 }, { origin: "" })).status, 403);
  assert.equal((await post("/api/tip", "amount=500", { type: "application/x-www-form-urlencoded" })).status, 400);
  assert.equal((await post("/api/tip", "x".repeat(5000))).status, 400, "an oversized upload is refused");
});

test("an address from Stripe that isn't Stripe's checkout is never passed on", async () => {
  net.checkoutUrl = "https://checkout.stripe.com.example.net/pay";
  const res = await post("/api/tip", { amount: 500 });
  assert.equal(res.status, 500);
  assert.equal((await res.json()).url, undefined);
});

test("too many tip checkouts from one address are slowed down", async () => {
  let last;
  for (let i = 0; i < 21; i++) last = await post("/api/tip", { amount: 300 }, { ip: "198.51.100.7" });
  assert.equal(last.status, 429);
});

// ---- Sign-in ----------------------------------------------------------
test("signing in: the link is emailed, works once, and sets a locked-down cookie", async () => {
  const { set, code } = await signIn("  PLAYER@example.com ");
  const mail = net.emails[0];
  assert.deepEqual(mail.to, ["player@example.com"], "the address is tidied to lower case");
  assert.ok(mail.text.includes("https://longlight.games/account.html?pay=test#t=" + code));
  assert.ok(mail.html.includes("#t=" + code));
  assert.match(set, /^__Host-ll_session=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=7776000$/);
  // Used once: a second try with the same link fails.
  assert.equal((await post("/api/login/verify", { token: code })).status, 400);
  assert.equal(env.DB.rows("SELECT * FROM users").length, 1);
});

test("the database never holds a sign-in code or cookie, only fingerprints", async () => {
  const { set, code } = await signIn();
  const cookieCode = set.split(";")[0].split("=")[1];
  const dump = JSON.stringify([env.DB.rows("SELECT * FROM login_tokens"), env.DB.rows("SELECT * FROM sessions"), env.DB.rows("SELECT * FROM throttle")]);
  assert.ok(!dump.includes(code));
  assert.ok(!dump.includes(cookieCode));
  assert.ok(!dump.includes("203.0.113."), "no visitor address is stored");
});

test("a link that has run out, or isn't the right shape, doesn't sign anyone in", async () => {
  await post("/api/login", { email: "player@example.com" });
  const code = codeIn(net.emails[0]);
  env.DB.db.exec("UPDATE login_tokens SET expires_at = 1");
  assert.equal((await post("/api/login/verify", { token: code })).status, 400);
  for (const token of ["", "short", "a".repeat(44), { $ne: "" }, "' OR 1=1 --"]) assert.equal((await post("/api/login/verify", { token })).status, 400);
  assert.equal(env.DB.rows("SELECT * FROM sessions").length, 0);
});

test("things that aren't one plain email address are refused, and nothing is sent", async () => {
  for (const email of ["", "nope", "a@b", "a b@example.com", "a@example.com, b@example.com", "a@example.com\nBcc: x@example.com", "<a@example.com>", "a@exa_mple.com", "x".repeat(201) + "@example.com", { a: 1 }]) {
    assert.equal((await post("/api/login", { email })).status, 400, JSON.stringify(email));
  }
  assert.equal(net.emails.length, 0);
});

test("sign-in emails are limited per email address, per visitor and per day", async () => {
  for (let i = 0; i < 3; i++) assert.equal((await post("/api/login", { email: "one@example.com" })).status, 200);
  assert.equal((await post("/api/login", { email: "one@example.com" })).status, 429, "4th to one address in 15 minutes");
  for (let i = 0; i < 10; i++) await post("/api/login", { email: `p${i}@example.com` }, { ip: "198.51.100.9" });
  assert.equal((await post("/api/login", { email: "p10@example.com" }, { ip: "198.51.100.9" })).status, 429, "11th from one visitor in an hour");
  env.DAILY_EMAILS = "15";
  const before = net.emails.length;
  let last;
  for (let i = 0; i < 6; i++) last = await post("/api/login", { email: `q${i}@example.com` });
  assert.equal(last.status, 429, "the day's cap");
  assert.ok(net.emails.length - before < 6);
});

test("one home on IPv6 counts as one visitor, and one inbox as one address", async () => {
  const ask = (i, email, home = "2001:db8:1:2") => post("/api/login", { email }, { ip: `${home}::${i + 1}` });
  for (let i = 0; i < 10; i++) assert.equal((await ask(i, `v${i}@example.com`)).status, 200);
  assert.equal((await ask(10, "v10@example.com")).status, 429);
  assert.equal((await ask(11, "v11@example.com", "2001:db8:1:3")).status, 200, "the house next door");
  const before = net.emails.length;
  for (const tag of ["", "+a", "+b"]) assert.equal((await post("/api/login", { email: `me${tag}@example.com` })).status, 200);
  assert.deepEqual(net.emails.slice(before).map((m) => m.to[0]), ["me@example.com", "me+a@example.com", "me+b@example.com"], "sent to the address as typed");
  assert.equal((await post("/api/login", { email: "me+c@example.com" })).status, 429);
});

test("strangers using up the day's sign-in emails can't lock out an existing account (red-team round, 9 Dec 2026)", async () => {
  await signIn("owner@example.com"); // two accounts that already exist (each used one new-address email)
  await signIn("friend@example.com");
  env.DAILY_EMAILS = "8"; // 3 kept for existing accounts, 5 for new addresses
  let sent = 0;
  for (let i = 0; i < 20; i++) if ((await post("/api/login", { email: `stranger${i}@example.com` }, { ip: `10.1.0.${i}` })).status === 200) sent++;
  assert.equal(sent, 3, "new addresses get only what is left of their share");
  for (let i = 0; i < 2; i++) assert.equal((await post("/api/login", { email: "owner@example.com" }, { ip: `192.0.2.${i}` })).status, 200, "the account's own sign-in still goes out");
  assert.equal((await post("/api/login", { email: "friend@example.com" }, { ip: "192.0.2.5" })).status, 200);
  assert.equal((await post("/api/login", { email: "friend@example.com" }, { ip: "192.0.2.6" })).status, 429, "and the day's cap still holds");
});

test("if the email can't be sent, the person is told and the link is thrown away", async () => {
  net.mailDown = true;
  const res = await post("/api/login", { email: "player@example.com" });
  assert.equal(res.status, 502);
  assert.equal(env.DB.rows("SELECT * FROM login_tokens").length, 0);
});

test("an outage at the email service doesn't use up the day's sign-in emails", async () => {
  await signIn("old@example.com");
  net.mailDown = true;
  for (let i = 0; i < 90; i++) assert.equal((await post("/api/login", { email: `p${i}@example.com` })).status, 502);
  for (let i = 0; i < 5; i++) assert.equal((await post("/api/login", { email: "old@example.com" })).status, 502);
  net.mailDown = false;
  assert.equal((await post("/api/login", { email: "new@example.com" })).status, 200);
  assert.equal((await post("/api/login", { email: "old@example.com" })).status, 200);
});

test("Resend sends the email when its key is set, even with Cloudflare's test-only binding there", async () => {
  const sent = [];
  env.EMAIL = { async send(m) { sent.push(m); } };
  assert.equal((await post("/api/login", { email: "player@example.com" })).status, 200);
  assert.equal(net.emails.length, 1);
  assert.deepEqual(net.emails[0].to, ["player@example.com"]);
  assert.equal(sent.length, 0);
  // Without Resend's key, the binding is the fallback.
  delete env.RESEND_API_KEY;
  assert.equal((await post("/api/login", { email: "other@example.com" })).status, 200);
  assert.equal(sent.length, 1);
  assert.equal(net.emails.length, 1);
});

test("with the I'm-human check switched on, sign-in needs a pass from the site's own page", async () => {
  env.TURNSTILE_SECRET = "made-up";
  assert.equal((await post("/api/login", { email: "player@example.com" })).status, 403, "no pass");
  net.human = { success: false };
  assert.equal((await post("/api/login", { email: "player@example.com", check: "tok" })).status, 403, "failed pass");
  net.human = { success: true, hostname: "example.com" };
  assert.equal((await post("/api/login", { email: "player@example.com", check: "tok" })).status, 403, "a pass from another site");
  net.human = { success: true, hostname: "longlight.games" };
  assert.equal((await post("/api/login", { email: "player@example.com", check: "tok" })).status, 200);
});

// ---- /api/me ----------------------------------------------------------
test("the site sees who is signed in; a game only gets yes or no", async () => {
  const { cookie } = await signIn();
  assert.deepEqual(await me(cookie), { ok: true, mode: "test", signedIn: true, supporter: false, email: "player@example.com", once: false, monthly: false, gifted: false, billing: false });
  const game = await call("/api/me", { cookie, origin: GAME });
  assert.deepEqual(await game.json(), { ok: true, signedIn: true, supporter: false });
  assert.equal(game.headers.get("Access-Control-Allow-Origin"), GAME);
  assert.equal(game.headers.get("Access-Control-Allow-Credentials"), "true");
  assert.equal(game.headers.get("Cache-Control"), "no-store");
});

test("without a sign-in, or from a stranger's site, /api/me gives nothing away", async () => {
  assert.deepEqual(await me(""), { ok: true, mode: "test", signedIn: false, supporter: false });
  assert.deepEqual(await me("__Host-ll_session=" + "a".repeat(43)), { ok: true, mode: "test", signedIn: false, supporter: false });
  const { cookie } = await signIn();
  const res = await call("/api/me", { cookie, origin: "https://example.com" });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), null, "a stranger's page can't read the answer");
  assert.equal((await res.json()).email, undefined);
});

test("a sign-in that hasn't been used for a day is topped up; an ended one stops working", async () => {
  const { cookie } = await signIn();
  assert.equal((await call("/api/me", { cookie })).headers.get("Set-Cookie"), null, "fresh: nothing to top up");
  env.DB.db.exec(`UPDATE sessions SET refreshed_at = ${Date.now() - 2 * 86400000}`);
  assert.match((await call("/api/me", { cookie })).headers.get("Set-Cookie"), /Max-Age=7776000/);
  env.DB.db.exec("UPDATE sessions SET expires_at = 1");
  assert.equal((await me(cookie)).signedIn, false);
});

test("the answer to a browser's permission check names only our own pages", async () => {
  const site = await call("/api/login", { method: "OPTIONS" });
  assert.equal(site.status, 204);
  assert.equal(site.headers.get("Access-Control-Allow-Methods"), "GET, POST");
  assert.equal((await call("/api/me", { method: "OPTIONS", origin: GAME })).headers.get("Access-Control-Allow-Methods"), "GET");
  assert.equal((await call("/api/me", { method: "OPTIONS", origin: "https://example.com" })).status, 403);
});

// ---- Supporter checkout -----------------------------------------------
test("Supporter checkout needs a sign-in", async () => {
  assert.equal((await post("/api/checkout", { kind: "once" })).status, 401);
  assert.equal((await post("/api/portal", {})).status, 401);
  assert.equal((await post("/api/account/delete", {})).status, 401);
});

test("the one-time Supporter checkout is tied to the signed-in account", async () => {
  const { cookie } = await signIn();
  const res = await post("/api/checkout", { kind: "once" }, { cookie });
  assert.equal((await res.json()).url, "https://checkout.stripe.com/c/pay/cs_test_1");
  const made = net.calls.find((c) => c.path === "/v1/customers").form;
  assert.equal(made.get("email"), "player@example.com");
  const sent = net.calls.find((c) => c.path === "/v1/checkout/sessions").form;
  assert.equal(sent.get("mode"), "payment");
  assert.equal(sent.get("customer"), "cus_1");
  assert.equal(sent.get("line_items[0][price]"), "price_once");
  assert.equal(sent.get("metadata[kind]"), "supporter_once");
  assert.equal(sent.get("client_reference_id"), user().id);
  assert.equal(sent.get("success_url"), "https://longlight.games/thanks.html?pay=test&for=supporter");
  // A second checkout reuses the same Stripe customer.
  await post("/api/checkout", { kind: "monthly" }, { cookie });
  assert.equal(net.calls.filter((c) => c.path === "/v1/customers").length, 1);
  const monthly = net.calls.filter((c) => c.path === "/v1/checkout/sessions")[1].form;
  assert.equal(monthly.get("mode"), "subscription");
  assert.equal(monthly.get("line_items[0][price]"), "price_month");
  assert.equal(monthly.get("subscription_data[metadata][kind]"), "supporter_monthly");
});

test("every checkout is in Canadian dollars only, and never leans on the Stripe account's defaults", async () => {
  // Found in the first sandbox test (8 Dec 2026): the account had Managed
  // Payments on by default, and Stripe refused the tip and the Supporter
  // checkout until each one said no to it.
  const { cookie } = await signIn();
  await post("/api/tip", { amount: 500 });
  await post("/api/checkout", { kind: "once" }, { cookie });
  await post("/api/checkout", { kind: "monthly" }, { cookie });
  const made = net.calls.filter((c) => c.path === "/v1/checkout/sessions");
  assert.equal(made.length, 3);
  for (const c of made) {
    assert.equal(c.form.get("managed_payments[enabled]"), "false");
    assert.equal(c.form.get("adaptive_pricing[enabled]"), "false", "the checkout shows CA$, as the site does");
  }
});

test("the thank-you page alone never makes anyone a Supporter", async () => {
  const { cookie } = await signedInWithCustomer();
  assert.equal((await me(cookie)).supporter, false, "checkout started, nothing paid");
});

test("an unknown kind, or buying what you already have, is refused", async () => {
  const { cookie } = await signedInWithCustomer();
  assert.equal((await post("/api/checkout", { kind: "yearly" }, { cookie })).status, 400);
  await hook(paidOnce());
  assert.equal((await post("/api/checkout", { kind: "once" }, { cookie })).status, 409);
});

// ---- The webhook ------------------------------------------------------
test("a paid one-time checkout switches Supporter on, for the site and the games", async () => {
  const { cookie } = await signedInWithCustomer();
  assert.equal((await hook(paidOnce())).status, 200);
  const mine = await me(cookie);
  assert.equal(mine.supporter, true);
  assert.equal(mine.once, true);
  assert.equal(mine.monthly, false);
  assert.deepEqual(await me(cookie, GAME), { ok: true, signedIn: true, supporter: true });
});

test("a message that isn't signed by Stripe changes nothing", async () => {
  const { cookie } = await signedInWithCustomer();
  assert.equal((await hook(paidOnce(), { secret: "whsec_" + "someone-elses" })).status, 400, "wrong secret");
  assert.equal((await hook(paidOnce(), { at: Math.floor(Date.now() / 1000) - 3600 })).status, 400, "an hour old (a replay)");
  const bare = await worker.fetch(new Request(API + "/stripe/webhook", { method: "POST", body: JSON.stringify(paidOnce()) }), env, ctx);
  assert.equal(bare.status, 400, "no signature at all");
  const junk = await worker.fetch(new Request(API + "/stripe/webhook", { method: "POST", body: JSON.stringify(paidOnce()), headers: { "Stripe-Signature": "t=abc,v1=00" } }), env, ctx);
  assert.equal(junk.status, 400);
  assert.equal((await me(cookie)).supporter, false);
});

test("a live message is refused by a test Worker, and a test message by a live one", async () => {
  const { cookie } = await signedInWithCustomer();
  assert.equal((await hook({ ...paidOnce(), livemode: true })).status, 400);
  assert.equal((await me(cookie)).supporter, false);
  env.STRIPE_KEY = "rk_live_" + "madeUpForTests";
  assert.equal((await hook({ ...paidOnce(), livemode: false })).status, 400);
});

test("a checkout that hasn't been paid yet waits; a tip never makes a Supporter", async () => {
  const { cookie } = await signedInWithCustomer();
  const unpaid = paidOnce("evt_u");
  unpaid.data.object.payment_status = "unpaid";
  await hook(unpaid);
  const tip = paidOnce("evt_t");
  tip.data.object.metadata = { kind: "tip" };
  await hook(tip);
  assert.equal((await me(cookie)).supporter, false);
  const cleared = paidOnce("evt_c");
  cleared.type = "checkout.session.async_payment_succeeded";
  await hook(cleared);
  assert.equal((await me(cookie)).supporter, true);
});

test("a full refund or a bank dispute undoes a one-time Supporter; a part refund doesn't", async () => {
  const { cookie } = await signedInWithCustomer();
  await hook(paidOnce());
  await hook({ id: "evt_r1", type: "charge.refunded", data: { object: { id: "ch_1", payment_intent: "pi_1", refunded: false, amount_refunded: 500 } } });
  assert.equal((await me(cookie)).supporter, true, "part refund");
  await hook({ id: "evt_r2", type: "charge.refunded", data: { object: { id: "ch_1", payment_intent: "pi_other", refunded: true } } });
  assert.equal((await me(cookie)).supporter, true, "somebody else's refund");
  await hook({ id: "evt_r3", type: "charge.refunded", data: { object: { id: "ch_1", payment_intent: "pi_1", refunded: true } } });
  assert.equal((await me(cookie)).supporter, false, "full refund");
  await hook(paidOnce("evt_again", "pi_2"));
  assert.equal((await me(cookie)).supporter, true, "bought again");
  await hook({ id: "evt_d", type: "charge.dispute.created", data: { object: { id: "dp_1", payment_intent: "pi_2" } } });
  assert.equal((await me(cookie)).supporter, false, "dispute");
});

test("monthly: on when paid, off when Stripe says the subscription has ended", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidMonthly());
  assert.equal((await me(cookie)).monthly, true);
  // Stripe is still retrying a failed card: the perks stay for now.
  net.subStatus = "past_due";
  await hook({ id: "evt_s1", type: "customer.subscription.updated", data: { object: { id: "sub_1" } } });
  assert.equal((await me(cookie)).supporter, true);
  // The message says "deleted", and Stripe confirms it has ended.
  net.subStatus = "canceled";
  await hook({ id: "evt_s2", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
  assert.equal((await me(cookie)).supporter, false);
});

test("the account page learns when monthly support renews, or ends once cancelled; games don't", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidMonthly());
  const NEXT = Date.UTC(2027, 0, 8) / 1000; // Stripe counts in seconds
  // Newer Stripe versions keep the period's end on the subscription's item.
  net.subMore = { items: { data: [{ current_period_end: NEXT }] }, cancel_at_period_end: false, cancel_at: null };
  let mine = await me(cookie);
  assert.equal(mine.monthlyRenews, NEXT);
  assert.equal(mine.monthlyEnds, undefined);
  // Cancelled in Stripe's page: it runs to the end of the month, then stops.
  net.subMore = { items: { data: [{ current_period_end: NEXT }] }, cancel_at_period_end: true };
  mine = await me(cookie);
  assert.equal(mine.monthlyEnds, NEXT);
  assert.equal(mine.monthlyRenews, undefined);
  // A game only ever gets yes or no.
  const game = await me(cookie, GAME);
  assert.deepEqual(Object.keys(game).sort(), ["ok", "signedIn", "supporter"]);
  // If Stripe can't be reached, the page still loads, just without a date.
  net.stripeDown = true;
  mine = await me(cookie);
  assert.equal(mine.supporter, true);
  assert.equal(mine.monthlyRenews, undefined);
});

test("a service that never answers doesn't hold up the page for ever", { timeout: 5000 }, async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidMonthly());
  const wait = AbortSignal.timeout;
  AbortSignal.timeout = () => { const c = new AbortController(); setTimeout(() => c.abort(new Error("slow")), 5); return c.signal; }; // the real waits, in a hurry
  try {
    net.hangs = "api.stripe.com";
    const mine = await me(cookie);
    assert.equal(mine.supporter, true);
    assert.equal(mine.monthlyRenews, undefined);
    env.STRIPE_KEY = "rk_live_" + "madeUpForTests"; // so the prices aren't the remembered ones
    const config = await call("/api/config");
    assert.equal(config.status, 200);
    assert.deepEqual((await config.json()).prices, { once: null, monthly: null });
    assert.equal((await post("/api/tip", { amount: 500 })).status, 500);
    env.TURNSTILE_SECRET = "made-up";
    net.hangs = "challenges.cloudflare.com";
    assert.equal((await post("/api/login", { email: "player@example.com", check: "tok" })).status, 403);
  } finally { AbortSignal.timeout = wait; }
});

test("a gifted Supporter stays one: no refund, dispute or ended subscription changes it", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  env.DB.db.prepare("UPDATE users SET gifted = 1 WHERE email = ?").run("player@example.com");
  let mine = await me(cookie);
  assert.equal(mine.supporter, true);
  assert.equal(mine.gifted, true);
  assert.deepEqual(await me(cookie, GAME), { ok: true, signedIn: true, supporter: true });
  // Nothing more to buy.
  assert.equal((await post("/api/checkout", { kind: "once" }, { cookie })).status, 409);
  assert.equal((await post("/api/checkout", { kind: "monthly" }, { cookie })).status, 409);
  // Paying and then taking it all back leaves the gift alone.
  await hook(paidOnce());
  await hook(paidMonthly());
  await hook({ id: "evt_g1", type: "charge.refunded", data: { object: { id: "ch_1", payment_intent: "pi_1", refunded: true } } });
  await hook({ id: "evt_g2", type: "charge.dispute.created", data: { object: { id: "dp_1", payment_intent: "pi_1" } } });
  net.subStatus = "canceled";
  await hook({ id: "evt_g3", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
  mine = await me(cookie);
  assert.equal(mine.supporter, true);
  assert.equal(mine.once, false);
  assert.equal(mine.monthly, false);
  assert.equal(user().gifted, 1);
});

test("an old 'ended' message can't switch off a newer subscription, or a one-time purchase", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidOnce());
  await hook(paidMonthly());
  net.subStatus = "canceled";
  await hook({ id: "evt_old", type: "customer.subscription.deleted", data: { object: { id: "sub_older" } } });
  assert.equal((await me(cookie)).monthly, true, "a different subscription's ending is ignored");
  await hook({ id: "evt_end", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
  const mine = await me(cookie);
  assert.equal(mine.monthly, false);
  assert.equal(mine.supporter, true, "the one-time purchase still counts");
});

test("a paid message that arrives after the refund or the ending doesn't switch Supporter back on", async () => {
  const { cookie } = await signedInWithCustomer();
  await hook({ id: "evt_r", type: "charge.refunded", data: { object: { payment_intent: "pi_1", refunded: true } } });
  await hook(paidOnce("evt_late"));
  assert.equal((await me(cookie)).supporter, false);
  net.subs.sub_1 = "canceled";
  await hook({ id: "evt_e", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
  await hook(paidMonthly("evt_late2"));
  assert.equal((await me(cookie)).supporter, false);
  // Nothing is stuck: they can buy again.
  assert.equal((await post("/api/checkout", { kind: "monthly" }, { cookie })).status, 200);
  await hook(paidMonthly("evt_new", "sub_2"));
  assert.equal((await me(cookie)).monthly, true);
});

const refund = (id, pi) => hook({ id, type: "charge.refunded", data: { object: { payment_intent: pi, refunded: true } } });
test("paid once twice by accident: refunding either one leaves the other counting", async () => {
  for (const [first, second] of [["pi_2", "pi_1"], ["pi_1", "pi_2"]]) {
    env.DB = new FakeD1();
    const { cookie } = await signedInWithCustomer();
    await hook(paidOnce("evt_a", "pi_1"));
    await hook(paidOnce("evt_b", "pi_2"));
    await refund("evt_c", first);
    assert.equal((await me(cookie)).once, true, `${first} refunded`);
    await refund("evt_d", second);
    assert.equal((await me(cookie)).once, false, "both refunded");
  }
});

test("subscribed twice by accident: ending either one leaves the other counting", async () => {
  const end = (id, sub) => { net.subs[sub] = "canceled"; return hook({ id, type: "customer.subscription.deleted", data: { object: { id: sub } } }); };
  for (const [first, second] of [["sub_2", "sub_1"], ["sub_1", "sub_2"]]) {
    env.DB = new FakeD1();
    net.subs = {};
    const { cookie } = await signedInWithCustomer("monthly");
    await hook(paidMonthly("evt_a", "sub_1"));
    await hook(paidMonthly("evt_b", "sub_2"));
    await end("evt_c", first);
    assert.equal((await me(cookie)).monthly, true, `${first} ended`);
    assert.equal(user().sub_id, second);
    await end("evt_d", second);
    assert.equal((await me(cookie)).monthly, false, "both ended");
    assert.equal(env.DB.rows("SELECT * FROM stripe_events WHERE id LIKE 'spare:%'").length, 0);
  }
});

// Security round, 1 Jan 2027: Stripe can send two messages at the same moment.
// `meanwhile` runs the second one in the middle of the first: right after the
// first database answer whose SQL matches, or right after Stripe's answer
// about one subscription.
function meanwhile(where, other) {
  let done = false;
  const once = async (value) => { if (!done) { done = true; await other(); } return value; };
  if (typeof where === "string") {
    const real = globalThis.fetch;
    globalThis.fetch = async (url, init) => { const res = await real(url, init); return String(url).endsWith("/subscriptions/" + where) ? once(res) : res; };
  } else {
    const real = env.DB.prepare.bind(env.DB);
    env.DB.prepare = (sql) => {
      const made = real(sql);
      if (!where.test(sql)) return made;
      const { bind } = made;
      made.bind = (...args) => {
        const st = bind.apply(made, args);
        for (const how of ["first", "all"]) { const run = st[how].bind(st); st[how] = async () => once(await run()); }
        return st;
      };
      return made;
    };
  }
  return async () => { await once(); };
}
test("paid twice and both refunded at the same moment: nothing is left switched on", async () => {
  const { cookie } = await signedInWithCustomer();
  await hook(paidOnce("evt_a", "pi_1"));
  await hook(paidOnce("evt_b", "pi_2"));
  const finish = meanwhile(/^SELECT id .* LIKE/, () => refund("evt_d", "pi_2"));
  await refund("evt_c", "pi_1");
  await finish();
  assert.equal((await me(cookie)).once, false);
});
test("a refund that lands while the paid message is being handled still counts", async () => {
  const { cookie } = await signedInWithCustomer();
  const finish = meanwhile(/^SELECT 1 AS undone/, () => refund("evt_r", "pi_1"));
  await hook(paidOnce());
  await finish();
  assert.equal((await me(cookie)).supporter, false);
});
test("a subscription cancelled while another message about it is being handled ends up off", async () => {
  const end = (id, sub) => { net.subs[sub] = "canceled"; return hook({ id, type: "customer.subscription.deleted", data: { object: { id: sub } } }); };
  // during the first "paid" message
  const { cookie } = await signedInWithCustomer("monthly");
  meanwhile("sub_1", () => end("evt_e1", "sub_1"));
  await hook(paidMonthly("evt_a", "sub_1"));
  assert.equal((await me(cookie)).supporter, false);
  // during an "updated" message
  await hook(paidMonthly("evt_b", "sub_2"));
  assert.equal((await me(cookie)).supporter, true);
  meanwhile("sub_2", () => end("evt_e2", "sub_2"));
  await hook({ id: "evt_u", type: "customer.subscription.updated", data: { object: { id: "sub_2" } } });
  assert.equal((await me(cookie)).supporter, false);
  // two at once: the spare ends while it is taking over
  await hook(paidMonthly("evt_c", "sub_3"));
  await hook(paidMonthly("evt_d", "sub_4"));
  meanwhile("sub_4", () => end("evt_e4", "sub_4"));
  await end("evt_e3", "sub_3");
  assert.equal((await me(cookie)).supporter, false);
});

test("a message Stripe sends twice is only acted on once", async () => {
  const { cookie } = await signedInWithCustomer();
  await hook(paidOnce("evt_same"));
  await hook({ id: "evt_ref", type: "charge.refunded", data: { object: { payment_intent: "pi_1", refunded: true } } });
  assert.equal((await hook(paidOnce("evt_same"))).status, 200, "the repeat is accepted...");
  assert.equal((await me(cookie)).supporter, false, "...but doesn't switch Supporter back on");
});

test("if Stripe can't be reached mid-message, the message isn't marked done, so Stripe's retry works", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidMonthly());
  net.stripeDown = true;
  net.subStatus = "canceled";
  const failed = await hook({ id: "evt_retry", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
  assert.equal(failed.status, 500);
  net.stripeDown = false;
  assert.equal((await hook({ id: "evt_retry", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } })).status, 200);
  assert.equal((await me(cookie)).supporter, false);
});

test("messages about people or things we don't know are accepted and ignored", async () => {
  const stranger = paidOnce("evt_x");
  stranger.data.object.customer = "cus_unknown";
  assert.equal((await hook(stranger)).status, 200);
  assert.equal((await hook({ id: "evt_y", type: "invoice.paid", data: { object: { id: "in_1" } } })).status, 200);
  assert.equal((await hook({ id: "evt_z", type: "customer.subscription.deleted", data: { object: { id: "sub_'; DROP TABLE users; --" } } })).status, 200);
  assert.equal(env.DB.rows("SELECT * FROM users").length, 0);
});

test("the webhook only takes POSTs, and not huge ones", async () => {
  assert.equal((await call("/stripe/webhook")).status, 404);
  const big = await worker.fetch(new Request(API + "/stripe/webhook", { method: "POST", body: "x".repeat(300 * 1024), headers: { "Stripe-Signature": "t=1,v1=00" } }), env, ctx);
  assert.equal(big.status, 413);
});

// ---- Billing page, sign out, delete -----------------------------------
test("Manage billing opens Stripe's own page, once there is something to manage", async () => {
  const { cookie } = await signIn();
  assert.equal((await post("/api/portal", {}, { cookie })).status, 409, "nothing bought yet");
  await post("/api/checkout", { kind: "once" }, { cookie });
  const res = await post("/api/portal", {}, { cookie });
  assert.equal((await res.json()).url, "https://billing.stripe.com/p/session/test_1");
  const sent = net.calls.find((c) => c.path === "/v1/billing_portal/sessions").form;
  assert.equal(sent.get("customer"), "cus_1");
  assert.equal(sent.get("return_url"), "https://longlight.games/account.html?pay=test");
});

test("signing out ends that sign-in for good", async () => {
  const { cookie } = await signIn();
  const res = await post("/api/logout", {}, { cookie });
  assert.match(res.headers.get("Set-Cookie"), /Max-Age=0/);
  assert.equal((await me(cookie)).signedIn, false, "the old cookie no longer works");
});

test("deleting an account removes it, but not while a monthly payment is running", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidMonthly());
  assert.equal((await post("/api/account/delete", {}, { cookie })).status, 409);
  net.subStatus = "canceled";
  await hook({ id: "evt_end", type: "customer.subscription.deleted", data: { object: { id: "sub_1" } } });
  assert.equal((await post("/api/account/delete", {}, { cookie })).status, 200);
  assert.equal(env.DB.rows("SELECT * FROM users").length, 0);
  assert.equal(env.DB.rows("SELECT * FROM sessions").length, 0);
  assert.equal(env.DB.rows("SELECT * FROM login_tokens").length, 0);
  assert.equal((await me(cookie)).signedIn, false);
});

test("someone who has cancelled can delete their account before the paid month is over", async () => {
  const END = Math.floor(Date.now() / 1000) + 20 * 86400;
  const month = { items: { data: [{ current_period_end: END }] } };
  // Each of the two ways Stripe says "cancelled at the end of the month".
  for (const more of [{ ...month, cancel_at_period_end: true }, { ...month, cancel_at: END }]) {
    env.DB = new FakeD1();
    const { cookie } = await signedInWithCustomer("monthly");
    await hook(paidMonthly());
    const del = () => post("/api/account/delete", {}, { cookie });
    net.subMore = month;
    assert.equal((await del()).status, 409, "still renewing");
    net.subMore = { ...month, cancel_at: END + 60 * 86400 };
    assert.equal((await del()).status, 409, "set to end later, after more payments");
    net.subMore = more;
    net.stripeDown = true;
    assert.equal((await del()).status, 503, "Stripe can't say, so nothing is deleted");
    assert.equal(env.DB.rows("SELECT * FROM users").length, 1);
    net.stripeDown = false;
    assert.equal((await del()).status, 200);
    assert.equal(env.DB.rows("SELECT * FROM users").length, 0);
  }
});

test("an extra subscription paid by accident has to be stopped before the account goes too", async () => {
  const { cookie } = await signedInWithCustomer("monthly");
  await hook(paidMonthly("evt_a", "sub_1"));
  await hook(paidMonthly("evt_b", "sub_2"));
  net.subs.sub_1 = "canceled";
  assert.equal((await post("/api/account/delete", {}, { cookie })).status, 409, "sub_2 still runs");
  net.subs.sub_2 = "canceled";
  assert.equal((await post("/api/account/delete", {}, { cookie })).status, 200);
  assert.ok(!JSON.stringify(env.DB.rows("SELECT * FROM stripe_events")).includes("cus_1"), "nothing about them is left");
});

// ---- Odds and ends ----------------------------------------------------
test("a Stripe failure gives a plain apology, with none of Stripe's words", async () => {
  net.stripeDown = true;
  const res = await post("/api/tip", { amount: 500 });
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.ok(!text.includes("example.com") && !text.includes("rk_"));
});

test("with no Stripe key, tips, sign-in and checkout all say they're not switched on", async () => {
  env.STRIPE_KEY = "";
  assert.equal((await post("/api/tip", { amount: 500 })).status, 503);
  assert.equal((await post("/api/login", { email: "player@example.com" })).status, 503);
});

test("every call to Stripe carries the pinned API version and the key, and tidy-up clears old rows", async () => {
  await post("/api/tip", { amount: 500 });
  const sent = net.calls.find((c) => c.host === "api.stripe.com");
  assert.equal(sent.headers["Stripe-Version"], "2026-11-18.endive");
  assert.equal(sent.headers.Authorization, "Bearer " + env.STRIPE_KEY);
  assert.equal((await call("/")).status, 302);
  assert.equal((await call("/api/nope")).status, 404);
  assert.equal((await call("/api/me", { method: "DELETE" })).status, 404);
});

test("Doghouse's address gets the same yes or no as the other games (17 Dec 2026)", async () => {
  const DH = "https://doghouse.longlight.games";
  const { cookie } = await signIn();
  const res = await call("/api/me", { cookie, origin: DH });
  assert.deepEqual(await res.json(), { ok: true, signedIn: true, supporter: false });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), DH);
});

test("Flare Stack's new address (Doghouse until 18 Dec 2026) gets the same yes or no, and the old one still does", async () => {
  const { cookie } = await signIn();
  for (const site of ["https://flarestack.longlight.games", "https://doghouse.longlight.games"]) {
    const res = await call("/api/me", { cookie, origin: site });
    assert.deepEqual(await res.json(), { ok: true, signedIn: true, supporter: false });
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), site);
  }
});

test("Tired Metal's address gets the same yes or no as the other games (25 Dec 2026)", async () => {
  const TM = "https://tiredmetal.longlight.games";
  const { cookie } = await signIn();
  const res = await call("/api/me", { cookie, origin: TM });
  assert.deepEqual(await res.json(), { ok: true, signedIn: true, supporter: false });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), TM);
});

test("Nosebleed Stakes' address gets the same yes or no as the other games (26 Dec 2026)", async () => {
  const NBS = "https://nbs.longlight.games";
  const { cookie } = await signIn();
  const res = await call("/api/me", { cookie, origin: NBS });
  assert.deepEqual(await res.json(), { ok: true, signedIn: true, supporter: false });
  assert.equal(res.headers.get("Access-Control-Allow-Origin"), NBS);
});
