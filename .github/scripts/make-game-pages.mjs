// =====================================================================
// MAKE GAME PAGES
// ---------------------------------------------------------------------
// Gives every game its own page with its own link preview, so a shared
// link to Frontier Lab shows Frontier Lab's cover and summary instead of
// the general studio card.
//
// Why a script: link-preview crawlers (Messages, Discord, X...) don't run
// JavaScript, so game.html?g=frontier-lab can only ever show the studio
// card. This copies game.html once per game, as game-<slug>.html, with
// the title, description, picture and address written into the <head>.
//
// Since 8 Dec 2026 it also writes the games into the pages themselves
// ("written-in" content), for search engines and AI search tools that
// read a page without running JavaScript (Bing, DuckDuckGo, most AI
// crawlers; Google runs it, but later). Three things:
//
//   1. Each game-<slug>.html gets the game's cover, status, summary,
//      version, Play button, story, How to play, screenshots and links to
//      the other games, as plain HTML inside the game box.
//   2. The home page grid and the Games page list get one card per game.
//   3. Structured data (schema.org, a <script type="application/ld+json">
//      block in the <head>) that tells search engines "this is a video
//      game, free, plays in a web browser, made by Longlight Interactive".
//
// Nothing changes for visitors with JavaScript: the written-in parts carry
// the class "is-prerendered", which style.css hides once the page's first
// little script has put "js" on <html>. main.js then fills the lists and
// the game page exactly as before (it replaces the box's contents). The
// "Loading..." notes stay in the HTML for those visitors. Without
// JavaScript, the written-in cards show and the "Loading..." notes hide.
//
// Like sync-releases.mjs it only writes into the deploy copy (_site), so
// the repo never holds these files and adding a game still needs no HTML
// edit. It also adds the game pages to _site/sitemap.xml.
//
// Run it with:  node .github/scripts/make-game-pages.mjs _site
// Plain Node, no packages.
// =====================================================================

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.argv[2] || ".";
const SITE = "https://longlight.games/";
const STUDIO = "Longlight Interactive";
// Hidden projects ("hidden": true) get no page and no card.
const projects = JSON.parse(readFileSync(join(ROOT, "projects.json"), "utf8")).filter((p) => !p.hidden);
const games = projects.filter((p) => String(p.category || "").trim().toLowerCase() === "game" && p.title);
const template = readFileSync(join(ROOT, "game.html"), "utf8");

// ---------- Small helpers ----------

// Same as projectSlug in main.js: "Prairie Engine Works" -> "prairie-engine-works".
const slug = (title) => String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Text going into HTML: & < > " must be written as codes.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const text = (v) => String(v == null ? "" : v).trim();
const gamePage = (title) => `game-${slug(title)}.html`;

