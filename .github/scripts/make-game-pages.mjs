// =====================================================================
// MAKE GAME PAGES
// ---------------------------------------------------------------------
// Gives every game its own page with its own link preview, so a shared
// link to Funded shows Funded's cover and summary instead of
// the general studio card.
//
// Why a script: link-preview crawlers (Messages, Discord, X...) don't run
// JavaScript, so game.html?g=funded can only ever show the studio
// card. This copies game.html once per game, as game-<slug>.html, with
// the title, description, picture and address written into the <head>.
// The page body is unchanged; main.js fills it in exactly as on
// game.html (the slug is in data-game on the game box).
//
// Like sync-releases.mjs it only writes into the deploy copy (_site), so
// the repo never holds these files and adding a game still needs no HTML
// edit. It also adds the pages to _site/sitemap.xml.
//
// Run it with:  node .github/scripts/make-game-pages.mjs _site
// Plain Node, no packages.
// =====================================================================

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.argv[2] || ".";
const SITE = "https://longlight.games/";
// Hidden projects ("hidden": true) get no page.
const projects = JSON.parse(readFileSync(join(ROOT, "projects.json"), "utf8")).filter((p) => !p.hidden);
const template = readFileSync(join(ROOT, "game.html"), "utf8");

// Same as projectSlug in main.js: "Prairie Engine Works" -> "prairie-engine-works".
const slug = (title) => String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
// Text going into HTML: & < > " must be written as codes.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Swap one piece of the template. If game.html changes so a piece can't
// be found, stop with a clear message rather than publish a half-made page.
// `write` is a function that returns the new text; it is handed the piece
// that matched and then each bracketed part of the pattern (here `start`,
// the bit to keep in front). A function is used on purpose: in a plain
// replacement text JavaScript reads "$1", "$&" and the like as codes, so a
// summary saying "$100k" came out as the start of the tag followed by
// "00k" (the Funded page, November 2026). With a function, "$" is just "$".
function swap(html, pattern, write, what) {
  if (!pattern.test(html)) throw new Error(`make-game-pages: couldn't find ${what} in game.html. Update this script to match.`);
  return html.replace(pattern, write);
}

// The same as wallWidth and gamePaint in main.js: change both.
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

const made = [];
for (const p of projects) {
  if (String(p.category || "").trim().toLowerCase() !== "game" || !p.title) continue;
  const s = slug(p.title);
  const file = `game-${s}.html`;
  const title = esc(`${p.title} · Longlight Interactive`);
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
  // The elevator wall: how many letters to fit, in the game's own colour.
  const paint = gamePaint(p.colour);
  html = swap(html, /(<section class="page-head[^"]*" style=")--w: [\d.]+"/, (_, start) => `${start}--w: ${wallWidth(p.title)}${paint ? "; --wall: " + paint : ""}"`, "the page head");
  html = swap(html, /data-projects="game"/, () => `data-projects="game" data-game="${s}"`, "the game box");
  // A public game's page wears its own colours (game-look.css) from the first frame.
  if (p.supporters !== true) html = swap(html, /<body>/, () => `<body data-look="${s}">`, "<body>");
  // The sharp cover (1280x960) replaces the studio picture. No cover: keep the
  // studio card. "?v=" is a fingerprint of the picture, so apps that remember
  // link previews fetch it again when the cover changes.
  if (p.image) {
    const cover = p.image.replace(/(\.\w+)$/, "@2x$1");
    const print = createHash("sha256").update(readFileSync(join(ROOT, cover))).digest("hex").slice(0, 8);
    html = swap(html, /(<meta property="og:image" content=")[^"]*/, (_, start) => start + SITE + esc(cover) + "?v=" + print, "og:image");
    html = swap(html, /(<meta property="og:image:width" content=")[^"]*/, (_, start) => start + "1280", "og:image:width");
    html = swap(html, /(<meta property="og:image:height" content=")[^"]*/, (_, start) => start + "960", "og:image:height");
    html = swap(html, /(<meta property="og:image:alt" content=")[^"]*/, (_, start) => start + esc("Cover of " + p.title), "og:image:alt");
  }
  // Search engines: a small block of facts about the game (schema.org
  // "VideoGame") so Google can show it as a game played in a browser.
  // It is data, not a script: the browser never runs it, so the page's
  // security tag needs no fingerprint for it. "<" is written as \u003c so
  // a summary can never close the block early.
  const facts = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: p.title,
    url,
    description: p.summary || "A Longlight Interactive browser game.",
    gamePlatform: "Web browser",
    applicationCategory: "Game",
    operatingSystem: "Any (plays in a web browser)",
    author: { "@type": "Organization", name: "Longlight Interactive", url: SITE },
    publisher: { "@type": "Organization", name: "Longlight Interactive", url: SITE },
  };
  if (p.kind) facts.genre = String(p.kind).replace(/^(a|an) /i, ""); // "a pawn-shop sim" -> "pawn-shop sim"
  if (p.version) facts.softwareVersion = String(p.version).replace(/^v/i, "");
  if (p.image) facts.image = SITE + p.image;
  // Free, and where to play it: not said for a Supporter game, whose page
  // shows a lock in place of Play.
  if (p.supporters !== true) {
    facts.isAccessibleForFree = true;
    facts.offers = { "@type": "Offer", price: "0", priceCurrency: "CAD" };
    if (p.link && /^https:\/\//.test(p.link)) facts.sameAs = p.link;
  }
  const factsJson = JSON.stringify(facts).replace(/</g, "\\u003c");
  html = swap(html, /<\/head>/, () => `  <script type="application/ld+json">${factsJson}</script>\n</head>`, "</head>");

  writeFileSync(join(ROOT, file), html);
  made.push(file);
}

// Add the pages to the sitemap so search engines find them.
const mapFile = join(ROOT, "sitemap.xml");
let map = readFileSync(mapFile, "utf8");
const lines = made.filter((f) => !map.includes(f)).map((f) => `  <url><loc>${SITE}${f}</loc></url>\n`).join("");
map = swap(map, /<\/urlset>/, () => `${lines}</urlset>`, "</urlset>");
writeFileSync(mapFile, map);

console.log(`Made ${made.length} game page(s): ${made.join(", ")}`);
