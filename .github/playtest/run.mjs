// ONE PLAYTEST RUN of Tired Metal (one-off, Dec 27, 2026; this folder is removed once the runs are done).
//
// A robot player (Claude Opus 5.6, high effort) plays a local copy of Tired Metal on the
// pretend phone (phone.cjs), then writes a playtest report. Kelbo said yes to two runs on Dec 27, 2026,
// for up to US$10 in total. The caps in games.json add up to US$10.
//
//   node run.mjs rehearse <game>   free: no key, no model. Checks that the game loads and the kit works.
//   node run.mjs live <game>       paid: the real run.
//
// Rails, so a run can't spend past its cap:
//   1. Dollars: every answer is priced from its real token counts. Before each request, the most it
//      could cost is worked out, and it isn't sent if that would pass the cap. The player is told to
//      write its report while there is still room for it.
//   2. Steps: the phone refuses to play past the step cap.
//   3. The clock: past DEADLINE_MIN minutes the player is told to write its report.
// No packages here, so nothing but this file ever sees the key. Prints counts and costs only, never a
// prompt or the player's words: the Actions log is public. The rest goes to PLAYTEST_REPORTS, which
// the workflow encrypts.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import https from "node:https";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const [mode, id] = process.argv.slice(2);
const GAMES = JSON.parse(fs.readFileSync(path.join(HERE, "games.json"), "utf8"));
const G = GAMES.find((g) => g.id === id);
const REPORTS = process.env.PLAYTEST_REPORTS;
const SOURCE = process.env.PLAYTEST_SOURCE || ""; // a plain clone of the game, for its docs
if (!G || !REPORTS || !["rehearse", "live"].includes(mode)) { console.error("usage: PLAYTEST_REPORTS=<dir> run.mjs rehearse|live <game>"); process.exit(2); }
fs.mkdirSync(REPORTS, { recursive: true });

// ---- the phone ----
const phone = (body, ms = 240000) => new Promise((ok, no) => {
  const req = http.request({ host: "127.0.0.1", port: 4790, method: "POST", timeout: ms }, (res) => {
    let s = ""; res.setEncoding("utf8"); res.on("data", (d) => { s += d; }); res.on("end", () => { try { ok(JSON.parse(s)); } catch (e) { no(e); } });
  });
  req.on("timeout", () => req.destroy(new Error("the phone took too long")));
  req.on("error", no); req.end(JSON.stringify(body));
});

if (mode === "rehearse") {
  const log = [];
  const play = async (script, picture = true) => { const t = Date.now(); const r = await phone({ script, picture }).catch((e) => ({ text: `! ${e.message}` })); log.push(`$ ${script}  (${Date.now() - t} ms)\n${r.text}\n`); return r; };
  await play("open; wait 9000; errors; more");
  const a = JSON.parse((/js: (.*)/.exec((await play("js window.__playtestClock.read(); quiet", false)).text) || [])[1] || "{}");
  await new Promise((r) => setTimeout(r, 5000)); // the player "thinks": the game must not move
  const b = JSON.parse((/js: (.*)/.exec((await play("js window.__playtestClock.read(); wait 4000; quiet", false)).text) || [])[1] || "{}");
  const c = JSON.parse((/js: (.*)/.exec((await play("js window.__playtestClock.read(); quiet", false)).text) || [])[1] || "{}");
  const gl = (/js: (.*)/.exec((await play("js (() => { const x = document.createElement('canvas').getContext('webgl2'); return x ? 'yes' : 'no'; })(); quiet", false)).text) || [])[1];
  for (const s of (fs.existsSync(path.join(HERE, "games", `${id}.rehearse`)) ? fs.readFileSync(path.join(HERE, "games", `${id}.rehearse`), "utf8").split("\n").filter(Boolean) : [])) await play(s);
  fs.writeFileSync(path.join(REPORTS, `${id}-rehearsal.txt`), log.join("\n"));
  const first = log[0];
  console.log(`${id}: buttons ${(/can tap \((\d+)\)/.exec(first) || [])[1] ?? "none"}, errors ${/errors: none/.test(first) ? "none" : "some"}, 3D ${gl}, clock held ${Math.round(b.now - a.now)} ms over 5 s, frames in 4 s: ${c.frames - b.frames}, failed commands ${log.filter((l) => /^! /m.test(l)).length} of ${log.length}`);
  process.exit(0);
}

