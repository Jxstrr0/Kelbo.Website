// Account Worker: tips, sign-in by emailed link, the Supporter purchase and
// the "is this player a Supporter?" answer the games ask for (Kelbo, 7 Dec
// 2026). It is the only place the studio talks to Stripe with a key.
//
// This copy is the reference. The live one is the longlight-account Worker
// in Cloudflare (Workers & Pages > longlight-account), served at
// https://account.longlight.games/; keep the two the same. Its database is
// the D1 database longlight-account (tables in account-schema.sql, beside
// this file).
//
// What it does, by address:
//   GET  /api/config         test or live, the tip limits, the Supporter prices
//   POST /api/tip            a Stripe Checkout page for a tip of any amount
//   POST /api/login          emails a one-time sign-in link
//   POST /api/login/verify   swaps that link's code for a sign-in cookie
//   GET  /api/me             { signedIn, supporter } (the games call this)
//   POST /api/logout         signs this browser out
//   POST /api/checkout       a Stripe Checkout page for Supporter (signed in)
//   POST /api/portal         Stripe's own page for managing or cancelling
//   POST /api/account/delete removes the account
//   POST /stripe/webhook     Stripe telling us a payment, refund or
//                            cancellation happened (checked by signature)
//
// Secrets. NONE of these are in this file or anywhere in the repo. They are
// settings on the Worker in Cloudflare, typed in there by Kelbo:
//   STRIPE_KEY             a restricted Stripe key (rk_test_... while
//                          testing, rk_live_... when live)
//   STRIPE_WEBHOOK_SECRET  the signing secret of the webhook (whsec_...)
//   TURNSTILE_SECRET       the "I'm human" check's secret (optional)
//   RESEND_API_KEY         Resend's key: sends the sign-in emails to anyone
// Plain settings: TURNSTILE_SITEKEY (public), MAIL_FROM (the address the
// sign-in email comes from), DAILY_EMAILS (most sign-in emails in a day).
// Bindings: DB (the D1 database) and, if Cloudflare sends the emails, EMAIL.
//
// What is stored about a person: their email address, whether they are a
// Supporter, and Stripe's ids for their customer record, payment and
// subscription. No names, no cards, no addresses (Stripe holds those).
// Sign-in codes and cookies are stored only as one-way fingerprints, so a
// copy of the database can't be used to sign in as anyone.
//
// Logs: each refusal logs a short reason, never an email address, a code
// or a key.

// ---------------------------------------------------------------------
// Fixed settings
// ---------------------------------------------------------------------
const SITE = "https://longlight.games";
// The games may ask "is this player a Supporter?" (GET /api/me) and nothing
// else. Everything that changes something only works from the site itself.
const GAMES = [
  "https://pew.longlight.games",
  "https://scrapline.longlight.games",
  "https://bumpstop.longlight.games",
  "https://seasonticket.longlight.games",
  "https://funded.longlight.games",
  "https://burnrate.longlight.games",
  "https://lombard.longlight.games",
  "https://ontherecord.longlight.games",
  "https://latecheckout.longlight.games",
  "https://frontierlab.longlight.games",
  "https://hulldown.longlight.games",
  "https://flarestack.longlight.games",
  "https://tiredmetal.longlight.games",
  "https://nbs.longlight.games",
  // Flare Stack's old address (Doghouse until 18 Dec 2026), kept while players move over.
  "https://doghouse.longlight.games",
];
const STRIPE_API = "https://api.stripe.com/v1";
const STRIPE_VERSION = "2026-11-18.endive";
// Tips, in cents of a Canadian dollar. The same limits as the old tip link.
const TIP = { currency: "cad", min: 200, max: 50000, suggested: [300, 500, 1000] };
// The two Supporter prices are made in Stripe and found by these names
// ("lookup keys"), so changing a price never needs new code.
const PRICE_KEYS = { once: "supporter_once", monthly: "supporter_monthly" };
// Labels Stripe's dashboard groups these checkouts under.
const FLOW = { tip: "longlight-tip-qhzvmktd", supporter: "longlight-supporter-bnxwrjpe" };
// Two Stripe account defaults are switched off on every checkout we make,
// so a checkout doesn't depend on how the account happens to be set:
// - Managed Payments (Stripe sells in our place and handles sales tax, for
//   an extra fee). It only covers digital goods with a tax code, so with it
//   on Stripe refuses a tip outright, and a Supporter checkout too until the
//   product has a tax code. Moving Supporter onto it is Kelbo's call.
// - Adaptive Pricing (Stripe offers a visitor abroad their own currency).
//   The site quotes Canadian dollars, so the checkout shows the same CA$.
const PLAIN_CHECKOUT = { managed_payments: { enabled: false }, adaptive_pricing: { enabled: false } };
const COOKIE = "__Host-ll_session";
const MINUTE = 60 * 1000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const LINK_LASTS = 15 * MINUTE; // a sign-in link
const SESSION_LASTS = 90 * DAY; // a sign-in, counted from the last visit
const MAX_BODY_BYTES = 4 * 1024; // what the site sends is tiny
const MAX_WEBHOOK_BYTES = 256 * 1024;
const SIGNATURE_AGE = 5 * MINUTE; // how old a Stripe message may be
// A monthly Supporter keeps the perks while Stripe is still retrying a
// failed card ("past_due"); they end when Stripe gives up or it is cancelled.
const SUB_ON = ["active", "trialing", "past_due"];

