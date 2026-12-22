// Longlight leaderboards: one Cloudflare Worker with one D1 database (binding
// DB, tables in scores-schema.sql). Flare Stack's daily tour is the first
// (Kelbo, 22 December 2026). Kept apart from the cloud saves Worker, so a
// problem here can't touch anyone's save.
// Address: https://scores.longlight.games/.
// The guards are adapted from saves.js (22 December 2026).
//
//   GET  /v1/<game>/<YYYY-MM-DD>?score=1234   the day's board, and the place
//                                             that score would have on it
//   POST /v1/<game>/<YYYY-MM-DD>              body { key, name, score, assisted }
//                                             puts a player on it, once a day
//   POST /v1/<game>/name                      body { name }: is this name all
//                                             right? Answers { name }, tidied up
//   POST /v1/<game>/forget                    body { key }: deletes every
//                                             score that player has sent
//
// A board is { day, players, rows: [{ rank, name, score, assisted }], place }.
//
// What it knows about a player: a random key made on their phone (kept here
// only as a hash), the score, whether assists were on, and the name they typed
// (Kelbo chose typed names, 22 December 2026). A name is 2 to 12 letters,
// digits, spaces, hyphens and apostrophes, so no address, link or email fits
// in one, and it goes through the word filter below. A filter never catches
// everything: a name can be taken down by hand and its player kept nameless
// from then on (table `nameless`, .github/NOTES.md, "Leaderboards").
//
// Keeping it fair: the first score a player sends for a day is the one that
// stays; a score must be one the game can give; and a day is open only while
// it is today or yesterday (a run finished offline can still arrive). The
// game runs on the player's own phone, so someone determined can still send a
// made-up score inside those limits. A board lasts one day, and a row can be
// deleted by hand.
//
// Anyone can call this address, so it keeps itself small. The account's free
// daily database use is shared with cloud saves, which is why a day takes at
// most MAX_ROWS scores and a board is read from the database at most once a
// minute (or when a score comes in).
//
// Deployed with the Cloudflare API, Kelbo's yes each time (.github/NOTES.md,
// "Leaderboards"). Tests: .github/scripts/scores-worker.test.mjs.

const GAMES = {
  // The most a daily tour can score: 1,000 handed over, 300 for time, 300 for
  // money (Flare Stack src/data/tuning/daily.json). Its day turns over at
  // midnight in Saskatoon, UTC-6 all year.
  flarestack: { origin: 'https://flarestack.longlight.games', maxScore: 1600, utcOffsetHours: -6 },
};
const KEY = /^[2-9A-HJKMNP-Z]{16}$/;
const TOP = 10; // rows a board shows
const MAX_ROWS = 1000; // scores a day, per game
const MAX_ROWS_PER_ADDRESS = 20; // a home, a school or a phone company can share one address
const MAX_RENAMES = 10; // name changes on one day's score
const MAX_BODY = 512;
const KEEP_DAYS = 30;
const BOARD_MS = 60 * 1000;
const DAY_MS = 864e5;
// Reads and writes one address may make in ten minutes, counted in this
// Worker's memory: a brake, not an exact count.
const RATE = { GET: 60, POST: 30, windowMs: 10 * 60 * 1000 };

const hits = new Map(); // "POST flarestack 203.0.113.9" -> { from, n }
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

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const isPlain = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const whole = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

// ------------------------------------------------------------ names
// The words are kept in ROT13 (each letter moved 13 places) so this public
// file isn't a page of slurs. To add one: put it through any ROT13 tool.
// ANYWHERE is refused even inside a longer word; ALONE only as a word of its
// own, because it also sits inside ordinary ones.
const rot13 = (s) => s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
const ANYWHERE = rot13('shpx sipx shx spx cuhpx fuvg phag ovgpu ovngpu nffubyr nefrubyr chffl juber fyhg avttre avttn snttbg ergneq uvgyre cravf intvan cbea gjng onfgneq wvmm qvyqb xvxr genaal jrgonpx cnrqb crqbcuvyr zbyrfg vaprfg fhvpvqr xvyyhefrys xvyylbh urvy fdhnj erqfxva obbo zvys betnfz pbpxfhpx oybjwbo unaqwbo rwnphy fnybcr raphyr pbaaneq chgnva').split(' ');
const ALONE = rot13('nff nefr qvpx pbpx phz gvg gvggl snt qlxr fcvp puvax tbbx cnxv pbba encr encrq encre encvfg frk frkl frkr nany nahf xlf xxx ubr crqb chgr cevpx obyybpx uragnv ahqr ahqrf arteb wnc encrl anmv jnax jnaxre nqzva zbqrengbe ybatyvtug').split(' ');
// Each letter may be drawn out ("sooo"), and a word on its own may take an s.
const drawnOut = (w) => [...w].map((c) => c + '+').join('');
const ANYWHERE_RE = new RegExp(ANYWHERE.map(drawnOut).join('|'));
const ALONE_RE = new RegExp(`^(?:${ALONE.map(drawnOut).join('|')})s*$`);
const DIGIT_LETTERS = { 0: 'o', 1: 'i', 2: 'z', 3: 'e', 4: 'a', 5: 's', 6: 'g', 7: 't', 8: 'b', 9: 'g' };

