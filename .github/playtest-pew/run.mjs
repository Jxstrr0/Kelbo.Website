// ONE PAID PLAYTEST RUN (one-off; this folder is removed once the run is done)
//
// A robot player plays one local copy of a game through the daemon (daemon.cjs), then writes a
// playtest report. First used for three games on 30 Nov 2026; this copy runs Prairie Engine
// Works round 2 only (Kelbo's yes, 1 Dec 2026, capped by the workflow).
//   ppw, wrecker: Claude Fable 5.2 plays, high effort.
//   pew:          Claude Opus 5.5 plays and Claude Fable 5.2 advises (the advisor tool).
//
//   node .github/playtest-pew/run.mjs <game> <round> <capUSD> <stepCap>
//
// Rails, so a run can't spend past what Kelbo agreed to:
//   1. Steps: the daemon refuses play past the step cap.
//   2. Dollars: every answer is priced from its real token counts. At 85% of the cap the player is
//      told to write its report; at 100% no more requests are sent.
//   3. The clock: past DEADLINE (epoch ms) the player is told to write its report, and 12 minutes
//      later the run stops.
// Prints counts and costs only, never a prompt or the player's words: the Actions log is public.
// Everything else (report, cost, pictures) goes to PLAYTEST_OUT, which the workflow encrypts.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire("/tmp/tools/x.js"); // the workflow installs the SDK there
const Anthropic = require("@anthropic-ai/sdk").default;

const HERE = path.dirname(new URL(import.meta.url).pathname);
const OUT = process.env.PLAYTEST_OUT;
const ROOT = process.env.PLAYTEST_GAMES || "/tmp/games";
const [game, roundArg, capArg, stepArg] = process.argv.slice(2);
const GAMES = {
  ppw: { name: "Prairie Proof Works", brief: "BRIEF-new-games.md", docs: "docs/PLAN.md" },
  wrecker: { name: "Wrecker", brief: "BRIEF-new-games.md", docs: "docs/PLAN.md" },
  pew: { name: "Prairie Engine Works", brief: "BRIEF-pew.md", docs: "docs/DESIGN.md" },
};
const G = GAMES[game];
const ROUND = Number(roundArg);
const CAP_USD = Number(capArg);
const STEP_CAP = Number(stepArg);
if (!G || !OUT || ![1, 2, 3].includes(ROUND) || !(CAP_USD > 0) || !(STEP_CAP > 0)) {
  console.error("usage: PLAYTEST_OUT=<dir> run.mjs <ppw|wrecker|pew> <1|2|3> <capUSD> <stepCap>");
  process.exit(2);
}
if (!process.env.ANTHROPIC_API_KEY) { console.error("No key: nothing was sent."); process.exit(2); }
const GAME_DIR = path.join(ROOT, game);
const DEADLINE = Number(process.env.DEADLINE || Date.now() + 140 * 60000);
const ADVISOR_MODE = game === "pew";
const MODEL = ADVISOR_MODE ? "claude-opus-5-5" : "claude-fable-5-2";
const ADVISOR = "claude-fable-5-2";
const ADVISOR_MAX_CALLS = 5; // each call re-reads the whole history on the dearer model

// US$ per million tokens (checked 30 Nov 2026). Cache writes: 5-minute 1.25x input, 1-hour 2x input.
// A model not listed (a refusal fallback) is priced at the dearest rates, so the meter never runs low.
const RATES = {
  "claude-fable-5-2": { in: 8, out: 40, read: 0.2, w5: 10, w1h: 16 },
  "claude-opus-5-5": { in: 4, out: 20, read: 0.2, w5: 5, w1h: 8 },
};
const rate = (m) => RATES[m] || RATES["claude-fable-5-2"];

fs.mkdirSync(path.join(OUT, "reports"), { recursive: true });
fs.writeFileSync(path.join(OUT, "budget.json"), JSON.stringify({ [game]: STEP_CAP }));
fs.writeFileSync(path.join(OUT, "steps.json"), "{}");
const stepsUsed = () => { try { return Number(JSON.parse(fs.readFileSync(path.join(OUT, "steps.json"), "utf8"))[game] || 0); } catch { return 0; } };
const REPORT = path.join(OUT, "reports", `${game}-playtest-r${ROUND}.md`);
const COST = path.join(OUT, "reports", `${game}-cost-r${ROUND}.json`);

