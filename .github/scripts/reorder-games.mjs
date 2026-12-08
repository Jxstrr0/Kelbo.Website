// =====================================================================
// REORDER GAMES
// ---------------------------------------------------------------------
// Puts the games in a new order, everywhere the site keeps that order:
//
//   - projects.json        the order every page shows (Kelbo's ranking)
//   - passport/registry.json  the Passport's list, kept in the same order
//   - gallery.html         the art gallery's groups, one per game
//
// Kelbo picks the order on his private "Games order" page (a Claude
// artifact; see README "Change the order of the games"), copies it, and
// pastes it into the chat. Claude runs this with that list:
//
//   node .github/scripts/reorder-games.mjs "Prairie Engine Works" "Scrapline" ...
//
// Give every game's title once, hidden games included (they keep their
// place for when they go on the site). Only the order changes: titles,
// "hidden", "featured" and everything else stay as they are. Projects
// that aren't games (the trading ones) don't move. Run it again with
// the same list and nothing changes.
// Plain Node, no packages.
// =====================================================================

import { readFileSync, writeFileSync } from "node:fs";

const order = process.argv.slice(2).map((t) => t.trim()).filter(Boolean);

function fail(message) {
  console.error("reorder-games: " + message);
  process.exit(1);
}

// ---- 1. projects.json -------------------------------------------------
const projects = JSON.parse(readFileSync("projects.json", "utf8"));
const games = projects.filter((p) => p.category === "Game");
const titles = games.map((g) => g.title);

if (order.length === 0) {
  console.log("Current order (copy, rearrange, pass back as arguments):");
  titles.forEach((t, i) => console.log(`  ${i + 1}. ${t}${games[i].hidden ? "  (hidden)" : games[i].supporters ? "  (Level 2)" : ""}`));
  process.exit(0);
}

// The list must name every game exactly once, so nothing is lost or doubled.
const unknown = order.filter((t) => !titles.includes(t));
const missing = titles.filter((t) => !order.includes(t));
const doubled = order.filter((t, i) => order.indexOf(t) !== i);
if (unknown.length) fail(`not a game in projects.json: ${unknown.join(", ")}`);
if (missing.length) fail(`the list leaves out: ${missing.join(", ")}`);
if (doubled.length) fail(`named twice: ${doubled.join(", ")}`);

// Fill the slots the games already sit in, so non-games keep their places.
const byTitle = new Map(games.map((g) => [g.title, g]));
let next = 0;
const reordered = projects.map((p) => (p.category === "Game" ? byTitle.get(order[next++]) : p));
const newProjects = JSON.stringify(reordered, null, 2) + "\n";

// Puts `items` (each with a title) in the new order, keeping any whose
// title isn't in the list where it was.
function sortSlots(items) {
  const wanted = order.filter((t) => items.some((it) => it.title === t));
  let i = 0;
  return items.map((it) => {
    if (!order.includes(it.title)) return it;
    const title = wanted[i++];
    return items.find((x) => x.title === title);
  });
}

// ---- 2. passport/registry.json (one game per line, hand-aligned) -------
// Moved line by line so the lined-up columns stay as they are.
const regPath = "passport/registry.json";
const regText = readFileSync(regPath, "utf8");
const regLines = regText.split("\n");
const gameLine = /^\s*\{\s*"id":.*"title":\s*"([^"]+)"/;
const slots = [];
regLines.forEach((line, index) => {
  const m = line.match(gameLine);
  if (m) slots.push({ index, title: m[1], body: line.replace(/,\s*$/, "") });
});
const sortedReg = sortSlots(slots);
slots.forEach((slot, k) => {
  regLines[slot.index] = sortedReg[k].body + (k < slots.length - 1 ? "," : "");
});
const newReg = regLines.join("\n");
JSON.parse(newReg); // stop here, before anything is written, if it no longer reads as JSON

// ---- 3. gallery.html (an <h3> and its <div class="gallery"> per game) --
const galPath = "gallery.html";
const gal = readFileSync(galPath, "utf8");
const block = /[ \t]*<h3 class="gallery__game"><a [^>]*>([^<]+)<\/a><\/h3>\n[ \t]*<div class="gallery">[\s\S]*?\n[ \t]*<\/div>\n/g;
const blocks = [...gal.matchAll(block)].map((m) => ({ title: m[1], text: m[0], at: m.index }));
const sortedGal = sortSlots(blocks);
let out = "";
let from = 0;
blocks.forEach((b, k) => {
  out += gal.slice(from, b.at) + sortedGal[k].text;
  from = b.at + b.text.length;
});
const newGal = out + gal.slice(from);

// Everything worked out: write all three together.
writeFileSync("projects.json", newProjects);
writeFileSync(regPath, newReg);
writeFileSync(galPath, newGal);

console.log("New order:");
order.forEach((t, i) => console.log(`  ${i + 1}. ${t}${byTitle.get(t).hidden ? "  (hidden)" : byTitle.get(t).supporters ? "  (Level 2)" : ""}`));
console.log(`Moved in projects.json, ${slots.length} Passport lines and ${blocks.length} gallery groups.`);
