// =====================================================================
// MAKE LAB PAGES
// ---------------------------------------------------------------------
// Gives every Lab item that has a page (a "summary" in lab.json) its own
// address, lab-<slug>.html, the way make-game-pages.mjs does for games.
//
// Why: lab-item.html?p=<slug> is filled in by main.js, so link previews,
// Google Scholar and other robots that don't run JavaScript only ever saw
// the general Lab card. Each copy has the item's title, tagline, cover and
// address written into the <head>, plus:
//   - Research: Google Scholar's "citation_" tags (title, author, date,
//     PDF) and a schema.org ScholarlyArticle block, so the papers can show
//     up in Scholar and Google.
//   - Tools: a schema.org SoftwareApplication block.
//   - The tagline and summary inside the <noscript> box, so a robot that
//     doesn't run JavaScript still reads the words.
// The page body is otherwise unchanged; main.js fills it in exactly as on
// lab-item.html (the slug is in data-lab-slug on the item box).
//
// Like make-game-pages.mjs it only writes into the deploy copy (_site), so
// the repo never holds these files and adding to the Lab still needs no
// HTML edit. It also adds the pages to _site/sitemap.xml.
//
// An item with "replacedBy" keeps its page (old links work), but its
// canonical link points at the new page and it stays out of the sitemap.
//
// The author is "Kelbo" (or the item's "author"). Never a real name.
//
// Run it with:  node .github/scripts/make-lab-pages.mjs _site
// Plain Node, no packages.
// =====================================================================

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.argv[2] || ".";
const SITE = "https://longlight.games/";
const items = JSON.parse(readFileSync(join(ROOT, "lab.json"), "utf8"));
const template = readFileSync(join(ROOT, "lab-item.html"), "utf8");

// Text going into HTML: & < > " must be written as codes.
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Titles hold no-break spaces ("A(31, 6, 5)"); plain spaces read better in tags.
const plain = (s) => String(s || "").replace(/ /g, " ").trim();

// Swap one piece of the template; stop with a clear message if it's gone
// (same idea, and same function-not-string reason, as make-game-pages.mjs).
function swap(html, pattern, write, what) {
  if (!pattern.test(html)) throw new Error(`make-lab-pages: couldn't find ${what} in lab-item.html. Update this script to match.`);
  return html.replace(pattern, write);
}

