// The crew. Nobody here is a real astronaut: the faces are made up. The good figures come from .github/low-orbit/crew.py, one file
// a station, fetched the first time you look inside. Until then the simple ones built below from soft shapes stand in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matcap } from './textures.js';
import { V, M, cut } from './parts.js';

let inMat; const mat = () => inMat ||= new THREE.MeshMatcapMaterial({ matcap: matcap(), vertexColors: true });
const col = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const limb = (r0, r1, L, c, seg = 14) => { const p = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI / 2; p.push(new THREE.Vector2(Math.cos(a) * r1, -L + Math.sin(a) * r1)); } for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(.0001, Math.cos(a) * r0), Math.sin(a) * r0)); } return col(new THREE.LatheGeometry(p, seg), c); };
const ball = (r, c, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0) => col(new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).translate(x, y, z), c);
const box = (a, b, d, c, x = 0, y = 0, z = 0) => col(new THREE.BoxGeometry(a, b, d).translate(x, y, z), c);

/* ---------- the good figures ---------- */
let art; const files = new Map();
const skin = load => art ||= load('models/crew/people.webp?v=3').then(map => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.needsUpdate = true; return new THREE.MeshMatcapMaterial({ matcap: matcap(), map, vertexColors: true, alphaTest: .4, alphaToCoverage: true, side: THREE.DoubleSide }); });
async function unpack(id) {
  const res = await fetch(`models/crew/${id}.bin.gz?v=3`); if (!res.ok || !self.DecompressionStream) throw new Error('no crew model');
  const raw = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), size = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, size))), out = {};
  let at = 4 + size; // saved as steps from the point before, low bytes first, like the station
  const read = (n, cols, bytes, put) => { const a = new Uint8Array(raw, at, n * cols * bytes), max = 2 ** (bytes * 8) - 1; for (let c = 0; c < cols; c++) for (let i = 0, v = 0, k = c * n; i < n; i++, k++) { v = v + a[k] + (bytes > 1 ? a[k + n * cols] << 8 : 0) & max; put(i, c, v); } at += a.length; };
  const lin = Uint16Array.from({ length: 256 }, (_, i) => { const x = i / 255; return 65535 * (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); });
  for (const [name, h] of Object.entries(head)) {
    const n = h.n, g = new THREE.BufferGeometry(), F = (k, a, w, norm) => (g.setAttribute(k, new THREE.BufferAttribute(a, w, norm)), a), p = F('position', new Float32Array(n * 3), 3), nr = F('normal', new Int8Array(n * 4), 4, true), uv = F('uv', new Uint16Array(n * 2), 2, true), c = F('color', new Uint16Array(n * 4), 4, true);
    read(n, 3, 2, (i, k, v) => { p[i * 3 + k] = h.lo[k] + v / 65535 * h.size[k]; }); read(n, 3, 1, (i, k, v) => { nr[i * 4 + k] = v - 128; }); read(n, 2, 2, (i, k, v) => { uv[i * 2 + k] = v; }); read(n, 3, 1, (i, k, v) => { c[i * 4 + k] = lin[v]; c[i * 4 + 3] = 65535; });
    if (h.j) { const b = F('skinIndex', new Uint8Array(n * 4), 4), w = F('skinWeight', new Uint8Array(n * 4), 4, true); read(n, 3, 1, (i, k, v) => { if (k < 2) b[i * 4 + k] = v; else { w[i * 4] = v; w[i * 4 + 1] = 255 - v; } }); }
    const t = new Uint16Array(h.t * 3); read(t.length, 1, 2, (i, k, v) => { t[i] = v; }); g.setIndex(new THREE.BufferAttribute(t, 1)); out[name] = { g, j: h.j };
  }
  return out;
}
const UP = [-1, 0, 1, 1, 3, 1, 5, 0, 7, 0, 9]; // each joint's parent: hips, back, head, then upper and lower arms and legs, left first
function figure({ g, j }, m) {
  const bones = j.map(() => new THREE.Bone()); bones.forEach((b, i) => { const u = UP[i]; b.position.set(...j[i].map((v, k) => v - (u < 0 ? 0 : j[u][k]))); if (u >= 0) bones[u].add(b); });
  const o = new THREE.SkinnedMesh(g, m); o.add(bones[0]); o.bind(new THREE.Skeleton(bones)); const [, sp, hd, a, b, c, d, e, f, h, k] = bones;
  const r = new THREE.Group(); r.add(o); r.userData = { sp, hd, A: [[a, b], [c, d]], G: [[e, f], [h, k]], good: 1 }; return r;
}
// Swaps a built station's stand-ins for the good figures, which the file holds in the order the station lists its people. `load` is main.js's picture loader.
export async function dressCrew(S, load) {
  const id = S.def.id; if (files.has(id)) return files.get(id);
  const job = Promise.all([unpack(id), skin(load)]).then(([all, m]) => { Object.values(all).forEach((f, i) => { const g = S.people[i], o = figure(f, m); g.remove(...g.children); g.add(o); g.userData.fig = o; }); }); files.set(id, job); return job;
}