const SAY = {
  sorry: "Something went wrong. Please try again in a minute.",
  origin: "Please use longlight.games for this.",
  slow: "That's a lot of tries. Please wait a little and try again.",
  off: "This isn't switched on yet.",
  signIn: "Please sign in first.",
};

// ---------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (text) => hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
// A fresh unguessable code: 32 random bytes as 43 letters, digits, - and _.
function newCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
const CODE_SHAPE = /^[A-Za-z0-9_-]{43}$/;
// Compare two strings without the time taken giving away where they differ.
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
// Test or live comes from the kind of Stripe key the Worker holds, so it
// can't claim to be live with a test key (or the other way round).
function modeOf(env) {
  const key = String(env.STRIPE_KEY || "");
  if (/^[sr]k_live_/.test(key)) return "live";
  if (/^[sr]k_test_/.test(key)) return "test";
  return "off";
}
// Pages on the site this Worker sends people back to. While testing, the
// address carries ?pay=test so the site keeps showing its test screens.
function page(env, path, query) {
  const url = new URL(path, SITE);
  if (modeOf(env) === "test") url.searchParams.set("pay", "test");
  for (const [k, v] of Object.entries(query || {})) url.searchParams.set(k, v);
  return url.toString();
}
// One plain email address, lower case. Anything else gives "".
function tidyEmail(value) {
  const email = String(value || "").trim().toLowerCase();
  if (email.length > 200) return "";
  return /^[^\s@<>"'`,;:\\()[\]]{1,64}@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email) ? email : "";
}
// Read an upload, but stop the moment it goes over the limit.
async function readUpTo(request, limit) {
  if (Number(request.headers.get("Content-Length") || 0) > limit) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) { try { await reader.cancel(); } catch {} return null; }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.byteLength; }
  return new TextDecoder().decode(all);
}
// The site sends small JSON objects. Anything else reads as null.
async function readJson(request) {
  if (!(request.headers.get("Content-Type") || "").toLowerCase().startsWith("application/json")) return null;
  const text = await readUpTo(request, MAX_BODY_BYTES);
  if (text === null) return null;
  try { const data = JSON.parse(text); return data && typeof data === "object" && !Array.isArray(data) ? data : null; } catch { return null; }
}

// Who an address belongs to, for counting. A home or a phone on IPv6 has
// billions of addresses of its own (everything under one /64), so those
// count as one; an IPv4 address counts as itself. (The same as saves.js.)
function network(ip) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [head, tail] = ip.toLowerCase().split("::");
  const start = head ? head.split(":") : [];
  const end = tail ? tail.split(":") : [];
  if (tail !== undefined) while (start.length + end.length < 8) start.push("0");
  return [...start, ...end].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
// An inbox, for counting: the address without any +tag.
const inbox = (email) => email.replace(/\+[^@]*@/, "@");

// A counter that says no after `limit` tries in one stretch of time. What
// is counted (an address, an email) is stored only as a fingerprint, and
// the row is thrown away once its stretch is over.
async function allow(env, kind, value, windowMs, limit) {
  const now = Date.now();
  const bucket = Math.floor(now / windowMs);
  const key = await sha256(`${kind}|${value}`);
  const row = await env.DB.prepare(
    "INSERT INTO throttle (key, bucket, n, expires_at) VALUES (?, ?, 1, ?) ON CONFLICT (key, bucket) DO UPDATE SET n = n + 1 RETURNING n"
  ).bind(key, bucket, (bucket + 1) * windowMs).first();
  return Boolean(row) && row.n <= limit;
}
// Take one try back off that counter, when what it was for didn't happen.
async function giveBack(env, kind, value, windowMs) {
  await env.DB.prepare("UPDATE throttle SET n = n - 1 WHERE key = ? AND bucket = ? AND n > 0").bind(await sha256(`${kind}|${value}`), Math.floor(Date.now() / windowMs)).run();
}
// Sweep out what has run its course: used-up links, ended sign-ins, old
// counters, and Stripe messages already dealt with long ago.
async function tidyUp(env) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM login_tokens WHERE expires_at < ?").bind(now - DAY),
    env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM throttle WHERE expires_at < ?").bind(now),
    env.DB.prepare("DELETE FROM stripe_events WHERE received_at < ? AND id NOT LIKE 'spare:%'").bind(now - 30 * DAY),
  ]);
}

