// Longlight cloud saves: one Cloudflare Worker with one D1 database (binding
// DB, tables in saves-schema.sql) that keeps a copy of a player's save for
// every Longlight game. Late Checkout joined on 11 December 2026 (Kelbo); its
// older Worker (late-checkout-saves) stays up as a read-only fallback in the
// game while players move over.
// Live at https://saves.longlight.games/. Adapted from Late-Checkout
// cloud/worker.js (8 December 2026).
//
//   GET  /v1/<game>/<code>   the latest copy, or 404
//   PUT  /v1/<game>/<code>   body { savedAt, code }; stores it
//
// A PUT may also say which copy it means to replace: `over`, the receivedAt
// it last saw up there (every GET and PUT answers with one), or 0 for "there
// was none". If another copy has arrived since, nothing is written and the
// answer is 409 { error, receivedAt }, so two phones can't replace each
// other's copy unseen. Without `over` a PUT always replaces, as it always
// has (no game sends it yet, 26 December 2026).
//
// <game> is one of GAMES below. <code> is the player's cloud code: 16
// letters and numbers (about 79 bits), made on the phone, never shown to
// anyone else, so it cannot be guessed. Rows are filed under a SHA-256 hash
// of the game and the code, so the tables reveal no codes.
//
// What is stored is the game's own backup code (SCR1:..., PEW1:... and so
// on), the same text as its Back up button gives. The Worker only checks it
// looks like one (the right start, safe letters, not too long): every game
// runs it through its own Restore, with all its checks, before using it. A
// cloud code is kept in its own key on the phone, never in a backup code, so
// it is never sent in the body either.
//
// Each PUT keeps the copy from an earlier day as `prev`, so a bad overwrite
// can be undone by hand (not for a save so big that two copies don't fit in
// one database row, ROW_BYTES: then only the newest is kept). A copy identical
// to the stored one is not written again. Every query is a prepared statement
// with bound values.
//
// Anyone can call this address, so it keeps itself small and busy people out
// (the same guards as Late Checkout's, pen tested 5 December 2026):
//   - each game has a size limit, counted in bytes;
//   - one address gets a fair number of reads and writes every ten minutes;
//   - only so many brand-new codes a day, per game and in all, so nobody can
//     fill the database (a code that already has a copy is never turned away
//     for this), and only a few from any one address; once the shared counts
//     are used up, an address that has made none today still gets one, up to
//     a higher ceiling, so strangers can't lock real players out for the day
//     (red-team round, 9 December 2026);
//   - once the database passes SOFT_BYTES no new codes and no `prev` copies
//     are taken, and past HARD_BYTES no writes at all (the free plan stops a
//     database at 500 MB);
//   - a copy nobody has sent for a year is deleted (sending the same one
//     again counts);
//   - only HTTPS, and every answer says it is data, not a page.
//
// Deployed with the Cloudflare API, Kelbo's typed yes each time
// (.github/NOTES.md, "Cloud saves"). Tests: .github/scripts/saves-worker.test.mjs.

const KB = 1024;
const GAMES = {
  pew: { origin: 'https://pew.longlight.games', prefix: 'PEW1:', maxBytes: 512 * KB, itch: true },
  ontherecord: { origin: 'https://ontherecord.longlight.games', prefix: 'OTR1:', maxBytes: 256 * KB, itch: true },
  seasonticket: { origin: 'https://seasonticket.longlight.games', prefix: 'ST1:', maxBytes: 1024 * KB, itch: true },
  scrapline: { origin: 'https://scrapline.longlight.games', prefix: 'SCR1:', maxBytes: 256 * KB, itch: true },
  bumpstop: { origin: 'https://bumpstop.longlight.games', prefix: 'BMP1:', maxBytes: 512 * KB },
  funded: { origin: 'https://funded.longlight.games', prefix: 'FND1:', maxBytes: 64 * KB },
  lombard: { origin: 'https://lombard.longlight.games', prefix: 'LMB1.', maxBytes: 256 * KB },
  burnrate: { origin: 'https://burnrate.longlight.games', prefix: 'BRN1:', maxBytes: 256 * KB },
  frontierlab: { origin: 'https://frontierlab.longlight.games', prefix: 'FL', maxBytes: 1536 * KB },
  hulldown: { origin: 'https://hulldown.longlight.games', prefix: 'HD1:', maxBytes: 512 * KB },
  latecheckout: { origin: 'https://latecheckout.longlight.games', prefix: 'LC2:', maxBytes: 64 * KB },
  // An airline flown to 2025 is about 25 KB (25 December 2026).
  tiredmetal: { origin: 'https://tiredmetal.longlight.games', prefix: 'TM1:', maxBytes: 256 * KB },
  // The game's id is its short address, nbs (26 December 2026).
  nbs: { origin: 'https://nbs.longlight.games', prefix: 'NBS1:', maxBytes: 256 * KB },
  // Flare Stack (called Doghouse until 18 December 2026, Kelbo): its three
  // slots' codes joined with "$" (about 5 KB a tour). New codes start FLR1:,
  // older ones DOG1:. `files` keeps its rows under the old name, so every
  // copy made as Doghouse comes back at the new address with the same code.
  flarestack: { origin: 'https://flarestack.longlight.games', prefix: ['FLR1:', 'DOG1:'], maxBytes: 256 * KB, files: 'doghouse', itch: true },
  // The old address, kept while players move over (the game left it on 18 December 2026).
  doghouse: { origin: 'https://doghouse.longlight.games', prefix: ['DOG1:', 'FLR1:'], maxBytes: 256 * KB },
};
// A game's copy may start with any of its prefixes (a list once a game is renamed).
const startsRight = (game, code) =>
  [].concat(game.prefix).some((p) => code.startsWith(p) && code.length > p.length);