// The same for a spacesuit made with suit() and bake() below. .github/low-orbit/suits.py makes the good ones.
let cloth; // the suit's own material, plus the picture that holds the flags and patches
const marked = (m, load) => cloth ||= load('models/crew/marks.webp?v=2').then(map => { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.needsUpdate = true; const c = m.clone(); c.map = map; c.clippingPlanes = m.clippingPlanes; return c; });
export async function dressSuit(o, name, load) {
  const id = 'suit-' + name; if (!files.has(id)) files.set(id, unpack(id)); const [{ suit, visor }, skin] = await Promise.all([files.get(id), marked(o.children[0].material, load)]);
  [suit, visor].forEach((k, i) => { o.children[i].geometry.dispose(); o.children[i].geometry = k.g; }); o.children[0].material = skin;
}

// A little life: they breathe, sway, and look over when you float up to them.
const seen = new THREE.Vector3(); let turned;
export function idle(g, t, dt, eye) {
  const { fig, ph, p } = g.userData, u = fig.userData; if (!u.good) return; const { sp, hd, A, G } = u, near = eye && p.pose !== 'sleep';
  let yaw = Math.sin(t * .23 + ph) * .16, nod = Math.sin(t * .37 + ph) * .04; if (p.pose === 'sleep') yaw = 0;
  if (near) { seen.copy(eye); g.worldToLocal(seen).sub(turned ||= new THREE.Vector3(0, .7, 0)); const d = seen.length(), a = Math.atan2(seen.x, seen.z); if (d < 3 && Math.abs(a) < 1.5) { yaw = Math.max(-.95, Math.min(.95, a)); nod = Math.max(-.35, Math.min(.35, -Math.asin(seen.y / d))); } }
  const k = 1 - Math.exp(-dt * 2.6); hd.rotation.y += (yaw - hd.rotation.y) * k; hd.rotation.x += (nod - hd.rotation.x) * k; if (p.run) return;
  sp.rotation.x = Math.sin(t * .9 + ph) * .012; A.forEach(([a, b], i) => { a.rotation.x = Math.sin(t * .5 + ph + i * 2) * .035; b.rotation.x = Math.sin(t * .7 + ph + i) * .04; }); if (p.pose !== 'sleep') G.forEach(([a, b], i) => { a.rotation.x = Math.sin(t * .33 + ph + i * 2.4) * .05; b.rotation.x = Math.sin(t * .29 + ph + i * 2) * .05; });
}

