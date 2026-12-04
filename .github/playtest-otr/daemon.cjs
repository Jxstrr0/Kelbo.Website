// Playtest daemon for the one-off paid On the Record playtests (adapted from the project's playtest kit, 30 Nov 2026).
// Round 2 (4 Dec 2026) adds `pickfile <name>`: it hands a ready-made backup file from fixtures/ to the
// game's own "pick a backup file" box, the way a player picks a file on a phone.
// It serves local copies of the games and keeps one phone-sized browser open, so the robot player can
// send short commands (see do.cjs) instead of writing a browser script for every tap.
//
// Local copies only. On the Record self-hosts everything except its voice lines, which come from
// the studio's own asset host (assets.longlight.games, read-only files), so that one host is let
// through; every other outside address is refused, the visit counter included. Nothing here
// touches the live sites.
//
// Start: node .github/playtest-otr/daemon.cjs &   Use: node .github/playtest-otr/do.cjs otr 'open; look'
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = process.env.PLAYTEST_GAMES || '/home/user/jxstrr0';
const KIT = process.env.PLAYTEST_OUT || __dirname; // where shots, budget.json and steps.json live
const SHOTS = path.join(KIT, 'shots');
const GAMES = {
  otr: { dir: path.join(ROOT, 'otr', 'dist'), port: 4724 }, // On the Record's built copy
};
const CONTROL_PORT = 4790;
const PROFILE = process.env.PLAYTEST_PROFILE || '/tmp/playtest-profile';
// The only outside host a page may reach: the studio's asset host, for the voice lines.
const ALLOW = new Set(['assets.longlight.games']);

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm', '.txt': 'text/plain',
  '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream',
};

// A plain static file server for one game's dist folder.
function serve(dir, port) {
  http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(dir, p);
    if (!file.startsWith(dir)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
    });
  }).listen(port, '127.0.0.1');
}

const pages = {};   // game -> page
const logs = {};    // game -> lines of console errors, page errors and failed requests
const dialogs = {}; // game -> browser pop-ups (confirm, alert) since the last command list, shown in the printout
let context;

