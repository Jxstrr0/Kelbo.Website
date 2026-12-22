// Contact form Worker: takes a message from the site's contact form
// (contact.html, "Say hello" in every footer) and emails it to Kelbo with
// Cloudflare Email Routing. No outside form service. It also takes player
// feedback from the Feedback form inside On the Record (Kelbo, 5 Dec 2026),
// with the same checks; those emails say they came from the game. And the
// project form on work.html (8 Dec 2026), whose emails say "Project enquiry".
//
// This copy is the reference. The live one is the contact-form Worker in
// Cloudflare (Workers & Pages > contact-form), served at
// https://contact.longlight.games/; keep the two the same.
//
// Kelbo's email address is NOT in this file or anywhere in the repo. It lives
// only in the Worker's settings in Cloudflare: the TO variable, and the EMAIL
// binding, which is locked so it can only ever send to that one address.
//
// Spam protection: Cloudflare Turnstile (the free "I'm human" check on the
// form; its secret is the TURNSTILE_SECRET setting, never in the repo), a
// hidden "botcheck" box that people never see (bots tick it and get a fake
// "sent"), messages only from the site's own pages, length limits, a size
// limit on the whole upload, a cap on how many messages can be sent in one
// day, and a Cloudflare rate-limit rule on contact.longlight.games. Sending
// to your own verified address is free.
//
// The daily cap needs one extra setting: the SendCounter class at the bottom
// of this file, bound to this Worker as SENDS (a Durable Object: a tiny
// worker with its own storage; free). Without it the form still works, just
// with no daily cap. A message only uses one of the day's places if it is
// really emailed: when a send fails, its place is handed back.
//
// Logs: Workers Logs are on for this Worker (Cloudflare > contact-form >
// Logs). Each refusal logs a short reason, never the name, email or message.
//
// Game update emails (Kelbo, 13 Dec 2026): the "Get update emails" box on
// longlight.games posts kind=updates with an email address. The Worker
// emails that address a confirm link through Resend (the studio's
// longlight.games sending domain), and only when the person opens it and
// presses "Yes" is the address added to the Resend segment UPDATES_SEGMENT.
// Kelbo sends the update emails himself as Resend broadcasts, which carry
// Resend's own unsubscribe link. The link is signed with SIGNUP_SECRET and
// lasts a week, so nothing is stored here until it's confirmed. Settings
// (in Cloudflare, never in the repo): RESEND_KEY (secret), SIGNUP_SECRET
// (secret), UPDATES_SEGMENT (the segment's id). Missing any of them, the
// box answers "not open yet" and nothing is sent.

import { DurableObject } from "cloudflare:workers";

// The pages allowed to send, and how each one's emails are labelled. The
// Turnstile pass must come from the same address (passedCheck, below).
const SITES = ["https://longlight.games", "https://ontherecord.longlight.games"];
const FROM_PAGE = {
  "https://longlight.games": { subject: "longlight.games", line: "Sent from the contact form on longlight.games" },
  "https://ontherecord.longlight.games": { subject: "On the Record feedback", line: "Sent from the Feedback form in On the Record" },
};
// The project form on longlight.games/work.html (Work with Longlight, Kelbo,
// 8 Dec 2026) sends kind=work. Its emails get their own subject so paid work
// stands out in the inbox. The page folds the organization, project type,
// budget and timeline into the top of the message, so they arrive below the
// marker with everything else the visitor typed.
const WORK_FORM = { subject: "Project enquiry", line: "Sent from the Work with Longlight form on longlight.games" };
const LIMITS = { name: 100, email: 200, message: 5000 };
// The biggest upload the Worker will read. A full-length message in any
// language fits: 5,000 Chinese or Japanese characters come to about 45 KB in
// the worst case (a form sent without JavaScript spells each one out as nine
// characters). 64 KB leaves room and still stops someone posting megabytes.
const MAX_BODY_BYTES = 64 * 1024;
// The most messages the form will email in one day (UTC). Turnstile and the
// rate-limit rule stop ordinary bots; this limits the damage if someone gets
// past both, so the inbox can't be flooded.
const DAILY_CAP = 50;
// Confirm emails for game updates: at most this many a UTC day (their own
// count, apart from the contact form's), so the box can't be used to flood
// strangers' inboxes from the studio's address.
const UPDATES_DAILY_CAP = 40;
// And at most this many a day to any one address, so nobody can fill a
// stranger's inbox with them.
const UPDATES_PER_PERSON = 2;
// How long a confirm link works.
const CONFIRM_DAYS = 7;
const WORKER_URL = "https://contact.longlight.games";

