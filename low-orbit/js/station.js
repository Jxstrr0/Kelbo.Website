// NASA's own model of the station, prepared by .github/low-orbit/station.py. It arrives after the page is up. Until then, and if it
// never comes, the hand-built shapes in iss.js stand in. They also stay on, unseen, for taps, X-ray and the cutaway's inner walls.
import * as THREE from 'three';
import { scan, cut, DIR } from './parts.js';

const HAND = 1; // the layer nothing draws: hand-built shapes that a better one has replaced
export async function loadStation(texture) {
  const res = await fetch('models/station.bin.gz'); if (!res.ok || !self.DecompressionStream) throw new Error('no station model');
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), size = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size)));
  let at = 4 + size; // every column is saved as steps from the point before, low bytes first
  const read = (n, cols, bytes, out, wide, shift = 0) => { const a = new Uint8Array(raw, at, n * cols * bytes), max = 2 ** (bytes * 8) - 1; for (let c = 0; c < cols; c++) for (let i = 0, v = 0, k = c * n; i < n; i++, k++) { let d = 0; for (let b = 0; b < bytes; b++) d |= a[k + b * n * cols] << (8 * b); v = (v + d) & max; out[i * wide + c] = v - shift; } at += a.length; return out; };
  const shapes = new Map(); for (const h of head) {
    const g = new THREE.BufferGeometry(), n = h.v, put = (name, arr, w, norm = true) => g.setAttribute(name, new THREE.BufferAttribute(arr, w, norm)), look = new Uint8Array(n * 4);
    if (h.id.endsWith('~')) for (let i = 3; i < look.length; i += 4) look[i] = 255; // solar wings
    put('position', read(n, 3, 2, new Uint16Array(n * 4), 4), 4); put('normal', read(n, 3, 1, new Int8Array(n * 4), 4, 128), 4); put('uv', read(n, 2, 2, new Uint16Array(n * 2), 2), 2); put('look', read(n, 3, 1, look, 4), 4);
    g.setIndex(new THREE.BufferAttribute(read(h.t * 3, 1, 3, new (n > 65535 ? Uint32Array : Uint16Array)(h.t * 3), 1), 1)); shapes.set(h.id, { g, lo: h.lo, s: h.s });
  }
  const map = await texture; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // One material for the lot. Each corner carries its own soft shade, roughness and shine, and the picture doubles as the bumps.
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.4, clippingPlanes: [scan, cut], clipShadows: true });
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 look; varying vec4 vLook;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vLook;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vLook.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.z;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb += vLook.w * vec3(.035, .04, .085) * (1. - smoothstep(.03, .2, diffuseColor.g)); // dark cells read blue, as in photographs')
      .replace('#include <aomap_fragment>', 'float shade = smoothstep(-.12, .75, vLook.x); reflectedLight.indirectDiffuse *= shade; reflectedLight.indirectSpecular *= shade; reflectedLight.directDiffuse *= mix(.6, 1., shade);');
  };
  return { shapes, mat };
}
// Puts the good shapes on a built station and stops drawing the hand-built ones they replace
export function fitStation(S, { shapes, mat }) {
  clearRooms(S, shapes);
  const hang = (id, to, el, m) => { const p = shapes.get(id); if (!p || !to) return; to.traverse(o => { if (o.userData.solid && !el.covers.includes(o) && !o.userData.keep) o.layers.set(HAND); }); const o = new THREE.Mesh(p.g, mat); o.position.set(...p.lo); o.scale.setScalar(p.s); o.castShadow = o.receiveShadow = true; o.userData.fine = el.d.id; if (m) { const w = new THREE.Group(); w.applyMatrix4(m); w.add(o); to.add(w); } else to.add(o); };
  for (const el of S.els.values()) { const id = el.d.id; if (id === 'arm') { for (const k of ['yaw', 'sh', 'el', 'wr']) hang('arm.' + k, el.g.getObjectByName(k), el); el.g.getObjectByName('base').traverse(o => o.userData.solid && o.layers.set(HAND)); continue; } hang(id, el.g, el); for (const g of el.parts) if (g !== el.g) hang(id + '~', g, el); }
  for (const el of S.els.values()) if (shapes.has(el.d.id)) for (const c of el.covers) if (!c.userData.to) c.layers.set(HAND); // NASA's model has the real hatches
  const old = S.els.get('p6old'); if (old) hang('p6~', old.g, old, new THREE.Matrix4().makeRotationFromQuaternion(DIR.zen.clone().invert()).multiply(new THREE.Matrix4().set(0, 1, 0, 0, 0, 0, -1, -35.4, -1, 0, 0, 0, 0, 0, 0, 1)));
}
// NASA's hatches and rings reach into places where the rooms are, so what lies wholly inside one goes for good. Indoors, so does
// anything with even a corner inside; from outside that would open holes in the end caps
const FACING = { u: [1, 1], d: [1, -1], r: [2, 1], l: [2, -1] }; // a port's direction: which axis, and which way
function clearRooms(S, shapes) {
  const rooms = [], home = d => { let p = d.at || [0, 0, 0], q = d.dir; for (const m of d.moves || []) { p = m[1]; q = m[2] || q; } return new THREE.Matrix4().compose(new THREE.Vector3(...p), q ? DIR[q] : new THREE.Quaternion(), new THREE.Vector3(1, 1, 1)); };
  for (const { d } of S.els.values()) if (d.room && !d.room.cupola && !d.t1) rooms.push({ r: d.room, inv: home(d).invert(), far: new THREE.Sphere(new THREE.Vector3(d.room.L / 2, 0, 0), d.room.L / 2 + 2.4).applyMatrix4(home(d)) });
  const p = new THREE.Vector3(), c = [0, 0, 0], inside = ({ r, inv }) => { // 1 inside, 2 inside but by an end or a port that is shut, where NASA's own cap or hatch may be
    const { x, y, z } = p.applyMatrix4(inv); if (r.tube) return +(x > 0 && x < r.L && Math.hypot(y, z) < .7); const w = r.w + .06, [e0, e1] = r.ends;
    if (x > r.a - .06 && x < r.b + .06 && Math.abs(y) < w && Math.abs(z) < w) return !e1 && x > r.b - .5 ? 2 : 1; const e = x < r.a ? e0 : e1; if (x > -.02 && x < r.L + .02 && Math.hypot(y, z) < e * 1.48) return 1;
    c[1] = y; c[2] = z; const port = (r.ports || []).find(q => { const [k, s] = FACING[q.f], o = c[3 - k], up = c[k] * s; return up > 0 && up < q.d + .02 && Math.hypot(x - q.x, o) < (q.h || .64) * 1.48; }); return port ? port.shut ? 2 : 1 : 0;
  };
  for (const { d } of S.els.values()) {
    const h = shapes.get(d.id); if (!h || d.id === 'cupola') continue; const m = home(d).multiply(new THREE.Matrix4().compose(new THREE.Vector3(...h.lo), new THREE.Quaternion(), new THREE.Vector3().setScalar(h.s)));
    const pos = h.g.attributes.position, out = new Uint8Array(pos.count), box = new THREE.Box3().setFromBufferAttribute(pos).applyMatrix4(m), near = rooms.filter(r => box.intersectsSphere(r.far)); if (!near.length) continue;
    const v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); for (const r of near) if (r.far.containsPoint(v) && (p.copy(v), out[i] = inside(r))) break; }
    const a = h.g.index.array, keep = test => { const b = new a.constructor(a.length); let n = 0; for (let i = 0; i < a.length; i += 3) if (test(out[a[i]], out[a[i + 1]], out[a[i + 2]])) { b[n++] = a[i]; b[n++] = a[i + 1]; b[n++] = a[i + 2]; } return new THREE.BufferAttribute(b.slice(0, n), 1); };
    h.g.userData = { outside: keep((a, b, c) => a !== 1 || b !== 1 || c !== 1), indoors: keep((a, b, c) => !(a || b || c)) }; h.g.setIndex(h.g.userData.outside);
  }
}
// Indoors: the rooms are clear, and the Cupola shows only its hand-built frame because you look out through the glass
export const goIndoors = (S, inside) => { const el = S.els.get('cupola'); S.g.traverse(o => { const k = o.userData.fine && o.geometry.userData; if (k?.outside) o.geometry.setIndex(inside ? k.indoors : k.outside); }); el.g.traverse(o => { if (o.userData.fine) o.visible = !inside; else if (o.userData.solid && !el.covers.includes(o)) o.layers.set(inside ? 0 : HAND); }); };
export const isDrawn = o => o.userData.fine || (o.userData.solid && o.layers.isEnabled(0));
