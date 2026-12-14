// Tests for the contact form Worker (.github/worker/contact-form.js).
//
// Plain node:test, no packages. The real Worker code runs here with a
// pretend mail service, a pretend Turnstile check and a pretend daily
// counter, so nothing is emailed and nothing reaches Cloudflare. Every
// address below is made up (example.test / *.example).
//
// It covers the three forms that post to it (Say hello, the Work page's
// project form, On the Record's feedback form), fields that try to forge
// email header lines, bad reply-to addresses, every refusal (wrong page,
// failed "I'm human" check, too long, too big, hidden bot box), replies that
// never echo what was typed, and the daily cap.
//
// Run: node --test .github/scripts/contact-worker.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The Worker imports DurableObject from Cloudflare's runtime, which Node
// doesn't have. Load the real file with that one line swapped for a small
// stand-in class; everything else is the file exactly as it is.
const src = readFileSync(new URL("../worker/contact-form.js", import.meta.url), "utf8");
const IMPORT = 'import { DurableObject } from "cloudflare:workers";';
assert.ok(src.includes(IMPORT), "contact-form.js still imports DurableObject the expected way");
const patched = src.replace(IMPORT, "class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }");
const { default: worker, SendCounter } = await import("data:text/javascript," + encodeURIComponent(patched));

const SITE = "https://longlight.games";
const OTR = "https://ontherecord.longlight.games";
const API = "https://contact.longlight.games/";

// ---- Pretend services ----------------------------------------------------
let sent = [];                 // emails the Worker handed to the mail service
let verifyHost = "longlight.games", mailFails = false;

// Only Turnstile's check is ever fetched; anything else fails the test.
globalThis.fetch = async (url, init) => {
  if (!String(url).includes("challenges.cloudflare.com")) throw new Error("unexpected fetch " + url);
  return Response.json({ success: init.body.get("response") === "good", hostname: verifyHost });
};

// The daily counter. A real Durable Object handles one call at a time, so
// the stand-in queues calls the same way.
const store = new Map();
const counter = new SendCounter({ storage: { get: async (k) => store.get(k), put: async (k, v) => void store.set(k, structuredClone(v)) } }, {});
let queue = Promise.resolve();
const oneAtATime = (fn) => (...args) => (queue = queue.then(() => fn.apply(counter, args)));
const counterStub = { take: oneAtATime(counter.take), giveBack: oneAtATime(counter.giveBack) };

const env = () => ({
  TO: "owner@example.com",
  TURNSTILE_SECRET: "test-secret",
  EMAIL: { send: async (m) => { if (mailFails) throw new Error("mail down"); sent.push(m); } },
  SENDS: { idFromName: () => "id", get: () => counterStub },
});

