// Makes the saved airline that this playtest starts from: a small one, short on cash, in 2036. The game's own
// pretend beginner (tools/newcomer.mjs) ran it from 1980 by the real rules, mistakes and all.
// Runs in the build job, which has no key.   node small-airline.mjs <the game's folder> <file to write>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const [dir, out] = process.argv.slice(2);
const START = 2036;
const load = (file) => import(pathToFileURL(path.resolve(dir, file)).href);
const { newcomer } = await load("tools/newcomer.mjs"), sim = await load("src/sim/index.js");
// Airline 2 fits today. If the game's rules change first, take the next one that is still flying a few planes on little money.
const fits = (g) => g.year === START && g.planes.length >= 3 && g.planes.length <= 5 && g.cash > 0 && g.cash < 6 && sim.nextStep(g);
let game, seed;
for (seed = 2; seed < 60; seed++) if (fits((game = newcomer(seed, false, START).game))) break;
if (!fits(game)) throw new Error("no small airline fits");
const newest = game.planes.reduce((a, b) => (b.mk > a.mk ? b : a));
fs.writeFileSync(out, JSON.stringify({ game, design: newest.d, tries: 3, stormSeen: true, route: null, brief: null, screen: "air", best: 0, at: 1 }));
console.log(`Airline ${seed} made: ${game.year}, ${game.planes.length} planes, cash ${game.cash.toFixed(1)}`);
