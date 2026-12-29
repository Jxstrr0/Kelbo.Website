// The pretend phone for the one-off paid playtests (Dec 29, 2026; adapted from the kit in PR #443).
// It serves one game's local copy and keeps one phone-sized browser open. The robot player sends
// short command lists to it over 127.0.0.1 (run.mjs), and gets back what the screen shows.
//
// Local copies only: every outside address is refused, the visit counters, leaderboards and cloud
// saves included, except the public library and font hosts and the studio's own asset host
// (assets.longlight.games: voice lines and models, read only). Nothing here touches a live site.
//
// This process runs as its own user with no key, apart from run.mjs, which holds the key.
// Start: PLAYTEST_GAME=funded PLAYTEST_ROOT=/tmp/play/funded PLAYTEST_OUT=/tmp/phone STEP_CAP=110 node phone.cjs
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const { chromium } = createRequire('/tmp/tools/x.js')('playwright'); // the workflow installs it there

const GAME = process.env.PLAYTEST_GAME;
const DIR = path.resolve(process.env.PLAYTEST_ROOT);
const OUT = process.env.PLAYTEST_OUT;
const STEP_CAP = Number(process.env.STEP_CAP || 0);
const SHOTS = path.join(OUT, 'shots');
const GAME_PORT = 4720, CONTROL_PORT = 4790;
const ALLOW = new Set(['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', 'assets.longlight.games']);
const CLOCK = fs.readFileSync(path.join(__dirname, 'clock.js'), 'utf8');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.wasm': 'application/wasm',
  '.txt': 'text/plain', '.ktx2': 'image/ktx2', '.bin': 'application/octet-stream',
};
function serve() {
  http.createServer((req, res) => {
    let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end(); }
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(DIR, p);
    if (!file.startsWith(DIR + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
    });
  }).listen(GAME_PORT, '127.0.0.1');
}

let context, page, steps = 0;
let logs = [], dialogs = [];
async function thePage() {
  if (page && !page.isClosed()) return page;
  page = await context.newPage();
  // The kit's own noise (refused outside addresses, the blocked service worker, the software
  // graphics card's speed notes) is not the game's fault, so it is left out.
  const NOISE = /net::ERR_FAILED|ERR_BLOCKED|Service Worker|GL Driver Message|GPU stall|swiftshader|AudioContext/i;
  const log = (s) => { if (!NOISE.test(s) && logs.length < 200) logs.push(s); };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') log(`[${m.type()}] ${m.text().slice(0, 300)}`); });
  page.on('pageerror', (e) => log(`[pageerror] ${String(e && e.stack || e).slice(0, 500)}`));
  page.on('requestfailed', (r) => { if (r.url().startsWith('http://127.0.0.1')) log(`[requestfailed] ${r.url()} ${(r.failure() || {}).errorText || ''}`); });
  page.on('dialog', async (d) => { dialogs.push(`A pop-up asked (${d.type()}): "${d.message().slice(0, 300)}". The kit pressed OK.`); await d.accept().catch(() => {}); });
  return page;
}

// What a player can see right now: the text inside the screen, and the things they can tap.
const LOOK = () => {
  const vw = innerWidth, vh = innerHeight;
  const onScreen = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  const shown = (el) => (el.checkVisibility ? el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true);
  // Is it the top thing at its middle, or is a card or panel lying over it?
  const covered = (el, r) => {
    const x = Math.min(vw - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(vh - 1, Math.max(0, r.top + r.height / 2));
    const top = document.elementFromPoint(x, y);
    return !!top && top !== el && !el.contains(top) && !top.contains(el);
  };
  const clean = (t) => t.replace(/\s+/g, ' ').trim();
  const taps = [];
  const sel = 'button, a[href], input, select, textarea, summary, [role=button], [role=tab], [role=switch], [role=checkbox], [role=slider], [tabindex]:not([tabindex="-1"])';
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect();
    if (!onScreen(r) || !shown(el)) continue;
    const under = covered(el, r);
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
      + (under ? ' (covered)' : '')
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
    canvases, text: parts.join(' ').replace(/ ?\n ?/g, '\n'), taps,
  };
};
async function look(max) {
  const v = await page.evaluate(LOOK);
  let out = `-- screen (scroll ${v.scroll}${v.canvases ? `, ${v.canvases} canvas: ask for a picture to see it` : ''}) --\n`;
  if (v.wide) out += v.wide + '\n';
  out += v.text.length > max ? v.text.slice(0, max) + ` …[+${v.text.length - max} chars]` : v.text;
  out += `\n-- can tap (${v.taps.length}) --\n` + v.taps.slice(0, 50).join('\n');
  if (v.taps.length > 50) out += `\n…[+${v.taps.length - 50} more]`;
  return out;
}

