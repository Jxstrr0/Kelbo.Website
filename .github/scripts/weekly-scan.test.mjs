// Tests for weekly-scan.mjs (the Scanner): the US$4 cap, one paid run a week,
// the right week, and that only a scan with every field in order is saved.
// Claude and GitHub are pretend: nothing here can spend money.
//
// Plain node:test, no packages, no network, no key.
//
// Run: node --test .github/scripts/weekly-scan.test.mjs

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CAP, weekDates, worstCost, askInsideCap, newPurse, buildScan, scanText } from "./weekly-scan.mjs";

const SCRIPT = fileURLToPath(new URL("./weekly-scan.mjs", import.meta.url));
const REPO = new URL("../../", import.meta.url);
const PAGE = "https://news.example.com/week";

// ---- A pretend week: Christmas 2026, when Friday was a holiday ------------
const NOTES = `S&P 500 +1.2% ${PAGE}\nNasdaq Composite -0.8% ${PAGE}\nDow +0.4% ${PAGE}
AAA +12.3%, BBB +9.1%, CCC +8%, DDD +7.7%, EEE +7.1% ${PAGE}
FFF -15.5%, GGG -9%, HHH -8.2%, III -7%, JJJ -6.6% ${PAGE}`;
const mover = (symbol, change, why) => ({ symbol, name: `${symbol} Corp`, change, ...(why && { why }), source: PAGE });
const good = () => ({
  summary: "Stocks rose in a short holiday week. The S&P 500 gained 1.2% while chip makers slipped.",
  indexes: [["S&P 500", 1.2], ["Nasdaq Composite", -0.8], ["Dow", 0.4]].map(([name, change]) => ({ name, change, source: PAGE })),
  up: [mover("AAA", 12.3, "Raised its outlook."), mover("BBB", 9.1), mover("CCC", 8), mover("DDD", 7.7), mover("EEE", 7.1)],
  down: [mover("FFF", -15.5, "Cut its outlook."), mover("GGG", -9), mover("HHH", -8.2), mover("III", -7), mover("JJJ", -6.6)],
  earnings: [{ date: "2026-12-29", what: "Tin Can (TIN), after the close", source: PAGE }],
  economy: [{ date: "2026-12-30", what: "Jobless claims, 8:30 AM ET", source: PAGE }],
});
const answer = (scan) => ({ text: `===SCAN===\n${JSON.stringify(scan)}` });
const D = weekDates("2026-12-26");
const PAGES = new Map([["news.example.com/week", "The week in stocks"]]);
const problems = (change) => {
  const raw = good();
  change(raw);
  return buildScan(raw, D, NOTES, PAGES).problems;
};

// ---- Pretend replies, streamed the way the API streams them ----------------
// a: { text, turns, usage, stop, status, drop, failed }. failed: that many of
// its searches come back as an error, inside a normal reply (HTTP 200). A plain {} is a normal answer.
const STREAM = `function reply(a, body) {
  if (a.status) return new Response('{"error":"secret words"}', { status: a.status });
  const searches = body.tools?.[0].max_uses ?? 0;
  const ev = [], out = (type, o = {}) => ev.push({ type, ...o });
  let i = 0;
  out("message_start", { message: { usage: { input_tokens: 9, output_tokens: 1 } } });
  for (let t = 0; t < (a.turns ?? searches); t++) {
    out("content_block_start", { index: i++, content_block: { type: "server_tool_use", name: "web_search" } });
    out("content_block_start", { index: i++, content_block: { type: "web_search_tool_result", content: t < (a.failed ?? 0) ? { type: "web_search_tool_result_error", error_code: "unavailable" } : t < searches ? [{ type: "web_search_result", url: ${JSON.stringify(PAGE)}, title: "The week in stocks" }] : { type: "web_search_tool_result_error", error_code: "max_uses_exceeded" } } });
  }
  out("content_block_start", { index: i, content_block: { type: "text", text: "" } });
  out("content_block_delta", { index: i, delta: { type: "text_delta", text: a.text ?? ${JSON.stringify(NOTES)} } });
  if (!a.drop) out("message_delta", { delta: { stop_reason: a.stop ?? "end_turn" }, usage: a.usage ?? { input_tokens: 100, cache_creation_input_tokens: searches * 9000, cache_read_input_tokens: searches * 20000, output_tokens: 1500, server_tool_use: { web_search_requests: searches } } });
  const text = ev.map((e) => "event: " + e.type + "\\ndata: " + JSON.stringify(e) + "\\n\\n").join("");
  const bytes = new TextEncoder().encode(text);
  // In small pieces, so an event is often split between two of them.
  return new Response(new ReadableStream({ start(c) { for (let n = 0; n < bytes.length; n += 97) c.enqueue(bytes.slice(n, n + 97)); c.close(); } }));
}`;