const made = [];
const listed = []; // the pages that go in the sitemap
for (const it of items) {
  // Same rule as main.js: a page only for a shown item with a summary.
  if (!it || it.hidden || !it.summary || !/^[a-z0-9-]{1,40}$/.test(String(it.slug || "")) || it.slug === "item") continue;
  const file = `lab-${it.slug}.html`;
  const name = plain(it.title);
  const title = esc(`${name} · Longlight Interactive`);
  const about = esc(plain(it.tagline || it.summary).slice(0, 300));
  const url = SITE + file;
  const author = plain(it.author) || "Kelbo";
  const research = it.kind === "Research";

  let html = template;
  html = swap(html, /<title>[^<]*<\/title>/, () => `<title>${title}</title>`, "the <title>");
  html = swap(html, /(<meta name="description" content=")[^"]*/, (_, start) => start + about, "the description");
  html = swap(html, /(<meta property="og:title" content=")[^"]*/, (_, start) => start + title, "og:title");
  html = swap(html, /(<meta property="og:description" content=")[^"]*/, (_, start) => start + about, "og:description");
  html = swap(html, /(<meta property="og:url" content=")[^"]*/, (_, start) => start + url, "og:url");
  html = swap(html, /(<link rel="canonical" href=")[^"]*/, (_, start) => start + (it.replacedBy ? `${SITE}lab-${it.replacedBy}.html` : url), "the canonical link");
  html = swap(html, /(<h1 data-lab-title>)[^<]*/, (_, start) => start + esc(name), "the <h1>");
  html = swap(html, /data-lab="item"/, () => `data-lab="item" data-lab-slug="${it.slug}"`, "the item box");
  if (research) html = html.replace(/(<meta property="og:type" content=")[^"]*/, (_, start) => start + "article");
  if (it.image) {
    html = swap(html, /(<meta property="og:image" content=")[^"]*/, (_, start) => start + SITE + esc(it.image), "og:image");
    html = swap(html, /(<meta property="og:image:width" content=")[^"]*/, (_, start) => start + "640", "og:image:width");
    html = swap(html, /(<meta property="og:image:height" content=")[^"]*/, (_, start) => start + "480", "og:image:height");
    html = swap(html, /(<meta property="og:image:alt" content=")[^"]*/, (_, start) => start + esc("Cover of " + name), "og:image:alt");
  }

  // Words for robots that don't run JavaScript (browsers with it on never show this).
  const words = [it.tagline, it.summary].filter(Boolean).map((t) => `        <p>${esc(plain(t))}</p>\n`).join("");
  html = swap(html, /<noscript>\n/, () => `<noscript>\n${words}`, "the <noscript> box");

  // Google Scholar reads these tags (see its "Inclusion guidelines").
  const tags = [];
  if (research) {
    tags.push(["citation_title", name], ["citation_author", author]);
    if (it.date) tags.push(["citation_publication_date", it.date.replace(/-/g, "/")]);
    if (it.file) tags.push(["citation_pdf_url", SITE + it.file]);
    tags.push(["citation_publisher", "Longlight Interactive"], ["citation_abstract_html_url", url]);
  }

  // schema.org facts, as data (never run, so the security tag needs no
  // fingerprint). "<" is written as < so no text can close the block.
  const facts = research
    ? {
        "@context": "https://schema.org",
        "@type": "ScholarlyArticle",
        headline: name.slice(0, 110),
        name,
        url,
        abstract: plain(it.summary),
        author: { "@type": "Person", name: author, url: SITE + "about.html" },
        publisher: { "@type": "Organization", name: "Longlight Interactive", url: SITE },
        isAccessibleForFree: it.price !== "supporter" && it.price !== "paid",
        inLanguage: "en",
      }
    : {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name,
        url,
        description: plain(it.tagline || it.summary),
        applicationCategory: "EducationalApplication",
        operatingSystem: "Any (runs in a web browser)",
        author: { "@type": "Organization", name: "Longlight Interactive", url: SITE },
      };
  if (research && it.date) facts.datePublished = it.date;
  if (research && it.file) facts.encoding = { "@type": "MediaObject", contentUrl: SITE + it.file, encodingFormat: "application/pdf" };
  if (!research && it.price === "free") facts.offers = { "@type": "Offer", price: "0", priceCurrency: "CAD" };
  if (it.image) facts.image = SITE + it.image;
  if (it.link && /^https:\/\//.test(it.link)) facts.sameAs = it.link;
  const factsJson = JSON.stringify(facts).replace(/</g, "\\u003c");

  const head = tags.map(([k, v]) => `  <meta name="${k}" content="${esc(v)}">\n`).join("") + `  <script type="application/ld+json">${factsJson}</script>\n`;
  html = swap(html, /<\/head>/, () => `${head}</head>`, "</head>");

  writeFileSync(join(ROOT, file), html);
  made.push(file);
  if (!it.replacedBy) listed.push(file);
}

// Add the pages to the sitemap so search engines find them.
const mapFile = join(ROOT, "sitemap.xml");
let map = readFileSync(mapFile, "utf8");
const lines = listed.filter((f) => !map.includes(f)).map((f) => `  <url><loc>${SITE}${f}</loc></url>\n`).join("");
map = swap(map, /<\/urlset>/, () => `${lines}</urlset>`, "</urlset>");
writeFileSync(mapFile, map);

console.log(`Made ${made.length} Lab page(s): ${made.join(", ")}`);