// ---------------------------------------------------------------------
// Stripe: plain calls to its API (no library), with the restricted key.
// ---------------------------------------------------------------------
// Stripe takes nested values written as a[b][0][c]=value.
function formBody(value, prefix, out) {
  out = out || new URLSearchParams();
  for (const [k, v] of Object.entries(value)) {
    if (v === undefined || v === null) continue;
    const name = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") formBody(v, name, out);
    else out.append(name, String(v));
  }
  return out;
}
// Stripe gets a few seconds to answer. A page that only wants to show a date
// or a price asks with the short wait, and leaves it out if it doesn't come.
const STRIPE_WAIT = 8000, STRIPE_SHORT_WAIT = 3000;
async function stripe(env, method, path, params, wait = STRIPE_WAIT) {
  const headers = { Authorization: `Bearer ${env.STRIPE_KEY}`, "Stripe-Version": STRIPE_VERSION };
  let url = STRIPE_API + path;
  const init = { method, headers, signal: AbortSignal.timeout(wait) };
  if (params && method === "GET") url += "?" + formBody(params).toString();
  else if (params) { init.body = formBody(params).toString(); headers["Content-Type"] = "application/x-www-form-urlencoded"; }
  const res = await fetch(url, init);
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok || !data) {
    // Only Stripe's short code goes in the log, never its full message
    // (which can repeat an email address back).
    const code = (data && data.error && (data.error.code || data.error.type)) || "no code";
    throw new Error(`Stripe ${method} ${path.split("/")[1]} failed: ${res.status} ${code}`);
  }
  return data;
}
// The two Supporter prices, asked for at most every ten minutes.
let priceMemo = { at: 0, key: "", prices: null };
async function supporterPrices(env, wait) {
  const now = Date.now();
  const keyMark = String(env.STRIPE_KEY || "").slice(0, 8); // "rk_test_" or "rk_live_": enough to tell the two apart
  if (priceMemo.prices && priceMemo.key === keyMark && now - priceMemo.at < 10 * MINUTE) return priceMemo.prices;
  const prices = { once: null, monthly: null };
  const list = await stripe(env, "GET", "/prices", { active: "true", lookup_keys: Object.values(PRICE_KEYS), limit: 10 }, wait);
  for (const p of list.data || []) {
    if (p.currency !== TIP.currency || !Number.isInteger(p.unit_amount)) continue;
    if (p.lookup_key === PRICE_KEYS.once && p.type === "one_time") prices.once = { id: p.id, amount: p.unit_amount, currency: p.currency };
    if (p.lookup_key === PRICE_KEYS.monthly && p.type === "recurring" && p.recurring && p.recurring.interval === "month") prices.monthly = { id: p.id, amount: p.unit_amount, currency: p.currency };
  }
  priceMemo = { at: now, key: keyMark, prices };
  return prices;
}
// Is this really from Stripe? Stripe signs each message with the webhook
// secret; a message without a fresh, matching signature is thrown out.
async function signedByStripe(raw, header, secret) {
  if (!secret || !header) return false;
  let stamp = "";
  const given = [];
  for (const part of String(header).split(",")) {
    const [k, v] = part.trim().split("=");
    if (k === "t") stamp = v || "";
    if (k === "v1" && v) given.push(v);
  }
  if (!/^\d{1,12}$/.test(stamp) || !given.length) return false;
  if (Math.abs(Date.now() - Number(stamp) * 1000) > SIGNATURE_AGE) return false;
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const want = hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${stamp}.${raw}`)));
  return given.some((sig) => sameText(sig, want));
}

// ---------------------------------------------------------------------
// Email: the sign-in link. Resend sends it when its key is set
// (RESEND_API_KEY), because it can reach any address. Cloudflare's EMAIL
// binding is only the fallback: it can only send to addresses verified in
// Cloudflare, so it suits testing, not players.
// ---------------------------------------------------------------------
async function sendLink(env, to, link) {
  const from = String(env.MAIL_FROM || "signin@longlight.games");
  const subject = "Your Longlight sign-in link";
  const text = `Here is your sign-in link for Longlight Interactive:\n\n${link}\n\nIt works once and runs out in 15 minutes.\n\nIf you didn't ask for it, you can ignore this email. Nobody can sign in without the link.\n\nLonglight Interactive\n${SITE}/\n`;
  // The link is made of the site's address and a code of letters and digits, so it is safe to put in the page as it is.
  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#FAF9F5;color:#141413;font:17px/1.5 system-ui,-apple-system,'Segoe UI',sans-serif">
<p style="margin:0 0 16px"><strong>Longlight Interactive</strong></p>
<p style="margin:0 0 20px">Here is your sign-in link.</p>
<p style="margin:0 0 20px"><a href="${link}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#7B3FC4;color:#FAF9F5;text-decoration:none;font-weight:700">Sign in</a></p>
<p style="margin:0 0 12px">It works once and runs out in 15 minutes.</p>
<p style="margin:0;color:#5E5D59">If you didn't ask for it, you can ignore this email. Nobody can sign in without the link.</p>
</body></html>`;
  if (env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `Longlight Interactive <${from}>`, to: [to], subject, text, html }),
      // Give up after 10 seconds rather than leave the visitor waiting.
      signal: AbortSignal.timeout(10000),
    });
    // Only the status number is kept: Resend's reply can repeat the address.
    if (!res.ok) throw new Error(`Resend failed: ${res.status}`);
    return;
  }
  if (env.EMAIL) {
    await env.EMAIL.send({ from: { email: from, name: "Longlight Interactive" }, to, subject, text, html });
    return;
  }
  throw new Error("No way to send email is set up");
}
// The "I'm human" check on the sign-in form. Only asked for when its
// secret is set; the pass must come from the site's own page.
async function passedCheck(env, token, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token });
  if (ip) body.set("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(5000) });
    const data = await res.json();
    return Boolean(data && data.success && data.hostname === new URL(SITE).hostname);
  } catch { return false; }
}

// ---------------------------------------------------------------------
// Sign-ins
// ---------------------------------------------------------------------
function cookieOf(request) {
  for (const part of (request.headers.get("Cookie") || "").split(";")) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(0, at).trim() === COOKIE) return part.slice(at + 1).trim();
  }
  return "";
}
// The cookie is locked down: only this Worker's address ever gets it
// (__Host-), scripts can't read it (HttpOnly), and it is only sent over
// HTTPS and from longlight.games pages (SameSite).
const setCookie = (code, ms) => `${COOKIE}=${code}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(ms / 1000)}`;
// Who is asking? Gives the person's row (or null) and, when their sign-in
// was due a top-up, the cookie line that extends it.
async function whoIs(request, env) {
  const code = cookieOf(request);
  if (!CODE_SHAPE.test(code)) return { user: null, cookie: null };
  const now = Date.now();
  const hash = await sha256(code);
  const row = await env.DB.prepare(
    "SELECT u.id, u.email, u.stripe_customer, u.lifetime, u.sub_active, u.sub_id, u.gifted, s.refreshed_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?"
  ).bind(hash, now).first();
  if (!row) return { user: null, cookie: null };
  let cookie = null;
  if (now - row.refreshed_at > DAY) {
    await env.DB.prepare("UPDATE sessions SET refreshed_at = ?, expires_at = ? WHERE token_hash = ?").bind(now, now + SESSION_LASTS, hash).run();
    cookie = setCookie(code, SESSION_LASTS);
  }
  return { user: row, cookie, hash };
}
// A gifted Supporter (the users table's gifted column, set by hand in the
// database) stays one for good: no Stripe message ever reads or writes it.
const isSupporter = (user) => Boolean(user && (user.lifetime === 1 || user.sub_active === 1 || user.gifted === 1));
// When a subscription next renews, or ends if it has been cancelled, in
// seconds since 1970 (Stripe's own unit). Newer Stripe versions keep the
// period's end on the subscription's item, older ones on the subscription.
function monthlyDates(sub) {
  const whole = (n) => (Number.isInteger(n) && n > 0 ? n : null);
  const item = sub && sub.items && Array.isArray(sub.items.data) ? sub.items.data[0] : null;
  const periodEnd = whole(sub && sub.current_period_end) || whole(item && item.current_period_end);
  const endsAt = whole(sub && sub.cancel_at) || (sub && sub.cancel_at_period_end ? periodEnd : null);
  if (endsAt) return { monthlyEnds: endsAt };
  if (periodEnd) return { monthlyRenews: periodEnd };
  return {};
}

// Will Stripe charge this subscription again? Not once it has ended, or is
// set to end with the month already paid for.
function chargesAgain(sub) {
  if (!SUB_ON.includes(sub.status)) return false;
  if (sub.cancel_at_period_end) return false;
  const { monthlyEnds } = monthlyDates(sub);
  const { monthlyRenews: paidTo } = monthlyDates({ ...sub, cancel_at: null });
  return !(monthlyEnds && paidTo && monthlyEnds <= paidTo);
}

// ---------------------------------------------------------------------
// The Worker
// ---------------------------------------------------------------------
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin") || "";
    const fromSite = origin === SITE;
    const fromGame = GAMES.includes(origin);
    const cors = fromSite || fromGame
      ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Credentials": "true", Vary: "Origin" }
      : { Vary: "Origin" };
    const reply = (data, status, extra) => Response.json(data, {
      status: status || 200,
      headers: { ...cors, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", ...(extra || {}) },
    });
    const refuse = (why, message, status) => { console.warn("Refused:", why); return reply({ ok: false, message }, status); };

    try {
      // Stripe's messages come first: they have no Origin and their own check.
      if (url.pathname === "/stripe/webhook") {
        if (request.method !== "POST") return new Response("Not found", { status: 404 });
        return await webhook(request, env);
      }

      if (request.method === "OPTIONS") {
        if (!fromSite && !fromGame) return new Response(null, { status: 403 });
        return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": fromSite ? "GET, POST" : "GET", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600" } });
      }
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const line = network(ip);
      const mode = modeOf(env);

      if (request.method === "GET" || request.method === "HEAD") {
        if (url.pathname === "/api/me") {
          const { user, cookie } = await whoIs(request, env);
          const extra = cookie ? { "Set-Cookie": cookie } : null;
          // A game learns yes or no, nothing more. The site also gets the
          // email, to show "signed in as" on the account page.
          if (!fromSite) return reply({ ok: true, signedIn: Boolean(user), supporter: isSupporter(user) }, 200, extra);
          if (!user) return reply({ ok: true, mode, signedIn: false, supporter: false });
          const answer = { ok: true, mode, signedIn: true, supporter: isSupporter(user), email: user.email, once: user.lifetime === 1, monthly: user.sub_active === 1, gifted: user.gifted === 1, billing: Boolean(user.stripe_customer) };
          // A monthly Supporter's next date, for "Renews on" or "Ends on"
          // on the account page. Asked of Stripe each time (only the site's
          // account page asks), so it is never out of date. If Stripe can't
          // be reached the page just leaves the line out.
          if (user.sub_active === 1 && typeof user.sub_id === "string" && /^sub_[A-Za-z0-9]+$/.test(user.sub_id)) {
            try { Object.assign(answer, monthlyDates(await stripe(env, "GET", `/subscriptions/${user.sub_id}`, null, STRIPE_SHORT_WAIT))); }
            catch (err) { console.warn("Subscription dates not read:", err.message); }
          }
          return reply(answer, 200, extra);
        }
        if (url.pathname === "/api/config") {
          let prices = { once: null, monthly: null };
          if (mode !== "off") { try { prices = await supporterPrices(env, STRIPE_SHORT_WAIT); } catch (err) { console.warn("Prices not read:", err.message); } }
          const show = (p) => (p ? { amount: p.amount, currency: p.currency } : null);
          return reply({ ok: true, mode, tip: TIP, prices: { once: show(prices.once), monthly: show(prices.monthly) }, check: env.TURNSTILE_SITEKEY || null });
        }
        // Someone opening the bare address in a browser goes to the account page.
        if (url.pathname === "/") return Response.redirect(`${SITE}/account.html`, 302);
        return new Response("Not found", { status: 404 });
      }

      if (request.method !== "POST") return new Response("Not found", { status: 404 });
      // Everything below changes something, so it only works from the site.
      if (!fromSite) return refuse("wrong origin", SAY.origin, 403);
      const body = await readJson(request);
      if (!body) return refuse("unreadable body", SAY.sorry, 400);

      // ---- Tips: no sign-in needed -------------------------------------
      if (url.pathname === "/api/tip") {
        if (mode === "off") return refuse("tip while off", SAY.off, 503);
        const amount = body.amount;
        if (!Number.isInteger(amount) || amount < TIP.min || amount > TIP.max) return refuse("tip amount out of range", `Pick an amount from C$${TIP.min / 100} to C$${TIP.max / 100}.`, 400);
        if (!(await allow(env, "tip-ip", line, HOUR, 20))) return refuse("tip rate", SAY.slow, 429);
        const session = await stripe(env, "POST", "/checkout/sessions", {
          mode: "payment",
          line_items: [{ quantity: 1, price_data: { currency: TIP.currency, unit_amount: amount, product_data: { name: "Tip for Longlight Interactive" } } }],
          submit_type: "pay",
          custom_text: { submit: { message: "Thank you. A tip isn't a tax-deductible donation, and the games stay free either way." } },
          success_url: page(env, "/thanks.html", { for: "tip" }),
          cancel_url: page(env, "/support.html"),
          metadata: { kind: "tip" },
          integration_identifier: FLOW.tip,
          ...PLAIN_CHECKOUT,
        });
        if (!String(session.url || "").startsWith("https://checkout.stripe.com/")) throw new Error("Stripe gave an unexpected checkout address");
        return reply({ ok: true, url: session.url });
      }

      // ---- Sign in: email a one-time link ------------------------------
      if (url.pathname === "/api/login") {
        if (mode === "off") return refuse("login while off", SAY.off, 503);
        const email = tidyEmail(body.email);
        if (!email) return refuse("email not plain", "That doesn't look like an email address.", 400);
        if (!(await passedCheck(env, body.check, ip))) return refuse("failed human check", "Please tick the “I'm human” check and try again.", 403);
        if (!(await allow(env, "login-ip", line, HOUR, 10))) return refuse("login rate (address)", SAY.slow, 429);
        if (!(await allow(env, "login-email", inbox(email), 15 * MINUTE, 3))) return refuse("login rate (email)", SAY.slow, 429);
        // A cap on the whole day, so nobody can use the form to send a flood.
        // Part of it is kept for people who already have an account (Kelbo
        // included), so strangers asking for links to new addresses from
        // many places can't lock them out for the day (red-team round, 9 Dec
        // 2026). Both lanes together never pass the day's cap.
        const daily = Math.max(1, Math.min(1000, Number(env.DAILY_EMAILS) || 80));
        const kept = Math.min(daily - 1, Math.max(0, Math.round(Number(env.KEPT_EMAILS) || daily * 0.375)));
        const known = await env.DB.prepare("SELECT 1 AS k FROM users WHERE email = ?").bind(email).first();
        const lane = known && (await allow(env, "login-known", "day", DAY, kept)) ? "login-known"
          : (await allow(env, "login-new", "day", DAY, daily - kept)) ? "login-new" : "";
        if (!lane) return refuse("login daily cap", "Sign-in emails are paused for today. Please try again tomorrow.", 429);
        const code = newCode();
        const now = Date.now();
        await env.DB.prepare("INSERT INTO login_tokens (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)").bind(await sha256(code), email, now, now + LINK_LASTS).run();
        // The code rides after the # so it never reaches a server log; the
        // account page reads it and posts it back to /api/login/verify.
        const link = `${page(env, "/account.html")}#t=${code}`;
        try { await sendLink(env, email, link); } catch (err) {
          await env.DB.prepare("DELETE FROM login_tokens WHERE token_hash = ?").bind(await sha256(code)).run();
          // Nothing was sent, so it doesn't use up the day or the address's
          // tries: a mail hiccup must not close sign-in until midnight.
          await giveBack(env, lane, "day", DAY);
          await giveBack(env, "login-email", inbox(email), 15 * MINUTE);
          console.warn("Sign-in email not sent:", err && err.message ? String(err.message).slice(0, 80).replace(/\S+@\S+/g, "(address)") : "error");
          return reply({ ok: false, message: "The sign-in email couldn't be sent just now. Please try again in a minute." }, 502);
        }
        if (ctx && Math.random() < 0.05) ctx.waitUntil(tidyUp(env).catch(() => {}));
        return reply({ ok: true, message: "Check your email for the sign-in link. It works once and runs out in 15 minutes." });
      }

      if (url.pathname === "/api/login/verify") {
        if (!(await allow(env, "verify-ip", line, HOUR, 30))) return refuse("verify rate", SAY.slow, 429);
        const code = String(body.token || "");
        if (!CODE_SHAPE.test(code)) return refuse("code wrong shape", "That sign-in link isn't valid. Ask for a new one.", 400);
        const now = Date.now();
        // One statement marks the link used and reads it, so it can't work twice.
        const used = await env.DB.prepare("UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ? RETURNING email").bind(now, await sha256(code), now).first();
        if (!used) return refuse("code used or expired", "That sign-in link has been used or has run out. Ask for a new one.", 400);
        await env.DB.prepare("INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING").bind(crypto.randomUUID(), used.email, now).run();
        const user = await env.DB.prepare("SELECT id, email, lifetime, sub_active, gifted FROM users WHERE email = ?").bind(used.email).first();
        const session = newCode();
        await env.DB.prepare("INSERT INTO sessions (token_hash, user_id, created_at, refreshed_at, expires_at) VALUES (?, ?, ?, ?, ?)").bind(await sha256(session), user.id, now, now, now + SESSION_LASTS).run();
        return reply({ ok: true, signedIn: true, email: user.email, supporter: isSupporter(user) }, 200, { "Set-Cookie": setCookie(session, SESSION_LASTS) });
      }

      // ---- Everything below needs a signed-in person -------------------
      const { user, hash } = await whoIs(request, env);

      if (url.pathname === "/api/logout") {
        if (hash) await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(hash).run();
        return reply({ ok: true }, 200, { "Set-Cookie": setCookie("", 0) });
      }
      if (!user) return refuse("not signed in", SAY.signIn, 401);

      if (url.pathname === "/api/checkout") {
        if (mode === "off") return refuse("checkout while off", SAY.off, 503);
        const kind = body.kind === "monthly" ? "monthly" : body.kind === "once" ? "once" : "";
        if (!kind) return refuse("unknown kind", SAY.sorry, 400);
        if (user.gifted === 1) return refuse("already gifted", "You're already a Supporter for good. Thank you!", 409);
        if (kind === "once" && user.lifetime === 1) return refuse("already once", "You're already a Supporter. Thank you!", 409);
        if (kind === "monthly" && user.sub_active === 1) return refuse("already monthly", "Your monthly support is already running. Thank you!", 409);
        if (!(await allow(env, "checkout-user", user.id, HOUR, 10))) return refuse("checkout rate", SAY.slow, 429);
        const price = (await supporterPrices(env))[kind];
        if (!price) return refuse("price missing in Stripe", "Supporter isn't set up yet. Please try again later.", 503);
        // One Stripe customer per account, made the first time it's needed.
        let customer = user.stripe_customer;
        if (!customer) {
          const made = await stripe(env, "POST", "/customers", { email: user.email, metadata: { longlight_account: user.id } });
          await env.DB.prepare("UPDATE users SET stripe_customer = ?, updated_at = ? WHERE id = ? AND stripe_customer IS NULL").bind(made.id, Date.now(), user.id).run();
          customer = (await env.DB.prepare("SELECT stripe_customer FROM users WHERE id = ?").bind(user.id).first()).stripe_customer;
        }
        const tag = { kind: `supporter_${kind}` };
        const params = {
          mode: kind === "monthly" ? "subscription" : "payment",
          customer,
          client_reference_id: user.id,
          line_items: [{ price: price.id, quantity: 1 }],
          success_url: page(env, "/thanks.html", { for: "supporter" }),
          cancel_url: page(env, "/support.html"),
          metadata: tag,
          integration_identifier: FLOW.supporter,
          ...PLAIN_CHECKOUT,
        };
        if (kind === "monthly") params.subscription_data = { metadata: tag };
        else params.payment_intent_data = { metadata: tag };
        const session = await stripe(env, "POST", "/checkout/sessions", params);
        if (!String(session.url || "").startsWith("https://checkout.stripe.com/")) throw new Error("Stripe gave an unexpected checkout address");
        return reply({ ok: true, url: session.url });
      }

      if (url.pathname === "/api/portal") {
        if (mode === "off") return refuse("portal while off", SAY.off, 503);
        if (!user.stripe_customer) return refuse("no customer yet", "There's nothing to manage yet.", 409);
        if (!(await allow(env, "portal-user", user.id, HOUR, 20))) return refuse("portal rate", SAY.slow, 429);
        const session = await stripe(env, "POST", "/billing_portal/sessions", { customer: user.stripe_customer, return_url: page(env, "/account.html") });
        if (!String(session.url || "").startsWith("https://billing.stripe.com/")) throw new Error("Stripe gave an unexpected billing address");
        return reply({ ok: true, url: session.url });
      }

      if (url.pathname === "/api/account/delete") {
        // A running monthly payment has to be stopped first, or Stripe
        // would keep charging a card for an account that no longer exists.
        // One that is cancelled but paid to the end of the month is fine.
        const running = user.stripe_customer ? await spares(env, "sub_", user.stripe_customer) : [];
        if (user.sub_active === 1) running.push(user.sub_id);
        for (const id of running) {
          let sub;
          try { sub = await stripe(env, "GET", `/subscriptions/${id}`); } catch (err) {
            console.warn("Subscription not read before a delete:", err.message);
            return refuse("delete, subscription unknown", "Couldn't check your monthly support just now, so nothing was deleted. Please try again in a minute.", 503);
          }
          if (chargesAgain(sub)) return refuse("delete with a running subscription", "Your monthly support is still running. Cancel it first with “Manage billing”, then delete the account.", 409);
        }
        await env.DB.batch([
          env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM login_tokens WHERE email = ?").bind(user.email),
          env.DB.prepare("DELETE FROM users WHERE id = ?").bind(user.id),
          env.DB.prepare("DELETE FROM stripe_events WHERE type = ?").bind(user.stripe_customer || "none"),
        ]);
        return reply({ ok: true }, 200, { "Set-Cookie": setCookie("", 0) });
      }

      return new Response("Not found", { status: 404 });
    } catch (err) {
      console.error("Failed:", err && err.message ? String(err.message).slice(0, 120) : "error");
      return reply({ ok: false, message: SAY.sorry }, 500);
    }
  },
};

