/* motion.js: the site's GSAP motion (Kelbo, 14 Dec 2026)

   GSAP is the animation library many studio sites use. Its file sits in
   assets/vendor/ exactly as published (pinned by fingerprint in
   check-site.mjs; free to use under GSAP's standard licence,
   https://gsap.com/standard-license). main.js loads it and this file only
   on pages that use them, and only once the page has finished loading and
   the phone has a quiet moment (loadMotion), so nothing here slows the
   first paint. With "reduce motion" on, neither file is ever downloaded.

   The rule every part follows: nothing is hidden until GSAP is ready. A
   part already on screen, or above it, when this file arrives is left
   exactly as it is. Only parts still below the screen are tucked away,
   then slid in as they scroll up. If this file never loads (offline, a
   blocked script), every part simply shows as before.

   Stage A, game pages: each section (The story, How to play, See it move,
   Under the hood, Screenshots, From the devlog, More Longlight games)
   rises into place as it scrolls in, its heading first, then its list
   items one after another. Screenshots slide in along their strip, and
   the "Under the hood" numbers count up.

   Stage B, the home page: the Featured card and the pick card build
   themselves as they scroll in (or, already on screen, catch the light
   once).

   Stage C: the filter pills spring across when tapped.

   Round two, part 1: the side pages (About, Other, Work, Devlog, Lab,
   Press, any <main data-motion="reveal">). Headings, paragraphs, cards
   and list items still below the screen rise in one after another as
   they scroll up.

   Round two, part 2 (micro): buttons squash under a finger and spring
   back, the Sky and Badges sheets deal their rows in, a new badge toast
   lands with a thunk, and Passport stamps press on as they come into view.

   Round two, part 3 (whileScrolling): a game page's cover drifts slower
   than the page, a line runs down the Work page's steps, and the home
   page's sun sinks behind the ground as the hero scrolls away.
   See .github/NOTES.md, "Motion". */