// Runs the real script in a folder of its own. `answers` are used in turn.
// Returns what it printed, the requests it made and scan.json afterwards.
function run(answers, { week = "2026-12-18", now = "2026-12-26T14:55:00Z", env = {}, earlier = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "scan-"));
  const before = JSON.stringify({ week, summary: "The old scan." });
  writeFileSync(join(dir, "scan.json"), before);
  const fake = join(dir, "fake.mjs");
  writeFileSync(fake, `import { appendFileSync } from "node:fs";
    const A = ${JSON.stringify(answers)};
    ${STREAM}
    const RealDate = Date, wait = setTimeout;
    globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [${JSON.stringify(now)}])); } };
    globalThis.setTimeout = (f, ms) => (ms === 30000 ? (queueMicrotask(f), 0) : wait(f, ms));
    globalThis.fetch = async (url, o) => {
      if (String(url).startsWith("https://api.github.com/")) {
        if (!String(url).includes(encodeURIComponent(">=2026-12-26T06:00:00Z"))) throw new Error("asked about the wrong days");
        return new Response(JSON.stringify({ workflow_runs: ${JSON.stringify(earlier)}.map((id) => ({ id })) }));
      }
      if (url !== "https://api.anthropic.com/v1/messages") throw new Error("blocked " + url);
      appendFileSync("sent.txt", o.body + "\\n");
      if (!A.length) throw new Error("one request too many");
      return reply(A.shift(), JSON.parse(o.body));
    };`);
  const r = spawnSync(process.execPath, ["--import", fake, SCRIPT], { cwd: dir, encoding: "utf8", env: { PATH: process.env.PATH, ANTHROPIC_API_KEY: "pretend", GITHUB_ACTIONS: "true", ...env } });
  const sent = readdirSync(dir).includes("sent.txt") ? readFileSync(join(dir, "sent.txt"), "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [];
  const after = readFileSync(join(dir, "scan.json"), "utf8");
  const files = readdirSync(dir).filter((f) => !["fake.mjs", "sent.txt"].includes(f));
  rmSync(dir, { recursive: true, force: true });
  assert.deepEqual(files, ["scan.json"], "it may only ever write scan.json");
  const note = Number(r.stdout.match(/title=Cost::US\$(\d+\.\d\d)/)?.[1] ?? NaN);
  return { ok: r.status === 0, out: r.stdout + r.stderr, sent, after, kept: after === before, note };
}
const SIX = [{}, {}, {}, {}, {}, {}];

// ---- A normal run ----------------------------------------------------------
test("a normal week: six questions, one write-up, a scan in scan.js's shape", () => {
  const r = run([...SIX, answer(good())]);
  assert.ok(r.ok, r.out);
  assert.equal(r.sent.length, 7);
  assert.match(r.sent[0].messages[0].content, /rose most/);
  assert.match(r.sent[1].messages[0].content, /fell most/);
  assert.match(r.sent[5].messages[0].content, /FFF -15\.5%[\s\S]*FFF -15\.5%/); // both lists go to "reasons", asked last
  assert.match(r.out, /gainers: .*, 5 lines with a percent\./);
  const scan = JSON.parse(r.after);
  assert.deepEqual(Object.keys(scan), ["week", "updated", "summary", "indexes", "up", "down", "earnings", "economy", "sources"]);
  assert.equal(scan.week, "2026-12-24"); // Friday was Christmas
  assert.equal(scan.updated, "2026-12-26");
  assert.deepEqual(scan.up[0], { symbol: "AAA", name: "AAA Corp", change: 12.3, why: "Raised its outlook." });
  assert.deepEqual(scan.earnings, [{ when: "Tue Dec 29", what: "Tin Can (TIN), after the close" }]);
  assert.deepEqual(scan.sources, [{ name: "The week in stocks", url: PAGE }]);
  assert.ok(r.note > 0.5 && r.note < 3, `cost note ${r.note}`);
  assert.match(r.out, /::notice title=Cost::US\$\d/);
  const searches = r.sent.reduce((n, b) => n + (b.tools?.[0].max_uses ?? 0), 0);
  assert.ok(searches >= 9 && searches <= 15, `${searches} searches allowed`);
  // Nothing that could run the bill up unseen: no page reads, no searches from code.
  for (const b of r.sent) for (const t of b.tools ?? []) assert.deepEqual([t.name, t.allowed_callers, t.blocked_domains], ["web_search", ["direct"], ["apnews.com"]]);
});
test("a dry run asks, shows the scan and saves nothing", () => {
  const r = run([...SIX, answer(good())], { env: { DRY_RUN: "1" } });
  assert.ok(r.ok && r.kept, r.out);
  assert.match(r.out, /"week": "2026-12-24"/);
  assert.match(r.out, /title=Cost::.*dry run/);
});