// ---- cost meter ----
const meter = { requests: 0, advisorCalls: 0, refusals: 0, fallbacks: 0, usd: 0, byModel: {} };
function price(model, u) {
  const r = rate(model);
  const cc = u.cache_creation || {};
  const w1h = cc.ephemeral_1h_input_tokens ?? 0;
  const w5 = cc.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens || 0) - w1h);
  const t = (meter.byModel[model] ||= { input: 0, output: 0, cacheRead: 0, cacheWrite5m: 0, cacheWrite1h: 0, usd: 0 });
  t.input += u.input_tokens || 0; t.output += u.output_tokens || 0; t.cacheRead += u.cache_read_input_tokens || 0;
  t.cacheWrite5m += w5; t.cacheWrite1h += w1h;
  const usd = ((u.input_tokens || 0) * r.in + (u.output_tokens || 0) * r.out + (u.cache_read_input_tokens || 0) * r.read + w5 * r.w5 + w1h * r.w1h) / 1e6;
  t.usd += usd; meter.usd += usd;
}
function charge(msg) {
  meter.requests++;
  const its = msg.usage?.iterations;
  if (Array.isArray(its) && its.length) {
    for (const it of its) {
      if (it.type === "advisor_message") meter.advisorCalls++;
      if (it.type === "fallback_message") meter.fallbacks++;
      price(it.model || (it.type === "advisor_message" ? ADVISOR : msg.model || MODEL), it);
    }
  } else price(msg.model || MODEL, msg.usage || {});
}
const saveCost = (status) => fs.writeFileSync(COST, JSON.stringify({
  game, round: ROUND, model: MODEL, advisor: ADVISOR_MODE ? ADVISOR : null, status, capUSD: CAP_USD,
  steps: stepsUsed(), stepCap: STEP_CAP, ...meter, usd: +meter.usd.toFixed(4), at: new Date().toISOString(),
}, null, 1));

// ---- tools the player gets ----
const tools = [
  {
    name: "play",
    description: 'Send one list of commands to the game (one step). Commands are separated by ";". The result is the text on screen and what can be tapped. See the brief for the command list.',
    input_schema: { type: "object", properties: { commands: { type: "string" } }, required: ["commands"], additionalProperties: false },
  },
  {
    name: "look_at_picture",
    description: 'Look at a picture you saved with "shot <name>". Give the same name.',
    input_schema: { type: "object", properties: { name: { type: "string" } }, required: ["name"], additionalProperties: false },
  },
  {
    name: "read_file",
    description: `Read a file from the game's folder, such as ${G.docs}. Only allowed in the last quarter of your steps.`,
    input_schema: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false },
  },
  {
    name: "write_report",
    description: "Save your report (Markdown). Calling it again replaces it.",
    input_schema: { type: "object", properties: { markdown: { type: "string" } }, required: ["markdown"], additionalProperties: false },
  },
];
if (ADVISOR_MODE) tools.push({ type: "advisor_20260301", name: "advisor", model: ADVISOR, max_uses: ADVISOR_MAX_CALLS, max_tokens: 4000, caching: { type: "ephemeral", ttl: "5m" } });

const WRAP_UP = "Stop playing now and write your report with write_report.";
function runTool(name, input) {
  if (name === "play") {
    if (meter.usd >= CAP_USD * 0.85) return `Money budget nearly spent. ${WRAP_UP}`;
    if (Date.now() >= DEADLINE) return `Out of time. ${WRAP_UP}`;
    try {
      return execFileSync("node", [path.join(HERE, "do.cjs"), game, String(input.commands)], { encoding: "utf8", timeout: 180000 }).slice(0, 9000);
    } catch (e) { return `! play failed: ${String(e.message).slice(0, 300)}`; }
  }
  if (name === "look_at_picture") {
    const n = String(input.name).replace(/[^\w.-]/g, "_").replace(new RegExp(`^${game}-`), "").replace(/\.png$/, "");
    const f = path.join(OUT, "shots", `${game}-${n}.png`);
    if (!fs.existsSync(f)) return `! no picture called ${n}`;
    return [{ type: "image", source: { type: "base64", media_type: "image/png", data: fs.readFileSync(f).toString("base64") } }];
  }
  if (name === "read_file") {
    if (stepsUsed() < STEP_CAP * 0.75) return `! not yet: files open after step ${Math.ceil(STEP_CAP * 0.75)}. Keep playing blind.`;
    const f = path.resolve(GAME_DIR, String(input.path));
    if (!f.startsWith(GAME_DIR + "/") || !fs.existsSync(f) || !fs.statSync(f).isFile()) return "! no such file in the game folder";
    return fs.readFileSync(f, "utf8").slice(0, 20000);
  }
  if (name === "write_report") {
    fs.writeFileSync(REPORT, String(input.markdown));
    return "Saved. If you are done, reply with a five-line summary and stop.";
  }
  return `! unknown tool ${name}`;
}