// itch.io plays an uploaded web game from this one address, inside a frame on
// the game's itch page (9 December 2026, Kelbo: cloud backup in the itch
// copies too, so a player can move a save between itch and longlight.games).
// It is shared by every itch game, so another itch game's page could call
// here as well. Since 10 December 2026 the itch copies only restore (they
// keep no cloud code: another itch game could read it), so that address may
// read, never write, and only for the games that have an itch copy
// (`itch: true`).
const ITCH_ORIGIN = 'https://html-classic.itch.zone';
const okOrigin = (game, origin, method) =>
  origin === game.origin || (origin === ITCH_ORIGIN && game.itch === true && method !== 'PUT');
const CODE = /^[2-9A-HJKMNP-Z]{16}$/;
// The letters a backup code can hold: base64 and base64url, lz-string's URI
// set, and the dots and colons the games put after their names.
const BACKUP_CHARS = /^[A-Za-z0-9+/=_.:$-]+$/;
const NEW_CODES_PER_GAME_PER_DAY = 100;
const NEW_CODES_PER_DAY = 400;
// New codes one address may start in a day (counted in the usage table as
// "a:<fingerprint of the day and the address>", kept two days), and the
// day's ceiling for the first-timer lane past the shared counts.
const NEW_CODES_PER_ADDRESS_PER_DAY = 3;
const NEW_CODES_CEILING_PER_DAY = 1500;
const SOFT_BYTES = 350 * 1000 * 1000;
const HARD_BYTES = 450 * 1000 * 1000;
const KEEP_IDLE_DAYS = 365;
// An unchanged copy sent again counts as touched, written down at most this often.
const TOUCH_DAYS = 30;
// D1 refuses a row of more than 2,000,000 bytes, and body and prev share one.
// Both are plain letters, so their length is their size in bytes.
const ROW_BYTES = 1.9e6;
// Reads and writes one address may make in ten minutes, per game. A game
// looks at the copy before each send, and two people at home may play the
// same game, so there is room for both; a write that is turned away is tried
// again by itself. Counted in this Worker's memory, so it is a brake, not an
// exact count.
const RATE = { GET: 120, PUT: 120, windowMs: 10 * 60 * 1000 };
const MAX_TIME = 8.64e15; // the last moment a Date can hold

const hits = new Map(); // "PUT pew 203.0.113.9" -> { from, n }
function allowed(key, method, now) {
  if (hits.size > 5000) for (const [k, v] of hits) if (now - v.from >= RATE.windowMs) hits.delete(k);
  if (hits.size > 20000) hits.clear();
  let h = hits.get(key);
  if (!h || now - h.from >= RATE.windowMs) hits.set(key, (h = { from: now, n: 0 }));
  h.n++;
  return h.n <= RATE[method];
}

// Who an address belongs to, for counting. A home or a phone on IPv6 has
// billions of addresses of its own (everything under one /64), so those
// count as one; an IPv4 address counts as itself.
function network(ip) {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const start = head ? head.split(':') : [];
  const end = tail ? tail.split(':') : [];
  if (tail !== undefined) while (start.length + end.length < 8) start.push('0');
  return [...start, ...end].slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

// The database's size as D1 last reported it (meta.size_after on a write),
// so the size guard needs no query of its own. 0 until the first write.
let dbBytes = 0;
function noteSize(results) {
  for (const r of results || []) {
    const s = r && r.meta && r.meta.size_after;
    if (Number.isFinite(s) && s > 0) dbBytes = s;
  }
}

// The body, or null once it runs past the limit (so a huge upload is dropped
// part way instead of being read whole).
async function readCapped(req, max) {
  if (Number(req.headers.get('Content-Length')) > max) return null;
  if (!req.body) return '';
  const reader = req.body.getReader();
  const parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.byteLength;
  }
  return new TextDecoder().decode(all);
}

