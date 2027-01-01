/* ======================================================================
   TIPS, SIGN-IN AND SUPPORTER (support.html, thanks.html, account.html,
   workbench.html)
   ----------------------------------------------------------------------
   This file talks to the account Worker (.github/worker/account.js, live
   at the address in API below). The Worker holds the Stripe key; this page
   never does. All this file ever gets back is a yes or no, an email
   address to show "signed in as", or the address of a page on Stripe to
   send the visitor to.

   The switch. LIVE below is true since Kelbo said go (8 Dec 2026): the
   tip form, Supporter and sign-in show for everyone, once the Worker
   reports it holds a live Stripe key. Set it to false (and PAY_LIVE in
   check-site.mjs) and the site goes back to the one "Leave a tip" link,
   with nothing here running. ?pay=test shows the test screens, but only
   while the Worker holds a Stripe TEST key ("Test mode" strip, no real
   money). ?pay=off switches that back.

   Two safety rules, checked by the Site check too:
   - API is the only place this file sends anything.
   - A visitor is only ever sent on to an address that starts with one of
     the two Stripe addresses below (Stripe's checkout, and Stripe's
     page for managing or cancelling).
   ====================================================================== */
(function () {
  "use strict";

  const API = "https://account.longlight.games";
  const LIVE = true;
  const CHECKOUT = "https://checkout.stripe.com/";
  const BILLING = "https://billing.stripe.com/";

  const one = (selector, root) => (root || document).querySelector(selector);
  const all = (selector, root) => [...(root || document).querySelectorAll(selector)];

  // ---- The switch -----------------------------------------------------
  let want = LIVE ? "live" : "off";
  try {
    const asked = new URLSearchParams(location.search).get("pay");
    if (asked === "test") sessionStorage.setItem("kelbo.pay", "test");
    if (asked === "off") sessionStorage.removeItem("kelbo.pay");
    if (sessionStorage.getItem("kelbo.pay") === "test") want = "test";
  } catch (e) {}
  if (want === "off") return;

  // Shown inside a frame on someone else's site, the buttons stay as plain
  // as they were: a frame could dress them up as something else.
  let framed = true;
  try { framed = window.top === null || window.top !== window.self; } catch (e) { framed = true; }
  if (framed) return;

  // ---- Talking to the Worker -------------------------------------------
  // GET when there's nothing to send, POST (as JSON) when there is. The
  // sign-in cookie rides along (credentials). A refusal comes back as an
  // error carrying the Worker's own plain sentence when it sent one.
  async function ask(path, body) {
    const init = { credentials: "include", headers: {} };
    if (body !== undefined) {
      init.method = "POST";
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const response = await fetch(API + path, init);
    let data = null;
    try { data = await response.json(); } catch (e) {}
    if (!response.ok || !data || !data.ok) {
      const problem = new Error((data && data.message) || "HTTP " + response.status);
      problem.fromServer = Boolean(data && data.message);
      throw problem;
    }
    return data;
  }
  const sorry = (err) => (err && err.fromServer ? err.message : "That didn't work. Please try again in a minute.");
  // Leave for a page on Stripe, and only for a page on Stripe.
  function leaveFor(url, start) {
    if (typeof url !== "string" || !url.startsWith(start)) throw new Error("Unexpected address");
    location.assign(url);
  }
  // 300 -> "C$3", 1550 -> "C$15.50"
  const money = (cents) => "C$" + (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
  function say(node, text, kind) {
    if (!node) return;
    node.textContent = text;
    node.className = "pay-status" + (kind ? " is-" + kind : "");
  }
  // Coming back from Stripe with the Back button, the browser may show the
  // page as it was left, with its buttons still switched off. Wake them.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    for (const button of all("[data-pay-busy]")) { button.disabled = false; button.removeAttribute("data-pay-busy"); }
    for (const node of all(".pay-status")) node.textContent = "";
  });
  function busy(button, on) {
    if (!button) return;
    button.disabled = on;
    if (on) button.setAttribute("data-pay-busy", ""); else button.removeAttribute("data-pay-busy");
  }
  // Links between these pages keep ?pay=test while testing.
  const here = (path) => (want === "test" ? path.replace(/(#|$)/, "?pay=test$1") : path);

  // ---- Support page: the tip amounts ------------------------------------
  function setUpTips(config) {
    const form = one("[data-tip-form]");
    if (!form) return;
    const fallback = one("[data-tip-fallback]");
    const other = one("[data-tip-other]", form);
    const input = one("[data-tip-amount]", form);
    const status = one("[data-tip-status]", form);
    const button = one('button[type="submit"]', form);
    const min = config.tip.min, max = config.tip.max;
    if (fallback) fallback.hidden = true;
    form.hidden = false;
    const picked = () => (one('input[name="tip"]:checked', form) || {}).value;
    form.addEventListener("change", () => {
      other.hidden = picked() !== "other";
      if (!other.hidden) input.focus();
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const cents = picked() === "other" ? Math.round(Number(input.value) * 100) : Number(picked());
      if (!Number.isInteger(cents) || cents < min || cents > max) {
        say(status, "Pick an amount from " + money(min) + " to " + money(max) + ".", "error");
        return;
      }
      busy(button, true);
      say(status, "Opening Stripe…");
      try {
        leaveFor((await ask("/api/tip", { amount: cents })).url, CHECKOUT);
      } catch (err) {
        console.error("Tip didn't start:", err);
        say(status, sorry(err), "error");
        busy(button, false);
      }
    });
  }

  // ---- Support page: become a Supporter ---------------------------------
  function setUpSupporter(config, me) {
    const box = one("[data-supporter]");
    if (!box) return;
    const prices = config.prices || {};
    if (!prices.once && !prices.monthly) return; // not set up in Stripe yet
    box.hidden = false;
    const status = one("[data-supporter-status]", box);
    const signIn = one("[data-supporter-signin]", box);
    const have = one("[data-supporter-have]", box);
    const words = { once: (p) => money(p.amount) + " once", monthly: (p) => money(p.amount) + " a month" };
    let offered = 0;
    for (const button of all("[data-supporter-buy]", box)) {
      const kind = button.getAttribute("data-supporter-buy");
      const price = prices[kind];
      // Nothing to offer: no such price, or this account already has it.
      const has = me.signedIn && (me.gifted || (kind === "once" ? me.once : me.monthly));
      if (!price || !words[kind] || has) { button.hidden = true; continue; }
      button.textContent = words[kind](price);
      button.hidden = false;
      offered++;
      if (!me.signedIn) { button.disabled = true; continue; }
      button.addEventListener("click", async () => {
        busy(button, true);
        say(status, "Opening Stripe…");
        try {
          leaveFor((await ask("/api/checkout", { kind })).url, CHECKOUT);
        } catch (err) {
          console.error("Checkout didn't start:", err);
          say(status, sorry(err), "error");
          busy(button, false);
        }
      });
    }
    if (signIn) signIn.hidden = me.signedIn;
    if (have) have.hidden = !me.supporter;
    // Paying monthly and offered one-time: say the monthly doesn't stop.
    const keeps = one("[data-supporter-keeps]", box);
    if (keeps) keeps.hidden = !(me.signedIn && me.monthly && prices.once && !me.once && !me.gifted);
    const buttons = one("[data-supporter-buttons]", box);
    if (buttons && !offered) buttons.hidden = true;
    // "Become a Supporter" links here (support.html#supporter), but the box
    // was hidden when the browser looked for it. Go there now, unless the
    // visitor has already started scrolling.
    if (location.hash === "#supporter" && scrollY < 10) box.scrollIntoView();
  }

  // ---- This phone's Supporter note -----------------------------------------
  // The small "thanks" mark in every page's footer (setUpSupporterMark
  // in main.js) reads this note on the visitor's own phone, so the site
  // never has to ask the Worker on every page. It only says a kind and
  // how long it lasts: no email, nothing that identifies anyone.
  function rememberSupporter(who) {
    try {
      if (!who || !who.supporter) { localStorage.removeItem("kelbo.supporter"); return; }
      // One-time support lasts; monthly lasts until its next date, plus
      // three days for Stripe's card retries. The account page, the thank-you
      // page and the Workbench all update it, so the Games page knows a new
      // Supporter straight away.
      const lasts = who.once || who.gifted;
      const end = lasts ? null : (who.monthlyRenews || who.monthlyEnds || 0) * 1000;
      const until = lasts ? null : (end ? end + 3 * 86400000 : Date.now() + 35 * 86400000);
      localStorage.setItem("kelbo.supporter", JSON.stringify({ kind: who.gifted ? "gifted" : who.once ? "once" : "monthly", until }));
    } catch (e) {}
  }
  function forgetSupporter() { try { localStorage.removeItem("kelbo.supporter"); } catch (e) {} }

  // ---- Thank-you page ----------------------------------------------------
  async function setUpThanks() {
    const box = one("[data-thanks]");
    if (!box) return;
    const what = new URLSearchParams(location.search).get("for");
    const line = one("[data-thanks-line]");
    const status = one("[data-thanks-status]", box);
    if (what !== "supporter") return; // a tip: the page's own words are right
    one("[data-thanks-title]").textContent = "Thank you, Supporter";
    // The wall's letters are sized by --w: see "Painted elevator" in style.css
    one(".page-head").style.setProperty("--w", "8.23"); // wallWidth("Thank you, Supporter")
    line.textContent = "Your payment went through. Supporter is tied to your account, so it follows you to every Longlight game on any device you sign in on.";
    say(status, "Switching Supporter on…");
    // Stripe tells the Worker about the payment a moment after sending the
    // visitor back here, so look a few times before giving up.
    for (let tries = 0; tries < 10; tries++) {
      try {
        const me = await ask("/api/me");
        if (!me.signedIn) { say(status, "Sign in on the account page to see your Supporter status."); return; }
        if (me.supporter) { rememberSupporter(me); say(status, "Supporter is on. Thank you!", "done"); return; }
      } catch (err) { console.error("Couldn't check Supporter:", err); }
      await new Promise((r) => setTimeout(r, 2000));
    }
    say(status, "Supporter can take a minute to switch on. Your account page will show it.");
  }

  // ---- Account page ------------------------------------------------------
  async function setUpAccount(config) {
    const root = one("[data-account]");
    if (!root) return;
    const status = one("[data-account-status]", root);
    const show = (name) => { for (const view of all("[data-account-view]", root)) view.hidden = view.getAttribute("data-account-view") !== name; };

    // Arriving from the emailed link: the one-time code is after the #.
    // Take it out of the address bar straight away, then swap it for a sign-in.
    let code = (location.hash.match(/^#t=([A-Za-z0-9_-]{43})$/) || [])[1];
    let linkFailed = null;
    let turnedDown = false;
    if (code) {
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      // A link signs in whoever opens it, so a stranger could ask for a link
      // to their own address and send it to someone else, who would then be
      // signed in to the stranger's account without noticing (red-team
      // round, 11 Dec 2026). If this browser didn't ask for a link in the
      // last 20 minutes, ask before using it. One tap; same browser, no ask.
      if (!askedHere()) {
        show("confirm");
        const yes = await new Promise((resolve) => {
          one("[data-account-confirm-yes]", root).addEventListener("click", () => resolve(true), { once: true });
          one("[data-account-confirm-no]", root).addEventListener("click", () => resolve(false), { once: true });
        });
        if (!yes) { code = null; turnedDown = true; }
      }
    }
    if (code) {
      show("working");
      try { await ask("/api/login/verify", { token: code }); }
      catch (err) { console.error("Sign-in link didn't work:", err); linkFailed = err; }
    }

    // A sign-in link opened in a tab that already shows this page only
    // changes the part after the #, which doesn't reload it. Reload, so
    // the link is read like any other.
    window.addEventListener("hashchange", () => { if (/^#t=/.test(location.hash)) location.reload(); });

    let me = { signedIn: false };
    try { me = await ask("/api/me"); } catch (err) { console.error("Couldn't read the account:", err); }
    // A link often gets opened twice (tapped twice, or the mail app opens
    // it once and Safari again). The second open finds it already used,
    // but the first one already signed the person in on this phone, so
    // there is nothing to complain about. Only show the problem when it
    // actually left them signed out.
    if (linkFailed && !me.signedIn) say(status, sorry(linkFailed), "error");
    if (turnedDown) say(status, "That link wasn't used, so nothing changed. To sign in, ask for a link of your own below.");
    if (me.signedIn) showSignedIn(me); else { if (me.ok) forgetSupporter(); showSignIn(); }

    function showSignIn() {
      show("signin");
      const form = one("[data-account-form]", root);
      const button = one('button[type="submit"]', form);
      const formStatus = one("[data-account-form-status]", form);
      // The "I'm human" check, when the Worker asks for one. Its script is
      // loaded by the page; wait for it, then draw the box.
      let widget = null;
      const spot = one("[data-account-check]", form);
      if (config.check && spot) {
        spot.hidden = false;
        const draw = () => { widget = window.turnstile.render(spot, { sitekey: config.check, theme: "auto", size: "flexible" }); };
        if (window.turnstile) draw();
        else { let n = 0; const t = setInterval(() => { if (window.turnstile) { clearInterval(t); draw(); } else if (++n > 100) clearInterval(t); }, 100); }
      }
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const email = one('input[type="email"]', form).value.trim();
        if (!email) return;
        let check;
        if (config.check) {
          check = widget !== null && window.turnstile ? window.turnstile.getResponse(widget) : "";
          if (!check) { say(formStatus, "One moment: the “I'm human” check is still running. Try again once it shows a tick.", "error"); return; }
        }
        busy(button, true);
        say(formStatus, "Sending…");
        try {
          const sent = await ask("/api/login", { email, check });
          rememberAsking();
          form.reset();
          say(formStatus, sent.message || "Check your email for the sign-in link.", "done");
        } catch (err) {
          console.error("Sign-in email didn't send:", err);
          say(formStatus, sorry(err), "error");
        } finally {
          busy(button, false);
          // Each pass works once, so get a fresh one for the next try.
          if (widget !== null && window.turnstile) window.turnstile.reset(widget);
        }
      });
    }

    // "This browser asked for a sign-in link": only a time, kept on this
    // phone for 20 minutes and used once. Nothing about who asked.
    function rememberAsking() { try { localStorage.setItem("kelbo.linkAsked", String(Date.now())); } catch (e) {} }
    function askedHere() {
      try {
        const at = Number(localStorage.getItem("kelbo.linkAsked"));
        localStorage.removeItem("kelbo.linkAsked");
        return at > 0 && Date.now() - at < 20 * 60000 && at <= Date.now();
      } catch (e) { return false; }
    }

    function showSignedIn(who) {
      show("in");
      rememberSupporter(who);
      one("[data-account-email]", root).textContent = who.email;
      const kinds = [who.gifted ? "for good" : "", who.once ? "one-time" : "", who.monthly ? "monthly" : ""].filter(Boolean).join(" and ");
      one("[data-account-supporter]", root).textContent = who.supporter
        ? "You're a Supporter (" + kinds + "). Thank you! It's switched on in every Longlight game where you're signed in."
        : "You're not a Supporter yet. The games on the Games page stay free either way.";
      one("[data-account-become]", root).hidden = who.supporter;
      one("[data-account-workbench]", root).hidden = !who.supporter;
      // "Renews on 8 January 2027" or "Ends on ...", for monthly support
      // only (one-time support never ends, and buying it doesn't stop the
      // monthly). The date comes from Stripe.
      const renew = one("[data-account-renew]", root);
      const when = who.monthlyEnds || who.monthlyRenews || 0;
      if (renew && when) {
        const day = new Date(when * 1000).toLocaleDateString("en-CA", { day: "numeric", month: "long", year: "numeric" });
        renew.textContent = who.monthlyEnds
          ? "Monthly support is cancelled. It stays on until " + day + ", then stops."
          : "Monthly support renews on " + day + ".";
        renew.hidden = false;
      }
      const inStatus = one("[data-account-in-status]", root);

      const billing = one("[data-account-billing]", root);
      billing.hidden = !who.billing;
      billing.addEventListener("click", async () => {
        busy(billing, true);
        say(inStatus, "Opening Stripe…");
        try { leaveFor((await ask("/api/portal", {})).url, BILLING); }
        catch (err) { console.error("Billing page didn't open:", err); say(inStatus, sorry(err), "error"); busy(billing, false); }
      });

      one("[data-account-signout]", root).addEventListener("click", async () => {
        forgetSupporter();
        try { await ask("/api/logout", {}); } catch (err) { console.error("Sign-out failed:", err); }
        location.assign(here("account.html"));
      });

      // Deleting asks twice: the first press only shows the real button.
      const sure = one("[data-account-delete-sure]", root);
      one("[data-account-delete]", root).addEventListener("click", () => { sure.hidden = false; one("button", sure).focus(); });
      one("[data-account-delete-no]", root).addEventListener("click", () => { sure.hidden = true; });
      one("[data-account-delete-yes]", root).addEventListener("click", async (event) => {
        busy(event.currentTarget, true);
        try { await ask("/api/account/delete", {}); forgetSupporter(); location.assign(here("account.html")); }
        catch (err) { console.error("Delete failed:", err); say(inStatus, sorry(err), "error"); busy(event.currentTarget, false); sure.hidden = true; }
      });
    }
  }

  // ---- The Workbench (workbench.html) ----------------------------------
  // Supporters see the list of early builds (main.js fills it); everyone
  // else keeps the locked card. Only the yes or no from /api/me is used.
  async function setUpWorkbench() {
    const lock = one("[data-workbench-lock]");
    const inside = one("[data-workbench-in]");
    if (!lock || !inside) return;
    const status = one("[data-workbench-status]");
    say(status, "Checking your Supporter status…");
    let me;
    try { me = await ask("/api/me"); } catch (err) {
      console.error("Couldn't read the account:", err);
      say(status, "Couldn't check right now. Please try again in a minute.", "error");
      return;
    }
    rememberSupporter(me);
    if (me.supporter === true) {
      lock.hidden = true;
      inside.hidden = false;
      return;
    }
    say(status, me.signedIn ? "You're signed in, but this account isn't a Supporter yet."
      : "You're not signed in on this browser. Each browser, and each app that opens links itself, keeps its own sign-in.");
  }

  // The account service didn't answer. The account page and the Workbench
  // say so; the support page keeps its plain "Leave a tip" link.
  function cantReach() {
    if (want !== "live") return;
    const words = "Couldn't reach the account service. Please try again in a minute.";
    const off = one("[data-account] [data-pay-off]");
    if (off) {
      one("h2", off).textContent = "Can't sign in right now";
      one("p", off).textContent = words + " Every game on the Games page plays without an account.";
    }
    say(one("[data-workbench-status]"), words, "error");
  }

  // ---- Start -------------------------------------------------------------
  async function start() {
    let config;
    try { config = await ask("/api/config"); } catch (err) { console.error("Account service didn't answer:", err); cantReach(); return; }
    // Test screens only with a test Worker, live screens only with a live
    // one: a visitor can never be walked into the wrong kind of checkout.
    if (config.mode !== want) return;
    if (want === "test") {
      for (const strip of all("[data-pay-test]")) strip.hidden = false;
      for (const link of all("a[data-pay-link]")) link.setAttribute("href", here(link.getAttribute("href")));
    }
    for (const node of all("[data-pay-on]")) node.hidden = false;
    for (const node of all("[data-pay-off]")) node.hidden = true;
    setUpTips(config);
    if (one("[data-supporter]")) {
      let me = { signedIn: false };
      try { me = await ask("/api/me"); } catch (err) { console.error("Couldn't read the account:", err); }
      setUpSupporter(config, me);
    }
    setUpThanks();
    setUpAccount(config);
    setUpWorkbench();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