async function pageFor(game) {
  if (pages[game] && !pages[game].isClosed()) return pages[game];
  const page = await context.newPage();
  logs[game] = [];
  // The kit's own noise (the refused outside request, the blocked service worker, the
  // software graphics card's speed notes) is not the game's fault, so it is left out.
  const NOISE = /net::ERR_FAILED|Service Worker registration blocked|GL Driver Message|GPU stall|swiftshader/i;
  const log = (s) => { if (!NOISE.test(s) && logs[game].length < 200) logs[game].push(s); };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log(`[${m.type()}] ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => log(`[pageerror] ${String(e).slice(0, 400)}`));
  page.on('requestfailed', (r) => { if (r.url().startsWith('http://127.0.0.1')) log(`[requestfailed] ${r.url()}`); });
  // A pop-up a player would answer: the kit always says OK, and the printout shows what it asked.
  dialogs[game] = [];
  page.on('dialog', async (d) => { dialogs[game].push(`A pop-up asked (${d.type()}): "${d.message().slice(0, 300)}". The kit pressed OK.`); await d.accept().catch(() => {}); });
  pages[game] = page;
  return page;
}

// What a player can see right now: the text inside the screen, and the things they can tap.
const LOOK = () => {
  const vw = innerWidth, vh = innerHeight;
  const onScreen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  const shown = (el) => {
    const s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05;
  };
  const clean = (t) => t.replace(/\s+/g, ' ').trim();
  const taps = [];
  const sel = 'button, a[href], input, select, textarea, summary, [role=button], [role=tab], [role=switch], [role=checkbox], [role=slider], [tabindex]:not([tabindex="-1"])';
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (!onScreen(r) || !shown(el)) continue;
    const tag = el.tagName.toLowerCase();
    let label = clean(el.getAttribute('aria-label') || el.innerText || el.value || el.getAttribute('title') || el.getAttribute('placeholder') || '');
    if (tag === 'input' || tag === 'select' || tag === 'textarea') {
      const lab = el.labels && el.labels[0] ? clean(el.labels[0].innerText) : '';
      const kind = tag === 'input' ? el.type : tag;
      let v = el.type === 'checkbox' || el.type === 'radio' ? (el.checked ? 'on' : 'off') : el.value;
      if (tag === 'select') v = el.options[el.selectedIndex] ? clean(el.options[el.selectedIndex].text) : v;
      const range = el.type === 'range' ? ` ${el.min}..${el.max} step ${el.step || 1}` : '';
      label = `${lab || label || el.name || el.id} = ${v}${range} <${kind}${el.id ? '#' + el.id : ''}>`;
    }
    const flags = (el.disabled || el.getAttribute('aria-disabled') === 'true' ? ' (disabled)' : '')
      + (el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-expanded') === 'true' ? ' (on)' : '')
      + (r.width < 44 || r.height < 44 ? ` (small ${Math.round(r.width)}x${Math.round(r.height)})` : '');
    taps.push(`${label.slice(0, 70) || '<' + tag + '>'}${flags} @${Math.round(r.left + r.width / 2)},${Math.round(r.top + r.height / 2)}`);
  }
  const parts = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n, last = null;
  while ((n = walker.nextNode())) {
    const t = clean(n.nodeValue);
    if (!t) continue;
    const el = n.parentElement;
    if (!el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || !shown(el)) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    if (!onScreen(range.getBoundingClientRect())) continue;
    const block = el.closest('p, li, h1, h2, h3, h4, td, th, button, label, summary, section, div');
    parts.push(block !== last && parts.length ? '\n' + t : t);
    last = block;
  }
  const canvases = [...document.querySelectorAll('canvas')].filter((c) => onScreen(c.getBoundingClientRect())).length;
  const doc = document.scrollingElement;
  return {
    scroll: `${Math.round(doc.scrollTop)}/${Math.max(0, doc.scrollHeight - vh)} px, screen ${vw}x${vh}`,
    wide: doc.scrollWidth > vw + 1 ? `PAGE IS WIDER THAN THE SCREEN (${doc.scrollWidth} px)` : '',
    canvases,
    text: parts.join(' ').replace(/ ?\n ?/g, '\n'),
    taps,
  };
};

async function look(page, max) {
  const v = await page.evaluate(LOOK);
  let out = `-- screen (scroll ${v.scroll}${v.canvases ? `, ${v.canvases} canvas: use shot to see it` : ''}) --\n`;
  if (v.wide) out += v.wide + '\n';
  out += v.text.length > max ? v.text.slice(0, max) + ` …[+${v.text.length - max} chars]` : v.text;
  out += `\n-- can tap (${v.taps.length}) --\n` + v.taps.slice(0, 60).join('\n');
  if (v.taps.length > 60) out += `\n…[+${v.taps.length - 60} more]`;
  return out;
}

// Find something to tap by the words on it. Buttons first, then any text.
async function byText(page, text) {
  const tries = [
    page.getByRole('button', { name: text, exact: true }),
    page.getByRole('tab', { name: text, exact: true }),
    page.getByRole('link', { name: text, exact: true }),
    page.getByRole('button', { name: text }),
    page.getByText(text, { exact: true }),
    page.getByLabel(text),
    page.getByText(text),
  ];
  for (const loc of tries) {
    const n = await loc.count();
    for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible()) return loc.nth(i);
  }
  return null;
}

async function touchDrag(page, x1, y1, x2, y2, ms) {
  const cdp = await page.context().newCDPSession(page);
  const steps = 12;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / steps, y: y1 + (y2 - y1) * i / steps }] });
    await page.waitForTimeout(ms / steps);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

const unquote = (s) => s.trim().replace(/^(["'])(.*)\1$/, '$2');

// The spending rail: budget.json says how many command lists each game's playtest may send
// ({"ppw": 110}); steps.json counts the ones used. Past the cap the daemon
// refuses, so a playtest can't run on past what Kelbo agreed to. No budget.json, no playing.
const BUDGET = path.join(KIT, 'budget.json');
const STEPS = path.join(KIT, 'steps.json');
const readJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return {}; } };
function spend(game, script) {
  if (/^\s*quiet\s*$/.test(script)) return { ok: true, note: '' }; // setup.sh's "are you there"
  const cap = Number(readJson(BUDGET)[game] || 0);
  const steps = readJson(STEPS);
  const used = Number(steps[game] || 0);
  if (!cap) return { ok: false, note: `No budget set for ${game}: the playtest has not been given a go. Stop here.` };
  if (used >= cap) return { ok: false, note: `Budget spent for ${game} (${used} of ${cap} steps). No more play: write your report now.` };
  steps[game] = used + 1;
  fs.writeFileSync(STEPS, JSON.stringify(steps));
  const left = cap - used - 1;
  return { ok: true, note: `[step ${used + 1} of ${cap}${left <= cap * 0.15 ? ': nearly spent, wrap up and keep enough for your last checks' : ''}]` };
}

async function run(game, script) {
  const g = GAMES[game];
  if (!g) return `unknown game "${game}" (use otr)`;
  const pay = spend(game, script);
  if (!pay.ok) return pay.note;
  const page = await pageFor(game);
  const out = pay.note ? [pay.note] : [];
  let wantLook = true, max = 1800;
  const cmds = script.split(/;\s*(?=(?:open|tap|tapsel|tapxy|fill|set|key|scroll|top|wait|look|shot|errors|js|pw|size|swipe|quiet|reload|more|pickfile)\b)/).map((s) => s.trim()).filter(Boolean);
  for (const c of cmds) {
    const [verb] = c.split(/\s+/, 1);
    const rest = c.slice(verb.length).trim();
    try {
      if (verb === 'open') { await page.goto(`http://127.0.0.1:${g.port}/${rest}`, { waitUntil: 'load' }); await page.waitForTimeout(800); }
      else if (verb === 'reload') { await page.reload({ waitUntil: 'load' }); await page.waitForTimeout(800); }
      else if (verb === 'tap') {
        const loc = await byText(page, unquote(rest));
        if (!loc) { out.push(`! nothing on screen says "${unquote(rest)}"`); break; }
        await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
        await loc.tap({ timeout: 4000 });
        await page.waitForTimeout(350);
      }
      else if (verb === 'tapsel') { await page.locator(rest).first().tap({ timeout: 4000 }); await page.waitForTimeout(350); }
      else if (verb === 'tapxy') { const [x, y] = rest.split(/[\s,]+/).map(Number); await page.touchscreen.tap(x, y); await page.waitForTimeout(350); }
      else if (verb === 'swipe') { const [x1, y1, x2, y2, ms] = rest.split(/[\s,]+/).map(Number); await touchDrag(page, x1, y1, x2, y2, ms || 300); await page.waitForTimeout(250); }
      else if (verb === 'fill') { const i = rest.indexOf('|'); await page.locator(rest.slice(0, i).trim()).first().fill(rest.slice(i + 1).trim(), { timeout: 4000 }); }
      else if (verb === 'set') {
        // set <css or label words> | <value>: moves a slider or picks from a list the way a finger would end up.
        const i = rest.indexOf('|'); const target = rest.slice(0, i).trim(); const value = rest.slice(i + 1).trim();
        let loc = /^[#.\[]/.test(target) ? page.locator(target).first() : page.getByLabel(unquote(target)).first();
        const tag = await loc.evaluate((el) => el.tagName.toLowerCase());
        if (tag === 'select') await loc.selectOption({ label: value }).catch(() => loc.selectOption(value));
        else await loc.evaluate((el, v) => { const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, value);
        await page.waitForTimeout(250);
      }
      else if (verb === 'pickfile') {
        // A ready-made backup file from fixtures/, given to the first visible file picker under its real file name.
        const name = rest.replace(/[^\w.-]/g, '');
        const file = path.join(__dirname, 'fixtures', name.endsWith('.txt') ? name : `${name}.txt`);
        if (!fs.existsSync(file)) { out.push(`! no backup file called ${name}`); break; }
        const input = page.locator('input[type=file]');
        if (!(await input.count())) { out.push('! no file picker on this screen'); break; }
        await input.first().setInputFiles({ name: 'on-the-record-backup-2026-12-04.txt', mimeType: 'text/plain', buffer: fs.readFileSync(file) });
        await page.waitForTimeout(400);
      }
      else if (verb === 'key') await page.keyboard.press(rest);
      else if (verb === 'scroll') { await page.evaluate((dy) => document.scrollingElement.scrollBy(0, dy), Number(rest)); await page.waitForTimeout(200); }
      else if (verb === 'top') await page.evaluate(() => document.scrollingElement.scrollTo(0, 0));
      else if (verb === 'wait') await page.waitForTimeout(Math.min(Number(rest) || 500, 60000));
      else if (verb === 'more') max = 6000;
      else if (verb === 'quiet') wantLook = false;
      else if (verb === 'look') { out.push(await look(page, max)); wantLook = false; }
      else if (verb === 'shot') {
        const name = (rest || `${game}-${Date.now()}`).replace(/[^\w.-]/g, '_');
        const file = path.join(SHOTS, `${game}-${name.replace(new RegExp('^' + game + '-'), '')}.png`);
        await page.screenshot({ path: file });
        out.push(`shot: ${file}`);
      }
      else if (verb === 'errors') { out.push(logs[game].length ? `errors:\n${logs[game].join('\n')}` : 'errors: none'); logs[game] = []; }
      else if (verb === 'size') { const [w, h] = rest.split(/[\sx,]+/).map(Number); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); }
      else if (verb === 'js') { const r = await page.evaluate(rest); out.push(`js: ${JSON.stringify(r, null, 1)?.slice(0, 3000)}`); }
      else if (verb === 'pw') { const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor; const r = await new AsyncFunction('page', rest)(page); if (r !== undefined) out.push(`pw: ${JSON.stringify(r)?.slice(0, 3000)}`); }
      else { out.push(`! unknown command "${verb}"`); break; }
    } catch (e) {
      out.push(`! ${verb} failed: ${String(e.message || e).split('\n')[0].slice(0, 300)}`);
      break;
    }
  }
  if (dialogs[game]?.length) { out.push(...dialogs[game]); dialogs[game] = []; }
  if (wantLook) out.push(await look(page, max).catch((e) => `! look failed: ${e.message}`));
  if (logs[game].length) out.push(`(${logs[game].length} new console line(s): run "errors" to read)`);
  return out.join('\n');
}