// ---- live ----
const KEY = process.env.ANTHROPIC_API_KEY;
if (!KEY) { console.error("No key: nothing was sent."); process.exit(2); }
const API = process.env.PLAYTEST_API || "https://api.anthropic.com/v1/messages"; // a stand-in server in the kit's own test
const MODEL = "claude-opus-5-6", EFFORT = "high";
const CAP = Math.min(G.cap, Number(process.env.CAP_USD || G.cap)), STEP_CAP = G.steps;
const RATE = { in: 4, out: 20, read: 0.2, write: 5 }; // US$ per million tokens, checked Dec 27, 2026
const DEADLINE = Date.now() + Number(process.env.DEADLINE_MIN || 150) * 60000;
const REPORT = path.join(REPORTS, `${id}-playtest.md`), COST = path.join(REPORTS, `${id}-cost.json`);

const meter = { requests: 0, usd: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, unsure: 0 };
let steps = 0, context = 0, lastAnswer = 0, pending = 0; // context = tokens in the last request and its answer; pending = rough tokens added since
function charge(u) {
  const t = { input: u.input_tokens || 0, output: u.output_tokens || 0, cacheRead: u.cache_read_input_tokens || 0, cacheWrite: u.cache_creation_input_tokens || 0 };
  for (const k of Object.keys(t)) meter[k] += t[k];
  meter.usd += (t.input * RATE.in + t.output * RATE.out + t.cacheRead * RATE.read + t.cacheWrite * RATE.write) / 1e6;
  context = t.input + t.cacheRead + t.cacheWrite + t.output;
}
// The most the next request's input could cost: from cache if the last answer was under 4.5 minutes ago.
const inputCost = () => ((Date.now() - lastAnswer < 270000 ? context * RATE.read + pending * RATE.write : (context + pending) * RATE.write)) / 1e6;
const save = (status) => fs.writeFileSync(COST, JSON.stringify({ game: id, model: MODEL, effort: EFFORT, status, capUSD: CAP, steps, stepCap: STEP_CAP, ...meter, usd: +meter.usd.toFixed(4), at: new Date().toISOString() }, null, 1));

const post = (body) => new Promise((ok, no) => {
  const u = new URL(API), data = JSON.stringify(body);
  const req = (u.protocol === "http:" ? http : https).request(u, { method: "POST", timeout: 15 * 60000, headers: { "content-type": "application/json", "content-length": Buffer.byteLength(data), "x-api-key": KEY, "anthropic-version": "2023-06-01" } }, (res) => {
    let s = ""; res.setEncoding("utf8"); res.on("data", (d) => { s += d; }); res.on("end", () => ok({ status: res.statusCode, body: s })); res.on("error", no);
  });
  req.on("timeout", () => req.destroy(new Error("timed out"))); req.on("error", no); req.end(data);
});
async function ask(body) {
  for (let i = 1; ; i++) {
    let r, why;
    try { r = await post(body); if (r.status === 429 || r.status >= 500) why = `API ${r.status}`; } catch (e) { why = `connection: ${e.message}`; meter.unsure++; meter.usd += inputCost() + 0.05; } // might have been billed
    if (!why && r.status === 200) return JSON.parse(r.body);
    if (!why) { let type = ""; try { type = JSON.parse(r.body).error.type; fs.writeFileSync(path.join(REPORTS, `${id}-api-error.txt`), r.body.slice(0, 2000)); } catch {} throw new Error(`API ${r.status} ${type}`); }
    if (i >= 6 || meter.usd + inputCost() + 0.1 > CAP) throw new Error(why);
    console.log(`${id}: ${why}, waiting`); await new Promise((r2) => setTimeout(r2, 20000 * i));
  }
}

const tools = [
  { name: "play", description: 'Send one list of commands to the game (one step), separated by ";". The result is the text on screen and what can be tapped. Set picture to true to get a picture of the screen as well (cheap: use it freely when the screen is drawn on a canvas). The game\'s clock runs only while your commands run.', input_schema: { type: "object", properties: { commands: { type: "string" }, picture: { type: "boolean" } }, required: ["commands"], additionalProperties: false } },
  { name: "read_file", description: "Read a file from the game's folder (docs or code). Only allowed in the last quarter of your steps.", input_schema: { type: "object", properties: { path: { type: "string" } }, required: ["path"], additionalProperties: false } },
  { name: "write_report", description: "Save your report (Markdown). Calling it again replaces it.", input_schema: { type: "object", properties: { markdown: { type: "string" } }, required: ["markdown"], additionalProperties: false } },
];
const WRAP = "Stop playing now and save your final report with write_report.";
let reports = 0, wrapped = false;
async function tool(name, input) {
  if (name === "play") {
    if (meter.usd >= CAP - 0.6) { wrapped = true; return `The money for this run is nearly spent. ${WRAP}`; }
    if (Date.now() >= DEADLINE) { wrapped = true; return `Out of time. ${WRAP}`; }
    const r = await phone({ script: String(input.commands || ""), picture: !!input.picture }).catch((e) => ({ text: `! play failed: ${e.message}` }));
    if (r.steps) steps = r.steps;
    const text = r.text.slice(0, 9000);
    return r.image ? [{ type: "text", text }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: r.image } }] : text;
  }
  if (name === "read_file") {
    if (steps < STEP_CAP * 0.75) return `! not yet: files open after step ${Math.ceil(STEP_CAP * 0.75)}. Keep playing blind.`;
    const f = path.resolve(SOURCE, String(input.path));
    if (!SOURCE || !f.startsWith(path.resolve(SOURCE) + "/") || !fs.existsSync(f) || !fs.statSync(f).isFile()) return "! no such file in the game's folder";
    return fs.readFileSync(f, "utf8").slice(0, 12000);
  }
  if (name === "write_report") { fs.writeFileSync(REPORT, String(input.markdown || "")); reports++; return wrapped || steps >= STEP_CAP ? "Saved. You are done: reply with one short line." : "Saved. Carry on if you have checks left; replace it at the end."; }
  return `! unknown tool ${name}`;
}
const size = (c) => (typeof c === "string" ? c.length / 3 : c.reduce((n, b) => n + (b.type === "image" ? 600 : (b.text || "").length / 3), 0));

