// =====================================================================
// MAKE NOW
// ---------------------------------------------------------------------
// Keeps the home page's "Now building" strip from going stale.
//
// The strip comes from now.json, which Kelbo or the Devlog Writer edits
// by hand (well, by robot). When nobody has touched it for a week, this
// fills it from the games' newest releases instead: the two most recent
// releases of games shown on the site, each linking to that game's own
// page. It never spends anything: the release lines are already in
// projects.json (sync-releases.mjs put them there a step earlier).
//
// The rule, in plain words:
//   - now.json is less than KEEP_DAYS old: keep it exactly as written.
//   - otherwise, if a game has released since now.json's date, show the
//     newest releases (and "Updated" becomes that release's date).
//   - otherwise keep it (nothing newer to say).
//
// Like sync-releases.mjs it only writes into the deploy copy (_site), so
// the repo's now.json is never changed. Run it after sync-releases.mjs
// and make-game-pages.mjs:  node .github/scripts/make-now.mjs _site
// Plain Node, no packages.
// =====================================================================

import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.argv[2] || ".";
const KEEP_DAYS = 7; // a hand-written (or Devlog Writer) strip stays this long
const SHOW = 2; // the hero's ticker shows the first two items
const MAX_CHARS = 90; // a release line longer than this is cut with "…"

const day = (text) => (typeof text === "string" && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : "");
const ageDays = (d) => Math.floor((Date.now() - Date.parse(d + "T12:00:00Z")) / 86400000);
// Same as projectSlug in main.js: "Prairie Engine Works" -> "prairie-engine-works".
const slug = (title) => String(title || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

function report(text) {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Now building strip\n${text}\n`);
}

let now = {};
try {
  now = JSON.parse(readFileSync(join(ROOT, "now.json"), "utf8")) || {};
} catch {
  // No now.json (or a typo in it): start from nothing, the releases fill it.
}
const projects = JSON.parse(readFileSync(join(ROOT, "projects.json"), "utf8"));
const written = day(now.updated);

if (written && ageDays(written) < KEEP_DAYS) {
  report(`Kept now.json as written (updated ${written}, under ${KEEP_DAYS} days old).`);
  process.exit(0);
}

// Games on the site with a release date and a "what's new" line, newest first.
const releases = projects
  .filter((p) => !p.hidden && p.supporters !== true && String(p.category || "").trim().toLowerCase() === "game")
  .filter((p) => day(p.released) && typeof p.latest === "string" && p.latest.trim())
  .sort((a, b) => (a.released < b.released ? 1 : a.released > b.released ? -1 : 0));

const newest = releases[0];
if (!newest || (written && newest.released <= written)) {
  report("Kept now.json as written (no game has released since it was updated).");
  process.exit(0);
}

const items = releases.slice(0, SHOW).map((p) => {
  // "Playtest fixes, clearer race week (#333)" -> drop the pull request number.
  let line = p.latest.replace(/\s*\(#\d+\)\s*$/, "").replace(/\.\s*$/, "").trim();
  let text = `${p.title}: ${line}`;
  const letters = Array.from(text);
  if (letters.length > MAX_CHARS) text = letters.slice(0, MAX_CHARS - 1).join("").trimEnd() + "…";
  return { text, link: `game-${slug(p.title)}.html` };
});

writeFileSync(join(ROOT, "now.json"), JSON.stringify({ updated: newest.released, items }, null, 2) + "\n");
report(`Filled from the newest releases (now.json was ${written ? `from ${written}` : "empty"}):\n${items.map((it) => `- ${it.text}`).join("\n")}`);
