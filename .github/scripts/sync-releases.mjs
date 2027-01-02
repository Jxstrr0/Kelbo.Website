// =====================================================================
// SYNC GAME RELEASES
// ---------------------------------------------------------------------
// Fills in each game's "version" and "latest" on the live site from the
// newest GitHub Release in that game's own repo, so shipping a game
// updates the site without anyone touching projects.json.
//
// How it decides, for every project with a GitHub "code" link:
//   - No releases yet: leaves projects.json exactly as written.
//   - The release is the same version or newer: uses the release.
//       version = the tag without the "v", padded to four numbers
//                 (tag v1.2.0  ->  "1.2.0.0")
//       latest  = the player-friendly line for that exact release from
//                 release-lines.json (written by release-lines.mjs), or
//                 if there isn't one, the release title minus any
//                 version at the front ("v1.2.0 - Night mode" -> "Night mode").
//                 A title that says nothing ("Flare Stack 1.2.39.0",
//                 "update") gives way to the first line of the release
//                 notes; if that says nothing either, latest is left blank
//   - projects.json has a NEWER version than the newest release (you
//     bumped it by hand but didn't publish a release): keeps the hand
//     version and prints a reminder.
//   - GitHub doesn't answer, twice: keeps what the live site already
//     shows for that game. (projects.json in the repo is months behind,
//     because this script normally fills in newer values.)
//   - A line that would trip the Site check's privacy scan is skipped for
//     the next choice, or left blank, so one game's words can't stop the
//     whole site from publishing.
//
// It only changes the copy of the site being deployed (the folder you
// pass in, normally _site). The projects.json in the repo is never
// edited, so this never makes commits.
//
// Run it with:  node .github/scripts/sync-releases.mjs _site
// GITHUB_TOKEN is optional locally; in Actions it's provided for free.
// =====================================================================

import { readFileSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";
import { privacyShapes, MINE } from "./privacy-shapes.mjs";

const ROOT = process.argv[2] || ".";
const FILE = join(ROOT, "projects.json");
const projects = JSON.parse(readFileSync(FILE, "utf8"));

const headers = { Accept: "application/vnd.github+json", "User-Agent": "longlight-site-sync" };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

// "1.10.2" vs "1.9" -> compares number by number, so 1.10 > 1.9.
function compare(a, b) {
  const pa = String(a).split(".").map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

// Every Longlight game uses four numbers, Major.Minor.Patch.Build, so an
// older or shorter tag is padded with zeros: "1.5" -> "1.5.0.0".
function fourPart(v) {
  const parts = String(v).split(".");
  while (parts.length < 4) parts.push("0");
  return parts.join(".");
}

// A release's words come from another repo, so they are tidied before they
// go on a card and into the feed. Out come: control characters (XML has no
// way to write them, so a single one would break feed.xml), every invisible
// mark that flips, splits or hides text (all but the joiner inside an emoji
// such as a family), and halves of a broken emoji. What is left
// is put on one line and cut to a card's length.
const MAX_LATEST = 140;
// Only this much of a title or of the notes is looked at. Notes can be
// 125,000 characters long, and odd ones took the clean-up 12 seconds a game.
const MAX_READ = 4000;
function tidy(text) {
  const clean = (typeof text === "string" ? text : "")
    .replace(/[\u0000-\u001F\u007F-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069\uFFFE\uFFFF]/g, " ")
    .replace(/(?!\u200D)\p{Cf}/gu, "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const letters = Array.from(clean); // whole characters, so an emoji is never cut in half
  return letters.length > MAX_LATEST ? letters.slice(0, MAX_LATEST - 1).join("").trimEnd() + "…" : clean;
}

// A real day ("2026-11-19"), not after tomorrow: the feed sorts and dates by it.
function realDay(text) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(text)) return "";
  const day = text.slice(0, 10);
  const at = Date.parse(day + "T12:00:00Z");
  if (Number.isNaN(at) || new Date(at).toISOString().slice(0, 10) !== day || at > Date.now() + 36 * 3600 * 1000) return "";
  return day;
}

// Takes the version tag off the front of a release title, and a merge
// commit's "(#140)" and a repeated "(0.90.8.0)" off its end
// ("v0.90.8.0: Voice lines (0.90.8.0) (#140)" -> "Voice lines").
function cleanTitle(title, tag) {
  let text = (typeof title === "string" ? title.slice(0, MAX_READ) : "")
    .replace(/\s+/g, " ") // one line: it is shown on a card and printed in the run log
    .replace(new RegExp(`^\\s*${tag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*`, "i"), "");
  // Some titles carry the version twice ("v1.45.0.0 - 1.45.0.0: Start
  // screen"), so keep taking a version and its dash or colon off the front
  // until none is left.
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(/^\s*v?\d+(\.\d+)*\s*/i, "").replace(/^[\s\-–—:·|,]+/, "");
  }
  return text.replace(/(\s*\((#\d+|v?\d+(\.\d+)+)\))+\s*$/i, "").trim();
}

// Whether a cleaned line tells a player anything. The game's own name (with
// or without a version) and bare words like "update" don't, and neither does
// a note about the repo's own files ("Reuse first in CLAUDE.md").
function saysSomething(line, game) {
  if (/\b[\w-]+\.(md|m?js|ts|json|ya?ml)\b/i.test(line)) return false;
  const words = line.toLowerCase().replace(game.toLowerCase(), " ")
    .replace(/v?\d+(\.\d+)+/g, " ")
    .replace(/\b(a|the|new|small|minor|version|release|build|update[sd]?|hotfix|fix(es)?|bump)\b/g, " ");
  return /\p{L}/u.test(words);
}

// The first line of a release's notes, without its Markdown. When it opens
// with a bold headline ("**Night mode.** Kelbo asked...") that is the line.
function firstNote(body, tag) {
  const line = (typeof body === "string" ? body.slice(0, MAX_READ) : "")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .split(/\r?\n/).map((l) => l.replace(/^[\s#>*+-]+(?=\s)/, "").trim()).find(Boolean) || "";
  const bold = line.match(/^\*\*(.+?)\*\*/);
  const plain = (bold ? bold[1] : line)
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // a link keeps its words
    .replace(/\*\*|__|`/g, "");
  return cleanTitle(plain, tag).replace(/(?<!\.)\.$/, "");
}

// What the live site shows for a game now (matched by its repo), or null.
// Asked for at most once a run, and only when GitHub didn't answer.
let live = null;
async function liveCopy(code) {
  if (!live) {
    try {
      const res = await fetch("https://longlight.games/projects.json", { headers: { "User-Agent": headers["User-Agent"] } });
      const list = res.ok ? await res.json() : [];
      live = Array.isArray(list) ? list : [];
    } catch { live = []; }
  }
  return live.find((p) => p && p.code === code && typeof p.version === "string" && /^\d{1,6}(\.\d{1,6}){3}$/.test(p.version)) || null;
}

// One answer from GitHub, asked again once if it stumbles. 404 is a real
// answer: no releases yet.
async function newestRelease(repo) {
  for (let tries = 1; ; tries++) {
    let problem;
    try {
      const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, { headers });
      if (res.status === 404) return { none: true };
      if (res.ok) return { release: await res.json() };
      problem = res.status;
    } catch (e) { problem = e.message || "no answer"; }
    if (tries === 2) return { problem };
    await new Promise((r) => setTimeout(r, 2000));
  }
}

// What the Site check's privacy scan would say about a line, or "".
function wouldTrip(line) {
  for (const { re, what, ok } of [...privacyShapes(), ...MINE]) {
    for (const m of line.matchAll(re)) if (!ok || !ok(m[0])) return what;
  }
  return "";
}

// Player-friendly lines written by release-lines.mjs, keyed "<repo>@<tag>"
// (Kelbo may have edited some by hand). Missing or broken: use the
// release titles, as before.
let lines = {};
try {
  const parsed = JSON.parse(readFileSync(join(ROOT, "release-lines.json"), "utf8"));
  if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) lines = parsed;
} catch { /* no lines yet */ }

const report = [];
let changed = 0;

for (const p of projects) {
  const m = (p.code || "").match(/github\.com\/([^/]+)\/([^/#?]+)/);
  if (!m) continue;
  const repo = `${m[1]}/${m[2].replace(/\.git$/, "")}`;

  const { release, none, problem } = await newestRelease(repo);
  if (none) { report.push(`- ${p.title}: no releases yet, kept projects.json as written`); continue; }
  if (problem) {
    const now = await liveCopy(p.code);
    if (now && compare(now.version, p.version || "0") >= 0) {
      p.version = now.version;
      p.latest = tidy(now.latest);
      if (realDay(now.released)) p.released = realDay(now.released);
      report.push(`- ${p.title}: couldn't reach GitHub (${problem}), kept the live site's ${now.version}`);
    } else report.push(`- ${p.title}: couldn't reach GitHub (${problem}), kept projects.json as written`);
    continue;
  }

  // GitHub answers with an object; anything else has no tag to read.
  const tag = release && typeof release.tag_name === "string" ? release.tag_name : "";
  const bare = tag.replace(/^v/i, "");
  // A version is one to four short numbers with dots between ("1.2",
  // "1.76.87.2") and nothing else. It is written into pages and the feed,
  // so a tag with letters or symbols in it is never used. (The tag is
  // tidied and shortened before it is printed, as it is someone's text.)
  if (!/^\d{1,6}(\.\d{1,6}){0,3}$/.test(bare)) { report.push(`- ${p.title}: newest release tag ${JSON.stringify(tidy(tag).slice(0, 40))} isn't a version number, skipped`); continue; }
  const version = fourPart(bare);

  if (p.version && compare(p.version, version) > 0) {
    report.push(`- ${p.title}: ⚠️ projects.json says ${p.version} but the newest release is ${tag}. Publish a release for ${p.version} so they match.`);
    continue;
  }

  const safe = (line) => {
    const what = wouldTrip(line);
    if (what) report.push(`- ${p.title}: ⚠️ left out a line from ${tag}, it looks like ${what}. Reword the release title, or give it a line in release-lines.json.`);
    return !what;
  };
  const own = tidy(lines[`${m[2].replace(/\.git$/, "")}@${tag}`]?.line);
  // A release title is often a commit summary that starts lowercase, so the
  // fallback gets a capital first letter to read as a sentence on the card.
  let title = own && safe(own) ? own : "";
  if (!title) {
    const line = [cleanTitle(release.name, tag), firstNote(release.body, tag)]
      .map(tidy).find((text) => saysSomething(text, p.title) && safe(text)) || "";
    title = line.charAt(0).toUpperCase() + line.slice(1);
  }
  const before = `${p.version} · ${p.latest}`;
  const versionMoved = compare(version, p.version || "0") !== 0;
  p.version = version;
  // The day the release went out, for the feed (make-feed.mjs). Only in
  // the deploy copy, like everything else this script fills in.
  if (realDay(release.published_at)) p.released = realDay(release.published_at);
  if (title) p.latest = title;
  // New version but the release says nothing useful: blank "latest" rather than
  // show the old version's description next to the new number.
  else if (versionMoved) p.latest = "";
  const after = `${p.version} · ${p.latest}`;

  if (before !== after) { changed++; report.push(`- ${p.title}: ${before}  →  ${after}  (from ${tag})`); }
  else report.push(`- ${p.title}: already up to date (${tag})`);
}

writeFileSync(FILE, JSON.stringify(projects, null, 2) + "\n");

const summary = `## Game releases\n${changed ? `Updated ${changed} game${changed > 1 ? "s" : ""} from their newest release.` : "No version changes."}\n\n${report.join("\n")}\n`;
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
