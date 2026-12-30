// Sizes: all six stations at once, at the same scale, laid out like a page seen from above.
// The ISS stays where it is and the other five are set down beside it. main.js draws them; leaving puts everything back.
import { Vector3 as V, Box3 } from 'three';
const GAP = 12, ISS = 'iss', DOWN = new V(-.3, 1, 0).normalize(); // seen from just behind straight up, so forward (x) is up the screen and z runs across it

export function sizes(lo) {
  const { st } = lo; let laid = [], from;
  // Where each one goes: the ISS on its own, then Tiangong with Mir and Skylab beside it and the two Salyuts under those
  function layOut(all) {
    const tall = innerWidth < innerHeight, by = Object.fromEntries(all.map(s => [s.def.id, s])), wide = s => s.bounds.max.z - s.bounds.min.z, long = s => s.bounds.max.x - s.bounds.min.x;
    const put = (id, left, top) => { const s = by[id], b = s.bounds, c = b.getCenter(new V()); s.g.position.set(top - b.max.x, id === ISS ? 0 : -c.y, left - b.min.z); }; // top is its forward end, left its left side
    const iss = by[ISS].bounds, w = wide(by.tiangong) + wide(by.mir) + wide(by.skylab) + GAP * 2;
    // on a phone the rows stand far enough apart for the names between them
    const left = tall ? (iss.min.z + iss.max.z - w) / 2 : iss.max.z + GAP * 1.5, short = innerHeight <= 520, down = tall ? 21 : short ? 20 : GAP, top = tall ? iss.min.x - down : iss.max.x - 4, z2 = left + wide(by.tiangong) + GAP, z3 = z2 + wide(by.mir) + GAP, x2 = top - Math.max(long(by.mir), long(by.skylab)) - down;
    put('tiangong', left, top); put('mir', z2, top); put('skylab', z3, top); put('salyut7', z2 + 5, x2); put('salyut1', z3 + 5, x2);
    laid = all.map(s => { s.g.visible = true; s.g.updateMatrixWorld(true); return { def: s.def, g: s.g, box: s.bounds.clone().translate(s.g.position) }; });
  }
  function view() { // far enough back for the lot, between the title and the buttons
    const box = laid.reduce((b, s) => b.union(s.box), new Box3()), c = box.getCenter(new V()).setY(0), z = box.getSize(new V()), a = innerWidth / innerHeight, half = Math.tan(19 * Math.PI / 180), short = innerHeight <= 520;
    const far = Math.max(z.x / 2 / half / (short ? .6 : .66), z.z / 2 / half / a / (a < 1 ? .96 : .84)); if (a < 1) c.x += far * half * .19; // lower, with room for the ISS's name under the buttons
    if (short) c.x += far * half * .2;
    return { p: c.clone().addScaledVector(DOWN, far), t: c };
  }
  function enter() {
    from = lo.cur.def; const all = lo.STATIONS.map(d => { lo.show(d); return lo.cur; }); lo.show(lo.STATIONS.find(d => d.id === ISS)); // builds what isn't built yet and stands each at its finished self
    st.sizes = true; st.spin = false; layOut(all); lo.shade(100); const v = view(); lo.cam.position.copy(v.p); lo.orbit.target.copy(v.t); lo.orbit.maxDistance = 800; lo.redraw();
  }
  function clear() { st.sizes = false; for (const s of laid) { s.g.visible = false; s.g.position.set(0, 0, 0); } laid = []; }
  const visit = def => lo.travel(() => lo.show(def), def.line);
  return {
    clear, view,
    toggle: () => lo.travel(() => st.sizes ? lo.show(from) : enter(), ''),
    labels: () => laid.map(({ def, box }) => ({ text: innerWidth < 380 || innerHeight <= 520 ? def.short : `${def.short}\n${def.stats.find(s => s[0] === 'Mass')[1].match(/\d\S* tonnes/)[0]}`, p: new V(box.max.x, 0, (box.min.z + box.max.z) / 2), go: () => visit(def) })),
    tap(ray) { const at = new V(), hit = laid.map(s => [ray.intersectBox(s.box, at) ? at.distanceTo(ray.origin) : 1e9, s]).sort((a, b) => a[0] - b[0])[0]; if (hit[0] < 1e9) visit(hit[1].def); },
    again() { layOut(laid.map(s => ({ def: s.def, g: s.g, bounds: s.box.clone().translate(s.g.position.clone().negate()) }))); const v = view(); lo.flyTo(v.p, v.t); }, // the phone was turned
  };
}
