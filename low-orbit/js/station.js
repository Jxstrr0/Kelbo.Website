// NASA's own model of the station, prepared by .github/low-orbit/station.py. It arrives after the page is up. Until then, and if it
// never comes, the hand-built shapes in iss.js stand in. They also stay on, unseen, for taps and X-ray.
import * as THREE from 'three';
import { B, scan, cut, CUT_AWAY, DIR } from './parts.js';
import { FIT, reach } from './fit.js';

export const HAND = 1; // the layer nothing draws: hand-built shapes that a better one has replaced
const retire = o => { o.layers.set(HAND); for (const c of o.children) if (c.userData.twin === 'liner') c.layers.set(HAND); };
// Opens one of our packed model files. read hands out its columns in turn; each is saved as steps from the point before, low bytes first
export async function unpack(file) {
  const res = await fetch(file); if (!res.ok || !self.DecompressionStream) throw new Error('no ' + file);
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), size = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size)));
  let at = 4 + size;
  const read = (n, cols, bytes, out, wide, shift = 0) => { const a = new Uint8Array(raw, at, n * cols * bytes), max = 2 ** (bytes * 8) - 1; for (let c = 0; c < cols; c++) for (let i = 0, v = 0, k = c * n; i < n; i++, k++) { let d = 0; for (let b = 0; b < bytes; b++) d |= a[k + b * n * cols] << (8 * b); v = (v + d) & max; out[i * wide + c] = v - shift; } at += a.length; return out; };
  return { head, read };
}
// The older stations' outsides come the same way, from .github/low-orbit/rooms/. Theirs carry two more things at each corner: a colour, and
// which parts are solar cells
export async function loadStation(texture, file = 'models/station.bin.gz') {
  const { head, read } = await unpack(file), tint = !!head[0].tint;
  const shapes = new Map(); for (const h of head) {
    const g = new THREE.BufferGeometry(), n = h.v, put = (name, arr, w, norm = true) => g.setAttribute(name, new THREE.BufferAttribute(arr, w, norm)), look = new Uint8Array(n * 4);
    if (h.id.endsWith('~')) for (let i = 3; i < look.length; i += 4) look[i] = 255; // solar wings
    put('position', read(n, 3, 2, new Uint16Array(n * 4), 4), 4); put('normal', read(n, 3, 1, new Int8Array(n * 4), 4, 128), 4); put('uv', read(n, 2, 2, new Uint16Array(n * 2), 2), 2); put('look', read(n, tint ? 4 : 3, 1, look, 4), 4); if (tint) put('color', read(n, 3, 1, new Uint8Array(n * 4), 4), 4);
    g.setIndex(new THREE.BufferAttribute(read(h.t * 3, 1, 3, new (n > 65535 ? Uint32Array : Uint16Array)(h.t * 3), 1), 1)); shapes.set(h.id, { g, lo: h.lo, s: h.s });
  }
  const map = await texture; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // One material for the lot. Each corner carries its own soft shade, roughness and shine, and the picture doubles as the bumps.
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: tint, bumpMap: map, bumpScale: 1.4, clippingPlanes: [scan, cut], clipShadows: true, shadowSide: THREE.BackSide });
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 look; varying vec4 vLook;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLook;').replace('#include <roughnessmap_fragment>', 'float foil = smoothstep(.85, .93, vLook.z), roughnessFactor = mix(vLook.y, .56, foil); // crinkled foil scatters light: a smooth shape in it would look like chrome').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vLook.z, .62, foil);')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb += vLook.w * vec3(.035, .04, .085) * (1. - smoothstep(.03, .2, diffuseColor.g)); // dark cells read blue, as in photographs')
      .replace('#include <aomap_fragment>', 'float shade = smoothstep(-.12, .75, vLook.x); reflectedLight.indirectDiffuse *= shade; reflectedLight.indirectSpecular *= shade; reflectedLight.directDiffuse *= mix(.6, 1., shade);')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n#ifdef DOUBLE_SIDED\nif (!gl_FrontFacing) gl_FragColor = vec4(.275, .291, .319, 1.); // the cutaway shows the hull\'s inner side as plain grey\n#endif');
  };
  return { shapes, mat };
}
// Puts the good shapes on a built station and stops drawing the hand-built ones they replace
export function fitStation(S, { shapes, mat }) {
  const iss = S.def.id === 'iss'; if (iss) clearRooms(S, shapes);
  const hang = (id, to, el, m) => { const p = shapes.get(id); if (!p || !to) return; to.traverse(o => { if (o.userData.solid && !el.covers.includes(o) && !o.userData.keep) retire(o); }); const o = new THREE.Mesh(p.g, mat); o.position.set(...p.lo); o.scale.setScalar(p.s); o.castShadow = o.receiveShadow = true; o.userData.fine = el.d.id; if (m) { const w = new THREE.Group(); w.applyMatrix4(m); w.add(o); to.add(w); } else to.add(o); };
  for (const el of S.els.values()) { const id = el.d.id; if (id === 'arm') { for (const k of ['yaw', 'sh', 'el', 'wr']) hang('arm.' + k, el.g.getObjectByName(k), el); el.g.getObjectByName('base').traverse(o => o.userData.solid && retire(o)); continue; } hang(id, el.g, el); for (const g of el.parts) if (g !== el.g) hang(id + '~', g, el); }
  if (iss) for (const el of S.els.values()) if (shapes.has(el.d.id)) for (const c of el.covers) if (!c.userData.to) retire(c); // NASA's model has the real hatches
  for (const el of S.els.values()) if (el.d.joint) { const [a, b, q] = el.d.joint, g = new B().cyl('truss', a, b, q).mesh(); g.traverse(o => { if (o.isMesh && !o.userData.twin) o.userData.solid = el.d.id; }); g.userData.sleeve = true; el.g.add(g); } // a sleeve where NASA's parts don't quite meet
  const old = S.els.get('p6old'); if (old) hang('p6~', old.g, old, new THREE.Matrix4().makeRotationFromQuaternion(DIR.zen.clone().invert()).multiply(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, -1, -35.4, -1, 0, 0, 0, 0, 0, 0, 1)));
}
// The older stations' new outsides, fetched when one is opened. Until then the hand-built one stands in. Gives back true once it's on
export async function finishHull(S, load, lite) {
  if (!S.def.hull || S.hull) return false; S.hull = true; const id = S.def.id;
  try { const k = await loadStation(load(`tex/hull-${id}${lite ? '-lite' : ''}.webp`), `models/hulls/${id}.bin.gz`); fitStation(S, k); S.fine = k.mat; return true; } catch (e) { S.hull = false; throw e; }
}
// NASA's hatches and rings reach into places where the rooms are, so what lies wholly inside one goes for good. Indoors, so does
// anything with even a corner inside; from outside that would open holes in the end caps
const FACING = { u: [1, 1], d: [1, -1], r: [2, 1], l: [2, -1] }; // a port's direction: which axis, and which way
function clearRooms(S, shapes) {
  const rooms = [], home = d => { let p = d.at || [0, 0, 0], q = d.dir; for (const m of d.moves || []) { p = m[1]; q = m[2] || q; } return new THREE.Matrix4().compose(new THREE.Vector3(...p), q ? DIR[q] : new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); };
  for (const { d } of S.els.values()) if (d.room && !d.room.cupola && !d.t1) rooms.push({ r: d.room, fit: FIT[S.def.id]?.[d.id], inv: home(d).multiply(new THREE.Matrix4().makeTranslation(0, d.room.lift || 0, 0)).invert(), flat: home(d).invert(), far: new THREE.Sphere(new THREE.Vector3(d.room.L / 2, 0, 0), d.room.L / 2 + 2.4).applyMatrix4(home(d)) });
  const p = new THREE.Vector3(), c = [0, 0, 0], inside = ({ r, inv, flat, fit }, indoors) => { // 1 inside, 2 inside but by an end or a port that is shut, where NASA's own cap or hatch may be
    const { x, y, z } = p.applyMatrix4(indoors ? flat : inv); if (r.tube) return +(x > 0 && x < r.L && Math.hypot(y - (indoors ? 0 : r.lean || 0) * x / r.L, z) < .7); const w = r.w + .06, [e0, e1] = r.ends, skin = fit && !indoors && Math.hypot(y, z) > reach(fit, x, y, z) + .02; // never cut the hull itself, except indoors, where the rooms are square (squeeze in rooms.js)
    if (!skin && x > r.a - .06 && x < r.b + .06 && Math.abs(y) < w && Math.abs(z) < w) return !e1 && x > r.b - .5 ? 2 : 1; const e = x < r.a ? e0 : e1; if (!skin && x > -.02 && x < r.L + .02 && Math.hypot(y, z) < e * 1.48) return 1;
    c[1] = y; c[2] = z; const port = (r.ports || []).find(q => { const [k, s] = FACING[q.f], o = c[3 - k], up = c[k] * s; return up > 0 && up < q.d + .02 && (indoors ? Math.hypot(x - q.x, o) / 1.48 : Math.max(Math.abs(x - q.x), Math.abs(o)) - .02) < (q.h || .64); }); return port ? port.shut ? 2 : 1 : 0;
  };
  const parts = []; // NASA's shapes, and the parts still built by hand (Nauka's neck stood up through Zvezda's floor)
  for (const el of S.els.values()) {
    const d = el.d, h = shapes.get(d.id); if (d.id === 'cupola') continue; if (h) { parts.push([h.g, home(d).multiply(new THREE.Matrix4().compose(new THREE.Vector3(...h.lo), new THREE.Quaternion(), new THREE.Vector3().setScalar(h.s)))]); continue; }
    if (!d.build || !d.at || d.t1) continue; el.g.updateMatrixWorld(true); const back = el.g.matrixWorld.clone().invert();
    el.g.traverse(o => { if (o.userData.solid && !o.userData.twin && !el.covers.includes(o)) { o.userData.hand = true; parts.push([o.geometry, home(d).multiply(back.clone().multiply(o.matrixWorld)), true]); } });
  }
  for (const [g, m, hand] of parts) {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const pos = g.attributes.position, box = new THREE.Box3().setFromBufferAttribute(pos).applyMatrix4(m), near = rooms.filter(r => box.intersectsSphere(r.far)); if (!near.length) continue; let out = new Uint8Array(pos.count);
    const v = new THREE.Vector3(), test = (u, indoors) => { for (const r of near) if (r.far.containsPoint(u)) { p.copy(u); const k = inside(r, indoors); if (k) return k; } return 0; }; for (let i = 0; i < pos.count; i++) out[i] = test(v.fromBufferAttribute(pos, i).applyMatrix4(m));
    out = trim(g, m, out, test); const now = g.attributes.position, within = out.map((_, i) => test(v.fromBufferAttribute(now, i).applyMatrix4(m), true)); const a = g.index.array, keep = (test, out) => { const b = new a.constructor(a.length); let n = 0; for (let i = 0; i < a.length; i += 3) if (test(out[a[i]], out[a[i + 1]], out[a[i + 2]])) { b[n++] = a[i]; b[n++] = a[i + 1]; b[n++] = a[i + 2]; } return new THREE.BufferAttribute(b.slice(0, n), 1); };
    g.userData = { outside: hand ? g.index : keep((a, b, c) => (a === 1) + (b === 1) + (c === 1) < 2, out), indoors: keep((a, b, c) => !(a || b || c), within) }; g.setIndex(g.userData.outside);
  }
}
// Long triangles that start outside a room and end inside it are halved until the part inside can go and the rest can stay
function trim(g, m, out, test) {
  const at = Object.entries(g.attributes), n0 = out.length, ix = [], flags = [...out], more = at.map(() => []), P = [], a = g.index.array, mids = new Map();
  const pos = g.attributes.position, point = i => P[i] ||= new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m), raw = (k, i, c) => i < n0 ? at[k][1].getComponent(i, c) : more[k][(i - n0) * at[k][1].itemSize + c];
  const half = (i, j) => { const key = i < j ? i * 1e6 + j : j * 1e6 + i; let q = mids.get(key); if (q === undefined) { q = flags.length; mids.set(key, q); P[q] = point(i).clone().add(point(j)).multiplyScalar(.5); flags.push(test(P[q])); at.forEach(([, t], k) => { for (let c = 0; c < t.itemSize; c++) more[k].push((raw(k, i, c) + raw(k, j, c)) / 2); }); } return q; };
  const split = (i, j, k) => { const f = flags[i], same = (f === 1) === (flags[j] === 1) && (f === 1) === (flags[k] === 1); if (!same) { const e = [[i, j, k], [j, k, i], [k, i, j]].map(t => [point(t[0]).distanceTo(point(t[1])), t]).sort((x, y) => y[0] - x[0])[0]; if (e[0] > .07) { const [u, v, w] = e[1], q = half(u, v); split(u, q, w); split(q, v, w); return; } } ix.push(i, j, k); };
  for (let i = 0; i < a.length; i += 3) split(a[i], a[i + 1], a[i + 2]); const n = flags.length; if (n === n0) return out;
  at.forEach(([name, t], k) => { const b = new THREE.BufferAttribute(new t.array.constructor(n * t.itemSize), t.itemSize, t.normalized); for (let i = 0; i < n; i++) for (let c = 0; c < t.itemSize; c++) b.setComponent(i, c, raw(k, i, c)); g.setAttribute(name, b); });
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); return Uint8Array.from(flags);
}
// Indoors: the rooms are clear, and the Cupola shows only its hand-built frame because you look out through the glass
export const goIndoors = (S, inside) => { const el = S.els.get('cupola'); S.g.traverse(o => { const k = (o.userData.fine || o.userData.hand) && o.geometry.userData; if (k?.outside) o.geometry.setIndex(inside ? k.indoors : k.outside); }); el?.g.traverse(o => { if (o.userData.fine) o.visible = !inside; else if (o.userData.solid && !el.covers.includes(o)) o.layers.set(inside ? 0 : HAND); }); };
export const isDrawn = o => o.userData.fine || (o.userData.solid && (o.layers.isEnabled(0) || o.layers.isEnabled(CUT_AWAY)));