// Characters nobody can see, which have no business in a name or a message:
// soft hyphens, zero-width spaces, direction marks, blank "filler" letters,
// and above all the Unicode "tag" characters (the last range), which can
// spell out a whole hidden sentence that a person never sees but a program
// reading the inbox would. The two joiners real writing needs are NOT in
// this list: \u200c and \u200d (Persian and Indian scripts, family emoji).
// One cost: the flags of England, Scotland and Wales are built from tag
// characters, so those three arrive as a plain black flag.
// (String.raw keeps the \u codes as written, ready for the RegExp below.)
const UNSEEN = String.raw`\u00ad\u034f\u061c\u115f\u1160\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u3164\ufeff\uffa0\ufff9-\ufffb\u{1d173}-\u{1d17a}\u{e0000}-\u{e007f}`;
// For the name: the list above plus every control character and line break.
const UNSEEN_IN_NAME = new RegExp(String.raw`[\u0000-\u001f\u007f-\u009f\u2028\u2029${UNSEEN}]+`, "gu");
// For the message: the same, but ordinary line breaks (\n) and tabs stay.
const UNSEEN_IN_MESSAGE = new RegExp(String.raw`[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f${UNSEEN}]`, "gu");
// "Variation selectors" pick the shape of the character before them (a
// colour emoji, a variant of a Japanese name character), so one is fine. A
// run of them is a known way to hide data, so only the first of a run stays.
const SELECTOR_RUN = /([\ufe00-\ufe0f\u{e0100}-\u{e01ef}])[\ufe00-\ufe0f\u{e0100}-\u{e01ef}]+/gu;