// Only addresses that are https:// or a file on this site, like safeAddress
// in main.js. Anything else is left out.
function safe(address) {
  const a = text(address);
  if (/^https:\/\//i.test(a)) return a;
  if (a && !/^[a-z][a-z0-9+.-]*:/i.test(a) && !a.startsWith("//")) return a;
  return "";
}
// Full address for structured data: site files get https://longlight.games/ in front.
const absolute = (address) => (/^https:\/\//i.test(address) ? address : SITE + address);

// "assets/covers/x.jpg" -> "assets/covers/x@2x.jpg" (like twin in main.js).
const twin = (src) => src.replace(/(\.[a-z0-9]+)$/i, "@2x$1");
// An <img> with its sharp @2x twin, as setPicture in main.js makes it.
function picture(src, alt, extra = "") {
  const s = esc(src);
  const set = /@2x\./.test(src) ? "" : ` srcset="${s} 1x, ${esc(twin(src))} 2x"`;
  return `<img src="${s}"${set} alt="${esc(alt)}"${extra}>`;
}

// The status pill's colour stage. Keep in step with STATUSES in main.js
// (and KNOWN_STATUS in check-site.mjs). An unknown status gets no colour.
const STAGES = { complete: "out", released: "out", live: "live", polishing: "dev", "in development": "dev", prototype: "dev", concept: "idea" };
function meta(p, instant) {
  const status = text(p.status) || "Unknown";
  const stage = STAGES[status.toLowerCase()] || "";
  const pick = text(p.pick).slice(0, 24);
  return (
    `<p class="project__meta"><span class="project__status" data-stage="${stage}">${esc(status)}</span>` +
    (pick ? ` <span class="project__pick">${esc(pick)}</span>` : "") +
    ` <span class="project__category">${esc(text(p.category))}</span>` +
    (safe(p.link) ? ` <span class="project__instant">${instant}</span>` : "") +
    `</p>`
  );
}

// "v1.4.0.0 · Added night mode", either part optional.
function versionLine(p) {
  const version = text(p.version).replace(/^v/i, "");
  const latest = text(p.latest);
  if (!version && !latest) return "";
  return `<p class="project__version">${version ? `<strong>v${esc(version)}</strong>` : ""}${version && latest ? " · " : ""}${esc(latest)}</p>`;
}

// Swap one piece of a page. If the page changes so a piece can't be found,
// stop with a clear message rather than publish a half-made page.
// `write` is a function that returns the new text; it is handed the piece
// that matched and then each bracketed part of the pattern (here `start`,
// the bit to keep in front). A function is used on purpose: in a plain
// replacement text JavaScript reads "$1", "$&" and the like as codes, so a
// summary saying "$100k" came out as the start of the tag followed by
// "00k" (the Funded page, November 2026). With a function, "$" is just "$".
function swap(html, pattern, write, what, page = "game.html") {
  if (!pattern.test(html)) throw new Error(`make-game-pages: couldn't find ${what} in ${page}. Update this script to match.`);
  return html.replace(pattern, write);
}

// Structured data for the <head>. "<" is written as < so no text from
// projects.json can ever close the <script> tag early.
function ldJson(data) {
  const json = JSON.stringify(data, null, 2).replace(/</g, "\\u003c");
  return `  <!-- Structured data for search engines (schema.org), written by make-game-pages.mjs -->\n  <script type="application/ld+json">\n${json}\n  </script>\n`;
}
const studio = { "@type": "Organization", name: STUDIO, url: SITE, logo: SITE + "assets/icon-512.png" };

// ---------- 1. A card for the home grid and the Games page ----------
// The same classes as renderProject / renderGameCard in main.js, so the
// cards look right with only style.css.
function card(p, onGrid) {
  const title = text(p.title);
  const link = safe(p.link);
  const image = safe(p.image);
  const cover = image
    ? picture(image, "", ' width="640" height="480" loading="lazy"')
    : `<span class="project__initials">${esc(title.split(/\s+/).slice(0, 2).map((w) => w[0].toUpperCase()).join(""))}</span>`;
  const tagline = onGrid ? text(p.tagline) : "";
  return [
    `<li class="project is-prerendered">`,
    link
      ? `<a class="project__cover" data-cat="game" href="${esc(link)}" tabindex="-1" aria-hidden="true">${cover}</a>`
      : `<div class="project__cover" data-cat="game">${cover}</div>`,
    `<div class="project__body">`,
    `<h3 class="project__title"><a class="project__main" href="${gamePage(title)}">${esc(title)}</a></h3>`,
    meta(p, "Plays in your browser"),
    tagline ? `<p class="project__tagline">${esc(tagline)}</p>` : "",
    text(p.summary) ? `<p class="project__summary">${esc(text(p.summary))}</p>` : "",
    versionLine(p),
    link ? `<p class="project__links"><a class="button button--play" href="${esc(link)}" aria-label="Play it: ${esc(title)}">Play it</a></p>` : "",
    `</div>`,
    `</li>`,
  ].filter(Boolean).join("\n          ");
}

// ---------- 2. The inside of one game's page ----------
// The same sections as setUpGame in main.js (minus the clip, the devlog
// and the in-page player, which need JavaScript anyway).
function gameBody(p) {
  const title = text(p.title);
  const link = safe(p.link);
  const image = safe(p.art) || safe(p.image);
  const parts = [`<div class="is-prerendered">`, `<div class="game__top">`];
  parts.push(
    `<div class="project__cover game__cover" data-cat="game">` +
      (image ? picture(image, (p.art ? "Key art for " : "Cover of ") + title, ' width="640" height="480"') : "") +
      `</div>`
  );
  parts.push(`<div class="game__info">`, meta(p, "Plays in your browser, no download"));
  if (text(p.summary)) parts.push(`<p class="game__summary">${esc(text(p.summary))}</p>`);
  const version = versionLine(p);
  if (version) parts.push(version);
  if (link) parts.push(`<p class="project__links"><a class="button button--play" href="${esc(link)}" aria-label="Play it: ${esc(title)}">Play it</a></p>`);
  parts.push(`</div>`, `</div>`);

  // The longer write-up: a blank line starts a new paragraph.
  const story = text(p.story);
  if (story) {
    parts.push(`<section class="game__story"><h2>The story</h2>`);
    story.split(/\n\s*\n/).forEach((para) => parts.push(`<p>${esc(para.trim())}</p>`));
    parts.push(`</section>`);
  }

  // How to play
  const guide = p.guide && typeof p.guide === "object" ? p.guide : null;
  const lines = (list) => (Array.isArray(list) ? list.map(text).filter(Boolean) : []);
  if (guide) {
    const start = lines(guide.start);
    const tips = lines(guide.tips);
    const mistake = text(guide.mistake);
    if (start.length || tips.length || mistake) {
      parts.push(`<section class="game__guide"><h2>How to play</h2>`);
      if (start.length) parts.push(`<h3>Your first ten minutes</h3><ol>${start.map((s) => `<li>${esc(s)}</li>`).join("")}</ol>`);
      if (tips.length) parts.push(`<h3>Tips</h3><ul>${tips.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>`);
      if (mistake) parts.push(`<h3>Easy to get wrong</h3><p>${esc(mistake)}</p>`);
      parts.push(`</section>`);
    }
  }

  // Screenshots
  const shots = Array.isArray(p.shots) ? p.shots.filter((s) => s && safe(s.src)) : [];
  if (shots.length) {
    parts.push(`<section class="game__shots"><h2>Screenshots</h2><div class="shots__strip">`);
    shots.forEach((s) => parts.push(picture(safe(s.src), text(s.alt), ' loading="lazy" decoding="async"')));
    parts.push(`</div></section>`);
  }

  // The other games, as plain links (they help search engines find every page)
  const others = games.filter((g) => g !== p);
  if (others.length) {
    parts.push(`<section class="game__more"><h2>More Longlight games</h2><ul class="game__more-list">`);
    others.forEach((g) => parts.push(`<li><a href="${gamePage(g.title)}">${esc(g.title)}</a></li>`));
    parts.push(`</ul></section>`);
  }
  parts.push(`</div>`);
  return parts.join("\n        ");
}

// Structured data for one game.
function gameData(p) {
  const data = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: text(p.title),
    description: text(p.summary) || undefined,
    url: SITE + gamePage(p.title),
    image: safe(p.image) ? absolute(safe(p.image)) : undefined,
    screenshot: (Array.isArray(p.shots) ? p.shots : []).map((s) => safe(s && s.src)).filter(Boolean).map(absolute),
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    operatingSystem: "Any (plays in a web browser)",
    softwareVersion: text(p.version).replace(/^v/i, "") || undefined,
    inLanguage: "en",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "CAD" },
    author: studio,
    publisher: studio,
  };
  if (!data.screenshot.length) delete data.screenshot;
  return data;
}

