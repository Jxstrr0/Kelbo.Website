/* ==========================================================================
   main.js — shows projects from projects.json on the page, and runs the
   live horizon (the sun in the hero follows the real sun over Saskatoon).
   --------------------------------------------------------------------------
   You shouldn't need to edit this file to add or change a project.
   Just edit projects.json. This script:
     1. loads projects.json
     2. on the home page, shows every game in a grid with filter chips, and puts
        the number of games in the hero's line and button, and fills the
        Featured game card under the hero's sky (setUpSpotlight)
     3. (the All page, which listed every project, went in December 2026)
     4. on the Games, Trading, and Tools pages, shows every project in that
        "category"
     5. fills the home page's studio row: the Trading desk card and the
        newest devlog post (setUpStudioRow)
     6. fades things in smoothly as you scroll (see "Scroll reveal")
     7. slides cards around smoothly when you filter (see "Smooth filtering")
     8. runs the live horizon: the sun in the hero sits where the real sun
        is over Saskatoon, and the site goes dark at real sunset
     9. remembers the last game you opened and offers "Continue?"
    10. lights up "Market open" on the Trading desk card during NYSE hours
    11. warms the sky toward clay in the 20 minutes before sunset
    12. fills the home page's ticker: Lately (games from
        now.json, the newest Lab paper from lab.json), the next thing in the sky, the badge count and, once
        you have a stamp, your Passport count, with Sky and Badges opening
        their full lists in dialogs (setUpDialogs)
    13. stretches the hero's ray with the season, and shows a badge on the
        longest and shortest days of the year
    14. fills game.html (one game's own page, game.html?g=funded) from
        projects.json
    15. plays a game's recorded clip on its cover while the card is on
        screen, and grows a tapped cover into the game page's cover
    16. runs the scroll sun down the right edge, the character sheet's
        boot-up and quest log on about.html, and the logo secret

   To preview a time of day, add ?at= to the address, e.g.
   index.html?at=noon, ?at=sunset, ?at=night, or ?at=2026-06-21T22:30
   ========================================================================== */

// Status labels, from "done" down to "just an idea". The Projects page's
// filter buttons run in this order, furthest along first.
// "spot" is how full the progress bar is, from 0 to 100.
// "stage" picks the colour of the pill and bar (see .project__status in
// style.css): "out" = finished (solid clay), "live" = keeps getting
// updates (clay outline), "dev" = being built (purple), "idea" = not
// started yet (lilac outline).
// "old" lists names used before October 2026, so they still work.
// To add a new status, add a line here (and in .github/scripts/check-site.mjs).
//   Complete: done and won't change.
//   Released: out, but may still get updates.
//   Live: keeps running with regular updates (like the trading journal).
const STATUSES = [
  { label: "Complete", spot: 100, stage: "out", old: ["Finished - Final Form"] },
  { label: "Released", spot: 100, stage: "out", old: ["Finished - For Now"] },
  { label: "Live", spot: 100, stage: "live", old: ["Ongoing"] },
  { label: "Polishing", spot: 78, stage: "dev", old: ["Mostly done"] },
  { label: "In development", spot: 50, stage: "dev", old: ["Building"] },
  { label: "Prototype", spot: 32, stage: "dev", old: ["Early stages"] },
  { label: "Concept", spot: 18, stage: "idea", old: ["Planned"] },
];

// True if the visitor's device is set to "reduce motion".
const REDUCE_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Find the status entry for a project (ignores upper/lower case).
// Unknown statuses still show, with an empty progress bar.
function findStatus(statusText) {
  const wanted = String(statusText || "").trim().toLowerCase();
  return (
    STATUSES.find(
      (s) => s.label.toLowerCase() === wanted || s.old.some((o) => o.toLowerCase() === wanted)
    ) || {
      label: statusText || "Unknown",
      spot: 0,
      stage: "",
    }
  );
}

// The coloured status pill. data-stage picks its colour in style.css.
function statusPill(status) {
  const pill = el("span", "project__status", status.label);
  pill.dataset.stage = status.stage;
  return pill;
}

// The pill on a game's card. "Released" on every card says nothing, so a
// finished game shows its "genre" from projects.json instead ("Drilling
// sim"; Kelbo, 21 Dec 2026). A game still in the works keeps its status.
function gameGenre(project) {
  return typeof project.genre === "string" ? project.genre.trim().slice(0, 32) : "";
}
function showsGenrePill(project) {
  return isGame(project) && findStatus(project.status).stage === "out" && gameGenre(project) !== "";
}
function cardPill(project) {
  if (showsGenrePill(project)) return el("span", "project__status", gameGenre(project));
  return statusPill(findStatus(project.status));
}

// An optional short label on a game's card and page ("pick" in
// projects.json, for example "GF's pick"). Plain text, at most 24 letters.
function pickTag(project) {
  const text = typeof project.pick === "string" ? project.pick.trim().slice(0, 24) : "";
  return text ? el("span", "project__pick", text) : null;
}

// Small helper: make an element with a class and optional text.
// Using textContent (not innerHTML) means text from projects.json
// is always shown as plain text, never run as code.
function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// A source link's label: the site it goes to, in brackets, for example
// "(reuters.com)". It goes right after the link in a Sources list. A web
// page picks its own title, so the title can't be trusted to say where a
// link leads; the address can. Returns null if the address can't be read.
// Used by briefs.js, journal.js and scan.js.
function siteLabel(url) {
  let site = "";
  try {
    site = new URL(url).hostname.replace(/^www\./, "");
  } catch (e) {
    return null;
  }
  return site ? el("span", "source__site", `(${site})`) : null;
}

// Addresses that come from the data files (projects.json, now.json) are only
// used when they are plain web addresses (https://...) or files on this
// site. Anything else, such as a "javascript:" address, is dropped, so a
// typo or a tampered file can't turn a link into something that runs code.
function safeAddress(value) {
  const text = String(value || "").trim();
  if (!text) return "";
  try {
    const url = new URL(text, location.href);
    // Only web addresses: https anywhere, or http(s) on this site. (A
    // "blob:" address counts as this site's too, so it is named out here.)
    if (url.protocol === "https:" || (url.origin === location.origin && url.protocol === "http:")) return text;
  } catch (e) {}
  return "";
}

// One project from projects.json, with each of its addresses checked.
function cleanProject(project) {
  if (!project || typeof project !== "object") return project;
  const clean = { ...project };
  for (const key of ["link", "code", "image", "art", "clip", "cardClip", "film"]) {
    if (key in clean) clean[key] = safeAddress(clean[key]);
  }
  if (Array.isArray(clean.shots)) {
    clean.shots = clean.shots
      .map((shot) => ({ ...shot, src: safeAddress(shot && shot.src) }))
      .filter((shot) => shot.src);
  }
  return clean;
}

// True if a project's category matches (ignores upper/lower case).
function inCategory(project, category) {
  return (
    String(project.category || "").trim().toLowerCase() ===
    String(category || "").trim().toLowerCase()
  );
}

function isGame(project) {
  return inCategory(project, "Game");
}

// "Trading OS" -> "TO". Shown on covers that don't have a screenshot.
// Sharp pictures on high-density screens. Every cover and screenshot has a
// twin at double size beside it, named with "@2x" ("funded.jpg" ->
// "funded@2x.jpg"). This sets both: ordinary screens load the small
// one, phones like a big iPhone (3 real pixels per CSS pixel) load the big
// one, so pictures aren't stretched and blurry there. The shape is the same,
// so nothing moves. If a twin is missing, it falls back to the small file.
function twin(src) {
  return String(src || "").replace(/(\.[a-z]+)$/i, "@2x$1");
}
// Lighter copies: every JPG in assets/covers, assets/shots and
// assets/gallery also has a WebP twin beside it ("lombard.webp",
// "lombard@2x.webp"), the same picture at about half the download. The page
// asks for the WebP pair first. If one is missing (or a very old browser
// can't show WebP) it tries the JPG pair, then just the small JPG.
const WEBP_TWINS = /^(\.\/)?assets\/(covers|shots|gallery)\/[^?#]+\.jpg$/i;
function webp(src) {
  return String(src).replace(/\.jpg$/i, ".webp");
}
function setPicture(img, src) {
  if (!src) {
    img.src = src;
    return;
  }
  const pair = (s) => (/@2x\./.test(s) ? [s] : [s, twin(s)]);
  const tries = [];
  if (WEBP_TWINS.test(src)) tries.push(pair(webp(src)));
  tries.push(pair(src));
  if (tries[tries.length - 1].length > 1) tries.push([src]); // just the small one, at its real size
  let step = 0;
  const show = () => {
    const [small, big] = tries[step];
    if (big) img.srcset = small + " 1x, " + big + " 2x";
    else img.removeAttribute("srcset");
    img.src = small;
  };
  show();
  img.addEventListener("error", function fallBack() {
    step += 1;
    if (step >= tries.length) {
      img.removeEventListener("error", fallBack);
      return;
    }
    show();
  });
}

function initials(title) {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

// "Prairie Engine Works" -> "prairie-engine-works". A game's own page is
// game-<this>.html (see gamePage), so it needs no extra file when a project is added.
function projectSlug(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// A game's own page. The deploy makes game-<slug>.html for every game (a
// copy of game.html with that game's link preview, see
// .github/scripts/make-game-pages.mjs), so shared links show the game's
// cover. game.html?g=<slug> still works too, and 404.html sends a
// game-<slug>.html that doesn't exist yet to it.
function gamePage(title) {
  return "game-" + projectSlug(title) + ".html";
}

// Build the card for one project.
// True for a game with a link: every Longlight game runs in the browser,
// so its card can promise "Plays in your browser".
function playsInBrowser(project) {
  return isGame(project) && Boolean(project.link);
}

function renderProject(project) {
  const status = findStatus(project.status);
  const title = project.title || "Untitled";
  const item = el("li", "project");
  item.dataset.key = title; // lets smooth filtering spot the same card again

  // Cover: the "image" screenshot if there is one, otherwise a coloured
  // tile with the project's initials. Tapping the cover opens the link
  // too, but it's hidden from keyboards and screen readers because the
  // button below already does the same thing.
  const cover = el(project.link ? "a" : "div", "project__cover");
  cover.dataset.cat = String(project.category || "").trim().toLowerCase();
  if (project.link) {
    cover.href = project.link;
    cover.tabIndex = -1;
    cover.setAttribute("aria-hidden", "true");
  }
  if (project.image) {
    const img = el("img");
    setPicture(img, project.image);
    img.alt = ""; // decoration: the title is right below
    img.width = 640;
    img.height = 480;
    img.loading = "lazy";
    cover.append(img);
    // A game with a card clip ("cardClip" in projects.json, the same
    // shape as the cover and starting on the very same picture) plays it
    // on its cover while the card is on screen (see "Moving covers").
    // Without one, the tall game-page clip ("clip") stands in.
    const cardClip = project.cardClip || project.clip;
    if (cardClip) watchClip(cover, cardClip);
  } else {
    cover.append(el("span", "project__initials", initials(title)));
  }
  item.append(cover);

  const body = el("div", "project__body");
  body.append(el("h3", "project__title", title));

  // Status (or genre) pill + category
  const meta = el("p", "project__meta");
  meta.append(cardPill(project));
  const pick = pickTag(project);
  if (pick) meta.append(pick);
  if (project.category) meta.append(el("span", "project__category", project.category));
  if (playsInBrowser(project)) meta.append(el("span", "project__instant", "Plays in your browser"));
  body.append(meta);

  if (project.summary) {
    body.append(el("p", "project__summary", project.summary));
  }

  // Version note: "v1.4 · Added night mode". Both parts are optional
  // ("version" and "latest" in projects.json); leave them "" to show nothing.
  const version = String(project.version || "").trim().replace(/^v/i, "");
  const latest = String(project.latest || "").trim();
  if (version || latest) {
    const note = el("p", "project__version");
    if (version) note.append(el("strong", null, "v" + version));
    if (version && latest) note.append(" · ");
    if (latest) note.append(latest);
    body.append(note);
  }

  // The progress bar. It's decoration only (the status is already
  // written in text above), so screen readers skip it.
  const field = el("div", "field is-waiting");
  field.setAttribute("aria-hidden", "true");
  field.style.setProperty("--progress", status.spot);
  field.dataset.stage = status.stage;
  field.append(el("span", "field__drive"), el("span", "field__ball"));
  body.append(field);

  // Links: "link" is where to try the project ("Play" for games),
  // and it is optional.
  // ("code", the GitHub repo, is kept in projects.json for the
  // robots and the studio report, but the site doesn't link it: Kelbo,
  // 2026-11-18, keep the repos findable, not advertised.)
  // Tapping the card opens the main link (project__main, see style.css):
  // a game's own info page, or "Take a look" for everything else. The
  // "Play" button still goes straight to the game.
  const links = el("p", "project__links");
  if (project.link) {
    // Games get a big clay "Play" button; everything else a plain link.
    const link = isGame(project)
      ? el("a", "button button--play", "Play")
      : el("a", "project__link project__main", "Take a look →");
    link.href = project.link;
    // The arrow is decoration; give screen readers a clear name that starts
    // with the words on the button (so "tap Play" works by voice too).
    link.setAttribute("aria-label", (isGame(project) ? "Play " : "Take a look at ") + title);
    links.append(link);
  }
  if (isGame(project)) {
    const more = el("a", "project__link project__main", "About this game →");
    more.href = gamePage(title);
    more.setAttribute("aria-label", "About this game: " + title);
    links.append(more);
  }
  if (links.children.length) body.append(links);

  // Screenshots: "shots" in projects.json is a list of { src, alt }. They
  // sit in a closed "Screenshots (4)" drawer so the cards stay short; the
  // pictures only download once the drawer is opened (loading="lazy").
  // The home page hides this with CSS, since it shows the short cards.
  if (Array.isArray(project.shots) && project.shots.length) {
    const drawer = el("details", "shots");
    drawer.append(el("summary", null, "Screenshots (" + project.shots.length + ")"));
    const strip = el("div", "shots__strip");
    strip.tabIndex = 0; // so keyboard users can scroll the strip with the arrow keys
    strip.setAttribute("role", "region");
    strip.setAttribute("aria-label", title + " screenshots");
    project.shots.forEach((shot) => {
      const img = el("img");
      setPicture(img, shot.src);
      img.alt = shot.alt || "";
      img.loading = "lazy";
      img.decoding = "async";
      strip.append(img);
    });
    drawer.append(strip);
    body.append(drawer);
  }

  item.append(body);
  return item;
}

// Put a list of projects into a <ul>, replacing what was there.
// Cards fade in as they scroll into view.
function fillList(listEl, projects, emptyMessage) {
  listEl.replaceChildren();
  if (projects.length === 0) {
    listEl.append(el("li", "project-list__note", emptyMessage));
    return;
  }
  projects.forEach((p, i) => {
    const card = renderProject(p);
    card.style.setProperty("--i", i % 4); // stagger each row of cards
    listEl.append(card);
    reveal(card);
  });
}

/* ---------- Scroll reveal ----------
   Cards and sections start slightly faded and low, then slide up into
   place as they scroll into view. A card's progress bar fills at the
   same moment. Skipped entirely if "reduce motion" is on, or in old
   browsers, so content is never hidden by accident. */
const revealObserver =
  !REDUCE_MOTION && "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            showNow(entry.target);
            revealObserver.unobserve(entry.target);
          });
        },
        { rootMargin: "0px 0px -8% 0px" }
      )
    : null;

function showNow(node) {
  node.classList.add("is-in");
  // Start the progress bar filling. Wait two frames so the browser
  // draws it empty first, then animates to the right spot.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      node.querySelectorAll(".field.is-waiting").forEach((f) => f.classList.remove("is-waiting"));
    });
  });
}

function reveal(node) {
  if (!revealObserver) {
    showNow(node);
    return;
  }
  node.classList.add("reveal");
  revealObserver.observe(node);
}

/* ---------- Moving covers ----------
   A game with a short recorded clip plays it, silently and on a loop, in
   place of its cover picture while most of the card is on screen, and
   stops when it scrolls away. The card clip ("cardClip", 1280x960, 30
   frames a second, six to eight seconds) opens on the cover picture
   itself and its end melts back into its start, so the picture simply
   comes to life. The clip (up to about 1.5 MB) is only downloaded
   once its card has stayed in view for CLIP_WAIT (about 0.7 s), so
   scrolling past a card downloads nothing, and it plays CLIP_LOOPS
   (three) times, then the picture comes back; pointing at the cover
   or tapping it plays it again. Skipped with "reduce motion", and when
   the phone has Data Saver on (iPhones never say, which is why the
   wait and the three loops are there for everyone). */
const SAVE_DATA =
  Boolean(navigator.connection && navigator.connection.saveData) || window.matchMedia("(prefers-reduced-data: reduce)").matches;
const CLIP_WAIT = 700; // ms a card must stay in view before its clip is fetched
const CLIP_LOOPS = 3; // times a clip plays before it rests
const clipWaits = new WeakMap(); // cover -> the timer counting its CLIP_WAIT
const clipObserver =
  !REDUCE_MOTION && !SAVE_DATA && "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const cover = entry.target;
            if (entry.intersectionRatio < 0.6) pauseClip(cover);
            else if (!clipWaits.has(cover)) {
              clipWaits.set(
                cover,
                setTimeout(() => {
                  clipWaits.delete(cover);
                  playClip(cover);
                }, CLIP_WAIT)
              );
            }
          });
        },
        { threshold: [0, 0.6] }
      )
    : null;

function watchClip(cover, src) {
  if (!clipObserver) return;
  cover.dataset.clip = src;
  clipObserver.observe(cover);
  // A clip that has played its three loops starts again when pointed at
  // or tapped (a tap on a tile also opens the game, as before)
  cover.addEventListener("pointerenter", () => {
    if (!("clipDone" in cover.dataset)) return;
    delete cover.dataset.clipDone;
    playClip(cover);
  });
}

// No clip starts until the page has finished loading and the phone has a
// quiet moment: a clip on screen at the start (the home page's spotlight)
// would otherwise download alongside the first pictures and slow them
// down on a phone. Once that moment comes, every watched cover is looked
// at again, so one already on screen starts playing then.
let clipsReady = false;
function letClipsPlay() {
  if (clipsReady) return;
  clipsReady = true;
  if (!clipObserver) return;
  document.querySelectorAll("[data-clip]").forEach((cover) => {
    clipObserver.unobserve(cover);
    clipObserver.observe(cover);
  });
}
if (clipObserver) {
  const quietMoment = () =>
    "requestIdleCallback" in window ? requestIdleCallback(letClipsPlay, { timeout: 2000 }) : setTimeout(letClipsPlay, 300);
  if (document.readyState === "complete") quietMoment();
  else window.addEventListener("load", quietMoment, { once: true });
}

// The Workbench's rows (shelfRow) only play their clip when they are big
// tiles (computer width, the same 64rem as style.css); on a phone they're
// small thumbnails and stay still. If the window shrinks, any playing clip
// stops. The home and Games pages' tiles play at every size.
const TILE_WIDTH = window.matchMedia("(min-width: 64rem)");
const onTileWidth = () => {
  document.querySelectorAll("[data-clip-wide]").forEach((cover) => {
    if (!TILE_WIDTH.matches) pauseClip(cover);
    else if (clipObserver) {
      // Look again, so a tile already on screen starts playing
      clipObserver.unobserve(cover);
      clipObserver.observe(cover);
    }
  });
};
if (TILE_WIDTH.addEventListener) TILE_WIDTH.addEventListener("change", onTileWidth);

function playClip(cover) {
  if (!clipsReady) return; // letClipsPlay looks again once the page has loaded
  if ("clipWide" in cover.dataset && !TILE_WIDTH.matches) return;
  if ("clipDone" in cover.dataset) return; // played its three loops: resting
  let video = cover.querySelector("video");
  if (!video) {
    video = el("video", "project__clip");
    // Phones only let a video start by itself if it's silent and inline
    video.muted = true;
    video.playsInline = true;
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.disablePictureInPicture = true;
    video.tabIndex = -1;
    video.setAttribute("aria-hidden", "true"); // decoration, like the cover picture
    // Fade it in over the picture once it's really moving
    video.addEventListener("playing", () => cover.classList.add("is-playing"));
    // Count the loops: the time jumping back to the start is one more
    // done. The last one isn't looped, so it ends, and the picture (the
    // clip's own first frame) fades back in over it.
    video.addEventListener("timeupdate", () => {
      if (video.currentTime < video.clipAt && ++video.clipLoops >= CLIP_LOOPS - 1) video.loop = false;
      video.clipAt = video.currentTime;
    });
    video.addEventListener("ended", () => {
      cover.dataset.clipDone = "";
      cover.classList.remove("is-playing");
    });
    video.src = cover.dataset.clip;
    cover.append(video);
  }
  if (video.ended || video.clipLoops === undefined) {
    // New, or starting again after a rest: three fresh loops
    video.clipLoops = 0;
    video.clipAt = 0;
    video.loop = true;
  }
  const started = video.play();
  if (started && started.catch) started.catch(() => {}); // refused: the picture stays
}

function pauseClip(cover) {
  // Scrolled away before the wait was up: nothing is fetched
  clearTimeout(clipWaits.get(cover));
  clipWaits.delete(cover);
  const video = cover.querySelector("video");
  if (video) video.pause();
}

/* ---- Supporter games stay behind the Supporter tier (Kelbo, 11 Dec 2026) --
   A Level 2 game ("supporters": true in projects.json) keeps its own game
   page and its Passport page, but neither shows a way to play it until the
   account Worker (account.longlight.games, the one place that knows) says
   this visitor is a Longlight Supporter. Anyone else sees supporterLock:
   "Become a Supporter" and "Sign in".
   Honest limit: this hides the ways in on longlight.games. The game's own
   address is still a public GitHub Pages site (and its code is public on
   GitHub), so someone who already knows the address can open it.
   ------------------------------------------------------------------------ */
let supporterAnswer = null;
// true only when the Worker says "supporter"; false when it says no, when
// it can't be reached, or offline. One ask per page view.
function askSupporter() {
  if (!supporterAnswer) {
    supporterAnswer = fetch("https://account.longlight.games/api/me", { credentials: "include" })
      .then((response) => (response.ok ? response.json() : null))
      .then((me) => Boolean(me && me.ok === true && me.supporter === true))
      .catch(() => false);
  }
  return supporterAnswer;
}

// The lock shown in place of Play: what it is, and the two ways in.
function supporterLock(tag, title) {
  const box = el(tag || "div", "supporter-lock");
  box.append(
    el("span", "supporter-lock__line", "A Supporter game. Longlight Supporters play " + title + " on the Workbench.")
  );
  const ways = el("span", "supporter-lock__ways");
  const join = el("a", "button button--send", "Become a Supporter");
  join.href = "support.html#supporter";
  const sign = el("a", "button button--ghost", "Sign in");
  sign.href = "account.html";
  sign.setAttribute("aria-label", "Already a Supporter? Sign in");
  ways.append(join, sign);
  box.append(ways);
  return box;
}

// The pair of buttons on a game page: "Play" goes to the game's own
// address, "Play on this page" opens it in a frame here ("Play here" in
// the notes and the code). One word, Play, on every Play button on the
// site (Kelbo, 2 Jan 2027; they read "Play it" and "Play here" before).
function addPlayButtons(links, project, title) {
  const play = el("a", "button button--play", "Play");
  play.href = project.link;
  play.setAttribute("aria-label", "Play " + title);
  play.dataset.title = title;
  play.dataset.image = project.image || "";
  links.append(play);
  // "Play here" opens the game inside this page (see openPlayer).
  const here = el("button", "button button--ghost button--here", "Play on this page");
  here.type = "button";
  here.setAttribute("aria-label", "Play on this page: " + title);
  here.dataset.playHere = project.link; // analytics.js counts it like a tap on Play
  here.addEventListener("click", () => openPlayer(project, here));
  links.append(here);
}

// A game's own page (game.html?g=funded): the cover, the story, every
// screenshot open in a strip, the buttons, and links to the other games.
// Everything comes from projects.json. Optional "story" in a project is a
// longer write-up; a blank line (\n\n) starts a new paragraph.
function setUpGame(box, projects) {
  const games = projects.filter(isGame);
  // game-<slug>.html says which game in data-game; game.html?g=<slug> in the address.
  const wanted = box.dataset.game || new URLSearchParams(location.search).get("g") || "";
  const project = games.find((p) => projectSlug(p.title) === projectSlug(wanted));
  const heading = document.querySelector("[data-game-title]");

  if (!project) {
    if (heading) heading.textContent = "Game not found";
    const wall = document.querySelector(".page-head");
    if (wall) wall.style.setProperty("--w", wallWidth("Game not found"));
    box.replaceChildren(
      el("p", "game__note", "That game isn't on the site. It may have been renamed or taken off.")
    );
    const back = el("a", "button button--ghost", "See all games");
    back.href = "games.html";
    box.append(back);
    return;
  }

  const title = project.title || "Untitled";
  const status = findStatus(project.status);
  if (heading) heading.textContent = title;
  // The elevator wall (style.css, "Page heads") is painted in the game's colour
  const head = heading && heading.closest(".page-head");
  if (head) {
    head.style.setProperty("--w", wallWidth(title));
    const paint = gamePaint(project.colour);
    if (paint) head.style.setProperty("--wall", paint);
  }
  document.title = title + " · Longlight Interactive";
  // Handy for game.html?g=; link-preview crawlers don't run scripts, so
  // only the game-<slug>.html copies show the game's own card when shared.
  const setMeta = (sel, value) => {
    const node = document.querySelector(sel);
    if (node && value) node.setAttribute("content", value);
  };
  setMeta('meta[name="description"]', project.summary);
  setMeta('meta[property="og:title"]', title + " · Longlight Interactive");
  setMeta('meta[property="og:description"]', project.summary);

  // A public game's page wears that game's own colours (game-look.css).
  // The deploy's game-<slug>.html copies already say so in their <body>.
  const look = project.supporters !== true;
  if (look) document.body.dataset.look = projectSlug(title);

  box.replaceChildren();
  const top = el("div", "game__top");

  // Cover (a coloured tile with initials if there's no picture)
  const cover = el("div", "project__cover game__cover");
  cover.dataset.cat = String(project.category || "").trim().toLowerCase();
  // "art" (640x480 + @2x) can lead the game page in place of the cover,
  // while the cards keep the live-game cover and its clip. No game uses it
  // now (the AI key art came off on 2026-11-27); the cover leads.
  const coverSrc = project.art || project.image;
  if (coverSrc) {
    const img = el("img");
    setPicture(img, coverSrc);
    img.alt = (project.art ? "Key art for " : "Cover of ") + title;
    img.width = 640;
    img.height = 480;
    cover.append(img);
  } else {
    cover.append(el("span", "project__initials", initials(title)));
  }

  // The lead: the one-line tagline and Play come first, so Play is on the
  // first screen (Kelbo, 21 Dec 2026). The styles put the cover under it on
  // a phone and beside it on a computer; the rest follows.
  const lead = el("div", "game__info game__lead");
  const tagline = String(project.tagline || "").trim();
  const pick = pickTag(project);
  if (look) {
    // One plain line in place of the pills: "Hotel management · GF's pick.
    // Free, nothing to download." A game still in the works says so first.
    if (tagline) lead.append(el("p", "game__tagline", tagline));
    const facts = [status.stage === "out" ? "" : status.label, gameGenre(project), pick ? pick.textContent : ""];
    const line = facts.filter(Boolean).join(" · ");
    lead.append(el("p", "game__genre", (line ? line + ". " : "") + "Free, nothing to download."));
  } else {
    const meta = el("p", "project__meta");
    meta.append(statusPill(status));
    if (pick) meta.append(pick);
    if (project.category) meta.append(el("span", "project__category", project.category));
    if (playsInBrowser(project)) meta.append(el("span", "project__instant", "Plays in your browser, no download"));
    lead.append(meta);
    if (tagline) lead.append(el("p", "game__tagline", tagline));
  }

  // Our own guess at the age rating ("age" in projects.json). Nobody official
  // rated the games, so the line says so and never uses ESRB's names or icons.
  if (project.age) lead.append(el("p", "game__genre", "Best guess age rating: " + project.age + " (not official)"));

  const info = el("div", "game__info");
  if (project.summary) info.append(el("p", "game__summary", project.summary));

  const version = String(project.version || "").trim().replace(/^v/i, "");
  const latest = String(project.latest || "").trim();
  if (version || latest) {
    const note = el("p", "project__version");
    if (version) note.append(el("strong", null, "v" + version));
    if (version && latest) note.append(" · ");
    if (latest) note.append(latest);
    const updated = updatedText(project);
    if (updated) note.append(" · ", updated);
    info.append(note);
  }

  if (!look) {
    const field = el("div", "field is-waiting");
    field.setAttribute("aria-hidden", "true");
    field.style.setProperty("--progress", status.spot);
    field.dataset.stage = status.stage;
    field.append(el("span", "field__drive"), el("span", "field__ball"));
    info.append(field);
  }

  const links = el("p", "project__links");
  // A Level 2 game ("supporters": true) shows a lock instead of Play until
  // the account Worker says this visitor is a Supporter (supporterLock).
  if (project.link && project.supporters === true) {
    const lock = supporterLock("p", title);
    lead.append(lock);
    askSupporter().then((yes) => {
      if (!yes) return;
      addPlayButtons(links, project, title);
      lock.replaceWith(links);
    });
  } else if (project.link) {
    addPlayButtons(links, project, title);
  }
  if (links.children.length) lead.append(links);
  top.append(lead, cover);
  box.append(top);
  (look ? box : top).append(info); // under the coloured band, or beside the cover

  // The game's trailer, with sound ("trailer" in projects.json, a 16:9 .mp4 in
  // assets/trailers/ with a same-named .jpg still). It never plays by itself,
  // and only the still downloads until play is pressed.
  if (project.trailer) {
    const section = el("section", "game__film");
    section.append(el("h2", null, "Trailer"));
    const video = el("video");
    video.src = project.trailer;
    video.poster = String(project.trailer).replace(/\.mp4$/i, ".jpg");
    video.preload = "none";
    video.controls = true;
    video.playsInline = true;
    video.width = 1280;
    video.height = 720;
    video.setAttribute("aria-label", "The " + title + " trailer, with sound");
    section.append(video, el("p", "game__clip-note", "Recorded from the real game. It has sound."));
    box.append(section);
  }

  // The longer write-up, if projects.json has a "story" for this game
  const story = String(project.story || "").trim();
  if (story) {
    const section = el("section", "game__story");
    section.append(el("h2", null, "The story"));
    story.split(/\n\s*\n/).forEach((para) => section.append(el("p", null, para.trim())));
    box.append(section);
  }

  // A short "How to play" card, if projects.json has a "guide" for this game:
  // { start: [3 steps for the first ten minutes], tips: [3 tips], mistake: "..." }.
  // All plain text (el sets textContent), so nothing in it can run as code.
  const guide = project.guide && typeof project.guide === "object" ? project.guide : null;
  const lines = (list) => (Array.isArray(list) ? list.map((x) => String(x || "").trim()).filter(Boolean) : []);
  if (guide) {
    const start = lines(guide.start);
    const tips = lines(guide.tips);
    const mistake = String(guide.mistake || "").trim();
    if (start.length || tips.length || mistake) {
      const section = el("section", "game__guide");
      section.id = "how-to-play";
      section.append(el("h2", null, "How to play"));
      if (start.length) {
        section.append(el("h3", null, "Your first ten minutes"));
        const list = el("ol");
        start.forEach((step) => list.append(el("li", null, step)));
        section.append(list);
      }
      if (tips.length) {
        section.append(el("h3", null, "Tips"));
        const list = el("ul");
        tips.forEach((tip) => list.append(el("li", null, tip)));
        section.append(list);
      }
      if (mistake) {
        section.append(el("h3", null, "Easy to get wrong"));
        section.append(el("p", null, mistake));
      }
      box.append(section);
    }
  }

  // A short silent clip of the game ("clip" in projects.json, an .mp4 in
  // assets/clips/ with a same-named .jpg still beside it). Nothing but the
  // still downloads until the visitor presses play (preload="none").
  if (project.clip) {
    const section = el("section", "game__clip");
    section.append(el("h2", null, "See it move"));
    const video = el("video");
    video.src = project.clip;
    video.poster = String(project.clip).replace(/\.mp4$/i, ".jpg");
    video.preload = "none";
    video.controls = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.width = 720;
    video.height = 1440;
    video.setAttribute("aria-label", "A short silent clip of " + title);
    section.append(video, el("p", "game__clip-note", "A short silent clip, recorded from the game on a phone-sized screen."));
    box.append(section);
  }

  // "Under the hood": a few honest numbers about a game's own engine, and an
  // optional live demo ("engine" in projects.json; see addEngineSection).
  if (project.engine && typeof project.engine === "object") addEngineSection(box, project.engine, title);

  // A cinematic loop ("film" in projects.json, an .mp4 in assets/films/ with
  // a same-named .jpg still). It is painted art, not gameplay, and says so.
  // Like the clip, only the still downloads until play is pressed.
  if (project.film) {
    const section = el("section", "game__film");
    section.append(el("h2", null, "Cinematic"));
    const video = el("video");
    video.src = project.film;
    video.poster = String(project.film).replace(/\.mp4$/i, ".jpg");
    video.preload = "none";
    video.controls = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.width = 1280;
    video.height = 720;
    video.setAttribute("aria-label", "A short silent cinematic of " + title + ", not gameplay");
    section.append(video, el("p", "game__clip-note", "A cinematic, not gameplay: a short silent mood piece for the game."));
    box.append(section);
  }

  // Every screenshot, open in a swipe strip
  if (Array.isArray(project.shots) && project.shots.length) {
    const section = el("section", "game__shots");
    section.append(el("h2", null, "Screenshots"));
    const strip = el("div", "shots__strip");
    strip.tabIndex = 0;
    strip.setAttribute("role", "region");
    strip.setAttribute("aria-label", title + " screenshots");
    project.shots.forEach((shot) => {
      const img = el("img");
      setPicture(img, shot.src);
      img.alt = shot.alt || "";
      img.loading = "lazy";
      img.decoding = "async";
      strip.append(img);
    });
    section.append(strip);
    box.append(section);
  }

  // Play again at the end: after How to play and the screenshots the pair
  // at the top is a long scroll back (Kelbo, 2 Jan 2027). The same buttons
  // from the same function, or the same lock on a Supporter game; a game
  // with no link has nothing at the top, so nothing here either.
  if (project.link) {
    const section = el("section", "game__play-end");
    section.append(el("h2", null, "Play " + title));
    const again = el("p", "project__links");
    if (project.supporters === true) {
      const lock = supporterLock("p", title);
      section.append(lock);
      askSupporter().then((yes) => {
        if (!yes) return;
        addPlayButtons(again, project, title);
        lock.replaceWith(again);
      });
    } else {
      section.append(el("p", "game__play-end-note", "Free, nothing to download."));
      addPlayButtons(again, project, title);
      section.append(again);
    }
    box.append(section);
  }

  // The other games, as plain links. Only the public ones: Level 2 games
  // ("supporters": true) stay off this list, like every other public list,
  // and hidden games never reach here at all.
  const others = games.filter((g) => g !== project && !g.hidden && g.supporters !== true);
  let moreSection = null;
  if (others.length) {
    const section = el("section", "game__more");
    section.append(el("h2", null, "More Longlight games"));
    const list = el("ul", "game__more-list");
    others.forEach((g) => {
      const item = el("li");
      const link = el("a", null, g.title);
      link.href = gamePage(g.title);
      item.append(link);
      list.append(item);
    });
    section.append(list);
    box.append(section);
    moreSection = section;
  }

  // Devlog posts about this game go just above "More Longlight games".
  // The devlog leaves out posts about Supporters' games, so no links to them.
  if (project.supporters !== true) addGameDevlog(box, title, moreSection);

  // Stage A of the GSAP motion: sections below the screen rise in as they
  // scroll up (motion.js, gamePage). Nothing is hidden until it has loaded.
  loadMotion().then((motion) => {
    motion.gamePage(box);
    motion.scrollMoments(); // the cover drifts as you scroll
  }, () => {});
}

/* ----------------------------------------------------------------------
   DEVLOG
   ----------------------------------------------------------------------
   Posts live in devlog.json: {"posts": [...]}, newest first. Each post
   has a "date" (2026-10-24), a "title", a "body" (a blank line starts a
   new paragraph) and, if it's about one game, that game's "game" title
   from projects.json. devlog.html shows them all; a game's page shows
   the ones about it.
   ---------------------------------------------------------------------- */
let devlogPosts = null;
async function loadDevlog() {
  if (!devlogPosts) {
    devlogPosts = fetch("devlog.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : { posts: [] }))
      .then((data) => (Array.isArray(data.posts) ? data.posts : []))
      .catch((err) => {
        console.error("Couldn't load devlog.json:", err);
        return [];
      });
  }
  return devlogPosts;
}

// "Updated January 2, 2027": the day of a game's newest release, for its
// game page and its What's new row. The deploy writes "released" into the
// live projects.json (sync-releases.mjs); the repo's file has none, so a
// local copy shows no date.
function updatedText(project) {
  const day = String((project && project.released) || "");
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? "Updated " + devlogDate(day) : "";
}

// "2026-10-24" -> "October 24, 2026" (read as a calendar date, so the
// visitor's time zone can't shift it a day).
function devlogDate(date) {
  const [y, m, d] = String(date).split("-").map(Number);
  if (!y || !m || !d) return String(date || "");
  return new Date(y, m - 1, d).toLocaleDateString("en-CA", { year: "numeric", month: "long", day: "numeric" });
}

// The address of one post on devlog.html, e.g. devlog.html#2026-10-25-play-here-game-pages-and-a-press-kit
function devlogId(post) {
  return post.date + "-" + projectSlug(post.title);
}

// A long post (the "Behind the build" ones ran to about 3,500 px each on a
// phone) folds to its opening paragraphs with a "Read on" button. A link
// to the post (the feed, a game's page, the home page, By month) opens it.
const POST_FOLD_AT = 2400; // fold a body longer than this many characters
const POST_FOLD_KEEP = 2; // paragraphs left showing

function renderPost(post, games) {
  const item = el("li", "post");
  item.id = devlogId(post);
  const head = el("p", "post__meta");
  const time = el("time", null, devlogDate(post.date));
  time.dateTime = post.date;
  head.append(time);
  const game = post.game && games.find((g) => g.title === post.game);
  if (game) {
    head.append(" · ");
    const link = el("a", null, game.title);
    link.href = gamePage(game.title);
    head.append(link);
  }
  item.append(head, el("h2", "post__title", post.title || "Update"));
  const body = String(post.body || "");
  const paras = body
    .split(/\n\s*\n/)
    .map((para) => para.trim())
    .filter(Boolean);
  const fold = body.length > POST_FOLD_AT && paras.length > POST_FOLD_KEEP;
  paras.slice(0, fold ? POST_FOLD_KEEP : paras.length).forEach((para) => item.append(el("p", null, para)));
  if (fold) {
    // The rest waits behind a real button. It goes away once pressed, and
    // the place in the page moves to the newly shown words, so a keyboard
    // or screen reader carries straight on from there.
    // "until-found" still hides it, but lets the browser's find-in-page
    // look inside and open the post; an older browser just hides it.
    const rest = el("div", "post__rest");
    rest.setAttribute("hidden", "until-found");
    rest.addEventListener("beforematch", () => openPost(item));
    rest.tabIndex = -1;
    paras.slice(POST_FOLD_KEEP).forEach((para) => rest.append(el("p", null, para)));
    const more = el("button", "button post__more", "Read on");
    more.type = "button";
    more.setAttribute("aria-expanded", "false");
    more.setAttribute("aria-label", "Read on: " + (post.title || "Update"));
    more.addEventListener("click", () => {
      openPost(item);
      rest.focus({ preventScroll: true });
    });
    item.append(more, rest);
  }
  return item;
}

// Unfold a post. Safe on a short post or one that is already open.
function openPost(item) {
  const more = item.querySelector(".post__more");
  const rest = item.querySelector(".post__rest");
  if (!more || !rest) return;
  more.hidden = true;
  rest.hidden = false;
}

// The art gallery (gallery.html) is plain HTML, one <h3> and its pictures
// per game. A game marked "hidden": true in projects.json drops out of it
// too, so hiding a game never needs a gallery edit; un-hide it and its
// pictures come back by themselves. If projects.json can't load, every
// group stays.
async function setUpGalleryHidden() {
  const heads = document.querySelectorAll(".gallery__game");
  if (heads.length === 0) return;
  let all;
  try {
    const response = await fetch("projects.json", { cache: "no-cache" });
    if (!response.ok) return;
    all = await response.json();
  } catch (err) {
    return;
  }
  if (!Array.isArray(all)) return;
  // Level 2 games ("supporters": true) are off the public pages too.
  const hiddenTitles = new Set(all.filter((p) => p && (p.hidden === true || p.supporters === true)).map((p) => p.title));
  heads.forEach((head) => {
    if (!hiddenTitles.has(head.textContent.trim())) return;
    head.hidden = true;
    const pics = head.nextElementSibling;
    if (pics && pics.classList.contains("gallery")) pics.hidden = true;
  });
}

async function setUpDevlog() {
  const list = document.querySelector("[data-devlog]");
  if (!list) return;
  let posts = await loadDevlog();
  let games = [];
  let hiddenTitles = new Set();
  try {
    const response = await fetch("projects.json", { cache: "no-cache" });
    if (response.ok) {
      const all = (await response.json()).map(cleanProject);
      games = all.filter((p) => isGame(p) && !p.hidden && p.supporters !== true);
      // A post about a hidden game ("game" names it) stays off the page
      // until that game is un-hidden; devlog.json keeps every post.
      hiddenTitles = new Set(all.filter((p) => p.hidden || p.supporters === true).map((p) => p.title));
    }
  } catch (e) {}
  posts = posts.filter((post) => !hiddenTitles.has(post.game));
  list.replaceChildren();
  if (posts.length === 0) {
    list.append(el("li", "project-list__note", "No posts yet. Check back soon."));
    return;
  }
  const items = posts.map((post) => {
    const item = renderPost(post, games);
    list.append(item);
    reveal(item);
    return item;
  });
  const showPosts = setUpDevlogSide(posts, items, games);
  // Opened from a link to one post: unfold it if it is a long one and bring
  // it into view now that it exists. The same for a link followed while
  // the page is open (By month, or an address typed in).
  const toLinkedPost = () => {
    if (!location.hash) return;
    let id = location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch (e) {} // a stray "%" in the address: use it as typed
    const target = document.getElementById(id);
    if (!target) return;
    if (target.hidden && showPosts) showPosts("All"); // the picked game's chip was hiding it
    openPost(target);
    target.scrollIntoView();
  };
  toLinkedPost();
  window.addEventListener("hashchange", toLinkedPost);
}

// The side panel on devlog.html (Kelbo, 8 Dec 2026: on a computer the
// posts sat in a narrow column with an empty right half). There it stays
// in view while you scroll and holds three things:
//   1. "Show posts about": one button per game that has posts, plus
//      "Studio news" for posts with no game. A tap hides the other posts.
//   2. "By month": a link to the first shown post of each month, with how
//      many posts that month has (it follows the game buttons).
//   3. "Follow along": the RSS feed, What's new and the Games page.
// Below 64rem wide (phones and tablets) style.css shows only the first,
// as a row of chips above the posts that wraps: the page was about
// 34,000 px tall on a phone with no way to narrow it. The picked game
// stays picked when the window changes width.
// Hands back its show(key), so a link to a post the chips are hiding can
// bring every post back (setUpDevlog).
const DEVLOG_STUDIO = "Studio news";

function setUpDevlogSide(posts, items, games) {
  const side = document.querySelector("[data-devlog-side]");
  if (!side || posts.length === 0) return;
  const keyOf = (post) => post.game || DEVLOG_STUDIO;

  // The buttons: All, Studio news (if any), then each game in Kelbo's order.
  const count = (key) => posts.filter((post) => keyOf(post) === key).length;
  const keys = ["All"];
  if (count(DEVLOG_STUDIO)) keys.push(DEVLOG_STUDIO);
  games.forEach((g) => {
    if (count(g.title)) keys.push(g.title);
  });

  const filterHead = el("h2", "devlog-side__head", "Show posts about");
  filterHead.id = "devlog-side-filter";
  const filters = el("div", "filters devlog-side__filters");
  motionPills();
  filters.setAttribute("role", "group");
  filters.setAttribute("aria-labelledby", filterHead.id);
  const status = el("p", "visually-hidden");
  status.setAttribute("role", "status");
  const monthHead = el("h2", "devlog-side__head", "By month");
  const months = el("ul", "devlog-side__months");
  const followHead = el("h2", "devlog-side__head", "Follow along");
  const follow = el("ul", "devlog-side__links");
  [
    ["feed.xml", "RSS feed"],
    ["whats-new.html", "What's new in every game"],
    ["games.html", "All the games"],
  ].forEach(([href, words]) => {
    const link = el("a", null, words);
    link.href = href;
    const li = el("li");
    li.append(link);
    follow.append(li);
  });

  let current = "All";

  // One line per month with posts shown, newest first, linking to that
  // month's newest shown post.
  function fillMonths() {
    months.replaceChildren();
    const seen = new Map();
    posts.forEach((post, i) => {
      if (items[i].hidden) return;
      const month = String(post.date).slice(0, 7);
      if (!seen.has(month)) seen.set(month, { first: items[i], date: post.date, n: 0 });
      seen.get(month).n++;
    });
    seen.forEach(({ first, date, n }) => {
      const [y, m] = String(date).split("-").map(Number);
      const name = y && m ? new Date(y, m - 1, 1).toLocaleDateString("en-CA", { year: "numeric", month: "long" }) : date;
      const link = el("a", null, name);
      link.href = "#" + first.id;
      const li = el("li");
      li.append(link, el("span", "devlog-side__count", String(n)));
      li.lastChild.setAttribute("aria-label", n === 1 ? "1 post" : `${n} posts`);
      months.append(li);
    });
  }

  function show(key) {
    current = key;
    let shown = 0;
    posts.forEach((post, i) => {
      items[i].hidden = !(key === "All" || keyOf(post) === key);
      if (!items[i].hidden) {
        shown++;
        showNow(items[i]); // skip the fade-in for posts that come back
      }
    });
    filters.querySelectorAll("button").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.key === key));
    });
    const noun = shown === 1 ? "post" : "posts";
    status.textContent = key === "All" ? `Showing all ${shown} ${noun}.` : `Showing ${shown} ${noun} about ${key}.`;
    fillMonths();
  }

  keys.forEach((key) => {
    const btn = el("button");
    btn.type = "button";
    btn.dataset.key = key;
    btn.setAttribute("aria-pressed", String(key === "All"));
    btn.append(key + " ", el("span", "game-filters__count", "· " + (key === "All" ? posts.length : count(key))));
    btn.addEventListener("click", () => {
      if (key === current) return;
      show(key);
      // Back to the top of the posts, so the first one shown is in view.
      const top = document.querySelector("[data-devlog]");
      if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
    });
    filters.append(btn);
  });

  fillMonths();
  side.append(filterHead, filters, status, monthHead, months, followHead, follow);
  side.hidden = false;
  return show;
}

// On a game's page: "Under the hood", from "engine" in projects.json:
//   { "intro": "...", "stats": [{ "value": "22", "label": "..." }],
//     "notes": ["..."], "demo": "assets/demos/<name>.js", "demoNote": "..." }
// Every number in it must be real (measured or from the game's own docs).
// All text goes in with textContent. The demo is a module built from the
// game's own code (Season Ticket: npm run engine-demo in its repo). Nothing
// of it downloads until the visitor taps the button; then it is imported and
// its mount(element) plays inside the card. Only a file under assets/demos/
// is ever loaded, and the page's Content-Security-Policy allows only this
// site's own scripts anyway.
function addEngineSection(box, engine, title) {
  const text = (v) => String(v || "").trim();
  const stats = Array.isArray(engine.stats)
    ? engine.stats.filter((s) => s && text(s.value) && text(s.label))
    : [];
  const notes = Array.isArray(engine.notes) ? engine.notes.map(text).filter(Boolean) : [];
  const demo = text(engine.demo);
  const demoOk = /^assets\/demos\/[a-z0-9-]+\.js$/.test(demo);
  if (!text(engine.intro) && !stats.length && !notes.length && !demoOk) return;

  const section = el("section", "game__engine");
  section.id = "under-the-hood";
  section.append(el("h2", null, "Under the hood"));
  if (text(engine.intro)) section.append(el("p", "game__engine-intro", text(engine.intro)));

  if (stats.length) {
    const list = el("ul", "game__engine-stats");
    stats.forEach((s) => {
      const item = el("li");
      item.append(el("strong", null, text(s.value)), el("span", null, text(s.label)));
      list.append(item);
    });
    section.append(list);
  }

  if (demoOk) {
    const stage = el("div", "game__engine-demo");
    const start = el("button", "button button--play game__engine-start", "Watch a live match");
    start.type = "button";
    start.setAttribute("aria-label", "Watch a live match of " + title + ", played by the real engine on this page");
    const hint = el("p", "game__engine-hint", text(engine.demoNote) || "The real engine, running on your device.");
    stage.append(start, hint);
    start.addEventListener("click", async () => {
      start.disabled = true;
      start.textContent = "Loading the engine…";
      try {
        const mod = await import("./" + demo);
        stage.classList.add("is-live");
        mod.mount(stage);
      } catch (err) {
        start.disabled = false;
        start.textContent = "Watch a live match";
        hint.textContent = "The demo couldn't load just now. Check your connection and try again.";
      }
    });
    section.append(stage);
  }

  if (notes.length) {
    const list = el("ul", "game__engine-notes");
    notes.forEach((n) => list.append(el("li", null, n)));
    section.append(list);
  }
  box.append(section);
}

// On a game's page: the devlog posts about that game, as dated links.
async function addGameDevlog(box, title, before) {
  const posts = (await loadDevlog()).filter((post) => post.game === title);
  if (posts.length === 0) return;
  const section = el("section", "game__devlog");
  section.append(el("h2", null, "From the devlog"));
  const list = el("ul", "game__devlog-list");
  posts.forEach((post) => {
    const item = el("li");
    const time = el("time", null, devlogDate(post.date));
    time.dateTime = post.date;
    const link = el("a", null, post.title);
    link.href = "devlog.html#" + devlogId(post);
    item.append(time, link);
    list.append(item);
  });
  section.append(list);
  if (before && before.parentNode === box) box.insertBefore(section, before);
  else box.append(section);
}

/* ----------------------------------------------------------------------
   PLAY HERE
   ----------------------------------------------------------------------
   "Play here" on a game's page opens the game in a frame that covers the
   whole screen, with a bar on top: the game's name, Full screen (where
   the phone allows it; iPhones don't for pages), Open in a new tab, and
   Close. The phone's Back button closes it too, because opening it adds
   a step to the history. Closing it stops the game (the frame is removed).
   ---------------------------------------------------------------------- */
function openPlayer(project, opener) {
  if (document.querySelector(".player")) return;
  const title = project.title || "Game";

  // Remember it for the home page's "Continue?" card, like Play it does.
  writeJSON(LAST_KEY, { title, link: project.link, image: project.image || "", at: Date.now() });
  notePlayed(title);

  const player = el("div", "player");
  player.setAttribute("role", "dialog");
  player.setAttribute("aria-modal", "true");
  player.setAttribute("aria-label", title);

  const bar = el("div", "player__bar");
  bar.append(el("p", "player__title", title));
  const tools = el("div", "player__tools");

  const frame = el("iframe", "player__frame");
  frame.src = project.link;
  frame.title = title;
  frame.allow = "fullscreen; autoplay; gamepad; screen-wake-lock";

  if (player.requestFullscreen) {
    const full = el("button", "player__tool", "Full screen");
    full.type = "button";
    full.addEventListener("click", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else player.requestFullscreen().catch(() => {});
    });
    tools.append(full);
  }
  const tab = el("a", "player__tool", "New tab");
  tab.href = project.link;
  tab.target = "_blank";
  tab.rel = "noopener";
  tab.setAttribute("aria-label", "Open " + title + " in a new tab");
  const close = el("button", "player__tool player__close", "Close");
  close.type = "button";
  close.setAttribute("aria-label", "Close " + title);
  tools.append(tab, close);
  bar.append(tools);
  player.append(bar, frame);

  // Tidy up: remove the frame (which stops the game and its sound), give
  // the page its scroll back, and put focus back on the button.
  let open = true;
  const shut = () => {
    if (!open) return;
    open = false;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    player.remove();
    behind.forEach((node) => { node.inert = false; });
    document.documentElement.classList.remove("has-player");
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("popstate", onBack);
    if (opener) opener.focus();
  };
  const onKey = (event) => {
    if (event.key === "Escape" && !document.fullscreenElement) history.back();
  };
  const onBack = () => shut();
  close.addEventListener("click", () => history.back());

  history.pushState({ player: true }, "");
  window.addEventListener("popstate", onBack);
  document.addEventListener("keydown", onKey);
  document.documentElement.classList.add("has-player");
  // The page behind can't be tabbed to or read out while the game covers it
  const behind = [...document.body.children].filter((node) => !node.inert);
  behind.forEach((node) => { node.inert = true; });
  document.body.append(player);
  frame.focus();
}

// The one short line on a home game card: "tagline" in projects.json
// (80 characters at most), or else the first sentence of "summary".
function gameTagline(project) {
  const tagline = String(project.tagline || "").trim();
  if (tagline) return tagline;
  const summary = String(project.summary || "").trim();
  const first = summary.match(/^.*?[.!?](?=\s|$)/);
  return first ? first[0] : summary;
}

// The game that opens the home and Games pages: the first one in
// projects.json with "featured": true, or the first game if none is. To
// change it, move a featured game higher in projects.json, or flip
// "featured".
function featuredGame(projects) {
  const games = projects.filter((p) => isGame(p) && p.link);
  return games.find((p) => p.featured === true) || games[0];
}

// How wide each letter of the wall's lettering is, in hundredths of its
// height, so a game's name can be painted as large as fits on one line.
const LETTER_WIDTHS = {"0":44, "1":38, "2":40, "3":41, "4":45, "5":42, "6":44, "7":41, "8":44, "9":44, A:46, B:44, C:47, D:47, E:39, F:39, G:47, H:48, I:22, J:22, K:46, L:36, M:58, N:48, O:47, P:42, Q:47, R:45, S:41, T:40, U:47, V:46, W:64, X:45, Y:45, Z:40, " ":13, "'":19, "-":34};
function wallWidth(title) {
  return ([...title.toUpperCase()].reduce((n, c) => n + (LETTER_WIDTHS[c] || 42), 0) / 100).toFixed(2);
}

// A game's colour as paint: near-black words have to read on it (5.5:1 or
// better against slate), so a dark colour is mixed with white, a little at
// a time, until they do. No colour in projects.json: "" (style.css uses clay).
function gamePaint(colour) {
  if (!/^#[0-9a-f]{6}$/i.test(colour || "")) return "";
  let rgb = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16));
  const light = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  const reads = () => (0.2126 * light(rgb[0]) + 0.7152 * light(rgb[1]) + 0.0722 * light(rgb[2]) + 0.05) / 0.0569 >= 5.5;
  while (!reads()) rgb = rgb.map((c) => c + (255 - c) * 0.06);
  return `rgb(${rgb.map(Math.round).join(", ")})`;
}

// What a game's big card and panel share: its own colour ("colour" in
// projects.json) and the two facts Blueprint mode's parts list reads.
function dressGame(node, project) {
  const paint = gamePaint(project.colour);
  if (paint) node.style.setProperty("--stripe", paint);
  node.dataset.genre = gameGenre(project);
  node.dataset.version = String(project.version || "").trim().replace(/^v/i, "");
}

// One game on the home page ("Pick a game") and the Games page: a big
// picture with the game's colour under it, the name, the genre as plain
// words, and a quiet Play (Kelbo, 21 Dec 2026: one loud button a page,
// the featured game's). The picture and the name open the game's own page.
// A game still in the works says so in front of its genre.
function gameTile(project) {
  const title = project.title || "Untitled";
  const tile = el("li", "tile");
  dressGame(tile, project);
  const pic = el("a", "tile__pic");
  pic.href = gamePage(title);
  pic.tabIndex = -1; // the name right below is the same link
  pic.setAttribute("aria-hidden", "true");
  if (project.image) {
    const img = el("img");
    setPicture(img, project.image);
    img.alt = "";
    img.width = 640;
    img.height = 480;
    img.loading = "lazy";
    img.decoding = "async";
    pic.append(img);
    // The game's card clip plays over the cover while the tile is on
    // screen, phones too (Kelbo, 22 Dec 2026; see "Moving covers").
    if (project.cardClip) watchClip(pic, project.cardClip);
  } else {
    pic.append(el("span", "project__initials", initials(title)));
  }

  const words = el("div", "tile__words");
  const heading = el("h3", "tile__title");
  const name = el("a", "", title);
  name.href = gamePage(title);
  heading.append(name);
  const genre = gameGenre(project);
  const status = findStatus(project.status).label;
  const line = el("p", "tile__genre", showsGenrePill(project) || !status ? genre : [status, genre].filter(Boolean).join(" \u00b7 "));
  const pick = pickTag(project);
  if (pick) line.append(" ", el("span", "tile__pick", pick.textContent));
  words.append(heading, line);
  tile.append(pic, words);

  if (project.link) {
    const play = el("a", "tile__play", "Play");
    play.href = project.link;
    play.setAttribute("aria-label", "Play " + title);
    play.dataset.title = title;
    play.dataset.image = project.image || "";
    tile.append(play);
  }
  return tile;
}

// Fills a list with every game but the featured one, which has the big
// card above it, in projects.json's order: Kelbo's lineup, top to bottom.
// Used by "Pick a game" on the home page and by the Games page.
function setUpTiles(listEl, projects) {
  const games = projects.filter(isGame);
  const top = featuredGame(projects);
  const tiles = games.filter((p) => p !== top).map(gameTile);
  listEl.replaceChildren(...tiles);
  if (!tiles.length && !top) listEl.append(el("li", "project-list__note", "No games yet."));
  // Tiles fade in as they scroll into view. The ones already on the first
  // screen show at once.
  tiles.forEach((tile, i) => {
    tile.style.setProperty("--i", i % 4); // stagger each row
    if (tile.getBoundingClientRect().top >= window.innerHeight) reveal(tile);
  });
}

// "Today at Longlight" on the home page: one card for each game with a
// daily challenge ("daily" in projects.json), which opens the game. The
// site can't see whether a daily is open or played on this phone, so a
// game that keeps its daily back at first says when it opens ("opens").
// The ones anyone can play right away come first.
function setUpToday(projects) {
  const box = document.querySelector("[data-today]");
  if (!box) return;
  const dailies = projects.filter((p) => isGame(p) && p.link && p.daily);
  const sorted = [...dailies.filter((p) => !p.daily.opens), ...dailies.filter((p) => p.daily.opens)];
  box.hidden = !sorted.length;
  box.querySelector("[data-today-list]").replaceChildren(...sorted.map((game) => {
    const item = el("li", "today__item");
    const link = el("a", "today__game");
    dressGame(link, game);
    link.href = game.link;
    link.dataset.title = game.title; // for the "Continue?" card (rememberPlays)
    link.dataset.image = game.image || "";
    link.append(el("span", "today__title", game.title), el("strong", "today__name", game.daily.name), el("span", "today__line", game.daily.line));
    if (game.daily.opens) link.append(el("span", "today__opens", "Opens " + game.daily.opens));
    item.append(link);
    return item;
  }));
}

// Section pages (Games, Trading, Tools): every project in one category, in
// projects.json order (Kelbo's ranking, top to bottom). The category comes
// from data-category in the HTML.
function setUpCategory(listEl, projects) {
  const category = listEl.dataset.category;
  const inThis = projects.filter((p) => inCategory(p, category));
  fillList(listEl, inThis, "Nothing here yet. Check back soon.");
}

// The Workbench (workbench.html): one short row per Supporter game (small
// cover, name, tagline, daily challenge, status, Play). The name and the picture open the
// game's own page.
// options.note (the Workbench): also show Kelbo's optional "workbench"
// note from projects.json (plain text) under the tagline.
function shelfRow(project, options) {
  const withNote = Boolean(options && options.note);
  const title = project.title || "Untitled";
  const row = el("li", "shelf-row shelf-row--game");
  const pic = el("a", "shelf-row__pic");
  pic.href = gamePage(title);
  pic.tabIndex = -1;
  pic.setAttribute("aria-hidden", "true");
  if (project.image) {
    const img = el("img");
    setPicture(img, project.image);
    img.alt = "";
    img.width = 96;
    img.height = 72;
    img.loading = "lazy";
    img.decoding = "async";
    pic.append(img);
    // On a computer, where each row is a big tile, the game's card clip
    // plays over the cover while the tile is on screen, like the old cards
    // (see "Moving covers"). Phones keep the small still picture, so the
    // page stays light on mobile data.
    if (project.cardClip) {
      pic.dataset.clipWide = "";
      watchClip(pic, project.cardClip);
    }
  } else {
    pic.append(el("span", "shelf-row__initials", initials(title)));
  }
  row.append(pic);

  const body = el("div", "shelf-row__body");
  const heading = el("h3", "shelf-row__title");
  const name = el("a", "", title);
  name.href = gamePage(title);
  heading.append(name);
  body.append(heading);
  const line = gameTagline(project);
  if (line) body.append(el("p", "shelf-row__line", line));
  const note = withNote && typeof project.workbench === "string" ? project.workbench.trim().slice(0, 160) : "";
  if (note) body.append(el("p", "shelf-row__note", note));
  // Its daily challenge, from the same "daily" that fills "Today at
  // Longlight". Supporter games never reach Home, so they show it here.
  if (project.daily) {
    const daily = el("p", "shelf-row__daily");
    daily.append(el("strong", "", `${project.daily.name}:`), ` ${project.daily.line}`);
    body.append(daily);
  }
  const meta = el("p", "shelf-row__meta");
  meta.append(cardPill(project));
  const pick = pickTag(project);
  if (pick) meta.append(pick);
  body.append(meta);
  // A game that still shows its status gets its genre as a small line at
  // the foot of the card instead (Kelbo, 8 Dec 2026).
  const genre = gameGenre(project);
  if (genre && !showsGenrePill(project)) body.append(el("p", "shelf-row__genre", genre));
  row.append(body);

  if (project.link) {
    const play = el("a", "button button--play shelf-row__play", "Play");
    play.href = project.link;
    play.setAttribute("aria-label", "Play " + title);
    row.append(play);
  }
  return row;
}
// ---------------------------------------------------------------------
// The Lab (lab.html and lab-<slug>.html / lab-item.html?p=<slug>; Kelbo, 12 Dec 2026):
// things that aren't games (tools and research), from lab.json,
// in its order. Same short rows as the Workbench (.shelf-row), with a
// price chip (Free, Supporter or Paid) beside the status chip, a filter
// row once there are two or more kinds, and a page per item that has a
// "summary". An item with no summary and no link shows "Soon" and no page.
// Everything from lab.json goes in as plain text (el sets textContent).
const LAB_PRICES = {
  free: "Free",
  supporter: "Supporter",
  paid: "Paid",
};
const LAB_CROWN = "M3 18h18l-1.5-10-4.5 4-3-7-3 7-4.5-4z";

// Where a paper is on its way (Kelbo, 15 Dec 2026), in order. lab.json's
// "stage" is one of these ids; each paper shows the whole track with its
// own stop filled in, and the Research list can be cut down by stage.
// The last two (Kelbo, 16 Dec 2026) are end points off that track, marked
// "end": a finished note that isn't going to a journal or a table (Note),
// and a finished paper whose result someone else got in first
// (Superseded). Those show as one stop on their own, not the whole track,
// so they never look like a paper still on its way.
const LAB_STAGES = [
  ["draft", "Draft"],
  ["submitted", "Submitted"],
  ["published", "Published"],
  ["note", "Note", "end"],
  ["superseded", "Superseded", "end"],
];
// A tool's own way (Kelbo, 15 Dec 2026): from a rough first cut to
// something anyone can rely on. Tools use these; everything else uses
// the paper stages above.
const LAB_TOOL_STAGES = [
  ["prototype", "Prototype"],
  ["beta", "Beta"],
  ["live", "Live"],
];
// A result's standing in a "records" row on a paper's page: the words on
// its chip. Kept in step with LAB_RECORD_STATUS in check-site.mjs.
const LAB_RECORD_STATUS = {
  in: "In the table",
  superseded: "Superseded",
  elsewhere: "Credited elsewhere",
};

function labStagesFor(kind) {
  return kind === "Tool" ? LAB_TOOL_STAGES : LAB_STAGES;
}

// Each item's own page is lab-<slug>.html, made by the deploy
// (make-lab-pages.mjs) with its own link preview and search tags.
// lab-item.html?p=<slug> still works too, and 404.html sends a
// lab-<slug>.html that doesn't exist yet (like on a local copy) to it.
function labItemPage(item) {
  return "lab-" + item.slug + ".html";
}

// One item from lab.json, tidied: addresses checked like projects.json's,
// texts trimmed, and a slug of plain letters, numbers and dashes only.
function cleanLabItem(item) {
  if (!item || typeof item !== "object") return null;
  const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const slug = text(item.slug, 40);
  if (!/^[a-z0-9-]+$/.test(slug) || item.hidden === true) return null;
  const list = (v) => (Array.isArray(v) ? v.map((x) => text(x, 300)).filter(Boolean) : []);
  const kind = text(item.kind, 20);
  return {
    slug,
    // The slug of the newer item this one is now part of (check-site makes
    // sure it exists): off the lists and the ticker, page kept.
    replacedBy: /^[a-z0-9-]+$/.test(text(item.replacedBy, 40)) ? text(item.replacedBy, 40) : "",
    title: text(item.title, 100) || "Untitled", // longer is cut; check-site says so
    kind,
    genre: text(item.genre, 32),
    tagline: text(item.tagline, 200),
    price: Object.prototype.hasOwnProperty.call(LAB_PRICES, item.price) ? item.price : "",
    priceLabel: text(item.priceLabel, 24),
    needs: text(item.needs, 20),
    status: text(item.status, 30),
    image: safeAddress(item.image),
    link: safeAddress(item.link),
    linkLabel: text(item.linkLabel, 40),
    author: text(item.author, 40),
    // Its area (for a paper, its project, the same split as the
    // Kelbo-Research folders: "Constant-weight codes"; for a tool, its
    // category: "Learning"), where it is on its way (a
    // paper's LAB_STAGES, a tool's LAB_TOOL_STAGES) and a short line on
    // that ("Sent to Brouwer's table").
    topic: text(item.topic, 32),
    stage: labStagesFor(kind).some(([id]) => id === item.stage) ? item.stage : "",
    stageNote: text(item.stageNote, 60),
    // Who outside credits the result to Kelbo ("Brouwer's table"; Kelbo,
    // 16 Dec 2026): shown as a Credited badge, named but never linked.
    credit: text(item.credit, 40),
    // A file kept on the site, such as a paper (assets/lab/<name>.pdf).
    file: /^assets\/lab\/[a-z0-9-]+\.pdf$/.test(text(item.file, 80)) ? text(item.file, 80) : "",
    fileLabel: text(item.fileLabel, 40),
    summary: text(item.summary, 1200),
    facts: text(item.facts, 160),
    insideTitle: text(item.insideTitle, 40),
    inside: list(item.inside),
    // Where each result of a paper stands (Kelbo, 19 Dec 2026: "show record
    // dates and superseded"): one row per result, with the day it was found,
    // the day it was sent (left out if it never was), "in", "superseded" or
    // "elsewhere" (LAB_RECORD_STATUS) and a short line saying why.
    recordsTitle: text(item.recordsTitle, 40),
    records: Array.isArray(item.records)
      ? item.records
          .map((r) => ({
            code: text(r && r.code, 60),
            found: /^\d{4}-\d{2}-\d{2}$/.test(text(r && r.found, 10)) ? text(r.found, 10) : "",
            sent: /^\d{4}-\d{2}-\d{2}$/.test(text(r && r.sent, 10)) ? text(r.sent, 10) : "",
            status: r && Object.prototype.hasOwnProperty.call(LAB_RECORD_STATUS, r.status) ? r.status : "",
            note: text(r && r.note, 160),
          }))
          .filter((r) => r.code && r.status)
      : [],
    shots: Array.isArray(item.shots)
      ? item.shots.map((s) => ({ src: safeAddress(s && s.src), alt: text(s && s.alt, 200) })).filter((s) => s.src)
      : [],
  };
}

// The name visitors see for a kind. "Tool" in lab.json reads "Interactive"
// since 29 Dec 2026 (Kelbo renamed the section from Tools).
function labKindName(kind) {
  return kind === "Tool" ? "Interactive" : kind;
}

// "needs": what it runs on, e.g. "Claude" for Pocket Python (Kelbo,
// 12 Dec 2026). A chip with that name in clay, the way the tool itself
// writes Claude's name.
function labNeeds(item) {
  if (!item.needs) return null;
  const chip = el("span", "lab-needs", "Needs ");
  chip.append(el("b", "", item.needs));
  return chip;
}

function labPrice(item) {
  if (!item.price) return null;
  const chip = el("span", "lab-price");
  chip.dataset.price = item.price;
  if (item.price === "supporter") {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", LAB_CROWN);
    svg.append(path);
    chip.append(svg);
  }
  chip.append(item.priceLabel || LAB_PRICES[item.price]);
  return chip;
}

function labRow(item) {
  const page = item.summary ? labItemPage(item) : "";
  const row = el("li", "shelf-row");
  row.dataset.kind = item.kind;
  const pic = el(page ? "a" : "span", "shelf-row__pic");
  if (page) {
    pic.href = page;
    pic.tabIndex = -1;
  }
  pic.setAttribute("aria-hidden", "true");
  if (item.image) {
    const img = el("img");
    setPicture(img, item.image);
    img.alt = "";
    img.width = 96;
    img.height = 72;
    img.loading = "lazy";
    img.decoding = "async";
    pic.append(img);
  } else {
    pic.append(el("span", "shelf-row__initials", initials(item.title)));
  }
  row.append(pic);

  const body = el("div", "shelf-row__body");
  const heading = el("h3", "shelf-row__title");
  if (page) {
    const name = el("a", "", item.title);
    name.href = page;
    heading.append(name);
  } else {
    heading.textContent = item.title;
  }
  body.append(heading);
  if (item.tagline) body.append(el("p", "shelf-row__line", item.tagline));
  const meta = el("p", "shelf-row__meta");
  const price = labPrice(item);
  if (price) meta.append(price);
  const needs = labNeeds(item);
  if (needs) meta.append(needs);
  if (item.status) meta.append(statusPill(findStatus(item.status)));
  body.append(meta);
  if (item.genre) body.append(el("p", "shelf-row__genre", item.genre));
  row.append(body);

  if (page || item.link) {
    // A tool opens straight away; research or anything without a link
    // opens its own page first.
    const go = el("a", "button button--play shelf-row__play", item.link ? "Open" : "Read");
    go.href = item.link || page;
    go.setAttribute("aria-label", (item.link ? "Open " : "Read about ") + item.title);
    row.append(go);
  } else {
    row.append(el("span", "lab-soon", "Soon"));
  }
  return row;
}

// The filter row (All, Tools, Research, ...): only once the Lab holds two
// or more kinds of thing. It hides rows; it never reloads anything.
function labFilters(boxEl, list, items) {
  const kinds = [...new Set(items.map((i) => i.kind).filter(Boolean))];
  if (kinds.length < 2) return;
  // "Tool" -> "Interactives"; "Research" stays as it is.
  const plural = (k) => (/(ch|s)$/i.test(k) ? k : labKindName(k) + "s");
  const row = el("div", "lab-filters");
  motionPills();
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", "Show");
  const pick = (kind) => {
    row.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.kind === kind)));
    list.querySelectorAll(".shelf-row").forEach((r) => {
      r.hidden = kind !== "" && r.dataset.kind !== kind;
    });
  };
  [["", "All"], ...kinds.map((k) => [k, plural(k)])].forEach(([kind, label]) => {
    const b = el("button", "lab-filter", label);
    b.type = "button";
    b.dataset.kind = kind;
    b.addEventListener("click", () => pick(kind));
    row.append(b);
  });
  boxEl.prepend(row);
  pick("");
}

// One box on lab.html. A box with data-kind="Tool" or "Research" takes
// the items of that kind and draws them its own way (the app shelf, the
// journal list); the box marked data-rest takes every other kind, as the
// Games page's short rows. A section with nothing in it hides itself.
function setUpLabShelf(boxEl, items) {
  const kinds = [...document.querySelectorAll("[data-lab='shelf'][data-kind]")].map((b) => b.dataset.kind);
  let mine = items;
  if (boxEl.dataset.kind) mine = items.filter((i) => i.kind === boxEl.dataset.kind);
  else if (boxEl.hasAttribute("data-rest")) mine = items.filter((i) => !kinds.includes(i.kind));
  boxEl.replaceChildren();
  const section = boxEl.closest(".lab-section");
  if (section) section.hidden = mine.length === 0;
  // The "On this page" strip at the top (phones): the count beside each
  // link, and no link to a section that has nothing in it.
  if (boxEl.dataset.kind) {
    document.querySelectorAll('[data-lab-jump="' + boxEl.dataset.kind + '"]').forEach((n) => {
      n.textContent = String(mine.length);
      const link = n.closest("a");
      if (link) link.hidden = mine.length === 0;
    });
  }
  if (mine.length === 0) {
    if (!section) boxEl.append(el("p", "project-list__note", "Nothing in the Lab yet."));
    return;
  }
  if (boxEl.dataset.kind === "Tool") {
    // The status bar of the Tools band counts them: "1 interactive live",
    // or "3 interactives · 2 live" once some are still a prototype or in beta.
    const count = section && section.querySelector("[data-lab-tool-count]");
    if (count) {
      const live = mine.filter((i) => (i.stage || "live") === "live").length;
      const n = mine.length + (mine.length === 1 ? " interactive" : " interactives");
      count.textContent = live === mine.length ? n + " live" : n + " \u00b7 " + live + " live";
    }
    labSorted(boxEl, mine, LAB_SORT_TOOLS);
    return;
  }
  if (boxEl.dataset.kind === "Research") {
    // The foot of the Research band counts the papers ("3 papers").
    const count = section && section.querySelector("[data-lab-count]");
    if (count) count.textContent = mine.length + (mine.length === 1 ? " paper" : " papers");
    labSorted(boxEl, mine, LAB_SORT_PAPERS);
    return;
  }
  const list = el("ul", "shelf__list");
  mine.forEach((item) => list.append(labRow(item)));
  boxEl.append(list);
  if (!boxEl.hasAttribute("data-rest")) labFilters(boxEl, list, mine);
}

// The Research list and the Tools shelf, sorted (Kelbo, 15 Dec 2026).
// Above the items, a small contents box with two rows of chips: the
// area (Topic for papers, Category for tools) and Stage, each with how
// many items it holds. A row shows only when there are two or more to
// pick from, so a shelf with one tool shows none until a second arrives.
// With every area showing, the items sit under a heading per area; picking
// an area or a stage just keeps the items that match. A paper keeps its
// number (its place in lab.json) whatever is picked, so "No. 2" always
// means the same paper. Nothing reloads, and an item with no area goes
// under "Other". The two shelves differ only in their words and in how
// one item and one heading are drawn (LAB_SORT_PAPERS, LAB_SORT_TOOLS):
// papers stay a journal, tools stay software.
const LAB_SORT_PAPERS = {
  look: "",
  area: "Topic",
  one: "paper",
  many: "papers",
  item: (p, grouped) => labPaper(p.item, p.number, grouped ? "h4" : "h3", !grouped),
  head: (topic, t, n) => {
    const head = el("li", "lab-group");
    const h = el("h3", "lab-group__title");
    h.append(el("span", "lab-group__no", "\u00a7\u2009" + (t + 1)), topic);
    head.append(h, el("span", "lab-group__count", n));
    return head;
  },
};
const LAB_SORT_TOOLS = {
  look: "tools",
  area: "Category",
  one: "interactive",
  many: "interactives",
  item: (p, grouped) => labApp(p.item, grouped ? "h4" : "h3"),
  // A category heading reads like a code comment: "// Learning".
  head: (topic, t, n) => {
    const head = el("li", "lab-group lab-group--tools");
    const h = el("h3", "lab-group__title");
    h.append(el("span", "lab-group__no", "//"), topic);
    head.append(h, el("span", "lab-group__count", n));
    return head;
  },
};

function labSorted(listEl, items, how) {
  const count = (n) => n + " " + (n === 1 ? how.one : how.many);
  const numbered = items.map((item, n) => ({ item, number: n + 1, topic: item.topic || "Other" }));
  const topics = [...new Set(numbered.map((p) => p.topic))];
  const stages = labStagesFor(items[0] && items[0].kind).filter(([id]) => numbered.some((p) => p.item.stage === id));
  const pick = { topic: "", stage: "", credit: "" };

  const old = listEl.previousElementSibling;
  if (old && old.classList.contains("lab-index")) old.remove();
  const index = el("div", how.look ? "lab-index lab-index--" + how.look : "lab-index");
  const shown = el("p", "lab-index__shown");
  shown.setAttribute("aria-live", "polite");

  // One row of chips: [value, label, how many]. "" is All.
  const chipRow = (key, label, choices) => {
    const row = el("div", "lab-index__row");
    const name = el("p", "lab-index__label", label);
    const chips = el("div", "lab-filters");
    chips.setAttribute("role", "group");
    chips.setAttribute("aria-label", label);
    [["", "All", numbered.length], ...choices].forEach(([value, text, n]) => {
      // The space is a real one, so the chip reads "All 12" and its spoken
      // name ("All, 12 papers") holds the words on it, for voice control.
      const b = el("button", "lab-filter", text + " ");
      b.type = "button";
      b.dataset.value = value;
      b.setAttribute("aria-pressed", String(value === ""));
      b.append(el("span", "lab-filter__n", String(n)));
      b.setAttribute("aria-label", text + ", " + count(n));
      b.addEventListener("click", () => {
        pick[key] = value;
        chips.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.value === value)));
        draw();
      });
      chips.append(b);
    });
    row.append(name, chips);
    index.append(row);
  };
  const howMany = (fn) => numbered.filter(fn).length;
  if (topics.length > 1) chipRow("topic", how.area, topics.map((t) => [t, t, howMany((p) => p.topic === t)]));
  if (stages.length > 1) chipRow("stage", "Stage", stages.map(([id, text]) => [id, text, howMany((p) => p.item.stage === id)]));
  // Credited (Kelbo, 16 Dec): All, or only the items an outside source
  // credits (the Credited badge). Shown once at least one has a credit.
  const credited = howMany((p) => p.item.credit);
  if (credited) chipRow("credit", "Credit", [["yes", "Credited", credited]]);

  function draw() {
    const keep = numbered.filter(
      (p) => (!pick.topic || p.topic === pick.topic) && (!pick.stage || p.item.stage === pick.stage) && (!pick.credit || p.item.credit)
    );
    listEl.replaceChildren();
    // Headings per area only when every area is showing and there is
    // more than one; otherwise one plain list.
    const grouped = !pick.topic && topics.length > 1;
    if (grouped) {
      topics.forEach((topic, t) => {
        const mine = keep.filter((p) => p.topic === topic);
        if (!mine.length) return;
        listEl.append(how.head(topic, t, count(mine.length)));
        mine.forEach((p) => listEl.append(how.item(p, true)));
      });
    } else {
      keep.forEach((p) => listEl.append(how.item(p, false)));
    }
    if (!keep.length) {
      const none = el("li", "lab-none");
      none.append(el("p", "", "No " + how.many + " match all of those yet."));
      const all = el("button", "lab-none__all", "Show every " + how.one);
      all.type = "button";
      all.addEventListener("click", () => {
        index.querySelectorAll(".lab-filter").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.value === "")));
        pick.topic = pick.stage = pick.credit = "";
        draw();
      });
      none.append(all);
      listEl.append(none);
    }
    shown.textContent = pick.topic || pick.stage || pick.credit ? "Showing " + keep.length + " of " + count(numbered.length) : "";
  }

  if (index.childElementCount) {
    index.append(shown);
    listEl.before(index);
    motionPills();
  }
  draw();
}

// An item's way from first cut to finished (a paper's draft to print, a
// tool's prototype to live): every stop on one line, the ones it has
// passed and its own filled in, its own named in bold, then the short
// note ("Sent to Brouwer's table, 12 Dec") in italics. A tool's line is
// set in the Tools band's code type (lab-stage--tools).
function labStage(item) {
  if (!item.stage) return null;
  const all = labStagesFor(item.kind);
  const here = all.find(([id]) => id === item.stage);
  const label = here[1];
  // An end point off the track (Note, Superseded) is drawn alone; any
  // other stage shows the track's stops (the ones not marked "end").
  const offTrack = here[2] === "end";
  const stops = offTrack ? [here] : all.filter((s) => s[2] !== "end");
  const at = stops.indexOf(here);
  const wrap = el("div", item.kind === "Tool" ? "lab-stage lab-stage--tools" : "lab-stage");
  if (offTrack) wrap.classList.add("lab-stage--end", "lab-stage--" + item.stage);
  const track = el("ol", "lab-stage__track");
  track.setAttribute("aria-label", offTrack ? "Stage: " + label : "Stage: " + label + ", step " + (at + 1) + " of " + stops.length);
  stops.forEach(([id, text], i) => {
    const stop = el("li", "lab-stage__stop", text);
    if (i < at) stop.classList.add("is-done");
    if (i === at) {
      stop.classList.add("is-here");
      stop.setAttribute("aria-current", "step");
    }
    track.append(stop);
  });
  wrap.append(track);
  if (item.credit) wrap.append(labCredit(item));
  if (item.stageNote) wrap.append(el("p", "lab-stage__note", item.stageNote));
  return wrap;
}

// The Credited badge: an outside source (Brouwer's table) credits this
// result to Kelbo. It names the source in words and doesn't link to it.
function labCredit(item) {
  const badge = el("p", "lab-credit");
  badge.append(el("span", "lab-credit__mark", "Credited"));
  badge.append(" by " + item.credit);
  return badge;
}

// A tool on the app shelf: a big cover, the name and line, its chips, its
// stage line, and Open (straight into the tool) with Details (its Lab
// page) beside it. level is the heading tag (h4 under a category heading).
function labApp(item, level) {
  const page = item.summary ? labItemPage(item) : "";
  const card = el("li", "lab-app");
  const pic = el(item.link || page ? "a" : "span", "lab-app__pic");
  if (item.link || page) {
    pic.href = item.link || page;
    pic.tabIndex = -1;
  }
  pic.setAttribute("aria-hidden", "true");
  if (item.image) {
    const img = el("img");
    setPicture(img, item.image);
    img.alt = "";
    img.width = 640;
    img.height = 480;
    img.loading = "lazy";
    img.decoding = "async";
    pic.append(img);
  } else {
    pic.append(el("span", "shelf-row__initials", initials(item.title)));
  }
  card.append(pic);

  const body = el("div", "lab-app__body");
  if (item.genre) body.append(el("p", "lab-app__genre", item.genre));
  const heading = el(level || "h3", "lab-app__title");
  if (page) {
    const name = el("a", "", item.title);
    name.href = page;
    heading.append(name);
  } else {
    heading.textContent = item.title;
  }
  body.append(heading);
  if (item.tagline) body.append(el("p", "lab-app__line", item.tagline));
  const meta = el("p", "lab-app__chips");
  const price = labPrice(item);
  if (price) meta.append(price);
  const needs = labNeeds(item);
  if (needs) meta.append(needs);
  // The stage line says where it is, so the status pill would repeat it.
  if (item.status && !item.stage) meta.append(statusPill(findStatus(item.status)));
  body.append(meta);
  const stage = labStage(item);
  if (stage) body.append(stage);

  const actions = el("p", "lab-app__actions");
  if (item.link) {
    const open = el("a", "button button--play", "Open");
    open.href = item.link;
    open.rel = "noopener";
    open.setAttribute("aria-label", "Open " + item.title);
    actions.append(open);
  }
  if (page) {
    const more = el("a", "lab-app__more", "Details");
    more.href = page;
    more.setAttribute("aria-label", item.title + ": details");
    actions.append(more);
  }
  if (!item.link && !page) actions.append(el("span", "lab-soon", "Soon"));
  body.append(actions);
  card.append(body);
  return card;
}

// A paper in the journal list: its number, a line of facts (draft or not,
// pages, date), the title in a serif, the author, the short abstract, and
// links to its Lab page and its PDF.
function labPaper(item, number, level, withTopic) {
  // Under its topic's heading a paper doesn't repeat the topic.
  const topic = withTopic === false ? "" : item.topic;
  const page = item.summary ? labItemPage(item) : "";
  const entry = el("li", "lab-paper");
  entry.dataset.stage = item.stage;
  entry.append(el("p", "lab-paper__no", "No. " + number));
  const body = el("div", "lab-paper__body");
  if (topic || item.facts) {
    const meta = el("p", "lab-paper__meta");
    if (topic) meta.append(el("span", "lab-paper__topic", topic));
    if (topic && item.facts) meta.append(" \u00b7 ");
    if (item.facts) meta.append(item.facts);
    body.append(meta);
  }
  const heading = el(level || "h3", "lab-paper__title");
  if (page) {
    const name = el("a", "", item.title);
    name.href = page;
    heading.append(name);
  } else {
    heading.textContent = item.title;
  }
  body.append(heading);
  body.append(el("p", "lab-paper__byline", item.author || "Kelbo"));
  if (item.tagline) body.append(el("p", "lab-paper__abstract", item.tagline));
  const stage = labStage(item);
  if (stage) body.append(stage);
  const links = el("p", "lab-paper__links");
  const price = labPrice(item);
  if (price) links.append(price);
  if (page) {
    const read = el("a", "lab-paper__link", "Read the summary");
    read.href = page;
    links.append(read);
  }
  if (item.file) {
    const pdf = el("a", "lab-paper__link lab-paper__link--pdf", "PDF");
    pdf.href = item.file;
    pdf.type = "application/pdf";
    pdf.setAttribute("aria-label", item.title + " (PDF)");
    links.append(pdf);
  }
  if (!page && !item.file) links.append(el("span", "lab-soon", "Soon"));
  body.append(links);
  entry.append(body);
  return entry;
}

function setUpLabItem(boxEl, items) {
  // lab-<slug>.html says which item in data-lab-slug; lab-item.html?p=<slug> in the address.
  const wanted = boxEl.dataset.labSlug || new URLSearchParams(location.search).get("p") || "";
  const item = items.find((i) => i.slug === wanted && i.summary);
  const heading = document.querySelector("[data-lab-title]");
  boxEl.replaceChildren();
  if (!item) {
    if (heading) heading.textContent = "Not found";
    boxEl.append(el("p", "game__note", "That isn't in the Lab. It may have moved or been renamed."));
    const back = el("a", "button button--ghost", "See the Lab");
    back.href = "lab.html";
    boxEl.append(back);
    return;
  }
  if (heading) heading.textContent = item.title;
  // An old note that a newer one has taken in: say so first, and link there.
  // Everything else on the page stays.
  const next = item.replacedBy && items.find((i) => i.slug === item.replacedBy && i.summary);
  if (next) {
    const moved = el("p", "lab-moved", "This note is now part of ");
    const link = el("a", "", next.title);
    link.href = labItemPage(next);
    moved.append(link, ".");
    boxEl.append(moved);
  }
  document.title = item.title + " · Longlight Interactive";
  const desc = document.querySelector('meta[name="description"]');
  if (desc && item.tagline) desc.setAttribute("content", item.tagline);

  const top = el("div", "game__top");
  const cover = el("div", "project__cover game__cover");
  if (item.image) {
    const img = el("img");
    setPicture(img, item.image);
    img.alt = "Cover of " + item.title;
    img.width = 640;
    img.height = 480;
    cover.append(img);
  } else {
    cover.append(el("span", "project__initials", initials(item.title)));
  }
  top.append(cover);

  const info = el("div", "game__info");
  const meta = el("p", "project__meta");
  const price = labPrice(item);
  if (price) meta.append(price);
  const needs = labNeeds(item);
  if (needs) meta.append(needs);
  if (item.status && !item.stage) meta.append(statusPill(findStatus(item.status)));
  if (item.kind) meta.append(el("span", "project__category", item.topic ? labKindName(item.kind) + " \u00b7 " + item.topic : labKindName(item.kind)));
  info.append(meta);
  const stage = labStage(item);
  if (stage) info.append(stage);
  info.append(el("p", "game__summary", item.summary));
  if (item.facts) info.append(el("p", "project__version", item.facts));
  if (item.link || item.file) {
    const links = el("p", "project__links");
    if (item.link) {
      const open = el("a", "button button--play", item.linkLabel || "Open " + item.title);
      open.href = item.link;
      open.rel = "noopener";
      links.append(open);
    }
    if (item.file) {
      // The file (a PDF) opens in the phone's own viewer.
      const read = el("a", "button button--play", item.fileLabel || "Read it (PDF)");
      read.href = item.file;
      read.type = "application/pdf";
      links.append(read);
    }
    info.append(links);
  }
  top.append(info);
  boxEl.append(top);

  if (item.records.length) {
    // One card per result: the bound, a chip with its standing (in words,
    // never colour alone), the days it was found and sent, and why.
    const section = el("section", "game__guide lab-records");
    section.append(el("h2", null, item.recordsTitle || "Where each result stands"));
    const ul = el("ul", "lab-records__list");
    item.records.forEach((r) => {
      const li = el("li", "lab-records__item");
      const head = el("p", "lab-records__head");
      head.append(el("span", "lab-records__code", r.code));
      head.append(el("span", "lab-records__status lab-records__status--" + r.status, LAB_RECORD_STATUS[r.status]));
      li.append(head);
      // Day first ("16 December 2026"), the way the papers write dates.
      const day = (date) => {
        const [y, m, d] = date.split("-").map(Number);
        return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
      };
      const dates = [];
      if (r.found) dates.push("Found " + day(r.found));
      dates.push(r.sent ? "sent to the table " + day(r.sent) : "not sent to the table");
      li.append(el("p", "lab-records__dates", dates.join(" \u00b7 ")));
      if (r.note) li.append(el("p", "lab-records__note", r.note));
      ul.append(li);
    });
    section.append(ul);
    boxEl.append(section);
  }
  if (item.inside.length) {
    const section = el("section", "game__guide");
    section.append(el("h2", null, item.insideTitle || "What's inside"));
    const ul = el("ul");
    item.inside.forEach((line) => ul.append(el("li", null, line)));
    section.append(ul);
    boxEl.append(section);
  }
  if (item.shots.length) {
    const section = el("section", "game__shots");
    section.append(el("h2", null, "Screenshots"));
    const strip = el("div", "shots__strip");
    strip.tabIndex = 0;
    strip.setAttribute("role", "region");
    strip.setAttribute("aria-label", item.title + " screenshots");
    item.shots.forEach((shot) => {
      const img = el("img");
      setPicture(img, shot.src);
      img.alt = shot.alt;
      img.loading = "lazy";
      img.decoding = "async";
      strip.append(img);
    });
    section.append(strip);
    boxEl.append(section);
  }
}

async function setUpLab() {
  const boxes = document.querySelectorAll("[data-lab]");
  if (boxes.length === 0) return;
  let items;
  try {
    const response = await fetch("lab.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const raw = await response.json();
    if (!Array.isArray(raw)) throw new Error("lab.json should be a list [ ... ]");
    items = raw.map(cleanLabItem).filter(Boolean);
  } catch (err) {
    console.error("Couldn't load lab.json:", err);
    boxes.forEach((b) => b.replaceChildren(el("p", "project-list__note", "The Lab couldn't load right now. Please try again later.")));
    return;
  }
  // A replaced item (replacedBy) keeps its page but leaves the lists, so
  // the counts and paper numbers don't include it either.
  const listed = items.filter((i) => !i.replacedBy);
  boxes.forEach((b) => {
    if (b.dataset.lab === "shelf") setUpLabShelf(b, listed);
    else if (b.dataset.lab === "item") setUpLabItem(b, items);
  });
}

/* ---------- Trading page (Kelbo, 17 Dec 2026: "more like the lab page") ----------
   trading.html is laid out like the Lab: The desk (a printed day sheet,
   with the brief and the journal as numbered entries) and Robots (a dark
   terminal window, with the robot projects as cards). Both lists come
   from projects.json: every "category": "Trading" project, in its order;
   one with "shelf": "robots" goes in the Robots column. A short "facts"
   line in projects.json shows above an entry's title.
   Figure 1 and the numbers on the entries come from files the robots
   already publish (report-cards/, briefs/latest.json, options.json). They
   only ever show counts, percentages and R, never a price paid, a size
   or a balance. If a file can't be read, its numbers simply stay off. */
const TRADE_GRADES = { hit: "Hit", partial: "Partly", miss: "Missed" };

// "2026-12-16" -> "Wed 16 Dec" (or "Wednesday 16 December" with long).
const TRADE_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TRADE_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function tradeDay(date, long) {
  const d = new Date(String(date) + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return "";
  const day = TRADE_DAYS[d.getUTCDay()];
  const month = TRADE_MONTHS[d.getUTCMonth()];
  return long
    ? day + " " + d.getUTCDate() + " " + month
    : day.slice(0, 3) + " " + d.getUTCDate() + " " + month.slice(0, 3);
}

async function tradeJson(path) {
  try {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } catch (err) {
    console.warn("Trading page: couldn't load " + path, err);
    return null;
  }
}

// The latest report cards, oldest first: [{ date, grade }], up to 20.
async function tradeCards(index) {
  const months = index && Array.isArray(index.months) ? index.months.filter((m) => /^\d{4}-\d{2}$/.test(m)) : [];
  const days = [];
  for (const month of months.slice(0, 2)) {
    const file = await tradeJson("report-cards/" + month + ".json");
    if (!file || typeof file !== "object") continue;
    Object.values(file).forEach((card) => {
      if (!card || !/^\d{4}-\d{2}-\d{2}$/.test(card.date)) return;
      const grade = card.gap && Object.prototype.hasOwnProperty.call(TRADE_GRADES, card.gap.grade) ? card.gap.grade : "";
      days.push({ date: card.date, grade });
    });
    if (days.length >= 20) break;
  }
  days.sort((a, b) => (a.date < b.date ? -1 : 1));
  return days.slice(-20);
}

// Figure 1: one square a day, with its grade in words for screen readers.
function tradeFigure(days) {
  const box = document.querySelector("[data-trade-grades]");
  if (!box || days.length === 0) return;
  box.replaceChildren();
  days.forEach((d) => {
    const sq = el("li", "trade-grade" + (d.grade ? " is-" + d.grade : ""));
    const said = tradeDay(d.date) + ": " + (TRADE_GRADES[d.grade] || "not graded");
    sq.title = said;
    sq.append(el("span", "visually-hidden", said));
    box.append(sq);
  });
  const caption = document.querySelector("[data-trade-fig]");
  if (caption) {
    caption.textContent = "The last " + days.length + " trading days, each graded after the close.";
  }
}

// A desk entry's little ledger: [label, value] pairs.
function tradeStats(pairs) {
  const list = el("dl", "trade-stats");
  pairs.forEach(([label, value]) => {
    if (value === "" || value === null || value === undefined) return;
    const group = el("div");
    group.append(el("dt", "", label), el("dd", "", value));
    list.append(group);
  });
  return list.children.length ? list : null;
}

// One entry on the Trading page: name, what it is, its numbers, Open.
function tradeEntry(project, stats) {
  const entry = el("li", "offer");
  const heading = el("h3");
  if (project.link) {
    const name = el("a", "", project.title);
    name.href = project.link;
    heading.append(name);
  } else {
    heading.textContent = project.title;
  }
  entry.append(heading);
  if (project.summary) entry.append(el("p", "", project.summary));
  // The card's own "latest" line from projects.json
  if (!stats && typeof project.latest === "string" && project.latest.trim()) {
    entry.append(el("p", "offer__time", "Latest: " + project.latest.trim()));
  }
  if (stats) entry.append(stats);
  if (project.link) {
    const open = el("a", "button button--open", "Open");
    open.href = project.link;
    open.setAttribute("aria-label", "Open " + project.title);
    entry.append(open);
  }
  return entry;
}

async function setUpTrading() {
  const desk = document.querySelector('[data-trade="desk"]');
  const robots = document.querySelector('[data-trade="robots"]');
  if (!desk && !robots) return;

  const [list, latest, index, options] = await Promise.all([
    tradeJson("projects.json"),
    tradeJson("briefs/latest.json"),
    tradeJson("report-cards/index.json"),
    tradeJson("options.json"),
  ]);
  const projects = Array.isArray(list)
    ? list.map(cleanProject).filter((p) => p && !p.hidden && inCategory(p, "Trading"))
    : [];
  if (projects.length === 0) {
    [desk, robots].forEach((box) => {
      if (box) box.replaceChildren(el("li", "project-list__note", "The trading projects couldn't load right now. Please try again later."));
    });
    return;
  }

  // The running numbers. The gap score counts every graded day.
  const gap = index && index.gap && typeof index.gap === "object" ? index.gap : null;
  const graded = gap ? ["hit", "partial", "miss"].reduce((n, k) => n + (Number(gap[k]) || 0), 0) : 0;
  const hits = gap ? Number(gap.hit) || 0 : 0;
  const latestDay = latest && /^\d{4}-\d{2}-\d{2}$/.test(latest.date) ? latest.date : "";
  const tickets = options && Array.isArray(options.tickets) ? options.tickets : [];
  const rs = tickets.map((t) => Number(t && t.r)).filter((r) => Number.isFinite(r));
  const wins = rs.filter((r) => r >= 0.005).length;
  const totalR = rs.reduce((a, r) => a + r, 0);
  const signedR = (n) => (n >= 0 ? "+" : "\u2212") + Math.abs(n).toFixed(2) + "R";

  const score = document.querySelector("[data-trade-score]");
  if (score && graded) score.textContent = "The morning brief called the gap right " + hits + " times out of " + graded + ".";

  const statsFor = (p) => {
    if (p.link === "briefs.html") {
      return tradeStats([
        ["Latest", latestDay ? tradeDay(latestDay).slice(4) : ""],
        ["Days graded", graded ? String(graded) : ""],
        ["Hit rate", graded ? Math.round((hits / graded) * 100) + "%" : ""],
      ]);
    }
    if (p.link === "journal.html") {
      return tradeStats([
        ["Tickets", rs.length ? String(rs.length) : ""],
        ["Wins", rs.length ? Math.round((wins / rs.length) * 100) + "%" : ""],
        ["Total", rs.length ? signedR(totalR) : ""],
      ]);
    }
    return null;
  };

  const onDesk = projects.filter((p) => p.shelf !== "robots");
  const onRobots = projects.filter((p) => p.shelf === "robots");
  if (desk) {
    desk.replaceChildren();
    onDesk.forEach((p) => desk.append(tradeEntry(p, statsFor(p))));
    if (!onDesk.length) desk.append(el("li", "project-list__note", "Nothing on the desk right now."));
  }
  if (robots) {
    robots.replaceChildren();
    onRobots.forEach((p) => robots.append(tradeEntry(p, null)));
    if (!onRobots.length) robots.append(el("li", "project-list__note", "No robot projects right now."));
  }
  tradeFigure(await tradeCards(index));
}

// The Workbench (workbench.html, Kelbo, 8 Dec 2026): Level 2, the games
// marked "supporters": true in projects.json, in projects.json order, for
// Longlight Supporters. This fills the locked card's blurred covers, and
// the list once the account Worker says yes; supporter.js asks the Worker
// too and then shows the list ([data-workbench-in]) or keeps the locked
// card. Only the list is locked: each game's own page and address
// stay open to anyone with the link, and projects.json is public.
function setUpWorkbench(listEl, games) {
  listEl.replaceChildren();
  const count = document.querySelector("[data-workbench-count]");
  const peek = document.querySelector("[data-workbench-peek]");
  if (games.length === 0) {
    listEl.append(el("p", "project-list__note", "Nothing on the Workbench right now. Check back soon."));
    if (count) count.textContent = "Nothing on the Workbench right now";
    // No covers to peek at, and no rough games to warn about.
    document.querySelectorAll("[data-workbench-peek], .workbench__note").forEach((n) => n.remove());
    return;
  }
  if (count) {
    count.textContent =
      games.length === 1 ? "1 more game is on the Workbench" : games.length + " more games are on the Workbench";
  }
  if (peek) {
    peek.replaceChildren();
    games.slice(0, 4).forEach((p) => {
      if (!p.image) return;
      const img = el("img");
      img.src = p.image;
      img.alt = "";
      img.loading = "lazy";
      peek.append(img);
    });
  }
  // The rows hold Play links, so they're only built once the Worker says yes.
  askSupporter().then((yes) => {
    if (!yes) return;
    const list = el("ul", "shelf__list");
    games.forEach((p) => list.append(shelfRow(p, { note: true })));
    listEl.replaceChildren(list);
  });
}

// Games page, for a Supporter only (Kelbo, 22 Dec 2026: signed in, he
// couldn't find these games): the Workbench's games in a section of their
// own under the featured game. Only a phone holding the account page's
// Supporter note asks the Worker, so other visitors send nothing.
async function setUpSupporterGames(games) {
  const box = document.querySelector("[data-supporter-games]");
  if (!box || !games.length || !supporterNote() || !(await askSupporter())) return;
  const list = el("ul", "shelf__list");
  games.forEach((p) => list.append(shelfRow(p, { note: true })));
  box.querySelector("[data-supporter-games-list]").replaceChildren(list);
  box.hidden = false;
}

// What's new page: every project that has a "version" or a "latest" line,
// in the same order as projects.json. Nothing to edit here: change the
// version and latest in projects.json and this page follows.
function setUpNews(listEl, projects) {
  const rows = projects.filter(
    (p) => String(p.version || "").trim() || String(p.latest || "").trim()
  );
  listEl.replaceChildren();
  if (rows.length === 0) {
    listEl.append(el("li", "project-list__note", "Nothing to report yet. Check back soon."));
    return;
  }
  rows.forEach((p, i) => {
    const row = renderNews(p);
    row.style.setProperty("--i", i % 4);
    listEl.append(row);
    reveal(row);
  });
}

// Press kit (press.html): every game with its cover, summary, version,
// links, and each picture as a file to open or save. Also fills in the
// game count in the fact sheet. Order is projects.json's, like Games.
function setUpPress(listEl, projects) {
  const games = projects.filter(isGame);
  const count = document.querySelector("[data-press-count]");
  if (count) count.textContent = games.length + " browser game" + (games.length === 1 ? "" : "s");
  // The fact sheet's line "We make browser games you can play on a phone:
  // an engine builder, ..." is built here from each listed game's "kind"
  // (its title when it has none), in projects.json order, so a game that
  // is hidden or deleted drops out by itself.
  const kinds = document.querySelector("[data-press-kinds]");
  if (kinds && games.length) {
    const words = games.map((p) => String(p.kind || "").trim() || String(p.title || "").trim()).filter(Boolean);
    const list = words.length > 1 ? words.slice(0, -1).join(", ") + " and " + words[words.length - 1] : words[0];
    if (list) kinds.textContent = ": " + list + ".";
  }
  listEl.replaceChildren();
  if (games.length === 0) {
    listEl.append(el("li", "project-list__note", "No games yet. Check back soon."));
    return;
  }
  games.forEach((project) => {
    const title = project.title || "Untitled";
    const item = el("li", "press-game");

    if (project.image) {
      const cover = el("a", "press-game__cover");
      cover.href = project.image;
      const img = el("img");
      setPicture(img, project.image);
      img.alt = "Cover of " + title;
      img.width = 640;
      img.height = 480;
      img.loading = "lazy";
      cover.append(img);
      item.append(cover);
    }

    const body = el("div", "press-game__body");
    body.append(el("h3", "press-game__title", title));
    const meta = el("p", "project__meta");
    meta.append(statusPill(findStatus(project.status)));
    const version = String(project.version || "").trim().replace(/^v/i, "");
    if (version) meta.append(el("span", "project__category", "v" + version));
    body.append(meta);
    if (project.summary) body.append(el("p", "press-game__summary", project.summary));

    const links = el("p", "project__links");
    const page = el("a", "project__link", "Game page →");
    page.href = gamePage(title);
    page.setAttribute("aria-label", title + " game page");
    links.append(page);
    if (project.link) {
      const play = el("a", "project__link", "Play →");
      play.href = project.link;
      play.setAttribute("aria-label", "Play " + title);
      links.append(play);
    }
    body.append(links);

    // Every screenshot as a small picture that opens the full file.
    if (Array.isArray(project.shots) && project.shots.length) {
      const shots = el("ul", "press-game__shots");
      shots.setAttribute("aria-label", title + " screenshots");
      project.shots.forEach((shot, i) => {
        const li = el("li");
        const a = el("a");
        a.href = shot.src;
        const img = el("img");
        setPicture(img, shot.src);
        img.alt = shot.alt || title + " screenshot " + (i + 1);
        img.loading = "lazy";
        img.decoding = "async";
        a.append(img);
        li.append(a);
        shots.append(li);
      });
      body.append(shots);
    }
    item.append(body);
    listEl.append(item);
    reveal(item);
  });
}

// One row on the What's new page: small cover, name, "v1.4 · Added night
// mode", and the same Play / code links as the project card.
function renderNews(project) {
  const title = project.title || "Untitled";
  const status = findStatus(project.status);
  const version = String(project.version || "").trim().replace(/^v/i, "");
  const latest = String(project.latest || "").trim();

  const row = el("li", "news");
  const cover = el("div", "news__cover");
  cover.dataset.cat = String(project.category || "").trim().toLowerCase();
  if (project.image) {
    const img = el("img");
    setPicture(img, project.image);
    img.alt = ""; // decoration: the title is right beside it
    img.width = 640;
    img.height = 480;
    img.loading = "lazy";
    cover.append(img);
  } else {
    cover.append(el("span", "project__initials", initials(title)));
  }
  row.append(cover);

  const body = el("div", "news__body");
  body.append(el("h2", "news__title", title));
  const line = el("p", "news__line");
  if (version) line.append(el("strong", null, "v" + version));
  if (version && latest) line.append(" · ");
  if (latest) line.append(latest);
  const updated = updatedText(project);
  if (updated) line.append(" · ", updated);
  body.append(line);
  body.append(el("p", "news__status", status.label));

  const links = el("p", "project__links");
  if (project.link) {
    // A game row opens its info page when tapped; "Play" goes to the game.
    const link = el("a", (isGame(project) ? "button button--play" : "project__link project__main"),
      isGame(project) ? "Play" : "Take a look →");
    link.href = project.link;
    link.setAttribute("aria-label", (isGame(project) ? "Play " : "Take a look at ") + title);
    links.append(link);
  }
  if (isGame(project)) {
    const more = el("a", "project__link project__main", "About this game →");
    more.href = gamePage(title);
    more.setAttribute("aria-label", "About this game: " + title);
    links.append(more);
  }
  if (links.children.length) body.append(links);
  row.append(body);
  return row;
}

// Contact form on the home page. Sends the message to the contact Worker in the
// background so the visitor stays on the page, then says whether it worked.
// Without JavaScript the form still posts normally.
// What the contact form sends. The Say hello form goes as it is. The
// project form on work.html (data-contact-kind="work") has extra boxes
// (organization, project type, budget, timeline, each marked data-detail
// with its label): those are folded into the top of the message as
// "Label: answer" lines, so the Worker only ever reads name, email and
// message, and kind=work tells it to title the email "Project enquiry".
function formBody(form) {
  const data = new FormData(form);
  if (form.dataset.contactKind !== "work") return data;
  const lines = [];
  form.querySelectorAll("[data-detail]").forEach((box) => {
    const answer = String(box.value || "").trim();
    if (answer) lines.push(box.dataset.detail + ": " + answer);
    data.delete(box.name);
  });
  const message = String(data.get("message") || "").trim();
  data.set("message", lines.length ? lines.join("\n") + "\n\n" + message : message);
  data.set("kind", "work");
  return data;
}

// The "I'm human" check (Turnstile) can take a few seconds, and on the
// update-emails box it only starts loading once the box is touched. A
// quick sender used to be told to press the button again; now the form
// waits for the tick (CHECK_WAIT_MS at most) and sends by itself.
// Answers true once the check's hidden answer is filled in.
const CHECK_WAIT_MS = 12000;
function checkPassed(form, onWait) {
  const passed = () => {
    const check = form.querySelector('[name="cf-turnstile-response"]');
    return Boolean(check && check.value);
  };
  if (passed()) return Promise.resolve(true);
  if (onWait) onWait();
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = setInterval(() => {
      const ok = passed();
      if (!ok && Date.now() - started < CHECK_WAIT_MS) return;
      clearInterval(timer);
      resolve(ok);
    }, 250);
  });
}

function setUpContactForm() {
  const form = document.querySelector("[data-contact-form]");
  if (!form) return;

  // Never inside another site's frame (red-team round, 2 Dec 2026). GitHub
  // Pages can't send the header that forbids framing, so a page elsewhere
  // could show this one in a frame and dress it up as its own form. When
  // framed, the form is swapped for a link that opens the page on its own,
  // as the Passport does (passport/passport.js, section 1b).
  let framed = true;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }
  if (framed) {
    const note = el("p", null, "The contact form only works on its own page. ");
    const own = el("a", null, "Open this page on its own");
    own.href = "contact.html";
    own.target = "_blank";
    own.rel = "noopener";
    note.append(own);
    form.replaceWith(note);
    return;
  }

  const status = form.querySelector("[data-contact-status]");
  const button = form.querySelector('button[type="submit"]');

  // The Work with Longlight page (work.html): each package's "Start a
  // project" button picks that package in the form's Project type list.
  // The plain #start link still scrolls down to the form.
  document.querySelectorAll("a[data-project-type]").forEach((link) => {
    link.addEventListener("click", () => {
      const list = form.querySelector('select[name="project_type"]');
      if (!list) return;
      const want = link.dataset.projectType;
      if ([...list.options].some((o) => o.value === want)) {
        list.value = want;
        // Tell the Longlight list (setUpPickers) so its button shows the new pick.
        list.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  });

  function say(text, kind) {
    status.textContent = text;
    status.className = "contact-form__status" + (kind ? " is-" + kind : "");
  }

  // A half-written message is kept for this tab (sessionStorage), so
  // tapping a link on the page, going back or reloading doesn't lose it.
  // It's dropped once the message is sent or the tab is closed, and it
  // never leaves the phone. The spam trap and the "I'm human" answer are
  // left out (a checkbox and a hidden box).
  const draftKey = "kelbo.draft." + (form.dataset.contactKind || "hello");
  const boxes = () => [...form.elements].filter((box) => box.name && /^(text|email|textarea|select-one)$/.test(box.type));
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey) || "null") || {};
    boxes().forEach((box) => {
      if (typeof draft[box.name] !== "string" || box.value) return;
      box.value = draft[box.name];
      // Tell the Longlight list (setUpPickers) so its button shows the pick.
      if (box.type === "select-one") box.dispatchEvent(new Event("change", { bubbles: true }));
    });
  } catch (e) {}
  const keepDraft = () => {
    try {
      const draft = {};
      boxes().forEach((box) => { if (box.value) draft[box.name] = box.value; });
      if (Object.keys(draft).length) sessionStorage.setItem(draftKey, JSON.stringify(draft));
      else sessionStorage.removeItem(draftKey);
    } catch (e) {}
  };
  form.addEventListener("input", keepDraft);
  form.addEventListener("change", keepDraft);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    // The "I'm human" check may still be working (it says "Verifying…"):
    // wait for it rather than sending something the Worker will turn down.
    if (!(await checkPassed(form, () => say("One moment: checking you're human…")))) {
      say("The “I'm human” check is still running. Press Send once it shows a tick.", "error");
      button.disabled = false;
      return;
    }
    say("Sending…");
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: formBody(form),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        const problem = new Error(result.message || "HTTP " + response.status);
        problem.fromServer = Boolean(result.message);
        throw problem;
      }
      form.reset();
      try { sessionStorage.removeItem(draftKey); } catch (e) {}
      say("Sent. Thanks for reaching out!", "sent");
    } catch (err) {
      console.error("Contact form didn't send:", err);
      // The Worker's own words when it has them (e.g. "tick the check").
      say(err && err.fromServer ? err.message : "That didn't send. Please try again in a minute.", "error");
    } finally {
      button.disabled = false;
      // Each Turnstile pass works once, so get a fresh one for the next try.
      if (window.turnstile) window.turnstile.reset();
    }
  });
}

// ---------------------------------------------------------------------
// Update emails (game pages, and since 22 Dec 2026 home and Games; Kelbo,
// 13 Dec 2026). The "Get update emails"
// box posts an address to the contact form's Worker (kind=updates), which
// emails a confirm link through Resend. UPDATES_LIVE keeps the box hidden
// until the Worker's settings are in (RESEND_KEY, SIGNUP_SECRET,
// UPDATES_SEGMENT); ?updates=test shows it anyway, for checking. The
// "I'm human" check (Turnstile) is only loaded once someone touches the
// box, so no page downloads it for nothing.
const UPDATES_LIVE = true; // on since 13 Dec 2026, after Kelbo's test sign-up worked
const TURNSTILE_JS = "https://challenges.cloudflare.com/turnstile/v0/api.js";

function setUpUpdatesForm() {
  const box = document.querySelector("[data-updates]");
  const form = box && box.querySelector("[data-updates-form]");
  if (!form) return;
  if (!UPDATES_LIVE && new URLSearchParams(location.search).get("updates") !== "test") return;
  // Not inside another site's frame (same reason as setUpContactForm).
  let framed = true;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }
  if (framed) return;
  box.hidden = false;

  const status = form.querySelector("[data-updates-status]");
  const button = form.querySelector('button[type="submit"]');
  const say = (text, kind) => {
    status.textContent = text;
    status.className = "contact-form__status" + (kind ? " is-" + kind : "");
  };

  // Load Turnstile the first time the box is touched. It finds the
  // .cf-turnstile box by itself once loaded.
  let checkLoaded = false;
  const loadCheck = () => {
    if (checkLoaded || window.turnstile) return;
    checkLoaded = true;
    const tag = document.createElement("script");
    tag.src = TURNSTILE_JS;
    tag.async = true;
    document.head.append(tag);
  };
  form.addEventListener("focusin", loadCheck);
  form.addEventListener("pointerdown", loadCheck);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    loadCheck();
    button.disabled = true;
    if (!(await checkPassed(form, () => say("One moment: checking you're human…")))) {
      say("The “I'm human” check is still running. Press Sign up once it shows a tick.", "error");
      button.disabled = false;
      return;
    }
    say("Sending…");
    try {
      const response = await fetch(form.action, { method: "POST", headers: { Accept: "application/json" }, body: formBody(form) });
      const result = await response.json();
      if (!response.ok || !result.success) {
        const problem = new Error(result.message || "HTTP " + response.status);
        problem.fromServer = Boolean(result.message);
        throw problem;
      }
      form.reset();
      say(result.message || "Almost done: check your inbox for a confirm link.", "sent");
    } catch (err) {
      console.error("Update sign-up didn't send:", err);
      say(err && err.fromServer ? err.message : "That didn't send. Please try again in a minute.", "error");
    } finally {
      button.disabled = false;
      if (window.turnstile) window.turnstile.reset();
    }
  });
}

/* ======================================================================
   LONGLIGHT DROP-DOWN LISTS
   ----------------------------------------------------------------------
   A phone shows a plain <select> as its own grey system menu, which
   looks nothing like the site (Kelbo, 8 Dec 2026). Any <select> marked
   data-picker gets a Longlight list instead: a button that looks like
   the text boxes and opens a rounded panel of choices under it (above
   it when there's no room below), the picked one marked with a little
   half-set sun.

   The real <select> stays in the form, just hidden, so the form still
   sends exactly the same answer and anything that reads it keeps
   working. If this script never runs, the plain (styled) <select> shows.

   It follows the "select-only combobox" pattern for screen readers and
   keyboards: the button is the combobox, focus stays on it, and the
   arrow keys, Home/End, Page Up/Down, typing a letter, Enter, Space,
   Escape and Tab all work as they do in a normal list. Anything that
   sets the <select>'s value should fire a "change" event on it so the
   button updates (the package buttons on work.html do).
   ====================================================================== */
let pickerCount = 0;

function setUpPickers() {
  document.querySelectorAll("select[data-picker]").forEach(makePicker);
}

function makePicker(select) {
  if (!select.id || select.multiple || select.dataset.pickerReady) return;
  select.dataset.pickerReady = "1";
  const id = "picker-" + ++pickerCount;
  const label = document.querySelector('label[for="' + select.id + '"]');

  const wrap = el("div", "picker");
  const button = el("button", "picker__button");
  button.type = "button";
  button.id = id;
  button.setAttribute("role", "combobox");
  button.setAttribute("aria-haspopup", "listbox");
  button.setAttribute("aria-expanded", "false");
  button.setAttribute("aria-controls", id + "-list");
  const shown = el("span", "picker__value");
  button.append(shown);

  const list = el("ul", "picker__list");
  list.id = id + "-list";
  list.setAttribute("role", "listbox");
  list.hidden = true;

  // A short note that only shows when a required list is left on "Choose one".
  const note = el("p", "picker__note", "Please choose one.");
  note.id = id + "-note";
  note.hidden = true;

  if (label) {
    if (!label.id) label.id = id + "-label";
    label.htmlFor = id; // tapping the label opens the list, not the hidden <select>
    button.setAttribute("aria-labelledby", label.id);
    list.setAttribute("aria-labelledby", label.id);
  }
  if (select.required) button.setAttribute("aria-required", "true");

  const options = [...select.options].map((option, i) => {
    const item = el("li", "picker__option", option.textContent);
    item.id = id + "-opt-" + i;
    item.setAttribute("role", "option");
    item.dataset.index = String(i);
    if (option.value === "") item.classList.add("picker__option--empty");
    if (option.disabled) item.setAttribute("aria-disabled", "true");
    list.append(item);
    return item;
  });

  // The real <select> stays in the form for sending, out of sight and out of reach.
  select.classList.add("picker__native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  select.after(wrap);
  wrap.append(button, list, note);

  let active = select.selectedIndex;
  let typed = "";
  let typedAt = 0;

  // Make the button and the list match the <select>.
  function render() {
    const i = select.selectedIndex;
    const option = select.options[i];
    shown.textContent = option ? option.textContent : "";
    button.classList.toggle("is-empty", !option || option.value === "");
    options.forEach((item, n) => item.setAttribute("aria-selected", n === i ? "true" : "false"));
    if (option && option.value !== "") clearProblem();
  }

  function clearProblem() {
    wrap.classList.remove("is-invalid");
    button.removeAttribute("aria-invalid");
    button.removeAttribute("aria-describedby");
    note.hidden = true;
  }

  function isOpen() {
    return button.getAttribute("aria-expanded") === "true";
  }

  function usable(n) {
    return n >= 0 && n < options.length && !select.options[n].disabled;
  }

  function setActive(n) {
    if (!usable(n)) return;
    active = n;
    options.forEach((item, k) => item.classList.toggle("is-active", k === n));
    button.setAttribute("aria-activedescendant", options[n].id);
    // Keep the highlighted choice in view inside the panel (not the page).
    const item = options[n];
    if (item.offsetTop < list.scrollTop) list.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = item.offsetTop + item.offsetHeight - list.clientHeight;
    }
  }

  // Step from n by `by`, skipping any disabled choices, stopping at the ends.
  function step(n, by) {
    let k = n;
    for (;;) {
      const next = k + by;
      if (next < 0 || next >= options.length) return usable(k) ? k : n;
      k = next;
      if (usable(k)) return k;
    }
  }

  function open(start) {
    if (isOpen()) return;
    // Open upward when there isn't room below (say, near the bottom of a phone screen).
    const box = button.getBoundingClientRect();
    const header = document.querySelector(".site-header");
    const roof = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0; // the sticky header covers the top
    const below = window.innerHeight - box.bottom;
    const above = box.top - roof;
    wrap.classList.toggle("picker--up", below < 240 && above > below);
    const room = Math.max(below, above) - 16;
    list.style.maxHeight = Math.max(160, Math.min(room, 352)) + "px";
    list.hidden = false;
    button.setAttribute("aria-expanded", "true");
    wrap.classList.add("is-open");
    setActive(start === undefined ? Math.max(select.selectedIndex, 0) : start);
    document.addEventListener("pointerdown", outside, true);
  }

  function close() {
    if (!isOpen()) return;
    list.hidden = true;
    button.setAttribute("aria-expanded", "false");
    button.removeAttribute("aria-activedescendant");
    wrap.classList.remove("is-open");
    document.removeEventListener("pointerdown", outside, true);
  }

  function choose(n) {
    if (!usable(n)) return;
    if (select.selectedIndex !== n) {
      select.selectedIndex = n;
      select.dispatchEvent(new Event("input", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    render();
  }

  function outside(event) {
    if (!wrap.contains(event.target)) close();
  }

  // Typing letters jumps to the next choice that starts with them.
  function typeAhead(key) {
    const now = Date.now();
    typed = now - typedAt > 700 ? key : typed + key;
    typedAt = now;
    const from = isOpen() ? active : select.selectedIndex;
    const order = options.map((_, k) => (from + 1 + k) % options.length);
    if (typed.length > 1) order.unshift(from); // still typing the same word: stay if it fits
    const hit = order.find((k) => usable(k) && select.options[k].textContent.trim().toLowerCase().startsWith(typed));
    if (hit === undefined) return;
    if (isOpen()) setActive(hit);
    else choose(hit);
  }

  button.addEventListener("click", () => {
    if (isOpen()) close();
    else open();
  });

  button.addEventListener("keydown", (event) => {
    const key = event.key;
    if (!isOpen()) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        open();
      } else if (key === "Home" || key === "End") {
        event.preventDefault();
        open(key === "Home" ? step(-1, 1) : step(options.length, -1));
      } else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && key !== " ") {
        typeAhead(key.toLowerCase());
      }
      return;
    }
    if (key === "ArrowDown") { event.preventDefault(); setActive(step(active, 1)); }
    else if (key === "ArrowUp" && event.altKey) { event.preventDefault(); choose(active); close(); }
    else if (key === "ArrowUp") { event.preventDefault(); setActive(step(active, -1)); }
    else if (key === "Home") { event.preventDefault(); setActive(step(-1, 1)); }
    else if (key === "End") { event.preventDefault(); setActive(step(options.length, -1)); }
    else if (key === "PageDown") { event.preventDefault(); setActive(Math.min(options.length - 1, active + 10)); }
    else if (key === "PageUp") { event.preventDefault(); setActive(Math.max(0, active - 10)); }
    else if (key === "Enter" || key === " ") { event.preventDefault(); choose(active); close(); }
    else if (key === "Escape") { event.preventDefault(); close(); }
    else if (key === "Tab") { choose(active); close(); }
    else if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) typeAhead(key.toLowerCase());
  });

  button.addEventListener("blur", close);

  // Keep focus on the button while a choice is tapped, so the list doesn't
  // close before the tap lands. A drag inside the panel still scrolls it.
  list.addEventListener("mousedown", (event) => event.preventDefault());
  list.addEventListener("click", (event) => {
    const item = event.target.closest(".picker__option");
    if (!item) return;
    const n = Number(item.dataset.index);
    if (!usable(n)) return;
    choose(n);
    close();
    button.focus({ preventScroll: true });
  });
  list.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    const item = event.target.closest(".picker__option");
    if (item) setActive(Number(item.dataset.index));
  });

  // Something else changed the <select> (a package button, the form being cleared).
  select.addEventListener("change", render);
  if (select.form) select.form.addEventListener("reset", () => setTimeout(render, 0));

  // A required list left on "Choose one": the browser would point at the
  // hidden <select>, so say it beside the button instead.
  select.addEventListener("invalid", (event) => {
    event.preventDefault();
    wrap.classList.add("is-invalid");
    button.setAttribute("aria-invalid", "true");
    button.setAttribute("aria-describedby", note.id);
    note.hidden = false;
    if (select.form && select.form.querySelector(":invalid") === select) {
      button.focus({ preventScroll: true });
      button.scrollIntoView({ block: "center", behavior: "auto" });
    }
  });

  render();
}


/* ======================================================================
   LIVE HORIZON
   ----------------------------------------------------------------------
   The sun in the hero is the real sun over Saskatoon. Every minute we
   work out how high it is (its "altitude", in degrees above the horizon)
   and where it is in its day, then move the sun and its ray to match.
   When the real sun sets, the whole site switches to the dark theme.

   The maths is the standard low-precision solar position (good to about
   a quarter of a degree, which is more than enough for a logo). No
   internet service is involved, so it works offline and never breaks.
   ====================================================================== */

const YXE = { lat: 52.1332, lon: -106.67, tz: "America/Regina", elev: 486, home: true }; // Saskatoon. SK has no DST.

/* ---------- Your sky ----------
   A visitor can tap "See your sky" (in the home page hero) to see their
   own sun, moon, stars and weather instead of Saskatoon's. Their phone
   asks permission, and the spot is rounded to about 10 km and kept only
   on their device (localStorage "kelbo.sky"); the weather and air quality
   checks send that rounded spot to Open-Meteo, and the storm warnings to
   Canada's weather service (privacy.html says so). Everything sky-related reads YXE, so this
   just swaps its numbers before anything else runs. "Back to Saskatoon"
   clears it. The calendar extras (geese, fireflies, autumn leaves,
   crocuses, wheat and the usual winter snow) stay Saskatoon-only. */
const SKY_KEY = "kelbo.sky";
try {
  const mine = JSON.parse(localStorage.getItem(SKY_KEY));
  if (mine && Number.isFinite(mine.lat) && Number.isFinite(mine.lon)) {
    Object.assign(YXE, {
      lat: mine.lat, lon: mine.lon, elev: 0, home: false,
      tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    });
  }
} catch (e) {}

// "over Saskatoon", or "over you" in your own sky
function overHere() {
  return YXE.home ? "over Saskatoon" : "over you";
}
const SUNRISE_ALT = -0.833; // the sun's top edge touches the horizon (with refraction)
const GOLDEN_DEG = 7; // the sky starts warming as the sun drops under this height (degrees)
let lastWarm = -1; // the last --warm handed to style.css
const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

// Where the sun is in the sky at a moment in time: its declination (how far
// north of the equator it sits, which sets the season) and its hour angle
// (how far past noon it is), both in radians.
function sunPosition(date) {
  const n = date.getTime() / 86400000 - 10957.5; // days since 1 Jan 2000, noon UTC
  const g = (357.529 + 0.98560028 * n) * D2R; // mean anomaly
  const q = 280.459 + 0.98564736 * n; // mean longitude (deg)
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * D2R; // ecliptic longitude
  const e = (23.439 - 0.00000036 * n) * D2R; // tilt of the Earth
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)); // right ascension
  const dec = Math.asin(Math.sin(e) * Math.sin(L)); // declination
  const gmst = 18.697374558 + 24.06570982441908 * n; // sidereal time, hours
  const lst = (gmst * 15 + YXE.lon) * D2R; // local sidereal time
  return { dec, ha: lst - ra, ra, lst, g };
}

// Altitude of the sun above the horizon, in degrees, at a moment in time.
function sunAltitude(date) {
  const { dec, ha } = sunPosition(date);
  const lat = YXE.lat * D2R;
  return Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha)) * R2D;
}

/* ---------- Seasons ----------
   Saskatoon's days run from about 7h 40m of light in December to 16h 45m
   in June. "season" is where today sits between those: 0 on the shortest
   day, 1 on the longest. The hero's ray reaches further in summer. */
// Day length (ms) at this latitude when the sun sits at declination dec
// (degrees): +23.44 is the June solstice, -23.44 December.
function dayLengthFor(dec) {
  const la = YXE.lat * D2R, d = dec * D2R;
  const c = (Math.sin(SUNRISE_ALT * D2R) - Math.sin(la) * Math.sin(d)) / (Math.cos(la) * Math.cos(d));
  return ((2 * Math.acos(Math.max(-1, Math.min(1, c))) * R2D) / 15) * 3600000;
}
// Saskatoon's are measured; anywhere else they're worked out.
const SHORTEST_DAY_MS = YXE.home ? 7.65 * 3600000 : Math.min(dayLengthFor(23.44), dayLengthFor(-23.44));
const LONGEST_DAY_MS = YXE.home ? 16.75 * 3600000 : Math.max(dayLengthFor(23.44), dayLengthFor(-23.44)) + 1;

function seasonOf(day) {
  if (!day.rise || !day.set) return 0.5;
  const share = (day.set - day.rise - SHORTEST_DAY_MS) / (LONGEST_DAY_MS - SHORTEST_DAY_MS);
  return Math.max(0, Math.min(1, share));
}

// "longest" on the longest day of the year (the June solstice), "shortest"
// on the shortest (December), otherwise "". The solstice is the day the
// sun sits furthest north (June) or south (December) at local noon, so we
// check the days around it and see if today wins.
function solsticeToday(date) {
  const p = localParts(date);
  if (p.m !== 6 && p.m !== 12) return "";
  const sign = p.m === 6 ? 1 : -1; // June wants the biggest, December the smallest
  let winner = null, best = -Infinity;
  for (let d = 17; d <= 25; d++) {
    const dec = sign * sunPosition(new Date(Date.UTC(p.y, p.m - 1, d, 19))).dec; // 19:00 UTC = 1 PM Saskatoon
    if (dec > best) { best = dec; winner = d; }
  }
  if (winner !== p.d) return "";
  return (p.m === 6) === YXE.lat >= 0 ? "longest" : "shortest"; // flipped south of the equator
}

// The moment local midnight starts on day y-m-d in the sky's time zone
// (06:00 UTC for Saskatoon). Works out the zone's offset from UTC that
// day, so places with daylight saving time work too.
function zoneMidnight(y, m, d) {
  const guess = Date.UTC(y, m - 1, d);
  const offset = (at) => {
    const p = localParts(new Date(at));
    return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(at / 60000) * 60000;
  };
  const first = guess - offset(guess);
  return guess - offset(first);
}

// Parts of a moment in Saskatoon time: { y, m, d, h, min, weekday }.
const partsFormats = {}; // one formatter per time zone, made once (they're slow to make)
// The sky asks for the same minute over and over while it draws, and
// reading the parts out is slow on a phone, so each minute's answer is
// kept (a fresh copy is handed out, so a caller can't change the kept one).
const partsSeen = new Map();
function localParts(date, tz) {
  const zone = tz || YXE.tz;
  const minute = Math.floor(+date / 60000);
  if (!Number.isFinite(minute)) return readParts(date, zone); // a bad date: let it fail as before
  const key = zone + "|" + minute;
  let found = partsSeen.get(key);
  if (!found) {
    if (partsSeen.size > 2000) partsSeen.clear();
    found = readParts(date, zone);
    partsSeen.set(key, found);
  }
  return { ...found };
}
function readParts(date, zone) {
  const parts = {};
  partsFormats[zone] = partsFormats[zone] || new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric",
    hour: "numeric", minute: "numeric", weekday: "short",
  });
  partsFormats[zone]
    .formatToParts(date)
    .forEach((p) => { parts[p.type] = p.value; });
  return {
    y: +parts.year, m: +parts.month, d: +parts.day,
    h: +parts.hour % 24, min: +parts.minute, weekday: parts.weekday,
  };
}

// "6:41 PM" in Saskatoon time.
function clock(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: YXE.tz, hour: "numeric", minute: "2-digit" })
    .format(date)
    .replace(/\s?([ap])\.m\./i, " $1m")
    .toUpperCase()
    .replace(/\s+/g, " ");
}

// "2m 51s", for small gaps like how much shorter today is than yesterday
function minsSecs(ms) {
  const secs = Math.round(Math.abs(ms) / 1000);
  const m = Math.floor(secs / 60);
  return m ? `${m}m ${secs % 60}s` : `${secs}s`;
}

// "5h 38m"
function hoursMins(ms) {
  const mins = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}

// Sunrise, sunset and the highest point for the Saskatoon day that
// contains "date". Scans the day a minute at a time (1440 cheap sums),
// which is simpler and sturdier than the closed-form version.
const dayCache = {};
function sunDay(date) {
  const p = localParts(date);
  const key = `${p.y}-${p.m}-${p.d}`;
  if (dayCache[key]) return dayCache[key];

  const start = zoneMidnight(p.y, p.m, p.d); // local midnight
  // Look every 5 minutes first, then minute by minute only inside the
  // 5 minutes where the sun crosses the horizon and around its highest
  // point. Same answers as checking all 1,440 minutes, in about a fifth
  // of the work (a new day used to cost a dropped frame in the spin).
  const STEP = 5;
  const altAt = (i) => sunAltitude(new Date(start + i * 60000)); // i = minutes after midnight
  let rise = null, set = null, top = -90, topI = STEP, prev = altAt(0);
  for (let i = STEP; i <= 1440; i += STEP) {
    const alt = altAt(i);
    const up = prev < SUNRISE_ALT && alt >= SUNRISE_ALT && rise === null;
    const down = prev >= SUNRISE_ALT && alt < SUNRISE_ALT && rise !== null && set === null;
    if (up || down) {
      // The first minute in this stretch that is on the new side
      let m = i - STEP + 1;
      while (m < i && (altAt(m) >= SUNRISE_ALT) !== up) m++;
      if (up) rise = start + m * 60000; else set = start + m * 60000;
    }
    if (alt > top) { top = alt; topI = i; }
    prev = alt;
  }
  // Far north in summer the sun that rose today can set after midnight
  for (let i = 1441; rise !== null && set === null && i <= 2880; i++) {
    if (altAt(i) < SUNRISE_ALT) set = start + i * 60000;
  }
  let peakAlt = -90, peakAt = start;
  for (let i = Math.max(1, topI - STEP); i <= Math.min(1440, topI + STEP); i++) {
    const alt = altAt(i);
    if (alt > peakAlt) { peakAlt = alt; peakAt = start + i * 60000; }
  }
  // The minute steps are fine for clock times, but comparing one day with
  // the next needs the seconds too, so narrow each crossing down to a
  // second for the day length ("2m 51s shorter than yesterday").
  const exact = (t) => {
    let a = t - 60000, b = t;
    while (b - a > 1000) {
      const mid = (a + b) / 2;
      if ((sunAltitude(new Date(mid)) >= SUNRISE_ALT) === (sunAltitude(new Date(b)) >= SUNRISE_ALT)) b = mid; else a = mid;
    }
    return b;
  };
  const length = rise && set ? exact(set) - exact(rise) : null;
  const info = { start, end: start + 86400000, rise, set, peakAlt, peakAt, length };
  dayCache[key] = info;
  return info;
}

// The sunset that ends the daylight at moment t, or null if the sun stays
// up. Usually today's; just after midnight in the far north it can still be
// yesterday's.
function sunsetOf(t, day) {
  const last = day.rise && t < day.rise ? sunDay(new Date(day.start - 60000)).set : null;
  return last > t ? last : day.set;
}

// Lets you preview a time of day: ?at=noon, ?at=sunset, ?at=night,
// ?at=sunrise, or ?at=2026-06-21T22:30 (Saskatoon time).
const PREVIEW_FROM = Date.UTC(1900, 0, 1); // the earliest and latest moments a preview can show
const PREVIEW_TO = Date.UTC(2200, 0, 1);
function previewClock() {
  const at = new URLSearchParams(location.search).get("at");
  if (!at) return () => new Date();
  const today = sunDay(new Date());
  let fixed;
  if (at === "noon") fixed = today.peakAt;
  else if (at === "sunset") fixed = (today.set || today.start) - 4 * 60000;
  else if (at === "sunrise") fixed = (today.rise || today.start) + 4 * 60000;
  else if (at === "night") fixed = today.start + 23 * 3600000;
  else if (at === "dusk") fixed = (today.set || today.start) + 25 * 60000;
  else {
    // Saskatoon time (UTC-6), or the phone's own time in your own sky
    const zone = YXE.home ? "-06:00" : "";
    const parsed = Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(at) ? at : at + zone);
    // Only the years 1900 to 2200: a date at the very edge of what a
    // browser can hold (the year 275760) made the sky's sums fail and left
    // the page half drawn (security test, 26 Nov 2026). Anything else
    // shows the real time.
    const ok = !Number.isNaN(parsed) && parsed >= PREVIEW_FROM && parsed < PREVIEW_TO;
    fixed = ok ? parsed : Date.now();
  }
  const offset = fixed - Date.now();
  return () => new Date(Date.now() + offset);
}

const now = previewClock();

/* ---------- Theme ----------
   "auto" follows the sun. The ☀/☾ button cycles auto → light → dark and
   remembers the choice on this phone. */
const THEME_KEY = "kelbo.theme";

function themeChoice() {
  try {
    const t = localStorage.getItem(THEME_KEY);
    return t === "light" || t === "dark" ? t : "auto";
  } catch (e) {
    return "auto";
  }
}

function applyTheme(isDay) {
  const choice = themeChoice();
  const theme = choice === "auto" ? (isDay ? "light" : "dark") : choice;
  if (document.documentElement.dataset.theme !== theme) {
    document.documentElement.dataset.theme = theme;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#141413" : "#7B3FC4";
  return theme;
}

const THEME_ICONS = {
  auto: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 14a6 6 0 0 1 12 0"/><path d="M3 14h18"/><path d="M12 3v2M5.6 6.6l1.4 1.4M18.4 6.6 17 8"/></svg>',
  light: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  dark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
};
const THEME_LABELS = { auto: "Theme: follows the sun", light: "Theme: light", dark: "Theme: dark" };

function setUpThemeToggle(refresh) {
  const btn = document.querySelector("[data-theme-toggle]");
  if (!btn) return;
  const paint = () => {
    const c = themeChoice();
    btn.innerHTML = THEME_ICONS[c];
    btn.setAttribute("aria-label", THEME_LABELS[c]);
    btn.title = THEME_LABELS[c];
  };
  btn.addEventListener("click", () => {
    const next = { auto: "light", light: "dark", dark: "auto" }[themeChoice()];
    try {
      if (next === "auto") localStorage.removeItem(THEME_KEY);
      else localStorage.setItem(THEME_KEY, next);
    } catch (e) {}
    paint();
    refresh();
  });
  paint();
}

/* ---------- Moving the sun ---------- */

// How high something sits in the sky picture: 0.92 at its highest point
// (which keeps it off the top edge), 0 on the horizon, -1 well under the
// ground. Below the horizon it carries on at the speed it was falling
// and then picks up, so it sinks through the line smoothly and is still
// fully out of sight (-1) by 10 degrees under, however low its day is.
function skyHeight(alt, peak) {
  const k = 0.92 / Math.max(10, peak); // height per degree above the horizon
  if (alt >= 0) return k * alt;
  if (alt <= -10) return -1;
  return k * alt - ((1 - 10 * k) / 100) * alt * alt;
}

// Puts the sun (and its ray) where the real sun is at moment "t", and
// the moon in the night sky.
function placeSun(scene, t) {
  const alt = sunAltitude(t);
  const day = sunDay(t);
  const season = seasonOf(day);
  // Where the sun is in its day, left to right. Between sunrise and
  // sunset it crosses from 6% to 70% of the width; through the night
  // it drifts back under the ground, ready to rise again.
  let x;
  if (day.rise && day.set && t >= day.rise && t <= day.set) {
    x = 0.06 + 0.64 * ((t - day.rise) / (day.set - day.rise));
  } else {
    // Night runs from one sunset to the next sunrise, which are on
    // different days either side of midnight, so look both up. That
    // keeps the drift back in one piece, with no jump at midnight.
    const before = day.rise && t < day.rise; // after midnight, before sunrise
    const from = before ? sunDay(new Date(day.start - 60000)).set : day.set;
    const to = before ? day.rise : sunDay(new Date(day.end + 60000)).rise;
    x = from && to && to > from ? 0.70 - 0.64 * Math.max(0, Math.min(1, (t - from) / (to - from))) : 0.06;
  }
  // Height, as a share of today's highest point. Negative = set.
  const y = skyHeight(alt, day.peakAlt);
  skyVar(scene, "--sun-x", x.toFixed(3));
  skyVar(scene, "--sun-alt", Math.min(1, y).toFixed(3));
  // The ray follows the sun's height, and reaches further in summer:
  // full length on the longest day, a bit under half on the shortest.
  const reach = 0.45 + 0.55 * season;
  skyVar(scene, "--ray", (Math.max(0, Math.min(1, y)) * reach).toFixed(3));
  // --sun-low: 0 when the sun is high, 1 near the horizon. style.css
  // makes the glow bigger and warmer as it climbs to 1.
  const low = 1 - Math.min(1, Math.max(0, y) / 0.6);
  skyVar(scene, "--sun-low", low.toFixed(3));
  // --sun-show fades the glow and halo out as the sun sinks out of sight.
  skyVar(scene, "--sun-show", Math.max(0, Math.min(1, (y + 0.6) * 3)).toFixed(3));
  // The light on the ground fades in as the sun clears the horizon,
  // strongest when the sun is low.
  skyVar(scene, "--glint-sun", (glint(y) * (0.55 + 0.45 * low)).toFixed(3));
  placeLowSun(scene, t, alt, day);
  // The logo's sun follows the real one a little: up to LOGO_DIP units
  // lower near sunrise and sunset (and all night), right up at noon. The
  // line in front of it hides the part that drops below. It follows
  // swipes and the opening spin too.
  const dip = LOGO_DIP * (1 - Math.max(0, Math.min(1, y / 0.92)));
  setLogoDip(`${dip.toFixed(2)}px`);
  placeOptics(scene, t, x);
  placeTwilight(scene, t, x);
  placeShadow(scene, t);
  placeMoon(scene, t);
  placeEclipse(scene, t);
  placeStars(scene, t);
  placeIss(scene, t);
  placeDayVenus(scene, t);
}

/* ---------- The sun near the horizon ----------
   A low sun looks squashed: the air bends the light from its bottom edge
   up more than from its top, so it's flatter top to bottom, and it
   wobbles in the moving air. --sun-flat (0..1) is how much, from
   LOW_SUN_DEG above the horizon down to just under it. In the last few
   minutes before it sets (RIM_DEG and below), its edge ripples too
   (horizon--rim). style.css does the shapes; the wobble and ripple are
   motion only. */
const LOGO_DIP = 3; // logo units; the line in front of the sun is 3.5 to 4 thick
const LOW_SUN_DEG = 4;
const RIM_DEG = 1.5;
// The sunset bloom (Kelbo, 8 Dec 2026): over the last half hour before
// sunset, --bloom (0..1) swells the sun's glow and brightens its halo,
// strongest as it touches the line (style.css; the slow pulse that goes
// with it is motion only).
const BLOOM_MS = 30 * 60000;

/* ---------- The sky's numbers ----------
   placeSun and friends hand style.css a couple of dozen numbers (--sun-x,
   --moon-alt, --ray ...). They used to be set on the whole scene, and a
   custom property is inherited, so every change made the browser work
   out the style of every element in the sky again (hundreds of them, 60
   times a second in the opening spin): that was the stutter. Now each
   number goes only onto the few elements whose CSS reads it, and only
   when it has changed. A new number needs a line here. */
const SKY_VAR_USERS = {
  "--sun-x": ".horizon__sun, .horizon__ray, .horizon__glint--sun, .horizon__pillar, .horizon__sundogs",
  "--sun-alt": ".horizon__sun, .horizon__ray, .horizon__pillar, .horizon__sundogs",
  "--ray": ".horizon__ray",
  "--sun-low": ".horizon__sun",
  "--sun-show": ".horizon__sun",
  "--sun-flat": ".horizon__sun",
  "--bloom": ".horizon__sun",
  "--glint-sun": ".horizon__glint--sun",
  "--eclipse": ".horizon__moon",
  "--moon-x": ".horizon__moon, .horizon__glint--moon",
  "--moon-alt": ".horizon__moon",
  "--moon-show": ".horizon__moon",
  "--moon-day": ".horizon__moon",
  "--glint-moon": ".horizon__glint--moon",
  "--sundogs": ".horizon__sundogs",
  "--pillar": ".horizon__pillar",
  "--belt": ".horizon__belt",
  "--belt-x": ".horizon__belt",
  "--belt-rise": ".horizon__belt",
  "--rainbow": ".horizon__rainbow",
  "--bow-x": ".horizon__rainbow",
  "--bow-d": ".horizon__rainbow",
  "--land-shadow": ".horizon__shadow",
  "--tw-h": ".horizon__twilight",
  "--tw-m": ".horizon__twilight",
  "--tw-u": ".horizon__twilight",
  "--tw-hot": ".horizon__twilight",
  "--tw-x": ".horizon__twilight",
  "--cloud-lit": ".horizon__clouds",
  "--cloud-top": ".horizon__clouds",
  "--cloud-glow": ".horizon__clouds",
  "--star-dim": ".horizon__stars",
};

function skyVar(scene, name, value) {
  const vars = scene.skyVars || (scene.skyVars = {});
  value = String(value);
  if (vars[name] === value) return;
  vars[name] = value;
  for (const node of scene.querySelectorAll(SKY_VAR_USERS[name])) node.style.setProperty(name, value);
  // The light on the ground only moves while it can be seen: a browser that
  // starts an animation on something invisible may keep it off the graphics
  // chip for good, and redraw the page for it every frame.
  if (name === "--glint-sun" || name === "--glint-moon") {
    scene.querySelector(SKY_VAR_USERS[name])?.classList.toggle("horizon__glint--lit", value > 0);
  }
}

// The last value given for one of the numbers above ("" if none yet)
function skyVarOf(scene, name) {
  return (scene.skyVars && scene.skyVars[name]) || "";
}

// Hand every number out again: for elements added to the scene after
// some numbers were already set (the sun dogs, the elevator's shadow)
function skyVarsAgain(scene) {
  const vars = scene.skyVars;
  scene.skyVars = {};
  for (const name in vars) skyVar(scene, name, vars[name]);
}

// The logo's sun, the same way: only the logo's own three shapes
let logoDip = "", logoParts = null;
function setLogoDip(value) {
  if (value === logoDip) return;
  logoDip = value;
  if (!logoParts) logoParts = document.querySelectorAll(".logo__sun, .logo__halo, .logo__glow");
  for (const node of logoParts) node.style.setProperty("--logo-dip", value);
}

function placeLowSun(scene, t, alt, day) {
  const flat = alt > LOW_SUN_DEG || alt < -1.2 ? 0 : Math.min(1, (LOW_SUN_DEG - alt) / LOW_SUN_DEG);
  skyVar(scene, "--sun-flat", flat.toFixed(3));
  scene.classList.toggle("horizon--low-sun", flat > 0);
  const setting = day.set && t <= day.set && t > (day.rise || 0) + (day.set - (day.rise || 0)) / 2;
  scene.classList.toggle("horizon--rim", Boolean(setting) && alt < RIM_DEG && alt > -1.2);
  // The bloom eases in (smoothstep) and holds while the sun sinks out of
  // sight; --sun-show fades it away with the glow after that.
  const toSet = day.set ? day.set - t : Infinity;
  const k = toSet > BLOOM_MS ? 0 : toSet > 0 ? 1 - toSet / BLOOM_MS : toSet > -BLOOM_MS / 3 ? 1 : 0;
  const bloom = k * k * (3 - 2 * k);
  skyVar(scene, "--bloom", bloom.toFixed(3));
  scene.classList.toggle("horizon--bloom", bloom > 0);
}

/* ---------- The stars ----------
   The real night sky over Saskatoon: the brightest named stars, each
   placed where it really is right now. The horizon faces south, so east
   is on the left edge, south in the middle and west on the right edge,
   and the higher a star is, the higher it sits in the sky strip. They
   turn slowly across the sky through the night (and race round during
   the opening spin). Each row is [right ascension, declination,
   brightness, name]: where the star sits on the sky's own map (degrees)
   and how bright it is (smaller = brighter, under 1 is very bright).
   Stars that never rise over Saskatoon are left out. */
const STARS = [
  [101.29, -16.72, -1.4, "Sirius"], [213.92, 19.18, -0.1, "Arcturus"], [279.23, 38.78, 0.0, "Vega"],
  [79.17, 46.0, 0.1, "Capella"], [78.63, -8.2, 0.2, "Rigel"], [114.83, 5.22, 0.4, "Procyon"],
  [88.79, 7.41, 0.5, "Betelgeuse"], [297.7, 8.87, 0.8, "Altair"], [68.98, 16.51, 0.9, "Aldebaran"],
  [201.3, -11.16, 1.0, "Spica"], [247.35, -26.43, 1.1, "Antares"], [310.36, 45.28, 1.2, "Deneb"],
  [344.41, -29.62, 1.2, "Fomalhaut"], [116.33, 28.03, 1.2, "Pollux"], [152.09, 11.97, 1.4, "Regulus"],
  [104.66, -28.97, 1.5, "Adhara"], [81.28, 6.35, 1.6, "Bellatrix"], [113.65, 31.89, 1.6, "Castor"], [81.57, 28.61, 1.6, "Elnath"],
  [263.4, -37.1, 1.6, "Shaula"], [84.05, -1.2, 1.7, "Alnilam"], [85.19, -1.94, 1.7, "Alnitak"],
  [193.51, 55.96, 1.8, "Alioth"], [165.93, 61.75, 1.8, "Dubhe"], [276.04, -34.38, 1.8, "Kaus Australis"],
  [51.08, 49.86, 1.8, "Mirfak"], [107.1, -26.39, 1.8, "Wezen"], [99.43, 16.4, 1.9, "Alhena"], [206.89, 49.31, 1.9, "Alkaid"], [89.88, 44.95, 1.9, "Menkalinan"],
  [154.99, 19.84, 2.0, "Algieba"], [141.9, -8.66, 2.0, "Alphard"], [10.9, -17.99, 2.0, "Diphda"],
  [31.79, 23.46, 2.0, "Hamal"], [95.67, -17.96, 2.0, "Mirzam"], [283.82, -26.3, 2.0, "Nunki"],
  [37.95, 89.26, 2.0, "Polaris"], [47.04, 40.96, 2.1, "Algol"], [30.97, 42.33, 2.1, "Almach"],
  [2.1, 29.09, 2.1, "Alpheratz"], [177.26, 14.57, 2.1, "Denebola"], [222.68, 74.16, 2.1, "Kochab"],
  [211.67, -36.37, 2.1, "Menkent"], [17.43, 35.62, 2.1, "Mirach"], [263.73, 12.56, 2.1, "Rasalhague"],
  [86.94, -9.67, 2.1, "Saiph"], [233.67, 26.71, 2.2, "Alphecca"],
  [269.15, 51.49, 2.2, "Eltanin"], [83.0, -0.3, 2.2, "Mintaka"],
  [200.98, 54.93, 2.2, "Mizar"], [305.56, 40.26, 2.2, "Sadr"], [10.13, 56.54, 2.2, "Schedar"],
  [2.29, 59.15, 2.3, "Caph"], [165.46, 56.38, 2.3, "Merak"], [326.05, 9.88, 2.4, "Enif"],
  [221.25, 27.07, 2.4, "Izar"], [178.46, 53.69, 2.4, "Phecda"], [257.59, -15.72, 2.4, "Sabik"],
  [345.94, 28.08, 2.4, "Scheat"], [319.64, 62.59, 2.5, "Alderamin"], [346.19, 15.21, 2.5, "Markab"],
  [45.57, 4.09, 2.5, "Menkar"], [83.18, -17.82, 2.6, "Arneb"], [183.95, -17.54, 2.6, "Gienah"], [236.07, 6.43, 2.6, "Unukalhai"], [296.56, 10.61, 2.7, "Tarazed"],
  [3.31, 15.18, 2.8, "Algenib"], [265.87, 4.57, 2.8, "Cebalrai"], [82.06, -20.76, 2.8, "Nihal"],
  [258.66, 14.39, 2.8, "Rasalgethi"], [222.72, -16.04, 2.8, "Zubenelgenubi"], [56.87, 24.11, 2.9, "Alcyone"],
  [195.54, 10.96, 2.9, "Vindemiatrix"], [292.68, 27.96, 3.0, "Albireo"],
  [182.53, -22.62, 3.0, "Minkar"], [331.45, -0.32, 3.0, "Sadalmelik"], [59.51, -13.51, 3.0, "Zaurak"],
  [322.16, 70.56, 3.2, "Alfirk"], [284.74, 32.69, 3.2, "Sulafat"], [183.86, 57.03, 3.3, "Megrez"],
  [282.52, 33.36, 3.5, "Sheliak"], [57.29, 24.05, 3.6, "Atlas"], [298.83, 6.41, 3.7, "Alshain"],
  [56.22, 24.11, 3.7, "Electra"], [211.1, 64.38, 3.7, "Thuban"], [56.46, 24.37, 3.9, "Maia"],
  [201.31, 54.99, 4.0, "Alcor"], [56.58, 23.95, 4.1, "Merope"], [56.3, 24.47, 4.3, "Taygeta"],
];
const STAR_TOP_ALT = 80; // a star this high (degrees) touches the top of the strip

// Roughly how far away each star is, in light years (so how long its
// light has been travelling). Tapping a star shows it. Far stars are
// only known to within about a tenth, so those read "about".
const STAR_LY = {
  Sirius: 8.6, Arcturus: 37, Vega: 25, Capella: 43, Rigel: 860, Procyon: 11.5, Betelgeuse: 550,
  Altair: 17, Aldebaran: 65, Spica: 250, Antares: 550, Deneb: 2600, Fomalhaut: 25, Pollux: 34,
  Regulus: 79, Adhara: 430, Bellatrix: 250, Castor: 51, Elnath: 134, Shaula: 570, Alnilam: 2000,
  Alnitak: 1260, Alioth: 83, Dubhe: 123, "Kaus Australis": 143, Mirfak: 510, Wezen: 1600,
  Alhena: 109, Alkaid: 104, Menkalinan: 81, Algieba: 130, Alphard: 177, Diphda: 96, Hamal: 66,
  Mirzam: 490, Nunki: 228, Polaris: 430, Algol: 90, Almach: 350, Alpheratz: 97, Denebola: 36,
  Kochab: 131, Menkent: 59, Mirach: 197, Rasalhague: 49, Saiph: 650, Alphecca: 75, Eltanin: 154,
  Mintaka: 1200, Mizar: 83, Sadr: 1800, Schedar: 228, Caph: 55, Merak: 79, Enif: 690, Izar: 202,
  Phecda: 83, Sabik: 88, Scheat: 196, Alderamin: 49, Markab: 133, Menkar: 250, Arneb: 2200,
  Gienah: 154, Unukalhai: 74, Tarazed: 395, Algenib: 390, Cebalrai: 82, Nihal: 160,
  Rasalgethi: 360, Zubenelgenubi: 75, Alcyone: 440, Vindemiatrix: 110, Albireo: 430, Minkar: 300,
  Sadalmelik: 520, Zaurak: 220, Alfirk: 690, Sulafat: 620, Megrez: 81, Sheliak: 960, Atlas: 440,
  Alshain: 45, Electra: 440, Thuban: 300, Maia: 440, Alcor: 82, Merope: 440, Taygeta: 440,
};

// Faint lines joining the stars of well-known constellations, as pairs of
// names from STARS. A line only shows while both its stars are up in the
// southern sky. Only the big home-page sky gets them.
const CONSTELLATION_LINES = [
  // Orion: shoulders, belt, knees
  ["Betelgeuse", "Bellatrix"], ["Betelgeuse", "Alnitak"], ["Bellatrix", "Mintaka"],
  ["Mintaka", "Alnilam"], ["Alnilam", "Alnitak"], ["Alnitak", "Saiph"], ["Mintaka", "Rigel"],
  // Canis Major, the big dog with Sirius
  ["Mirzam", "Sirius"], ["Sirius", "Wezen"], ["Wezen", "Adhara"],
  // Gemini, the twins
  ["Castor", "Pollux"], ["Pollux", "Alhena"],
  // Taurus, the bull's horn
  ["Aldebaran", "Elnath"],
  // Leo, the lion
  ["Regulus", "Algieba"], ["Algieba", "Denebola"], ["Denebola", "Regulus"],
  // The Summer Triangle
  ["Vega", "Deneb"], ["Deneb", "Altair"], ["Altair", "Vega"],
  // Cygnus, the swan's neck
  ["Deneb", "Sadr"], ["Sadr", "Albireo"],
  // Aquila, the eagle
  ["Tarazed", "Altair"], ["Altair", "Alshain"],
  // The Great Square of Pegasus, and Andromeda off its corner
  ["Alpheratz", "Scheat"], ["Scheat", "Markab"], ["Markab", "Algenib"], ["Algenib", "Alpheratz"],
  ["Alpheratz", "Mirach"], ["Mirach", "Almach"],
];

/* ---------- The planets ----------
   Mercury, Venus, Mars, Jupiter and Saturn, worked out from their orbits
   (NASA JPL's simple orbit numbers, good to about a tenth of a degree
   between 1800 and 2050). Each planet's spot on the sky's map changes
   night to night as it and the Earth go round the sun, then it's placed
   just like a star. Planets shine steadily, so they don't twinkle.
   Each "orbit" is [a, e, tilt, L, perihelion, node], each as a pair
   (value in 2000, change per century): size, stretch and tilt of the
   orbit, where the planet is along it, and which way it points. */
const PLANETS = [
  { name: "Mercury", size: "4px", orbit: [0.38709927, 0.00000037, 0.20563593, 0.00001906, 7.00497902, -0.00594749, 252.2503235, 149472.67411175, 77.45779628, 0.16047689, 48.33076593, -0.12534081] },
  { name: "Venus", size: "7px", orbit: [0.72333566, 0.0000039, 0.00677672, -0.00004107, 3.39467605, -0.0007889, 181.9790995, 58517.81538729, 131.60246718, 0.00268329, 76.67984255, -0.27769418] },
  { name: "Mars", size: "5px", orbit: [1.52371034, 0.00001847, 0.0933941, 0.00007882, 1.84969142, -0.00813131, -4.55343205, 19140.30268499, -23.94362959, 0.44441088, 49.55953891, -0.29257343] },
  { name: "Jupiter", size: "6.5px", orbit: [5.202887, -0.00011607, 0.04838624, -0.00013253, 1.30439695, -0.00183714, 34.39644051, 3034.74612775, 14.72847983, 0.21252668, 100.47390909, 0.20469106] },
  { name: "Saturn", size: "5px", orbit: [9.53667594, -0.0012506, 0.05386179, -0.00050991, 2.48599187, 0.00193609, 49.95424423, 1222.49362201, 92.59887831, -0.41897216, 113.66242448, -0.28867794] },
];
const EARTH_ORBIT = [1.00000261, 0.00000562, 0.01671123, -0.00004392, -0.00001531, -0.01294668, 100.46457166, 35999.37244981, 102.93768193, 0.32327364, 0, 0];

// Where a planet is around the sun at T (centuries since 2000), as x/y/z
// in AU (x/y = the plane of the Earth's orbit).
function orbitXYZ(orbit, T) {
  const [a0, a1, e0, e1, i0, i1, L0, L1, p0, p1, o0, o1] = orbit;
  const a = a0 + a1 * T, e = e0 + e1 * T, tilt = (i0 + i1 * T) * D2R;
  const L = L0 + L1 * T, peri = p0 + p1 * T, node = (o0 + o1 * T) * D2R;
  const w = peri * D2R - node;
  const M = (((((L - peri) % 360) + 540) % 360) - 180) * D2R; // how far round since its closest point
  // Kepler's equation, solved by a few rounds of guessing better
  let E = M + e * Math.sin(M);
  for (let k = 0; k < 5; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(w), sw = Math.sin(w), cn = Math.cos(node), sn = Math.sin(node);
  const ct = Math.cos(tilt), st = Math.sin(tilt);
  return [
    (cw * cn - sw * sn * ct) * xp + (-sw * cn - cw * sn * ct) * yp,
    (cw * sn + sw * cn * ct) * xp + (-sw * sn + cw * cn * ct) * yp,
    sw * st * xp + cw * st * yp,
  ];
}

// A planet's spot on the sky's map (right ascension, declination, in
// degrees) as seen from Earth at a moment in time.
function planetRaDec(orbit, date) {
  const T = (date.getTime() / 86400000 - 10957.5) / 36525;
  const p = orbitXYZ(orbit, T), earth = orbitXYZ(EARTH_ORBIT, T);
  const x = p[0] - earth[0], y = p[1] - earth[1], z = p[2] - earth[2];
  const tilt = 23.43928 * D2R; // the Earth's tilt
  const ye = y * Math.cos(tilt) - z * Math.sin(tilt), ze = y * Math.sin(tilt) + z * Math.cos(tilt);
  return [Math.atan2(ye, x) * R2D, Math.atan2(ze, Math.hypot(x, ye)) * R2D];
}

// The star dots, sized by brightness. The short page-head skies only get
// the brighter ones so they don't look crowded, and no constellation lines.
function makeStars(box, limit, withLines) {
  box.stars = STARS.filter((s) => s[2] <= limit).map((s) => {
    const dot = document.createElement("i");
    const mag = s[2];
    dot.style.setProperty("--s", mag < 0.5 ? "6px" : mag < 1.5 ? "4.5px" : mag < 2.5 ? "3.4px" : "2.4px");
    if (mag < 1.5) dot.className = "star--bright";
    return { star: s, dot };
  });
  // Planets go on top of the stars, steady and a bit bigger, with their
  // name beside them on the big home sky.
  box.planets = PLANETS.map((planet) => {
    const dot = document.createElement("b");
    dot.className = `planet planet--${planet.name.toLowerCase()}`;
    dot.style.setProperty("--s", planet.size);
    if (withLines) {
      const label = document.createElement("span");
      label.textContent = planet.name;
      dot.append(label);
    }
    return { planet, dot };
  });
  box.lines = [];
  const parts = [...box.stars.map((s) => s.dot), ...box.planets.map((p) => p.dot)];
  // Every dot starts in the top left corner; placeStars slides it to its
  // spot with "translate" (see there for why)
  if (DOTS_BY_TRANSLATE) for (const dot of parts) dot.style.left = dot.style.top = "0";
  if (withLines) {
    // One SVG behind the dots, stretched over the sky so its 0..100
    // units match the dots' left/top percentages.
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "horizon__lines");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    const byName = new Map(box.stars.map((s) => [s.star[3], s]));
    for (const [a, b] of CONSTELLATION_LINES) {
      const line = document.createElementNS(svgNS, "line");
      svg.append(line);
      box.lines.push({ a: byName.get(a), b: byName.get(b), line });
    }
    parts.unshift(svg);
  }
  box.replaceChildren(...parts);
}

// Which way the sky strip faces (compass degrees, 180 = south). The
// compass (see "Tilt and compass" below) turns it to match the phone.
let skyFacing = 180;

// Where compass direction az sits across the sky strip: 0 at the left
// edge, 1 at the right, outside 0..1 when it's off the strip.
function skyX(az) {
  const off = ((((az - skyFacing) % 360) + 540) % 360) - 180; // -180..180, 0 = straight ahead
  return (off + 90) / 180;
}

// Picks a side for each planet's name so two names never sit on top of
// each other when planets are close together. Each name tries the right
// of its dot first, then the left, below and above, and takes the first
// spot that is on screen and clear of the names and dots already placed.
const NAME_SIDES = ["", "planet--flip", "planet--below", "planet--above"];
function placePlanetNames(box) {
  const w = box.clientWidth, h = box.clientHeight;
  const shown = box.planets.filter((p) => p.up && p.dot.firstElementChild);
  if (!w || !shown.length) return;
  const GAP = 6, PAD = 2; // px: dot to name, and breathing room between names
  const hit = (a, b) => a.l < b.r + PAD && b.l < a.r + PAD && a.t < b.b + PAD && b.t < a.b + PAD;
  // Every dot is in the way from the start, so a name never covers a planet
  const taken = shown.map((p) => {
    const x = (p.x / 100) * w, y = (p.y / 100) * h;
    return { l: x - 4, r: x + 4, t: y - 4, b: y + 4, of: p };
  });
  for (const p of shown) {
    const label = p.dot.firstElementChild;
    if (!p.nameW) { p.nameW = label.offsetWidth; p.nameH = label.offsetHeight; } // the words never change
    const x = (p.x / 100) * w, y = (p.y / 100) * h, lw = p.nameW, lh = p.nameH;
    const spots = [
      { l: x + GAP, r: x + GAP + lw, t: y - lh / 2, b: y + lh / 2 }, // right
      { l: x - GAP - lw, r: x - GAP, t: y - lh / 2, b: y + lh / 2 }, // left
      { l: x - lw / 2, r: x + lw / 2, t: y + GAP, b: y + GAP + lh }, // below
      { l: x - lw / 2, r: x + lw / 2, t: y - GAP - lh, b: y - GAP }, // above
    ];
    const fits = (s) => s.l >= 0 && s.r <= w && s.t >= 0 && !taken.some((o) => o.of !== p && hit(s, o));
    let pick = spots.findIndex(fits);
    if (pick < 0) pick = p.x > 85 ? 1 : 0; // nowhere is clear: fall back to the old rule
    NAME_SIDES.forEach((side, i) => side && p.dot.classList.toggle(side, i === pick));
    taken.push({ ...spots[pick], of: null });
  }
}

// Puts every star where it really is at moment "t".
//
// This runs on every frame of the opening spin and of a swipe, so it is
// kept cheap while the sky is moving ("spinning"):
//  - dots are moved with "translate" in pixels, which the browser can do
//    without laying the page out again (left/top made it redo the layout
//    for every star, every frame);
//  - in the light theme the stars can't be seen, so nothing is written;
//  - planet names and constellation lines are hidden, then fitted once
//    and faded back in when the sky has stood still for a moment.
// "settled" is that catch-up call.
const STARS_SETTLE_MS = 160; // how long the sky must stand still before names and lines come back
const DOTS_BY_TRANSLATE = typeof CSS !== "undefined" && CSS.supports && CSS.supports("translate", "1px 1px");
function placeStars(scene, t, settled) {
  const box = scene.querySelector(".horizon__stars");
  if (!box) return;
  if (!box.stars) {
    const small = scene.closest(".page-head");
    makeStars(box, small ? 2 : 4.5, !small);
    // The dots sit at pixel spots, so a new window size needs a new placing
    window.addEventListener("resize", () => {
      box.w = 0;
      if (box.lastT) placeStars(scene, box.lastT, true);
    });
  }
  box.lastT = t;
  const moving = spinning && !settled;
  const dark = document.documentElement.dataset.theme === "dark";
  const write = !moving || dark; // nobody can see them move in daylight
  if (write && !box.w) { box.w = box.clientWidth; box.h = box.clientHeight; }
  const w = box.w, h = box.h;
  const n = t.getTime() / 86400000 - 10957.5;
  const lst = ((18.697374558 + 24.06570982441908 * n) * 15 + YXE.lon) * D2R; // which way the sky faces now
  const la = YXE.lat * D2R;
  // Puts one dot at the spot ra/dec (degrees) on the sky's map, or hides it.
  const place = (entry, raDeg, decDeg) => {
    const ra = raDeg * D2R, dec = decDeg * D2R, ha = lst - ra;
    const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) * R2D;
    // Compass direction: 90 = east, 180 = south, 270 = west
    let az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.cos(la) * Math.sin(dec) - Math.sin(la) * Math.cos(dec) * Math.cos(ha)) * R2D;
    az = (az + 360) % 360;
    const across = skyX(az);
    entry.up = !(alt < 2 || across < 0 || across > 1);
    if (entry.up) {
      entry.x = across * 100;
      entry.y = (1 - Math.min(alt, STAR_TOP_ALT) / STAR_TOP_ALT) * 100;
    }
    if (!write) return;
    if (entry.shown !== entry.up) { // below the horizon, or behind us
      entry.shown = entry.up;
      entry.dot.hidden = !entry.up;
    }
    if (!entry.up) return;
    if (DOTS_BY_TRANSLATE && w) {
      entry.dot.style.translate = `${((entry.x / 100) * w).toFixed(1)}px ${((entry.y / 100) * h).toFixed(1)}px`;
    } else {
      entry.dot.style.left = `${entry.x.toFixed(2)}%`;
      entry.dot.style.top = `${entry.y.toFixed(2)}%`;
    }
  };
  for (const entry of box.stars) place(entry, entry.star[0], entry.star[1]);
  for (const entry of box.planets) place(entry, ...planetRaDec(entry.planet.orbit, t));
  clearTimeout(box.settle);
  if (moving) {
    box.classList.add("horizon__stars--moving");
    box.settle = setTimeout(() => placeStars(scene, box.lastT, true), STARS_SETTLE_MS);
    return;
  }
  placePlanetNames(box);
  for (const { a, b, line } of box.lines) {
    const show = a && b && a.up && b.up;
    line.style.display = show ? "" : "none";
    if (!show) continue;
    line.setAttribute("x1", a.x.toFixed(2));
    line.setAttribute("y1", a.y.toFixed(2));
    line.setAttribute("x2", b.x.toFixed(2));
    line.setAttribute("y2", b.y.toFixed(2));
  }
  box.classList.remove("horizon__stars--moving");
}

/* ---------- The space station ----------
   The International Space Station, where it really is. Its orbit comes
   from CelesTrak (the station's latest "orbital elements", fetched at
   most every ISS_MS and kept on the phone); everything else is worked
   out here. SGP4 is the standard way to turn those elements into a
   position, written out below in its near-Earth form (the station is
   low, so the deep-space parts aren't needed). It's checked against the
   satellite.js library to within a kilometre.

   You can only see the station when it's lit by the sun but the ground
   under it is dark: after dusk or before dawn (sun 6° below the horizon
   or more). So the dot only shows then, and only above the horizon in
   the direction the sky strip faces. ?critter=iss shows a pretend pass
   any time. */
const ISS_KEY = "kelbo.iss";
const ISS_MS = 6 * 3600000; // CelesTrak asks for no more than one fetch every 2 hours
const ISS_URL = "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=json";
const ISS_STALE_MS = 4 * 86400000; // elements older (or newer) than this are too far off to use
const ISS_DARK_SUN = -6; // the sun must be this far below the horizon to see it
const ISS_SHOW_ALT = 2; // degrees: lower than this it's lost in the haze, like the stars
const ISS_PASS_ALT = 10; // degrees: a pass counts from this height
const ISS_WEEK_ALT = 25; // degrees: passes that climb at least this high make Sky this week
let issOrbit = null; // the ready-to-run orbit, once it's loaded
let issLoading = null;


// The station as seen from here at moment "t": its height in the sky
// (alt) and compass direction (az, 180 = south) in degrees, how far away
// and how high up it is (km), and whether sunlight is on it. null with no
// usable orbit.
function issLook(t) {
  if (!issOrbit || Math.abs(t - issOrbit.epoch) > ISS_STALE_MS) return null;
  const p = sgp4At(issOrbit, t);
  if (!p) return null;
  // Turn the frame with the Earth (sidereal time), so x/y/z are fixed to the ground
  const n = t.getTime() / 86400000 - 10957.5;
  const gmst = ((18.697374558 + 24.06570982441908 * n) * 15) * D2R;
  const cg = Math.cos(gmst), sg = Math.sin(gmst);
  const gx = cg * p[0] + sg * p[1], gy = -sg * p[0] + cg * p[1], gz = p[2];
  // Where we're standing, on the real (slightly squashed) Earth
  const lat = YXE.lat * D2R, lon = YXE.lon * D2R;
  const f = 1 / 298.257223563, e2 = f * (2 - f), a = 6378.137, h = (YXE.elev || 0) / 1000;
  const N = a / Math.sqrt(1 - e2 * Math.sin(lat) ** 2);
  const ox = (N + h) * Math.cos(lat) * Math.cos(lon), oy = (N + h) * Math.cos(lat) * Math.sin(lon);
  const oz = (N * (1 - e2) + h) * Math.sin(lat);
  const rx = gx - ox, ry = gy - oy, rz = gz - oz;
  const range = Math.hypot(rx, ry, rz);
  const south = Math.sin(lat) * Math.cos(lon) * rx + Math.sin(lat) * Math.sin(lon) * ry - Math.cos(lat) * rz;
  const east = -Math.sin(lon) * rx + Math.cos(lon) * ry;
  const up = Math.cos(lat) * Math.cos(lon) * rx + Math.cos(lat) * Math.sin(lon) * ry + Math.sin(lat) * rz;
  const alt = Math.asin(up / range) * R2D;
  const az = (Math.atan2(east, -south) * R2D + 360) % 360;
  // In the Earth's shadow? (a cylinder behind the Earth, away from the sun)
  const { ra, dec } = sunPosition(t);
  const sx = Math.cos(dec) * Math.cos(ra), sy = Math.cos(dec) * Math.sin(ra), sz = Math.sin(dec);
  const along = p[0] * sx + p[1] * sy + p[2] * sz;
  const r2 = p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
  const sunlit = along > 0 || Math.sqrt(Math.max(0, r2 - along * along)) > 6371;
  return { alt, az, range, height: Math.sqrt(r2) - 6371, sunlit };
}

// Can it be seen right now? Up, lit by the sun, and the sky dark enough.
function issSeen(look, t) {
  return Boolean(look && look.alt >= ISS_SHOW_ALT && look.sunlit && sunAltitude(t) <= ISS_DARK_SUN);
}

// Fetches the orbit once (kept on the phone for ISS_MS). Never throws.
function loadIss() {
  if (!issLoading) {
    issLoading = cachedFetch(ISS_KEY, ISS_MS, ISS_URL, (list) => {
      const e = Array.isArray(list) ? list[0] : list;
      const keep = ["EPOCH", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION", "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY", "BSTAR"];
      return Object.fromEntries(keep.map((k) => [k, e && e[k]]));
    })
      .then((elements) => loadExtras().then(() => { issOrbit = sgp4Init(elements); })) // sgp4Init is in extras.js
      .catch(() => { issOrbit = null; });
  }
  return issLoading;
}

// The pretend pass for ?critter=iss: low in the west-southwest, up
// through the south, down in the east-southeast, every 40 seconds (it
// stays put mid-pass with "reduce motion").
function issPreview() {
  const s = REDUCE_MOTION ? 0.5 : ((Date.now() / 1000) % 40) / 40;
  return { alt: 8 + 50 * Math.sin(Math.PI * s), az: 245 - 130 * s, range: 700, height: 420, sunlit: true, preview: true };
}

// Puts the station's dot where it is at moment "t" (from placeSun), or
// hides it. While it's crossing the live sky, it re-places itself every
// second (every 5 with "reduce motion", without gliding) until it's gone.
function placeIss(scene, t) {
  if (!scene.iss) {
    const box = el("div", "horizon__iss");
    const dot = el("b", "iss");
    if (!scene.closest(".page-head")) dot.append(el("span", "", "ISS")); // named on the big home sky
    box.append(dot);
    (scene.querySelector(".horizon__stars") || scene.firstElementChild).after(box);
    scene.iss = { box, dot, look: null, timer: 0 };
  }
  const it = scene.iss;
  const preview = CRITTER === "iss";
  const look = preview ? issPreview() : issLook(t);
  const across = look ? skyX(look.az) : -1;
  const seen = (preview || issSeen(look, t)) && across >= 0 && across <= 1;
  it.look = seen ? look : null;
  const live = Math.abs(t - Date.now()) < 5000 && !swiping;
  it.dot.classList.toggle("iss--glide", live && !REDUCE_MOTION && !it.dot.hidden);
  it.dot.hidden = !seen;
  if (seen) {
    it.dot.style.left = `${(across * 100).toFixed(2)}%`;
    it.dot.style.top = `${((1 - Math.min(look.alt, STAR_TOP_ALT) / STAR_TOP_ALT) * 100).toFixed(2)}%`;
  }
  clearTimeout(it.timer);
  if (seen && live) it.timer = setTimeout(() => placeIss(scene, new Date()), REDUCE_MOTION ? 5000 : 1000);
}

// Venus by day (see dayVenus): a faint ivory pinprick at its real spot,
// in its own layer because the stars' layer is hidden by day. It only
// shows in the light theme; after dark the planets layer has it.
// ?critter=venus shows it any time, at a made-up spot.
function placeDayVenus(scene, t) {
  if (!scene.dayVenus) {
    const box = el("div", "horizon__day-venus");
    const dot = el("b", "day-venus planet"); // .planet: its name label looks like the night planets'
    if (!scene.closest(".page-head")) dot.append(el("span", "", "Venus"));
    box.append(dot);
    (scene.iss ? scene.iss.box : scene.querySelector(".horizon__stars")).after(box);
    scene.dayVenus = { dot, look: null };
  }
  const look = CRITTER === "venus" ? { alt: 40, az: 150, gap: 35, preview: true } : dayVenus(t);
  const across = look ? skyX(look.az) : -1;
  const seen = Boolean(look) && across >= 0 && across <= 1;
  scene.dayVenus.look = seen ? look : null;
  scene.dayVenus.dot.hidden = !seen;
  if (!seen) return;
  scene.dayVenus.dot.style.left = `${(across * 100).toFixed(2)}%`;
  scene.dayVenus.dot.style.top = `${((1 - Math.min(look.alt, STAR_TOP_ALT) / STAR_TOP_ALT) * 100).toFixed(2)}%`;
  scene.dayVenus.dot.classList.toggle("planet--flip", across > 0.85);
}

// "Space station overhead · look southwest" for the readout while it's up.
function issLine(t) {
  const look = issLook(t);
  return issSeen(look, t) ? `Space station passing over · look ${compassName(look.az)}` : "";
}

// The station's visible passes between start and end (ms): when each
// starts and ends, how high it climbs and which way it goes. Checked
// every 30 seconds.
function issPasses(start, end) {
  const passes = [];
  if (!issOrbit) return passes;
  let pass = null;
  for (let at = start; at <= end; at += 30000) {
    const t = new Date(at);
    const look = issLook(t);
    const ok = look && look.alt >= ISS_PASS_ALT && look.sunlit && sunAltitude(t) <= ISS_DARK_SUN;
    if (ok) {
      if (!pass) pass = { start: at, from: look.az, peak: look.alt };
      pass.end = at;
      pass.to = look.az;
      pass.peak = Math.max(pass.peak, look.alt);
    } else if (pass) {
      passes.push(pass);
      pass = null;
    }
  }
  if (pass) passes.push(pass);
  return passes;
}

/* ---------- The moon ----------
   The real moon over Saskatoon, worked out from the date like the sun (no
   internet): its phase (the shape) and its height in the sky. Like the
   real moon it rises on the left, crosses, and sets on the right on its
   own schedule, so some days it's up in the daytime sky and some nights
   it isn't up at all. */
const MOONRISE_ALT = -0.833; // its top edge touches the horizon (close enough, same as the sun)

// Where the moon is in its month: 0 = new, 0.25 = first quarter (right
// half lit), 0.5 = full, 0.75 = last quarter (left half lit). It's the
// angle between the moon and the sun as seen from Earth, from short
// formulas that are good to a few hours.
function moonPhase(date) {
  const n = date.getTime() / 86400000 - 10957.5; // days since 1 Jan 2000, noon UTC
  const Mm = (134.963 + 13.064993 * n) * D2R; // the moon's mean anomaly
  const moonLon = 218.316 + 13.176396 * n + 6.289 * Math.sin(Mm);
  const g = (357.529 + 0.98560028 * n) * D2R;
  const sunLon = 280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g);
  return ((((moonLon - sunLon) % 360) + 360) % 360) / 360;
}

// How much of the moon is lit, 0 (new) to 1 (full).
function moonLit(phase) {
  return (1 - Math.cos(2 * Math.PI * phase)) / 2;
}

// "Waxing crescent", "Full", ... for the readout under the horizon.
const MOON_NAMES = ["New", "Waxing crescent", "First quarter", "Waxing gibbous", "Full", "Waning gibbous", "Last quarter", "Waning crescent"];
function moonName(phase) {
  return MOON_NAMES[Math.round(phase * 8) % 8];
}

// The lit part of the moon as an SVG path, on a circle of radius 1. It
// runs down the lit edge of the disc, then back up the line between
// light and dark (an ellipse that's thin near the quarters).
// Waxing moons are lit on the right, waning on the left (as seen from
// Saskatoon, and anywhere north of the tropics).
function moonPath(phase) {
  const waxing = phase < 0.5;
  const lit = moonLit(phase);
  const rx = Math.abs(1 - 2 * lit).toFixed(3); // how wide the light/dark line bows
  const outer = waxing ? 1 : 0; // down the right side, or the left
  const bowsRight = lit < 0.5 ? waxing : !waxing; // a crescent bows toward its lit side
  const inner = bowsRight ? 0 : 1;
  return `M0 -1A1 1 0 0 ${outer} 0 1A${rx} 1 0 0 ${inner} 0 -1Z`;
}

// Where the moon is against the stars at moment "date", as seen from the
// middle of the Earth: right ascension and declination (radians), plus
// its parallax (degrees, how much it shifts depending on where on Earth
// you stand; bigger when it's closer). The biggest terms of the moon's
// wobbles, good to about a twentieth of a degree.
function moonRaDec(date) {
  const n = date.getTime() / 86400000 - 10957.5; // days since 1 Jan 2000, noon UTC
  const L = 218.316 + 13.176396 * n; // mean longitude
  const M = (134.963 + 13.064993 * n) * D2R; // mean anomaly
  const F = (93.272 + 13.22935 * n) * D2R; // distance from its node
  const Dm = (297.85 + 12.190749 * n) * D2R; // distance from the sun
  const Ms = (357.529 + 0.98560028 * n) * D2R; // the sun's mean anomaly
  const lon = (L + 6.289 * Math.sin(M) + 1.274 * Math.sin(2 * Dm - M) + 0.658 * Math.sin(2 * Dm)
    + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F)
    + 0.059 * Math.sin(2 * Dm - 2 * M) + 0.057 * Math.sin(2 * Dm - Ms - M) + 0.053 * Math.sin(2 * Dm + M)
    + 0.046 * Math.sin(2 * Dm - Ms) - 0.041 * Math.sin(Ms - M) - 0.035 * Math.sin(Dm)
    - 0.031 * Math.sin(Ms + M)) * D2R;
  const lat = (5.128 * Math.sin(F) + 0.281 * Math.sin(M + F) + 0.278 * Math.sin(M - F)
    + 0.173 * Math.sin(2 * Dm - F) + 0.055 * Math.sin(2 * Dm - M + F) + 0.046 * Math.sin(2 * Dm - M - F)
    + 0.033 * Math.sin(2 * Dm + F) + 0.017 * Math.sin(2 * M + F)) * D2R;
  const parallax = 0.9508 + 0.0518 * Math.cos(M) + 0.0095 * Math.cos(2 * Dm - M)
    + 0.0078 * Math.cos(2 * Dm) + 0.0028 * Math.cos(2 * M);
  const e = (23.439 - 0.00000036 * n) * D2R; // tilt of the Earth
  const ra = Math.atan2(Math.sin(lon) * Math.cos(e) - Math.tan(lat) * Math.sin(e), Math.cos(lon));
  const dec = Math.asin(Math.sin(lat) * Math.cos(e) + Math.cos(lat) * Math.sin(e) * Math.sin(lon));
  return { ra, dec, parallax };
}

// Height of the moon above the horizon, in degrees, as seen from
// Saskatoon: where it is against the stars, then the same sky maths as
// the sun.
function moonAltitude(date) {
  const { ra, dec } = moonRaDec(date);
  const n = date.getTime() / 86400000 - 10957.5;
  const gmst = 18.697374558 + 24.06570982441908 * n; // sidereal time, hours
  const ha = (gmst * 15 + YXE.lon) * D2R - ra;
  const la = YXE.lat * D2R;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) * R2D;
  return alt - 0.95 * Math.cos(alt * D2R); // the moon is close, so it sits a bit lower from the ground
}

// The moon's current stretch above (or below) the horizon: when it last
// crossed the horizon (prev), when it next will (next), whether it's up,
// and how high it gets this time. Found by stepping 10 minutes at a time
// and narrowing to the minute. Kept until "t" leaves the stretch.
let moonSpan = null;
function moonSpanAt(t) {
  const ms = t.getTime();
  if (moonSpan && ms >= moonSpan.prev && ms < moonSpan.next) return moonSpan;
  const STEP = 10 * 60000, LIMIT = 30 * 3600000;
  const isUp = (when) => moonAltitude(new Date(when)) >= MOONRISE_ALT;
  const up = isUp(ms);
  // dir -1 looks back, +1 looks ahead
  function crossing(dir) {
    let same = ms;
    for (let k = STEP; k <= LIMIT; k += STEP) {
      const other = ms + dir * k;
      if (isUp(other) !== up) {
        let a = same, b = other; // narrow it down to the minute
        while (Math.abs(b - a) > 60000) {
          const mid = (a + b) / 2;
          if (isUp(mid) === up) a = mid; else b = mid;
        }
        return b;
      }
      same = other;
    }
    return ms + dir * LIMIT;
  }
  const prev = crossing(-1);
  const next = crossing(1);
  let peak = 0;
  if (up) {
    for (let s2 = prev; s2 <= next; s2 += STEP) peak = Math.max(peak, moonAltitude(new Date(s2)));
  }
  moonSpan = { prev, next, up, peak };
  return moonSpan;
}

// Draws the phase into the moon (only when the shape has changed).
function drawMoon(scene, phase) {
  const moon = scene.querySelector(".horizon__moon");
  if (!moon) return;
  const d = moonPath(phase);
  if (moon.dataset.path === d) return;
  moon.dataset.path = d;
  // The last circle is the Earth's shadow in a lunar eclipse, kept inside
  // the moon's disc (placeEclipse moves it; r="0" hides it otherwise).
  // The first svg is only the glow that breathes, behind the moon itself.
  moon.innerHTML = `<svg class="moon__pulse" viewBox="-1 -1 2 2" aria-hidden="true"><path class="moon__lit" d="${d}"/></svg>`
    + `<svg class="moon__face" viewBox="-1 -1 2 2" aria-hidden="true"><defs><clipPath id="moon-clip"><circle r="1"/></clipPath></defs>`
    + `<circle class="moon__dark" r="1"/><path class="moon__lit" d="${d}"/>`
    + `<circle class="moon__shadow" r="0" clip-path="url(#moon-clip)"/></svg>`;
}

// Draws an eclipse at moment t: the Earth's shadow on the moon, or the
// moon's bite out of the sun (a sky-coloured disc inside the sun).
function placeEclipse(scene, t) {
  const e = visibleEclipse(t);
  const lunar = e && e.kind === "lunar" ? e : null;
  const solar = e && e.kind === "solar" ? e : null;
  const shade = scene.querySelector(".moon__shadow");
  if (shade) {
    shade.setAttribute("cx", lunar ? lunar.x.toFixed(3) : 0);
    shade.setAttribute("cy", lunar ? lunar.y.toFixed(3) : 0);
    shade.setAttribute("r", lunar ? lunar.r.toFixed(3) : 0);
  }
  skyVar(scene, "--eclipse", lunar ? lunar.share.toFixed(3) : 0); // style.css dims the glow
  const sun = scene.querySelector(".horizon__sun");
  if (!sun) return;
  let bite = sun.querySelector(".sun__bite");
  if (solar && !bite) {
    const disc = el("span", "sun__disc");
    bite = el("i", "sun__bite");
    disc.append(bite);
    sun.append(disc);
  }
  if (!bite) return;
  bite.hidden = !solar;
  if (!solar) return;
  bite.style.setProperty("--bx", solar.x.toFixed(3));
  bite.style.setProperty("--by", solar.y.toFixed(3));
  bite.style.setProperty("--br", solar.r.toFixed(3));
}

// Puts the moon where the real moon is at moment "t", the same way as the
// sun: left to right across its time above the horizon, and as high as
// it is compared with its highest point this time round. Below the
// horizon it drifts back under the ground, ready to rise again.
function placeMoon(scene, t) {
  const phase = moonPhase(t);
  drawMoon(scene, phase);
  const span = moonSpanAt(t);
  const alt = moonAltitude(t);
  const f = Math.min(1, Math.max(0, (t - span.prev) / (span.next - span.prev)));
  const x = span.up ? 0.06 + 0.64 * f : 0.70 - 0.64 * f;
  const y = skyHeight(alt, span.peak);
  // "night" runs 0 by day to 1 at night: the moon comes into its own as
  // the sun gets low (from 6 degrees up) and is fully out once the sun
  // is 2 degrees under, then the same in reverse at dawn. So the two
  // share the sky for a little while around sunset and sunrise.
  const night = Math.max(0, Math.min(1, (6 - sunAltitude(t)) / 8));
  // By day the moon is still there when it's up, like the real one, just
  // pale and faint against the bright sky. A thin crescent near the sun
  // all but disappears; from about half lit it's as clear as it gets.
  const day = 0.32 * Math.max(0, Math.min(1, (moonLit(phase) - 0.04) / 0.3));
  const show = day + (1 - day) * night;
  skyVar(scene, "--moon-x", x.toFixed(3));
  skyVar(scene, "--moon-alt", Math.min(1, y).toFixed(3));
  skyVar(scene, "--moon-show", show.toFixed(3));
  skyVar(scene, "--moon-day", (1 - night).toFixed(3)); // style.css: paler, no glow
  skyVar(scene, "--glint-moon", (glint(y) * 0.6 * night).toFixed(3));
}

// How strong the light on the ground is for a sun or moon at height y:
// 0 once it has sunk below the horizon, full just above it.
function glint(y) {
  return Math.max(0, Math.min(1, (y + 0.15) * 6));
}

/* ---------- Shooting stars ----------
   Every so often on a dark night a meteor streaks across the sky. Most
   nights that's one every half a minute or so, from any direction. On
   the nights of the big meteor showers there are many more, and they fly
   out from the shower's real spot in the sky (its "radiant"), just like
   the real ones: the higher that spot is, the more of them. Tap one to
   make a wish. Off for "reduce motion", during the spin and swipes, and
   by day. */
const METEOR_EVERY_S = 30; // a stray meteor on an ordinary night, on average (seconds)

// The yearly meteor showers: name, peak (month, day: the morning after
// the best night), where they fly out of (ra, dec in degrees), how many
// an hour at best under a perfect sky (zhr), and how many days either
// side of the peak they're worth watching (days, the rate halves about
// every "days / 2"). Peak dates shift by a day or so year to year.
const SHOWERS = [
  { name: "Quadrantids", m: 1, d: 4, ra: 230, dec: 49, zhr: 110, days: 2 },
  { name: "Lyrids", m: 4, d: 22, ra: 271, dec: 34, zhr: 18, days: 4 },
  { name: "Eta Aquariids", m: 5, d: 6, ra: 338, dec: -1, zhr: 50, days: 10 },
  { name: "Perseids", m: 8, d: 13, ra: 48, dec: 58, zhr: 100, days: 10 },
  { name: "Draconids", m: 10, d: 8, ra: 262, dec: 54, zhr: 10, days: 2 },
  { name: "Orionids", m: 10, d: 21, ra: 95, dec: 16, zhr: 20, days: 8 },
  { name: "Leonids", m: 11, d: 17, ra: 152, dec: 22, zhr: 15, days: 5 },
  { name: "Geminids", m: 12, d: 14, ra: 112, dec: 33, zhr: 150, days: 6 },
  { name: "Ursids", m: 12, d: 22, ra: 217, dec: 76, zhr: 10, days: 2 },
];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Where a spot on the sky's map (ra, dec in degrees) is from Saskatoon at
// moment t: alt (degrees up) and az (compass, 90 east, 180 south).
function altAz(raDeg, decDeg, t) {
  const n = t.getTime() / 86400000 - 10957.5;
  const ha = ((18.697374558 + 24.06570982441908 * n) * 15 + YXE.lon - raDeg) * D2R;
  const dec = decDeg * D2R, la = YXE.lat * D2R;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)) * R2D;
  const az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.cos(la) * Math.sin(dec) - Math.sin(la) * Math.cos(dec) * Math.cos(ha)) * R2D;
  return { alt, az: (az + 360) % 360 };
}

// The shower going on at moment t, if any: { shower, days } where days
// is how far from the peak (negative = before it). Peaks are at 6 AM
// Saskatoon time on the peak date, the end of the best night.
function showerAt(t) {
  const p = localParts(t);
  let best = null;
  for (const shower of SHOWERS) {
    for (const y of [p.y - 1, p.y, p.y + 1]) { // the Quadrantids straddle New Year
      const days = (t - (zoneMidnight(y, shower.m, shower.d) + 6 * 3600000)) / 86400000; // 6 AM local
      if (Math.abs(days) <= shower.days && (!best || Math.abs(days) < Math.abs(best.days))) best = { shower, days };
    }
  }
  return best;
}

// The night readout's shower line: "Orionids peak tonight" on the night
// itself, "Orionids active · peak Oct 21" in the days around it.
function showerLine(t) {
  const now = showerAt(t);
  if (!now) return "";
  const { shower, days } = now;
  if (days > -1 && days < 0.25) return `${shower.name} peak tonight`;
  if (days >= 0.25 && days < 1) return `${shower.name} peaked last night`;
  return `${shower.name} active · peak ${MONTHS[shower.m - 1]} ${shower.d}`;
}

// How many meteors a second to show at moment t, and the shower (if
// any) they belong to. Stray ones all night; shower ones by how close to
// the peak it is and how high its radiant is.
function meteorRate(t) {
  const rates = [{ rate: 1 / METEOR_EVERY_S, shower: null }];
  const now = showerAt(t);
  if (now) {
    const up = Math.sin(Math.max(0, altAz(now.shower.ra, now.shower.dec, t).alt) * D2R);
    const strength = Math.pow(0.5, Math.abs(now.days) / (now.shower.days / 2));
    rates.push({ rate: (now.shower.zhr * strength * up) / 500, shower: now.shower }); // 100 an hour = one every 5 s
  }
  return rates;
}

const meteorsFlying = []; // recent meteors, for tap-to-wish

function setUpMeteors(scene, timeNow) {
  if (REDUCE_MOTION) return;
  const sky = document.createElement("div");
  sky.className = "horizon__meteors";
  scene.querySelector(".horizon__stars").after(sky);

  function launch(t, shower) {
    const w = sky.clientWidth, h = sky.clientHeight;
    if (!w || !h) return;
    const small = !!scene.closest(".page-head"); // the short page-head skies
    // Start somewhere in the upper part of the sky
    const x = w * (0.08 + 0.84 * Math.random());
    const y = h * (0.06 + 0.5 * Math.random());
    let angle;
    if (shower) {
      // Fly straight away from the radiant, placed like a star (it may be
      // off the strip to the left or right, or above it)
      const { alt, az } = altAz(shower.ra, shower.dec, t);
      const rx = skyX(az) * w;
      const ry = (1 - alt / STAR_TOP_ALT) * h;
      angle = Math.atan2(y - ry, x - rx);
    } else {
      angle = (0.12 + 0.76 * Math.random()) * Math.PI; // any way, as long as it's falling
    }
    const len = (small ? 40 : 70) + Math.random() * (small ? 40 : 80); // the tail
    const travel = len * (1.2 + Math.random());
    const dur = 500 + Math.random() * 500;
    const dx = Math.cos(angle) * travel, dy = Math.sin(angle) * travel;
    const m = document.createElement("i");
    m.className = "meteor";
    m.style.width = `${len}px`;
    m.style.left = `${x - len}px`;
    m.style.top = `${y}px`;
    sky.append(m);
    const turn = `rotate(${angle}rad)`;
    m.animate(
      [
        { transform: `translate(0, 0) ${turn} scaleX(0.2)`, opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { transform: `translate(${dx}px, ${dy}px) ${turn} scaleX(1)`, opacity: 0 },
      ],
      { duration: dur, easing: "cubic-bezier(0.3, 0, 0.7, 1)" }
    ).onfinish = () => m.remove();
    // Remember it for a moment so a tap near its path counts as a wish
    const born = performance.now();
    meteorsFlying.push({ born, dur, x, y, dx, dy, sky });
    while (meteorsFlying.length && born - meteorsFlying[0].born > 3000) meteorsFlying.shift();
  }

  // A burst of n meteors over `over` ms (for the parade), dark or not.
  scene.meteorBurst = (n, over) => {
    for (let i = 0; i < n; i++) setTimeout(() => launch(timeNow(), null), Math.random() * over);
  };

  // Every half second, roll the dice for each kind of meteor.
  setInterval(() => {
    if (document.hidden || spinning) return;
    const t = timeNow();
    // Needs a properly dark sky, the dark theme (so the stars are out) and
    // a break in the clouds
    if (sunAltitude(t) > -8 || document.documentElement.dataset.theme !== "dark") return;
    if (weather && weather.cloud >= 85) return;
    for (const { rate, shower } of meteorRate(t)) {
      if (Math.random() < rate * 0.5) launch(t, shower);
    }
  }, 500);
}

// Did a tap at (px, py) on the page catch a meteor? It counts if it's
// near where one flew in the last moment (a generous target, they're quick).
function caughtMeteor(px, py) {
  const at = performance.now();
  return meteorsFlying.some((m) => {
    if (at - m.born > m.dur + 900) return false;
    const box = m.sky.getBoundingClientRect();
    const ax = box.left + m.x, ay = box.top + m.y;
    // Distance from the tap to the meteor's path
    const len2 = m.dx * m.dx + m.dy * m.dy;
    const k = Math.max(-0.6, Math.min(1, ((px - ax) * m.dx + (py - ay) * m.dy) / len2));
    return Math.hypot(px - (ax + k * m.dx), py - (ay + k * m.dy)) < 48;
  });
}

/* ---------- Tap the sky ----------
   Tapping (or clicking) a star, planet, the moon or the sun shows its
   name and a fact about it in a little label: how long its light took to
   reach us, how far it is, how much of the moon is lit. Catching a
   shooting star makes a wish (counted on this device only). */
const WISHES_KEY = "kelbo.wishes";
// A rare twist on a wish: about one in twelve says it already came true
// and sends up a heart. Preview it every time with ?wish=true.
const WISH_TRUE_CHANCE = 1 / 12;
const WISH_TRUE = new URLSearchParams(location.search).get("wish") === "true";

// One heart shape (in a 16 x 16 box) for every heart in the sky: the Home
// Base window, the rare wish and Valentine's Day all draw this one.
const HEART_PATH = "M8 14.5C2.5 10.2 1 7.6 1 5.2C1 3.1 2.6 1.5 4.6 1.5C6 1.5 7.2 2.2 8 3.4C8.8 2.2 10 1.5 11.4 1.5C13.4 1.5 15 3.1 15 5.2C15 7.6 13.5 10.2 8 14.5Z";

// A small lilac heart that floats up from a spot (x, y on the page) and
// fades away. Not with "reduce motion".
function floatHeart(scene, x, y) {
  if (REDUCE_MOTION || typeof Element.prototype.animate !== "function") return;
  const box = scene.getBoundingClientRect();
  const heart = svgNode("svg", { class: "horizon__heart", viewBox: "0 0 16 16", "aria-hidden": "true" });
  heart.append(svgNode("path", { d: HEART_PATH }));
  heart.style.left = `${(x - box.left - 5).toFixed(1)}px`;
  heart.style.top = `${(y - box.top - 5).toFixed(1)}px`;
  scene.append(heart);
  const sway = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 4);
  heart.animate(
    [{ transform: "translate(0, 0) scale(0.5)", opacity: 0 },
     { transform: `translate(${(sway / 2).toFixed(1)}px, -10px) scale(1)`, opacity: 1, offset: 0.2 },
     { transform: `translate(${sway.toFixed(1)}px, -40px) scale(1.1)`, opacity: 0 }],
    { duration: 1800, easing: "ease-out" }
  ).onfinish = () => heart.remove();
}
// The maple leaf (Kelbo, 17 Dec 2026): the same drawing as the footer's
// "Made in Canada" stamp and each game's studio foot, in a 24 × 24 box.
const LEAF_PATH = "m11.46 24 0.27-5.14a0.57 0.57 0 0 0-0.66-0.58l-5.12 0.9 0.69-1.91a0.39 0.39 0 0 0-0.12-0.43l-5.6-4.54 1.26-0.59a0.39 0.39 0 0 0 0.2-0.47l-1.11-3.41 3.23 0.68a0.39 0.39 0 0 0 0.43-0.23l0.63-1.47 2.52 2.7a0.39 0.39 0 0 0 0.66-0.34l-1.21-6.27 1.95 1.13a0.39 0.39 0 0 0 0.54-0.16l1.98-3.88 1.98 3.88a0.39 0.39 0 0 0 0.54 0.16l1.95-1.13-1.21 6.27a0.39 0.39 0 0 0 0.66 0.34l2.52-2.7 0.63 1.47a0.39 0.39 0 0 0 0.43 0.23l3.23-0.68-1.11 3.41a0.39 0.39 0 0 0 0.2 0.47l1.26 0.59-5.6 4.54a0.39 0.39 0 0 0-0.12 0.43l0.69 1.91-5.12-0.9a0.57 0.57 0 0 0-0.66 0.58l0.27 5.14z";

// A small leaf that floats up from the hidden flag, like floatHeart.
function floatLeaf(scene, x, y) {
  if (REDUCE_MOTION || typeof Element.prototype.animate !== "function") return;
  const box = scene.getBoundingClientRect();
  const leaf = svgNode("svg", { class: "horizon__leaf", viewBox: "0 0 24 24", "aria-hidden": "true" });
  leaf.append(svgNode("path", { d: LEAF_PATH }));
  leaf.style.left = `${(x - box.left - 6).toFixed(1)}px`;
  leaf.style.top = `${(y - box.top - 6).toFixed(1)}px`;
  scene.append(leaf);
  leaf.animate(
    [{ transform: "translate(0, 0) rotate(0deg) scale(0.5)", opacity: 0 },
     { transform: "translate(-3px, -10px) rotate(-12deg) scale(1)", opacity: 1, offset: 0.2 },
     { transform: "translate(5px, -44px) rotate(18deg) scale(1.15)", opacity: 0 }],
    { duration: 2000, easing: "ease-out" }
  ).onfinish = () => leaf.remove();
}

// The hidden leaf is a Longlight Passport badge ("True North" in
// passport/badges.json, rule type "found"). It's kept with the Passport's
// own keys, so the Passport's "Remove all stamps" clears it too.
const LEAF_FOUND_KEY = "kelbo.passport.found"; // ["maple_leaf"]
function leafFound() {
  const found = readJSON(LEAF_FOUND_KEY);
  return Array.isArray(found) && found.includes("maple_leaf");
}
function findLeaf() {
  if (leafFound()) return;
  const found = readJSON(LEAF_FOUND_KEY);
  writeJSON(LEAF_FOUND_KEY, (Array.isArray(found) ? found : []).concat("maple_leaf"));
}
const LIGHT_KM_S = 299792.458;
const AU_KM = 149597870.7;

// The sun's distance today in AU (it's closest in early January).
function sunDistanceAU(t) {
  const g = (357.529 + 0.98560028 * (t.getTime() / 86400000 - 10957.5)) * D2R;
  return 1.00014 - 0.01671 * Math.cos(g) - 0.00014 * Math.cos(2 * g);
}

// A planet's distance from Earth in AU at moment t.
function planetDistanceAU(orbit, t) {
  const T = (t.getTime() / 86400000 - 10957.5) / 36525;
  const [px, py, pz] = orbitXYZ(orbit, T);
  const [ex, ey, ez] = orbitXYZ(EARTH_ORBIT, T);
  return Math.hypot(px - ex, py - ey, pz - ez);
}

// "8m 19s" / "43 min" / "1h 12m" for how long light takes
function lightTime(seconds) {
  if (seconds < 3600) return seconds < 600 ? minsSecs(seconds * 1000) : `${Math.round(seconds / 60)} min`;
  return hoursMins(seconds * 1000);
}

function millionKm(au) {
  return `${Math.round((au * AU_KM) / 1e6).toLocaleString("en-CA")} million km`;
}

// What the label says for a star (by name).
function starFact(name, t) {
  const ly = STAR_LY[name];
  if (!ly) return "";
  if (ly < 150) return `This light left it in ${localParts(t).y - Math.round(ly)}`;
  const years = ly < 1000 ? Math.round(ly / 10) * 10 : Math.round(ly / 100) * 100;
  return `This light left it ${years.toLocaleString("en-CA")} years ago`;
}

// Hides the tap label (when a swipe or hold starts moving the sky).
function hideTip(scene) {
  const tip = scene.querySelector(".horizon__tip");
  if (tip) tip.hidden = true;
}

/* Tapping the sun sends a soft clay lens flare across the sky: a long
   streak through the sun and a few faint rings along a line from the sun
   through the middle of the sky, like light bouncing inside a camera
   lens. It fades out in a second or so. Only while the sun is up, and
   not with "reduce motion". */
function sunFlare(scene, sun, t) {
  if (REDUCE_MOTION || sunAltitude(t) < 0 || typeof Element.prototype.animate !== "function") return;
  const box = scene.getBoundingClientRect();
  const x = sun.x - box.left, y = sun.y - box.top;
  const flare = el("div", "sun-flare");
  flare.setAttribute("aria-hidden", "true");
  const streak = el("i", "sun-flare__streak");
  streak.style.left = `${x}px`;
  streak.style.top = `${y}px`;
  flare.append(streak);
  // Rings along the line from the sun through the middle and beyond
  const mx = box.width / 2, my = box.height * 0.45;
  [[0.55, 0.5], [1.25, 0.3], [1.7, 0.8], [2.2, 0.45]].forEach(([k, size]) => {
    const ring = el("i", "sun-flare__ring");
    const d = sun.r * 2 * size;
    ring.style.width = ring.style.height = `${d.toFixed(1)}px`;
    ring.style.left = `${(x + (mx - x) * k - d / 2).toFixed(1)}px`;
    ring.style.top = `${(y + (my - y) * k - d / 2).toFixed(1)}px`;
    flare.append(ring);
  });
  scene.append(flare);
  streak.animate(
    [{ transform: "translate(-50%, -50%) scaleX(0.1)", opacity: 0 },
     { transform: "translate(-50%, -50%) scaleX(1)", opacity: 0.85, offset: 0.25 },
     { transform: "translate(-50%, -50%) scaleX(1.15)", opacity: 0 }],
    { duration: 1400, easing: "ease-out" }
  );
  flare.querySelectorAll(".sun-flare__ring").forEach((ring, i) => {
    ring.animate(
      [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 0, transform: "scale(1.1)" }],
      { duration: 1300, delay: 60 * i, easing: "ease-out", fill: "backwards" }
    );
  });
  setTimeout(() => flare.remove(), 1700);
}

function setUpSkyTaps(scene, timeNow) {
  const tip = document.createElement("p");
  tip.className = "horizon__tip";
  tip.hidden = true;
  scene.append(tip);
  let hideTimer = 0;

  // Shows the label just above a spot (x, y on the page) that's r big,
  // or just below it if there's no room above. Room is measured inside the
  // hero or page head, because those cut off anything past their edges
  // (a page-head sky is short, so its sun sits right on the bottom edge).
  function show(x, y, r, title, detail) {
    const box = scene.getBoundingClientRect();
    const frame = (scene.closest(".hero, .page-head") || scene).getBoundingClientRect();
    tip.replaceChildren(el("strong", "", title), el("span", "", detail));
    tip.hidden = false;
    const half = tip.offsetWidth / 2;
    const left = Math.max(half, Math.min(box.width - half, x - box.left)); // kept inside the sky's width
    const need = tip.offsetHeight + 10;
    const below = y - r - frame.top < need && frame.bottom - (y + r) >= need;
    tip.classList.toggle("horizon__tip--below", below);
    tip.style.left = `${left}px`;
    tip.style.top = `${y - box.top + (below ? r : -r)}px`;
    tip.classList.remove("is-new");
    void tip.offsetWidth;
    tip.classList.add("is-new");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { tip.hidden = true; }, 4500);
  }

  function wish(x, y) {
    let count = 1;
    try {
      count = (parseInt(localStorage.getItem(WISHES_KEY), 10) || 0) + 1;
      localStorage.setItem(WISHES_KEY, String(count));
    } catch (e) {}
    const badge = WISH_BADGES.find(([n]) => n === count && n > 1);
    if (badge) show(x, y, 0, `Badge: ${badge[1]}`, `${count} wishes on this device`);
    else if (count > 1 && (WISH_TRUE || Math.random() < WISH_TRUE_CHANCE)) {
      // The rare one (never the first wish, never a milestone)
      show(x, y, 0, "Wish granted", "This one already came true");
      floatHeart(scene, x, y);
    } else show(x, y, 0, "Wish made", count === 1 ? "Your first one on this device" : `That's ${count} on this device`);
    showWishes(document.querySelector("[data-wishes]"));
    checkBadges();
  }

  // Everything that could be tapped right now, with where it is on screen.
  function targets(t) {
    const list = [];
    const centre = (node) => {
      const r = node.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
    };
    // A secret, after dark on the home page: the elevator's top window is
    // lit, and tapping it sends up a heart. Listed before the elevator so
    // a tap on the window picks this and not "Grain elevator".
    if (scene.homeLight && document.documentElement.dataset.theme === "dark" && document.querySelector("[data-badges]")
      && scene.elevator.getBoundingClientRect().width) {
      const at = centre(scene.homeLight);
      list.push({
        ...at, r: 10, title: "Home base", detail: "Full HP restored",
        onTap: () => { floatHeart(scene, at.x, at.y); buzz(30); spot("home"); },
      });
    }
    if (scene.elevator && scene.elevator.getBoundingClientRect().width) {
      list.push({ ...centre(scene.elevator), title: "Grain elevator", detail: elevatorFact(t) });
    }
    if (scene.windmill && scene.windmill.getBoundingClientRect().width) {
      list.push({ ...centre(scene.windmill), title: "Windmill", detail: windmillFact() });
    }
    const pumpkin = scene.querySelector(".horizon__pumpkin");
    if (pumpkin && pumpkin.getBoundingClientRect().width) {
      list.push({ ...centre(pumpkin), r: 8, title: "Jack-o'-lantern", detail: "Happy Halloween from Longlight" });
    }
    // The hidden flag at the end of the platform (listed before the
    // depot, and kept small, so it only wins a tap right on it)
    if (scene.flag && scene.flag.getBoundingClientRect().width) {
      const at = centre(scene.flag);
      const before = leafFound();
      list.push({
        ...at, r: 5, title: "True North",
        detail: before ? "Made in Canada" : "Maple leaf found · Passport badge",
        onTap: () => { floatLeaf(scene, at.x, at.y); buzz(30); findLeaf(); },
      });
    }
    if (scene.depot && scene.depot.getBoundingClientRect().width) {
      list.push({ ...centre(scene.depot), title: "Longlight Station", detail: scene.trainRunning ? "A freight train is rolling through" : "A freight train rolls through every few minutes" });
    }
    // The Long Night's lanterns (listed after the buildings, so a tap on
    // the elevator still names the elevator)
    if (scene.lanterns && scene.classList.contains("horizon--long-night")) {
      const day = sunDay(t);
      const back = sunDay(new Date(day.end + 60000)).rise;
      const detail = back ? `Lit for the longest night of the year · sun's back at ${clock(new Date(back))}` : "Lit for the longest night of the year";
      for (const lantern of scene.lanterns.children) {
        list.push({ ...centre(lantern), r: 6, title: "The Long Night", detail });
      }
    }
    const sun = scene.querySelector(".horizon__sun");
    if (sun && sunAltitude(t) > -1) {
      const au = sunDistanceAU(t);
      list.push({ ...centre(sun), title: "The Sun", detail: `Light takes ${lightTime((au * AU_KM) / LIGHT_KM_S)} to get here` });
    }
    const moon = scene.querySelector(".horizon__moon");
    if (moon && moonSpanAt(t).up && parseFloat(skyVarOf(scene, "--moon-show")) > 0.15) {
      const phase = moonPhase(t);
      const span = moonSpanAt(t);
      list.push({ ...centre(moon), title: `${moonName(phase)} moon`, detail: `${Math.round(moonLit(phase) * 100)}% lit · sets ${clock(new Date(span.next))}` });
    }
    if (scene.dayVenus && scene.dayVenus.look && document.documentElement.dataset.theme !== "dark") {
      const v = scene.dayVenus.look;
      list.push({
        ...centre(scene.dayVenus.dot), r: 6, title: "Venus, in daylight",
        detail: v.preview ? "Pretend spot · it really is bright enough to see by day" : `${Math.round(v.gap)}° from the Sun · hide the Sun behind a roof edge, then look here`,
      });
    }
    // Birds and balloons that say what they are (setUpCritters keeps the list)
    for (const c of scene.tapCritters || []) {
      if (c.node.isConnected) list.push({ ...centre(c.node), r: c.r || Math.max(8, centre(c.node).r), title: c.title, detail: typeof c.detail === "function" ? c.detail() : c.detail, onTap: c.onTap });
    }
    if (scene.iss && scene.iss.look) {
      const look = scene.iss.look;
      list.push({
        ...centre(scene.iss.dot), r: 7, title: "International Space Station",
        detail: look.preview
          ? "Pretend pass · 420 km up · 28,000 km/h"
          : `${Math.round(look.height)} km up, ${Math.round(look.range).toLocaleString()} km away · 28,000 km/h`,
      });
    }
    const box = scene.querySelector(".horizon__stars");
    if (box && box.stars && document.documentElement.dataset.theme === "dark") {
      for (const p of box.planets) {
        if (!p.up) continue;
        const au = planetDistanceAU(p.planet.orbit, t);
        list.push({ ...centre(p.dot), r: 6, title: p.planet.name, detail: `${millionKm(au)} · light takes ${lightTime((au * AU_KM) / LIGHT_KM_S)}` });
      }
      for (const s of box.stars) {
        if (!s.up) continue;
        const fact = starFact(s.star[3], t);
        list.push({ ...centre(s.dot), r: 3, title: s.star[3], detail: fact });
      }
    }
    return list;
  }

  // Tapping a cloud puffs it apart: it breaks into round puffs that
  // drift off and fade, and the cloud starts over from the left edge a
  // while later. By day only (clouds are barely there at night), and
  // not with "reduce motion".
  function puffCloud(px, py) {
    if (REDUCE_MOTION || !scene.clouds || document.documentElement.dataset.theme === "dark") return false;
    const hit = Array.from(scene.clouds.querySelectorAll(".cloud")).find((c) => {
      const r = c.getBoundingClientRect();
      // a little extra all round, and above for the bumps on top
      return px >= r.left - 6 && px <= r.right + 6 && py >= r.top - r.height * 0.8 && py <= r.bottom + 6;
    });
    if (!hit) return false;
    const r = hit.getBoundingClientRect();
    const layer = scene.clouds.getBoundingClientRect();
    for (let i = 0; i < 5; i++) {
      const puff = el("i", "cloud-puff");
      const size = r.height * (0.7 + Math.random() * 0.5);
      puff.style.width = puff.style.height = `${size.toFixed(1)}px`;
      puff.style.left = `${(r.left - layer.left + ((i + 0.5) / 5) * r.width - size / 2).toFixed(1)}px`;
      puff.style.top = `${(r.top - layer.top + r.height / 2 - size / 2 - (i % 2) * r.height * 0.35).toFixed(1)}px`;
      scene.clouds.append(puff);
      const dx = ((i + 0.5) / 5 - 0.5) * r.width * 1.3 + (Math.random() - 0.5) * 20;
      const dy = -r.height * (0.2 + Math.random() * 0.9);
      puff.animate(
        [{ transform: "translate(0, 0) scale(1)", opacity: 1 }, { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${(1.2 + Math.random() * 0.5).toFixed(2)})`, opacity: 0 }],
        { duration: 1300 + Math.random() * 700, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)" }
      ).onfinish = () => puff.remove();
    }
    // Start the cloud's drift over, from just off the left edge
    hit.style.animationName = "none";
    void hit.offsetWidth;
    hit.style.animationDelay = "0s";
    hit.style.animationName = "";
    return true;
  }

  scene.addEventListener("click", (e) => {
    if (performance.now() - lastSkyDrag < 400) return; // the end of a swipe or hold
    const t = timeNow();
    if (caughtMeteor(e.clientX, e.clientY)) return wish(e.clientX, e.clientY);
    // The nearest thing within reach of the finger (planets and the
    // sun and moon win ties, so they're easy to hit among the stars)
    let best = null, bestGap = 26;
    for (const item of targets(t)) {
      const gap = Math.max(0, Math.hypot(e.clientX - item.x, e.clientY - item.y) - item.r);
      if (gap < bestGap) { best = item; bestGap = gap; }
    }
    // In a thunderstorm, tapping the sky calls down a bolt of lightning
    // where you tapped, and a moment later the thunder: the gap between
    // the two says how far away it was (3 seconds for every kilometre).
    if (bestGap > 0 && scene.classList.contains("horizon--storm") && !REDUCE_MOTION) {
      tip.hidden = true;
      const gap = 1 + Math.floor(Math.random() * 6);
      strike(scene, e.clientX);
      const x = e.clientX, y = e.clientY;
      setTimeout(() => {
        buzz([90, 40, 160, 60, 80]);
        show(x, y, 0, "Boom", `Thunder ${gap} s after the flash: about ${(gap / 3).toFixed(1)} km away`);
      }, gap * 1000);
      return;
    }
    // A tap right on the sun or moon still names it, even behind a cloud
    if (bestGap > 0 && puffCloud(e.clientX, e.clientY)) {
      tip.hidden = true;
      return;
    }
    // Seven quick taps on the sun start the secret parade
    if (best && best.title === "The Sun") {
      sunFlare(scene, best, t);
      const at = performance.now();
      sunTaps = sunTaps.filter((s) => at - s < 5000).concat(at);
      if (sunTaps.length >= PARADE_TAPS) {
        sunTaps = [];
        return startParade(scene, (title, detail) => show(best.x, best.y, best.r, title, detail));
      }
      if (sunTaps.length >= 4) return show(best.x, best.y, best.r, "The Sun", `Keep going… ${PARADE_TAPS - sunTaps.length} more`);
    }
    if (best && best.onTap) best.onTap(); // the train and the stock car count toward badges
    if (best) show(best.x, best.y, best.r, best.title, best.detail);
    else tip.hidden = true;
  });

  // Typing "longlight" anywhere on the page (not in a form) starts it too
  let typed = "";
  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, textarea, select, [contenteditable]")) return;
    if (e.key.length !== 1) return;
    typed = (typed + e.key.toLowerCase()).slice(-9);
    if (typed === "longlight") {
      typed = "";
      const box = scene.getBoundingClientRect();
      startParade(scene, (title, detail) => show(box.left + box.width / 2, box.top + box.height * 0.4, 0, title, detail));
    }
  });
}

/* ---------- The secret parade ----------
   Tap the sun seven times in a row (or type "longlight" on a keyboard)
   and everything comes out at once: geese, a jet, the train, a hawk, a
   kite, pelicans, a balloon, snow buntings, bats, tumbleweeds, leaves,
   shooting stars, the northern lights and fireworks. It earns the hidden Parade marshal badge. */
const PARADE_TAPS = 7;
const PARADE_KEY = "kelbo.parade";
let sunTaps = [];

function startParade(scene, say) {
  writeJSON(PARADE_KEY, Date.now());
  if (!scene.parade) {
    // No critters with "reduce motion": the badge still counts
    say("Parade!", "It's off while your phone asks for less motion, but the badge is yours");
  } else {
    say("Parade!", "Everything in the sky, all at once");
    scene.parade();
  }
  checkBadges();
}

// A short buzz on phones that can (Android; iPhones don't let websites
// vibrate). Only after the visitor has tapped the page, which phones require.
function buzz(pattern) {
  if (!navigator.vibrate || REDUCE_MOTION) return;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate(pattern);
  } catch (e) {}
}

// A bolt of lightning from the clouds down to the horizon at page x
// (anywhere across the sky if x is missing), with the sky flash.
function strike(scene, x) {
  const layer = scene.bolts;
  if (!layer) return;
  const box = layer.getBoundingClientRect();
  const w = box.width, h = scene.querySelector(".horizon__stars").clientHeight;
  if (!w || !h) return;
  const bx = x == null ? w * (0.1 + Math.random() * 0.8) : x - box.left;
  // A jagged path from the top of the sky to the ground, with one fork
  let px = bx + (Math.random() - 0.5) * 40, py = 0;
  let d = `M${px.toFixed(1)} 0`, fork = "";
  const steps = 9;
  for (let i = 1; i <= steps; i++) {
    px += (Math.random() - 0.5) * 22;
    py = (h * i) / steps;
    if (i === steps) px = bx;
    d += `L${px.toFixed(1)} ${py.toFixed(1)}`;
    if (i === 3) fork = `M${px.toFixed(1)} ${py.toFixed(1)}l${((Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 16)).toFixed(1)} ${(h * 0.18).toFixed(1)}l${((Math.random() - 0.5) * 12).toFixed(1)} ${(h * 0.12).toFixed(1)}`;
  }
  const svg = svgNode("svg", { class: "bolt", viewBox: `0 0 ${w.toFixed(0)} ${h.toFixed(0)}`, width: w.toFixed(0), height: h.toFixed(0) });
  svg.append(svgNode("path", { d: d + fork }));
  layer.append(svg);
  svg.animate([{ opacity: 1 }, { opacity: 0.2, offset: 0.25 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: 650, easing: "ease-out" })
    .onfinish = () => svg.remove();
  scene.classList.remove("horizon--flash");
  void scene.offsetWidth;
  scene.classList.add("horizon--flash");
  buzz(40);
}

/* ---------- Real weather and the northern lights ----------
   The only parts of the sky that use the internet, all free with no
   key: Open-Meteo for Saskatoon's weather right now (clouds drift past,
   rain or snow falls, lightning in a thunderstorm, fog low down, snow
   on the ground while there's real snow lying), and NOAA's space
   weather feed for the northern lights (soft lilac curtains at the top
   of the night sky when they're likely this far south). Each is checked
   at most every 15 or 20 minutes and kept on the phone in between. If
   any can't be reached the sky just carries on without it.
   Open-Meteo's free air quality feed adds the smoke in the air (for a
   smoky red sun), and the weather also brings high cloud, wind,
   dampness and recent rain for the day sky below (sun dogs, rainbows,
   heat shimmer, contrails, leaves in the wind, a hawk or a kite).
   Winter ground: frost glitter on the snow on a clear, bitter morning,
   and snow blowing along the ground on a windy day.
   Preview with ?weather=clear|cloudy|overcast|rain|snow|storm|fog,
   ?weather=sundogs|smoke|rainbow|hot|windy|frost|drift and ?kp=6 (any
   number 0..9). Frost wants a morning time too: &at=2026-12-15T09:30 */
const WEATHER_KEY = "kelbo.weather";
const WEATHER_MS = 15 * 60000;
const KP_KEY = "kelbo.kp";
const KP_MS = 20 * 60000;
const AIR_KEY = "kelbo.air";
let weather = null; // { code, cloud, temp, snow, high, wind, windFrom, damp, wet } once known
let kp = null; // the latest Kp index (0..9) once known
let pm25 = null; // smoke and dust in the air (PM2.5, µg/m³) once known

// What Open-Meteo's weather codes mean, in words for the readout
const WEATHER_WORDS = {
  0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Freezing fog",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
  61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain",
  71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains", 80: "Rain showers",
  81: "Rain showers", 82: "Heavy showers", 85: "Snow showers", 86: "Heavy snow showers",
  95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm",
};

// Made-up weather for ?weather= previews: [code, cloud cover %, snow on
// the ground, and anything else to set: temp (°C), high (high cloud %),
// wind (km/h), windFrom (degrees, 270 = from the west), damp (humidity
// %), wet (rain in the last couple of hours) or pm (smoke, PM2.5)]
const WEATHER_PREVIEWS = {
  clear: [0, 0, false], cloudy: [2, 55, false], overcast: [3, 100, false], rain: [63, 100, false],
  snow: [73, 100, true], storm: [95, 100, false], fog: [45, 100, false],
  sundogs: [1, 30, true, { temp: -24, high: 40, damp: 80 }], smoke: [0, 5, false, { temp: 24, pm: 120 }],
  rainbow: [2, 45, false, { temp: 17, wet: true }], hot: [0, 5, false, { temp: 33, damp: 30 }],
  windy: [1, 25, false, { temp: 16, wind: 38, windFrom: 290 }],
  frost: [0, 5, true, { temp: -22 }], drift: [1, 25, true, { temp: -12, wind: 42, windFrom: 290 }],
  calm: [0, 5, false, { temp: 18, wind: 0, windFrom: 290 }],
  pillar: [0, 10, true, { temp: -27, high: 15, damp: 80 }], warm: [1, 10, false, { temp: 26, wind: 8, windFrom: 290 }],
};

// The ?weather= preview asked for, or null
function weatherPreview() {
  const name = new URLSearchParams(location.search).get("weather");
  return Object.prototype.hasOwnProperty.call(WEATHER_PREVIEWS, name) ? WEATHER_PREVIEWS[name] : null;
}

// "rain", "snow", "storm", "fog" or "" for a weather code
function weatherKind(code) {
  if (code >= 95) return "storm";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if (code === 45 || code === 48) return "fog";
  return "";
}

/* ---------- The sky feed ----------
   Saskatoon's sky data (weather, smoke, aurora, the cloud forecast, weather
   alerts, the space station's orbit) comes from Longlight's own sky feed,
   a Cloudflare Worker (.github/worker/sky.js) that asks each source for
   everyone, so a visitor's phone makes one request instead of six and
   their address isn't sent to six other sites. Each part of its answer is
   the source's own JSON, read by the same "pick" as before. If the feed
   can't be reached, or a part is missing, the page asks that source itself.
   Only for Saskatoon: "See your sky" spots ask the sources directly. */
const SKY_FEED_URL = "https://sky.longlight.games/v1/saskatoon";
const SKY_FEED_MS = 5 * 60000; // how long one answer is shared (the feed's own browser cache time)
let skyFeedLoad = null; // one request, shared by every part
let skyFeedAt = 0; // when it was made

// Which part of the feed holds this source's answer, or null
function skyFeedPart(url) {
  if (!YXE.home) return null;
  const u = String(url);
  if (u.startsWith("https://api.open-meteo.com/")) return /[?&]current=/.test(u) ? "weather" : /[?&]hourly=cloud_cover/.test(u) ? "clouds" : null;
  if (u.startsWith("https://air-quality-api.open-meteo.com/")) return "air";
  if (u.includes("planetary_k_index_1m.json")) return "kp";
  if (u.includes("noaa-planetary-k-index-forecast.json")) return "kpCast";
  if (u.startsWith("https://api.weather.gc.ca/collections/weather-alerts/")) return "alerts";
  if (u.startsWith("https://celestrak.org/")) return "iss";
  return null;
}

// Runs "check" every so often while the page is in view, and when the
// visitor comes back to it (what was fetched lately is kept, so coming
// back a moment later asks nobody).
function whileShown(check, every) {
  const look = () => { if (!document.hidden) check(); };
  setInterval(look, every);
  document.addEventListener("visibilitychange", look);
}

// The feed's part, or undefined when it isn't there (never throws)
async function fromSkyFeed(part) {
  // A page can stay open for hours, so an old answer is asked for again
  const age = Date.now() - skyFeedAt;
  if (!skyFeedLoad || !(age >= 0 && age < SKY_FEED_MS)) {
    skyFeedAt = Date.now();
    skyFeedLoad = fetch(SKY_FEED_URL)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
  }
  const feed = await skyFeedLoad;
  return feed && feed[part] != null ? feed[part] : undefined;
}

// Fetches JSON, keeping what "pick" takes from it on the phone for maxAge
// so every page and refresh doesn't ask again.
async function cachedFetch(key, maxAge, url, pick) {
  try {
    const kept = JSON.parse(localStorage.getItem(key));
    // Saved while the phone's clock was ahead: doesn't count as fresh
    if (kept && kept.at <= Date.now() && Date.now() - kept.at < maxAge) return kept.data;
  } catch (e) {}
  let data;
  let got = false;
  const part = skyFeedPart(url);
  const fed = part ? await fromSkyFeed(part) : undefined;
  if (fed !== undefined) {
    try {
      data = pick(fed);
      got = true;
    } catch (e) {} // not the shape expected: ask the source instead
  }
  if (!got) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}`);
    data = pick(await res.json());
  }
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  } catch (e) {}
  return data;
}

function loadWeather() {
  const preview = weatherPreview();
  if (preview) {
    const more = preview[3] || {};
    weather = Object.assign({ code: preview[0], cloud: preview[1], snow: preview[2], temp: null, wet: false }, more);
    pm25 = Number.isFinite(more.pm) ? more.pm : null;
    return Promise.resolve();
  }
  if (new URLSearchParams(location.search).has("at")) return Promise.resolve(); // a preview of another time: today's weather wouldn't fit
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${YXE.lat}&longitude=${YXE.lon}`
    + "&current=temperature_2m,weather_code,cloud_cover,cloud_cover_high,snow_depth,wind_speed_10m,"
    + "wind_direction_10m,relative_humidity_2m,precipitation&hourly=precipitation&past_hours=2&forecast_hours=1";
  return cachedFetch(`${WEATHER_KEY}:${YXE.lat},${YXE.lon}`, WEATHER_MS, url, (d) => ({
    code: d.current.weather_code,
    cloud: d.current.cloud_cover,
    temp: d.current.temperature_2m,
    snow: d.current.snow_depth > 0,
    high: d.current.cloud_cover_high,
    wind: d.current.wind_speed_10m,
    windFrom: d.current.wind_direction_10m,
    damp: d.current.relative_humidity_2m,
    // Any rain in the last couple of hours (for rainbows)
    wet: d.current.precipitation > 0 || ((d.hourly && d.hourly.precipitation) || []).some((mm) => mm > 0),
  }))
    .then((w) => { weather = w; })
    .catch(() => {});
}

// The smoke in the air: PM2.5, the fine particles that wildfire smoke is
// mostly made of. Clean prairie air is under 10; a smoky day is 30 to
// well over 100.
function loadAir() {
  if (weatherPreview() || new URLSearchParams(location.search).has("at")) return Promise.resolve(); // previews bring their own
  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${YXE.lat}&longitude=${YXE.lon}&current=pm2_5`;
  return cachedFetch(`${AIR_KEY}:${YXE.lat},${YXE.lon}`, WEATHER_MS, url, (d) => d.current.pm2_5)
    .then((pm) => { pm25 = Number.isFinite(pm) ? pm : null; })
    .catch(() => {});
}

function loadKp() {
  const q = new URLSearchParams(location.search);
  if (q.has("kp")) {
    kp = parseFloat(q.get("kp")) || 0;
    return Promise.resolve();
  }
  if (q.has("at")) return Promise.resolve();
  return cachedFetch(KP_KEY, KP_MS, "https://services.swpc.noaa.gov/json/planetary_k_index_1m.json", (list) => {
    // The feed restarts at 0 for the first minutes of each 3-hour block,
    // so take the highest reading of the last half hour.
    const recent = list.slice(-30).map((row) => row.estimated_kp).filter(Number.isFinite);
    return recent.length ? Math.max(...recent) : null;
  })
    .then((k) => { kp = k; })
    .catch(() => {});
}

/* ---------- Forecasts for Sky this week, and weather warnings ----------
   Three more free calls with no key, each kept on the phone between
   checks and skipped quietly if they can't be reached:
   - NOAA's 3-day aurora forecast (Kp in 3-hour blocks), so Sky this
     week can say which nights the northern lights might reach here.
   - Open-Meteo's hourly cloud forecast for the week, so each thing to
     look at in Sky this week says whether the sky should be clear.
   - Environment Canada's weather alerts (blizzard, extreme cold, fog...)
     for the spot under the sky, shown as a pill on the home sky that
     opens their forecast page. Their feed covers Canada only.
   Previews: ?kpcast=5 (every block), ?clouds=10 (every hour, 0..100),
   ?alert=warning|watch|advisory. They work with ?at= too; without a
   preview, ?at= skips these, since today's forecast wouldn't fit. */
const KP_CAST_KEY = "kelbo.kpCast";
const KP_CAST_MS = 3 * 3600000;
const CLOUDS_KEY = "kelbo.clouds";
const CLOUDS_MS = 60 * 60000;
const ALERTS_KEY = "kelbo.alerts";
const ALERTS_MS = 15 * 60000;
const BLOCK_MS = 3 * 3600000; // NOAA's Kp blocks are 3 hours long
let kpCast = null; // [[block start ms, Kp], ...] for blocks still to come
let cloudCast = null; // { start: ms of the first hour, cover: [cloud %, one per hour] }
let alerts = null; // [{ name, type, ends, expires }], most serious first

function loadKpCast() {
  const q = new URLSearchParams(location.search);
  if (q.has("kpcast")) {
    const k = parseFloat(q.get("kpcast")) || 0;
    const first = Math.floor(now().getTime() / BLOCK_MS) * BLOCK_MS;
    kpCast = Array.from({ length: 24 }, (_, i) => [first + i * BLOCK_MS, k]);
    return Promise.resolve();
  }
  if (q.has("at")) return Promise.resolve();
  return cachedFetch(KP_CAST_KEY, KP_CAST_MS, "https://services.swpc.noaa.gov/products/noaa-planetary-k-index-forecast.json", (list) =>
    // Keep the blocks NOAA hasn't measured yet ("estimated" or "predicted").
    // Its times are UTC without the Z.
    list.filter((row) => row.observed !== "observed" && Number.isFinite(row.kp))
      .map((row) => [Date.parse(`${row.time_tag}Z`), row.kp]))
    .then((list) => { kpCast = list; })
    .catch(() => {});
}

function loadClouds() {
  const q = new URLSearchParams(location.search);
  if (q.has("clouds")) {
    const cover = Math.min(100, Math.max(0, parseFloat(q.get("clouds")) || 0));
    cloudCast = { start: now().getTime() - 2 * 86400000, cover: Array(10 * 24).fill(cover) };
    return Promise.resolve();
  }
  if (q.has("at")) return Promise.resolve();
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${YXE.lat}&longitude=${YXE.lon}`
    + "&hourly=cloud_cover&forecast_days=8&timeformat=unixtime&timezone=GMT";
  return cachedFetch(`${CLOUDS_KEY}:${YXE.lat},${YXE.lon}`, CLOUDS_MS, url, (d) => ({
    start: d.hourly.time[0] * 1000, // the hours come one apart, so only the first time is kept
    cover: d.hourly.cloud_cover,
  }))
    .then((c) => { cloudCast = c; })
    .catch(() => {});
}

// Forecast cloud cover (%) for the hour nearest ms, or null if unknown.
function cloudAt(ms) {
  if (!cloudCast) return null;
  const c = cloudCast.cover[Math.round((ms - cloudCast.start) / 3600000)];
  return Number.isFinite(c) ? c : null;
}

// Made-up alerts for ?alert= previews
const ALERT_PREVIEWS = {
  warning: { name: "Blizzard warning", type: "warning" },
  watch: { name: "Winter storm watch", type: "watch" },
  advisory: { name: "Fog advisory", type: "advisory" },
};

function loadAlerts() {
  const q = new URLSearchParams(location.search);
  if (q.has("alert")) {
    const made = ALERT_PREVIEWS[q.get("alert")];
    const t = now().getTime();
    alerts = made ? [{ ...made, ends: t + 9 * 3600000, expires: t + 9 * 3600000 }] : [];
    return Promise.resolve();
  }
  if (q.has("at")) return Promise.resolve();
  // A small box around the spot; any alert area touching it counts
  const box = [YXE.lon - 0.03, YXE.lat - 0.02, YXE.lon + 0.03, YXE.lat + 0.02].map((n) => n.toFixed(3)).join(",");
  const url = `https://api.weather.gc.ca/collections/weather-alerts/items?f=json&lang=en&skipGeometry=true&limit=20&bbox=${box}`;
  const rank = { warning: 0, watch: 1, advisory: 2, statement: 3 };
  return cachedFetch(`${ALERTS_KEY}:${YXE.lat},${YXE.lon}`, ALERTS_MS, url, (d) => {
    const seen = new Set();
    return (d.features || []).map((f) => f.properties || {})
      .filter((p) => p.alert_name_en && p.status_en !== "ended")
      .map((p) => ({
        name: p.alert_name_en.charAt(0).toUpperCase() + p.alert_name_en.slice(1),
        type: p.alert_type,
        ends: Date.parse(p.event_end_datetime || p.expiration_datetime),
        expires: Date.parse(p.expiration_datetime),
      }))
      .filter((a) => !seen.has(a.name) && seen.add(a.name)) // the same alert can cover several areas
      .sort((a, b) => (rank[a.type] ?? 9) - (rank[b.type] ?? 9));
  })
    .then((list) => { alerts = list; })
    .catch(() => {});
}

// The alert pill on the home sky ([data-horizon-alert]): the most serious
// alert, "+1 more" if there are others, linking to Environment Canada.
function setUpAlert() {
  const pill = document.querySelector("[data-horizon-alert]");
  if (!pill) return;
  // Taps on the pill open the link; they mustn't also swipe or tap the sky
  ["pointerdown", "click"].forEach((type) => pill.addEventListener(type, (e) => e.stopPropagation()));
  const show = () => {
    const t = Date.now();
    const live = (alerts || []).filter((a) => !(a.expires < t));
    const sky = pill.closest(".horizon");
    if (!live.length) {
      pill.hidden = true;
      sky?.classList.remove("horizon--alert");
      return;
    }
    const top = live[0];
    let until = "";
    if (Number.isFinite(top.ends) && top.ends > t) {
      const ends = new Date(top.ends);
      const sameDay = localParts(ends).d === localParts(new Date(t)).d && top.ends - t < 86400000;
      until = `until ${sameDay ? "" : `${localParts(ends).weekday} `}${clock(ends)}`;
    }
    pill.href = `https://weather.gc.ca/en/location/index.html?coords=${YXE.lat.toFixed(3)},${YXE.lon.toFixed(3)}`;
    pill.classList.toggle("horizon__alert--warning", top.type === "warning");
    pill.replaceChildren(
      el("span", "", top.name),
      until ? el("span", "horizon__alert-extra", ` · ${until}`) : "",
      live.length > 1 ? el("span", "", ` +${live.length - 1}`) : ""
    );
    pill.setAttribute("aria-label", `Environment Canada: ${live.map((a) => a.name).join(", ")} in effect${until ? `, ${until}` : ""}. Opens their forecast page.`);
    pill.hidden = false;
    // On phones the pill gets its own row under the readout, so the
    // ground strip grows to hold it (style.css, .horizon--alert)
    sky?.classList.add("horizon--alert");
  };
  // One quick second try if the first check didn't get through
  loadAlerts().then(() => (alerts ? show() : new Promise((go) => setTimeout(go, 30000)).then(loadAlerts).then(show)));
  whileShown(() => loadAlerts().then(show), ALERTS_MS);
}

// "Light snow · −4°C" for the readout, or "" if the weather isn't known.
function weatherLine() {
  if (!weather) return "";
  const words = WEATHER_WORDS[weather.code] || "";
  if (weather.temp == null) return words;
  const temp = Math.round(weather.temp);
  return `${words} · ${temp < 0 ? "−" : ""}${Math.abs(temp)}°C`;
}

// How strong the northern lights look at moment t, 0..1. Saskatoon sits
// near the southern edge of where they're usually seen: they start to
// show around Kp 4 and fill the sky in a big storm. They need a dark,
// clear sky.
function auroraStrength(t) {
  const need = auroraKp();
  if (kp == null || kp < need || sunAltitude(t) > -10) return 0;
  if (weather && weather.cloud >= 85) return 0;
  return Math.min(1, 0.35 + (kp - need) * 0.25);
}

// The Kp the lights need to show here (4 for Saskatoon). The lights
// circle the Earth's magnetic poles and reach about 2° further from them
// for every step of Kp, so it's worked out from the magnetic latitude
// (distance from the magnetic north pole, near 80.7° N 72.7° W).
function auroraKp() {
  const la = YXE.lat * D2R, pole = 80.7 * D2R;
  const mag = Math.asin(Math.sin(la) * Math.sin(pole) + Math.cos(la) * Math.cos(pole) * Math.cos((YXE.lon + 72.7) * D2R)) * R2D;
  return (66.5 - Math.abs(mag)) / 2 + 0.75;
}

function auroraLine(t) {
  if (!auroraStrength(t)) return "";
  const name = YXE.lat >= 0 ? "Northern" : "Southern";
  return `${name} lights ${kp >= auroraKp() + 1 ? "likely" : "possible"} · Kp ${Math.round(kp * 10) / 10}`;
}

// Snow lying on the ground: the real snow depth when the weather is
// known, otherwise the usual Saskatoon winter (late November to late March).
function snowOnGround(t) {
  // Real snow for today; the calendar further off (holding the sun plays the year)
  if (weather && Math.abs(t - now()) < 2 * 86400000) return weather.snow;
  if (!YXE.home) return false; // the calendar guess only fits Saskatoon
  const p = localParts(t);
  const day = p.m * 100 + p.d;
  return day >= 1125 || day <= 325;
}

// Frost glitter: on a bitter, clear morning the snow is full of tiny ice
// crystals that flash as the low sun catches them. Needs snow lying,
// -10°C or colder, little cloud, the sun up but low, and before noon.
function frostSparkle(t) {
  if (!weather || !Number.isFinite(weather.temp) || weather.temp > -10 || weather.cloud >= 40) return false;
  if (!snowOnGround(t) || sunHidden() || localParts(t).h >= 12) return false;
  const alt = sunAltitude(t);
  return alt > 0 && alt < 25;
}

function frostLine(t) {
  return frostSparkle(t) ? "Frost glitter on the snow" : "";
}

// Drifting snow: a real wind of 25 km/h or more blows loose snow along
// the ground. Needs snow lying and it not above freezing.
function snowDrift(t) {
  const { wind, known } = breeze();
  if (!known || wind < 25 || !snowOnGround(t)) return false;
  return !Number.isFinite(weather.temp) || weather.temp <= 0;
}

function driftLine(t) {
  return snowDrift(t) ? "Snow blowing across the ground" : "";
}

/* ---------- The day sky ----------
   What the weather does to the daytime sky. Sun dogs and the rainbow
   are 0 (not happening) up to 1 (in full), worked out from the weather
   above, so they don't show if the weather couldn't be fetched. Smoke
   comes from the separate air quality reading (and shows at night too),
   and heat shimmer is simply on or off. */
const SMOKE_PM = 30; // PM2.5 where wildfire smoke starts to show: a hazy sky and a redder sun
const HOT_C = 28; // the horizon shimmers at this temperature (°C) and up

// True while the weather is falling or hiding the sun (rain, snow,
// thunder, fog, or a sky that's all cloud).
function sunHidden() {
  return Boolean(weather && (weather.cloud >= 85 || weatherKind(weather.code)));
}

// How smoky it looks: a light haze from SMOKE_PM, the full deep red sun
// from about 100 (a bad smoke day).
function smokeStrength() {
  if (pm25 == null || pm25 < SMOKE_PM) return 0;
  return Math.min(1, 0.35 + (0.65 * (pm25 - SMOKE_PM)) / 70);
}

// "Smoky out there today", or "" when the air's clear.
function smokeLine(t) {
  if (!smokeStrength()) return "";
  const when = sunAltitude(t) >= SUNRISE_ALT ? "today" : "tonight";
  return pm25 >= 100 ? `Thick smoke ${when}` : `Smoky out there ${when}`;
}

// Sun dogs: a bright spot either side of a low sun, with a faint ring
// through them. Ice crystals in thin high cloud bend the light, so they
// need a cold day (about -10°C or colder), some high cloud (or bitter
// cold, when the air itself glitters with ice), the sun up but under
// 35°, and nothing lower down hiding it.
function sunDogStrength(t) {
  if (!weather || !Number.isFinite(weather.temp) || weather.temp > -10 || sunHidden()) return 0;
  const high = Number.isFinite(weather.high) ? weather.high : 0;
  if (high < 10 && weather.temp > -25) return 0;
  const alt = sunAltitude(t);
  if (alt < 0 || alt > 35) return 0;
  return Math.min(1, alt / 2, (35 - alt) / 8); // fades in after sunrise, out as the sun climbs
}

function sunDogLine(t) {
  return sunDogStrength(t) ? "Sun dogs out right now" : "";
}

// A second line for the same days: the two in the sky, and one more.
function thirdDogLine(t) {
  return sunDogStrength(t) ? "Three dogs out · one's on the bed" : "";
}

// A rainbow: rain in the last couple of hours (or showers now), the sun
// out and under 40° (the bow sits 42° out from the spot straight
// opposite the sun, so a higher sun puts it under the horizon), and
// enough gaps in the cloud for the sun to shine through.
function rainbowStrength(t) {
  if (!weather || !weather.wet || weather.cloud >= 85) return 0;
  const kind = weatherKind(weather.code);
  if (kind === "snow" || kind === "fog" || (Number.isFinite(weather.temp) && weather.temp < 1)) return 0;
  const alt = sunAltitude(t);
  if (alt < 1 || alt > 40) return 0;
  return Math.min(1, (alt - 1) / 3, (40 - alt) / 6);
}

// "Rainbow weather · look east": the rainbow is always on the far side
// of the sky from the sun.
function rainbowLine(t) {
  if (!rainbowStrength(t)) return "";
  const p = sunPosition(t);
  const away = (altAz(p.ra * R2D, p.dec * R2D, t).az + 180) % 360;
  return `Rainbow weather · look ${compassName(away)}`;
}

// "north", "southwest" and so on for a compass bearing in degrees
function compassName(deg) {
  const names = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
  return names[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
}

// Heat shimmer over the horizon on a hot afternoon.
function heatShimmer(t) {
  return Boolean(weather && Number.isFinite(weather.temp) && weather.temp >= HOT_C && sunAltitude(t) > 0);
}

// A clear-enough sky for the twilight colours and day Venus: the weather
// is known, nothing is falling, and the cloud is under maxCloud %.
function clearSky(maxCloud) {
  return Boolean(weather && !weatherKind(weather.code) && weather.cloud < maxCloud);
}

// The Belt of Venus: on a clear evening, just after the sun sets, a pink
// band sits low on the far side of the sky from the sun, with the
// darker blue-grey shadow of the Earth itself rising under it. Same at
// dawn, the other way round. 0..1: it comes in as the sun touches the
// horizon, is at its best with the sun 1° to 4° down, and is gone by
// about 7° down, as the Earth's shadow climbs up into the dark.
function beltStrength(t) {
  if (!clearSky(50)) return 0;
  const alt = sunAltitude(t);
  if (alt > 1 || alt < -7) return 0;
  return Math.max(0, Math.min(1, (1 - alt) / 2, (alt + 7) / 3));
}

// "Belt of Venus in the east": where to look (away from the sun).
function beltLine(t) {
  if (beltStrength(t) < 0.3) return "";
  const p = sunPosition(t);
  const away = (altAz(p.ra * R2D, p.dec * R2D, t).az + 180) % 360;
  return `Belt of Venus · the pink band in the ${compassName(away)}`;
}

// A sun pillar: a column of light standing straight up from a low sun on
// a bitterly cold day, from flat ice crystals floating in the air. It
// needs the same air as sun dogs (-10°C or colder with some high cloud,
// or -20°C on its own, when the air itself sparkles) and the sun within
// a few degrees of the horizon, and it lasts a little after sunset.
function pillarStrength(t) {
  if (!weather || !Number.isFinite(weather.temp) || weather.temp > -10 || sunHidden()) return 0;
  const high = Number.isFinite(weather.high) ? weather.high : 0;
  if (high < 10 && weather.temp > -20) return 0;
  const alt = sunAltitude(t);
  if (alt < -3 || alt > 7) return 0;
  return Math.min(1, (alt + 3) / 2, (7 - alt) / 3);
}

function pillarLine(t) {
  return pillarStrength(t) > 0.3 ? "Sun pillar · ice crystals in the cold air" : "";
}

// Venus in broad daylight. It's bright enough to see by day if you know
// exactly where to look: well clear of the sun's glare (DAY_VENUS_GAP°),
// at least DAY_VENUS_ALT° up, the sun up, and a clear sky. Returns
// { alt, az, gap } or null.
const DAY_VENUS_GAP = 20;
const DAY_VENUS_ALT = 10;
function dayVenus(t) {
  if (sunAltitude(t) < 4 || !clearSky(40)) return null;
  const venus = PLANETS.find((p) => p.name === "Venus");
  const [ra, dec] = planetRaDec(venus.orbit, t);
  const sun = sunPosition(t);
  const gap = skyGap(ra * D2R, dec * D2R, sun.ra, sun.dec);
  const at = altAz(ra, dec, t);
  if (gap < DAY_VENUS_GAP || at.alt < DAY_VENUS_ALT) return null;
  return { alt: at.alt, az: at.az, gap };
}

function dayVenusLine(t) {
  const v = dayVenus(t);
  return v ? `Venus is up in daylight · look ${compassName(v.az)}, ${Math.round(v.alt)}° high` : "";
}

// Cloud shadows sliding over the fields: a sky that's partly cloudy
// (CLOUD_SHADOW_MIN to CLOUD_SHADOW_MAX %, so there's sun between them),
// nothing falling, and the sun high enough to cast them.
const CLOUD_SHADOW_MIN = 20;
const CLOUD_SHADOW_MAX = 80;
function cloudShadowTime(t) {
  if (!weather || weatherKind(weather.code)) return false;
  return weather.cloud >= CLOUD_SHADOW_MIN && weather.cloud < CLOUD_SHADOW_MAX && sunAltitude(t) > 5;
}

// The wind: its speed (km/h, a gentle 12 if it isn't known) and which
// way it blows across the sky, 1 to the right or -1 to the left. The sky
// faces south, so a wind from the west (the usual northwest wind in
// Saskatoon too) blows things to the left.
function breeze() {
  const known = weather && Number.isFinite(weather.wind);
  const from = known && Number.isFinite(weather.windFrom) ? weather.windFrom : 290;
  return { wind: known ? weather.wind : 12, known, dir: Math.sin(from * D2R) > 0 ? 1 : -1 };
}

// How long a contrail hangs about, in ms: a few seconds on a warm, dry
// day, up to half a minute on a cold, damp one (it's a trail of ice,
// and damp air keeps it from drying out).
function contrailLinger() {
  if (!weather || !Number.isFinite(weather.temp)) return 6000;
  const cold = Math.max(0, Math.min(1, (15 - weather.temp) / 35)); // 15°C: 0, -20°C: 1
  const damp = Number.isFinite(weather.damp) ? Math.max(0, Math.min(1, (weather.damp - 40) / 55)) : 0.4;
  return 3000 + 27000 * Math.sqrt(cold * damp);
}

// The prairie on the horizon, from the calendar (Saskatoon only):
// "crocus" (prairie crocuses, Saskatchewan's flower) in April and early
// May, "young" wheat in June and July, "gold" wheat from August until
// harvest in mid September, otherwise "".
function groundSeason(t) {
  if (CRITTER === "combine") return "gold"; // the ?critter=combine preview needs a field to cut
  if (!YXE.home || snowOnGround(t)) return "";
  const p = localParts(t);
  const day = p.m * 100 + p.d;
  if (day >= 401 && day <= 505) return "crocus";
  if (day >= 601 && day <= 731) return "young";
  if (day >= 801 && day <= 915) return "gold";
  return "";
}

/* ---------- Holidays and the farm ----------
   From the calendar: bats and a jack-o'-lantern on Halloween, lights on
   the elevator through December, fireworks after dark on Canada Day and
   around midnight on New Year's, lilac hearts all day on Valentine's Day
   (and lilac windows on the elevator after dark). Preview with
   ?holiday=halloween|christmas|canada|newyear|valentines (fireworks want
   the dark too: add &at=night). The windmill and the tumbleweed follow the real
   wind, and the combine comes out for the harvest. */
const HOLIDAY = new URLSearchParams(location.search).get("holiday");

function holidayAt(t) {
  if (HOLIDAY) return HOLIDAY;
  const p = localParts(t);
  const day = p.m * 100 + p.d;
  if (day === 1031) return "halloween";
  if (day === 214) return "valentines";
  if (day >= 1201 && day <= 1226) return "christmas";
  if (day === 701 || (day === 702 && p.h < 1)) return "canada";
  if ((day === 1231 && p.h >= 23) || (day === 101 && p.h < 1)) return "newyear";
  return "";
}

// Fireworks need a properly dark sky.
function fireworksTime(t) {
  const h = holidayAt(t);
  return (h === "canada" || h === "newyear") && sunAltitude(t) < -6;
}

// Bats come out at dusk on Halloween and stay out all night.
function batsTime(t) {
  return holidayAt(t) === "halloween" && sunAltitude(t) < 4;
}

// Hearts drift up all day and all night on Valentine's Day.
function heartsTime(t) {
  return holidayAt(t) === "valentines";
}

/* The Long Night: the evening of the shortest day of the year (the
   December solstice in Saskatoon), from sunset until midnight. A row of
   small warm lanterns lights up along the horizon on every sky
   (.horizon__lanterns, made in setUpLand, shown by style.css with
   .horizon--long-night) and the home page's pill says "The Long Night".
   It follows the date by itself, swipes included. Preview with
   ?at=2026-12-21T18:00 (lit) or ?at=2026-12-21T12:00 (not yet). */
const LANTERN_COUNT = 64; // enough to line the widest screen; extras are clipped

function longNightAt(t) {
  if (solsticeToday(t) !== "shortest") return false;
  const day = sunDay(t);
  return !!day.set && t >= day.set;
}

// Tumbleweed: a real wind of 25 km/h or more on a dry day with no snow.
function tumbleTime(t) {
  const { wind, known } = breeze();
  if (!known || wind < 25 || snowOnGround(t) || weather.wet) return false;
  return !["rain", "storm", "snow"].includes(weatherKind(weather.code));
}

// The combine: gold wheat, by day, not in the rain.
function combineTime(t) {
  const wet = weather && ["rain", "storm", "snow"].includes(weatherKind(weather.code));
  return groundSeason(t) === "gold" && sunAltitude(t) > 3 && !wet;
}

// What the windmill's up to, for its tap label.
function windmillFact() {
  const { wind, known } = breeze();
  if (!known) return "Pumping water for the cattle";
  if (wind < 3) return "Not a breath of wind, so it's standing still";
  const from = Number.isFinite(weather.windFrom) ? ` from the ${compassName(weather.windFrom)}` : "";
  return `Spinning in a ${Math.round(wind)} km/h wind${from}`;
}

// Sun dogs, the rainbow and the smoky sun for moment t. placeSun calls
// this (with the sun's place across the sky, 0..1), so they follow the
// sun through the opening spin and a swipe too.
function placeOptics(scene, t, sunX) {
  if (!scene.optics) return;
  skyVar(scene, "--sundogs", sunDogStrength(t).toFixed(2));
  skyVar(scene, "--pillar", pillarStrength(t).toFixed(2));
  // The Belt of Venus: brightest on the side of the sky away from the
  // sun (kept on screen, so it shows even when that's behind you), and
  // the Earth's shadow under it climbs as the sun sinks.
  const belt = beltStrength(t);
  skyVar(scene, "--belt", belt.toFixed(2));
  if (belt) {
    const p = sunPosition(t);
    const away = (altAz(p.ra * R2D, p.dec * R2D, t).az + 180) % 360;
    // The band runs the full width of the screen, so its brightest spot
    // is given as a share of the screen's width, not the sky's
    const box = scene.getBoundingClientRect();
    const across = Math.max(0.1, Math.min(0.9, skyX(away)));
    skyVar(scene, "--belt-x", ((box.left + across * box.width) / (innerWidth || 1)).toFixed(3));
    skyVar(scene, "--belt-rise", Math.max(0, Math.min(1, -sunAltitude(t) / 6)).toFixed(3));
  }
  let bow = rainbowStrength(t);
  if (bow && !scene.sky) {
    // Sizes in pixels, measured once (and again after a resize)
    const w = scene.optics.offsetWidth;
    if (w) {
      scene.sky = {
        w,
        sun: scene.querySelector(".horizon__sun").offsetWidth,
        bow: scene.optics.querySelector(".horizon__rainbow").offsetWidth / 2.5, // --bow-r
      };
    } else bow = 0;
  }
  skyVar(scene, "--rainbow", bow.toFixed(2));
  if (!bow) return;
  // The bow's middle sits as far right of the middle of the sky as the
  // sun is left of it (and the other way round), and its centre is as
  // far under the horizon as the sun is above it, so a low sun makes a
  // tall bow and a higher sun a shallow one. A rainbow is always on the
  // far side of the sky from the sun, so when that would put the bow
  // under or round the sun (around midday, or on a narrow phone), it's
  // pushed out past the sun's side, and may run off the edge.
  const { w, sun, bow: r } = scene.sky;
  const sunAt = sunX * (w - sun) + sun / 2; // the sun's middle, as in .horizon__sun
  const gap = r * 1.24 + sun * 0.6; // the outer bow's radius, plus the sun's and a little room
  let at = (1 - sunX) * w;
  if (Math.abs(at - sunAt) < gap) at = sunAt + (at >= sunAt ? gap : -gap);
  skyVar(scene, "--bow-x", (at / w).toFixed(3));
  skyVar(scene, "--bow-d", (sunAltitude(t) / 42).toFixed(3));
}

/* ---------- Living skies: dawn, dusk and the long prairie twilight ----------
   Saskatchewan is the land of living skies, and its best colour comes
   while the sun is low or just under the flat horizon. At 52° N the sun
   slides down at a shallow angle, so golden hour and twilight last a long
   time: about 40 minutes of bright twilight in December, and in June the
   sky never gets fully dark at all (the sun only reaches about 14.5°
   under, so a glow sits on the horizon through the night).
   twilightSky(t) gives the colours for the sun's real height, so the
   timing is always true to the date and place: a gold band low in the
   sky as the sun nears the line, then orange at the horizon with rose
   above it and violet above that once it touches, the deep orange-red
   band and the purple light a few degrees after sunset, the blue hour
   with a thin red line, and the last faint glow. Dawn runs the same way
   back, a little cleaner and pinker. Snow on the ground (cold, dry air)
   makes them pastel, rose and lavender; wildfire smoke makes them red;
   a cloud deck mutes the sky but lights its own underside, like the
   evenings when only the gap at the horizon glows. Colours are
   [r, g, b, alpha] laid over the plain sky (purple by day, slate after
   sunset). Rows: sun altitude, horizon band, middle, upper wash, the
   bright patch over the sun. */
const TWILIGHT_KEYS = [
  [10, [242, 196, 107, 0], [240, 160, 120, 0], [190, 120, 200, 0], [255, 214, 140, 0]],
  [6, [244, 190, 100, 0.26], [240, 160, 120, 0.07], [190, 120, 200, 0], [255, 210, 130, 0.3]],
  [3, [245, 165, 80, 0.5], [236, 140, 120, 0.18], [190, 120, 200, 0.06], [255, 190, 110, 0.5]],
  [0.5, [240, 128, 60, 0.72], [226, 118, 130, 0.32], [150, 90, 190, 0.12], [255, 165, 80, 0.7]],
  [-1.5, [232, 104, 48, 0.82], [205, 100, 140, 0.42], [110, 70, 170, 0.24], [250, 140, 60, 0.72]],
  [-3.5, [214, 84, 44, 0.78], [160, 80, 150, 0.45], [70, 55, 140, 0.34], [235, 115, 55, 0.55]],
  [-6, [178, 64, 44, 0.62], [96, 60, 140, 0.4], [42, 40, 100, 0.36], [200, 90, 50, 0.35]],
  [-9, [120, 48, 48, 0.4], [50, 44, 104, 0.3], [28, 30, 70, 0.26], [140, 64, 48, 0.16]],
  [-12, [70, 44, 76, 0.26], [34, 34, 80, 0.16], [22, 24, 52, 0.1], [90, 50, 50, 0]],
  // June: the sun never gets below about -14.5 here, so a faint indigo
  // glow sits on the northern horizon all night
  [-15, [50, 42, 92, 0.2], [28, 30, 66, 0.08], [20, 22, 46, 0], [60, 40, 50, 0]],
  [-18, [36, 30, 60, 0], [24, 26, 56, 0], [20, 22, 46, 0], [60, 40, 50, 0]],
];
// What dawn, snow and smoke pull the colours toward (rgb only)
const DAWN_TINT = [[250, 172, 112], [232, 150, 172], [150, 130, 205], [255, 196, 140]];
const SNOW_TINT = [[240, 150, 120], [236, 160, 190], [168, 150, 214], [255, 186, 150]];
const SMOKE_TINT = [[196, 58, 30], [150, 70, 60], [80, 60, 56], [224, 72, 32]];
const IVORY_RGB = [250, 249, 245];

function mixRgb(a, b, k) {
  return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k);
}

function rgba(c, alpha) {
  const a = Math.max(0, Math.min(1, alpha == null ? c[3] : alpha));
  return a < 0.005 ? "transparent" : `rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${a.toFixed(2)})`;
}

// The twilight colours for moment t, or null when the sun is too high
// (or too far down) to colour the sky.
function twilightSky(t) {
  const alt = sunAltitude(t);
  const top = TWILIGHT_KEYS[0][0], end = TWILIGHT_KEYS[TWILIGHT_KEYS.length - 1][0];
  if (alt >= top || alt <= end) return null;
  let i = 0;
  while (TWILIGHT_KEYS[i + 1][0] > alt) i++;
  const [a0, ...c0] = TWILIGHT_KEYS[i];
  const [a1, ...c1] = TWILIGHT_KEYS[i + 1];
  const k = (a0 - alt) / (a0 - a1);
  let cols = c0.map((c, n) => [...mixRgb(c, c1[n], k), c[3] + (c1[n][3] - c[3]) * k]);
  // Morning or evening: the sun is climbing if it's higher a minute on
  const dawn = sunAltitude(new Date(+t + 60000)) > alt;
  const tint = (to, amt) => { cols = cols.map((c, n) => [...mixRgb(c, to[n], amt), c[3]]); };
  if (dawn) tint(DAWN_TINT, 0.35);
  if (snowOnGround(t)) tint(SNOW_TINT, 0.3);
  const smoke = smokeStrength();
  if (smoke) {
    tint(SMOKE_TINT, 0.55 * smoke);
    cols[0][3] = Math.min(1, cols[0][3] * (1 + 0.25 * smoke));
    cols[3][3] = Math.min(1, cols[3][3] * (1 + 0.3 * smoke));
  }
  // Weather: falling rain or snow and fog wash most of it out; a full
  // cloud deck mutes the open sky (its underside still glows, below).
  const kind = weather ? weatherKind(weather.code) : "";
  const veil = kind === "fog" ? 0.25 : kind ? 0.4 : weather && weather.cloud >= 85 ? 0.55 : 1;
  const [h, m, u, hot] = cols;
  // Clouds catch it from below most strongly with the sun from 3° up to
  // 4° under; after that they darken into silhouettes.
  const glow = Math.max(0, Math.min(1, (alt + 7) / 3, (6 - alt) / 3));
  return {
    alt,
    h: rgba(h, h[3] * veil),
    m: rgba(m, m[3] * veil),
    u: rgba(u, u[3] * veil),
    hot: rgba(hot, hot[3] * (veil < 1 ? veil * 0.8 : 1)),
    lit: rgba(mixRgb(mixRgb(h, m, 0.3), IVORY_RGB, 0.25), 1),
    cloudTop: rgba(mixRgb(IVORY_RGB, [128, 104, 168], Math.max(0, Math.min(1, (3 - alt) / 9))), 1),
    glow: glow * (kind && kind !== "fog" ? 0.5 : kind === "fog" ? 0.3 : 1),
  };
}

// Paints the twilight layer, the light on the clouds and how faint the
// stars still are. The bright patch sits over the sun (given as a share
// of the screen's width, since the layer runs edge to edge).
function placeTwilight(scene, t, sunX) {
  if (!scene.twilight) return;
  const sky = twilightSky(t);
  skyVar(scene, "--tw-h", sky ? sky.h : "transparent");
  skyVar(scene, "--tw-m", sky ? sky.m : "transparent");
  skyVar(scene, "--tw-u", sky ? sky.u : "transparent");
  skyVar(scene, "--tw-hot", sky ? sky.hot : "transparent");
  skyVar(scene, "--cloud-lit", sky ? sky.lit : "var(--ll-ivory)");
  skyVar(scene, "--cloud-top", sky ? sky.cloudTop : "var(--ll-ivory)");
  skyVar(scene, "--cloud-glow", sky ? sky.glow.toFixed(2) : "0");
  // Stars come out as the twilight deepens: the bright ones around 5°
  // under, all of them by about 9°.
  const alt = sky ? sky.alt : sunAltitude(t);
  const dim = alt >= SUNRISE_ALT || alt <= -9 ? 0 : Math.min(1, (alt + 9) / 6);
  skyVar(scene, "--star-dim", dim.toFixed(2));
  if (!sky) return;
  if (!scene.twBox) {
    const box = scene.getBoundingClientRect();
    const sun = scene.querySelector(".horizon__sun");
    scene.twBox = { left: box.left, w: box.width, sun: sun ? sun.offsetWidth : 0, vw: innerWidth || 1 };
  }
  const { left, w, sun, vw } = scene.twBox;
  const at = left + Math.max(0, Math.min(1, sunX)) * (w - sun) + sun / 2;
  skyVar(scene, "--tw-x", (at / vw).toFixed(3));
}

/* ---------- The grain elevator ----------
   A prairie grain elevator stands on the horizon about where the sun is
   at noon (due south). Its shadow lies on the ground and follows the
   real sun: long and off to the right (northwest) after sunrise, short
   and straight toward you at noon, long and off to the left (northeast)
   before sunset. Heavy cloud takes it away. The readout says how long
   your own shadow is: 1 ÷ tan(the sun's height) times your height. */
// The elevator's outline: [x, y] in an 86 × 72 box, the ground at y = 72,
// modelled on a real wooden prairie elevator. From the left: a loading
// spout hanging off the side, the tall main house with its steep gable, a
// taller narrow leg house behind it with a low roof, a long annex roof
// sloping down to the right, and a cyclone dust collector at the end.
// (A driveway scale shed sits at the foot of the left wall.)
const ELEVATOR = [
  [0, 72], [0, 62], [17, 62], [17, 46], [9.5, 55], [8, 53.5], [17, 43], [17, 30], // shed roof, spout
  [30, 11], [36, 19.8], [36, 3.5], [42, 1], [48, 3.5], [48, 27], // main house gable, leg house
  [71, 43], [71, 22], [72.5, 19.5], [76.5, 19.5], [78, 22], [78, 72], // annex roof, cyclone
];
const ELEVATOR_W = 86;
const ELEVATOR_H = 72;
const ELEVATOR_MID = 30; // the peak of the main house, which stands on the noon spot
// Extra pieces drawn with the same silhouette colour but left out of the
// shadow (thin things): the pipe from the leg house to the cyclone with
// its prop, and a utility pole at the far right.
const ELEVATOR_BITS = [
  "M47 20.5H72V22.5H47Z", // dust pipe
  "M59.5 22.5H60.8V36H59.5Z", // its prop
  "M82.4 28H83.8V72H82.4Z", // pole
  "M80 30H86.2V31.3H80Z", // crossarm
];
// The little station depot beside it, in a 40 × 22 box: a pitched roof with
// a chimney, and a low platform canopy on the right.
// This outline casts its shadow; DEPOT_DRAW is the finer drawing seen in
// the sky (Kelbo, 8 Dec 2026): eaves, a capped chimney, a name board, a
// door and two windows, and an open platform canopy on posts.
const DEPOT = [[0, 22], [0, 12], [12, 4], [16, 7], [16, 2], [19, 2], [19, 9], [24, 12], [40, 12], [40, 22]];
const DEPOT_DRAW = "M0 12.6L11.5 4.4L23.5 12.6L22.3 13.1L11.5 5.6L1.2 13.1Z" + // the roof and its eaves
  "M1.6 12.4L11.5 5.3L21.9 12.4V22H1.6Z" + // the walls
  "M15.6 2.1H18.6V8.6L15.6 6.4ZM15.1 1.2H19.1V2.1H15.1Z" + // the chimney and its cap
  "M21.9 11.2L40 12.3V13.6L21.9 13.1Z" + // the canopy roof
  "M27.6 13H28.6V22H27.6ZM33.4 13.2H34.4V22H33.4ZM38.8 13.4H39.8V22H38.8Z" + // its posts
  "M21.9 20.7H40V22H21.9Z" + // the platform
  "M23.5 17.6H27V18.3H23.5ZM24 18.3H24.5V20.7H24ZM26 18.3H26.5V20.7H26Z"; // a bench
const DEPOT_DARK = "M7.2 12.9H15.8V14.4H7.2Z" + // the name board
  "M10.2 15.6H13.4V22H10.2Z" + // the door
  "M4.4 15.6H7.6V18.8H4.4ZM16 15.6H19.2V18.8H16Z"; // the windows
// A prairie water-pump windmill to the left of the elevator, in a 30 × 50
// box: a lattice tower, and on top a wheel of twelve blades (it spins at
// the real wind speed, style.css) with the tail vane trailing downwind.
const WINDMILL_TOWER = "M14 13H16L22 50H20.6L15 16.5L9.4 50H8Z" + // the two legs
  "M10.6 40H19.4V41H10.6ZM11.9 30H18.1V31H11.9ZM13.1 21.5H16.9V22.4H13.1Z" + // cross braces
  "M10.6 40L18.1 31L18.7 31.7L11.2 40.7ZM19.4 40L11.9 31L11.3 31.7L18.8 40.7Z" + // an X
  "M11.9 30L16.9 22.4L17.5 22.9L12.5 30.5ZM18.1 30L13.1 22.4L12.5 22.9L17.5 30.5Z" + // and another above it
  "M11.2 16H18.8V17H11.2Z" + // the little platform under the wheel
  "M14.7 17H15.3V47H14.7Z" + // the pump rod down the middle
  "M12.6 47H17.4L18 50H12Z" + // the pump stand at its foot
  "M6.5 50H23.5V50.6H6.5Z"; // the concrete footing
const WINDMILL_TAIL = "M15 10.4H26V11.6H15ZM22 6.5L28.5 8.5V13.5L22 12.5Z";
// Halloween: a jack-o'-lantern by the elevator's foot (16 × 13 box)
const PUMPKIN = "M8 3.2C11.5 1.8 15.5 4 15.5 8C15.5 11.5 12 13 8 13C4 13 0.5 11.5 0.5 8C0.5 4 4.5 1.8 8 3.2Z";
const PUMPKIN_FACE = "M3.6 6.6L5.6 5.4L6 7.6ZM12.4 6.6L10.4 5.4L10 7.6ZM3.5 9.2L5 10L6.5 9.4L8 10.4L9.5 9.4L11 10L12.5 9.2L11.6 11.4H4.4Z";
const DEPOT_W = 40;
const DEPOT_H = 22;
const DEPOT_MID = 12; // under the ridge of the roof
const SHADOW_SQUASH = 0.3; // the ground is seen from low down, so shadows toward you look this much shorter

function svgNode(tag, attrs) {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const name in attrs) node.setAttribute(name, attrs[name]);
  return node;
}

// Builds the elevator, its shadow, the wheat and the crocuses (the
// season ones stay hidden until paintWeather switches them on).
function setUpLand(scene) {
  const ground = scene.querySelector(".horizon__ground");
  // The light under the sun and moon sways while its stripes ripple down.
  // The stripes get an element of their own: with both moves on one
  // element, browsers redrew it on the page's own thread every frame.
  scene.querySelectorAll(".horizon__glint").forEach((glint) => glint.append(el("i", "glint__stripes")));
  const elevator = svgNode("svg", { class: "horizon__elevator", viewBox: `0 0 ${ELEVATOR_W} ${ELEVATOR_H}` });
  elevator.append(
    svgNode("path", { d: `M${ELEVATOR.map((p) => p.join(" ")).join("L")}Z` }),
    ...ELEVATOR_BITS.map((d) => svgNode("path", { d })),
    svgNode("rect", { class: "elevator__door", x: 52, y: 52, width: 9, height: 20 }), // the annex's barn door
    // little windows that glow after dark: high in the gable, the leg house, the annex
    svgNode("rect", { class: "elevator__light", x: 28.5, y: 15.5, width: 3, height: 4 }),
    (scene.homeLight = svgNode("rect", { class: "elevator__light", x: 40.5, y: 7, width: 3, height: 4 })), // the top one hides a secret (see targets in setUpSkyTaps)
    svgNode("rect", { class: "elevator__light", x: 64, y: 51, width: 3, height: 3 })
  );
  // December: a string of lights along its rooflines, in the three
  // light colours, every few units round the outline (shown by style.css).
  // The bulbs hang on a few see-through sheets laid over the elevator, and
  // style.css fades whole sheets: the graphics chip can do that by itself,
  // where 100 bulbs fading one by one redrew the page every frame.
  const lights = el("div", "horizon__elevator elevator__xmas");
  const sheets = {};
  const sheet = (kind, step) => {
    const key = kind + step;
    if (!sheets[key]) {
      sheets[key] = svgNode("svg", { class: `xmas-sheet xmas-sheet--${kind}`, viewBox: `0 0 ${ELEVATOR_W} ${ELEVATOR_H}`, style: `--i:${step}` });
      lights.append(sheets[key]);
    }
    return sheets[key];
  };
  let n = 0;
  for (let i = 1; i < ELEVATOR.length; i++) {
    const [x1, y1] = ELEVATOR[i - 1], [x2, y2] = ELEVATOR[i];
    const len = Math.hypot(x2 - x1, y2 - y1);
    for (let s = 0; s < len; s += 3.6) {
      const x = x1 + ((x2 - x1) * s) / len, y = y1 + ((y2 - y1) * s) / len;
      if (y > 64) continue; // not down at ground level
      // Two bulbs to a step, ten steps to one wave of the chase (--i times
      // it in style.css). The lilac ones have their own sheets: they twinkle.
      sheet(n % 3 === 1 ? "twinkle" : "steady", Math.floor(n / 2) % 10)
        .append(svgNode("circle", { class: `xmas xmas--${n % 3}`, cx: x.toFixed(1), cy: y.toFixed(1), r: 1.1 }));
      n++;
    }
  }
  // Halloween: a jack-o'-lantern at the elevator's foot, its face lit after dark
  const pumpkin = svgNode("svg", { class: "horizon__pumpkin", viewBox: "0 0 16 13" });
  pumpkin.append(
    svgNode("path", { class: "pumpkin__stalk", d: "M7.4 3.4L7.8 0.6H9L8.8 3.4Z" }),
    svgNode("path", { class: "pumpkin__body", d: PUMPKIN }),
    svgNode("path", { class: "pumpkin__face", d: PUMPKIN_FACE })
  );
  // The windmill, to the left (its wheel spins at the real wind speed)
  const windmill = svgNode("svg", { class: "horizon__windmill", viewBox: "0 0 30 50" });
  // The wheel is its own little <svg> over the tower's hub, so the browser
  // can spin it on the graphics card without re-laying-out the page each frame
  const wheel = svgNode("svg", { class: "horizon__windmill windmill__wheel", viewBox: "-10 -10 20 20" });
  for (let i = 0; i < 16; i++) {
    // Each blade a thin, slightly twisted wedge from near the hub to the rim
    wheel.append(svgNode("path", { d: "M-0.35 -2.6L-1.25 -9.2L0.95 -9.2L0.45 -2.6Z", transform: `rotate(${i * 22.5})` }));
  }
  // An outer rim, an inner ring holding the blades halfway out, and the hub
  wheel.append(svgNode("circle", { class: "windmill__rim", r: 9.2 }), svgNode("circle", { class: "windmill__rim", r: 5.6 }), svgNode("circle", { r: 1.6 }));
  windmill.append(svgNode("path", { d: WINDMILL_TOWER }), svgNode("path", { class: "windmill__tail", d: WINDMILL_TAIL }));
  scene.windmill = windmill;
  // The station depot to the right of it, and the rail line they stand beside
  const depot = svgNode("svg", { class: "horizon__depot", viewBox: `0 0 ${DEPOT_W} ${DEPOT_H}` });
  depot.append(
    svgNode("path", { d: DEPOT_DRAW }),
    svgNode("path", { class: "elevator__door", d: DEPOT_DARK }),
    // the windows light up after dark
    svgNode("rect", { class: "elevator__light", x: 4.4, y: 15.6, width: 3.2, height: 3.2 }),
    svgNode("rect", { class: "elevator__light", x: 16, y: 15.6, width: 3.2, height: 3.2 })
  );
  // A secret (Kelbo, 17 Dec 2026): a tiny flag on a pole at the end of the
  // platform. Tapping it finds the hidden maple leaf, a Longlight Passport
  // badge (setUpSkyTaps, findLeaf). The pole is in the silhouette colour.
  // The cloth is its own <svg> over the depot, like the windmill's wheel,
  // so the graphics chip can ripple it.
  depot.append(svgNode("path", { d: "M41.3 1.6H42.2V22H41.3Z" })); // the pole
  const flag = svgNode("svg", { class: "horizon__depot depot__flag", viewBox: `0 0 ${DEPOT_W} ${DEPOT_H}` });
  flag.append((scene.flag = svgNode("path", { class: "depot__cloth", d: "M42.2 1.6H49.6L48.6 3.9L49.6 6.2H42.2Z" })));
  const track = el("div", "horizon__track");
  const shadow = svgNode("svg", { class: "horizon__shadow" });
  scene.shadowShape = svgNode("polygon", {});
  scene.depotShape = svgNode("polygon", {});
  shadow.append(scene.shadowShape, scene.depotShape);
  scene.elevator = elevator;
  scene.depot = depot;
  scene.track = track;
  scene.shadow = shadow;

  // Prairie crocuses: little clumps of two or three pale purple cups
  // with gold hearts, dotted along the horizon
  const crocuses = el("div", "horizon__crocuses");
  for (let i = 0; i < 18; i++) {
    const clump = svgNode("svg", { viewBox: "-8 -13 16 13" });
    const n = 2 + Math.floor(Math.random() * 2);
    for (let j = 0; j < n; j++) {
      const flower = svgNode("g", { transform: `translate(${(j - (n - 1) / 2) * 4.5 + (Math.random() - 0.5) * 2} 0) scale(${0.75 + Math.random() * 0.35})` });
      flower.append(
        svgNode("path", { class: "crocus__cup", d: "M0 0C-3 -1 -3.4 -5 -2.8 -8.5L-1.3 -6.4L0 -10L1.3 -6.4L2.8 -8.5C3.4 -5 3 -1 0 0Z" }),
        svgNode("circle", { class: "crocus__heart", cx: 0, cy: -7, r: 1 })
      );
      clump.append(flower);
    }
    clump.style.left = `${(i + 0.2 + Math.random() * 0.6) * (100 / 18)}%`;
    crocuses.append(clump);
  }
  // The Long Night: a row of little paper lanterns standing along the
  // horizon (hidden until that evening; style.css spaces and lights them)
  const lanterns = el("div", "horizon__lanterns");
  for (let i = 0; i < LANTERN_COUNT; i++) lanterns.append(el("i", "lantern"));
  scene.lanterns = lanterns;
  ground.after(shadow, lanterns, windmill, wheel, elevator, lights, depot, flag, pumpkin, track, el("div", "horizon__wheat"), el("div", "horizon__stubble"), crocuses);
  skyVarsAgain(scene); // the shadow is new: give it the numbers set so far
  scene.land = null; // measured on the first paint, and again whenever the sky or window changes size
  const remeasure = () => { scene.land = null; scene.sky = null; scene.twBox = null; };
  if ("ResizeObserver" in window) new ResizeObserver(remeasure).observe(scene);
  // The shadow strip is 100vw wide, so its left edge moves with the window
  // even when the (capped) sky stays the same size
  window.addEventListener("resize", remeasure);
}

// The sun's height and compass direction at moment t, in degrees.
function sunAltAz(t) {
  const p = sunPosition(t);
  return altAz(p.ra * R2D, p.dec * R2D, t);
}

// The sun's height as you see it: the air bends low sunlight up a little
// (about half a degree at the horizon), which makes low shadows shorter.
// Takes and gives degrees.
function seenAltitude(alt) {
  if (alt < -1) return alt; // the formula only holds near and above the horizon
  return alt + 1.02 / Math.tan((alt + 10.3 / (alt + 5.11)) * D2R) / 60;
}

// How strong shadows are (0..1), from the seen height: none until the sun
// clears the horizon, fainter through broken cloud or smoke, gone when
// the sun's hidden.
function shadowStrength(alt) {
  if (alt <= 0 || sunHidden()) return 0;
  const cloud = weather ? weather.cloud / 85 : 0;
  return Math.min(1, alt / 4) * (1 - 0.5 * cloud) * (1 - 0.6 * smokeStrength());
}

// Lays the shadows of the elevator and the depot on the ground for moment
// t: each corner of an outline is moved away from the sun by its height ÷
// tan(the sun's height), then squashed toward you for the low view of the
// ground.
function placeShadow(scene, t) {
  if (!scene.shadowShape) return;
  const sun = sunAltAz(t);
  const alt = seenAltitude(sun.alt);
  const az = sun.az;
  const show = shadowStrength(alt);
  skyVar(scene, "--land-shadow", show.toFixed(2));
  if (!show) {
    scene.shadowShape.removeAttribute("points"); // no stale sunset shadow left lying there
    scene.depotShape.removeAttribute("points");
    return;
  }
  if (!scene.land) {
    const box = scene.elevator.getBoundingClientRect();
    const hut = scene.depot.getBoundingClientRect();
    if (!box.width) return;
    const left = scene.shadow.getBoundingClientRect().left;
    scene.land = {
      base: box.left + box.width * (ELEVATOR_MID / ELEVATOR_W) - left,
      scale: box.height / ELEVATOR_H,
      depotBase: hut.left + hut.width * (DEPOT_MID / DEPOT_W) - left,
      depotScale: hut.height / DEPOT_H,
    };
  }
  const { base, scale, depotBase, depotScale } = scene.land;
  const long = Math.min(80, 1 / Math.tan(alt * D2R)); // shadow length for each unit of height
  const away = (az + 180) * D2R; // shadows point away from the sun
  const dx = -Math.sin(away) * long; // east is on the left
  const dy = Math.max(0.05, Math.cos(away)) * long * SHADOW_SQUASH; // north comes toward you (down)
  const cast = (outline, tall, mid, from, size) => outline.map(([x, y]) => {
    const up = (tall - y) * size;
    return `${(from + (x - mid) * size + dx * up).toFixed(1)},${(dy * up).toFixed(1)}`;
  }).join(" ");
  scene.shadowShape.setAttribute("points", cast(ELEVATOR, ELEVATOR_H, ELEVATOR_MID, base, scale));
  scene.depotShape.setAttribute("points", cast(DEPOT, DEPOT_H, DEPOT_MID, depotBase, depotScale));
}

// "Your shadow is 2.4× your height", while the sun's out
function shadowLine(t) {
  const alt = seenAltitude(sunAltitude(t));
  if (!shadowStrength(alt)) return "";
  const long = Math.round(10 / Math.tan(alt * D2R)) / 10; // to one decimal
  if (long > 100) return "Your shadow is over 100× your height";
  if (long < 0.1) return "Barely any shadow, the sun's almost overhead";
  if (long > 0.95 && long < 1.05) return "Your shadow is as long as you are tall";
  return `Your shadow is ${long < 10 ? long.toFixed(1) : Math.round(long)}× your height`;
}

// What the elevator says when it's tapped: how long its shadow is and
// where it points, or why there isn't one.
function elevatorFact(t) {
  const alt = seenAltitude(sunAltitude(t));
  if (shadowStrength(alt)) {
    const long = Math.min(99, Math.round(10 / Math.tan(alt * D2R)) / 10);
    const away = (sunAltAz(t).az + 180) % 360; // shadows point away from the sun
    return `Shadow ${long < 10 ? long.toFixed(1) : Math.round(long)}× its height, pointing ${compassName(away)}`;
  }
  if (document.documentElement.dataset.theme === "dark") return "Its light stays on until the sun's back";
  return alt > 0 ? "No shadow while the sun's hidden" : "No shadow with the sun down";
}

// Builds the weather layers once, then paintWeather switches them.
function setUpWeather(scene) {
  const sky = scene.querySelector(".horizon__stars");
  const layer = (cls, before) => {
    const node = el("div", cls);
    if (before) sky.before(node); else sky.after(node);
    return node;
  };
  // The dawn and dusk colours sit behind everything else in the sky
  scene.twilight = layer("horizon__twilight", true);
  scene.aurora = layer("horizon__aurora", true);
  scene.aurora.append(el("i", "aurora__curtains"));
  scene.clouds = layer("horizon__clouds");
  scene.precip = layer("horizon__precip");
  // Smoke haze, the rainbow and sun dogs, under the clouds and rain
  scene.optics = layer("horizon__optics");
  scene.optics.append(el("div", "horizon__belt"), el("div", "horizon__pillar"), el("div", "horizon__rainbow"), el("div", "horizon__sundogs"));
  skyVarsAgain(scene); // these (and the twilight layer) are new: give them the numbers set so far
  scene.snowline = el("div", "horizon__snowline");
  scene.querySelector(".horizon__ground").after(scene.snowline);
  // Winter ground: frost glitter over the snow, and snow blowing along the line
  scene.frost = el("div", "horizon__frost");
  scene.drift = el("div", "horizon__drift");
  scene.snowline.after(scene.frost, scene.drift);
  // Cloud shadows drifting over the fields (and the snow) on a partly cloudy day
  scene.cloudShadows = el("div", "horizon__cloud-shadows");
  scene.drift.after(scene.cloudShadows);
  const refresh = () => Promise.all([loadWeather(), loadKp(), loadAir()]);
  refresh();
  whileShown(refresh, WEATHER_MS);
  // Lightning bolts are drawn here (under the critters, over the clouds)
  scene.bolts = el("div", "horizon__bolts");
  scene.clouds.after(scene.bolts);
  // Lightning in a thunderstorm: a bolt every 5 to 20 seconds, then the
  // rumble (a buzz on phones that can) a few seconds after
  if (!REDUCE_MOTION) {
    (function flash() {
      setTimeout(() => {
        if (scene.classList.contains("horizon--storm") && !document.hidden) {
          strike(scene);
          setTimeout(() => buzz([80, 40, 140]), 1000 + Math.random() * 4000);
        }
        flash();
      }, 5000 + Math.random() * 15000);
    })();
  }
}

const BREEZY_KMH = 20;

// Shows the weather, snow and northern lights for moment t.
function paintWeather(scene, t) {
  if (!scene.clouds) return;
  scene.classList.toggle("horizon--snowy", snowOnGround(t));
  const aurora = auroraStrength(t).toFixed(2);
  scene.style.setProperty("--aurora", aurora);
  // It only moves while it can be seen, and keeps moving through its 3 s fade
  clearTimeout(scene.auroraOff);
  if (aurora > 0) scene.classList.add("horizon--aurora");
  else if (scene.classList.contains("horizon--aurora")) scene.auroraOff = setTimeout(() => scene.classList.remove("horizon--aurora"), 3000);
  scene.style.setProperty("--smoke", smokeStrength().toFixed(2));
  scene.style.setProperty("--wind", Math.min(1, breeze().wind / 50).toFixed(2)); // sways the wheat
  // A real breeze (BREEZY_KMH and up) makes the sun's rays flicker
  scene.classList.toggle("horizon--breezy", breeze().known && breeze().wind >= BREEZY_KMH);
  scene.classList.toggle("horizon--hot", heatShimmer(t));
  scene.classList.toggle("horizon--frost", frostSparkle(t));
  scene.classList.toggle("horizon--drift", snowDrift(t));
  scene.classList.toggle("horizon--cloud-shadows", cloudShadowTime(t));
  scene.style.setProperty("--drift-dir", String(breeze().dir)); // 1 blows right, -1 left
  const field = groundSeason(t);
  scene.classList.toggle("horizon--crocus", field === "crocus");
  scene.classList.toggle("horizon--wheat", field === "young" || field === "gold");
  scene.classList.toggle("horizon--gold", field === "gold");
  const holiday = holidayAt(t);
  scene.classList.toggle("horizon--halloween", holiday === "halloween");
  scene.classList.toggle("horizon--christmas", holiday === "christmas");
  scene.classList.toggle("horizon--valentines", holiday === "valentines");
  scene.classList.toggle("horizon--long-night", longNightAt(t));
  // The windmill: one turn of the wheel takes 2 s in a 12 km/h breeze,
  // quicker as it blows harder; still when it's calm. Its tail trails downwind.
  const air = breeze();
  scene.style.setProperty("--mill-s", `${Math.max(0.5, 24 / Math.max(1, air.wind)).toFixed(2)}s`);
  scene.classList.toggle("horizon--calm", air.wind < 3);
  scene.style.setProperty("--mill-flip", String(air.dir));
  const code = weather ? weather.code : -1;
  const cloud = weather ? weather.cloud : 0;
  if (scene.weatherCode === `${code}/${cloud}`) return; // nothing new
  scene.weatherCode = `${code}/${cloud}`;
  const kind = weather ? weatherKind(code) : "";
  for (const k of ["rain", "snow", "storm", "fog"]) {
    scene.classList.toggle(`horizon--${k}`, kind === k || (k === "rain" && kind === "storm"));
  }
  scene.classList.toggle("horizon--overcast", cloud >= 85);
  // A few clouds for every 20% of cover, each a different size, height
  // and speed, starting spread across the sky.
  // The cloud layer spans the whole screen, so wide screens get more.
  const wide = Math.max(1, Math.min(2.5, innerWidth / 600));
  const count = cloud < 15 ? 0 : Math.round(Math.min(6, Math.round(cloud / 17)) * wide);
  // Smaller on the page-head skies, grown with the page-head art (--hz in
  // style.css), never past the home sky's size
  const hz = parseFloat(getComputedStyle(scene).getPropertyValue("--hz")) || 1;
  const size = scene.closest(".page-head") ? Math.min(1, 0.6 * hz) : 1;
  const clouds = [];
  for (let i = 0; i < count; i++) {
    const c = el("i", "cloud");
    const slow = 140 + Math.random() * 120; // seconds to cross
    c.style.setProperty("--h", `${((14 + Math.random() * 18) * size).toFixed(0)}px`);
    // measured down from the top of the sky (the layer starts --cloud-reach above it).
    // They ride high, in the top third or so (Kelbo raised the cloud line,
    // 8 Dec 2026), and on a page head a little above the sky's top edge.
    const high = scene.closest(".page-head") ? -0.12 : 0;
    c.style.top = `calc(var(--cloud-reach) + var(--sky-height) * ${(high + Math.random() * 0.36).toFixed(2)})`;
    c.style.setProperty("--x", `${((i + Math.random() * 0.6) / count * 100).toFixed(0)}%`); // where it sits with motion off
    c.style.animationDuration = `${slow.toFixed(0)}s`;
    c.style.animationDelay = `${(-slow * ((i + 0.5) / count)).toFixed(0)}s`; // already partway across
    clouds.push(c);
  }
  scene.clouds.replaceChildren(...clouds);
  // Their shadows on the ground: soft dark patches drifting the same way
  // as the clouds (left to right), one for about every other cloud.
  // style.css only shows them while cloudShadowTime is true.
  const patches = [];
  const shadows = Math.round(count * 0.6);
  for (let i = 0; i < shadows; i++) {
    const s = el("i", "cloud-shadow");
    const slow = 60 + Math.random() * 50; // seconds to cross: they're near, so they look quicker
    s.style.setProperty("--w", `${(18 + Math.random() * 22).toFixed(0)}vw`);
    s.style.top = `${(10 + Math.random() * 45).toFixed(0)}%`;
    s.style.setProperty("--x", `${((i + Math.random() * 0.6) / shadows * 100).toFixed(0)}%`);
    s.style.animationDuration = `${slow.toFixed(0)}s`;
    s.style.animationDelay = `${(-slow * ((i + 0.5) / shadows)).toFixed(0)}s`;
    patches.push(s);
  }
  if (scene.cloudShadows) scene.cloudShadows.replaceChildren(...patches);
}

/* ---------- Prairie seasons ----------
   Things that come with the time of year, from the calendar (no
   internet): Canada geese flying over in V's in the fall (heading south)
   and spring (back north), fireflies blinking low over the ground on
   summer nights, and autumn leaves blowing across in September and
   October (faster in a real wind). With them, a jet now and then by day,
   its contrail hanging about longer on cold, damp days, and on windy
   afternoons a hawk circling (or, at weekends, someone's kite). On warm,
   settled summer afternoons, pelicans circle up a thermal; on calm summer
   weekend mornings and evenings, a hot-air balloon drifts over; in
   winter, flocks of snow buntings wheel low over the snow. Off for
   "reduce motion". Preview one with
   ?critter=geese|fireflies|leaves|jet|hawk|kite|pelicans|balloon|buntings|hearts. */
const GEESE_EVERY_S = 40; // a flock every 40 seconds on average, in season
const JET_EVERY_S = 90; // a jet every minute and a half on average, by day
const CAR_EVERY_S = 420; // the secret stock car: about once every seven minutes, any hour
const TRAIN_EVERY_S = 150; // a freight train along the rails every couple of minutes, any hour
const HAWK_EVERY_S = 60; // how often a hawk turns up on a windy afternoon
const BATS_EVERY_S = 6; // a few bats every few seconds on Halloween night
const HEARTS_EVERY_S = 4; // a heart every few seconds on Valentine's Day
const TUMBLE_EVERY_S = 12; // how often a tumbleweed rolls by on a dry, windy day
const COMBINE_EVERY_S = 120; // how often the combine comes out in the harvest
const PELICAN_EVERY_S = 75; // a group of pelicans on a warm, settled summer afternoon
const BALLOON_EVERY_S = 120; // a hot-air balloon, on a calm summer weekend morning or evening
const BUNTING_EVERY_S = 35; // a flock of snow buntings over the snow in winter
const CRITTER = new URLSearchParams(location.search).get("critter"); // a ?critter= preview

// Is it goose season (mid September to mid November, and late March to
// early May), and light enough for them to be flying?
function geeseTime(t) {
  const p = localParts(t);
  const day = p.m * 100 + p.d;
  const season = (day >= 910 && day <= 1115) || (day >= 320 && day <= 510);
  return YXE.home && season && sunAltitude(t) > -6;
}

// Fireflies: mid June to early August, after dark, when it isn't raining.
function firefliesTime(t) {
  const p = localParts(t);
  const day = p.m * 100 + p.d;
  const wet = weather && ["rain", "storm", "snow"].includes(weatherKind(weather.code));
  return YXE.home && day >= 615 && day <= 805 && sunAltitude(t) < -4 && !wet;
}

// Autumn leaves: September and October, from first light to dusk, when
// it isn't snowing.
function leavesTime(t) {
  const p = localParts(t);
  const snowing = weather && weatherKind(weather.code) === "snow";
  return YXE.home && (p.m === 9 || p.m === 10) && sunAltitude(t) > -4 && !snowing;
}

// Jets: by day (that's when contrails show), under a sky that isn't
// all cloud or rain.
function jetTime(t) {
  return sunAltitude(t) > 2 && !sunHidden();
}

// A windy afternoon: a real wind of 20 km/h or more, noon to about 6
// PM with the sun well up, dry and above freezing.
function windyAfternoon(t) {
  const { wind, known } = breeze();
  const p = localParts(t);
  if (!known || wind < 20 || p.h < 12 || p.h >= 18 || sunAltitude(t) < 8 || sunHidden()) return false;
  return !Number.isFinite(weather.temp) || weather.temp >= 3;
}

// Hawks on weekdays (kites at weekends). Saskatoon's hawks are only
// around from April to October.
function hawkTime(t) {
  const p = localParts(t);
  const weekend = p.weekday === "Sat" || p.weekday === "Sun";
  return windyAfternoon(t) && !weekend && (!YXE.home || (p.m >= 4 && p.m <= 10));
}

// A kite instead of the hawk at weekends.
function kiteTime(t) {
  const p = localParts(t);
  return windyAfternoon(t) && (p.weekday === "Sat" || p.weekday === "Sun");
}

// American white pelicans: Saskatoon's summer birds (they fish below the
// weir on the river). They ride warm air up in slow circles, so they come
// out on warm, settled afternoons, May to September, with the wind under
// 20 km/h: never at the same time as the hawk or the kite, which need it
// windier.
function pelicanTime(t) {
  const p = localParts(t);
  if (!YXE.home || p.m < 5 || p.m > 9 || p.h < 11 || p.h >= 19 || sunAltitude(t) < 15 || sunHidden()) return false;
  const { wind, known } = breeze();
  if (known && wind >= 20) return false;
  return !weather || !Number.isFinite(weather.temp) || weather.temp >= 15;
}

// A hot-air balloon: only in a real calm (under BALLOON_WIND km/h), on a
// summer weekend, in the low light of early morning or evening (the sun
// 3° to 20° up), dry and not overcast. The calm-day opposite of the kite.
const BALLOON_WIND = 8;
function balloonTime(t) {
  const p = localParts(t);
  const { wind, known } = breeze();
  if (!YXE.home || !known || wind >= BALLOON_WIND || p.m < 5 || p.m > 9) return false;
  if (p.weekday !== "Sat" && p.weekday !== "Sun") return false;
  const alt = sunAltitude(t);
  return alt >= 3 && alt <= 20 && !sunHidden();
}

// Snow buntings: little white birds down from the Arctic for the winter.
// Flocks wheel low over snowy fields, November to March, by day, when it
// isn't snowing hard or foggy.
function buntingTime(t) {
  const p = localParts(t);
  if (!YXE.home || (p.m > 3 && p.m < 11) || !snowOnGround(t) || sunAltitude(t) < 2) return false;
  const kind = weather ? weatherKind(weather.code) : "";
  return kind !== "storm" && kind !== "fog" && !(weather && weather.code >= 73 && kind === "snow");
}


/* ---------- Eclipses ----------
   Worked out from the same sun and moon positions as everything else (no
   internet). In a lunar eclipse the Earth's shadow creeps across the moon
   and, when it's total, turns it a deep copper red. In a solar eclipse
   the moon takes a bite out of the sun, as seen from Saskatoon (the
   moon's spot is adjusted for where Saskatoon is on the Earth, which
   moves it by up to a degree). The readout says so while it's on, and
   on the day ahead ("Lunar eclipse tonight · 2:31 AM"). Try
   ?at=2026-03-03T05:30 (total lunar) or ?at=2024-04-08T13:20 (partial
   solar). */

// Angle between two spots on the sky (ra, dec in radians), in degrees.
function skyGap(ra1, dec1, ra2, dec2) {
  const a = Math.sin((dec2 - dec1) / 2) ** 2 + Math.cos(dec1) * Math.cos(dec2) * Math.sin((ra2 - ra1) / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(a))) * R2D;
}

// Where one spot sits from another in Saskatoon's sky, in degrees:
// x to the right (west, as the sky faces south) and y down.
function skyOffset(from, to, lst) {
  const la = YXE.lat * D2R;
  const altAzOf = ({ ra, dec }) => {
    const ha = lst - ra;
    const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha));
    const az = Math.atan2(-Math.sin(ha) * Math.cos(dec), Math.cos(la) * Math.sin(dec) - Math.sin(la) * Math.cos(dec) * Math.cos(ha));
    return { alt, az };
  };
  const a = altAzOf(from), b = altAzOf(to);
  let daz = b.az - a.az;
  daz = Math.atan2(Math.sin(daz), Math.cos(daz)); // the short way round
  return { x: daz * Math.cos(a.alt) * R2D, y: -(b.alt - a.alt) * R2D };
}

// How much of a disc of radius r is covered by one of radius R whose
// centre is d away (all in the same units), 0..1.
function covered(r, R, d) {
  if (d >= r + R) return 0;
  if (d <= Math.abs(R - r)) return R >= r ? 1 : (R * R) / (r * r);
  const a = r * r * Math.acos((d * d + r * r - R * R) / (2 * d * r));
  const b = R * R * Math.acos((d * d + R * R - r * r) / (2 * d * R));
  const c = 0.5 * Math.sqrt((-d + r + R) * (d + r - R) * (d - r + R) * (d + r + R));
  return (a + b - c) / (Math.PI * r * r);
}

// The eclipse going on at moment t, if one is: { kind: "lunar" or
// "solar", total, share (how much is covered, 0..1), x, y, r } where x,
// y is where the shadow (or the moon's disc) is from the middle of the
// moon (or sun), and r its size, both measured in moon (or sun) radii.
// Lunar ones count from when the dark part of the shadow (the umbra)
// touches the moon; the faint outer shadow is too subtle to see.
function eclipseAt(t) {
  const sun = sunPosition(t);
  const moon = moonRaDec(t);
  const sunR = 0.2666 / sunDistanceAU(t); // the sun's radius on the sky, degrees
  // Lunar: the Earth's shadow points straight away from the sun
  const moonR = 0.2725 * moon.parallax;
  const shadow = { ra: sun.ra + Math.PI, dec: -sun.dec };
  const umbra = 1.02 * (moon.parallax + 0.00244 - sunR); // its dark middle, degrees
  const lunarGap = skyGap(moon.ra, moon.dec, shadow.ra, shadow.dec);
  if (lunarGap < umbra + moonR) {
    const off = skyOffset(moon, shadow, sun.lst);
    const share = covered(moonR, umbra, lunarGap);
    return { kind: "lunar", total: share >= 0.999, share, x: off.x / moonR, y: off.y / moonR, r: umbra / moonR };
  }
  // Solar: shift the moon to where it looks from Saskatoon (486 m up)
  const la = YXE.lat * D2R;
  const u = Math.atan(0.99664719 * Math.tan(la));
  const rhoSin = 0.99664719 * Math.sin(u) + (YXE.elev / 6378140) * Math.sin(la);
  const rhoCos = Math.cos(u) + (YXE.elev / 6378140) * Math.cos(la);
  const sp = Math.sin(moon.parallax * D2R);
  const H = sun.lst - moon.ra;
  const dRa = Math.atan2(-rhoCos * sp * Math.sin(H), Math.cos(moon.dec) - rhoCos * sp * Math.cos(H));
  const here = {
    ra: moon.ra + dRa,
    dec: Math.atan2((Math.sin(moon.dec) - rhoSin * sp) * Math.cos(dRa), Math.cos(moon.dec) - rhoCos * sp * Math.cos(H)),
  };
  const moonHereR = moonR * (1 + Math.sin(sunAltitude(t) * D2R) * 0.0167); // a touch bigger when high (closer)
  const solarGap = skyGap(sun.ra, sun.dec, here.ra, here.dec);
  if (solarGap < sunR + moonHereR) {
    const off = skyOffset(sun, here, sun.lst);
    const share = covered(sunR, moonHereR, solarGap);
    return { kind: "solar", total: share >= 0.999, share, x: off.x / sunR, y: off.y / sunR, r: moonHereR / sunR };
  }
  return null;
}

// Only the eclipses Saskatoon can see: the moon (or sun) has to be up.
function visibleEclipse(t) {
  const e = eclipseAt(t);
  if (!e) return null;
  if (e.kind === "lunar" && moonAltitude(t) < MOONRISE_ALT) return null;
  if (e.kind === "solar" && sunAltitude(t) < SUNRISE_ALT) return null;
  return e;
}

// The next visible eclipse in the 20 hours from t, checked every 5
// minutes and kept for half an hour: { kind, total, at } (at = its peak).
let eclipseAhead = null;
function nextEclipse(t) {
  const slot = Math.floor(t / 1800000);
  if (eclipseAhead && eclipseAhead.slot === slot) return eclipseAhead.found;
  let found = null;
  for (let k = 0; k <= 240; k++) {
    const when = new Date(slot * 1800000 + k * 300000);
    const e = visibleEclipse(when);
    if (e && (!found || e.share > found.share)) found = { kind: e.kind, total: e.total, share: e.share, at: when.getTime() };
    else if (found && !e) break; // it's over
  }
  eclipseAhead = { slot, found };
  return found;
}

// "Total lunar eclipse · 100%" while one is on, "Solar eclipse today ·
// 11:21 AM" when one is coming up in the next 20 hours, otherwise "".
function eclipseLine(t) {
  const e = visibleEclipse(t);
  const name = (x) => `${x.total ? "Total" : "Partial"} ${x.kind} eclipse`;
  if (e) return `${name(e)} · ${Math.round(e.share * 100)}% ${e.kind === "lunar" ? "in shadow" : "covered"}`;
  const next = nextEclipse(t);
  if (!next || next.at <= t) return "";
  const sameDay = localParts(new Date(next.at)).d === localParts(t).d;
  const when = next.kind === "lunar" ? "tonight" : sameDay ? "today" : "tomorrow";
  return `${next.kind === "lunar" ? "Lunar" : "Solar"} eclipse ${when} · ${clock(new Date(next.at))}`;
}

/* ---------- The opening spin ----------
   When someone opens the site or refreshes, the sun runs through a whole
   day in a few seconds (rise, cross the sky, set, slip back under the
   ground) and lands where the real sun is right now. It plays on the
   first page of a visit and on every refresh, not on every link tapped.
   Skipped when "reduce motion" is on. */
const SPIN_MS = 4500; // how long the whole day takes to play
const SPIN_KEY = "kelbo.sunSpun"; // set once the spin has played this visit
let spinning = false; // true while the spin or a swipe is moving the sun instead of the clock
let skyRun = 0; // bumped whenever a new spin or swipe takes over, so the old one stops
let swiping = false; // true from the start of a swipe until the sky is back at "now"
let lastSkyDrag = 0; // when the last swipe or hold let go, so its tap doesn't count

function shouldSpin() {
  if (REDUCE_MOTION) return false;
  try {
    const nav = performance.getEntriesByType("navigation")[0];
    const refreshed = nav && nav.type === "reload";
    const seen = sessionStorage.getItem(SPIN_KEY);
    sessionStorage.setItem(SPIN_KEY, "1");
    return refreshed || !seen;
  } catch (e) {
    return true; // storage blocked: just play it
  }
}

// The opening spin (or a swipe) is over: the slow easing goes back on, and
// from the first time on, the breathing and rippling lights may start
// (horizon--settled, style.css). Started mid-spin, a browser can leave them
// off the graphics chip for good.
function settleSky(scene) {
  scene.classList.remove("horizon--spin");
  scene.classList.add("horizon--settled");
}

function spinSun(scene) {
  spinning = true;
  scene.classList.add("horizon--spin"); // turns off the slow CSS easing while it plays
  const run = ++skyRun;
  // Put the sun where the spin starts straight away, so it never shows
  // in its stand-in spot for a frame and then jumps.
  placeSun(scene, new Date(now().getTime() - 86400000));
  const start = performance.now();
  function frame(ms) {
    if (run !== skyRun) return; // a swipe took over
    const p = Math.min(1, (ms - start) / SPIN_MS);
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; // gentle start and finish
    // Play back the last 24 hours, so it starts and ends at "now".
    placeSun(scene, new Date(now().getTime() - 86400000 * (1 - eased)));
    if (p < 1) {
      requestAnimationFrame(frame);
    } else {
      spinning = false;
      settleSky(scene);
    }
  }
  requestAnimationFrame(frame);
}

/* ---------- Swiping through time ----------
   On a phone, sliding a finger left or right along the horizon winds the
   sky backward or forward: the sun, moon, stars and planets all move to
   where they'd be at that time, and the page goes dark after sunset like
   it really would. The readout shows the time you're looking at. Flick it
   and it keeps spinning a moment, slowing to a stop. Then it waits a couple of seconds (so you can grab it again and keep
   fiddling), then slides back to right now. On a computer it's the same
   with the mouse: click and drag sideways. Up-and-down swipes on a phone
   still scroll the page. */
const SWIPE_HOURS = 10; // hours per full width (bigger = faster)
const SWIPE_MAX_HOURS = 36; // how far either way a swipe can go
const SWIPE_START_PX = 10; // sideways movement before it counts as a swipe
const SWIPE_HOLD_MS = 2000; // how long it waits after you let go before heading back
const SWIPE_BACK_MS = 8000; // how long the slide back to "now" takes (slow, so the elevator's shadow can be watched turning)
const SWIPE_GLIDE_MS = 550; // how long a flick keeps coasting (bigger = longer glide)
const HOLD_START_MS = 450; // press and hold this long (without moving) to wind on to sunset or sunrise
const HOLD_RUN_MS = 2600; // how long winding on takes
const YEAR_MS = 10000; // holding the sun plays a whole year in this long

// Where holding the sky winds to: just after the next sunset (into dusk,
// so the stars come out) by day, or just after the next sunrise at night.
function nextTurn(t) {
  const day = sunDay(t);
  const set = sunsetOf(t, day);
  if (sunAltitude(t) >= SUNRISE_ALT && set && set > t) return set + 35 * 60000;
  if (day.rise && day.rise > t) return day.rise + 25 * 60000;
  const tomorrow = sunDay(new Date(day.end + 60000));
  return (tomorrow.rise || day.end + 8 * 3600000) + 25 * 60000;
}

function setUpSwipe(scene, paint) {
  let shown = 0; // how far from now the sky is showing, in ms
  let drag = null; // { id, x, y, from, live } while a finger is down
  let queued = false;

  // Draw at most once a frame, however fast the finger moves.
  function draw() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      paint(new Date(now().getTime() + shown), shown);
    });
  }

  // After a flick, keeps the sky moving at the finger's speed and lets it
  // slow down like a spun wheel, then hands over to slideBack. `speed` is
  // in px per ms. A new swipe bumps skyRun, which stops the glide.
  function glide(speed) {
    const run = ++skyRun;
    const width = scene.clientWidth || 1;
    const max = SWIPE_MAX_HOURS * 3600000;
    let last = null;
    if (REDUCE_MOTION || Math.abs(speed) < 0.05) return slideBack();
    requestAnimationFrame(frame);
    function frame(ms) {
      if (run !== skyRun) return; // a new swipe took over
      const dt = last === null ? 16 : Math.min(50, ms - last);
      last = ms;
      shown += (speed * dt / width) * SWIPE_HOURS * 3600000;
      speed *= Math.exp(-dt / SWIPE_GLIDE_MS); // friction
      const atEdge = Math.abs(shown) >= max;
      shown = Math.max(-max, Math.min(max, shown));
      paint(new Date(now().getTime() + shown), shown);
      if (atEdge || Math.abs(speed) < 0.02) slideBack();
      else requestAnimationFrame(frame);
    }
  }

  // Holds still for SWIPE_HOLD_MS, then eases back to now. A new swipe
  // during either part bumps skyRun, which cancels this one.
  function slideBack() {
    const run = ++skyRun;
    const from = shown;
    let start = null;
    setTimeout(() => {
      if (run === skyRun) requestAnimationFrame(frame);
    }, SWIPE_HOLD_MS);
    function frame(ms) {
      if (run !== skyRun) return; // a new swipe took over
      if (start === null) start = ms;
      const p = REDUCE_MOTION ? 1 : Math.min(1, (ms - start) / SWIPE_BACK_MS);
      shown = from * Math.pow(1 - p, 2); // a little quicker at first, then a long gentle ease into place
      if (p < 1) {
        paint(new Date(now().getTime() + shown), shown);
        requestAnimationFrame(frame);
      } else {
        shown = 0;
        swiping = spinning = false;
        settleSky(scene);
        paint(now(), null);
      }
    }
  }

  // Press and hold (finger or mouse) without moving: after HOLD_START_MS
  // the sky winds on to the next sunset, or sunrise at night, and stays
  // there while held. Letting go hands over to slideBack like a swipe.
  let hold = null; // { id, x, y, timer, live } while pressed
  function startHold() {
    hideTip(scene);
    hold.live = true;
    drag = null; // a hold, so the finger moving now won't start a swipe
    const run = ++skyRun;
    swiping = spinning = true;
    scene.classList.add("horizon--spin");
    try {
      scene.setPointerCapture(hold.id);
    } catch (err) {}
    const max = SWIPE_MAX_HOURS * 3600000;
    const from = shown;
    const base = now().getTime();
    const to = Math.max(-max, Math.min(max, nextTurn(new Date(base + shown)) - base));
    let start = null;
    requestAnimationFrame(function frame(ms) {
      if (run !== skyRun) return; // let go, or a swipe took over
      if (start === null) start = ms;
      const p = REDUCE_MOTION ? 1 : Math.min(1, (ms - start) / HOLD_RUN_MS);
      shown = from + (to - from) * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
      paint(new Date(now().getTime() + shown), shown);
      if (p < 1) requestAnimationFrame(frame);
    });
  }
  // Holding the sun itself plays a whole year instead: the same time of
  // day, a day a frame, so the sun climbs toward summer and sinks toward
  // winter, the moon runs through its phases and the ground changes with
  // the seasons. Letting go rewinds to today.
  function startYear() {
    hideTip(scene);
    hold.live = true;
    drag = null;
    const run = ++skyRun;
    swiping = spinning = true;
    scene.classList.add("horizon--spin");
    try {
      scene.setPointerCapture(hold.id);
    } catch (err) {}
    const from = Math.round(shown / 86400000);
    let start = null;
    requestAnimationFrame(function frame(ms) {
      if (run !== skyRun) return;
      if (start === null) start = ms;
      const p = Math.min(1, (ms - start) / YEAR_MS);
      // Whole days only, so it's always the same time of day
      shown = (from + Math.round(p * 365)) * 86400000;
      paint(new Date(now().getTime() + shown), shown);
      if (p < 1) requestAnimationFrame(frame);
    });
  }
  // Back from the year to today, quickly, still a whole day at a time
  // (sliding smoothly would flick through 365 days and nights).
  function rewindYear() {
    const run = ++skyRun;
    const days = Math.round(shown / 86400000);
    let start = null;
    requestAnimationFrame(function frame(ms) {
      if (run !== skyRun) return;
      if (start === null) start = ms;
      const p = REDUCE_MOTION ? 1 : Math.min(1, (ms - start) / 1200);
      shown = Math.round(days * (1 - p) * (1 - p)) * 86400000;
      if (p < 1) {
        paint(new Date(now().getTime() + shown), shown);
        requestAnimationFrame(frame);
      } else {
        shown = 0;
        swiping = spinning = false;
        settleSky(scene);
        paint(now(), null);
      }
    });
  }
  function endHold(e) {
    if (!hold || e.pointerId !== hold.id) return;
    clearTimeout(hold.timer);
    if (hold.live) {
      lastSkyDrag = performance.now();
      if (hold.year) rewindYear();
      else slideBack();
    }
    hold = null;
  }
  // Is a press at (x, y) on the sun (with a little room round it)?
  function onSun(x, y) {
    const sun = scene.querySelector(".horizon__sun");
    if (!sun || sunAltitude(new Date(now().getTime() + shown)) < -1) return false;
    const r = sun.getBoundingClientRect();
    return Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2)) < r.width / 2 + 14;
  }
  scene.addEventListener("pointerdown", (e) => {
    if (hold || e.button > 0) return;
    const year = !REDUCE_MOTION && onSun(e.clientX, e.clientY);
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, live: false, year };
    hold.timer = setTimeout(year ? startYear : startHold, HOLD_START_MS);
  });
  scene.addEventListener("pointermove", (e) => {
    if (!hold || hold.live || e.pointerId !== hold.id) return;
    if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > SWIPE_START_PX) {
      clearTimeout(hold.timer); // it's a swipe or a scroll, not a hold
      hold = null;
    }
  });
  scene.addEventListener("pointerup", endHold);
  scene.addEventListener("pointercancel", endHold);
  scene.addEventListener("contextmenu", (e) => e.preventDefault()); // no long-press menu

  scene.addEventListener("pointerdown", (e) => {
    if (e.button > 0 || drag) return; // left mouse button, finger or pen
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: 0, live: false, trail: [] };
  });

  scene.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.live) {
      if (Math.abs(dy) > SWIPE_START_PX && Math.abs(dy) > Math.abs(dx)) {
        drag = null; // scrolling the page, not swiping
        return;
      }
      if (Math.abs(dx) < SWIPE_START_PX) return;
      // It's a swipe: stop the opening spin or slide back, and take over.
      hideTip(scene);
      drag.live = true;
      drag.x = e.clientX;
      drag.from = shown; // pick up wherever the sky is, even mid slide back
      ++skyRun;
      swiping = spinning = true;
      scene.classList.add("horizon--spin", "horizon--grabbing");
      try {
        scene.setPointerCapture(e.pointerId);
      } catch (err) {}
    }
    // Finger right = later in the day, the way the sun travels.
    const width = scene.clientWidth || 1;
    const max = SWIPE_MAX_HOURS * 3600000;
    const ms = drag.from + ((e.clientX - drag.x) / width) * SWIPE_HOURS * 3600000;
    shown = Math.max(-max, Math.min(max, ms));
    // Remember the last ~100 ms of finger positions to measure flick speed.
    drag.trail.push({ x: e.clientX, t: e.timeStamp });
    while (drag.trail.length > 2 && e.timeStamp - drag.trail[0].t > 100) drag.trail.shift();
    draw();
  });

  // How fast the finger was moving as it let go, in px per ms (0 if it
  // had stopped before lifting off).
  function flickSpeed(d, t) {
    const a = d.trail[0];
    const b = d.trail[d.trail.length - 1];
    if (!a || a === b || t - b.t > 80) return 0;
    return (b.x - a.x) / Math.max(1, b.t - a.t);
  }

  function end(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const was = drag;
    drag = null;
    if (!was.live) return;
    scene.classList.remove("horizon--grabbing");
    lastSkyDrag = performance.now();
    glide(e.type === "pointerup" ? flickSpeed(was, e.timeStamp) : 0);
  }
  scene.addEventListener("pointerup", end);
  scene.addEventListener("pointercancel", end);
  scene.addEventListener("dragstart", (e) => e.preventDefault()); // no ghost image when dragging with a mouse

  // The moment the sky is showing (now, or wherever a swipe left it)
  return () => new Date(now().getTime() + shown);
}

// While swiping: "Tomorrow 2:15 AM" and how far from now that is.
function swipeLine(t, ahead) {
  const a = localParts(t);
  const b = localParts(now());
  const days = Math.round((Date.UTC(a.y, a.m - 1, a.d) - Date.UTC(b.y, b.m - 1, b.d)) / 86400000);
  if (Math.abs(days) > 2) {
    // Holding the sun: the date as the year plays
    return [`${MONTHS[a.m - 1]} ${a.d} · ${clock(t)}`, "A year in 10 seconds · let go to come back"];
  }
  const word = { "-1": "Yesterday", 0: "Today", 1: "Tomorrow" }[days] || a.weekday;
  return [`${word} ${clock(t)}`, `${ahead < 0 ? "−" : "+"}${hoursMins(Math.abs(ahead))} · back to now soon`];
}

// The night readout: "Waxing crescent moon over Saskatoon" while the
// moon is up, or when it rises if it's down.
function moonLine(t) {
  const name = moonName(moonPhase(t));
  const span = moonSpanAt(t);
  return span.up ? `${name} moon ${overHere()}` : `${name} moon rises ${clock(new Date(span.next))}`;
}

/* ---------- Extra readout lines ----------
   The left side of the readout takes turns with a second fact every
   READOUT_TURN_MS: by day how today's length compares with yesterday's,
   and around sunrise and sunset how long golden hour (sun between 4°
   under and 6° up, the warm light photographers love) or blue hour (4°
   to 6° under, the deep blue just after) has left. */
const READOUT_TURN_MS = 6000;

// Which "hour" the light is in at sun height alt (degrees), or "".
function lightName(alt) {
  if (alt >= -4 && alt < 6) return "Golden";
  if (alt >= -6 && alt < -4) return "Blue";
  return "";
}

// "Golden hour · 24m left", or "" outside golden and blue hour.
function lightHourLine(t) {
  const name = lightName(sunAltitude(t));
  if (!name) return "";
  // Step ahead a minute at a time until it changes (never more than a
  // few hours, even in June when the sun skims under the horizon).
  let end = t.getTime() + 60000;
  for (let i = 0; i < 300 && lightName(sunAltitude(new Date(end))) === name; i++) end += 60000;
  return `${name} hour · ${hoursMins(end - t)} left`;
}

// "2m 51s shorter than yesterday". For three weeks after the shortest
// day of the year it's the good news instead.
function dayLengthLine(t) {
  const today = sunDay(t);
  const yesterday = sunDay(new Date(today.start - 3600000));
  if (!today.length || !yesterday.length) return "";
  const diff = today.length - yesterday.length;
  const p = localParts(t);
  const afterShortest = YXE.lat >= 0
    ? (p.m === 12 && p.d >= 21) || (p.m === 1 && p.d <= 11)
    : (p.m === 6 && p.d >= 21) || (p.m === 7 && p.d <= 11); // south of the equator it's June
  if (afterShortest && diff > 0) return "Days are getting longer again";
  if (Math.abs(diff) < 1000) return "Same length as yesterday";
  return `${minsSecs(diff)} ${diff < 0 ? "shorter" : "longer"} than yesterday`;
}

// Picks this turn's line from a list (empty ones skipped).
function takeTurns(lines) {
  const list = lines.filter(Boolean);
  return list[Math.floor(Date.now() / READOUT_TURN_MS) % list.length] || "";
}

// Swaps a readout line's text, fading the new one in (style.css,
// .is-new) unless it's being moved every frame by a swipe. Says whether
// the text changed.
function setLine(node, text, quiet) {
  if (node.textContent === text) return false;
  node.textContent = text;
  if (quiet) return true;
  node.classList.remove("is-new");
  void node.offsetWidth; // restart the fade
  node.classList.add("is-new");
  return true;
}

// The readout's lines stay on one line each (style.css), because the
// ground strip only has room for two. A line too long for the strip
// (a long fact on a narrow phone) gets smaller letters until it fits,
// never below READOUT_MIN_PX; past that its end is cut with "…".
const READOUT_MIN_PX = 9.5;

function fitReadout(readout) {
  if (!readout) return;
  for (const line of readout.children) line.style.fontSize = "";
  for (const line of readout.children) {
    // Usually one try; a couple more if rounding left it a pixel over
    for (let i = 0; i < 3 && line.scrollWidth > line.clientWidth; i++) {
      const size = parseFloat(getComputedStyle(line).fontSize);
      if (size <= READOUT_MIN_PX) break;
      const fit = Math.floor(size * (line.clientWidth / line.scrollWidth) * 10) / 10 - 0.1 * i;
      line.style.fontSize = `${Math.max(READOUT_MIN_PX, fit)}px`;
    }
  }
}

// The "See your sky" / "Back to Saskatoon" switch in the home hero.
function setUpSkySwitch() {
  const btn = document.querySelector("[data-sky-switch]");
  const place = document.querySelector("[data-sky-place]");
  if (!btn) return;
  if (!YXE.home) {
    if (place) place.textContent = "Your sky";
    btn.textContent = "Back to Saskatoon";
    btn.hidden = false;
    btn.addEventListener("click", () => {
      try {
        localStorage.removeItem(SKY_KEY);
      } catch (e) {}
      location.reload();
    });
    return;
  }
  if (!navigator.geolocation) return; // nothing to ask, so no button
  btn.hidden = false;
  btn.addEventListener("click", () => {
    btn.textContent = "Finding you…";
    btn.disabled = true;
    const giveUp = (text) => {
      btn.textContent = text;
      setTimeout(() => {
        btn.textContent = "See your sky";
        btn.disabled = false;
      }, 3000);
    };
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Rounded to a tenth of a degree (about 10 km): plenty for the sky
        const round = (x) => Math.round(x * 10) / 10;
        try {
          localStorage.setItem(SKY_KEY, JSON.stringify({ lat: round(pos.coords.latitude), lon: round(pos.coords.longitude) }));
          location.reload();
        } catch (e) {
          giveUp("Couldn't save it");
        }
      },
      () => giveUp("Couldn't find you"),
      { maximumAge: 3600000, timeout: 15000 }
    );
  });
}

/* ---------- Tilt and compass ----------
   On a phone, "Tilt sky" (in the home page hero) lets the sky follow the
   phone. Tilting it slides the stars, moon and clouds a little, like
   looking through a window (style.css moves them by --tilt-x and
   --tilt-y, only when motion is allowed). The compass turns the stars and
   planets to whichever way the phone faces, and dims the sun or moon when
   they're behind you. iPhones ask permission once, after the tap. The
   choice is kept on this phone (localStorage "kelbo.motion"), so the
   other pages' skies follow too. */
const MOTION_KEY = "kelbo.motion";
const TILT_DEG = 25; // tilting this far (degrees) moves the sky all the way
const TILT_SETTLE = 0.006; // how fast "level" catches up with how you hold the phone (per reading, about 3 s)

function setUpMotion(scene, timeNow) {
  const btn = document.querySelector("[data-motion-switch]");
  if (!("DeviceOrientationEvent" in window) || !matchMedia("(pointer: coarse)").matches) return;
  const needsAsk = typeof DeviceOrientationEvent.requestPermission === "function"; // iPhone
  const facing = scene.closest(".page-head") ? null : document.createElement("p");
  if (facing) {
    facing.className = "horizon__facing";
    facing.hidden = true;
    scene.append(facing);
  }
  let on = false;
  let level = null; // the tilt the phone is held at, which counts as "flat"
  let tilt = { x: 0, y: 0 }, aim = { x: 0, y: 0 };
  let heading = null, shownHeading = null;
  let frame = 0, lastBehind = 0;

  function reading(e) {
    if (e.beta == null || e.gamma == null) return;
    if (!level) level = { b: e.beta, g: e.gamma };
    // "Level" drifts slowly toward however you're holding it, so the sky
    // settles back to the middle when you stop tilting.
    level.b += (e.beta - level.b) * TILT_SETTLE;
    level.g += (e.gamma - level.g) * TILT_SETTLE;
    const clamp = (v) => Math.max(-1, Math.min(1, v / TILT_DEG));
    aim = { x: clamp(e.gamma - level.g), y: clamp(e.beta - level.b) };
    // Compass: iPhones give the heading straight; Android gives alpha on
    // its "absolute" event, which runs the other way round.
    let h = null;
    if (Number.isFinite(e.webkitCompassHeading)) h = e.webkitCompassHeading;
    else if (e.absolute && Number.isFinite(e.alpha)) h = 360 - e.alpha;
    if (h != null) heading = (h + ((screen.orientation && screen.orientation.angle) || 0) + 360) % 360;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  // Once a frame at most: ease toward the latest reading and redraw.
  function draw() {
    frame = 0;
    tilt.x += (aim.x - tilt.x) * 0.2;
    tilt.y += (aim.y - tilt.y) * 0.2;
    scene.style.setProperty("--tilt-x", tilt.x.toFixed(3));
    scene.style.setProperty("--tilt-y", tilt.y.toFixed(3));
    if (heading != null) {
      if (shownHeading == null) shownHeading = heading;
      const turn = ((heading - shownHeading + 540) % 360) - 180; // the short way round
      shownHeading = (shownHeading + turn * 0.25 + 360) % 360;
      if (Math.abs(skyFacing - shownHeading) > 0.4 || (facing && facing.hidden)) {
        skyFacing = shownHeading;
        const t = timeNow();
        placeStars(scene, t);
        if (performance.now() - lastBehind > 300) behind(t);
      }
    }
    if (Math.abs(aim.x - tilt.x) > 0.002 || Math.abs(aim.y - tilt.y) > 0.002) frame = requestAnimationFrame(draw);
  }

  // Dims the sun and moon when they're behind the way you face, and
  // says which way that is.
  function behind(t) {
    lastBehind = performance.now();
    const back = (az) => Math.abs(skyX(az) - 0.5) > 0.6;
    const m = moonRaDec(t);
    scene.classList.toggle("horizon--sun-behind", back(sunAltAz(t).az));
    scene.classList.toggle("horizon--moon-behind", back(altAz(m.ra * R2D, m.dec * R2D, t).az));
    if (facing) {
      facing.textContent = `Facing ${compassName(skyFacing)}`;
      facing.hidden = false;
    }
  }

  function start() {
    on = true;
    level = null;
    window.addEventListener("deviceorientation", reading);
    window.addEventListener("deviceorientationabsolute", reading);
    label();
  }

  function stop() {
    on = false;
    window.removeEventListener("deviceorientation", reading);
    window.removeEventListener("deviceorientationabsolute", reading);
    aim = { x: 0, y: 0 };
    heading = shownHeading = null;
    skyFacing = 180;
    scene.classList.remove("horizon--sun-behind", "horizon--moon-behind");
    if (facing) facing.hidden = true;
    placeStars(scene, timeNow());
    if (!frame) frame = requestAnimationFrame(draw);
    label();
  }

  function label() {
    if (!btn) return;
    btn.textContent = on ? "Stop tilting" : "Tilt sky";
    btn.setAttribute("aria-pressed", String(on));
  }

  // Asks the iPhone for permission (it only asks after a tap; once
  // allowed it answers straight away).
  function ask() {
    if (!needsAsk) return Promise.resolve(true);
    return DeviceOrientationEvent.requestPermission().then((r) => r === "granted", () => false);
  }

  let saved = false;
  try {
    saved = localStorage.getItem(MOTION_KEY) === "on";
  } catch (e) {}
  if (saved) ask().then((ok) => ok && start());

  if (!btn) return;
  btn.hidden = false;
  label();
  btn.addEventListener("click", () => {
    if (on) {
      stop();
      try {
        localStorage.removeItem(MOTION_KEY);
      } catch (e) {}
      return;
    }
    ask().then((ok) => {
      if (!ok) {
        btn.textContent = "Motion not allowed";
        setTimeout(label, 3000);
        return;
      }
      start();
      try {
        localStorage.setItem(MOTION_KEY, "on");
      } catch (e) {}
    });
  });
}

/* ---------- The live tab icon ----------
   The browser tab's icon redraws itself as a tiny copy of the sky right
   now: purple by day with the sun where it really is, slate at night
   with the moon and a few stars, and a cloud on a cloudy day. Phones
   that don't show tab icons just ignore it, and the plain icon in each
   page's <head> stays for anyone without JavaScript. */
let iconKey = "";
function skyIcon(scene) {
  const link = document.querySelector('link[rel="icon"]');
  if (!link || !scene) return;
  const dark = document.documentElement.dataset.theme === "dark";
  const css = (name) => parseFloat(skyVarOf(scene, name)) || 0;
  const sx = css("--sun-x"), sa = css("--sun-alt");
  const mx = css("--moon-x"), ma = css("--moon-alt"), ms = css("--moon-show");
  const cloud = weather ? weather.cloud : 0;
  // Snap to whole pixels, so it only redraws when something visibly moves
  const sun = { x: Math.round(6 + sx * 52), y: Math.round(40 - sa * 24) };
  const moon = { x: Math.round(6 + mx * 52), y: Math.round(40 - ma * 24) };
  const phase = moonPhase(now());
  const key = [dark, sun.x, sun.y, moon.x, moon.y, ms > 0.5, cloud >= 50, cloud >= 85, Math.round(phase * 16)].join();
  if (key === iconKey) return;
  iconKey = key;
  let art = "";
  if (dark) {
    art += '<g fill="#B48CE8"><circle cx="12" cy="12" r="1.3"/><circle cx="50" cy="9" r="1"/><circle cx="34" cy="17" r="0.9"/><circle cx="22" cy="26" r="0.8"/></g>';
    if (ms > 0.5 && ma > 0) {
      art += `<g transform="translate(${moon.x} ${moon.y}) scale(7)"><circle r="1" fill="#D97757" opacity="0.2"/><path d="${moonPath(phase)}" fill="#D97757"/></g>`;
    }
  } else if (sa > -0.3) {
    // The glow breathes, like the big sun's. Only browsers that animate
    // tab icons (Firefox) show it; the rest draw the first frame.
    const pulse = REDUCE_MOTION ? "" :
      '<animate attributeName="r" values="14;17;14" dur="5s" repeatCount="indefinite"/>' +
      '<animate attributeName="opacity" values="0.3;0.45;0.3" dur="5s" repeatCount="indefinite"/>';
    art += `<circle cx="${sun.x}" cy="${sun.y}" r="15" fill="#D97757" opacity="0.3">${pulse}</circle><circle cx="${sun.x}" cy="${sun.y}" r="10" fill="#D97757"/>`;
  }
  if (cloud >= 50) {
    const puff = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-9 4H9A4 4 0 0 0 7 -3A6 6 0 0 0 -4 -4A5 5 0 0 0 -9 4Z" fill="#FAF9F5" opacity="${dark ? 0.35 : 0.92}"/>`;
    art += puff(42, 20, 1.1) + (cloud >= 85 ? puff(20, 13, 0.9) : "");
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><clipPath id="c"><rect width="64" height="40"/></clipPath>` +
    `<rect width="64" height="64" rx="16" fill="${dark ? "#141413" : "#7B3FC4"}"/><g clip-path="url(#c)">${art}</g>` +
    `<rect x="8" y="40" width="48" height="4" fill="${dark ? "#7B3FC4" : "#FAF9F5"}"/></svg>`;
  link.href = `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/* ---------- Mouse parallax and tilting covers ----------
   On a computer (a mouse, no touch), moving the pointer shifts the
   stars, moon, aurora and clouds a little against the land, the same
   way tilting a phone does (it sets the same --tilt-x and --tilt-y).
   Game cards tip toward the pointer in 3D with a glint on the cover. */
function setUpMouseSky(scene) {
  if (!scene || REDUCE_MOTION || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let aim = { x: 0, y: 0 }, tilt = { x: 0, y: 0 }, frame = 0;
  function draw() {
    frame = 0;
    tilt.x += (aim.x - tilt.x) * 0.08;
    tilt.y += (aim.y - tilt.y) * 0.08;
    scene.style.setProperty("--tilt-x", tilt.x.toFixed(3));
    scene.style.setProperty("--tilt-y", tilt.y.toFixed(3));
    if (Math.abs(aim.x - tilt.x) > 0.002 || Math.abs(aim.y - tilt.y) > 0.002) frame = requestAnimationFrame(draw);
  }
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const r = scene.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return; // scrolled out of sight
    aim = { x: (e.clientX / innerWidth) * 2 - 1, y: Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1)) };
    if (!frame) frame = requestAnimationFrame(draw);
  });
  document.documentElement.addEventListener("pointerleave", () => {
    aim = { x: 0, y: 0 };
    if (!frame) frame = requestAnimationFrame(draw);
  });
}

const PRESS_TILT_MS = 160; // how long a finger rests on a card before it tips

function setUpCoverTilt() {
  if (REDUCE_MOTION) return;
  let card = null;
  const settle = () => {
    if (card) card.classList.remove("is-tilting");
    card = null;
  };
  // Tip a card toward the pointer (x, y on the page); "k" is how far.
  const lean = (over, e, k) => {
    card = over;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    card.style.setProperty("--ry", `${((px - 0.5) * 9 * k).toFixed(2)}deg`);
    card.style.setProperty("--rx", `${((0.5 - py) * 7 * k).toFixed(2)}deg`);
    card.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    card.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    card.classList.add("is-tilting");
  };
  const cardAt = (e) => {
    const over = e.target.closest ? e.target.closest(".project") : null;
    return over && over.querySelector(".project__cover img") ? over : null;
  };
  // A mouse: the card follows it while it's over the card
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const over = cardAt(e);
      if (over !== card) settle();
      if (over) lean(over, e, 1);
    });
    document.documentElement.addEventListener("pointerleave", settle);
  }
  // A finger: the card leans toward it once it has been held still for a
  // moment, and settles on letting go. A swipe never tips a card: the
  // press turns into a scroll (pointercancel) before the wait is over.
  let hold = 0;
  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    const over = cardAt(e);
    clearTimeout(hold);
    if (over) hold = setTimeout(() => lean(over, e, 0.7), PRESS_TILT_MS);
  }, { passive: true });
  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" && card) lean(card, e, 0.7);
  }, { passive: true });
  ["pointerup", "pointercancel"].forEach((name) => {
    document.addEventListener(name, (e) => {
      if (e.pointerType === "mouse") return;
      clearTimeout(hold);
      settle();
    });
  });
}

/* ---------- The cover hop ----------
   Tapping a game card ("About this game") grows its cover into the big
   cover on the game's own page, instead of a plain fade. It uses the
   browser's page transitions (style.css, "view-transition"): the tapped
   cover and the game page's cover share the name "game-cover", so the
   browser slides and stretches one into the other. The game page builds
   its cover from projects.json a moment after it opens, too late for the
   transition, so the tapped picture's address is passed along in
   sessionStorage and a small script in game.html puts it in place at
   once. Newer browsers only (Chrome, Edge, Safari 18.2+); others keep the
   fade. Off with "reduce motion". */
const HOP_KEY = "kelbo.coverHop";
function setUpCoverHop() {
  if (REDUCE_MOTION || !("onpagereveal" in window)) return;
  const clear = () => {
    document.querySelectorAll("[data-hop]").forEach((node) => {
      node.style.viewTransitionName = "";
      delete node.dataset.hop;
    });
  };
  document.addEventListener("click", (e) => {
    const link = e.target.closest ? e.target.closest("a.project__main") : null;
    const card = link && link.closest(".project");
    const img = card && card.querySelector(".project__cover img");
    if (!img || !/^game-[a-z0-9-]+\.html$/.test(link.getAttribute("href") || "")) return;
    clear();
    img.parentNode.style.viewTransitionName = "game-cover";
    img.parentNode.dataset.hop = "";
    try {
      sessionStorage.setItem(HOP_KEY, JSON.stringify({ to: link.href, src: img.currentSrc || img.src, at: Date.now() }));
    } catch (err) { /* private mode: the page just fades */ }
  });
  // Coming back (the browser may bring this page back as it was): let the
  // cover shrink home, then take the name off so the next tap starts clean.
  window.addEventListener("pagereveal", (e) => {
    if (e.viewTransition) e.viewTransition.finished.then(clear, clear);
    else clear();
  });
}

/* ---------- Hold and slide (Kelbo, 12 Dec 2026) ----------
   On a phone, put a finger on the menu (Games, Trading, Lab, Other,
   About) or on a filter row (the home page's games, the Lab, the devlog,
   the journal's options), hold it a moment or just start sliding
   sideways, and the filled pill comes with your finger. Let go over a tab
   and that page opens; let go over a filter and the list changes. It
   replaced a page-wide swipe the same day (Kelbo: hold and slide instead).
   A plain tap still works as a tap, and a finger that heads up or down
   first lets the page scroll as usual. */
const PILL_ROWS = ".site-header .nav, .filters, .lab-filters";
const PILL_HOLD_MS = 220;   // hold this long and the pill picks up
const PILL_SLIDE_PX = 8;    // or slide this far sideways
const SWIPE_DIR_KEY = "kelbo.swipeDir"; // which way the next page slides in

function pillItems(row) {
  const items = row.matches(".nav") ? [...row.querySelectorAll("a")] : [...row.querySelectorAll("button[aria-pressed]")];
  return items.filter((n) => !n.hidden && n.offsetParent);
}

function pillPressed(row, items) {
  return items.find((n) => n.getAttribute("aria-current") === "page" || n.getAttribute("aria-pressed") === "true") || null;
}

// A spring for letting go: overshoots a touch and settles, like the
// glass tab bar on newer iPhones. Browsers without linear() easing get a
// bouncy cubic-bezier instead.
const PILL_SPRING = (() => {
  try {
    if (CSS.supports("animation-timing-function", "linear(0, 1)")) {
      const pts = [];
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        pts.push((1 - Math.exp(-6.5 * t) * Math.cos(9 * t)).toFixed(4));
      }
      pts[pts.length - 1] = "1";
      return "linear(" + pts.join(", ") + ")";
    }
  } catch (e) {}
  return "cubic-bezier(0.34, 1.56, 0.64, 1)";
})();
const PILL_LIFT = 1.14; // how much bigger the held pill grows

function setUpPillScrub() {
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  const wired = new WeakSet();
  let s = null; // the press in progress

  // Where each item sits along the row, measured once when the pill lifts.
  function measure() {
    const box = s.row.getBoundingClientRect();
    s.box = box;
    s.spots = s.items.map((n) => {
      const r = n.getBoundingClientRect();
      return { node: n, mid: r.left - box.left + r.width / 2, w: r.width, h: r.height, top: r.top - box.top };
    });
    // Filters can wrap onto several rows: slide along the finger's row only
    const off = (p) => Math.abs(p.top + p.h / 2 - (s.y - box.top));
    const mine = s.spots.reduce((a, b) => (off(b) < off(a) ? b : a));
    s.spots = s.spots.filter((p) => Math.abs(p.top - mine.top) < mine.h / 2);
  }

  // The pill's middle and width for a finger at x (row coordinates): it
  // follows the finger exactly, morphs between neighbours' widths, and
  // past either end gives a little, like a rubber band.
  function shapeAt(x) {
    const sp = s.spots;
    const first = sp[0].mid;
    const last = sp[sp.length - 1].mid;
    let mid = x;
    if (x < first) mid = first - (first - x) * 0.25;
    if (x > last) mid = last + (x - last) * 0.25;
    let i = 0;
    while (i < sp.length - 2 && mid > sp[i + 1].mid) i++;
    const a = sp[i];
    const b = sp[Math.min(i + 1, sp.length - 1)];
    const t = b === a ? 0 : Math.min(1, Math.max(0, (mid - a.mid) / (b.mid - a.mid)));
    return { mid, w: a.w + (b.w - a.w) * t, near: t < 0.5 ? a : b };
  }

  function draw(mid, w, scale) {
    s.pill.style.width = w + "px";
    s.pill.style.transform = `translateX(${mid - w / 2}px) scale(${scale})`;
  }

  function frame() {
    s.raf = 0;
    if (!s || !s.live) return;
    const shape = shapeAt(s.lastX - s.box.left);
    s.near = shape.near;
    draw(shape.mid, shape.w, PILL_LIFT);
    if (s.lastNear !== s.near) {
      if (s.lastNear && navigator.vibrate) {
        try { navigator.vibrate(5); } catch (e) {}
      }
      s.lastNear = s.near;
    }
  }

  function follow() {
    if (!s.raf) s.raf = requestAnimationFrame(frame);
  }

  function pickUp() {
    if (s.live) return;
    s.live = true;
    clearTimeout(s.timer);
    measure();
    const root = getComputedStyle(document.documentElement);
    const look = s.pressed ? getComputedStyle(s.pressed) : null;
    s.fill = look ? look.backgroundColor : root.getPropertyValue("--ll-ivory").trim();
    s.ink = look ? look.color : root.getPropertyValue("--ll-purple").trim();
    const start = s.spots.find((p) => p.node === s.pressed) || shapeAt(s.x - s.box.left).near;
    const pill = el("span", "pill-glide is-held");
    pill.setAttribute("aria-hidden", "true");
    pill.style.top = start.top + "px";
    pill.style.height = start.h + "px";
    pill.style.setProperty("--pill-fill", s.fill);
    s.pill = pill;
    if (s.pressed) {
      s.attr = s.pressed.hasAttribute("aria-current") ? "aria-current" : "aria-pressed";
      s.was = s.pressed.getAttribute(s.attr);
      if (s.attr === "aria-current") s.pressed.removeAttribute("aria-current");
      else s.pressed.setAttribute("aria-pressed", "false");
    }
    s.row.classList.add("is-gliding");
    s.row.append(pill);
    // Lift: from the old pick, solid and flat, to glass under the finger.
    draw(start.mid, start.w, 1);
    const to = shapeAt(s.lastX - s.box.left);
    if (!REDUCE_MOTION && pill.animate) {
      pill.animate(
        [
          { transform: `translateX(${start.mid - start.w / 2}px) scale(1)`, width: start.w + "px" },
          { transform: `translateX(${to.mid - to.w / 2}px) scale(${PILL_LIFT})`, width: to.w + "px" },
        ],
        { duration: 220, easing: "cubic-bezier(0.2, 0.9, 0.3, 1.2)" }
      );
    }
    s.near = to.near;
    s.lastNear = to.near;
    draw(to.mid, to.w, PILL_LIFT);
  }

  function tidy(keep) {
    clearTimeout(s.timer);
    if (s.raf) cancelAnimationFrame(s.raf);
    if (s.live) {
      if (!keep && s.pressed) {
        if (s.attr === "aria-current") s.pressed.setAttribute("aria-current", s.was);
        else s.pressed.setAttribute("aria-pressed", s.was);
      }
      s.pill.remove();
      s.row.classList.remove("is-gliding");
    }
    s = null;
  }

  // Let go: the pill springs onto the nearest tab or filter, turns solid
  // again, and that one is picked.
  function choose() {
    const press = s;
    if (press.raf) cancelAnimationFrame(press.raf);
    const shape = shapeAt(press.lastX - press.box.left);
    s = null; // a new touch can start while this one settles
    const spot = shape.near;
    const to = spot.node;
    const from = press.pressed;
    const pill = press.pill;
    pill.classList.remove("is-held");
    to.style.color = press.ink;
    to.classList.add("is-glide-to");
    const end = () => {
      to.style.color = "";
      to.classList.remove("is-glide-to");
      pill.remove();
      press.row.classList.remove("is-gliding");
    };
    const pick = () => {
      if (to === from) {
        if (press.attr === "aria-current") from.setAttribute("aria-current", press.was);
        else from.setAttribute("aria-pressed", press.was);
        return;
      }
      if (press.row.matches(".nav")) {
        press.items.forEach((a) => a.removeAttribute("aria-current"));
        to.setAttribute("aria-current", "page");
        const dir = press.items.indexOf(to) > (from ? press.items.indexOf(from) : -1) ? 1 : -1;
        try {
          sessionStorage.setItem(SWIPE_DIR_KEY, JSON.stringify({ dir, to: to.href, at: Date.now() }));
        } catch (e) { /* private mode: the page just fades */ }
        location.href = to.href;
      } else {
        to.click();
      }
    };
    if (REDUCE_MOTION || !pill.animate) {
      pick();
      end();
      return;
    }
    const settle = pill.animate(
      [
        { transform: `translateX(${shape.mid - shape.w / 2}px) scale(${PILL_LIFT})`, width: shape.w + "px" },
        { transform: `translateX(${spot.mid - spot.w / 2}px) scale(1)`, width: spot.w + "px" },
      ],
      { duration: 420, easing: PILL_SPRING, fill: "forwards" }
    );
    // A new page starts loading while the spring is still settling.
    const leaving = press.row.matches(".nav") && to !== from;
    if (leaving) setTimeout(pick, 160);
    const done = () => {
      if (!leaving) pick();
      requestAnimationFrame(end);
    };
    settle.finished.then(done, done);
  }

  function wire(row) {
    if (wired.has(row)) return;
    wired.add(row);
    row.addEventListener("touchmove", (e) => {
      if (!s || s.row !== row) return;
      if (e.touches.length !== 1) { tidy(false); return; }
      const t = e.touches[0];
      s.lastX = t.clientX;
      if (!s.live) {
        const dx = t.clientX - s.x;
        const dy = t.clientY - s.y;
        if (Math.abs(dy) > PILL_SLIDE_PX && Math.abs(dy) > Math.abs(dx)) { tidy(false); return; } // a scroll
        if (Math.abs(dx) > PILL_SLIDE_PX) pickUp();
        else return;
      }
      e.preventDefault();
      follow();
    }, { passive: false });
    row.addEventListener("touchend", (e) => {
      if (!s || s.row !== row) return;
      if (!s.live) { tidy(false); return; } // a tap: the link or button does its usual thing
      e.preventDefault(); // no click as well
      choose();
    }, { passive: false });
    row.addEventListener("touchcancel", () => { if (s && s.row === row) tidy(false); });
    row.addEventListener("contextmenu", (e) => { if (s) e.preventDefault(); });
  }

  document.addEventListener("touchstart", (e) => {
    if (s) tidy(false);
    if (e.touches.length !== 1) return;
    const row = e.target.closest && e.target.closest(PILL_ROWS);
    if (!row) return;
    const items = pillItems(row);
    if (items.length < 2) return;
    wire(row);
    const t = e.touches[0];
    s = { row, items, pressed: pillPressed(row, items), x: t.clientX, y: t.clientY, lastX: t.clientX, live: false };
    s.timer = setTimeout(() => { if (s && s.row === row) pickUp(); }, PILL_HOLD_MS);
  }, { passive: true });
}

// Arriving from a hold and slide: tell the page transition which way to slide.
function setUpSwipeArrival() {
  if (REDUCE_MOTION || !("onpagereveal" in window)) return;
  window.addEventListener("pagereveal", (e) => {
    let info = null;
    try {
      info = JSON.parse(sessionStorage.getItem(SWIPE_DIR_KEY) || "null");
      sessionStorage.removeItem(SWIPE_DIR_KEY);
    } catch (err) { return; }
    if (!info || !e.viewTransition || !e.viewTransition.types) return;
    if (Date.now() - info.at > 5000 || info.to.split("#")[0] !== location.href.split("#")[0]) return;
    e.viewTransition.types.add(info.dir > 0 ? "swipe-next" : "swipe-back");
  });
}

/* ---------- The pull sky (and pull-to-refresh in the home-screen app) ----------
   Adds the bit of sky that shows when you pull the page down past the top
   (styles: .pull-sky in style.css). In the app saved to an iPhone's home
   screen, which has no pull-to-refresh of its own, it also refreshes: pull
   down at the top of the page, the sun rises and the label changes to
   "Let go to refresh", and letting go then reloads the page. The site
   always fetches its newest copy on a reload, so this is how the app
   picks up changes without being swiped closed. */
function setUpPullSky() {
  const sky = el("div", "pull-sky");
  sky.setAttribute("aria-hidden", "true");
  const label = el("span", "pull-sky__label");
  sky.append(el("i", "pull-sky__dots"), el("i", "pull-sky__sun"), label);
  document.body.prepend(sky);

  // Only the iPhone home-screen app: browsers have their own refresh.
  if (navigator.standalone !== true) return;
  const FAR = 110; // how far (in pixels) to pull before letting go refreshes
  let startY = null;
  let pull = 0;
  const show = (p) => {
    sky.style.setProperty("--pull", p.toFixed(2));
    sky.classList.toggle("is-ready", p >= 1);
    label.textContent = p >= 1 ? "Let go to refresh" : "Pull to refresh";
  };
  addEventListener("touchstart", (e) => {
    startY = window.scrollY <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null;
    pull = 0;
  }, { passive: true });
  addEventListener("touchmove", (e) => {
    if (startY === null) return;
    pull = Math.max(0, Math.min(1, (e.touches[0].clientY - startY) / FAR));
    show(pull);
  }, { passive: true });
  addEventListener("touchend", () => {
    if (startY !== null && pull >= 1) {
      label.textContent = "Refreshing…";
      location.reload();
    }
    startY = null;
  }, { passive: true });
}

/* ---------- The scroll sun ----------
   A thin clay line down the right edge of every long page, with a small
   sun that travels down it as you scroll and sets into a little horizon
   at the bottom. It only shows where it moves with your finger, so it's
   off with "reduce motion", and on pages too short to scroll much. */
function setUpScrollSun() {
  if (REDUCE_MOTION) return;
  const rail = el("div", "scroll-sun");
  rail.setAttribute("aria-hidden", "true");
  rail.append(el("i", "scroll-sun__sun"));
  document.body.append(rail);
  const header = document.querySelector(".site-header");
  let frame = 0;
  const draw = () => {
    frame = 0;
    const room = document.documentElement.scrollHeight - innerHeight;
    const shown = room > innerHeight * 0.6;
    rail.classList.toggle("is-shown", shown);
    // While the sun shows, phones hide their own grey scroll bar (style.css)
    // so there aren't two scroll markers side by side.
    document.documentElement.classList.toggle("has-scroll-sun", shown);
    rail.style.setProperty("--p", room > 0 ? Math.min(1, Math.max(0, scrollY / room)).toFixed(4) : "0");
    if (header) rail.style.setProperty("--top", `${header.offsetHeight + 14}px`);
  };
  const ask = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  // Lists arrive after the page opens, which makes it longer
  if ("ResizeObserver" in window) new ResizeObserver(ask).observe(document.body);
  draw();
}

/* ---------- The character sheet boots up (about.html) ----------
   When the sheet scrolls into view its name types in letter by letter,
   the three stat boxes tick on one after another, and further down each
   party member slides in with its buff lines giving a pulse (style.css,
   "sheet--boot"). The words don't change, only how they arrive. Skipped
   with "reduce motion". */
function setUpSheet() {
  const sheet = document.querySelector(".sheet");
  if (!sheet || REDUCE_MOTION || !("IntersectionObserver" in window)) return;
  const name = sheet.querySelector(".sheet__name");
  if (name) {
    // One <span> per letter so each can switch on in turn. Screen readers
    // get the whole name from aria-label instead of five loose letters.
    const text = name.textContent.trim();
    name.setAttribute("aria-label", text);
    name.replaceChildren(
      ...[...text].map((letter, i) => {
        const span = el("span", "sheet__ch", letter);
        span.setAttribute("aria-hidden", "true");
        span.style.setProperty("--i", i);
        return span;
      })
    );
  }
  sheet.querySelectorAll(".sheet__stats > div").forEach((box, i) => box.style.setProperty("--i", i));
  sheet.classList.add("sheet--boot");
  const head = sheet.querySelector(".sheet__head") || sheet;
  const watcher = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      sheet.classList.add("is-on");
      watcher.disconnect();
    },
    { threshold: 0.3 }
  );
  watcher.observe(head);
  sheet.querySelectorAll(".party__member").forEach((member) => {
    member.classList.add("party__member--slide");
    reveal(member);
  });
}

/* ---------- The quest log (about.html) ----------
   Every project from projects.json as one short row: its name, its
   status and the same progress bar the cards use, in projects.json order
   (Kelbo's ranking, the same as the Games page). Each row links to the
   game's page (or the project itself). */
function setUpQuests(listEl, projects) {
  const rows = projects;
  listEl.replaceChildren();
  rows.forEach((project, i) => {
    const status = findStatus(project.status);
    const title = project.title || "Untitled";
    const row = el("li", "quest");
    const href = isGame(project) ? gamePage(title) : project.link;
    const top = el(href ? "a" : "div", "quest__top");
    if (href) top.href = href;
    top.append(el("span", "quest__name", title), el("span", "quest__state", status.label));
    // The bar is decoration: the status is written right beside the name
    const field = el("div", "field is-waiting");
    field.setAttribute("aria-hidden", "true");
    field.style.setProperty("--progress", status.spot);
    field.dataset.stage = status.stage;
    field.append(el("span", "field__drive"), el("span", "field__ball"));
    row.append(top, field);
    row.style.setProperty("--i", i % 6);
    listEl.append(row);
    reveal(row);
  });
}

/* ---------- The logo secret ----------
   On the home page the logo already is "home", so tapping it scrolls back
   to the top. Tap it five times quickly and its sun rises again with a
   burst of confetti (and the sting, if Sound is on), and the hidden
   Lightkeeper badge is earned. On other pages the logo is a plain link
   home, as before. */
const LOGO_TAPS = 5;
function setUpLogoSecret() {
  const mark = document.querySelector(".site-header .wordmark");
  if (!mark || !/(^|\/)(index\.html)?$/.test(location.pathname)) return;
  // Sound on: have the sting ready for the fifth tap, once the page is
  // quiet (Safari has no requestIdleCallback: a short wait instead).
  if (soundOn()) {
    if (window.requestIdleCallback) requestIdleCallback(loadSting, { timeout: 3000 });
    else setTimeout(loadSting, 1500);
  }
  let taps = [];
  mark.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return; // "open in a new tab" still works
    e.preventDefault();
    if (soundOn()) loadSting(); // ready by the fifth tap
    window.scrollTo({ top: 0, behavior: REDUCE_MOTION ? "auto" : "smooth" });
    const at = performance.now();
    taps = taps.filter((tap) => at - tap < 3000).concat(at);
    if (taps.length < LOGO_TAPS) return;
    taps = [];
    writeJSON(LOGO_KEY, Date.now());
    // Plays, and raises the sun in time with it; no sound, the sun still rises
    if (soundOn()) playSting().then((ok) => { if (!ok) stingRise(); });
    else stingRise();
    confetti(mark);
    buzz([40, 30, 40, 30, 120]);
    checkBadges();
  });
}

/* ---------- The About page secret ----------
   On the About page, tapping the Chihuahua's portrait makes him headbutt
   toward the finger: his special move from the character sheet. Five
   taps within 3 seconds and he gets his petting: a happy wiggle,
   confetti and the hidden "Petting achieved" badge. With "reduce motion"
   nothing moves (style.css), but the badge still counts. Pointer-only,
   like the sun-tap secret: the portrait is decoration to a screen reader. */
const MOOSE_TAPS = 5;
function setUpMooseAttack() {
  const dog = document.querySelector(".party__icon .party__dog");
  const icon = dog && dog.closest(".party__icon");
  if (!icon) return;
  let taps = [];
  // Each animation class comes off when it finishes, so it can play again
  icon.addEventListener("animationend", () => icon.classList.remove("party__icon--bump", "party__icon--petted"));
  icon.addEventListener("click", (e) => {
    const at = performance.now();
    taps = taps.filter((tap) => at - tap < 3000).concat(at);
    icon.classList.remove("party__icon--bump", "party__icon--petted");
    void icon.offsetWidth; // lets the same animation start over
    if (taps.length < MOOSE_TAPS) {
      // Lean toward the finger: up to 4px from the middle of the portrait
      const r = icon.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const far = Math.hypot(dx, dy) || 1;
      const push = e.clientX || e.clientY ? 4 : 0; // a keyboard "click" has no place
      icon.style.setProperty("--bump-x", `${((dx / far) * push).toFixed(1)}px`);
      icon.style.setProperty("--bump-y", `${(push ? (dy / far) * push : -4).toFixed(1)}px`);
      icon.classList.add("party__icon--bump");
      buzz(20);
      return;
    }
    taps = [];
    writeJSON(MOOSE_KEY, Date.now());
    icon.classList.add("party__icon--petted");
    confetti(icon);
    buzz([40, 30, 40, 30, 120]);
    checkBadges();
  });
}

// Pauses the sky's CSS animations (stars, aurora, sun, moon, windmill...)
// while the hero is scrolled out of view; they pick up where they were.
// The critters (geese, buntings, the jet...) are moved by JavaScript's
// element.animate(), which the CSS pause can't reach, so those are paused
// and played here, and no new ones set off while it's asleep (the critter
// timer in setUpCritters checks horizon--asleep).
function setUpSkySleep(scene) {
  if (!("IntersectionObserver" in window)) return;
  let held = [];
  new IntersectionObserver(([entry]) => {
    const asleep = !entry.isIntersecting;
    scene.classList.toggle("horizon--asleep", asleep);
    if (!scene.getAnimations) return;
    if (asleep) {
      held = scene.getAnimations({ subtree: true }).filter(
        (a) => a.playState === "running" && !(window.CSSAnimation && a instanceof CSSAnimation) && !(window.CSSTransition && a instanceof CSSTransition)
      );
      held.forEach((a) => a.pause());
    } else {
      held.forEach((a) => { if (a.playState === "paused") a.play(); });
      held = [];
    }
  }).observe(scene);
}

// The footer's big logo breathes (style.css), but an SVG's insides are
// redrawn by the page itself every frame, so it holds still while it's
// scrolled out of view (.logo--asleep), like the sky above.
function setUpLogoSleep() {
  if (!("IntersectionObserver" in window)) return;
  const watch = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle("logo--asleep", !e.isIntersecting));
  });
  document.querySelectorAll(".site-footer .logo").forEach((logo) => {
    logo.classList.add("logo--asleep"); // asleep until it first scrolls into view
    watch.observe(logo);
  });
}

function setUpHorizon() {
  const scene = document.querySelector("[data-horizon]");
  const readout = document.querySelector("[data-horizon-readout]");
  const badge = document.querySelector("[data-horizon-badge]");

  // Draws the sky, theme and readout for moment "t". "ahead" is how far
  // a swipe has moved it from now in ms, or null when it's live.
  function paint(t, ahead) {
    const swiped = ahead != null;
    const alt = sunAltitude(t);
    const day = sunDay(t);
    const isDay = alt >= SUNRISE_ALT;
    const season = seasonOf(day);
    applyTheme(isDay);
    document.documentElement.style.setProperty("--season", season.toFixed(3));

    // The badge for the longest and shortest days of the year.
    if (badge) {
      const which = solsticeToday(t);
      if (which && day.rise && day.set) {
        // From sunset on the shortest day it's The Long Night (see
        // longNightAt). The daylight part is a separate span so phones
        // can hide it (see .horizon__badge-extra in style.css).
        const longNight = which === "shortest" && t >= day.set;
        const label = longNight ? "The Long Night" : `${which === "longest" ? "Longest" : "Shortest"} day of the year`;
        badge.replaceChildren(label, el("span", "horizon__badge-extra", ` · ${hoursMins(day.set - day.rise)} of light`));
        badge.classList.toggle("horizon__badge--long-night", longNight);
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }

    // Golden hour warming: as the sun comes down through GOLDEN_DEG
    // (and back up after sunrise) --warm climbs from 0 to 1 and style.css
    // blends the sky toward clay. It goes by the sun's height, not the
    // clock, so it lasts as long as the real golden hour: longer in
    // winter, when the sun at 52° N slides along the horizon. Set only
    // when it changes, in small steps, because it sits on the whole page.
    const warm = isDay ? Math.round(Math.max(0, Math.min(1, 1 - alt / GOLDEN_DEG)) * 50) / 50 : 0;
    if (warm !== lastWarm) {
      lastWarm = warm;
      document.documentElement.style.setProperty("--warm", warm.toFixed(2));
    }

    // While the opening spin is playing, it moves the sun instead.
    if (scene && (!spinning || swiped)) placeSun(scene, t);
    if (scene) paintWeather(scene, t);
    if (!swiped && !spinning) skyIcon(scene);

    if (readout) {
      const left = readout.children[0];
      const right = readout.children[1];
      let l, r;
      if (swiped) {
        [l, r] = swipeLine(t, ahead);
      } else if (isDay) {
        const set = sunsetOf(t, day);
        l = takeTurns([
          eclipseLine(t), rainbowLine(t), sunDogLine(t), thirdDogLine(t), pillarLine(t), beltLine(t), lightHourLine(t) || `Sun's up ${overHere()}`,
          shadowLine(t), dayLengthLine(t), dayVenusLine(t), weatherLine(), frostLine(t), driftLine(t), smokeLine(t),
        ]);
        r = set ? `Sets ${clock(new Date(set))} · ${hoursMins(set - t)} of light left` : "No sunset today";
      } else if (day.rise && t < day.rise) {
        // Night: tonight's moon, and when the sun comes back
        l = takeTurns([eclipseLine(t), beltLine(t), pillarLine(t), issLine(t), moonLine(t), lightHourLine(t), showerLine(t), auroraLine(t), weatherLine(), driftLine(t), smokeLine(t)]);
        r = `Sun's up at ${clock(new Date(day.rise))}`;
      } else {
        // After sunset: tomorrow's sunrise
        const tomorrow = sunDay(new Date(day.end + 60000));
        l = takeTurns([eclipseLine(t), beltLine(t), pillarLine(t), issLine(t), moonLine(t), lightHourLine(t), showerLine(t), auroraLine(t), weatherLine(), driftLine(t), smokeLine(t)]);
        r = tomorrow.rise ? `Sun's back at ${clock(new Date(tomorrow.rise))}` : day.rise ? "No sunrise tomorrow" : "No sunrise today";
      }
      const changed = setLine(left, l, swiped);
      if (setLine(right, r, true) || changed) fitReadout(readout);
    }
  }

  // The regular update (every few seconds, so the readout can take
  // turns); a swipe in progress keeps the sky instead.
  function tick() {
    if (!swiping) paint(now(), null);
  }

  // The first placing must not ease: style.css keeps the sun hidden until
  // "horizon--placed", and "horizon--spin" keeps the slow CSS easing off,
  // so the sun simply appears in the right place. The easing comes on two
  // frames later (or when the opening spin ends).
  if (scene) scene.classList.add("horizon--spin");
  if (scene && shouldSpin()) spinSun(scene);
  if (scene) {
    const shownTime = setUpSwipe(scene, paint);
    setUpLand(scene);
    setUpWeather(scene);
    loadIss().then(() => { if (issOrbit) tick(); }); // place it as soon as the orbit arrives
    setUpMeteors(scene, now);
    loadExtras().then(() => setUpCritters(scene, shownTime), () => {}); // in extras.js
    setUpSkyTaps(scene, shownTime);
    setUpMotion(scene, shownTime);
    setUpMouseSky(scene);
    setUpSkySleep(scene);
  }
  tick();
  if (scene) {
    scene.classList.add("horizon--placed");
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!spinning && !swiping) settleSky(scene);
    }));
  }
  setUpThemeToggle(tick);
  setInterval(tick, READOUT_TURN_MS);
  // A turned phone or a font arriving late changes what fits
  addEventListener("resize", () => fitReadout(readout));
  document.fonts?.ready.then(() => fitReadout(readout));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tick();
  });
}

/* ======================================================================
   SKY THIS WEEK
   ----------------------------------------------------------------------
   The card under the home hero lists what's coming up in the sky over
   the next seven days, all worked out on the phone from the same sky
   maths as the horizon (no internet): which planets are up tonight, the
   moon's phases, the moon passing a planet, meteor shower peaks,
   eclipses, equinoxes and solstices, and how sunset moves this week. It
   follows "See your sky" too. Under it is the wish counter: shooting
   stars caught on this phone, with a badge at 1, 10, 25, 50 and 100.
   ====================================================================== */
const FULL_MOON_NAMES = ["Wolf", "Snow", "Worm", "Pink", "Flower", "Strawberry", "Buck", "Sturgeon", "Harvest", "Hunter's", "Beaver", "Cold"];
const WISH_BADGES = [[1, "First wish"], [10, "Stargazer"], [25, "Night owl"], [50, "Star catcher"], [100, "Meteor master"]];
const NEAR_MOON_DEG = 5; // the moon passing closer than this to a planet makes the list
const NEAR_PLANETS_DEG = 2.5; // and two planets closer than this
const GLARE_DEG = 15; // a planet closer than this to the sun is lost in its glare
const HOUR_MS = 3600000;

function wishCount() {
  try {
    return parseInt(localStorage.getItem(WISHES_KEY), 10) || 0;
  } catch (e) {
    return 0;
  }
}

// "Today", "Tomorrow" or "Sat Oct 18", in the sky's time zone.
function dayLabel(ms, today) {
  const p = localParts(new Date(ms));
  const ahead = Math.round((zoneMidnight(p.y, p.m, p.d) - today) / 86400000);
  if (ahead === 0) return "Today";
  if (ahead === 1) return "Tomorrow";
  return `${p.weekday} ${MONTHS[p.m - 1]} ${p.d}`;
}

// "Jupiter", "Jupiter and Saturn", "Mars, Jupiter and Saturn"
function listWords(words) {
  return words.length < 3 ? words.join(" and ") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
}

// Everything worth a look in the 7 days from the start of t's day:
// a list of { at, when, text }, in order.
function skyWeek(t) {
  const p = localParts(t);
  const start = zoneMidnight(p.y, p.m, p.d);
  const end = start + 7 * 86400000;
  const events = [];
  // "look" is when to go out and look (for the cloud forecast), if it's something to see
  const add = (at, text, when, look) => events.push({ at, text, when: when || dayLabel(at, start), look });
  const north = YXE.lat >= 0;

  // Narrows a change (f goes from below 0 to 0 or above) between a and b
  // down to under a second.
  const narrow = (f, a, b) => {
    for (let i = 0; i < 13; i++) {
      const mid = (a + b) / 2;
      if (f(new Date(mid)) < 0) a = mid; else b = mid;
    }
    return b;
  };

  // Planets and the sun on the sky's map (radians), for a moment
  const planetsAt = (when) => PLANETS.map((planet) => {
    const [ra, dec] = planetRaDec(planet.orbit, when);
    return { name: planet.name, ra: ra * D2R, dec: dec * D2R };
  });
  const sunGap = (body, sun) => skyGap(body.ra, body.dec, sun.ra, sun.dec); // degrees

  // When to look for something at moment "at": after dark that evening
  // or before dawn that morning, whichever has it higher (6°+).
  const viewing = (at, raDeg, decDeg) => {
    const day = sunDay(new Date(at));
    if (!day.rise || !day.set) return null;
    const evening = day.set + HOUR_MS, morning = day.rise - HOUR_MS;
    const eveAlt = altAz(raDeg, decDeg, new Date(evening)).alt;
    const mornAlt = altAz(raDeg, decDeg, new Date(morning)).alt;
    if (Math.max(eveAlt, mornAlt) < 6) return null;
    return eveAlt >= mornAlt ? { at: evening, words: "after dark" } : { at: morning, words: "before dawn" };
  };

  // Tonight's planets: up an hour after sunset, clear of the glare
  const today = sunDay(new Date(start + 12 * HOUR_MS));
  if (today.set) {
    const dusk = new Date(today.set + HOUR_MS);
    const sun = sunPosition(dusk);
    const up = planetsAt(dusk).filter((b) => sunGap(b, sun) > GLARE_DEG && altAz(b.ra * R2D, b.dec * R2D, dusk).alt > 6);
    add(start, up.length ? `${listWords(up.map((b) => b.name))} ${up.length > 1 ? "are" : "is"} up after dark` : "No bright planets up after dark", "Tonight", up.length ? dusk.getTime() : null);
  }

  // Step through the week an hour at a time, keeping last hour's numbers
  // to spot the moments things change.
  const phaseOff = (q) => (when) => ((moonPhase(when) - q + 1.5) % 1) - 0.5; // -0.5..0.5, 0 at phase q
  let prev = null;
  for (let at = start; at <= end; at += HOUR_MS) {
    const when = new Date(at);
    const sun = sunPosition(when);
    const moon = moonRaDec(when);
    const planets = planetsAt(when);
    const nowStep = {
      at,
      phase: moonPhase(when),
      dec: sun.dec,
      moonGaps: planets.map((b) => skyGap(moon.ra, moon.dec, b.ra, b.dec)),
      pairGaps: planets.map((a, i) => planets.map((b, j) => (j > i ? skyGap(a.ra, a.dec, b.ra, b.dec) : Infinity))),
      glare: planets.map((b) => sunGap(b, sun) < GLARE_DEG),
      planets,
    };
    if (prev) {
      // The moon's quarters
      [0, 0.25, 0.5, 0.75].forEach((q) => {
        const f = phaseOff(q);
        const a = f(new Date(prev.at)), b = f(when);
        if (a < 0 && b >= 0 && b - a < 0.2) {
          const exact = narrow(f, prev.at, at);
          const m = localParts(new Date(exact)).m;
          add(exact, [
            "New moon · darkest nights for stars",
            "First quarter moon · half lit in the evening",
            `Full moon · the ${FULL_MOON_NAMES[m - 1]} Moon`,
            "Last quarter moon · half lit before dawn",
          ][q * 4]);
        }
      });
      // Equinoxes (the sun crosses the equator)
      if ((prev.dec < 0) !== (sun.dec < 0)) {
        const spring = (sun.dec > 0) === north;
        add(at, `${spring ? "Spring" : "Fall"} equinox · day and night almost equal`);
      }
      // Solstices (the sun turns back)
      if (prev.turn != null) {
        const turn = sun.dec - prev.dec;
        if ((turn < 0) !== (prev.turn < 0)) {
          const longest = (prev.turn > 0) === north;
          add(at, longest ? "Summer solstice · the longest day of the year" : "Winter solstice · the shortest day, the light comes back from here");
        }
      }
    }
    nowStep.turn = prev ? sun.dec - prev.dec : null;
    // A close pass is the hour with the smallest gap (a dip between the
    // hour before and after), so it's judged one hour late.
    if (prev && prev.before) {
      planets.forEach((b, i) => {
        const g = prev.moonGaps[i];
        if (g < NEAR_MOON_DEG && g <= prev.before.moonGaps[i] && g < nowStep.moonGaps[i] && !prev.glare[i]) {
          const pl = prev.planets[i];
          const look = viewing(prev.at, pl.ra * R2D, pl.dec * R2D);
          if (look) add(look.at, `Moon near ${b.name} · about ${Math.max(1, Math.round(g))}° apart, ${look.words}`, null, look.at);
        }
        for (let j = i + 1; j < planets.length; j++) {
          const pg = prev.pairGaps[i][j];
          if (pg < NEAR_PLANETS_DEG && pg <= prev.before.pairGaps[i][j] && pg < nowStep.pairGaps[i][j] && !prev.glare[i] && !prev.glare[j]) {
            const pl = prev.planets[i];
            const look = viewing(prev.at, pl.ra * R2D, pl.dec * R2D);
            if (look) add(look.at, `${b.name} and ${planets[j].name} close together · ${pg.toFixed(1)}° apart, ${look.words}`, null, look.at);
          }
        }
      });
    }
    nowStep.before = prev ? { moonGaps: prev.moonGaps, pairGaps: prev.pairGaps } : null;
    prev = nowStep;
  }

  // Meteor shower peaks (the morning after the best night)
  for (const shower of SHOWERS) {
    for (const y of [p.y, p.y + 1]) {
      const peak = zoneMidnight(y, shower.m, shower.d) + 6 * HOUR_MS;
      if (peak < start || peak >= end) continue;
      const bright = moonLit(moonPhase(new Date(peak))) > 0.6 && moonAltitude(new Date(peak)) > 0;
      add(peak, `${shower.name} meteor shower peaks before dawn · up to ${shower.zhr} an hour${bright ? ", bright moon" : " in a dark sky"}`, null, peak - 2 * HOUR_MS);
    }
  }

  // Eclipses that can be seen from here, checked every 15 minutes
  let ecl = null;
  for (let at = start; at <= end + 15 * 60000; at += 15 * 60000) {
    const e = at <= end ? visibleEclipse(new Date(at)) : null;
    if (e && (!ecl || e.share > ecl.share)) ecl = { ...e, at };
    else if (!e && ecl) {
      add(ecl.at, `${ecl.total ? "Total" : "Partial"} ${ecl.kind} eclipse · deepest at ${clock(new Date(ecl.at))}`, null, ecl.at);
      ecl = null;
    }
  }

  // The space station's best passes (if its orbit has loaded): the five
  // that climb highest, at least ISS_WEEK_ALT
  issPasses(Math.max(start, t.getTime()), end)
    .filter((pass) => pass.peak >= ISS_WEEK_ALT)
    .sort((a, b) => b.peak - a.peak)
    .slice(0, 5)
    .forEach((pass) => {
      const mins = Math.max(1, Math.round((pass.end - pass.start) / 60000));
      add(pass.start, `Space station passes over · ${clock(new Date(pass.start))}, ${compassName(pass.from)} to ${compassName(pass.to)}, up to ${Math.round(pass.peak)}° for ${mins} min`, null, pass.start);
    });

  // Northern lights: NOAA's forecast (if it has loaded) for the next 3
  // days, in 3-hour blocks. A night makes the list when a properly dark
  // block (sun 12° down) reaches the Kp the lights need here.
  if (kpCast) {
    const need = auroraKp();
    const nights = new Map(); // that evening's day label -> the strongest dark block
    kpCast.forEach(([from, k]) => {
      const mid = from + BLOCK_MS / 2;
      if (from + BLOCK_MS < t.getTime() || mid < start || mid >= end || k < need) return;
      if (sunAltitude(new Date(mid)) > -12) return;
      const night = dayLabel(mid - 12 * HOUR_MS, start); // after midnight still counts as that night
      const best = nights.get(night);
      if (!best || k > best.k) nights.set(night, { mid, k });
    });
    const name = YXE.lat >= 0 ? "Northern" : "Southern";
    nights.forEach(({ mid, k }, night) => {
      add(mid, `${name} lights ${k >= need + 1 ? "likely" : "possible"} · Kp ${Math.round(k * 10) / 10} forecast, best around ${clock(new Date(mid))}`, night === "Today" ? "Tonight" : night, mid);
    });
  }

  events.sort((a, b) => a.at - b.at);

  // How sunset moves over the week
  const last = sunDay(new Date(start + 6 * 86400000 + 12 * HOUR_MS));
  if (today.set && last.set) {
    const lp = localParts(new Date(last.set));
    events.push({ at: end, when: "This week", text: `Sunset goes from ${clock(new Date(today.set))} today to ${clock(new Date(last.set))} by ${lp.weekday}` });
  }
  return events;
}

// The wish counter under the list.
function showWishes(node) {
  if (!node) return;
  const count = wishCount();
  if (!count) {
    node.replaceChildren("On a dark night, tap a shooting star to make a wish.");
    return;
  }
  const earned = WISH_BADGES.filter(([n]) => count >= n);
  const next = WISH_BADGES.find(([n]) => count < n);
  const badges = el("span", "sky-week__badges");
  earned.forEach(([, name]) => badges.append(el("span", "sky-week__badge", name)));
  node.replaceChildren(
    el("strong", "", `${count} ${count === 1 ? "wish" : "wishes"} on this phone`),
    badges,
    next ? el("span", "sky-week__next", `Next badge at ${next[0]}`) : ""
  );
}

// The full list lives in the "Sky this week" dialog; its first line also
// shows in the home page's ticker ("Sky: Tonight: Saturn is up after
// dark"), which opens the dialog. (The old folding box remembered open or
// closed in "kelbo.skyWeekOpen"; that's no longer read.)
function setUpSkyWeek() {
  const box = document.querySelector("[data-sky-week]");
  if (!box) return;
  const list = box.querySelector("[data-sky-week-list]");
  const note = box.querySelector("[data-sky-week-note]");
  const next = document.querySelector("[data-sky-week-next]");
  const draw = () => {
    list.replaceChildren(...skyWeek(now()).map((e) => {
      const row = el("li", "sky-week__item");
      const what = el("span", "sky-week__what", e.text);
      // The cloud forecast for when to look, for the next week or so
      const cloud = e.look != null && e.look > Date.now() - HOUR_MS ? cloudAt(e.look) : null;
      if (cloud != null) {
        const [kind, words] = cloud < 30 ? ["clear", "Clear sky"] : cloud < 70 ? ["some", "Some cloud"] : ["cloudy", "Cloudy"];
        what.append(" ", el("span", `sky-week__cloud sky-week__cloud--${kind}`, words));
      }
      row.append(el("span", "sky-week__when", e.when), what);
      return row;
    }));
    let words = `Worked out on this phone for ${YXE.home ? "Saskatoon" : "your sky"}.`;
    // The space station's orbit comes from CelesTrak; say how fresh it is
    if (issOrbit) {
      const made = new Date(issOrbit.epoch).toLocaleDateString(undefined, { month: "short", day: "numeric" });
      words += ` Space station orbit from CelesTrak (${made}); its times can shift by a minute.`;
    }
    if (cloudCast) words += " Cloud forecast from Open-Meteo.";
    if (kpCast) words += " Northern lights forecast from NOAA.";
    if (note) note.textContent = words;
    // The ticker shows the first thing coming up as its one line
    const first = list.firstElementChild;
    if (next && first) next.textContent = first.children[0].textContent + ": " + first.children[1].firstChild.textContent;
  };
  // After the page has drawn, so it doesn't hold up the opening spin
  setTimeout(() => {
    draw();
    showWishes(box.querySelector("[data-wishes]"));
    // Again once the station's orbit and the forecasts are in
    Promise.allSettled([loadIss(), loadClouds(), loadKpCast()]).then(draw);
  }, 0);
}

/* ======================================================================
   MEMORY CARD ("Continue?")
   ----------------------------------------------------------------------
   When you tap Play on a game, the phone remembers which one. Next time
   you open the home page it offers to pick up where you left off.
   Everything stays in the browser; nothing is sent anywhere.
   ====================================================================== */
const LAST_KEY = "kelbo.lastPlayed";
const VISITS_KEY = "kelbo.visits";

function readJSON(key) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch (e) {
    return null;
  }
}

// A saved list (the days visited, the pages opened, the games played).
// Anything else found under that name, such as a number, counts as an
// empty list, so one spoiled value can't stop the page being built.
function readList(key) {
  const value = readJSON(key);
  return Array.isArray(value) ? value : [];
}

function writeJSON(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

function agoText(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 30) return `${days} days ago`;
  return "a while ago";
}

// The "last played" game is kept in the browser, and the home page turns it
// back into a button, so it is only trusted when it points at one of our own
// addresses: this site, or a game at <name>.longlight.games. It is checked
// both when it is saved and when it is read back, so a link to anywhere else
// is never saved and never shown (even if some other bug let a page add a
// fake Play button).
function isOurLink(href) {
  try {
    const url = new URL(href, location.href);
    if (url.origin === location.origin) return true;
    return url.protocol === "https:" && (url.hostname === "longlight.games" || url.hostname.endsWith(".longlight.games"));
  } catch (e) {
    return false;
  }
}

// The same for its cover: only a picture from this site's assets folder.
function isOurPicture(src) {
  return /^assets\/[\w./@-]+$/.test(src || "") && !src.includes("..");
}

function rememberPlays() {
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a.button--play, a.tile__play, a.today__game");
    if (!link || !isOurLink(link.href)) return;
    const card = link.closest(".project");
    const titleEl = card && card.querySelector(".project__title");
    const img = card && card.querySelector(".project__cover img");
    const previous = readJSON(LAST_KEY);
    const image = img ? img.getAttribute("src") : (link.dataset.image || (previous && previous.image) || "");
    writeJSON(LAST_KEY, {
      title: titleEl ? titleEl.textContent : (link.dataset.title || (previous && previous.title) || "a game"),
      link: link.href,
      image: isOurPicture(image) ? image : "",
      at: Date.now(),
    });
    notePlayed(titleEl ? titleEl.textContent : link.dataset.title);
  });
}

// Whether the last game played may still be offered here. A game that has
// left the site is forgotten; a Supporter game (Level 2) is offered only to
// a Supporter. Pages on this site itself are always fine.
async function mayContinue(link, projects) {
  const host = (href) => new URL(href, location.href).hostname;
  if (host(link) === location.hostname) return true;
  const game = projects.find((p) => p.link && host(p.link) === host(link));
  if (!game) {
    writeJSON(LAST_KEY, null);
    return false;
  }
  return game.supporters !== true || askSupporter();
}

// "projects" is every project on the site, Supporter games included.
async function setUpContinue(projects) {
  const box = document.querySelector("[data-continue]");
  if (!box) return;

  // Count visits (once per browser session, so reloads don't count).
  let visits = Number(readJSON(VISITS_KEY)) || 0;
  try {
    if (!sessionStorage.getItem("kelbo.counted")) {
      visits += 1;
      writeJSON(VISITS_KEY, visits);
      sessionStorage.setItem("kelbo.counted", "1");
    }
  } catch (e) {}

  const last = readJSON(LAST_KEY);
  if (!last || !last.link) return;
  // A saved link that isn't one of ours is thrown away, not shown.
  if (!isOurLink(last.link)) return writeJSON(LAST_KEY, null);
  if (!isOurPicture(last.image)) last.image = "";
  if (!(await mayContinue(last.link, projects))) return;

  box.querySelector("[data-continue-title]").textContent = last.title;
  box.querySelector("[data-continue-when]").textContent = `Last played ${agoText(Date.now() - last.at)}`;
  box.querySelector("[data-continue-visit]").textContent = visits > 1 ? `· visit #${visits}` : "";
  const cover = box.querySelector("[data-continue-cover]");
  if (last.image) setPicture(cover, last.image);
  else cover.remove();
  const link = box.querySelector("[data-continue-link]");
  link.href = last.link;
  link.dataset.title = last.title;
  link.dataset.image = last.image || "";
  link.setAttribute("aria-label", "Continue " + last.title);
  box.querySelector("[data-continue-clear]").addEventListener("click", () => {
    writeJSON(LAST_KEY, null);
    box.hidden = true;
    box.classList.remove("is-on");
  });
  box.hidden = false;
  box.classList.add("is-on");
}

/* ---------- "Lately" strip (the home ticker) ----------
   One Games line and one Lab line (Kelbo, 16 Dec 2026; it was "Now
   building" with games only). Games: the items in now.json (each can have
   a "link"), joined on one line. Lab: the newest item in lab.json with a
   "date" (the later one in the file on a tie), its title up to the first
   colon, linking to its own page. Each line shows if its file loads; the
   strip hides only if neither does. */
async function fetchJson(path) {
  try {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    return await response.json();
  } catch (err) {
    // Most likely a typo in the file. That line just stays out.
    console.error("Couldn't load " + path + ":", err);
    return null;
  }
}

// "Erdős proofs checked, vol. 4: #786, #1002 ..." -> "Erdős proofs checked, vol. 4"
function labShortTitle(title) {
  const head = String(title).replace(/\u00a0/g, " ").split(": ")[0].trim();
  const letters = Array.from(head);
  return letters.length > 70 ? letters.slice(0, 69).join("").trimEnd() + "\u2026" : head;
}

function newestLabItem(raw) {
  if (!Array.isArray(raw)) return null;
  let best = null;
  raw.forEach((entry) => {
    const date = entry && typeof entry.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? entry.date : "";
    const item = date ? cleanLabItem(entry) : null;
    if (item && !item.replacedBy && (!best || date >= best.date)) best = { item, date };
  });
  return best && best.item;
}

async function setUpNow() {
  const box = document.querySelector("[data-now]");
  if (!box) return;
  const list = box.querySelector("[data-now-list]");
  const [now, lab] = await Promise.all([fetchJson("now.json"), fetchJson("lab.json")]);

  const line = (key, links) => {
    const item = el("li", "ticker__line");
    item.append(el("span", "ticker__key", key));
    links.forEach((it, i) => {
      if (i > 0) item.append(el("span", "ticker__sep", " \u00b7 "));
      const href = safeAddress(it.link);
      if (href) {
        const link = el("a", null, it.text);
        link.href = href;
        item.append(link);
      } else {
        item.append(el("span", null, it.text));
      }
    });
    list.append(item);
  };

  // The games line has room for the first two
  const games = now && Array.isArray(now.items) ? now.items.filter((it) => it && typeof it.text === "string" && it.text).slice(0, 2) : [];
  if (games.length) line("Games", games);
  const paper = newestLabItem(lab);
  if (paper) line("Lab", [{ text: labShortTitle(paper.title), link: labItemPage(paper) }]);

  if (list.children.length === 0) {
    box.hidden = true;
    return;
  }
  reveal(box);
}

/* ---------- US market days ----------
   For the market light below and the briefs page. The same sums as
   .github/scripts/market-days.mjs, which the robots use and the live site
   doesn't have. Change both; a test compares them. */

function easterSunday(year) {
  // The "anonymous Gregorian" method: gives month (3 or 4) and day.
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}
function marketHolidays(year) {
  const ymd = (d) => d.toISOString().slice(0, 10);
  const date = (m, d) => new Date(Date.UTC(year, m - 1, d));
  // The nth weekday of a month (weekday 0 = Sunday); n = -1 for the last.
  const nth = (m, weekday, n) => {
    if (n > 0) {
      const first = date(m, 1);
      return date(m, 1 + ((weekday - first.getUTCDay() + 7) % 7) + 7 * (n - 1));
    }
    const last = new Date(Date.UTC(year, m, 0));
    return new Date(Date.UTC(year, m - 1, last.getUTCDate() - ((last.getUTCDay() - weekday + 7) % 7)));
  };
  const observed = (d, newYears = false) => {
    const w = d.getUTCDay();
    if (w === 6) return newYears ? null : new Date(d.getTime() - 864e5);
    if (w === 0) return new Date(d.getTime() + 864e5);
    return d;
  };
  const goodFriday = new Date(easterSunday(year).getTime() - 2 * 864e5);
  return [
    observed(date(1, 1), true), // New Year's Day
    nth(1, 1, 3), // Martin Luther King Jr. Day: 3rd Monday of January
    nth(2, 1, 3), // Washington's Birthday: 3rd Monday of February
    goodFriday,
    nth(5, 1, -1), // Memorial Day: last Monday of May
    observed(date(6, 19)), // Juneteenth
    observed(date(7, 4)), // Independence Day
    nth(9, 1, 1), // Labor Day: 1st Monday of September
    nth(11, 4, 4), // Thanksgiving: 4th Thursday of November
    observed(date(12, 25)), // Christmas
  ].filter(Boolean).map(ymd);
}

// Is "2026-11-27" a day the US market is open (a weekday, not a holiday)?
function isMarketDay(ymd) {
  const day = new Date(ymd + "T12:00:00Z").getUTCDay();
  return day !== 0 && day !== 6 && !marketHolidays(Number(ymd.slice(0, 4))).includes(ymd);
}

// When the market closes on a day it's open, in minutes after midnight in New
// York: 4:00 pm, or 1:00 pm on July 3, Christmas Eve and the day after
// Thanksgiving (the Friday that falls on November 23 to 29).
function marketClose(ymd) {
  const friday = new Date(ymd + "T12:00:00Z").getUTCDay() === 5;
  const early = /-(07-03|12-24)$/.test(ymd) || (friday && /-11-2[3-9]$/.test(ymd));
  return (early ? 13 : 16) * 60;
}

/* ---------- Market light on the Trading desk card ----------
   NYSE hours: 9:30 to the close, New York time, on the days it's open. */
function setUpMarketLight() {
  const node = document.querySelector("[data-market]");
  if (!node) return;
  function tick() {
    const p = localParts(now(), "America/New_York");
    const mins = p.h * 60 + p.min;
    const today = [p.y, p.m, p.d].map((n) => String(n).padStart(2, "0")).join("-"); // "2026-12-24"
    const open = isMarketDay(today) && mins >= 9 * 60 + 30 && mins < marketClose(today);
    node.textContent = open ? "Market open" : "Market closed";
    node.classList.toggle("is-open", open);
  }
  tick();
  setInterval(tick, 60000);
}

/* ---------- USD/CAD on the Trading page ----------
   The Bank of Canada's daily average exchange rate (free, no key, and it
   lets browsers ask). It's published once each business day, late in the
   afternoon, so it's yesterday's or today's average, never a live quote:
   the line says so and shows the date. The last two days give the move. */
const FX_KEY = "kelbo.fx";
const FX_MS = 3 * 60 * 60 * 1000; // ask the bank again after 3 hours
const FX_URL = "https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json?recent=2";

function setUpFx() {
  const node = document.querySelector("[data-fx]");
  if (!node) return;
  cachedFetch(FX_KEY, FX_MS, FX_URL, (d) =>
    // Oldest first: [{date: "2026-10-29", rate: 1.3948}, {date: "2026-10-30", ...}]
    (d.observations || [])
      .map((o) => ({ date: o.d, rate: parseFloat(o.FXUSDCAD && o.FXUSDCAD.v) }))
      .filter((o) => /^\d{4}-\d{2}-\d{2}$/.test(o.date) && Number.isFinite(o.rate))
      .sort((a, b) => (a.date < b.date ? -1 : 1))
  )
    .then((list) => {
      const last = list[list.length - 1];
      // Nothing usable: the line stays blank (it still holds its space, so
      // hiding it now would make the page jump; see .fx in style.css).
      if (!last) return;
      const day = new Date(last.date + "T12:00:00Z").toLocaleDateString("en-CA", {
        weekday: "short", month: "short", day: "numeric", timeZone: "UTC",
      });
      node.replaceChildren(
        el("span", "fx__pair", "USD/CAD"),
        el("strong", "fx__rate", last.rate.toFixed(4))
      );
      const prev = list[list.length - 2];
      if (prev) {
        const pct = ((last.rate - prev.rate) / prev.rate) * 100;
        const move = Math.abs(pct) < 0.005 ? "flat" : `${pct > 0 ? "up" : "down"} ${Math.abs(pct).toFixed(2)}%`;
        node.append(el("span", "fx__move", move));
      }
      node.append(el("span", "fx__note", `Bank of Canada daily average for ${day}, not a live quote`));
      node.hidden = false;
    })
    .catch(() => {}); // the bank didn't answer: the line just stays blank
}

/* ======================================================================
   NEW BRIEF ALERT
   ----------------------------------------------------------------------
   For an hour after the pre-market brief goes out each morning, every
   page shows a flashing dot on the Trading link in the header, and the
   brief's card gets a flashing "New" badge (both drawn in style.css from
   data-brief-new on <html>). The time comes from briefs/latest.json, which
   the brief robot stamps when it writes a brief. A page left open checks
   again every few minutes, so it notices a brief that lands while you're
   looking at it, and the dot goes away by itself when the hour is up.
   ====================================================================== */
const BRIEF_NEW_MS = 60 * 60 * 1000; // how long a brief counts as new
const BRIEF_CHECK_MS = 5 * 60 * 1000; // how often an open page checks again

// True if this index entry went out less than an hour ago (real time,
// not the ?at= sky preview).
function briefIsNew(entry) {
  const sent = entry && Date.parse(entry.time);
  if (!Number.isFinite(sent)) return false;
  const age = Date.now() - sent;
  return age >= 0 && age < BRIEF_NEW_MS;
}

function setUpBriefAlert() {
  const root = document.documentElement;
  let clearTimer = 0;

  function show(isNew, entry) {
    if (isNew) root.dataset.briefNew = "";
    else delete root.dataset.briefNew;
    // Screen readers hear "Trading, new brief" while the dot shows.
    document.querySelectorAll('.nav a[href="trading.html"]').forEach((link) => {
      let note = link.querySelector(".nav__new");
      if (isNew && !note) link.append(el("span", "visually-hidden nav__new", ", new brief"));
      if (!isNew && note) note.remove();
    });
    clearTimeout(clearTimer);
    if (isNew) clearTimer = setTimeout(() => show(false), Date.parse(entry.time) + BRIEF_NEW_MS - Date.now());
  }

  async function check() {
    if (document.visibilityState === "hidden") return;
    try {
      // latest.json is a few bytes ({date, time}); index.json (the list of
      // months, with the latest brief at the top) is only the fallback.
      let response = await fetch("briefs/latest.json", { cache: "no-cache" });
      if (!response.ok) response = await fetch("briefs/index.json", { cache: "no-cache" });
      if (!response.ok) return;
      const data = await response.json();
      const latest = data.latest || data;
      show(briefIsNew(latest), latest);
    } catch {
      // Offline or no briefs yet: just no dot.
    }
  }

  check();
  setInterval(check, BRIEF_CHECK_MS);
  document.addEventListener("visibilitychange", check);
}

/* ======================================================================
   BADGES
   ----------------------------------------------------------------------
   Little goals for visitors, earned by using the site: playing games,
   visiting at sunset or after dark, coming back, catching a shooting
   star. Each one is saved in this browser only (localStorage), and a
   small note pops up when one is earned. The home page lists them all
   ("Your badges"); the ones still to get show how to earn them.
   To add one, add a line to BADGES and a check in badgeChecks.
   ====================================================================== */
const BADGES = [
  { id: "first-game", name: "First game", hint: "Play any game" },
  { id: "three-games", name: "Arcade regular", hint: "Play 3 different games" },
  { id: "every-game", name: "Completionist", hint: "Play every Longlight game" },
  { id: "golden-hour", name: "Golden hour", hint: "Visit within half an hour of sunset" },
  { id: "early-riser", name: "Early riser", hint: "Visit in the hour after sunrise" },
  { id: "after-dark", name: "After dark", hint: "Visit once the sky is fully dark" },
  { id: "solstice", name: "Solstice", hint: "Visit on the longest or shortest day of the year" },
  { id: "long-night", name: "Long Night", hint: "Visit after sunset on the shortest day of the year, when the lanterns are lit" },
  { id: "regular", name: "Regular", hint: "Visit on 3 different days" },
  { id: "explorer", name: "Explorer", hint: "Open Games, Trading, Other and About" },
  { id: "wishmaker", name: "Wishmaker", hint: "Tap a shooting star on a dark night" },
  { id: "insider", name: "Insider", hint: "Read the devlog" },
  { id: "trainspotter", name: "Trainspotter", hint: "Tap the freight train as it rolls through" },
  { id: "aurora", name: "Northern lights", hint: "Visit on a night the aurora is out in the site's sky" },
  { id: "parade", name: "Parade marshal", hint: "A secret: something in the sky is hiding a party", secret: true },
  { id: "stock-car", name: "Checkered flag", hint: "A secret: something fast is out on the prairie", secret: true },
  { id: "lightkeeper", name: "Lightkeeper", hint: "A secret: the logo's sun on the home page likes attention", secret: true },
  { id: "home-base", name: "Home Base", hint: "A secret: someone left a light on after dark", secret: true },
  { id: "moose-attack", name: "Petting achieved", hint: "A secret: someone on the About page wants attention", secret: true },
];
const SPOTTED_KEY = "kelbo.spotted";   // sky things tapped: { train: time, car: time, home: time }
const LOGO_KEY = "kelbo.logoSecret";   // when the logo secret was found
const MOOSE_KEY = "kelbo.mooseAttack"; // when the About page secret was found

// Note a sky thing as spotted (the train, the stock car), then check badges.
function spot(what) {
  const seen = readJSON(SPOTTED_KEY) || {};
  if (!seen[what]) {
    seen[what] = Date.now();
    writeJSON(SPOTTED_KEY, seen);
  }
  checkBadges();
}
const BADGES_KEY = "kelbo.badges";     // { "first-game": time earned, ... }
// (The old folding badges box remembered open or closed in
// "kelbo.badgesOpen"; that's no longer read. The list is a dialog now.)
const PLAYED_KEY = "kelbo.played";     // titles of the games opened
const DAYS_KEY = "kelbo.days";         // the last few days visited, "2026-10-24"
const PAGES_KEY = "kelbo.pages";       // which section pages were opened
const GAME_COUNT_KEY = "kelbo.gameCount"; // how many games there are, for Completionist
// Tools is hidden for now (November 2026), so Explorer doesn't need it.
// The All page went in December 2026; Other took its place here.
const EXPLORER_PAGES = ["games.html", "trading.html", "other.html", "about.html"];

// Note a game as played (from Play it or Play here).
function notePlayed(title) {
  if (!title) return;
  const played = readList(PLAYED_KEY);
  if (!played.includes(title)) writeJSON(PLAYED_KEY, played.concat(title));
  checkBadges();
  keepStorage();
}

// Ask the browser not to clear this site's storage (badges, last played)
// when the phone runs low. Each game has its own address and asks for its own
// saves itself. Asked
// only when someone starts a game (Firefox shows a little prompt for it;
// Chrome and Safari decide quietly), once per page, and never an error.
let storageAsked = false;
async function keepStorage() {
  if (storageAsked || !navigator.storage || !navigator.storage.persist) return;
  storageAsked = true;
  try {
    if (!(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch (e) { /* not allowed here; the games' backup files still cover it */ }
}

// Is each badge earned right now? Sun badges use the real time (never a
// ?at= preview) and the sky the visitor is looking at (YXE).
function badgeChecks() {
  const played = readList(PLAYED_KEY).length;
  const count = readJSON(GAME_COUNT_KEY);
  const games = typeof count === "number" ? count : 0; // a bent stored value must not stop the page
  const days = readList(DAYS_KEY).length;
  const pages = readList(PAGES_KEY);
  const spotted = readJSON(SPOTTED_KEY) || {};
  const real = !new URLSearchParams(location.search).get("at");
  const now = new Date();
  const day = real ? sunDay(now) : {};
  const t = now.getTime();
  return {
    "first-game": played >= 1,
    "three-games": played >= 3,
    "every-game": games > 0 && played >= games,
    "golden-hour": real && !!day.set && Math.abs(t - day.set) <= 30 * 60000,
    "early-riser": real && !!day.rise && t >= day.rise && t <= day.rise + 60 * 60000,
    "after-dark": real && sunAltitude(now) < -12,
    "solstice": real && !!solsticeToday(now),
    "long-night": real && longNightAt(now),
    "regular": days >= 3,
    "explorer": EXPLORER_PAGES.every((page) => pages.includes(page)),
    "wishmaker": wishCount() >= 1,
    "insider": pages.includes("devlog.html"),
    "parade": !!readJSON(PARADE_KEY),
    "trainspotter": !!spotted.train,
    "aurora": real && auroraStrength(now) > 0, // takes the Date, not the number: with the number it threw on every storm night
    "stock-car": !!spotted.car,
    "lightkeeper": !!readJSON(LOGO_KEY),
    "home-base": !!spotted.home,
    "moose-attack": !!readJSON(MOOSE_KEY),
  };
}

// Award anything newly earned, pop up a note, and refresh the home list.
function checkBadges() {
  const earned = readJSON(BADGES_KEY) || {};
  const checks = badgeChecks();
  const fresh = BADGES.filter((b) => checks[b.id] && !earned[b.id]);
  if (fresh.length) {
    fresh.forEach((b) => { earned[b.id] = Date.now(); });
    writeJSON(BADGES_KEY, earned);
    toastBadges(fresh);
  }
  showBadges();
}

// The pop-up note at the bottom of the screen, for a few seconds.
function toastBadges(fresh) {
  let toast = document.querySelector(".badge-toast");
  if (!toast) {
    toast = el("div", "badge-toast");
    toast.setAttribute("role", "status");
    // A tap puts it away early, in case it sits over words you're reading.
    toast.addEventListener("click", () => toast.classList.remove("is-shown"));
    document.body.append(toast);
  }
  const label = fresh.length === 1 ? "Badge earned" : `${fresh.length} badges earned`;
  toast.replaceChildren(el("strong", null, label), el("span", null, fresh.map((b) => b.name).join(", ")));
  // On a phone it sits just under the header (style.css), which can
  // wrap to two rows, so measure where the header ends. On the home page
  // it drops into the sky, so a first visit can read the headline and
  // reach Play (or as low as fits, on a short screen).
  const header = document.querySelector(".site-header");
  const sky = document.querySelector(".hero--home .horizon");
  const skyTop = sky ? Math.min(sky.getBoundingClientRect().top, window.innerHeight - 88) : 0;
  const below = Math.max(0, header ? header.getBoundingClientRect().bottom : 0, skyTop);
  toast.style.setProperty("--toast-top", `${Math.round(below + 8)}px`);
  toast.classList.remove("is-shown");
  void toast.offsetWidth; // restart the slide-in
  toast.classList.add("is-shown");
  confetti(toast);
  // Once the motion files are in (they load after the page), the badge's
  // name lands with a stamp's thunk.
  if (window.LLMotion) window.LLMotion.thunk(toast.firstChild, 0.15, 1.2);
  const hide = () => {
    toast.classList.remove("is-shown");
    window.removeEventListener("scroll", onScroll);
  };
  // Scrolling means you're reading on, so the note gets out of the way.
  const startY = window.scrollY;
  const onScroll = () => { if (Math.abs(window.scrollY - startY) > 40) hide(); };
  window.removeEventListener("scroll", toastBadges.onScroll || onScroll);
  toastBadges.onScroll = onScroll;
  window.addEventListener("scroll", onScroll, { passive: true });
  clearTimeout(toastBadges.timer);
  toastBadges.timer = setTimeout(hide, 4500);
}

// A burst of confetti in the palette's colours from the badge note:
// little bits fly up and out, then tumble down and fade.
function confetti(from) {
  if (REDUCE_MOTION) return;
  const r = from.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + 8;
  for (let i = 0; i < 36; i++) {
    const bit = el("i", `confetti confetti--${i % 4}`);
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    document.body.append(bit);
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1; // mostly upward
    const v = 90 + Math.random() * 150;
    const dx = Math.cos(a) * v, dy = Math.sin(a) * v;
    const spin = (Math.random() - 0.5) * 1080;
    bit.animate(
      [
        { transform: "translate(0, 0) rotate(0deg)", opacity: 1 },
        { transform: `translate(${dx.toFixed(0)}px, ${dy.toFixed(0)}px) rotate(${(spin / 2).toFixed(0)}deg)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${(dx * 1.4).toFixed(0)}px, ${(dy + 220).toFixed(0)}px) rotate(${spin.toFixed(0)}deg)`, opacity: 0 },
      ],
      { duration: 1600 + Math.random() * 600, easing: "cubic-bezier(0.15, 0.6, 0.4, 1)" }
    ).onfinish = () => bit.remove();
  }
}

// The "Your badges" list on the home page.
function showBadges() {
  const box = document.querySelector("[data-badges]");
  if (!box) return;
  const earned = readJSON(BADGES_KEY) || {};
  const got = BADGES.filter((b) => earned[b.id]).length;
  // The count in the home page's ticker: "Badges 2 of 16"
  const count = document.querySelector("[data-badges-count]");
  if (count) count.textContent = `${got} of ${BADGES.length}`;
  const list = box.querySelector("[data-badges-list]");
  list.replaceChildren();
  // Earned ones first, then the rest in order.
  const sorted = BADGES.filter((b) => earned[b.id]).concat(BADGES.filter((b) => !earned[b.id]));
  sorted.forEach((b) => {
    const item = el("li", earned[b.id] ? "badge badge--earned" : "badge");
    const when = earned[b.id] && new Date(earned[b.id]).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
    const name = b.secret && !earned[b.id] ? "Secret badge" : b.name;
    item.append(el("strong", null, name), el("span", null, when ? "Earned " + when : b.hint));
    list.append(item);
  });
  box.hidden = false;
}

// The "The Long Night" chip in the home page's ticker: shown all day on
// the shortest day of the year (solsticeToday, so ?at= previews it too),
// linking to that day's studio post on the devlog (a post dated that day
// with no "game"), or to the devlog page until the post is up. Nothing is
// fetched on any other day. It checks again every minute, so it comes
// and goes at midnight on a page left open.
async function setUpLongNightChip() {
  const chip = document.querySelector("[data-long-night-chip]");
  if (!chip) return;
  const update = async () => {
    const t = now();
    const on = solsticeToday(t) === "shortest";
    chip.hidden = !on;
    if (!on) return;
    const p = localParts(t);
    const date = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
    const post = (await loadDevlog()).find((x) => x && x.date === date && !x.game);
    chip.href = post ? "devlog.html#" + devlogId(post) : "devlog.html";
  };
  update();
  setInterval(update, 60000);
}

/* ---- Supporter thanks (Kelbo, 8 Dec 2026) -------------------------------
   A small "thank you" line in the footer of every page, shown only to a
   Supporter on their own phone. The account page leaves a note in
   localStorage ("kelbo.supporter": the kind of support and when it runs
   out) each time they open it, and forgets it when they sign out, so no
   page has to ask the account Worker. Nobody else ever sees it.
   ------------------------------------------------------------------------ */
// Whether this phone holds that note, still in date (an old one is removed).
function supporterNote() {
  let note = null;
  try { note = JSON.parse(localStorage.getItem("kelbo.supporter")); } catch (e) { note = null; }
  if (!note || !["once", "monthly", "gifted"].includes(note.kind)) return false;
  if (note.until !== null && !(Number(note.until) > Date.now())) {
    try { localStorage.removeItem("kelbo.supporter"); } catch (e) {}
    return false;
  }
  return true;
}
function setUpSupporterMark() {
  if (!supporterNote()) return;
  const spot = document.querySelector(".site-footer .wrap");
  if (!spot || spot.querySelector(".supporter-mark")) return;
  const line = document.createElement("p");
  line.className = "supporter-mark";
  // A small crown that slowly fades through the Longlight colours (Kelbo,
  // 8 Dec 2026), drawn as SVG so the colour can change; it holds still for
  // anyone who asks for less motion.
  const NS = "http://www.w3.org/2000/svg";
  const crown = document.createElementNS(NS, "svg");
  crown.setAttribute("class", "supporter-mark__crown");
  crown.setAttribute("viewBox", "0 0 24 24");
  crown.setAttribute("aria-hidden", "true");
  crown.setAttribute("focusable", "false");
  const shape = document.createElementNS(NS, "path");
  shape.setAttribute("d", "M3 7.5l4.6 4.1L12 4l4.4 7.6L21 7.5 19.4 17H4.6zM4.6 18.6h14.8V20H4.6z");
  crown.append(shape);
  const link = document.createElement("a");
  link.href = "account.html";
  link.textContent = "Thanks for being a Longlight Supporter";
  line.append(crown, " ", link);
  // Above the copyright line, so floating buttons at the foot of the
  // screen never cover it.
  spot.insertBefore(line, spot.querySelector(":scope > p"));
}

// The "Passport" chip in the home page's ticker: how many games on the site
// this phone has a Passport stamp from (kelbo.passport.stamps, kept by
// passport/passport.js). Hidden until there's at least one, and nothing is
// fetched for a visitor with no stamps. Only the count is shown.
const PASSPORT_KEY = "kelbo.passport.stamps";

async function setUpPassportChip(projects) {
  const chip = document.querySelector("[data-passport-chip]");
  if (!chip) return;
  const stored = readJSON(PASSPORT_KEY);
  const games = stored && typeof stored.games === "object" && stored.games ? stored.games : {};
  if (Object.keys(games).length === 0) return;
  try {
    // The registry matches each Passport id to its game's title in projects.json,
    // so a stamp from a hidden game isn't counted.
    const response = await fetch("passport/registry.json", { cache: "no-cache" });
    if (!response.ok) return;
    const registry = await response.json();
    const onSite = new Set(projects.filter(isGame).map((p) => p.title));
    const stamped = (Array.isArray(registry.games) ? registry.games : []).filter(
      (g) => g && onSite.has(g.title) && Object.prototype.hasOwnProperty.call(games, g.id)
    ).length;
    if (stamped === 0) return;
    chip.querySelector("[data-passport-count]").textContent = stamped + (stamped === 1 ? " stamp" : " stamps");
    chip.hidden = false;
  } catch (err) {
    // No chip is better than a broken one.
  }
}

// Once per page: note today and this page, then check.
function setUpBadges() {
  const days = readList(DAYS_KEY);
  const p = localParts(new Date());
  const today = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`;
  if (!days.includes(today)) writeJSON(DAYS_KEY, days.concat(today).slice(-10));
  const page = location.pathname.split("/").pop() || "index.html";
  const pages = readList(PAGES_KEY);
  if (!pages.includes(page) && (EXPLORER_PAGES.includes(page) || page === "devlog.html")) {
    writeJSON(PAGES_KEY, pages.concat(page));
  }
  checkBadges();
  // Golden hour, sunrise and dark can arrive while the page is open.
  setInterval(checkBadges, 60000);
}

// Start here once the page has loaded.
/* ---------- The studio sting ----------
   A 2-second "sun coming up" sound (assets/sounds/longlight-sting-v2.mp3,
   made by Kelbo with ElevenLabs). Off unless the visitor turns Sound on
   with the footer switch (saved in localStorage["kelbo.sound"]).
   Turning it on plays the sting once. With Sound on, the first page of a
   visit plays it once, and the logo's sun always rises together with it:
   the sun waits below its line until the sound really starts. Phones
   block sound until a tap, so there the sun waits for the first tap or
   key (up to STING_WAIT_MS, then it comes up quietly so the logo is
   never left empty; the first tap after that still plays the sound and
   raises the sun again with it).
   It plays through Web Audio, not an <audio> element: the file is fetched
   and decoded once, ahead of time, and a tap only has to wake the audio
   engine, so the sound starts at once and the sun can be timed to the
   moment it is heard. Web Audio also mixes with the visitor's own music
   instead of pausing it, never puts lock-screen media controls up, and on
   an iPhone follows the silent switch (STING_SESSION). Once the sting
   ends, the engine is suspended so it doesn't keep the speaker awake.
   The file is only downloaded once Sound is on. */
const SOUND_KEY = "kelbo.sound";
const STING_URL = "assets/sounds/longlight-sting-v2.mp3"; // a changed sound gets a new name (sw.js keeps sounds)
const STING_DONE = "kelbo.stingPlayed"; // sessionStorage: once per visit
const STING_WAIT_MS = 4000; // how long the sun waits below its line for the sound
const STING_VOLUME = 1; // 0 to 1 (the file itself is mastered to -16 LUFS)
const STING_LEAD_S = 0.03; // the sound is booked this far ahead, so it starts cleanly
const STING_FADE_S = 0.005; // the file starts at full level: a 5 ms fade-in stops a click
const STING_WAKE_MS = 400; // how long to wait for the engine to wake before calling it refused
// Safari 16.4+ only: "ambient" mixes with the visitor's music and stays
// quiet when the iPhone is on silent; "playback" always sounds but pauses
// their music. (Web Audio is "ambient" in Safari anyway; said here so it stays so.)
const STING_SESSION = "ambient";

function soundOn() {
  try { return localStorage.getItem(SOUND_KEY) === "on"; } catch (e) { return false; }
}

const AudioEngine = window.AudioContext || window.webkitAudioContext;
let stingEngine = null; // one AudioContext for the page, made the first time it's needed
let stingFile = null; // the decoded sound (a promise), fetched once
let stingNow = null; // the sound playing right now
let stingTurn = 0; // the newest request wins (a second tap, or Sound off)
let stingTimer = 0; // lets the sun go when the sound is heard
let stingWant = false; // a sting has been asked for and not stopped since
let stingHeard = null; // setUpSound's "it has played this visit" (any way it starts)

function engine() {
  if (!stingEngine && AudioEngine) {
    try {
      if (navigator.audioSession) navigator.audioSession.type = STING_SESSION;
    } catch (e) {}
    try { stingEngine = new AudioEngine(); } catch (e) {}
  }
  return stingEngine;
}

// Fetches and decodes the file once (a plain 200, which sw.js can keep for
// offline). Resolves the sound, or null with no file; a failure is
// forgotten so the next try fetches again. With no engine yet (a page
// still in a background tab), a throwaway offline one decodes it.
function loadSting() {
  if (!stingFile) {
    stingFile = fetch(STING_URL)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((data) => {
        if (!data) return null;
        const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        const decoder = stingEngine || (Offline ? new Offline(2, 1, 44100) : engine());
        return new Promise((done, fail) => {
          // Safari before 14.1 only answers through the two callbacks
          const p = decoder.decodeAudioData(data, done, fail);
          if (p && p.catch) p.catch(fail);
        });
      })
      .catch(() => null);
    stingFile.then((sound) => { if (!sound) stingFile = null; });
  }
  return stingFile;
}

// Plays the sting and lets the sun rise when it is heard. Call it straight
// from a tap or key where possible: waking the engine has to happen in the
// tap itself on phones, so that part runs before anything is awaited.
// Resolves true once the sound is booked, false if sound is refused or
// the file is missing.
function playSting() {
  const turn = ++stingTurn;
  stingWant = true;
  const ctx = engine();
  if (!ctx) return Promise.resolve(false);
  let woke = Promise.resolve();
  if (ctx.state !== "running") {
    // resume() just stays pending while sound is blocked, so give it a moment
    let resume;
    try { resume = ctx.resume(); } catch (e) {}
    woke = Promise.race([
      Promise.resolve(resume).catch(() => {}),
      new Promise((r) => setTimeout(r, STING_WAKE_MS)),
    ]);
  }
  return Promise.all([loadSting(), woke]).then(([sound]) => {
    if (turn !== stingTurn) {
      // Overtaken: by Sound off (already asleep) or a newer try, which
      // decides for itself. Only an engine left awake for nothing sleeps.
      if (!stingNow && !stingWant) ctx.suspend().catch(() => {});
      return false;
    }
    if (!sound || ctx.state !== "running") {
      if (!stingNow) ctx.suspend().catch(() => {}); // no file: don't leave the engine awake
      return false;
    }
    startSting(ctx, sound);
    return true;
  }, () => false);
}

function startSting(ctx, sound) {
  stopSound(false); // a new sting replaces the old one; the engine stays awake for it
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  const at = ctx.currentTime + STING_LEAD_S;
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(STING_VOLUME, at + STING_FADE_S);
  src.buffer = sound;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.onended = () => {
    if (stingNow !== src) return;
    stingNow = null;
    ctx.suspend().catch(() => {}); // let the speaker sleep
  };
  src.start(at);
  stingNow = src;
  if (stingHeard) stingHeard();
  // The sun goes when the sound comes out of the speaker: the booking
  // lead plus the output's own delay (Bluetooth can add a lot). Where the
  // browser can say when its last sound reached the speaker, that's used.
  let wait = (at - ctx.currentTime + (ctx.outputLatency || ctx.baseLatency || 0)) * 1000;
  try {
    const out = ctx.getOutputTimestamp();
    if (out.performanceTime > 0) wait = out.performanceTime + (at - out.contextTime) * 1000 - performance.now();
  } catch (e) {}
  clearTimeout(stingTimer);
  stingTimer = setTimeout(stingRise, Math.max(0, Math.min(wait, 500)));
}

// Stops the sound (and any sound still being got ready) and lets the
// engine sleep, even if it was only woken and nothing has started yet.
function stopSting() {
  stingTurn++;
  stingWant = false;
  stopSound(true);
}

function stopSound(sleep) {
  clearTimeout(stingTimer);
  const src = stingNow;
  stingNow = null;
  if (src) {
    try { src.stop(); } catch (e) {}
  }
  // (a suspend asked for while a wake is still pending is queued after it)
  if (sleep && stingEngine) stingEngine.suspend().catch(() => {});
}

// The logo's sun rises in time with the sting: it swells up slowly with
// the sound and lands on its stop at about 1.39 s, then the ray shoots
// out (style.css, .logo--sting, motion only). Waiting for its first
// sting, the rise is already in place, paused at its start (logo--hold),
// so letting it go is all it takes. Otherwise the whole sting restarts:
// one frame with no animation at all (logo--reset), then the sting from
// its start. (A plain remove and re-add would only restart the sun: the
// glow, halo and ray keep their animation names, so the browser keeps the
// old, finished animations. This way also forces no style flush.)
function stingRise() {
  const root = document.documentElement;
  if (root.classList.contains("logo--hold")) return root.classList.remove("logo--hold");
  root.classList.remove("logo--sting");
  root.classList.add("logo--reset");
  requestAnimationFrame(() => requestAnimationFrame(() => {
    root.classList.remove("logo--reset");
    root.classList.add("logo--sting");
  }));
}

function setUpSound() {
  // the last of the footer's links
  const line = document.querySelector("[data-footer-links]");
  if (!line || !AudioEngine) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "sound-toggle";
  // The name stays "Sound" and aria-pressed carries the state, so a screen
  // reader says "Sound, toggle button, pressed" rather than "Sound on,
  // pressed". The visible on/off word is for eyes only.
  const state = document.createElement("span");
  state.setAttribute("aria-hidden", "true");
  btn.append("Sound ", state);
  const paint = () => {
    const on = soundOn();
    state.textContent = on ? "on" : "off";
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  };
  btn.addEventListener("click", () => {
    const on = !soundOn();
    try {
      if (on) localStorage.setItem(SOUND_KEY, "on");
      else localStorage.removeItem(SOUND_KEY);
    } catch (e) {}
    paint();
    // Waking the audio engine the first time costs about 20 ms, so it
    // runs just after this tap instead of holding up the switch's own
    // repaint. It still counts as part of the tap (a timer set inside a
    // tap keeps it for a second in Safari, five in Chrome and Firefox).
    if (on) setTimeout(playSting, 0);
    else stopSting();
  });
  paint();
  const item = el("li");
  item.append(btn);
  line.append(item);
  // Sound switched in another tab: show it here too, and stop if it went off.
  addEventListener("storage", (e) => {
    if (e.key !== SOUND_KEY && e.key !== null) return;
    paint();
    if (!soundOn()) stopSting();
  });

  // First page of the visit, Sound on: the sun and the sound go together.
  // Each page's <head> script has already put the sun below its line
  // (logo--sting + logo--hold) before the first frame, so it never rises
  // early and drops back. Here it is let go: by the sound starting
  // (playSting calls stingRise), or quietly once the wait runs out.
  const root = document.documentElement;
  const release = () => {
    if (root.classList.contains("logo--hold")) root.classList.remove("logo--sting", "logo--hold");
  };
  // Leaving the page (or it going into the back/forward cache) stops the
  // sound and puts the sun up, so coming back never shows an empty logo
  // or replays it.
  addEventListener("pagehide", () => { stopSting(); release(); });
  let done = false;
  try { done = sessionStorage.getItem(STING_DONE) === "1"; } catch (e) {}
  if (!soundOn() || done) return release();
  root.classList.add("logo--sting", "logo--hold"); // in case the <head> script didn't
  const giveUp = setTimeout(release, STING_WAIT_MS);
  // Browsers allow sound from a finished tap (finger up: pointerup), a
  // click or a key. A tap on a link is left alone: the next page starts
  // its own wait instead of cutting the sound off mid-rise.
  // (A tap sends pointerup then click: the newer try takes over the older
  // one, so the sound still starts only once.)
  const events = ["pointerup", "click", "keydown"];
  const once = (e) => {
    if (btn.contains(e.target) || !soundOn()) return;
    if (e.target.closest && e.target.closest("a[href]")) return;
    playSting();
  };
  // A page opened in a background tab waits until it is looked at.
  const shown = () => {
    if (document.visibilityState === "visible" && soundOn()) playSting();
  };
  // However it starts (a tap, the switch, the logo secret), it counts.
  stingHeard = () => {
    stingHeard = null;
    clearTimeout(giveUp);
    try { sessionStorage.setItem(STING_DONE, "1"); } catch (e) {}
    events.forEach((name) => removeEventListener(name, once, true));
    document.removeEventListener("visibilitychange", shown);
  };
  events.forEach((name) => addEventListener(name, once, true));
  document.addEventListener("visibilitychange", shown);
  shown(); // plays straight away where the browser allows it (desktop Chrome often does)
  loadSting().then((sound) => {
    if (sound) return;
    // No file (offline, or it's gone): put the sun up and stop listening
    // for taps; the switch and the logo secret still try again.
    clearTimeout(giveUp);
    release();
    events.forEach((name) => removeEventListener(name, once, true));
  });
}

// The home page's two dialogs, Sky this week and Your badges, opened from
// the chips in the home page's ticker (data-dialog-open="sky-week" opens
// the <dialog data-dialog="sky-week">). The close button, Esc and a tap
// outside the box all close it, and the chip gets the focus back.
function setUpDialogs() {
  document.querySelectorAll("[data-dialog-open]").forEach((chip) => {
    const dialog = document.querySelector(`dialog[data-dialog="${chip.dataset.dialogOpen}"]`);
    if (!dialog || typeof dialog.showModal !== "function") {
      chip.hidden = true; // a very old browser: no dialogs, so no chip
      return;
    }
    chip.addEventListener("click", () => {
      dialog.showModal();
      chip.setAttribute("aria-expanded", "true");
    });
    dialog.addEventListener("close", () => {
      chip.setAttribute("aria-expanded", "false");
      chip.focus();
    });
    dialog.querySelectorAll("[data-dialog-close]").forEach((b) => b.addEventListener("click", () => dialog.close()));
    // A tap on the dimmed backdrop lands on the <dialog> itself (the box's
    // contents are all inside .sheet-dialog__inner), so that closes it.
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
}

// Home page studio row (the Horizon plan's PR 5): the Trading desk card
// names the Trading projects (the market light is setUpMarketLight's), and
// the Devlog card shows the newest post: its game's cover, the date, the
// title and the first sentence, linking to that post on devlog.html. A
// post about a game that isn't shown (hidden in projects.json) is
// skipped, as on the devlog page. The HTML's words stay if anything fails.
async function setUpStudioRow(projects) {
  const names = document.querySelector("[data-trading-names]");
  if (names) {
    const trading = projects.filter((p) => inCategory(p, "Trading")).map((p) => p.title);
    if (trading.length) names.textContent = trading.join(" · ");
  }

  const card = document.querySelector("[data-devlog-latest]");
  if (!card) return;
  const games = projects.filter(isGame);
  const shown = new Set(games.map((g) => g.title));
  const post = (await loadDevlog()).find((p) => !p.game || shown.has(p.game));
  if (!post) return;
  card.href = "devlog.html#" + devlogId(post);
  card.querySelector("[data-devlog-latest-date]").textContent = " · " + devlogDate(post.date);
  card.querySelector("[data-devlog-latest-title]").textContent = post.title || "Update";
  const first = String(post.body || "").trim().split(/\n\s*\n/)[0] || "";
  const sentence = first.match(/^.*?[.!?](?=\s|$)/);
  card.querySelector("[data-devlog-latest-line]").textContent = sentence ? sentence[0] : first;
}

// The featured game's big card (featuredGame), at the top of the home and
// Games pages: a large picture, the name, its tagline and the page's one
// loud button.
function setUpSpotlight(projects) {
  const card = document.querySelector("[data-spotlight]");
  if (!card) return;
  const game = featuredGame(projects);
  // No game to show: take the empty card away instead of leaving a gap.
  if (!game) {
    card.closest("[data-spotlight-band]").hidden = true;
    return;
  }
  const title = game.title || "Untitled";
  dressGame(card, game);

  // The cover (image, else the art), with its clip playing while it's on
  // screen (see "Moving covers").
  const cover = card.querySelector("[data-spotlight-cover]");
  cover.href = gamePage(title);
  const picture = game.image || game.art;
  if (picture) {
    const img = el("img");
    setPicture(img, picture);
    img.alt = ""; // decoration: the title is right below
    img.width = 640;
    img.height = 480;
    img.fetchPriority = "high"; // near the top of the page, so no lazy loading
    cover.append(img);
    if (game.image && (game.cardClip || game.clip)) watchClip(cover, game.cardClip || game.clip);
  } else {
    cover.append(el("span", "project__initials", initials(title)));
  }

  const name = card.querySelector("[data-spotlight-title]");
  name.textContent = title;
  name.href = gamePage(title);
  card.style.setProperty("--w", wallWidth(title)); // so a short window can keep the name on one line
  card.querySelector("[data-spotlight-line]").textContent = gameTagline(game);
  const play = card.querySelector("[data-spotlight-link]");
  play.href = game.link;
  play.setAttribute("aria-label", "Play " + title);
  play.dataset.title = title;
  play.dataset.image = game.image || "";
}


// ---------------------------------------------------------------------
// Extras (Kelbo, 13 Dec 2026): the ISS orbit maths, the critters, Blueprint
// mode and the crash-test 404 live in extras.js, so phones read less
// before the page works. loadExtras() adds it once, next to main.js
// (whatever folder the site is served from), and gives back a promise
// that settles when it has run. Call what's in it only after that:
//   loadExtras().then(() => setUpCritters(scene, shownTime));
// If it can't load (offline and never saved), those extras just don't show.
const MAIN_SRC = (document.currentScript && document.currentScript.src) || "main.js";
let extrasLoading = null;
function loadExtras() {
  if (!extrasLoading) {
    extrasLoading = new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = new URL("extras.js", new URL(MAIN_SRC, location.href)).href;
      tag.onload = () => resolve();
      tag.onerror = () => reject(new Error("extras.js didn't load"));
      document.head.append(tag);
    });
    extrasLoading.catch(() => {}); // a failed load is quiet; each caller skips its extra
  }
  return extrasLoading;
}

// ---------------------------------------------------------------------
// Motion (Kelbo, 14 Dec 2026): GSAP, the animation library, and motion.js,
// the site's moves built on it. loadMotion() adds both next to main.js, but
// only once the page has finished loading and the phone has a quiet
// moment, so they never slow the first paint, and never at all with
// "reduce motion" on. It gives back a promise for window.LLMotion:
//   loadMotion().then((motion) => motion.gamePage(box));
// motion.js hides nothing until it has run, so if it can't load the page
// just shows as before. The GSAP file is pinned in check-site.mjs (VENDOR);
// a new GSAP version is a new file name. See .github/NOTES.md, "Motion".
const GSAP_SRC = "assets/vendor/gsap-3.15.1.min.js";
let motionLoading = null;
function loadMotion() {
  if (REDUCE_MOTION) return Promise.reject(new Error("reduce motion is on"));
  if (!motionLoading) {
    motionLoading = new Promise((resolve, reject) => {
      const go = () => {
        const base = new URL(MAIN_SRC, location.href);
        let left = 2;
        // Both download at once; async = false still runs them in order.
        [GSAP_SRC, "motion.js"].forEach((src) => {
          const tag = document.createElement("script");
          tag.src = new URL(src, base).href;
          tag.async = false;
          tag.onload = () => {
            if (--left === 0) (window.LLMotion ? resolve(window.LLMotion) : reject(new Error("motion.js didn't start")));
          };
          tag.onerror = () => reject(new Error(src + " didn't load"));
          document.head.append(tag);
        });
      };
      const quiet = () => ("requestIdleCallback" in window ? requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 300));
      if (document.readyState === "complete") quiet();
      else window.addEventListener("load", quiet, { once: true });
    });
    motionLoading.catch(() => {}); // a failed load is quiet; the page shows as it is
  }
  return motionLoading;
}

// Stage C: a tapped filter's pill springs over (motion.js, pills). Called
// wherever a filter row is made; safe to call more than once.
function motionPills() {
  loadMotion().then((motion) => motion.pills(), () => {});
}

async function init() {
  setUpHorizon();
  setUpSkySwitch();
  setUpLogoSleep();
  setUpSkyWeek();
  setUpAlert();
  rememberPlays();
  setUpMarketLight();
  setUpFx();
  setUpBriefAlert();
  setUpPickers();
  if (document.querySelector("[data-options-filters]")) motionPills(); // the journal's options filters
  // Side pages (About, Other, Work, Devlog, Lab, Press) mark their <main>
  // data-motion="reveal": their parts below the screen rise in as they arrive.
  if (document.querySelector('main[data-motion="reveal"]')) loadMotion().then((motion) => motion.pageReveals(), () => {});
  if (document.querySelector(".hero--home [data-horizon], .work-steps")) loadMotion().then((motion) => motion.scrollMoments(), () => {});
  // Small touches on any page with something to press, a sheet or the
  // Passport: buttons spring, sheets deal their rows in, stamps press on.
  if (document.querySelector(".button, .tile__play, dialog.sheet-dialog, [data-pp-book]")) {
    loadMotion().then((motion) => motion.micro(), () => {});
  }
  setUpContactForm();
  setUpUpdatesForm();
  setUpNow();
  setUpLongNightChip();
  setUpDialogs();
  setUpDevlog();
  setUpGalleryHidden();
  setUpBadges();
  setUpCoverTilt();
  setUpCoverHop();
  setUpPillScrub();
  setUpSwipeArrival();
  setUpScrollSun();
  setUpPullSky();
  setUpSheet();
  setUpLogoSecret();
  setUpMooseAttack();
  setUpSound();
  setUpSupporterMark(); // after setUpSound, which adds its switch to the footer's first line
  // Blueprint mode and the crash-test 404 are in extras.js.
  loadExtras().then(() => { setUpBlueprint(); setUpCrashTest(); }, () => {});

  // The offline helper (sw.js): keeps a copy of the site on this phone so
  // it still opens with no signal.
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

  // Keep the footer year current.
  document.querySelectorAll("[data-year]").forEach((n) => {
    n.textContent = new Date().getFullYear();
  });

  // Fade in the sections below the hero.
  document.querySelectorAll("[data-reveal]").forEach((node) => reveal(node));

  // The Lab reads its own list (lab.json), not projects.json.
  setUpLab();
  // The Trading page builds its own two columns (setUpTrading).
  setUpTrading();

  const lists = document.querySelectorAll("[data-projects]");
  if (lists.length === 0) return;

  let projects;
  let supporterGames = [];
  let gamePageProjects = [];
  try {
    const response = await fetch("projects.json", { cache: "no-cache" });
    if (!response.ok) throw new Error("HTTP " + response.status);
    projects = await response.json();
    if (!Array.isArray(projects)) throw new Error("projects.json should be a list [ ... ]");
    // "hidden": true in projects.json takes a project off the site (cards,
    // lists, its game page) without deleting its entry. Remove the line to
    // bring it back.
    // "supporters": true puts a game on Level 2: off the public lists, on
    // the Workbench (setUpWorkbench) for Longlight Supporters. Its own
    // game page still works, so it stays in the list game pages read.
    projects = projects.filter((p) => !p.hidden).map(cleanProject);
    supporterGames = projects.filter((p) => p.supporters === true && isGame(p));
    gamePageProjects = projects;
    projects = projects.filter((p) => p.supporters !== true);
  } catch (err) {
    // Most likely a typo in projects.json (a missing comma or quote).
    console.error("Couldn't load projects.json:", err);
    document.documentElement.classList.remove("has-last");
    // The featured game's card has nothing to show: take it away.
    const band = document.querySelector("[data-spotlight-band]");
    if (band) band.hidden = true;
    setUpToday([]);
    lists.forEach((listEl) => {
      listEl.replaceChildren(
        el("li", "project-list__note", "Projects couldn't load right now. Please try again later.")
      );
    });
    return;
  }

  // Shown or not, its held room (.has-last, set in index.html) is let go
  setUpContinue(gamePageProjects).finally(() => document.documentElement.classList.remove("has-last"));
  setUpSpotlight(projects);
  setUpToday(projects);
  setUpSupporterGames(supporterGames);
  // Stage B of the GSAP motion: the featured game's card (motion.js, home).
  // Only on the home page, after it has loaded.
  if (document.querySelector(".hero--home")) loadMotion().then((motion) => motion.home(), () => {});
  setUpStudioRow(projects);
  setUpPassportChip(projects);
  // For the Completionist badge: how many games there are to play.
  writeJSON(GAME_COUNT_KEY, projects.filter(isGame).length);
  // A badge check that goes wrong must never take the game lists down with
  // it (on 11 Dec 2026 a slip in the Aurora check emptied the home page
  // whenever the Kp index was 4 or more, or a link carried ?kp=).
  try { checkBadges(); } catch (err) { console.error("Badges not checked:", err); }
  lists.forEach((listEl) => {
    if (listEl.dataset.projects === "tiles") setUpTiles(listEl, projects);
    else if (listEl.dataset.projects === "category") setUpCategory(listEl, projects);
    else if (listEl.dataset.projects === "workbench") setUpWorkbench(listEl, supporterGames);
    else if (listEl.dataset.projects === "news") setUpNews(listEl, projects);
    else if (listEl.dataset.projects === "press") setUpPress(listEl, projects);
    else if (listEl.dataset.projects === "game") setUpGame(listEl, gamePageProjects);
    else if (listEl.dataset.projects === "quests") setUpQuests(listEl, projects);
  });
}

init();
