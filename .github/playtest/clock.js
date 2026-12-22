// Runs in the page before the game's own scripts. It lets the kit hold the game's clock still while
// the robot player thinks, so a game that runs in real time doesn't play on without it. While held:
// Date, performance.now, animation frames, timers and event times all stop. They carry on from the
// same moment when the next command list starts. Pictures and the screen printout still work.
(() => {
  if (window.__playtestClock) return;
  const RealDate = Date;
  const now = performance.now.bind(performance);
  const raf = window.requestAnimationFrame.bind(window);
  const st = window.setTimeout.bind(window), ct = window.clearTimeout.bind(window);
  let held = false, heldAt = 0, lost = 0; // lost = milliseconds held so far
  const heldFor = () => lost + (held ? now() - heldAt : 0);
  const gameNow = () => now() - heldFor();
  performance.now = gameNow;
  window.Date = new Proxy(RealDate, {
    construct: (T, a, N) => (a.length ? Reflect.construct(T, a, N) : new T(T.now() - heldFor())),
    apply: (T) => new T(T.now() - heldFor()).toString(),
    get: (T, k) => (k === 'now' ? () => T.now() - heldFor() : Reflect.get(T, k)),
  });
  // Animation frames
  let frameId = 0, asked = false, frames = new Map(), count = 0;
  const tick = () => {
    asked = false;
    if (held) return;
    const run = frames; frames = new Map(); count++;
    const t = gameNow();
    for (const f of run.values()) { try { f(t); } catch (e) { st(() => { throw e; }, 0); } }
  };
  const ask = () => { if (!asked && !held && frames.size) { asked = true; raf(tick); } };
  window.requestAnimationFrame = (f) => { frames.set(++frameId, f); ask(); return frameId; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); };
  // Timers. Our ids start high so they never meet a real one.
  let timerId = 5e8; const timers = new Map();
  const arm = (id) => { const t = timers.get(id); if (t && !held) t.real = st(() => fire(id), Math.max(0, t.due - gameNow())); };
  const fire = (id) => {
    const t = timers.get(id); if (!t || held) return;
    if (t.due - gameNow() > 1) return arm(id);
    if (t.every === null) timers.delete(id); else { t.due = gameNow() + t.every; }
    try { t.fn(...t.args); } finally { if (t.every !== null) arm(id); }
  };
  const add = (fn, ms, args, repeat) => {
    if (typeof fn !== 'function') return st(fn, ms);
    const wait = Math.max(0, Number(ms) || 0), id = ++timerId;
    timers.set(id, { fn, args, due: gameNow() + wait, every: repeat ? Math.max(4, wait) : null, real: 0 });
    arm(id); return id;
  };
  const drop = (id) => { const t = timers.get(id); if (t) { ct(t.real); timers.delete(id); } else ct(id); };
  window.setTimeout = (fn, ms, ...a) => add(fn, ms, a, false);
  window.setInterval = (fn, ms, ...a) => add(fn, ms, a, true);
  window.clearTimeout = drop; window.clearInterval = drop;
  // A tap's own time has to match the game's clock, or a hold would look minutes long.
  const stamp = Object.getOwnPropertyDescriptor(Event.prototype, 'timeStamp');
  if (stamp && stamp.get) Object.defineProperty(Event.prototype, 'timeStamp', { configurable: true, get() { return stamp.get.call(this) - lost; } });
  window.__playtestClock = {
    hold() { if (held) return; heldAt = now(); held = true; for (const t of timers.values()) ct(t.real); },
    go() { if (!held) return; lost += now() - heldAt; held = false; for (const id of timers.keys()) arm(id); ask(); },
    read: () => ({ held, now: gameNow(), frames: count }),
  };
})();