// ---- Stops before paying ---------------------------------------------------
test("a week that has its scan, no key, a broken scan.json: nothing is asked", () => {
  const done = run([], { week: "2026-12-24" });
  assert.ok(done.ok && done.kept && !done.sent.length && Number.isNaN(done.note), done.out);
  const keyless = run([], { env: { ANTHROPIC_API_KEY: "" } });
  assert.ok(!keyless.ok && !keyless.sent.length);
});
test("the Saturday timer never pays twice in a week; by hand still works", () => {
  const timer = { GITHUB_EVENT_NAME: "schedule", GITHUB_RUN_ATTEMPT: "1", GITHUB_RUN_ID: "50", GITHUB_REPOSITORY: "x/y", GH_TOKEN: "t" };
  const second = run([], { env: timer, earlier: [50, 40] });
  assert.ok(second.ok && second.kept && !second.sent.length, second.out);
  const all = [...SIX, answer(good())];
  assert.equal(run(all, { env: timer, earlier: [50] }).sent.length, 7);
  assert.equal(run(all, { env: { ...timer, GITHUB_RUN_ATTEMPT: "2" }, earlier: [50, 40] }).sent.length, 7);
  assert.equal(run(all, { env: { ...timer, GITHUB_EVENT_NAME: "workflow_dispatch" }, earlier: [50, 40] }).sent.length, 7);
});

// ---- The cap ---------------------------------------------------------------
test("dear answers: it stops under US$4, red, with nothing saved", () => {
  const dear = { usage: { input_tokens: 0, cache_creation_input_tokens: 90000, output_tokens: 9000, server_tool_use: { web_search_requests: 2 } } };
  const r = run([dear, dear, dear, dear, dear, dear]);
  assert.ok(!r.ok && r.kept, r.out);
  assert.match(r.out, /could go past the US\$4 cap/);
  assert.ok(r.sent.length < 5 && r.note <= CAP && r.note > 1, r.out);
});
test("when money runs short the reasons are skipped and the scan still goes out", () => {
  const pricey = { usage: { input_tokens: 0, cache_creation_input_tokens: 40000, output_tokens: 1500, server_tool_use: { web_search_requests: 2 } } };
  const r = run([pricey, pricey, pricey, pricey, pricey, answer(good())]);
  assert.ok(r.ok && !r.kept && r.sent.length === 6 && r.note <= CAP, r.out);
  assert.match(r.out, /reasons: skipped/);
});
test("a reply that takes too many turns is cut off and counted at its worst", () => {
  const r = run([{ turns: 9 }, {}]);
  assert.ok(!r.ok && r.kept, r.out);
  assert.equal(r.sent.length, 1);
  assert.match(r.out, /cut off/);
  assert.ok(r.note > 2 && r.note <= CAP, r.out); // two searches, counted at their most
});
test("one retry in a run, inside the cap, and never for a costly drop", () => {
  const busy = run([{ status: 529 }, ...SIX, answer(good())]); // turned away: free
  assert.ok(busy.ok, busy.out);
  const twice = run([{ status: 429 }, { status: 429 }, {}]);
  assert.ok(!twice.ok && twice.kept && twice.sent.length === 2 && twice.note === 0, twice.out);
  assert.doesNotMatch(twice.out, /secret words/);
  // The first question's reply broke off: it may have cost US$2, so the second
  // try gets one search, and nothing after it fits.
  const dropped = run([{ drop: true }, ...SIX]);
  assert.ok(!dropped.ok && dropped.kept && dropped.sent.length === 2 && dropped.sent[1].tools[0].max_uses === 1 && dropped.note <= CAP, dropped.out);
  assert.match(dropped.out, /could go past the US\$4 cap/);
  const refused = run([{ status: 400 }, {}]);
  assert.ok(!refused.ok && refused.sent.length === 1 && refused.note === 0);
});
test("cut-short and declined answers are never written up", () => {
  const cut = run([{ stop: "max_tokens" }, { stop: "max_tokens" }, {}]);
  assert.ok(!cut.ok && cut.kept && cut.sent.length === 2, cut.out);
  const no = run([{ stop: "refusal" }, {}]);
  assert.ok(!no.ok && no.kept && no.sent.length === 1, no.out);
});

