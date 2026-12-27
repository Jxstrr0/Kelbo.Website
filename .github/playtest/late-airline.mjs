// Makes the saved airline that the late run of the Tired Metal playtest starts from: the game's own
// simulator (tools/balance.mjs) runs a good airline from 1980 to START, by the real rules.
// Runs in the build job, which has no key.   node late-airline.mjs <the game's folder> <file to write>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [dir, out] = process.argv.slice(2);
const START = 2038, SEED = 11;
const { play, STYLES } = await import(pathToFileURL(path.resolve(dir, "tools/balance.mjs")).href);
const { game } = play(STYLES.both, SEED, false, START);
const newest = game.planes.reduce((a, b) => (b.mk > a.mk ? b : a));
fs.writeFileSync(out, JSON.stringify({ game, design: newest.d, tries: 3, stormSeen: true, route: null, brief: null, screen: "air", best: 0, at: 1 }));
console.log(`Airline made: ${game.year}, ${game.planes.length} planes, ${new Set(game.planes.map((p) => p.route)).size} routes, cash ${game.cash.toFixed(1)}`);
