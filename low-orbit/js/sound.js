// Sound. Nothing is fetched or played until the visitor presses the sound button, and it goes quiet when the page is hidden.
// Outside: a low hum made up for the page (space itself is silent). Inside: the fans, one sound for the American side and one for the Russian.
const BEDS = { orbit: [28, 1.5], 'room-us': [18, 2], 'room-ru': [18, 1.7], suit: [12.6, 1.8] }; // seconds in one loop, and how loud
const HITS = { dock: .9, thrust: .45, float: .5 };
let ctx, on = false, bed = 'orbit', suited = false, last = 0; const buf = {}, live = {};
const get = name => buf[name] ||= fetch(new URL(`../sound/${name}.mp3`, import.meta.url)).then(r => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b)).catch(() => { delete buf[name]; });
async function start(name) {
  if (live[name]) return; const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination); live[name] = g; const b = await get(name); if (!b) { delete live[name]; return; }
  // The end of each file repeats its start, so the loop can begin a quarter second in, past the silence an MP3 opens with
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .25; s.loopEnd = .25 + BEDS[name][0]; s.connect(g); s.start(0, .25); mix();
}
function mix() {
  if (!ctx) return; const want = suited ? 'suit' : bed; if (on) start(want);
  for (const [name, g] of Object.entries(live)) g.gain.setTargetAtTime(on && name === want ? BEDS[name][1] : 0, ctx.currentTime, on ? .5 : .08);
}
const wake = () => { if (ctx) document.hidden || !on ? ctx.suspend() : ctx.resume(); };
document.addEventListener('visibilitychange', wake);
export const sound = {
  get on() { return on; },
  toggle() { on = !on; ctx ||= new (self.AudioContext || self.webkitAudioContext)(); if (on) { wake(); for (const k in HITS) get(k); } else setTimeout(wake, 400); mix(); return on; },
  // Which hum belongs to where you are: null is outside
  place(style) { const b = !style ? 'orbit' : /^(ru|mir|sal|cold)/.test(style) ? 'room-ru' : 'room-us'; if (b !== bed) { bed = b; mix(); } },
  suit(yes) { if (yes !== suited) { suited = yes; mix(); } },
  async hit(name) { if (!on || performance.now() - last < 500) return; last = performance.now(); const b = await get(name); if (!b || !on) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = HITS[name]; s.connect(g).connect(ctx.destination); s.start(); },
};
