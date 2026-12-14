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
   the "Under the hood" numbers count up. See .github/NOTES.md, "Motion". */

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

  window.LLMotion = { gamePage: gamePage };
})();