const isPlain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// The Workers runtime takes only handlers as named exports, and only
// handlers as functions on the default one, so the tables (and the tests'
// reset) ride inside `limits`.
const reset = () => {
  hits.clear();
  dbBytes = 0;
};
export default {
  limits: { GAMES, ITCH_ORIGIN, NEW_CODES_PER_GAME_PER_DAY, NEW_CODES_PER_DAY, NEW_CODES_PER_ADDRESS_PER_DAY, NEW_CODES_CEILING_PER_DAY, SOFT_BYTES, HARD_BYTES, RATE, KEEP_IDLE_DAYS, TOUCH_DAYS, ROW_BYTES, reset },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/v1\/([a-z]{2,16})\/([A-Za-z0-9-]{16,24})$/);
    const game = m && has(GAMES, m[1]) ? GAMES[m[1]] : null;
    const origin = req.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': game ? (origin === ITCH_ORIGIN && game.itch === true ? ITCH_ORIGIN : game.origin) : 'https://longlight.games',
      'Access-Control-Allow-Methods': origin === ITCH_ORIGIN ? 'GET, OPTIONS' : 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const headers = {
      ...cors,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=31536000',
    };
    const reply = (body, status = 200, more = {}) =>
      new Response(JSON.stringify(body), { status, headers: { ...headers, ...more } });

    // A code sent over plain HTTP can be read on the way, so nothing is served there.
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return reply({ error: 'use https' }, 400);
    if (!game) return reply({ error: 'not found' }, 404);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'GET' && req.method !== 'PUT') return reply({ error: 'method not allowed' }, 405);
    // A browser page on another site may not use a game's copy. (Anything
    // that isn't a browser can leave Origin out; the code is the real key.)
    if (origin && !okOrigin(game, origin, req.method)) return reply({ error: 'wrong site' }, 403);
    const key = m[2].toUpperCase().replace(/-/g, '');
    if (!CODE.test(key)) return reply({ error: 'bad code' }, 400);

    const now = Date.now();
    const ip = network(req.headers.get('CF-Connecting-IP') || 'unknown');
    if (!allowed(`${req.method} ${m[1]} ${ip}`, req.method, now)) return reply({ error: 'too many requests' }, 429, { 'Retry-After': '600' });
    // The name its rows are filed under: the game's own, or its old one after a rename.
    const files = game.files || m[1];
    const id = await sha256(`${files}:${key}`);

    try {
      if (req.method === 'GET') {
        const row = await env.DB.prepare('SELECT body FROM saves WHERE game = ?1 AND id = ?2').bind(files, id).first();
        if (row) return new Response(row.body, { headers });
        return reply({ error: 'no save for this code' }, 404);
      }

      const body = await readCapped(req, game.maxBytes + 256);
      if (body === null) return reply({ error: 'too big' }, 413);
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return reply({ error: 'not JSON' }, 400);
      }
      const code = isPlain(data) ? data.code : null;
      const at = isPlain(data) ? data.savedAt : null;
      const over = isPlain(data) && has(data, 'over') ? data.over : null;
      if (typeof code === 'string' && code.length > game.maxBytes) return reply({ error: 'too big' }, 413);
      if (
        typeof code !== 'string' || !startsRight(game, code) ||
        !BACKUP_CHARS.test(code) ||
        !Number.isSafeInteger(at) || at < 0 || at > MAX_TIME ||
        (over !== null && (!Number.isSafeInteger(over) || over < 0 || over > MAX_TIME))
      ) {
        return reply({ error: 'not a save for this game' }, 400);
      }
      if (dbBytes > HARD_BYTES) return reply({ error: 'cloud backup is full' }, 503, { 'Retry-After': '86400' });

      // Only the two known fields are kept, whatever else was sent.
      const stored = JSON.stringify({ savedAt: at, receivedAt: now, code });
      const hash = await sha256(code);
      const day = new Date(now).toISOString().slice(0, 10);
      const had = await env.DB.prepare('SELECT hash, day, saved_at, received_at FROM saves WHERE game = ?1 AND id = ?2').bind(files, id).first();
      if (had && had.hash === hash) {
        // The player has just said this copy is still wanted, so its year starts again.
        const touch = now - had.received_at > TOUCH_DAYS * 864e5;
        if (touch) {
          await env.DB.prepare('UPDATE saves SET received_at = ?3, body = ?4 WHERE game = ?1 AND id = ?2 AND hash = ?5')
            .bind(files, id, now, JSON.stringify({ savedAt: had.saved_at, receivedAt: now, code }), hash).run();
        }
        return reply({ ok: true, savedAt: at, receivedAt: touch ? now : had.received_at, unchanged: true });
      }
      const moved = (there) => reply({ error: 'another copy is there', receivedAt: there }, 409);
      if (over !== null && over !== (had ? had.received_at : 0)) return moved(had ? had.received_at : 0);

      const writes = [];
      const room = ROW_BYTES - stored.length; // what is left in the row for prev
      if (!had) {
        // A brand-new code: only so many a day, per game and in all.
        if (dbBytes > SOFT_BYTES) return reply({ error: 'cloud backup is full' }, 503, { 'Retry-After': '86400' });
        // The address is kept only as a fingerprint with the day in it, for two days.
        const addr = 'a:' + (await sha256(`${day}|${ip}`)).slice(0, 32);
        const used = await env.DB.prepare(
          "SELECT COALESCE(SUM(CASE WHEN game NOT LIKE 'a:%' THEN new_saves END), 0) AS total, COALESCE(SUM(CASE WHEN game = ?2 THEN new_saves END), 0) AS mine, COALESCE(SUM(CASE WHEN game = ?3 THEN new_saves END), 0) AS me FROM usage WHERE day = ?1",
        ).bind(day, files, addr).first();
        const busy = () => reply({ error: 'busy, try again tomorrow' }, 429, { 'Retry-After': '3600' });
        if (used && used.me >= NEW_CODES_PER_ADDRESS_PER_DAY) return busy();
        if (used && (used.mine >= NEW_CODES_PER_GAME_PER_DAY || used.total >= NEW_CODES_PER_DAY)) {
          // The shared counts are used up: an address that has started no code
          // today still gets its one, up to the day's ceiling.
          if (used.me > 0 || used.total >= NEW_CODES_CEILING_PER_DAY) return busy();
        }
        writes.push(
          env.DB.prepare('INSERT INTO saves (game, id, day, saved_at, received_at, hash, body) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
            .bind(files, id, day, at, now, hash, stored),
          env.DB.prepare('INSERT INTO usage (day, game, new_saves) VALUES (?1, ?2, 1) ON CONFLICT (day, game) DO UPDATE SET new_saves = new_saves + 1')
            .bind(day, files),
          env.DB.prepare('INSERT INTO usage (day, game, new_saves) VALUES (?1, ?2, 1) ON CONFLICT (day, game) DO UPDATE SET new_saves = new_saves + 1')
            .bind(day, addr),
        );
      } else if (had.day < day && dbBytes <= SOFT_BYTES) {
        // The first copy of a new day: yesterday's (or older) becomes prev.
        writes.push(
          env.DB.prepare(
            'UPDATE saves SET prev = CASE WHEN LENGTH(body) <= ?8 THEN body END, prev_day = CASE WHEN LENGTH(body) <= ?8 THEN day END, day = ?3, saved_at = ?4, received_at = ?5, hash = ?6, body = ?7 WHERE game = ?1 AND id = ?2 AND (?9 IS NULL OR received_at = ?9)',
          ).bind(files, id, day, at, now, hash, stored, room, over),
        );
      } else {
        writes.push(
          env.DB.prepare(
            'UPDATE saves SET prev = CASE WHEN LENGTH(prev) <= ?8 THEN prev END, prev_day = CASE WHEN LENGTH(prev) <= ?8 THEN prev_day END, day = ?3, saved_at = ?4, received_at = ?5, hash = ?6, body = ?7 WHERE game = ?1 AND id = ?2 AND (?9 IS NULL OR received_at = ?9)',
          ).bind(files, id, day, at, now, hash, stored, room, over),
        );
      }
      const done = await env.DB.batch(writes);
      noteSize(done);
      // Another phone's copy landed between the look above and this write.
      if (had && over !== null && done[0].meta.changes === 0) {
        const there = await env.DB.prepare('SELECT received_at FROM saves WHERE game = ?1 AND id = ?2').bind(files, id).first();
        return moved(there ? there.received_at : 0);
      }

      // Now and then, tidy up: copies untouched for a year, and old day counts.
      if (!had) {
        const idle = now - KEEP_IDLE_DAYS * 864e5;
        const cutoff = new Date(now - 30 * 864e5).toISOString().slice(0, 10);
        const tidy = env.DB.batch([
          env.DB.prepare('DELETE FROM saves WHERE received_at < ?1').bind(idle),
          env.DB.prepare('DELETE FROM usage WHERE day < ?1').bind(cutoff),
          env.DB.prepare("DELETE FROM usage WHERE game LIKE 'a:%' AND day < ?1").bind(new Date(now - 864e5).toISOString().slice(0, 10)),
        ]).then(noteSize).catch(() => {});
        if (ctx && ctx.waitUntil) ctx.waitUntil(tidy);
      }
      return reply({ ok: true, savedAt: at, receivedAt: now });
    } catch {
      // The database said no (busy, or over the day's free use): say so
      // plainly, and say nothing about why.
      return reply({ error: 'try again later' }, 503, { 'Retry-After': '300' });
    }
  },
};

async function sha256(text) {
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