(async () => {
  for (const g of Object.values(GAMES)) {
    // Each run builds only the game it tests, so the others are simply left out.
    if (!fs.existsSync(path.join(g.dir, 'index.html'))) continue;
    serve(g.dir, g.port);
  }
  fs.mkdirSync(SHOTS, { recursive: true });
  context = await chromium.launchPersistentContext(PROFILE, {
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    locale: 'en-CA',
    timezoneId: 'America/Regina',
    serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  });
  context.on('close', () => process.exit(1)); // a daemon with no browser is no use: stop, so setup.sh starts a new one
  // Local copies only: refuse every outside address except the asset host.
  await context.route((url) => url.hostname !== '127.0.0.1' && url.protocol !== 'data:' && url.protocol !== 'blob:' && !ALLOW.has(url.hostname), (route) => route.abort());
  let queue = Promise.resolve();
  http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const game = new URL(req.url, 'http://x').searchParams.get('game');
      // One command list at a time per daemon keeps two playtesters from tripping each other mid-tap.
      queue = queue.then(() => run(game, body)).then((text) => { res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }); res.end(text + '\n'); })
        .catch((e) => { res.writeHead(500); res.end(`daemon error: ${e.message}\n`); });
    });
  }).listen(CONTROL_PORT, '127.0.0.1', () => console.log(`playtest daemon ready on ${CONTROL_PORT}`));
})().catch((e) => { console.error(e); process.exit(1); });