// ---------- Write each game's page ----------
const made = [];
for (const p of games) {
  const s = slug(p.title);
  const file = `game-${s}.html`;
  const title = esc(`${p.title} · ${STUDIO}`);
  const about = esc(p.summary || "A Longlight Interactive browser game.");
  const url = SITE + file;

  let html = template;
  html = swap(html, /<title>[^<]*<\/title>/, () => `<title>${title}</title>`, "the <title>");
  html = swap(html, /(<meta name="description" content=")[^"]*/, (_, start) => start + about, "the description");
  html = swap(html, /(<meta property="og:title" content=")[^"]*/, (_, start) => start + title, "og:title");
  html = swap(html, /(<meta property="og:description" content=")[^"]*/, (_, start) => start + about, "og:description");
  html = swap(html, /(<meta property="og:url" content=")[^"]*/, (_, start) => start + url, "og:url");
  html = swap(html, /(<link rel="canonical" href=")[^"]*/, (_, start) => start + url, "the canonical link");
  html = swap(html, /(<h1 data-game-title>)[^<]*/, (_, start) => start + esc(p.title), "the <h1>");
  html = swap(html, /data-projects="game"/, () => `data-projects="game" data-game="${s}"`, "the game box");
  // The cover (640x480) replaces the studio picture. No cover: keep the studio card.
  if (p.image) {
    html = swap(html, /(<meta property="og:image" content=")[^"]*/, (_, start) => start + SITE + esc(p.image), "og:image");
    html = swap(html, /(<meta property="og:image:width" content=")[^"]*/, (_, start) => start + "640", "og:image:width");
    html = swap(html, /(<meta property="og:image:height" content=")[^"]*/, (_, start) => start + "480", "og:image:height");
    html = swap(html, /(<meta property="og:image:alt" content=")[^"]*/, (_, start) => start + esc("Cover of " + p.title), "og:image:alt");
  }
  // The written-in game, right after the "Loading..." note in the game box.
  html = swap(html, /(<p class="game__note is-loading">[^<]*<\/p>)/, (_, note) => `${note}\n        ${gameBody(p)}`, "the Loading note in the game box");
  // The game is on the page now, so the no-JavaScript line isn't needed.
  html = swap(html, /\s*<noscript>\s*<p>Turn on JavaScript to see this game[\s\S]*?<\/noscript>/, () => "", "the game box's <noscript> line");
  html = swap(html, /<\/head>/, () => ldJson(gameData(p)) + "</head>", "</head>");
  writeFileSync(join(ROOT, file), html);
  made.push(file);
}