// A pretend Claude that spends anything up to the most each request can
// really cost: the total must stay under the cap whatever it does.
test("whatever each request costs, up to its worst, the total stays under the cap", async () => {
  const realFetch = globalThis.fetch, realTimeout = globalThis.setTimeout, log = console.log;
  const reply = new Function("Response", "ReadableStream", "TextEncoder", `${STREAM}; return reply;`)(Response, ReadableStream, TextEncoder);
  globalThis.setTimeout = (f, ms) => (ms === 30000 ? (queueMicrotask(f), 0) : realTimeout(f, ms));
  console.log = () => {};
  process.env.ANTHROPIC_API_KEY = "pretend";
  let seed = 7;
  const random = () => (seed = (seed * 48271) % (2 ** 31 - 1)) / 2 ** 31;
  let bill = 0;
  globalThis.fetch = async (url, o) => {
    const b = JSON.parse(o.body);
    const searches = b.tools?.[0].max_uses ?? 0;
    const turns = searches ? searches + 2 : 1;
    const share = random() < 0.3 ? 1 : random();
    // Every turn pays full price for everything so far.
    let reads = (b.system.length + b.messages[0].content.length) / 2 + 2000, input = 0;
    for (let t = 1; t <= turns; t++) { input += reads; reads += b.max_tokens + (t <= searches ? 15000 : 0); }
    const usage = { input_tokens: 0, cache_creation_input_tokens: Math.floor(input * share), output_tokens: Math.floor(turns * b.max_tokens * share), server_tool_use: { web_search_requests: searches } };
    bill += (usage.cache_creation_input_tokens * 10 + usage.output_tokens * 40) / 1e6 + searches * 0.01;
    return reply({ turns: searches ? searches + 1 : 0, usage, stop: random() < 0.1 ? "max_tokens" : "end_turn", drop: random() < 0.05 }, b);
  };
  let stopped = 0;
  try {
    for (let n = 0; n < 300; n++) {
      bill = 0;
      const purse = newPurse();
      try {
        for (let q = 0; q < 20; q++) await askInsideCap(purse, { system: "s".repeat(1500), user: () => "u".repeat(2000), searches: 1 + (q % 3), maxTokens: 3000 }, 0.5);
      } catch { stopped++; }
      assert.ok(bill <= CAP && purse.spent <= CAP && bill <= purse.spent + 1e-9, `billed ${bill}, counted ${purse.spent}`);
    }
  } finally {
    globalThis.fetch = realFetch;
    globalThis.setTimeout = realTimeout;
    console.log = log;
    delete process.env.ANTHROPIC_API_KEY;
  }
  assert.equal(stopped, 300);
});
test("the worst case of a request grows with everything that costs money", () => {
  const base = { chars: 3000, searches: 2, maxTokens: 3000 };
  const w = worstCost(base);
  for (const more of [{ chars: 9000 }, { searches: 3 }, { maxTokens: 4000 }, { searchTokens: 20000 }]) assert.ok(worstCost({ ...base, ...more }) > w);
  assert.ok(worstCost({ ...base, searches: 3 }) + 0.6 < CAP, "the first question must fit");
});

// ---- The right week --------------------------------------------------------
test("the week that ended, with holidays, and the days after it", () => {
  const w = (today) => { const d = weekDates(today); return [d.week, d.nextDays[0], d.nextDays[4]]; };
  assert.deepEqual(w("2026-10-31"), ["2026-10-30", "2026-11-02", "2026-11-06"]);
  assert.deepEqual(w("2026-12-26"), ["2026-12-24", "2026-12-28", "2027-01-01"]);
  assert.deepEqual(w("2027-01-02"), ["2026-12-31", "2027-01-04", "2027-01-08"]); // New Year's Day
  assert.deepEqual(w("2026-04-04"), ["2026-04-02", "2026-04-06", "2026-04-10"]); // Good Friday
  assert.deepEqual(w("2026-11-28"), ["2026-11-27", "2026-11-30", "2026-12-04"]); // a half day counts
  assert.deepEqual(w("2026-12-30"), ["2026-12-24", "2026-12-28", "2027-01-01"]); // by hand, midweek
});