/** A typed name tidied up, or null if it can't go on a board. */
function cleanName(text) {
  if (typeof text !== 'string' || text.length > 40) return null;
  const name = text.normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
  // Letters (accents too), digits, spaces, hyphens and apostrophes; at least one letter, and too few digits for a phone number.
  if (!/^[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF0-9 '-]{2,12}$/.test(name) || !/[A-Za-z\u00C0-\u00FF]/.test(name) || name.replace(/\D/g, '').length > 4) return null;
  // Read it the ways a person might: accents off, digits as letters (1 as i or l) or left out.
  const plain = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  const readings = [plain.replace(/\d/g, ''), plain.replace(/\d/g, (d) => DIGIT_LETTERS[d]), plain.replace(/\d/g, (d) => (d === '1' ? 'l' : DIGIT_LETTERS[d]))];
  for (const r of readings) {
    const run = r.replace(/[^a-z]/g, '');
    if (ANYWHERE_RE.test(run) || ALONE_RE.test(run) || r.split(/[^a-z]+/).some((w) => ALONE_RE.test(w))) return null;
  }
  return name;
}

// Each board as last read, best score first: "flarestack 2026-12-22" -> { at, rows }.
const boards = new Map();
async function readBoard(env, game, day, now) {
  const id = `${game} ${day}`;
  const kept = boards.get(id);
  if (kept && now - kept.at < BOARD_MS) return kept.rows;
  const { results } = await env.DB.prepare(
    'SELECT name, score, assisted FROM scores WHERE game = ?1 AND day = ?2 ORDER BY score DESC, received_at LIMIT ?3',
  ).bind(game, day, MAX_ROWS).all();
  if (boards.size > 50) boards.clear();
  boards.set(id, { at: now, rows: results });
  return results;
}

/** Equal scores share a place: 1, 2, 2, 4. */
const placeOf = (rows, score) => 1 + rows.filter((r) => r.score > score).length;

function boardReply(day, rows, score) {
  return {
    day,
    players: rows.length,
    rows: rows.slice(0, TOP).map((r) => ({ rank: placeOf(rows, r.score), name: r.name, score: r.score, assisted: r.assisted === 1 })),
    place: score === null ? null : placeOf(rows, score),
  };
}

const reset = () => {
  hits.clear();
  boards.clear();
};
// The Workers runtime takes only handlers on the default export, so what
// the tests need rides inside `limits`.
export default {
  limits: { cleanName, GAMES, TOP, MAX_ROWS, MAX_ROWS_PER_ADDRESS, MAX_RENAMES, KEEP_DAYS, RATE, reset },
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const m = url.pathname.match(/^\/v1\/([a-z]{2,16})\/(\d{4}-\d{2}-\d{2}|name|forget)$/);
    const name = m && has(GAMES, m[1]) ? m[1] : null;
    const game = name && GAMES[name];
    const cors = {
      'Access-Control-Allow-Origin': game ? game.origin : 'https://longlight.games',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    const reply = (body, status = 200, more = {}) =>
      new Response(JSON.stringify(body), {
        status,
        headers: {
          ...cors,
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
          'Referrer-Policy': 'no-referrer',
          'Strict-Transport-Security': 'max-age=31536000',
          ...more,
        },
      });

    if (url.protocol !== 'https:') return reply({ error: 'use https' }, 400);
    if (!game) return reply({ error: 'not found' }, 404);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const day = m[2];
    const dated = day !== 'name' && day !== 'forget';
    if (req.method !== 'POST' && (!dated || req.method !== 'GET')) return reply({ error: 'method not allowed' }, 405);
    const origin = req.headers.get('Origin') || '';
    // A browser always names its site on a POST; reading a board without one is harmless.
    if (origin ? origin !== game.origin : req.method === 'POST') return reply({ error: 'wrong site' }, 403);

    const now = Date.now();
    const ip = network(req.headers.get('CF-Connecting-IP') || 'unknown');
    if (!allowed(`${req.method} ${name} ${ip}`, req.method, now)) return reply({ error: 'too many requests' }, 429, { 'Retry-After': '600' });

    // Only today's and yesterday's boards are open, by the game's own clock.
    const local = now + game.utcOffsetHours * 3600e3;
    if (dated && day !== dayOf(local) && day !== dayOf(local - DAY_MS)) return reply({ error: 'that day is closed' }, 410);

    try {
      if (req.method === 'GET') {
        const asked = url.searchParams.get('score');
        const score = asked !== null && /^\d{1,6}$/.test(asked) ? Number(asked) : null;
        return reply(boardReply(day, await readBoard(env, name, day, now), score));
      }

      const data = await readJson(req);
      if (day === 'name') {
        const name = cleanName(isPlain(data) ? data.name : null);
        return name === null ? reply({ error: 'name' }, 422) : reply({ name });
      }
      if (!isPlain(data) || typeof data.key !== 'string' || !KEY.test(data.key)) return reply({ error: 'bad key' }, 400);
      const id = await sha256(`${name}:${data.key}`);

      if (day === 'forget') {
        const gone = await env.DB.prepare('DELETE FROM scores WHERE game = ?1 AND id = ?2').bind(name, id).run();
        // A key that held nothing changes no board, so the kept copies stay.
        if (gone?.meta?.changes !== 0) boards.clear();
        return reply({ ok: true });
      }

      if (!whole(data.score, 0, game.maxScore) || typeof data.assisted !== 'boolean') return reply({ error: 'not a score for this game' }, 400);
      const typed = cleanName(data.name);
      if (typed === null) return reply({ error: 'name' }, 422);
      // Someone whose name was taken down plays on without one.
      const nameless = await env.DB.prepare('SELECT 1 AS yes FROM nameless WHERE id = ?1').bind(id).first();
      const nick = nameless ? '' : typed;
      const had = await env.DB.prepare('SELECT score, name FROM scores WHERE game = ?1 AND day = ?2 AND id = ?3').bind(name, day, id).first();
      if (had) {
        // Already on the board: the first score stays, and only the name may change.
        if (had.name !== nick) {
          await env.DB.prepare('UPDATE scores SET name = ?4, renames = renames + 1 WHERE game = ?1 AND day = ?2 AND id = ?3 AND renames < ?5')
            .bind(name, day, id, nick, MAX_RENAMES).run();
          boards.delete(`${name} ${day}`);
        }
        return reply(boardReply(day, await readBoard(env, name, day, now), had.score));
      }

      // The address is kept only as a fingerprint with the day in it, for two days.
      const today = dayOf(now);
      const addr = 'a:' + (await sha256(`${today}|${ip}`)).slice(0, 32);
      const used = await env.DB.prepare(
        'SELECT COALESCE(SUM(CASE WHEN who = ?2 THEN n END), 0) AS game, COALESCE(SUM(CASE WHEN who = ?3 THEN n END), 0) AS me FROM usage WHERE day = ?1 AND who IN (?2, ?3)',
      ).bind(today, name, addr).first();
      if (used.game >= MAX_ROWS || used.me >= MAX_ROWS_PER_ADDRESS) return reply({ error: 'the board is full for today' }, 429, { 'Retry-After': '3600' });
      const add = 'INSERT INTO usage (day, who, n) VALUES (?1, ?2, 1) ON CONFLICT (day, who) DO UPDATE SET n = n + 1';
      await env.DB.batch([
        env.DB.prepare('INSERT OR IGNORE INTO scores (game, day, id, score, assisted, name, received_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
          .bind(name, day, id, data.score, data.assisted ? 1 : 0, nick, now),
        env.DB.prepare(add).bind(today, name),
        env.DB.prepare(add).bind(today, addr),
      ]);
      boards.delete(`${name} ${day}`);

      // The day's first score sweeps out what is past its time.
      if (used.game === 0) {
        const tidy = env.DB.batch([
          env.DB.prepare('DELETE FROM scores WHERE day < ?1').bind(dayOf(now - KEEP_DAYS * DAY_MS)),
          env.DB.prepare('DELETE FROM usage WHERE day < ?1').bind(dayOf(now - DAY_MS)),
        ]).catch(() => {});
        if (ctx && ctx.waitUntil) ctx.waitUntil(tidy);
      }
      return reply(boardReply(day, await readBoard(env, name, day, now), data.score));
    } catch {
      // The database said no: say so plainly, and nothing about why.
      return reply({ error: 'try again later' }, 503, { 'Retry-After': '300' });
    }
  },
};

/** The body as JSON, or null if it is too long or isn't JSON. */
async function readJson(req) {
  if (Number(req.headers.get('Content-Length')) > MAX_BODY || !req.body) return null;
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = '';
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function sha256(text) {
  const sum = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