// People face +z, head toward +y. Pose angles are in radians.
export const POSE = {
  float: { sp: .18, hd: -.1, sh: [-.95, -.8], ab: [.35, .4], el: [-.9, -1.1], hp: [-.75, -.6], kn: [.95, .8] },
  type: { sp: .12, hd: .2, sh: [-1, -.95], ab: [.12, .12], el: [-.85, -.9], hp: [-.7, -.9], kn: [1, 1.1] },
  reach: { sp: .05, hd: -.15, sh: [-1.9, -.7], ab: [.25, .3], el: [-.35, -1.2], hp: [-.4, -.7], kn: [.6, 1] },
  gaze: { sp: .1, hd: .05, sh: [-1.15, -1.25], ab: [.75, .7], el: [-.6, -.5], hp: [-.35, -.5], kn: [.7, .9] },
  sip: { sp: .1, hd: -.12, sh: [-1.1, -.75], ab: [-.15, .3], el: [-1.75, -.9], hp: [-1, -.95], kn: [1.2, 1.1] },
  sleep: { sp: .05, hd: .12, sh: [-1.1, -1.05], ab: [.15, .15], el: [-1, -.9], hp: [-.1, -.12], kn: [.2, .2] },
  run: { sp: .16, hd: 0, sh: [-.6, .4], ab: [.12, .12], el: [-1.5, -1.5], hp: [-.8, .4], kn: [.5, .9] },
  eva: { sp: .06, hd: 0, sh: [-1.05, -1.25], ab: [.4, .35], el: [-.65, -.5], hp: [-.45, -.3], kn: [.65, .55] },
  wave: { sp: .04, hd: 0, sh: [-2.6, -.6], ab: [.45, .5], el: [-.35, -.7], hp: [-.3, -.2], kn: [.45, .3] },
};
export function person(poseName = 'float', look = {}) {
  const L = { top: '#c33f2e', leg: '#6c6250', skin: '#c98d63', hair: '#2b1c14', sock: '#e7e5df', long: false, hat: null, bag: null, stripe: null, ...look };
  const N = (p, x, y, z) => { const g = new THREE.Object3D(); g.position.set(x, y, z); p.add(g); return g; };
  const put = (n, ...g) => { for (const k of g) n.add(new THREE.Mesh(k)); return n; };
  const root = new THREE.Object3D(), hips = N(root, 0, 0, 0), sp = N(hips, 0, .08, 0);
  const lathe = (pts, c, sx, sz, k = 1) => col(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * k, y)), 26).scale(sx, 1, sz), c), W = L.bulk || 1;
  put(hips, lathe([[.001, -.15], [.09, -.14], [.15, -.07], [.162, .02], [.152, .1], [.001, .11]], L.leg, 1.06, .74), lathe([[.156, .075], [.16, .08], [.16, .105], [.156, .11]], '#3b352b', 1.06, .75));
  put(sp, lathe([[.001, -.03], [.148, -.03], [.152, .06], [.158, .16], [.176, .28], [.186, .37], [.176, .44], [.135, .5], [.07, .535], [.001, .54]], L.top, 1.12, .72, W), lathe([[.05, .5], [.052, .6], [.05, .66]], L.skin, 1, 1), lathe([[.062, .515], [.066, .53], [.062, .55]], L.long ? L.top : '#efece4', 1.05, 1));
  if (L.stripe) put(sp, box(.44, .05, .285, L.stripe, 0, .33, 0));
  put(sp, box(.07, .045, .02, '#f2efe6', .085, .37, .128 * W));
  const hd = N(sp, 0, .625, .02);
  put(hd, ball(.112, L.skin, .88, 1.12, 1, 0, .08, 0), ball(.018, L.skin, 1, 1, 1.5, 0, .07, .112), ball(.026, L.skin, .5, 1, 1, .1, .075, 0), ball(.026, L.skin, .5, 1, 1, -.1, .075, 0), ball(.012, '#201713', 1, 1, .6, .038, .095, .1), ball(.012, '#201713', 1, 1, .6, -.038, .095, .1));
  if (L.hat) put(hd, ball(.135, L.hat, 1, .85, 1.02, 0, .16, -.01), col(new THREE.TorusGeometry(.118, .042, 10, 20).rotateX(Math.PI / 2).translate(0, .15, 0), L.hatTrim || L.hat), ball(.055, L.hatTrim || L.hat, .5, 1.2, .9, .115, .06, 0), ball(.055, L.hatTrim || L.hat, .5, 1.2, .9, -.115, .06, 0));
  else { put(hd, ball(.119, L.hair, .92, 1.02, 1, 0, .11, -.018)); if (L.pony) put(hd, ball(.06, L.hair, .8, .8, 1.6, 0, .2, -.15), ball(.075, L.hair, .8, .7, 1.7, .03, .27, -.24)); }
  const P = POSE[poseName], A = [], G = [];
  [1, -1].forEach((s, i) => {
    const sh = N(sp, s * .2, .46, 0), el = N(sh, 0, -.27, 0), sl = L.long ? L.top : L.skin;
    put(sh, limb(.068, .055, .27, sl), limb(.079 * W, .066 * W, .12, L.top)); put(el, limb(.052, .036, .24, sl), ball(.046, L.glove || L.skin, .75, 1.35, .95, 0, -.3, .005));
    sh.rotation.set(P.sh[i], 0, s * P.ab[i], 'ZXY'); el.rotation.x = P.el[i]; A.push([sh, el]);
    const hp = N(hips, s * .095, -.03, 0), kn = N(hp, 0, -.43, 0);
    put(hp, limb(.093, .066, .43, L.leg)); put(kn, limb(.066, .044, .4, L.long || L.pants ? L.leg : L.leg), ball(.056, L.sock, .85, .7, 1.9, 0, -.44, .045));
    hp.rotation.set(P.hp[i], 0, s * .1); kn.rotation.x = P.kn[i]; G.push([hp, kn]);
  });
  sp.rotation.x = P.sp; hd.rotation.x = P.hd;
  if (L.bag) put(hips, col(new THREE.CapsuleGeometry(.28, 1.4, 8, 20).scale(1, 1, .9).translate(0, -.32, .02), L.bag));
  if (L.prop === 'laptop') put(sp, box(.34, .02, .24, '#25282c', 0, .2, .52), box(.34, .22, .02, '#3d74a8', 0, .32, .64));
  if (L.prop === 'pouch') put(A[0][1], box(.1, .17, .05, '#dfe3e6', 0, -.34, .08), box(.015, .1, .015, '#e0562a', 0, -.22, .09));
  if (L.prop === 'guitar') { put(sp, ball(.2, '#a8662b', 1, 1, .32, -.05, .02, .22), ball(.15, '#a8662b', 1, 1, .32, .15, .12, .22), box(.62, .045, .03, '#4a2c16', .5, .3, .24).rotateZ(0)); }
  root.userData = { sp, hd, A, G };
  return root;
}
export function suit(poseName = 'eva', { stripe = '#c5281c', kind = 'emu' } = {}) {
  const w = kind === 'emu' ? '#eeece6' : kind === 'orlan' ? '#e4e3da' : '#efeeea', g = '#7b7f84', P = POSE[poseName];
  const N = (p, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); p.add(o); return o; }, put = (n, ...a) => { for (const k of a) n.add(new THREE.Mesh(k)); };
  const root = new THREE.Object3D(), sp = N(root, 0, .1, 0);
  put(root, ball(.23, w, 1.02, .85, .9), box(.46, .06, .36, g, 0, .1, 0));
  put(sp, ball(.27, w, 1.02, 1.1, .86, 0, .28, 0), box(.5, .78, .26, w, 0, .4, -.3), box(.4, .1, .28, g, 0, .84, -.3), box(.32, .2, .12, '#d8d6cf', 0, .3, .24), box(.24, .05, .02, '#2f3338', 0, .34, .31));
  const hd = N(sp, 0, .66, .02); put(hd, ball(.185, w, 1, 1.02, 1, 0, .02, -.02), box(.07, .07, .1, g, .2, .1, .04), box(.07, .07, .1, g, -.2, .1, .04));
  const vis = new THREE.Mesh(new THREE.SphereGeometry(.172, 22, 16, 0, Math.PI * 2, 0, 1.15).rotateX(Math.PI / 2).translate(0, .02, .03)); vis.userData.visor = 1; hd.add(vis);
  const A = [];
  [1, -1].forEach((s, i) => {
    const sh = N(sp, s * .3, .46, 0), el = N(sh, 0, -.3, 0); put(sh, limb(.12, .1, .3, w)); if (stripe) put(sh, col(new THREE.CylinderGeometry(.112, .108, .05, 16).translate(0, -.16, 0), stripe));
    put(el, limb(.1, .08, .26, w), ball(.085, '#d5d3cb', .85, 1.2, 1, 0, -.35, 0), col(new THREE.CylinderGeometry(.088, .088, .04, 14).translate(0, -.26, 0), g)); sh.rotation.set(P.sh[i], 0, s * P.ab[i], 'ZXY'); el.rotation.x = P.el[i]; A.push([sh, el]);
    const hp = N(root, s * .13, -.08, 0), kn = N(hp, 0, -.42, 0); put(hp, limb(.14, .115, .42, w)); if (stripe) put(hp, col(new THREE.CylinderGeometry(.134, .128, .055, 16).translate(0, -.22, 0), stripe));
    put(kn, limb(.115, .095, .36, w), ball(.1, '#d5d3cb', .9, .8, 1.6, 0, -.45, .05)); hp.rotation.set(P.hp[i], 0, s * .09); kn.rotation.x = P.kn[i];
  });
  sp.rotation.x = P.sp; root.userData = { sp, hd, A };
  return root;
}
// Freeze a posed figure into one or two meshes.
export function bake(root, outside = false) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), a = [], v = [];
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); if (!g.index) { const n = g.attributes.position.count; g.setIndex([...Array(n).keys()]); } (o.userData.visor ? v : a).push(g); });
  const out = new THREE.Group(), m = new THREE.Mesh(mergeGeometries(a, false), outside ? M.suit : mat()); m.castShadow = m.receiveShadow = outside; out.add(m);
  if (v.length) { const k = new THREE.Mesh(mergeGeometries(v, false), M.visor); out.add(k); }
  return out;
}
// Keep the joints live (used for the runner and the wave).
export function live(root, outside = false) { root.traverse(o => { if (o.isMesh) { o.material = o.userData.visor ? M.visor : outside ? M.suit : mat(); o.castShadow = outside; } }); return root; }