// ---------- Write the cards into the home grid and the Games page ----------
// Each list keeps its "Loading games..." note (for JavaScript visitors) and
// gets the cards after it.
function fillPage(page, listPattern, onGrid, noscriptPattern, data) {
  const path = join(ROOT, page);
  let html = readFileSync(path, "utf8");
  const cards = games.map((p) => "          " + card(p, onGrid)).join("\n");
  html = swap(html, listPattern, (_, list) => `${list}\n${cards}`, "the game list's Loading note", page);
  html = swap(html, noscriptPattern, () => "", "the game list's <noscript> line", page);
  html = swap(html, /<\/head>/, () => ldJson(data) + "</head>", "</head>", page);
  writeFileSync(path, html);
}

// Home: the studio and the site, plus the grid.
fillPage(
  "index.html",
  /(<ul class="project-list project-list--grid" data-projects="grid">\s*<li class="project-list__note project-list__note--loading">[^<]*<\/li>)/,
  true,
  /\s*<noscript>\s*<p>Turn on JavaScript to see the games[\s\S]*?<\/noscript>/,
  {
    "@context": "https://schema.org",
    "@graph": [
      { ...studio, "@id": SITE + "#studio", description: "A small studio in Saskatoon, Saskatchewan, making free browser games.", address: { "@type": "PostalAddress", addressLocality: "Saskatoon", addressRegion: "SK", addressCountry: "CA" } },
      { "@type": "WebSite", "@id": SITE + "#site", name: STUDIO, url: SITE, publisher: { "@id": SITE + "#studio" } },
    ],
  }
);

// Games page: every game, as a list search engines can read.
fillPage(
  "games.html",
  /(<ul class="project-list" data-projects="category" data-category="Game">\s*<li class="project-list__note is-loading">[^<]*<\/li>)/,
  false,
  /\s*<noscript>\s*<p>Turn on JavaScript to see the games[\s\S]*?<\/noscript>/,
  {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Longlight Interactive games",
    itemListElement: games.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: SITE + gamePage(p.title), name: text(p.title) })),
  }
);

// Add the game pages to the sitemap so search engines find them.
const mapFile = join(ROOT, "sitemap.xml");
let map = readFileSync(mapFile, "utf8");
const lines = made.filter((f) => !map.includes(f)).map((f) => `  <url><loc>${SITE}${f}</loc></url>\n`).join("");
map = swap(map, /<\/urlset>/, () => `${lines}</urlset>`, "</urlset>", "sitemap.xml");
writeFileSync(mapFile, map);

console.log(`Made ${made.length} game page(s): ${made.join(", ")}`);
console.log(`Wrote ${games.length} game card(s) into index.html and games.html, plus structured data.`);