const version = process.env.GAME_VERSION || "";
const system = `You are a playtester. Today is ${new Date().toISOString().slice(0, 10)}. The game is ${G.name}${version ? ` (${version})` : ""}. Your step cap is ${STEP_CAP} play calls.\n\n`
  + fs.readFileSync(path.join(HERE, "BRIEF.md"), "utf8").replaceAll("{NAME}", G.name) + "\n\n" + fs.readFileSync(path.join(HERE, "games", `${id}.md`), "utf8");
const opening = `Playtest ${G.name}. ${G.save ? "This phone holds a saved airline." : "This is a fresh phone with no saves."} Start with: open; wait 6000. You have ${STEP_CAP} steps.`;
const messages = [{ role: "user", content: opening }];
pending = (system.length + opening.length) / 3 + 1500;

let status = "running", nudged = 0;
try {
  while (true) {
    const room = Math.floor(((CAP - meter.usd - inputCost()) * 1e6) / RATE.out);
    if (room < 2500) { status = "stopped at the money cap"; break; }
    const msg = await ask({ model: MODEL, max_tokens: Math.min(16000, room), cache_control: { type: "ephemeral" }, output_config: { effort: EFFORT }, system, tools, messages });
    meter.requests++; charge(msg.usage || {}); pending = 0; lastAnswer = Date.now();
    messages.push({ role: "assistant", content: msg.content }); // sent back unchanged, thinking included
    if (meter.requests % 10 === 0) console.log(`${id}: request ${meter.requests}, step ${steps} of ${STEP_CAP}, US$${meter.usd.toFixed(2)}`);
    save(status);
    let next;
    if (msg.stop_reason === "tool_use") {
      next = [];
      for (const b of msg.content) if (b.type === "tool_use") { const content = await tool(b.name, b.input || {}); pending += size(content) + 20; next.push({ type: "tool_result", tool_use_id: b.id, content }); }
    } else if (msg.stop_reason === "end_turn" && (reports || nudged)) { status = "finished"; break; }
    else if (msg.stop_reason === "end_turn" || msg.stop_reason === "max_tokens") {
      if (++nudged > 2) { status = `stopped: ${msg.stop_reason}`; break; }
      const cut = msg.content.filter((b) => b.type === "tool_use").map((b) => ({ type: "tool_result", tool_use_id: b.id, is_error: true, content: "That call was cut off. Send it again, shorter." }));
      next = [...cut, { type: "text", text: reports ? "Carry on, or finish your report." : `You have not saved a report yet. ${steps >= STEP_CAP || wrapped ? WRAP : "Carry on playing, then save it with write_report."}` }];
      pending += 60;
    } else { status = `stopped: ${msg.stop_reason}`; break; }
    messages.push({ role: "user", content: next });
  }
} catch (e) { status = `stopped on an error: ${e.message}`; }
save(status);
// The whole conversation without the pictures, so a run that ended early can still be read.
fs.writeFileSync(path.join(REPORTS, `${id}-transcript.json`), JSON.stringify(messages, (k, v) => (k === "data" && typeof v === "string" && v.length > 2000 ? "(picture)" : k === "signature" ? undefined : v)));
console.log(`${id}: ${status}. Steps ${steps} of ${STEP_CAP}, ${meter.requests} requests, US$${meter.usd.toFixed(2)} of US$${CAP}. Tokens: ${meter.input} in, ${meter.output} out, ${meter.cacheRead} read, ${meter.cacheWrite} written. Report ${reports ? "saved" : "NOT saved"}.`);
console.log(`::notice title=Cost::US$${meter.usd.toFixed(2)} · playtest of ${G.name}, ${MODEL}, ${EFFORT}`);