// ---- Every field is checked ------------------------------------------------
test("a good scan has no problems, and the file keeps one row a line", () => {
  assert.deepEqual(problems(() => {}), []);
  const scan = { week: "2026-12-24", up: [{ symbol: "AAA", change: 12.3 }, { symbol: "BBB", change: 9.1 }], earnings: [] };
  const text = `{
  "week": "2026-12-24",
  "up": [
    { "symbol": "AAA", "change": 12.3 },
    { "symbol": "BBB", "change": 9.1 }
  ],
  "earnings": []
}
`;
  assert.equal(scanText(scan), text);
  assert.deepEqual(JSON.parse(text), scan);
});
test("anything out of order is refused", () => {
  const cases = {
    "a guessed number": (s) => { s.up[0].change = 44.4; },
    "a guessed number in the words": (s) => { s.summary += " Oil fell 31%."; },
    "a wrong sign": (s) => { s.indexes[1].change = 0.8; },
    "a number as text": (s) => { s.indexes[0].change = "1.2"; },
    "a silly percent": (s) => { s.indexes[0].change = 120; },
    "a loser among the gainers": (s) => { s.up[4] = s.down[4]; },
    "a page it never saw": (s) => { s.up[0].source = "https://elsewhere.example.com/"; },
    "a plain http page": (s) => { s.up[0].source = PAGE.replace("https", "http"); },
    "no source": (s) => { delete s.economy[0].source; },
    "a missing index": (s) => { s.indexes.pop(); },
    "the wrong index": (s) => { s.indexes[2].name = "FTSE 100"; },
    "too many movers": (s) => { s.up.push(mover("KKK", 7.1)); },
    "the same stock twice": (s) => { s.up[1].symbol = "AAA"; },
    "a symbol that isn't one": (s) => { s.up[0].symbol = "<b>"; },
    "markup": (s) => { s.up[0].why = "<img src=x> up"; },
    "a link": (s) => { s.up[0].why = "See https://evil.example.com now."; },
    "two lines": (s) => { s.up[0].why = "Up.\n::warning::hello"; },
    "advice": (s) => { s.summary += " You should buy AAA."; },
    "an email": (s) => { s.economy[0].what = "Write to someone" + "@" + "mail.example.org"; },
    "too long": (s) => { s.summary = "Up a lot. ".repeat(90); },
    "one sentence": (s) => { s.summary = "Stocks rose."; },
    "last week's date": (s) => { s.economy[0].date = "2026-12-23"; },
    "earnings on a holiday": (s) => { s.earnings[0].date = "2027-01-01"; },
    "a list that isn't": (s) => { s.down = { 0: "x" }; },
    "no economic reports": (s) => { s.economy = []; },
  };
  for (const [name, change] of Object.entries(cases)) assert.notDeepEqual(problems(change), [], `${name} got through`);
  assert.notDeepEqual(buildScan(null, D, NOTES, PAGES).problems, []);
  assert.deepEqual(problems((s) => { s.earnings = []; }), []); // a holiday week can have none
  assert.deepEqual(problems((s) => { s.up.length = 2; }), []); // and the movers can come up short
  assert.deepEqual(problems((s) => { s.up = []; s.down = []; }), []);
});
test("a question whose searches all failed is never written up", () => {
  const noSearch = { failed: 9, text: "Nothing is scheduled." };
  for (const n of [0, 1, 3, 4]) { // gainers, losers, earnings, economy
    const all = [...SIX, answer(good())];
    all.splice(n, 1, noSearch, noSearch);
    const r = run(all);
    assert.ok(!r.ok && r.kept && r.sent.length === n + 2 && r.note > 0 && r.note <= CAP, r.out);
    assert.match(r.out, /None of its searches worked/);
  }
  assert.ok(!run([{ turns: 0 }, { turns: 0 }]).ok, "an answer from memory got through");
  // One retry that works, or one search of two that works, is enough.
  assert.ok(run([...SIX.slice(1), noSearch, {}, answer(good())]).ok);
  assert.ok(run([...SIX.slice(1), { failed: 1 }, answer(good())]).ok);
  // The searches worked and found no one reporting: that is an answer.
  const quiet = run([...SIX, answer({ ...good(), earnings: [] })]);
  assert.ok(quiet.ok && JSON.parse(quiet.after).earnings.length === 0, quiet.out);
  const half = answer({ ...good(), economy: [] });
  assert.ok(run([...SIX, half, half]).kept, "half a scan was saved");
});
test("planted addresses and orders to buy or sell are refused, ordinary news isn't", () => {
  const why = (text) => problems((s) => { s.up[0].why = text; });
  for (const text of [
    "Join t.me/pumpgroup and buy AAA now before it doubles.", "More at evil-pump.com/now.", "See evil-pump.com:8080 for news.",
    "Up on [news](//evil.com).", "Up on [news][1].", "Seen on //evil.com today.", "javascript:alert(1)", "Write to mailto:x for more.",
    "The group is t.me for members.", "More on join.evil-pump.com for members.", "More at evil\u2024com\uff0fnow.", "Up, says @pumpgroup on social media.",
    "Up on\u200b news.", "Up on \u202enews.", "Up on\u00ad news.", "Up on \u2066news.", "Up on\u3164 news.",
    "See pumpcoin.pro for more.", "More at pumpcoin.finance.", "More at evil\u3002com/now.", "More at evil\uff61com/now.", "The \u0412uy signal is in.", "B\u0336u\u0336y it.", "Up on news" + "\u0301".repeat(9),
    "Buy AAA.", "It rose. Sell it.", "Traders say buy AAA now.", "A stock to buy before it doubles.", "Hold it while it climbs.", "A strong buy.", "A must-own stock.", "Buy the dip.", "Load up on it.", "Get in early.",
  ]) assert.notDeepEqual(why(text), [], `${JSON.stringify(text)} got through`);
  for (const text of [
    "Booking.com and C3.ai raised their outlooks.", "Best Buy now expects higher sales.", "Buy now, pay later lending grew.", "Agreed to buy a rival before June.",
    "It will sell its drug unit.", "Sell-off in chips; buybacks rose.", "Will join the S&P 500.", "J.P.Morgan and U.S.-listed peers rose.", "The Fed is expected to hold rates.", "Jobs data: strong, at 8:30 a.m. ET.", "Estée Lauder, Yum! Brands and AT&T rose.",
  ]) assert.deepEqual(why(text), [], text);
  assert.deepEqual(problems((s) => { s.earnings[0].what = "Best Buy (BBY) and Booking.com (BKNG), before the open"; }), []);
  // A page writes its own title, so a planted one is swapped for the site's name.
  for (const title of ["Join t.me/pumpgroup", "Buy AAA now", "The \u202eweek"]) {
    const { scan, problems: found } = buildScan(good(), D, NOTES, new Map([["news.example.com/week", title]]));
    assert.deepEqual([found, scan.sources], [[], [{ name: "news.example.com", url: PAGE }]]);
  }
});
test("a bad write-up gets one more go, then the old scan stays", () => {
  const bad = { ...good(), indexes: [] };
  const fixed = run([...SIX, answer(bad), answer(good())]);
  assert.ok(fixed.ok && !fixed.kept, fixed.out);
  assert.match(fixed.sent[7].messages[0].content, /refused for these reasons[\s\S]*indexes: must be a list of 3 to 3 rows \(got 0\)/);
  for (const second of [answer(bad), { text: "Sorry, no scan." }]) {
    const still = run([...SIX, answer(bad), second, answer(good())]);
    assert.ok(!still.ok && still.kept && still.sent.length === 8 && still.note > 0, still.out);
  }
});

// ---- The workflow ----------------------------------------------------------
test("the workflow: one Saturday start, one run at a time, the locked key, scan.json only", () => {
  const yml = readFileSync(new URL(".github/workflows/weekly-scan.yml", REPO), "utf8");
  assert.deepEqual([...yml.matchAll(/cron: "(.+?)"/g)].map((m) => m[1]), ["55 14 * * 6"]);
  assert.match(yml, /concurrency:\n {2}group: weekly-scan\n {2}cancel-in-progress: false/);
  assert.match(yml, /\n {4}environment: robots\n/);
  assert.deepEqual(yml.match(/git add .*/g), ["git add scan.json"]);
  for (const [, ref] of yml.matchAll(/uses: \S+@(\S+)/g)) assert.match(ref, /^[0-9a-f]{40}$/);
});