// ---------------------------------------------------------------------
// Stripe's messages (the webhook). This is what switches Supporter on and
// off: never the thank-you page, which a person may close early or open
// by hand.
// ---------------------------------------------------------------------
const SUB_SHAPE = /^sub_[A-Za-z0-9]+$/;
const subIsOn = async (env, id) => SUB_ON.includes((await stripe(env, "GET", `/subscriptions/${id}`)).status);
// Someone can open two checkouts and pay both. The users table holds one
// payment and one subscription, so the extra one is noted in stripe_events
// ("spare:<Stripe's id>", with the customer as its type). It takes over if
// the first is undone, and Kelbo can refund it in Stripe.
//
// Stripe can send several messages at the same moment, and another one may be
// handled between any two steps here. So a check and the write that depends on
// it go in one statement or one batch (D1 runs a batch as a single step).
//
// Puts a paid checkout on the account, or notes it as a spare when the account
// already has one. `column` is lifetime_pi or sub_id. A payment that was
// undone before this message came is left out.
async function keepPaid(env, flag, column, id, on, customer, now) {
  const fine = "NOT EXISTS (SELECT 1 FROM stripe_events WHERE id = ?)";
  const [, spare] = await env.DB.batch([
    env.DB.prepare(`UPDATE users SET ${flag} = ?, ${column} = ?, updated_at = ? WHERE stripe_customer = ? AND (${flag} = 0 OR ${column} = ?) AND ${fine}`).bind(on, id, now, customer, id, "undone:" + id),
    env.DB.prepare(`INSERT OR IGNORE INTO stripe_events (id, type, received_at) SELECT ?, stripe_customer, ? FROM users WHERE stripe_customer = ? AND ? = 1 AND ${column} IS NOT ? AND ${fine}`).bind("spare:" + id, now, customer, on, id, "undone:" + id),
  ]);
  if (spare.meta.changes) console.warn("Supporter paid twice by one customer: look for the extra one in Stripe");
}
const dropSpare = (env, id) => env.DB.prepare("DELETE FROM stripe_events WHERE id = ?").bind("spare:" + id);
// Writes down how a subscription stands, then asks Stripe once more: it may
// have been cancelled while the first answer was on its way here. Once it has
// ended, a second one paid by accident takes its place.
async function settleSub(env, id, now) {
  let on = await subIsOn(env, id);
  for (let tries = 0; tries < 3; tries++) {
    await env.DB.prepare("UPDATE users SET sub_active = ?, updated_at = ? WHERE sub_id = ?").bind(on ? 1 : 0, now, id).run();
    const before = on;
    on = await subIsOn(env, id);
    if (on === before) break;
  }
  if (on) return;
  await dropSpare(env, id).run();
  const who = await env.DB.prepare("SELECT stripe_customer FROM users WHERE sub_id = ?").bind(id).first();
  for (const other of who ? await spares(env, "sub_", who.stripe_customer) : []) {
    if (!(await subIsOn(env, other))) { await dropSpare(env, other).run(); continue; }
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET sub_id = ?, sub_active = 1, updated_at = ? WHERE sub_id = ? AND sub_active = 0").bind(other, now, id),
      env.DB.prepare("DELETE FROM stripe_events WHERE id = ? AND EXISTS (SELECT 1 FROM users WHERE sub_id = ?)").bind("spare:" + other, other),
    ]);
    // The same second look for this one. If it has just ended, the next is tried.
    return settleSub(env, other, now);
  }
}
async function spares(env, kind, customer) {
  const { results } = await env.DB.prepare("SELECT id FROM stripe_events WHERE type = ? AND id LIKE ? ORDER BY received_at").bind(customer, `spare:${kind}%`).all();
  return results.map((row) => row.id.slice("spare:".length));
}
async function webhook(request, env) {
  const raw = await readUpTo(request, MAX_WEBHOOK_BYTES);
  if (raw === null) return new Response("Too big", { status: 413 });
  if (!(await signedByStripe(raw, request.headers.get("Stripe-Signature"), env.STRIPE_WEBHOOK_SECRET))) {
    console.warn("Refused: webhook signature");
    return new Response("Bad signature", { status: 400 });
  }
  let event;
  try { event = JSON.parse(raw); } catch { return new Response("Unreadable", { status: 400 }); }
  const thing = event && event.data && event.data.object;
  if (!event || typeof event.id !== "string" || typeof event.type !== "string" || !thing) return new Response("Unreadable", { status: 400 });
  // A test message must never change live records, or the other way round.
  if (Boolean(event.livemode) !== (modeOf(env) === "live")) {
    console.warn("Refused: webhook from the other mode");
    return new Response("Wrong mode", { status: 400 });
  }
  // Stripe sends a message again if it isn't sure we got it. Each one is
  // dealt with once; it is only written down after the work is done, so a
  // failure halfway means Stripe's next try starts again cleanly.
  if (await env.DB.prepare("SELECT 1 AS seen FROM stripe_events WHERE id = ?").bind(event.id).first()) return Response.json({ received: true });
  const now = Date.now();

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const kind = thing.metadata && thing.metadata.kind;
    // Tips need nothing done. A payment that hasn't cleared yet waits for
    // the "async_payment_succeeded" message.
    if ((kind === "supporter_once" || kind === "supporter_monthly") && thing.payment_status !== "unpaid" && typeof thing.customer === "string") {
      if (kind === "supporter_once" && thing.mode === "payment") {
        await keepPaid(env, "lifetime", "lifetime_pi", String(thing.payment_intent || ""), 1, thing.customer, now);
      } else if (kind === "supporter_monthly" && thing.mode === "subscription" && SUB_SHAPE.test(thing.subscription)
        && (await env.DB.prepare("SELECT 1 AS known FROM users WHERE stripe_customer = ?").bind(thing.customer).first())) {
        // This message can come late, after the subscription already ended,
        // so ask how it stands right now.
        await keepPaid(env, "sub_active", "sub_id", thing.subscription, (await subIsOn(env, thing.subscription)) ? 1 : 0, thing.customer, now);
        await settleSub(env, thing.subscription, now);
      }
    }
  } else if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
    // Messages can arrive out of order, so ask Stripe how the subscription
    // stands right now instead of trusting this message's snapshot.
    if (SUB_SHAPE.test(thing.id)) await settleSub(env, thing.id, now);
  } else if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
    // A one-time Supporter payment that was refunded in full, or disputed
    // with the bank, is undone. (A refunded month doesn't end a monthly
    // Supporter: cancelling the subscription does, above.)
    const whole = event.type === "charge.dispute.created" || thing.refunded === true;
    if (whole && typeof thing.payment_intent === "string" && thing.payment_intent) {
      const pi = thing.payment_intent;
      // Paid twice by accident: the other payment still counts, so it takes
      // over here. All one batch, so two refunds at once can't miss each other.
      const other = "(SELECT substr(id, 7) FROM stripe_events WHERE type = users.stripe_customer AND id LIKE 'spare:pi_%' ORDER BY received_at LIMIT 1)";
      await env.DB.batch([
        env.DB.prepare("INSERT OR IGNORE INTO stripe_events (id, type, received_at) VALUES (?, 'undone', ?)").bind("undone:" + pi, now),
        dropSpare(env, pi),
        env.DB.prepare(`UPDATE users SET lifetime = ${other} IS NOT NULL, lifetime_pi = COALESCE(${other}, lifetime_pi), updated_at = ? WHERE lifetime_pi = ?`).bind(now, pi),
        env.DB.prepare("DELETE FROM stripe_events WHERE id LIKE 'spare:pi_%' AND id IN (SELECT 'spare:' || lifetime_pi FROM users WHERE stripe_customer = stripe_events.type)"),
      ]);
    }
  }

  await env.DB.prepare("INSERT OR IGNORE INTO stripe_events (id, type, received_at) VALUES (?, ?, ?)").bind(event.id, event.type.slice(0, 80), now).run();
  return Response.json({ received: true });
}