// ---- the prompt ----
const brief = fs.readFileSync(path.join(HERE, G.brief), "utf8");
const commit = execFileSync("git", ["-C", GAME_DIR, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim();
let version = "";
try { version = fs.readFileSync(path.join(GAME_DIR, "VERSION"), "utf8").trim(); } catch {
  try { version = (fs.readFileSync(path.join(GAME_DIR, "src/app/state.js"), "utf8").match(/VERSION="([\d.]+)"/) || [])[1] || ""; } catch {}
}
let system = `You are a playtester. Today is ${new Date().toISOString().slice(0, 10)}. The game is ${G.name} (\`${game}\`), version ${version} at commit ${commit}. Your step cap is ${STEP_CAP} play calls.\n\n`;
if (ADVISOR_MODE) system += `You have access to an \`advisor\` tool backed by a stronger reviewer model. It takes NO parameters: when you call advisor(), your whole history is forwarded to it. You may call it at most ${ADVISOR_MAX_CALLS} times in the whole playtest.

Call advisor after the cold open (once you have seen the first screens), before committing to a plan for the career, when stuck (a dead end, a screen you cannot get past, numbers that don't add up), and once before writing the report, to check your findings are real and ranked well. Save your report with write_report BEFORE that last call, then update it afterwards. Give the advice serious weight, but what the game actually showed you wins over any guess.\n\n`;
system += `Below is your brief. Follow it exactly.\n\n${brief}`;

let first = `Playtest \`${game}\` (${G.name}), round ${ROUND}. `;
if (ROUND === 1) first += "This is a fresh phone: open the game and begin the cold open.";
else if (ROUND === 3) first += "This is a fresh phone: the saves from rounds 1 and 2 are gone. Follow the round 3 plan: get through the early game quickly, then spend your steps on the late game.";
else if (ROUND === 2 && game === "pew") first += "This is a fresh phone: round 1 ran on another phone and its save is gone. Follow the round 2 plan in the brief: get through the start quickly, check the two fixes, then spend your steps on what round 1 never reached.";
else {
  const r1 = path.join(OUT, "reports", `${game}-playtest-r1.md`);
  first += `The save from round 1 is still on this phone. Follow the round 2 plan. Round 1's report:\n\n${fs.existsSync(r1) ? fs.readFileSync(r1, "utf8") : "(round 1 left no report: keep to the round 2 plan anyway)"}`;
}
const messages = [{ role: "user", content: first }];

// The cloud runner may set ANTHROPIC_BASE_URL for something else; this run goes to the public API.
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, baseURL: "https://api.anthropic.com", maxRetries: 2, timeout: 15 * 60 * 1000 });
const extra = ADVISOR_MODE
  ? { betas: ["advisor-tool-2026-03-01"], output_config: { effort: "medium" } }
  // A refused turn (the classifiers can be wary of a rifle game) is re-run on a fallback model
  // instead of ending the playtest; the fallback's tokens are priced in the meter.
  : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "high" } };

// ---- the loop ----
let status = "running";
try {
  for (let turn = 0; turn < STEP_CAP * 2 + 40; turn++) {
    if (meter.usd >= CAP_USD) { status = "stopped at the money cap"; break; }
    if (Date.now() >= DEADLINE + 12 * 60000) { status = "stopped at the time limit"; break; }
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      cache_control: { type: "ephemeral" }, // the growing history is re-read from cache on every request
      system, tools, messages, ...extra,
    });
    const msg = await stream.finalMessage();
    charge(msg);
    messages.push({ role: "assistant", content: msg.content }); // unchanged, thinking blocks included
    console.log(`${game} r${ROUND} req ${meter.requests} step ${stepsUsed()}/${STEP_CAP} US$${meter.usd.toFixed(2)} ${msg.stop_reason}`);
    saveCost(status);
    if (msg.stop_reason === "pause_turn") continue;
    if (msg.stop_reason === "refusal") { meter.refusals++; status = "stopped: refusal"; break; }
    if (msg.stop_reason !== "tool_use") { status = msg.stop_reason === "end_turn" ? "finished" : `stopped: ${msg.stop_reason}`; break; }
    const results = [];
    for (const b of msg.content) {
      if (b.type !== "tool_use") continue;
      results.push({ type: "tool_result", tool_use_id: b.id, content: runTool(b.name, b.input) });
    }
    messages.push({ role: "user", content: results });
  }
} catch (e) {
  status = `stopped on an error: ${String(e.status || "")} ${String(e.error?.error?.type || e.name || "")}`.trim();
}
if (status === "running") status = "stopped: turn limit";
saveCost(status);
console.log(`${game} r${ROUND}: ${status}. Steps ${stepsUsed()} of ${STEP_CAP}, ${meter.requests} requests, ${meter.advisorCalls} advisor calls, ${meter.fallbacks} fallbacks, US$${meter.usd.toFixed(2)}. Report ${fs.existsSync(REPORT) ? "saved" : "NOT saved"}.`);
for (const [m, t] of Object.entries(meter.byModel)) console.log(`  ${m}: US$${t.usd.toFixed(2)} (in ${t.input}, out ${t.output}, read ${t.cacheRead}, write ${t.cacheWrite5m + t.cacheWrite1h})`);