export default {
  async fetch(request, env) {
    // The Resend key was saved in Cloudflare as "resend_key" (small letters,
    // 13 Dec 2026). Either spelling works, so nobody has to paste it again.
    if (!env.RESEND_KEY && env.resend_key) env = { ...env, RESEND_KEY: env.resend_key };
    const origin = request.headers.get("Origin") || "";
    const allowed = SITES.includes(origin);
    const cors = allowed ? { "Access-Control-Allow-Origin": origin, Vary: "Origin" } : {};
    const wantsJson = (request.headers.get("Accept") || "").includes("application/json");

    // Answer in the form main.js expects, or as a small page when the form
    // was posted without JavaScript. `text` is always one of the fixed
    // sentences in this file, never anything the visitor typed.
    function reply(ok, text, status) {
      if (wantsJson) {
        return Response.json({ success: ok, message: text }, { status, headers: cors });
      }
      const page = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${ok ? "Message sent" : "Not sent"} · Longlight Interactive</title>
<body style="font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 16px">
<p>${text}</p><p><a href="https://longlight.games/">Back to Longlight Interactive</a></p>`;
      return new Response(page, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
    // A refusal worth seeing in the logs: note why (never what was sent), then answer.
    function refuse(why, text, status) {
      console.warn("Refused:", why);
      return reply(false, text, status);
    }

    // The confirm link in an update sign-up email (see the top of this file).
    const path = new URL(request.url).pathname;
    if (path === "/confirm") return confirmUpdates(request, env);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Accept" } });
    // Someone opening the bare address in a browser is sent to the contact page.
    if (request.method === "GET" || request.method === "HEAD") return Response.redirect("https://longlight.games/contact.html", 302);
    // Any other method that isn't a form post gets a plain 404.
    if (request.method !== "POST") return new Response("Not found", { status: 404 });
    if (!allowed) return refuse("wrong origin", "Please send your message from longlight.games.", 403);

    // Too big to be a real message: refuse before reading any of it.
    if (Number(request.headers.get("Content-Length") || 0) > MAX_BODY_BYTES) {
      return refuse("too big (stated size)", "That message is too long.", 413);
    }

    let form;
    try {
      // The size above is only what the sender claims, so the upload is also
      // counted as it arrives and dropped the moment it goes over.
      const body = await readUpTo(request, MAX_BODY_BYTES);
      if (!body) return refuse("too big (counted)", "That message is too long.", 413);
      form = await new Response(body, { headers: { "Content-Type": request.headers.get("Content-Type") || "" } }).formData();
    } catch { return refuse("unreadable", "That message couldn't be read.", 400); }
    const field = (k) => String(form.get(k) || "").trim();
    const name = tidy(field("name")), email = field("email");
    // The message keeps its line breaks and tabs; other invisible characters go.
    // (Every kind of line break becomes a plain \n first.)
    const message = field("message").replace(/\r\n?|[\u2028\u2029]/g, "\n").replace(UNSEEN_IN_MESSAGE, "").replace(SELECTOR_RUN, "$1").trim();

    // A bot filled in the hidden box: say "sent" so it moves on, send nothing.
    if (form.get("botcheck")) return reply(true, "Sent. Thanks for reaching out!", 200);

    // Turnstile: ask Cloudflare whether this visitor passed the check. A
    // script can fake the Origin header, but it can't fake a pass.
    if (!(await passedCheck(form.get("cf-turnstile-response"), request, env, new URL(origin).hostname))) {
      return refuse("turnstile", "Please tick the “I'm human” check above Send, then try again.", 403);
    }

    // The game updates box (longlight.games only): just an email address.
    if (field("kind") === "updates") {
      if (origin !== "https://longlight.games") return refuse("updates from elsewhere", "Please sign up on longlight.games.", 403);
      return askToConfirm(email, env, reply, refuse);
    }

    if (!name || !message) return reply(false, "Please fill in your name and a message.", 400);
    if (name.length > LIMITS.name || email.length > LIMITS.email || message.length > LIMITS.message) {
      return refuse("field too long", "That message is too long.", 400);
    }
    // One address, made of letters and digits (in any alphabet) and the few
    // marks real addresses use. Commas, semicolons, brackets and quotes are
    // refused, so the "reply to" line can only ever hold one plain address.
    const emailOk = /^[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+$/u.test(email) && tidy(email) === email;
    if (email && !emailOk) return reply(false, "That email address doesn't look right.", 400);

    // The day is read once, so a place handed back below goes to the same
    // day's count even if midnight (UTC) passes while the email is sending.
    const day = new Date().toISOString().slice(0, 10);
    if (!(await underDailyCap(env, day))) {
      return refuse("daily cap", "The form has had a lot of messages today. Please try again tomorrow.", 429);
    }

    // Which form it came from: the project form (only on longlight.games),
    // or the page's usual label. The words come from this file, never the visitor.
    const label = origin === "https://longlight.games" && field("kind") === "work" ? WORK_FORM : FROM_PAGE[origin];

    try {
      await env.EMAIL.send({
        from: { email: "form@longlight.games", name: "Longlight contact form" },
        to: env.TO,
        ...(emailOk ? { replyTo: { email, name } } : {}),
        subject: label === WORK_FORM ? `${WORK_FORM.subject} from ${name}` : `New message from ${name} (${label.subject})`,
        // The sender's details go first, above the marker, so nothing typed
        // into the message can pass itself off as them.
        text: `From: ${name}\nEmail: ${email || "(none left)"}\n${label.line}\n\n----- Message -----\n${message}`,
      });
    } catch (err) {
      // Only the kind of error: the mail service's own words can hold the
      // address the mail was going to, and logs are kept.
      console.error("Send failed:", (err && err.name) || "error");
      // Nothing was emailed, so this message shouldn't use up one of the
      // day's places: a mail hiccup must not close the form until midnight.
      await giveSlotBack(env, day);
      return reply(false, "That didn't send. Please try again in a minute.", 502);
    }
    return reply(true, "Sent. Thanks for reaching out!", 200);
  },
};

// Makes a short field safe for an email's subject and "reply to" lines: swaps
// out characters nobody can see but that can cause mischief (line breaks and
// other control characters, the marks that make text display backwards, and
// zero-width characters that can hide inside a name to disguise it).
// The full list is UNSEEN, near the top of this file; the two joiners real
// writing needs are kept: \u200c and \u200d (Persian and Indian scripts,
// and family emoji).
function tidy(s) {
  return s.replace(UNSEEN_IN_NAME, " ").replace(SELECTOR_RUN, "$1").trim();
}

// Reads the upload piece by piece and gives up (returns null) as soon as it
// passes `max` bytes, so an oversized post is never held in memory.
async function readUpTo(request, max) {
  if (!request.body) return new Blob([]);
  const reader = request.body.getReader();
  const pieces = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    pieces.push(value);
  }
  return new Blob(pieces);
}

// True while today's count of sent messages is under DAILY_CAP, and adds one
// to the count. The counting is done by SendCounter (below), so it stays
// exact even when messages arrive at the same moment. If SENDS isn't set up
// or can't be reached, the message is let through: Turnstile is still the
// main guard, and a storage hiccup shouldn't break the form.
async function underDailyCap(env, day, name = "contact-form", cap = DAILY_CAP, who = "", each = 0) {
  if (!env.SENDS) return true;
  try {
    const counter = env.SENDS.get(env.SENDS.idFromName(name));
    return await counter.take(day, cap, who, each);
  } catch (err) {
    console.error("Daily cap check failed:", err && err.message);
    return true;
  }
}

// Hands back the place a message took when its email then failed to send. If
// the counter can't be reached the place just stays used: the cap can end up
// a little stricter that day, never looser.
async function giveSlotBack(env, day, name = "contact-form", who = "") {
  if (!env.SENDS) return;
  try {
    const counter = env.SENDS.get(env.SENDS.idFromName(name));
    await counter.giveBack(day, who);
  } catch (err) {
    console.error("Daily cap hand-back failed:", err && err.message);
  }
}

// Keeps the day's count of sent messages (UTC day). A Durable Object deals
// with one call at a time and has its own storage, so two messages arriving
// together can never both read the same count. (The earlier KV counter could:
// ten messages sent at once were counted as one.)
export class SendCounter extends DurableObject {
  // Takes one of the day's slots. True if there was one left, false at the
  // cap. Other calls wait while this one reads and writes the count.
  // `who` (a fingerprint, never an address) may take at most `each` of them:
  // past that the answer is "enough" and nothing is counted. The
  // fingerprints go when the next day's count starts.
  async take(day, cap, who = "", each = 0) {
    let today = await this.ctx.storage.get("today");
    if (!today || today.day !== day) today = { day, count: 0 };
    const mine = who ? (today.who?.[who] || 0) : 0;
    if (who && mine >= each) return "enough";
    if (today.count >= cap) return false;
    today.count += 1;
    if (who) today.who = { ...today.who, [who]: mine + 1 };
    await this.ctx.storage.put("today", today);
    return true;
  }

  // Hands one place back (the email it was taken for never went out). Only
  // for the day it was taken on, and the count never goes below zero.
  async giveBack(day, who = "") {
    const today = await this.ctx.storage.get("today");
    if (!today || today.day !== day || today.count < 1) return;
    today.count -= 1;
    if (who && today.who?.[who]) today.who[who] -= 1;
    await this.ctx.storage.put("today", today);
  }
}

// True when Cloudflare confirms the Turnstile pass is real, fresh and for
// the page that sent the message (`host`, from its Origin). No secret set,
// or Cloudflare unreachable: refuse (fail closed).
async function passedCheck(token, request, env, host) {
  if (!token || !env.TURNSTILE_SECRET) return false;
  const body = new FormData();
  body.append("secret", env.TURNSTILE_SECRET);
  body.append("response", String(token));
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) body.append("remoteip", ip);
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body });
    const out = await res.json();
    return out.success === true && out.hostname === host;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------
// Game update emails (see the top of this file)
// ---------------------------------------------------------------------
const ALMOST_DONE = "Almost done: check your inbox for a confirm link.";
const EMAIL_SHAPE = /^[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+$/u;

// Step 1: someone typed their address in the box. Email them a signed link.
// The answer is the same whether or not the address is already on the list,
// so the box can't be used to find out who is.
async function askToConfirm(rawEmail, env, reply, refuse) {
  if (!env.RESEND_KEY || !env.SIGNUP_SECRET || !env.UPDATES_SEGMENT) {
    return refuse("updates not set up", "Update emails aren't open yet. Please check back soon.", 503);
  }
  const email = rawEmail.toLowerCase();
  if (!email || email.length > LIMITS.email || !EMAIL_SHAPE.test(email) || tidy(email) !== email) {
    return reply(false, "That email address doesn't look right.", 400);
  }
  const day = new Date().toISOString().slice(0, 10);
  // Counted by a fingerprint of the address (without any +tag), new each day.
  const who = (await sign(env.SIGNUP_SECRET, `person|${day}|${email.replace(/\+[^@]*@/, "@")}`)).slice(0, 22);
  const place = await underDailyCap(env, day, "updates", UPDATES_DAILY_CAP, who, UPDATES_PER_PERSON);
  // They have their links already: the same answer, and no third email.
  if (place === "enough") return reply(true, ALMOST_DONE, 200);
  if (!place) {
    return refuse("updates daily cap", "Lots of people signed up today. Please try again tomorrow.", 429);
  }
  const until = Math.floor(Date.now() / 1000) + CONFIRM_DAYS * 86400;
  const sig = await sign(env.SIGNUP_SECRET, `${email}|${until}`);
  const link = `${WORKER_URL}/confirm?e=${encodeURIComponent(email)}&u=${until}&s=${sig}`;
  const ok = await resend(env, "POST", "/emails", {
    from: "Longlight Interactive <updates@longlight.games>",
    to: [email],
    subject: "Confirm your Longlight update emails",
    text:
      "Someone (hopefully you) asked for emails when Longlight Interactive's games update.\n\n" +
      `To say yes, open this link and press the button:\n${link}\n\n` +
      `The link works for ${CONFIRM_DAYS} days. If it wasn't you, ignore this email: you won't hear from us again.\n\n` +
      "Longlight Interactive, Saskatoon\nhttps://longlight.games/",
  });
  if (!ok) {
    await giveSlotBack(env, day, "updates", who);
    return reply(false, "That didn't send. Please try again in a minute.", 502);
  }
  return reply(true, ALMOST_DONE, 200);
}

// Step 2: the link from the email. GET shows a page with a "Yes" button
// (so a mail program that opens links on its own can't sign anyone up);
// POST, from that button, adds the address to the list.
async function confirmUpdates(request, env) {
  const page = (title, body, status = 200) =>
    new Response(
      `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${title} · Longlight Interactive</title>
<body style="font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 16px">${body}
<p><a href="https://longlight.games/">Back to Longlight Interactive</a></p>`,
      { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" } },
    );
  if (request.method !== "GET" && request.method !== "POST") return new Response("Not found", { status: 404 });
  if (!env.RESEND_KEY || !env.SIGNUP_SECRET || !env.UPDATES_SEGMENT) return page("Not open yet", "<p>Update emails aren't open yet.</p>", 503);

  let q;
  if (request.method === "POST") {
    // Three short fields at most: anything bigger than 2 KB isn't from the button.
    let body = null;
    try { body = await readUpTo(request, 2048); } catch {}
    if (!body) return page("Not signed up", "<p>That link didn't work.</p>", 413);
    q = new URLSearchParams(await body.text());
  } else {
    q = new URL(request.url).searchParams;
  }
  const email = String(q.get("e") || "").toLowerCase();
  const until = String(q.get("u") || "");
  const sig = String(q.get("s") || "");
  const fresh = /^\d{9,11}$/.test(until) && Number(until) >= Date.now() / 1000;
  const real = fresh && EMAIL_SHAPE.test(email) && /^[A-Za-z0-9_-]{20,100}$/.test(sig) && (await checkSig(env.SIGNUP_SECRET, `${email}|${until}`, sig));
  if (!real) {
    console.warn("Refused:", fresh ? "confirm link not genuine" : "confirm link expired");
    return page("Link expired", "<p>That link has expired or isn't complete. Sign up again on longlight.games for a fresh one.</p>", 400);
  }
  if (request.method === "GET") {
    // Everything put in the page is checked above: digits, a signature of
    // letters, digits, - and _, and an address that passed EMAIL_SHAPE (no
    // < > " or &), so it can't break out of the HTML.
    return page(
      "Confirm",
      `<p>Get an email when Longlight Interactive's games update?</p>
<form method="POST" action="/confirm"><input type="hidden" name="e" value="${email}"><input type="hidden" name="u" value="${until}"><input type="hidden" name="s" value="${sig}">
<button type="submit" style="font:inherit;padding:.6em 1.2em;border-radius:999px;border:0;background:#7B3FC4;color:#fff">Yes, send me updates</button></form>
<p style="font-size:15px;opacity:.8">Every email has an unsubscribe link. See <a href="https://longlight.games/privacy.html">privacy</a>.</p>`,
    );
  }
  // Add the contact to the segment. If it's already there (signed up before,
  // or unsubscribed and now back), switch it on and make sure it's in the segment.
  const id = encodeURIComponent(email);
  let ok = await resend(env, "POST", "/contacts", { email, unsubscribed: false, segments: [{ id: env.UPDATES_SEGMENT }] });
  if (!ok) {
    ok = (await resend(env, "PATCH", `/contacts/${id}`, { unsubscribed: false })) &&
      (await resend(env, "POST", `/contacts/${id}/segments/${encodeURIComponent(env.UPDATES_SEGMENT)}`, null, true));
  }
  if (!ok) return page("Not signed up", "<p>That didn't work this time. Please open the link again in a minute.</p>", 502);
  return page("Signed up", "<p>You're on the list. You'll get an email when a Longlight game has a new release.</p>");
}

// One call to Resend's API. True if it worked. `okIfThere` also counts
// "already there" (409) as working. Logs only the status, never the address.
async function resend(env, method, path, body, okIfThere = false) {
  try {
    const res = await fetch("https://api.resend.com" + path, {
      method,
      headers: { Authorization: `Bearer ${env.RESEND_KEY}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (res.ok || (okIfThere && res.status === 409)) return true;
    console.error("Resend said no:", method, path.split("/")[1], res.status);
    return false;
  } catch (err) {
    console.error("Resend unreachable:", (err && err.name) || "error");
    return false;
  }
}

// The confirm link's signature: an HMAC-SHA256 of "email|until" with
// SIGNUP_SECRET, in URL-safe base64. checkSig compares in constant time.
async function hmacKey(secret) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
async function sign(secret, text) {
  const bytes = new Uint8Array(await crypto.subtle.sign("HMAC", await hmacKey(secret), new TextEncoder().encode(text)));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function checkSig(secret, text, sig) {
  try {
    const b64 = sig.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
    return await crypto.subtle.verify("HMAC", await hmacKey(secret), bytes, new TextEncoder().encode(text));
  } catch {
    return false;
  }
}
