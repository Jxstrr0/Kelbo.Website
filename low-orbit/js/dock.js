// Watch a ship dock: from its card, the ship backs off and flies in to its port again while the camera keeps it company.
// Many times faster than life. The ship is moved by `el.away`, how many metres out along its own axis pose() in main.js should draw it.
import { Vector3 as V } from 'three';

// How each one takes hold: a ring that meets a ring, or a probe on the nose that slides into a cone
const RING = new Set(['crewdragon', 'atlantis', 'sz24', 'tz10']), HELD = {
  crewdragon: 'Contact. A soft ring takes hold first, then 12 latches pull the ship tight.',
  ring: 'Contact. A soft ring takes hold first, then latches pull the ship tight.',
  csm: 'Contact. The probe on its nose slides into a cone, then 12 latches lock the ship on.',
  probe: 'Contact. The probe on its nose slides into a cone, then hooks pull the ship tight.',
}, COMING = {
  crewdragon: 'Sped up. In real life Dragon does the last 20 m at about 10 cm a second, and flies itself.', // SpaceNews and the Planetary Society on its first docking, 2019
  t13: 'Sped up. In real life the crew steered this one in by hand, to a station that was dead.',
};
export const docks = d => d.cat === 'ship' && !!d.dir && d.id !== 'cygnus'; // Cygnus is caught by the arm, and the ISS Shuttle has no axis of its own here

export function docking(lo) {
  let run = null, later; const controls = on => { clearTimeout(later); document.body.classList.toggle('docking', !on); }, { cam, orbit } = lo, tmp = new V();
  const aim = (r, away) => { // the ship and its port both in view, seen from the side and a little from ahead of the ship
    const len = r.len, mid = r.port.clone().addScaledVector(r.axis, away * .42 + len * .3), wide = innerWidth / innerHeight, flat = 1 - Math.abs(r.axis.y);
    const far = (away * .62 + r.big * 1.15) / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, wide + (1 - wide) * (1 - flat) * .8);
    return { t: mid, p: mid.clone().addScaledVector(r.from, far) };
  };
  function start(el) {
    stop(); lo.outside(); lo.st.spin = false; lo.select(null);
    const axis = new V(1, 0, 0).applyQuaternion(el.q), now = cam.position.clone().sub(orbit.target), side = now.addScaledVector(axis, -now.dot(axis)); if (side.lengthSq() < 1) side.set(-axis.y, axis.x, .6); // where you were looking from, turned square to the way in
    side.normalize(); if (side.y < -.2) side.y *= -1; const box = el.box.getSize(new V()), len = box.dot(tmp.set(Math.abs(axis.x), Math.abs(axis.y), Math.abs(axis.z)));
    run = { el, axis, len, big: Math.max(len, box.length() * .55), port: el.p.clone(), from: side.addScaledVector(axis, .38).normalize(), t: 0, far: Math.min(60, 18 + len * 3), time: lo.calm() ? 7 : 13 };
    if (lo.calm()) run.far = Math.min(run.far, 14); // less motion: a short way, and the camera stays put
    controls(false); el.away = run.far; const a = aim(run, run.far); lo.flyTo(a.p, a.t, 1.4); run.wait = lo.calm() ? .6 : 1.5; lo.say(COMING[el.d.id] || 'Sped up. Real ships come in far more slowly than this.', 9000); lo.sound('thrust');
  }
  function stop() { if (!run) return; run.el.away = 0; run = null; later = setTimeout(controls, 7000, true); } // the last caption has its turn first
  const free = () => { controls(true); return run && (run.free = true); }; // a drag or a tap takes the camera and brings the buttons back; the ship carries on
  function tick(dt) {
    if (!run) return; if (!run.el.g.visible || lo.st.mode === 'in') return stop(); if (run.wait > 0) { run.wait -= dt; return; }
    run.t = Math.min(1, run.t + dt / run.time); run.el.away = run.far * (1 - run.t) ** 2.3; // slower and slower, as they do
    if (!lo.calm() && !run.free) { const a = aim(run, run.el.away), k = 1 - Math.exp(-dt * 2.5); cam.position.lerp(a.p, k); orbit.target.lerp(a.t, k); }
    if (run.t === 1 || run.el.away < .004) { const { el } = run; stop(); lo.sound('dock'); lo.say(HELD[el.d.id] || HELD[RING.has(el.d.id) ? 'ring' : 'probe'], 6500); }
  }
  return { start, tick, free, get on() { return !!run; } };
}