// Find something to tap by the words on it. Buttons first, then any text.
async function byText(text) {
  const tries = [
    page.getByRole('button', { name: text, exact: true }), page.getByRole('tab', { name: text, exact: true }),
    page.getByRole('link', { name: text, exact: true }), page.getByRole('button', { name: text }),
    page.getByText(text, { exact: true }), page.getByLabel(text), page.getByText(text),
  ];
  for (const loc of tries) {
    const n = Math.min(await loc.count(), 20);
    for (let i = 0; i < n; i++) if (await loc.nth(i).isVisible()) return loc.nth(i);
  }
  return null;
}
// One finger: down at the first spot, slide to the second over `ms`, stay there for `stay`, up.
async function finger(x1, y1, x2, y2, ms, stay) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1 }] });
  if (x1 !== x2 || y1 !== y2) for (let i = 1; i <= 12; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1 + (x2 - x1) * i / 12, y: y1 + (y2 - y1) * i / 12 }] });
    await page.waitForTimeout(ms / 12);
  }
  if (stay) await page.waitForTimeout(stay);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}
const unquote = (s) => s.trim().replace(/^(["'])(.*)\1$/, '$2');
const nums = (s) => s.split(/[\s,x]+/).map(Number);
const clock = (what) => page.evaluate((w) => window.__playtestClock && window.__playtestClock[w](), what).catch(() => {});
const snap = async (name) => {
  const clean = name.replace(/[^\w.-]/g, '_').replace(/\.(png|jpg)$/, '').slice(0, 60);
  await page.screenshot({ path: path.join(SHOTS, `${clean}.jpg`), type: 'jpeg', quality: 82, timeout: 60000 }); // small, so a whole run's pictures fit in one request
  return clean;
};

const VERBS = 'open|reload|restart|tap|tapsel|tapxy|hold|swipe|fill|set|key|scroll|top|wait|until|more|quiet|look|shot|errors|size|js';
async function run({ script, picture }) {
  if (steps >= STEP_CAP) return { steps, text: `Steps spent (${steps} of ${STEP_CAP}). No more play: write your report now.` };
  steps++;
  const left = STEP_CAP - steps;
  const out = [`[step ${steps} of ${STEP_CAP}${left <= STEP_CAP * 0.15 ? ': nearly spent, finish your last checks' : ''}]`];
  await thePage();
  let wantLook = true, max = 1800, image;
  await clock('go');
  for (const c of String(script).split(new RegExp(`;\\s*(?=(?:${VERBS})\\b)`)).map((s) => s.trim().replace(/;$/, '')).filter(Boolean)) {
    const [verb] = c.split(/\s+/, 1);
    const rest = c.slice(verb.length).trim();
    try {
      if (verb === 'open') { await page.goto(`http://127.0.0.1:${GAME_PORT}/`, { waitUntil: 'load', timeout: 90000 }); await page.waitForTimeout(800); }
      else if (verb === 'reload') { await page.reload({ waitUntil: 'load', timeout: 90000 }); await page.waitForTimeout(800); }
      // Puts the saved airline back, for a second try after going broke
      else if (verb === 'restart') { await page.evaluate(() => sessionStorage.setItem('kit-again', '1')); await page.reload({ waitUntil: 'load', timeout: 90000 }); await page.waitForTimeout(800); }
      else if (verb === 'tap') {
        const loc = await byText(unquote(rest));
        if (!loc) { out.push(`! nothing on screen says "${unquote(rest)}"`); break; }
        await loc.scrollIntoViewIfNeeded({ timeout: 5000 }).catch(() => {});
        await loc.tap({ timeout: 8000 });
        await page.waitForTimeout(350);
      }
      else if (verb === 'tapsel') { await page.locator(rest).first().tap({ timeout: 8000 }); await page.waitForTimeout(350); }
      else if (verb === 'tapxy') { const [x, y] = nums(rest); await page.touchscreen.tap(x, y); await page.waitForTimeout(350); }
      else if (verb === 'hold') { const [x, y, ms] = nums(rest); await finger(x, y, x, y, 0, Math.min(ms || 1000, 60000)); await page.waitForTimeout(200); }
      else if (verb === 'swipe') { const [x1, y1, x2, y2, ms, stay] = nums(rest); await finger(x1, y1, x2, y2, ms || 300, Math.min(stay || 0, 60000)); await page.waitForTimeout(250); }
      else if (verb === 'fill') { const i = rest.indexOf('|'); await page.locator(rest.slice(0, i).trim()).first().fill(rest.slice(i + 1).trim(), { timeout: 5000 }); }
      else if (verb === 'set') {
        const i = rest.indexOf('|'), target = rest.slice(0, i).trim(), value = rest.slice(i + 1).trim();
        const loc = /^[#.\[]/.test(target) ? page.locator(target).first() : page.getByLabel(unquote(target)).first();
        const tag = await loc.evaluate((el) => el.tagName.toLowerCase(), undefined, { timeout: 5000 });
        if (tag === 'select') await loc.selectOption({ label: value }).catch(() => loc.selectOption(value));
        else await loc.evaluate((el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, value);
        await page.waitForTimeout(250);
      }
      else if (verb === 'key') { await page.keyboard.press(rest); await page.waitForTimeout(150); }
      else if (verb === 'scroll') { await page.evaluate((dy) => { const m = document.elementFromPoint(innerWidth / 2, innerHeight / 2); let el = m; while (el && !(el.scrollHeight > el.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement; (el || document.scrollingElement).scrollBy(0, dy); }, Number(rest)); await page.waitForTimeout(250); }
      else if (verb === 'top') await page.evaluate(() => document.scrollingElement.scrollTo(0, 0));
      else if (verb === 'wait') await page.waitForTimeout(Math.min(Number(rest) || 500, 60000));
      else if (verb === 'until') {
        // until "words" 30000: let the game run until the screen says so, then stop.
        const m = rest.match(/^(["'])(.*)\1\s*(\d+)?$/); const words = m ? m[2] : rest; const ms = Math.min(Number(m && m[3]) || 30000, 90000);
        const end = Date.now() + ms; let seen = false;
        while (!seen && Date.now() < end) { seen = await page.evaluate((w) => document.body.innerText.toLowerCase().includes(w.toLowerCase()), words); if (!seen) await page.waitForTimeout(200); }
        out.push(seen ? `(saw "${words}")` : `(waited ${ms} ms, never saw "${words}")`);
      }
      else if (verb === 'more') max = 6000;
      else if (verb === 'quiet') wantLook = false;
      else if (verb === 'look') { out.push(await look(max)); wantLook = false; }
      else if (verb === 'shot') out.push(`saved picture: ${await snap(rest || `step${steps}`)}`);
      else if (verb === 'errors') { out.push(logs.length ? `errors:\n${logs.slice(0, 25).join('\n')}` : 'errors: none'); logs = []; }
      else if (verb === 'size') { const [w, h] = nums(rest); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(400); }
      else if (verb === 'js') { const r = await page.evaluate(rest); out.push(`js: ${String(JSON.stringify(r)).slice(0, 2500)}`); }
      else { out.push(`! unknown command "${verb}"`); break; }
    } catch (e) { out.push(`! ${verb} failed: ${String(e.message || e).split('\n')[0].slice(0, 300)}`); break; }
  }
  await clock('hold');
  if (dialogs.length) { out.push(...dialogs); dialogs = []; }
  if (wantLook) out.push(await look(max).catch((e) => `! look failed: ${String(e.message).slice(0, 200)}`));
  if (logs.length) out.push(`(${logs.length} new console line(s): run "errors" to read)`);
  if (picture) try { const n = await snap(`step${steps}`); image = fs.readFileSync(path.join(SHOTS, `${n}.jpg`)).toString('base64'); out.push(`(picture saved as ${n})`); } catch (e) { out.push(`! picture failed: ${String(e.message).split('\n')[0].slice(0, 200)}`); }
  return { steps, text: out.join('\n'), image };
}

(async () => {
  if (!fs.existsSync(path.join(DIR, 'index.html'))) throw new Error('no index.html in the game folder');
  fs.mkdirSync(SHOTS, { recursive: true });
  serve();
  context = await chromium.launchPersistentContext(path.join(OUT, 'profile'), {
    headless: true,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    locale: 'en-CA', timezoneId: 'America/Regina', serviceWorkers: 'block',
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36',
  });
  context.on('close', () => process.exit(1));
  await context.addInitScript({ content: CLOCK });
  // The run starts from a saved airline (small-airline.mjs), put in before the game first opens, and again on `restart`.
  if (process.env.PLAYTEST_SAVE && fs.existsSync(process.env.PLAYTEST_SAVE)) await context.addInitScript(
    (text) => { try { const again = sessionStorage.getItem('kit-again'); sessionStorage.removeItem('kit-again'); if (again || !localStorage.getItem('tired-metal-1')) localStorage.setItem('tired-metal-1', text); } catch {} }, fs.readFileSync(process.env.PLAYTEST_SAVE, 'utf8'));
  await context.route((url) => url.hostname !== '127.0.0.1' && url.protocol !== 'data:' && url.protocol !== 'blob:' && !ALLOW.has(url.hostname), (route) => route.abort());
  // The asset host answers the live games' own addresses only. This copy runs on 127.0.0.1, so the kit
  // adds the one header the browser wants (public files, read only).
  await context.route((url) => url.hostname === 'assets.longlight.games', async (route) => {
    try { const r = await route.fetch({ timeout: 60000 }); await route.fulfill({ response: r, headers: { ...r.headers(), 'access-control-allow-origin': '*' } }); } catch { await route.abort().catch(() => {}); }
  });
  let queue = Promise.resolve();
  http.createServer((req, res) => {
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      queue = queue.then(() => run(JSON.parse(body))).then((r) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(r)); })
        .catch((e) => { res.writeHead(500); res.end(JSON.stringify({ steps, text: `! kit error: ${String(e.message).slice(0, 300)}` })); });
    });
  }).listen(CONTROL_PORT, '127.0.0.1', () => console.log(`ready: ${GAME}`));
})().catch((e) => { console.error(e); process.exit(1); });