(function () {
  "use strict";
  var gsap = window.gsap;
  if (!gsap || window.LLMotion) return;

  // One easing for the whole site: a quick start that settles softly.
  gsap.defaults({ ease: "power3.out", duration: 0.7 });

  // True when the top of a node is still below the bottom of the screen,
  // so tucking it away can't make anything the visitor sees jump.
  function belowScreen(node) {
    return node.getBoundingClientRect().top > window.innerHeight;
  }

  // Watch nodes and run "play" once for each, as it scrolls into view.
  function onArrive(play) {
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        watcher.unobserve(entry.target);
        play(entry.target);
      });
    }, { rootMargin: "0px 0px -10% 0px" });
    return watcher;
  }

  // A number at the start of a stat ("45,000", "0.1 s", "60 fps") and the
  // rest of it, so the number can count up and the words stay put. Anything
  // else ("Seeded", "Yes") is left alone.
  function splitStat(text) {
    var m = /^(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(.*)$/.exec(text);
    if (!m) return null;
    var raw = m[1];
    var dot = raw.indexOf(".");
    return {
      to: parseFloat(raw.replace(/,/g, "")),
      places: dot < 0 ? 0 : raw.length - dot - 1,
      commas: raw.indexOf(",") >= 0,
      rest: m[2]
    };
  }

  function formatStat(n, stat) {
    var s = n.toFixed(stat.places);
    if (stat.commas) s = Number(s).toLocaleString("en-CA", { maximumFractionDigits: stat.places });
    return s + stat.rest;
  }

  // Count a stat's number up from zero. A screen reader is given the final
  // value at once, so it never reads a number part-way.
  function countUp(strong, delay) {
    var final = strong.textContent;
    var stat = splitStat(final.trim());
    if (!stat || stat.to === 0) return;
    var item = strong.parentNode;
    var label = item.textContent.replace(final, "").trim();
    item.setAttribute("aria-label", final + " " + label);
    var box = { n: 0 };
    strong.textContent = formatStat(0, stat);
    gsap.to(box, {
      n: stat.to,
      duration: 1.2,
      delay: delay,
      ease: "power2.out",
      onUpdate: function () { strong.textContent = formatStat(box.n, stat); },
      onComplete: function () {
        strong.textContent = final;
        item.removeAttribute("aria-label");
      }
    });
  }

  // ---------------------------------------------------------------
  // Stage A: game pages
  // ---------------------------------------------------------------

  // The pieces inside a section that arrive one after another.
  function piecesOf(section) {
    return section.querySelectorAll(
      ":scope > p, :scope > video, :scope > ol > li, :scope > ul > li, .game__engine-demo"
    );
  }

  // Tucked parts are only see-through, never "hidden", so a keyboard can
  // still tab into them; the browser then scrolls that part into view and
  // it arrives as usual.
  function tuck(section) {
    gsap.set(section, { opacity: 0, y: 36 });
    var heading = section.querySelector(":scope > h2");
    if (heading) gsap.set(heading, { opacity: 0, y: 18 });
    gsap.set(piecesOf(section), { opacity: 0, y: 16 });
    section.querySelectorAll(".shots__strip img").forEach(function (img) {
      gsap.set(img, { opacity: 0, x: 48 });
    });
  }

  function arrive(section) {
    var heading = section.querySelector(":scope > h2");
    var pieces = gsap.utils.toArray(piecesOf(section));
    var shots = gsap.utils.toArray(section.querySelectorAll(".shots__strip img"));
    var moved = [section].concat(heading ? [heading] : [], pieces, shots);
    var tl = gsap.timeline({
      // Take off what GSAP set once it's done, so the page's own styles
      // (hover lifts, layout) are back in charge.
      onComplete: function () { gsap.set(moved, { clearProps: "opacity,transform" }); }
    });
    tl.to(section, { opacity: 1, y: 0, duration: 0.8 });
    if (heading) tl.to(heading, { opacity: 1, y: 0, duration: 0.6 }, 0.1);
    if (pieces.length) tl.to(pieces, { opacity: 1, y: 0, duration: 0.6, stagger: 0.07 }, 0.2);
    if (shots.length) tl.to(shots, { opacity: 1, x: 0, duration: 0.7, stagger: 0.08 }, 0.25);
    section.querySelectorAll(".game__engine-stats strong").forEach(function (strong, i) {
      countUp(strong, 0.3 + i * 0.07);
    });
  }

  function gamePage(box) {
    if (!box || box.dataset.motion) return;
    box.dataset.motion = "on";
    var watcher = onArrive(arrive);
    var seen = new WeakSet();
    function take(section) {
      if (seen.has(section) || section.tagName !== "SECTION") return;
      seen.add(section);
      if (!belowScreen(section)) return; // on screen or scrolled past: leave it be
      tuck(section);
      watcher.observe(section);
    }
    box.querySelectorAll(":scope > section").forEach(take);
    // "From the devlog" is added a moment later, once devlog.json arrives.
    new MutationObserver(function (changes) {
      changes.forEach(function (c) { c.addedNodes.forEach(take); });
    }).observe(box, { childList: true });
  }

  // ---------------------------------------------------------------
  // Stage B: the home page's featured game
  // ---------------------------------------------------------------

  // A soft band of light that sweeps once across a cover, then goes.
  function shine(cover, delay) {
    if (!cover) return;
    var band = document.createElement("span");
    band.className = "motion-shine";
    band.setAttribute("aria-hidden", "true");
    cover.append(band);
    gsap.fromTo(band, { xPercent: -100 }, {
      xPercent: 100,
      duration: 1.1,
      delay: delay || 0,
      ease: "power2.inOut",
      onComplete: function () { band.remove(); }
    });
  }

  // The featured game's card. Below the screen when this runs: it waits
  // there, then builds itself as it arrives (card, cover settling into its
  // frame, words, Play). Already on screen: nothing is hidden; the cover
  // just catches the light once.
  function card(node) {
    if (!node || node.dataset.motion) return;
    node.dataset.motion = "on";
    var cover = node.querySelector(".spotlight__cover");
    var art = cover ? gsap.utils.toArray(cover.querySelectorAll(":scope > img, :scope > .project__clip, :scope > .project__initials")) : [];
    var words = gsap.utils.toArray(node.querySelectorAll(".spotlight__title, .spotlight__line, .spotlight__free"));
    var play = node.querySelector(".spotlight__play");

    if (!belowScreen(node)) {
      var glance = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        glance.disconnect();
        shine(cover, 0.2);
      }, { threshold: 0.6 });
      glance.observe(node);
      return;
    }

    var moved = [node].concat(art, words, play ? [play] : []);
    gsap.set(node, { opacity: 0, y: 40 });
    gsap.set(art, { scale: 1.12 });
    gsap.set(words, { opacity: 0, y: 12 });
    // Buttons ease their own transform on hover (style.css); that would
    // fight the move, so it's paused until the move ends.
    if (play) gsap.set(play, { opacity: 0, scale: 0.85, transition: "none" });
    onArrive(function () {
      var tl = gsap.timeline({ onComplete: function () { gsap.set(moved, { clearProps: "opacity,transform,transition" }); } });
      tl.to(node, { opacity: 1, y: 0, duration: 0.8 });
      if (art.length) tl.to(art, { scale: 1, duration: 1.4, ease: "power2.out" }, 0);
      if (words.length) tl.to(words, { opacity: 1, y: 0, duration: 0.55, stagger: 0.08 }, 0.3);
      if (play) tl.to(play, { opacity: 1, scale: 1, duration: 0.6, ease: "back.out(2)" }, 0.5);
      tl.add(function () { shine(cover, 0); }, 0.7);
    }).observe(node);
  }

  function home() {
    if (document.documentElement.dataset.motionHome) return;
    document.documentElement.dataset.motionHome = "on";
    var band = document.querySelector("[data-spotlight-band]");
    if (band && !band.hidden) {
      card(document.querySelector("[data-spotlight]"));
    }
  }

  // ---------------------------------------------------------------
  // Stage C: filter pills
  // ---------------------------------------------------------------

  // A plain tap (or click, or Enter) on a filter row: the filled pill
  // springs from the old choice to the new one instead of jumping. It uses
  // the same stand-in pill as hold and slide (.pill-glide, main.js
  // setUpPillScrub), so the two look alike. A hold and slide already moves
  // the pill itself (the row is "is-gliding" then), so it is left alone.
  var FILTER_ROWS = ".filters, .lab-filters";
  var gliding = new WeakMap(); // row -> the glide in progress
  var before = null; // the pressed pill just before this click

  function pressedIn(row) {
    return row.querySelector('button[aria-pressed="true"]');
  }

  function spot(node, row) {
    var r = node.getBoundingClientRect();
    var box = row.getBoundingClientRect();
    return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
  }

  function finish(row) {
    var g = gliding.get(row);
    if (!g) return;
    gliding.delete(row);
    g.tween.kill();
    g.pill.remove();
    g.to.classList.remove("is-glide-to");
    row.classList.remove("is-gliding");
  }

  function glide(row, from, to, look) {
    finish(row); // a quick second tap takes over from the first
    var a = look.spot;
    var b = spot(to, row);
    var pill = document.createElement("span");
    pill.className = "pill-glide";
    pill.setAttribute("aria-hidden", "true");
    pill.style.top = b.y + "px";
    pill.style.height = b.h + "px";
    pill.style.borderRadius = "999px";
    pill.style.setProperty("--pill-fill", look.fill);
    row.classList.add("is-gliding");
    to.classList.add("is-glide-to");
    row.append(pill);
    var tween = gsap.timeline({ onComplete: function () { finish(row); } })
      .fromTo(pill, { x: a.x, width: a.w }, { x: b.x, width: b.w, duration: 0.55, ease: "elastic.out(1, 0.75)" }, 0)
      .to(pill, { scaleY: 0.86, duration: 0.12, ease: "power2.out" }, 0)
      .to(pill, { scaleY: 1, duration: 0.4, ease: "elastic.out(1, 0.5)" }, 0.12);
    gliding.set(row, { tween: tween, pill: pill, to: to });
  }

  function pills() {
    if (document.documentElement.dataset.motionPills) return;
    document.documentElement.dataset.motionPills = "on";
    // Capture: runs before the row's own click handler changes the pick.
    document.addEventListener("click", function (e) {
      before = null;
      var btn = e.target.closest ? e.target.closest(FILTER_ROWS + " button") : null;
      var row = btn && btn.closest(FILTER_ROWS);
      if (!row || row.classList.contains("is-gliding") && !gliding.has(row)) return;
      var from = pressedIn(row);
      if (!from || from === btn) return;
      var look = getComputedStyle(from);
      before = { row: row, from: from, fill: look.backgroundColor, spot: spot(from, row) };
    }, true);
    // Bubble: runs after it, once the new pill is marked pressed.
    document.addEventListener("click", function () {
      var b = before;
      before = null;
      if (!b || !b.row.isConnected) return;
      var to = pressedIn(b.row);
      if (!to || to === b.from) return;
      glide(b.row, b.from, to, b);
    });
  }

  // ---------------------------------------------------------------
  // Round two, part 1: the side pages (About, Other, Work, Devlog,
  // Lab, Press). Any page whose <main> carries data-motion="reveal".
  // ---------------------------------------------------------------

  // What counts as one piece on a side page: headings, paragraphs, list
  // items, FAQ rows, figures, forms and the Lab's band headers. Only the
  // outermost match counts, so a card's own paragraphs ride with the card.
  var PIECE = [
    "h2:not(.visually-hidden)", "h3", "p", "li", "dl > div", "details",
    "figure", "form", ".lab-band"
  ].join(",");

  // Parts the page already slides in with its own CSS (".reveal": the
  // party on About, the game cards on Press) are left to it.
  function ownReveal(node) {
    return node.classList.contains("reveal") || Boolean(node.closest(".reveal:not(.is-in)"));
  }

  // True when a piece already counted holds this node (a paragraph added
  // later inside a card that is already moving with the card).
  function insideSeen(node, seen) {
    for (var up = node.parentElement; up; up = up.parentElement) {
      if (seen.has(up)) return true;
      if (up.tagName === "MAIN") return false;
    }
    return false;
  }

  function sidePieces(root, seen) {
    var found = [];
    root.querySelectorAll(PIECE).forEach(function (node) {
      if (seen.has(node) || node.closest(".page-head, noscript, [hidden]")) return;
      if (ownReveal(node) || insideSeen(node, seen)) return;
      for (var i = 0; i < found.length; i++) if (found[i].contains(node)) return;
      found.push(node);
    });
    return found;
  }

  function pageReveals() {
    var main = document.querySelector('main[data-motion="reveal"]');
    if (!main || main.dataset.motionOn) return;
    main.dataset.motionOn = "on";
    var seen = new WeakSet();
    // Pieces that scroll in together arrive one after another, not as a
    // block: each frame's arrivals are gathered, then staggered.
    var queue = [];
    var watcher = onArrive(function (node) {
      queue.push(node);
      if (queue.length > 1) return;
      requestAnimationFrame(function () {
        var batch = queue.sort(function (a, b) {
          return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
        });
        queue = [];
        gsap.to(batch, {
          opacity: 1, y: 0, duration: 0.65, stagger: 0.07,
          onComplete: function () { gsap.set(batch, { clearProps: "opacity,transform" }); }
        });
      });
    });
    function take(root) {
      sidePieces(root, seen).forEach(function (node) {
        seen.add(node);
        if (!belowScreen(node)) return; // on screen or scrolled past: leave it be
        gsap.set(node, { opacity: 0, y: node.matches("h2, h3") ? 18 : 24 });
        watcher.observe(node);
      });
    }
    take(main);
    // Devlog posts, the Lab's last shelf and the About quest log are added
    // a moment later from their JSON files. Watch for them for a while.
    var late = new MutationObserver(function (changes) {
      changes.forEach(function (c) {
        c.addedNodes.forEach(function (n) { if (n.nodeType === 1) take(n.parentNode || main); });
      });
    });
    late.observe(main, { childList: true, subtree: true });
    setTimeout(function () { late.disconnect(); }, 15000);
  }

  // ---------------------------------------------------------------
  // Round two, part 2: small touches (micro). Buttons give under a
  // finger and spring back, the home page's Sky and Badges sheets deal
  // their rows in, and Passport stamps land with a thunk.
  // ---------------------------------------------------------------

  var PRESS = ".button, .tile__play";

  // A button squashes a little under the finger and springs back when let
  // go. Its own CSS transition is paused meanwhile so the two don't fight.
  function presses() {
    var held = null;
    function letGo() {
      var b = held;
      held = null;
      if (!b) return;
      gsap.to(b, {
        scale: 1, duration: 0.6, ease: "elastic.out(1, 0.4)",
        onComplete: function () { gsap.set(b, { clearProps: "transform,transition" }); }
      });
    }
    document.addEventListener("pointerdown", function (event) {
      if (event.button) return; // only a finger or the main mouse button
      var b = event.target.closest && event.target.closest(PRESS);
      if (!b || b.disabled) return;
      held = b;
      b.style.transition = "none";
      gsap.to(b, { scale: 0.94, duration: 0.12, ease: "power2.out", overwrite: true });
    }, { passive: true });
    ["pointerup", "pointercancel", "dragstart"].forEach(function (name) {
      document.addEventListener(name, letGo, { passive: true });
    });
    // A long press that slides off the button lets it go too.
    document.addEventListener("pointerout", function (event) {
      if (held && event.target === held && !held.contains(event.relatedTarget)) letGo();
    }, { passive: true });
  }

  // The Sky this week and Your badges sheets: as one opens, its rows come
  // in one after another, and each badge already earned gives a small pop.
  function sheets() {
    document.querySelectorAll("dialog.sheet-dialog").forEach(function (dialog) {
      new MutationObserver(function () {
        if (!dialog.open) return;
        var rows = gsap.utils.toArray(dialog.querySelectorAll(".sky-week__list > li, .badges__list > li"));
        if (!rows.length) return;
        gsap.fromTo(rows, { opacity: 0, y: 12 }, {
          opacity: 1, y: 0, duration: 0.45, stagger: 0.04, delay: 0.08, overwrite: true,
          onComplete: function () { gsap.set(rows, { clearProps: "opacity,transform" }); }
        });
        var earned = rows.filter(function (r) { return r.classList.contains("badge--earned"); });
        earned.forEach(function (r, i) { thunk(r, 0.25 + i * 0.05, 1.08); });
      }).observe(dialog, { attributes: true, attributeFilter: ["open"] });
    });
  }

  // A quick press-and-settle, like a rubber stamp coming down.
  function thunk(node, delay, size) {
    if (!node) return;
    gsap.timeline({ delay: delay || 0, onComplete: function () { gsap.set(node, { clearProps: "scale" }); } })
      .to(node, { scale: size || 1.12, duration: 0.12, ease: "power2.out" })
      .to(node, { scale: 1, duration: 0.45, ease: "back.out(3)" });
  }

  // Passport stamps. An inked stamp coming into view (the pages swipe
  // sideways on a phone) is pressed on: it drops from a little above and
  // bigger onto its tilt. One already on screen just gives a small thunk.
  function passportStamps(book) {
    if (!book || book.dataset.motion) return;
    book.dataset.motion = "on";
    var seen = new WeakSet();
    function offScreen(node) {
      var r = node.getBoundingClientRect();
      return r.top > window.innerHeight || r.left > window.innerWidth || r.right < 0;
    }
    var watcher = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.intersectionRatio < 0.6) return;
        watcher.unobserve(entry.target);
        var ring = entry.target;
        gsap.fromTo(ring, { opacity: 0, scale: 1.5, rotation: -16 }, {
          opacity: 1, scale: 1, rotation: -6, duration: 0.4, ease: "back.out(2.2)",
          onComplete: function () { gsap.set(ring, { clearProps: "opacity,transform" }); }
        });
      });
    }, { threshold: [0, 0.6] });
    function take() {
      book.querySelectorAll(".pp-stamp--inked").forEach(function (ring, i) {
        if (seen.has(ring)) return;
        seen.add(ring);
        if (!offScreen(ring)) { thunk(ring, i * 0.08, 1.06); return; }
        gsap.set(ring, { opacity: 0 });
        watcher.observe(ring);
      });
    }
    take();
    // passport.js draws the pages once the games list arrives, and again
    // when a stamp is added.
    new MutationObserver(take).observe(book, { childList: true, subtree: true });
  }

  var microOn = false;
  function micro() {
    if (microOn) return;
    microOn = true;
    presses();
    sheets();
    passportStamps(document.querySelector("[data-pp-book]"));
  }

  // ---------------------------------------------------------------
  // Round two, part 3: moments tied to the scroll. Each follows the finger
  // exactly, forwards and back, and starts from where the page already is,
  // so nothing jumps when it switches on.
  // ---------------------------------------------------------------

  // Tells "draw" how far along (0 to 1) a node is on its way up the screen:
  // 0 when its top is "from" px down the screen, 1 when it's at "to". It
  // works only while the page is scrolling, at most once a frame. (It was
  // GSAP's ScrollTrigger, whose own loop never stops: it kept the page
  // awake 60 times a second even with nothing moving. Kelbo, 22 Dec 2026.)
  function whileScrolling(node, range, draw) {
    var last = -1, waiting = false;
    function look() {
      waiting = false;
      var box = node.getBoundingClientRect(), r = range(box);
      var p = Math.max(0, Math.min(1, (r.from - box.top) / (r.from - r.to)));
      if (p === last) return;
      last = p;
      draw(p);
    }
    function ask() {
      if (waiting) return;
      waiting = true;
      requestAnimationFrame(look);
    }
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    look();
  }

  // The range for something at the top of a page: from where it is right
  // now (so it starts at 0 with nothing moved), or the bottom of the screen
  // if it's still below, until the last of it leaves at the top.
  function goingAway(node) {
    var top = node.getBoundingClientRect().top;
    var from = top < window.innerHeight ? Math.max(0, top) : window.innerHeight;
    return function (box) { return { from: from, to: -box.height }; };
  }

  // Game pages: the big cover's picture drifts a little slower than the
  // page as it scrolls away, like looking through a window.
  function coverDrift() {
    var art = document.querySelector(".game__cover > img, .game__cover > video");
    if (!art || art.dataset.motion) return;
    art.dataset.motion = "on";
    var cover = art.parentNode;
    // Grow the picture a touch first (gently), so it has room to move.
    gsap.to(art, { scale: 1.08, duration: 0.8, ease: "power2.out" });
    var drift = gsap.quickSetter(art, "yPercent");
    whileScrolling(cover, goingAway(cover), function (p) { drift(5 * p); });
  }

  // Work page, How it works: a line runs down through the step numbers as
  // the steps scroll past, and each number gives a nod as the line reaches it.
  function stepsLine() {
    var steps = document.querySelector(".work-steps");
    if (!steps || steps.dataset.motion) return;
    var items = steps.querySelectorAll(":scope > li");
    if (items.length < 2) return;
    steps.dataset.motion = "on";
    var line = document.createElement("span");
    line.className = "motion-steps-line";
    line.setAttribute("aria-hidden", "true");
    steps.prepend(line);
    steps.classList.add("has-motion-line");
    // From the middle of the first number to the middle of the last.
    function fit() {
      var box = steps.getBoundingClientRect();
      var first = items[0].getBoundingClientRect();
      var last = items[items.length - 1].getBoundingClientRect();
      line.style.top = Math.round(first.top - box.top + 34) + "px";
      line.style.height = Math.round(last.top - first.top) + "px";
    }
    fit();
    window.addEventListener("resize", fit);
    if (document.fonts) document.fonts.ready.then(fit);
    // Its tip keeps to a line 70% down the screen, easing after the finger.
    gsap.set(line, { scaleY: 0 });
    whileScrolling(steps, function (box) {
      return { from: window.innerHeight * 0.7, to: window.innerHeight * 0.7 - box.height };
    }, function (p) {
      gsap.to(line, { scaleY: p, duration: 0.4, overwrite: true });
    });
    var nod = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var above = entry.boundingClientRect.bottom < 0; // the page opened below it: no nod on the way back up
        if (!entry.isIntersecting && !above) return;
        nod.unobserve(entry.target); // one nod each
        if (!above && entry.target !== items[0]) thunk(entry.target, 0, 1.025);
      });
    }, { rootMargin: "0px 0px -30% 0px" });
    Array.prototype.forEach.call(items, function (item) { nod.observe(item); });
  }

  // Home page: as the hero scrolls away, the sun (and the moon) sink
  // toward the horizon and behind the ground, and rise again on the way
  // back up. They move by --sink, set on those two only: set on the whole
  // sky it made the browser restyle everything in it on every scroll frame.
  function skySink() {
    var sky = document.querySelector(".hero--home [data-horizon]");
    if (!sky || sky.dataset.motionSink) return;
    sky.dataset.motionSink = "on";
    var hero = sky.closest(".hero");
    var discs = sky.querySelectorAll(".horizon__sun, .horizon__moon");
    whileScrolling(hero, goingAway(hero), function (p) {
      var sink = Math.round(sky.offsetHeight * 0.3 * p * 10) / 10 + "px";
      discs.forEach(function (disc) { disc.style.setProperty("--sink", sink); });
    });
  }

  function scrollMoments() {
    coverDrift();
    stepsLine();
    skySink();
  }

  window.LLMotion = { gamePage: gamePage, home: home, pills: pills, pageReveals: pageReveals, micro: micro, thunk: thunk, scrollMoments: scrollMoments };
})();