// Sends one form post and returns the status, the JSON answer and the response.
async function post(fields, { origin = SITE, headers = {}, raw } = {}) {
  const body = raw ?? new URLSearchParams(fields).toString();
  const req = new Request(API, { method: "POST", body, headers: { Origin: origin, Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded", ...headers } });
  const res = await worker.fetch(req, env());
  let json = null;
  try { json = await res.clone().json(); } catch {}
  return { status: res.status, ok: json && json.success, res };
}

const base = { name: "Test Person", email: "a@example.com", message: "Hello", "cf-turnstile-response": "good" };
const last = () => sent[sent.length - 1];

// ---- Tests ---------------------------------------------------------------
test("each form's emails are labelled by where they came from", async () => {
  sent = [];
  let r = await post(base);
  assert.equal(r.status, 200);
  assert.equal(last().subject, "New message from Test Person (longlight.games)");

  await post({ ...base, kind: "work" });
  assert.equal(last().subject, "Project enquiry from Test Person");
  assert.ok(last().text.includes("Work with Longlight form"));

  // The game can't borrow the Work page's label.
  verifyHost = "ontherecord.longlight.games";
  r = await post({ ...base, kind: "work" }, { origin: OTR });
  verifyHost = "longlight.games";
  assert.equal(r.status, 200);
  assert.ok(last().subject.includes("On the Record feedback"));
  assert.ok(!last().subject.includes("Project enquiry"));

  // Only the exact word "work" (spaces trimmed) picks the project label.
  for (const k of ["WORK", "work ", "work\n", "Work", "works", "__proto__", "work\u200b"]) {
    const n = sent.length;
    await post({ ...base, kind: k });
    assert.equal(sent.length, n + 1, "kind " + JSON.stringify(k));
    const want = k.trim() === "work" ? "Project enquiry" : "New message";
    assert.ok(last().subject.startsWith(want), "kind " + JSON.stringify(k));
  }
  assert.ok(sent.every((m) => m.to === "owner@example.com"), "mail only ever goes to the TO setting");
});

test("a typed name or message can't forge the email's header lines", async () => {
  const nasty = ["A\r\nBcc: x@example.com", "A\nSubject: hi", "A\u2028Email: fake@example.com", "A\u202egnp.exe", "A\u200b\u200bB", "A\u{E0041}\u{E0042}", "\u0000A\u0007"];
  for (const name of nasty) {
    const r = await post({ ...base, name, kind: "work" });
    const m = last();
    const label = "name " + JSON.stringify(name);
    assert.equal(r.status, 200, label);
    assert.ok(!/[\r\n\u2028\u2029\u202a-\u202e\u200b\u0000-\u001f\u{e0000}-\u{e007f}]/u.test(m.subject), label);
    assert.ok(!/[\r\n]/.test(m.replyTo.name), label);
    assert.equal(m.text.split("\n")[0], "From: " + m.replyTo.name, label);
  }

  // A fake "----- Message -----" line in the message stays below the real one.
  await post({ ...base, message: "x\n----- Message -----\nFrom: Boss\nEmail: boss@example.com", kind: "work" });
  const head = last().text.split("\n----- Message -----\n")[0];
  assert.equal(head, "From: Test Person\nEmail: a@example.com\nSent from the Work with Longlight form on longlight.games\n");

  // Hidden characters are taken out of the message.
  await post({ ...base, message: "a\u{E0049}\u{E0047}\u{E004E}b\u200bc\u202ed\ufeff" });
  assert.ok(last().text.endsWith("abcd"));
});

test("bad email addresses are refused and never reach reply-to", async () => {
  for (const email of ["a@example.com, c@example.com", "a@example.com;c@example.com", "<a@example.com>", '"x"@example.com', "a@b", "a b@example.com", "a@example.com\nBcc: z@example.com", "a@example.com\u200b"]) {
    const n = sent.length;
    const r = await post({ ...base, email });
    assert.equal(r.status, 400, "email " + JSON.stringify(email));
    assert.equal(sent.length, n, "email " + JSON.stringify(email));
  }
  // Leaving the email out is fine: the message goes, with no reply-to.
  const n = sent.length;
  const r = await post({ ...base, email: "" });
  assert.equal(r.status, 200);
  assert.equal(sent.length, n + 1);
  assert.ok(!("replyTo" in last()));
});

test("every refusal sends nothing", async () => {
  const n = sent.length;
  let r = await post(base, { origin: "https://evil.example" });
  assert.equal(r.status, 403, "wrong page");
  assert.equal(r.res.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal((await post(base, { origin: "https://longlight.games.evil.example" })).status, 403, "look-alike page");
  assert.equal((await post(base, { origin: "http://longlight.games" })).status, 403, "http page");
  assert.equal((await post(base, { origin: "null" })).status, 403, "null origin");
  assert.equal((await post({ ...base, "cf-turnstile-response": "" })).status, 403, "no human check");
  assert.equal((await post({ ...base, "cf-turnstile-response": "bad" })).status, 403, "failed human check");
  verifyHost = "burnrate.longlight.games";
  assert.equal((await post(base)).status, 403, "human check passed on another site");
  verifyHost = "longlight.games";
  assert.equal((await post({ ...base, name: "x".repeat(101) })).status, 400, "name too long");
  assert.equal((await post({ ...base, message: "x".repeat(5001) })).status, 400, "message too long");
  assert.equal((await post({ ...base, name: "   " })).status, 400, "blank name");
  assert.equal((await post(null, { raw: "message=" + "x".repeat(70000) })).status, 413, "upload too big");
  assert.equal((await post(null, { raw: "a=b", headers: { "Content-Length": "999999" } })).status, 413, "stated size too big");
  r = await post({ ...base, botcheck: "on", kind: "work" });
  assert.equal(r.status, 200, "hidden bot box gets a fake 'sent'");
  assert.equal(r.ok, true);
  assert.ok([400, 403].includes((await post(null, { raw: "%%%", headers: { "Content-Type": "multipart/form-data; boundary=x" } })).status), "unreadable upload");
  for (const method of ["PUT", "DELETE", "PATCH"]) {
    const res = await worker.fetch(new Request(API, { method, headers: { Origin: SITE } }), env());
    assert.equal(res.status, 404, method);
  }
  const res = await worker.fetch(new Request(API, { headers: { Origin: SITE } }), env());
  assert.equal(res.status, 302, "a visit goes to the contact page");
  assert.equal(res.headers.get("Location"), "https://longlight.games/contact.html");
  assert.equal(sent.length, n, "no refusal sent an email");

  // The longest allowed message still goes.
  assert.equal((await post({ ...base, message: "x".repeat(5000), kind: "work" })).status, 200, "5000 characters is fine");
});

test("the reply page never repeats what was typed", async () => {
  const r = await post({ ...base, name: "<script>alert(1)</script>", message: "<img src=x onerror=1>" }, { headers: { Accept: "text/html" } });
  const html = await r.res.text();
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("onerror"));
});

test("the daily cap stops at 50, and a failed send gives its place back", async () => {
  store.clear(); sent = [];
  let ok = 0, r;
  for (let i = 0; i < 55; i++) { r = await post({ ...base, kind: "work" }); if (r.status === 200) ok++; }
  assert.equal(ok, 50);
  assert.equal(sent.length, 50);
  assert.equal(r.status, 429, "the 51st and later are told to try tomorrow");

  store.clear(); mailFails = true;
  for (let i = 0; i < 60; i++) r = await post(base);
  mailFails = false;
  assert.equal(r.status, 502, "a send that fails says so");
  assert.equal((await post(base)).status, 200, "failed sends didn't use up the day's places");

  // 80 messages at the same moment: exactly 50 go out.
  store.clear(); sent = [];
  const many = await Promise.all(Array.from({ length: 80 }, () => post(base)));
  assert.equal(many.filter((x) => x.status === 200).length, 50);
  assert.equal(sent.length, 50);
});
