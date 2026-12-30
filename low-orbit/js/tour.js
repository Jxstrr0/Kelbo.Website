// The guided tour: about a minute round the ISS, eight short stops, one of them inside. Each stop flies the camera and says one or two lines.
// It moves on by itself. Dragging holds it where it is until Next. With less motion on it cuts from place to place and always waits for Next.
import { Vector3 as V } from 'three';

// dir: the side to look from. near: how much closer than usual. light: 1 day, 2 sunrise, 3 night, as in LIGHTS in main.js
const STOPS = [
  { dir: [.6, .45, .8], light: 1, name: 'The ISS', text: 'The biggest thing people have ever put in orbit: 109 m from tip to tip, built by 15 countries while flying at 28,000 km/h.' },
  { id: 'zarya', dir: [-.2, .9, .4], near: .9, light: 1, name: 'It started here', text: 'Zarya went up alone in November 1998. The rest was added a piece at a time, over more than 20 years.' },
  { id: 's34', dir: [.5, .62, .7], near: .62, light: 1, name: 'Solar wings', text: 'Each full wing holds nearly 33,000 solar cells. They turn once a lap to keep facing the Sun.' },
  { id: 'crewdragon', dir: [.62, .3, .72], near: .8, light: 1, name: 'The ride home', text: 'Crew Dragon brought four of the seven people aboard. It stays docked as their lifeboat.' },
  { dir: [-.5, .75, -.65], near: 1.05, light: 3, name: 'Night, every lap', text: 'One lap takes 93 minutes, so the crew go through about 16 sunrises and 16 sunsets a day.' },
  { id: 'cupola', dir: [-.3, -.75, -.6], light: 1, name: 'The Cupola', text: 'Seven windows looking straight down at Earth. Let’s go in.' },
  { id: 'cupola', inside: true, light: 1, name: 'The best seat', text: 'The round window is 80 cm across. The crew can drive the robot arm from here. Drag to look around.' },
  { dir: [.6, .45, .8], light: 1, name: 'Your turn', text: 'Tap any part to read about it, go inside, or visit the other five stations.' },
];
const time = s => 3.2 + s.text.split(' ').length * .27; // seconds a stop stays up: the flight there, then time to read

export function tour(lo) {
  const { st } = lo; let i = -1, t = 0, held = false, light = 0, sunAt = 0, from = null, asked = null, turn = 0;
  const box = document.createElement('section'); box.id = 'tour'; box.className = 'perf'; box.hidden = true; box.setAttribute('aria-label', 'Guided tour'); document.body.append(box);
  box.innerHTML = `<div class="way" aria-hidden="true">${STOPS.map(() => '<i><b></b></i>').join('')}</div><div aria-live="polite"><h2></h2><p></p></div><div class="acts"><button class="btn hi"></button><button class="btn ln">End tour</button></div>`;
  const [next, quit] = box.querySelectorAll('button'), bars = [...box.querySelectorAll('.way b')], wait = ms => new Promise(r => setTimeout(r, ms));
  next.onclick = () => go(i + 1); quit.onclick = () => end();

  async function start() {
    if (i >= 0) return; hush(true); from = document.activeElement; light = st.light; sunAt = lo.sunAt; i = 0; st.spin = false; st.playing = 0; document.body.classList.add('touring'); lo.moved();
    if (st.sizes || lo.cur.def.id !== 'iss') await lo.travel(() => lo.show(lo.ISS), ''); if (i < 0) return;
    lo.select(null); lo.setStep(lo.cur.def.steps.length - 1, true); lo.measure(); box.hidden = false; next.focus({ preventScroll: true }); go(0);
  }
  async function go(n) {
    if (n >= STOPS.length) return end(true); const me = ++turn, s = STOPS[i = n];
    box.querySelector('h2').textContent = s.name; box.querySelector('p').textContent = lo.units(s.text); next.textContent = n === STOPS.length - 1 ? 'Start exploring' : 'Next'; quit.hidden = n === STOPS.length - 1;
    t = 0; held = lo.calm; bars.forEach((b, k) => b.style.transform = `scaleX(${+(k < n || held && k === n)})`); lo.hint('');
    while (st.busy) { await wait(60); if (me !== turn || i < 0) return; } // a fade is on its way: let it land first
    st.light = s.light; if (s.inside) return lo.goTo(s.id, true); lo.setMode('out'); st.spin = false;
    look(s.id, s.dir, s.near);
  }
  function look(id, side, near = 1, time = 2.6) {
    const el = id && lo.cur.els.get(id), dir = new V(...side).normalize(), a = el ? lo.shot(el, dir, true) : lo.fit(lo.cur.def, dir);
    lo.flyTo(a.t.clone().addScaledVector(dir, a.p.distanceTo(a.t) / near), a.t, time);
  }
  function end(done) {
    if (i < 0) return; i = -1; turn++; st.light = light; if (!light && lo.sunAt > 3.3 && lo.sunAt < 6.1) lo.sunAt = sunAt; box.hidden = true; document.body.classList.remove('touring'); if (st.mode === 'in') lo.setMode('out');
    if (lo.cur.def.id === 'iss') { const f = lo.fit(lo.cur.def, lo.side()); if (!done) lo.flyTo(f.p, f.t); } lo.ui(); lo.moved(); (from?.isConnected && from !== document.body ? from : lo.canvas).focus?.({ preventScroll: true });
  }
  function tick(dt) {
    if (i < 0 || box.hidden) return; if (lo.cur.def.id !== 'iss') return end(true); if (held || st.busy) return; // a link typed in the address bar can take you elsewhere
    t += dt; const T = time(STOPS[i]); bars[i].style.transform = `scaleX(${Math.min(1, t / T)})`; if (t >= T) { if (i < STOPS.length - 1) go(i + 1); else held = true; }
  }

  /* ---------- the invitation, until it has been answered once ---------- */
  function invite() {
    if (lo.kept.tour || location.hash) return false; asked = document.createElement('div'); asked.id = 'ask'; asked.innerHTML = `<button class="btn">Take the tour</button><button class="no" aria-label="No thanks">${lo.X}</button>`; document.body.append(asked);
    const [yes, no] = asked.querySelectorAll('button'); yes.onclick = start; no.onclick = () => hush(true); setTimeout(hush, 20000); return true;
  }
  function hush(answered) { if (answered === true) lo.keep('tour', true); asked?.remove(); asked = null; }
  return { start, end, tick, look, invite, get on() { return i >= 0; }, get wide() { return i >= 0 && !STOPS[i].id; }, hold() { if (i < 0) return hush(); held = true; } }; // hold: a drag. Before the tour, touching the station puts the invitation away for this visit
}
