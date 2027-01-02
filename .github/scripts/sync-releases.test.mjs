// Tests for sync-releases.mjs, the deploy step that fills in each game's
// version: what it does when GitHub stumbles, and with a line the Site
// check wouldn't let through. GitHub and the live site are pretend.
//
// Plain node:test, no packages, no network.
//
// Run: node --test .github/scripts/sync-releases.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = fileURLToPath(new URL("./sync-releases.mjs", import.meta.url));
const GAME = { title: "Tin Can", code: "https://github.com/x/TinCan", version: "1.0.0.0", latest: "Months old" };
const LIVE = { ...GAME, version: "1.9.0.0", latest: "Live words", released: "2026-12-20" };
const RELEASE = { tag_name: "v1.9.1.0", name: "v1.9.1.0 - Night mode", body: "Lanterns on every dock.", published_at: "2026-12-25T10:00:00Z" };

// "github": the answers in turn (a number is a failure). "live": the live
// projects.json, or a number when that is down as well.
function run(github, { live = [LIVE], line } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "sync-"));
  writeFileSync(join(dir, "projects.json"), JSON.stringify([GAME]));
  if (line) writeFileSync(join(dir, "release-lines.json"), JSON.stringify({ "TinCan@v1.9.1.0": { line } }));
  const fake = join(dir, "fake.mjs");
  writeFileSync(fake, `const G = ${JSON.stringify(github)}, L = ${JSON.stringify(live)};
    const give = (a) => typeof a === "number" ? new Response("{}", { status: a }) : new Response(JSON.stringify(a));
    globalThis.fetch = async (u) => { u = String(u);
      if (u.startsWith("https://api.github.com/")) return give(G.length > 1 ? G.shift() : G[0]);
      if (u === "https://longlight.games/projects.json") return give(L);
      throw new Error("blocked " + u); };
    globalThis.setTimeout = (f) => { queueMicrotask(f); };`);
  const r = spawnSync(process.execPath, ["--import", fake, SCRIPT, dir], { encoding: "utf8", env: { ...process.env, GITHUB_STEP_SUMMARY: "", GITHUB_TOKEN: "" } });
  const [game] = JSON.parse(readFileSync(join(dir, "projects.json"), "utf8"));
  rmSync(dir, { recursive: true, force: true });
  assert.equal(r.status, 0, r.stderr);
  return { game, out: r.stdout };
}

test("a release fills in the version and its words", () => {
  const { game } = run([RELEASE]);
  assert.equal(game.version, "1.9.1.0");
  assert.equal(game.latest, "Night mode");
});

test("invisible marks in a release never reach a card, and a family emoji stays whole", () => {
  const title = "v1.9.1.0 - Night\u200B\uFEFF mo\u00ADde\u{E0041}\u202E \u{1F468}\u200D\u{1F467}";
  assert.equal(run([{ ...RELEASE, name: title }]).game.latest, "Night mode \u{1F468}\u200D\u{1F467}");
  assert.equal(run([{ ...RELEASE, name: "v1.9.1.0", body: title }]).game.latest, "Night mode \u{1F468}\u200D\u{1F467}");
});

test("very long, odd release notes don't hold up the deploy, and an unfinished comment stays hidden", () => {
  const start = Date.now();
  for (const odd of ["<!--", "[", "[](", "(#1)", " (1.1)"]) run([{ ...RELEASE, name: "v1.9.1.0", body: "a" + odd.repeat(120000 / odd.length) + "b" }]);
  assert.ok(Date.now() - start < 5000, `took ${Date.now() - start} ms`); // it was about 35 seconds
  assert.equal(run([{ ...RELEASE, name: "v1.9.1.0", body: "Lanterns. <!-- note to self " + "x".repeat(5000) + " -->" }]).game.latest, "Lanterns");
});

test("one stumble is asked again", () => {
  assert.equal(run([502, RELEASE]).game.version, "1.9.1.0");
});

test("when GitHub is down, the live version never goes backwards", () => {
  const { game, out } = run([502]);
  assert.deepEqual([game.version, game.latest, game.released], ["1.9.0.0", "Live words", "2026-12-20"]);
  assert.match(out, /kept the live site's 1\.9\.0\.0/);
});

test("a version bumped by hand is kept over an older live one, and nothing breaks with both down", () => {
  assert.equal(run([502], { live: [{ ...LIVE, version: "0.9.0.0" }] }).game.version, "1.0.0.0");
  assert.equal(run([502], { live: 503 }).game.latest, "Months old");
});

test("a line the Site check would refuse gives way to the next one, then to none", () => {
  const bad = "v1.9.1.0 - We added 12 contracts to the board";
  const { game, out } = run([{ ...RELEASE, name: bad }]);
  assert.equal(game.latest, "Lanterns on every dock");
  assert.match(out, /left out a line/);
  assert.equal(run([{ ...RELEASE, name: bad, body: "Fixes the freeze above 1" + "0".repeat(9) + " points" }]).game.latest, "");
  assert.equal(run([RELEASE], { line: "We added 12 contracts to the board" }).game.latest, "Night mode");
});
