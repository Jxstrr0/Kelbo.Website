// The rooms of the ISS, each laid out like the real one. The racks, walls, floors and lights are two sheets of pictures modelled and lit
// in Blender (.github/low-orbit/rooms.py); the things that stick out into the room are built here, with a tile from the same sheet.
import * as THREE from 'three';
import { Room, lerp } from './rooms.js?v=3';
import { rnd } from './textures.js';
import { V, cut } from './parts.js';
import { STEP, tuck } from './fit.js';
import { WALL, porthole } from './windows.js';

// What is on each picture, in order, 1 m by 2 m each. The first holds eight tiles for loose things
const EXPRESS = 1, FABRIC = 2, AVIONICS = 3, WORK = 4, FREEZER = 5, NETS = 6, CEILING = 7, FLOOR = 8, SOFT = 9, WATER = 10, JEM = 11, SLEEP = 12, SCIENCE = 13;
const PANELS = 1, CONTROL = 2, WALLS = 3, CREAM = 4, BAGS = 5, FANS = 6, OLIVE = 7, CABIN = 8, CABLES = 9;
const KIT = { us: { cols: 8, beams: 14, bulk: 15, file: 'rooms-us' }, ru: { cols: 6, beams: 10, bulk: 11, file: 'rooms-ru' } };
const PAINT = 0, METAL = 1, BAG = 2, QUILT = 3, SCREEN = 4, KEYS = 5, RIBS = 6, PAPER = 7;
// l r u d: what stands along the left wall, the right one, the ceiling and the floor, from the near end. A longer room starts over
const US = { kit: 'us', rail: '#2f6fc0', door: '#e9ebea', wall: '#ffffff', way: FABRIC, laptops: .3, bags: .25 };
const RU = { kit: 'ru', rail: '#dcae34', door: '#b9b69f', wall: '#fff8e4', way: WALLS, laptops: .15, bags: .3 };
const LOOK = {
  unity: { ...US, wall: '#fffaf0', l: [NETS, FABRIC, SOFT, FABRIC], r: [WORK, FABRIC, SOFT, NETS], u: [CEILING, FABRIC, CEILING, CEILING], d: [FLOOR, SOFT, FLOOR, FLOOR] },
  pma1: { ...US, wall: '#c9ccce', l: [NETS], r: [SOFT], u: [FABRIC], d: [NETS] },
  destiny: { ...US, end: '#a8c2ea', l: [EXPRESS, AVIONICS, SCIENCE, WORK, EXPRESS, FREEZER, AVIONICS, EXPRESS], r: [WORK, EXPRESS, FREEZER, SCIENCE, AVIONICS, EXPRESS, WORK, NETS], u: [CEILING, AVIONICS, CEILING, CEILING, SOFT, CEILING, CEILING, FABRIC], d: [FLOOR, FLOOR, EXPRESS, FLOOR, AVIONICS, FLOOR, FLOOR], laptops: .4 },
  quest: { ...US, l: [NETS, FABRIC, SOFT], r: [AVIONICS, NETS, FABRIC], u: [CEILING, NETS, CEILING], d: [FLOOR, SOFT, FLOOR], bags: .5 },
  harmony: { ...US, wall: '#fffaf0', l: [FABRIC, SLEEP, SOFT, FABRIC, WORK, FABRIC], r: [WORK, SLEEP, FABRIC, SOFT, FABRIC, AVIONICS], u: [CEILING, SLEEP, CEILING, CEILING], d: [FLOOR, SLEEP, FLOOR, FLOOR] },
  columbus: { ...US, l: [SCIENCE, EXPRESS, AVIONICS, SOFT, EXPRESS, FABRIC], r: [EXPRESS, WORK, SCIENCE, FABRIC, AVIONICS, NETS], u: [CEILING, SOFT, CEILING, CEILING, SOFT, CEILING], d: [FLOOR, SOFT, FLOOR, FLOOR], laptops: .4 },
  jlp: { ...US, wall: '#f8fbff', l: [SOFT, NETS, SOFT], r: [NETS, SOFT, JEM], u: [CEILING, SOFT, CEILING], d: [SOFT, NETS, SOFT], bags: .6, laptops: 0 },
  kibo: { ...US, wall: '#fbfdff', way: JEM, l: [JEM, EXPRESS, JEM, FREEZER, JEM, WORK, JEM, AVIONICS, JEM], r: [JEM, JEM, SCIENCE, JEM, EXPRESS, JEM, JEM, WORK, JEM], u: [CEILING, JEM, CEILING, SOFT], d: [JEM, FLOOR, JEM, FLOOR], laptops: .28, bags: .15 },
  node3: { ...US, l: [WATER, AVIONICS, WATER, FABRIC, WORK, WATER], r: [WATER, WORK, SOFT, AVIONICS, FABRIC, WATER], u: [CEILING, NETS, CEILING, CEILING], d: [FLOOR, FLOOR, FLOOR, SOFT] },
  cupola: { ...US }, leonardo: { ...US, wall: '#fffaf2', l: [SOFT, NETS, SOFT, SOFT, NETS, FABRIC], r: [NETS, SOFT, FABRIC, NETS, SOFT, NETS], u: [CEILING, SOFT, CEILING], d: [NETS, SOFT, FLOOR, SOFT], bags: .9, laptops: 0 },
  beam: { ...US, wall: '#f2efe6', l: [FABRIC, NETS, SOFT], r: [NETS, FABRIC, NETS], u: [FABRIC, SOFT, FABRIC], d: [SOFT, FABRIC, NETS], bags: .8, laptops: 0, dim: 1 },
  zarya: { ...RU, wall: '#fffcf0', end: '#cfe0bd', l: [CREAM, BAGS, CREAM, CREAM, PANELS, CREAM, BAGS], r: [CREAM, CREAM, BAGS, CREAM, CREAM, CABLES, CREAM], u: [FANS, CREAM, CREAM], d: [OLIVE, CREAM, BAGS, OLIVE], bags: .6 },
  zvezda: { ...RU, l: [PANELS, CABLES, CONTROL, CONTROL, PANELS, WALLS, PANELS, WALLS, PANELS, CABIN, WALLS, PANELS], r: [CABLES, PANELS, CONTROL, PANELS, WALLS, PANELS, WALLS, PANELS, PANELS, CABIN, WALLS, CABLES], u: [FANS, PANELS, FANS], d: [OLIVE], end: '#d5dcae', laptops: .3 },
  poisk: { ...RU, l: [BAGS, WALLS, CABLES], r: [CABLES, WALLS, BAGS], u: [FANS, PANELS], d: [OLIVE] },
  rassvet: { ...RU, l: [PANELS, BAGS, WALLS, CABLES], r: [BAGS, PANELS, CABLES, BAGS], u: [FANS, BAGS], d: [OLIVE, BAGS], bags: .6 },
  nauka: { ...RU, wall: '#f3f6ff', rail: '#e3b63a', l: [CREAM, CONTROL, CREAM, CABLES, CREAM, CABIN, CREAM], r: [CREAM, CREAM, CABLES, CREAM, CONTROL, CREAM, BAGS], u: [FANS, CREAM], d: [CREAM, OLIVE, CREAM], laptops: .4 },
  prichal: { ...RU, wall: '#fbf8ee', l: [PANELS, WALLS], r: [WALLS, PANELS], u: [FANS, PANELS], d: [PANELS, OLIVE] },
};

/* ---------- the two sheets, fetched the first time you look indoors ---------- */
const mats = {}, got = {}; const grey = new THREE.DataTexture(new Uint8Array([176, 178, 176, 255]), 1, 1); grey.colorSpace = THREE.SRGBColorSpace; grey.needsUpdate = true;
const matOf = k => mats[k] ||= new THREE.MeshBasicMaterial({ map: grey, vertexColors: true, clippingPlanes: [cut] });
let grain = 1; export const roomGrain = n => { grain = n; };
export function furnish({ light = false, small = false } = {}) { // light: half-size pictures for Saver. small: a phone, which gets them three quarters size
  const size = light ? 'half' : small ? 'mid' : 'full';
  return Promise.all(Object.keys(KIT).map(k => got[k + size] ||= (async () => {
    const r = await fetch(new URL(`../tex/${KIT[k].file}${light ? '-half' : ''}.webp`, import.meta.url)); if (!r.ok) throw new Error(`${KIT[k].file}: ${r.status}`); const img = await createImageBitmap(await r.blob()), s = size === 'mid' ? .75 : 1, c = document.createElement('canvas'); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); img.close();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = grain; t.onUpdate = () => { c.width = c.height = 0; t.onUpdate = null; }; if (!got[k + size]) return t.dispose(); const old = matOf(k).map; mats[k].map = t; if (old !== grey) old.dispose(); for (const q in got) if (q.startsWith(k) && q !== k + size) delete got[q];
  })().catch(e => { delete got[k + size]; console.warn('Low Orbit: a room picture didn’t load', e); })));
}

// Hands the pictures back when you leave for another station
export function unfurnish() { for (const k in mats) if (mats[k].map !== grey) { mats[k].map.dispose(); mats[k].map = grey; } for (const q in got) delete got[q]; }

const BEAM = .19, PAD = .0025;
class Module extends Room {
  constructor(id, o) { super({ seed: Object.keys(LOOK).indexOf(id) + 3, ...o, look: LOOK[id] }); }
  get kit() { return KIT[this.o.look.kit]; }
  mat() { return matOf(this.o.look.kit); }
  cell(k) { const n = this.kit.cols, u = k % n / n, v = k < n ? .5 : 0; return [u + PAD / 2, v + PAD, u + 1 / n - PAD / 2, v + .5 - PAD]; }
  tile(i) { const [a, b, c, d] = this.cell(0), x = i % 2, y = 3 - (i >> 1), q = .03; return [lerp(a, c, (x + q) / 2), lerp(b, d, (y + q) / 4), lerp(a, c, (x + 1 - q) / 2), lerp(b, d, (y + 1 - q) / 4)]; }
  plain() { const [a, b, c, d] = this.tile(PAINT); return [(a + c) / 2, (b + d) / 2]; }
  prop(geo, tint, glow, tile) { // with a tile, each side of the thing gets the whole of it
    const uv = geo.attributes.uv; super.prop(geo, tint, glow); if (tile === undefined) return; const g = this.geos[this.geos.length - 1].attributes.uv, [a, b, c, d] = this.tile(tile); for (let i = 0; i < g.count; i++) g.setXY(i, lerp(a, c, Math.min(1, Math.max(0, uv.getX(i)))), lerp(b, d, Math.min(1, Math.max(0, uv.getY(i)))));
  }
  bx(x, y, z, a, b, c, tint, glow, tile) { this.prop(new THREE.BoxGeometry(a, b, c, a > STEP ? this.steps(x - a / 2, x + a / 2) : 1).translate(x, y, z), tint, glow, tile); }
  // A flat wall with a hole, from the half picture of an end wall, mirrored down its middle. P(a, b): a across, b up
  bulk(P, n, A, B, open, tint, w = this.o.w) {
    const [u0, v0, u1, v1] = this.cell(this.kit.bulk), uv = (a, b) => [lerp(u0, u1, Math.min(1, Math.abs(a) / w)), lerp(v0, v1, (b / w + 1) / 2)], dark = (a, b) => .62 + .38 * Math.min(1, (w - Math.max(Math.abs(a), Math.abs(b))) / (w * .4) + .15);
    A = [...new Set(A)].sort((p, q) => p - q); B = [...new Set(B)].sort((p, q) => p - q);
    for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) { const [a0, a1, b0, b1] = [A[i - 1], A[i], B[j - 1], B[j]]; if (a1 - a0 < 1e-4 || b1 - b0 < 1e-4 || open((a0 + a1) / 2, (b0 + b1) / 2)) continue; const c = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]]; this.ao = c.map(q => dark(...q)); this.quad(...c.map(q => P(...q)), n, tint); this.u.splice(-8, 8, ...c.flatMap(q => uv(...q))); }
    this.ao = null;
  }
  // The flange round a doorway: a square with round corners, or round on the Russian side. inn points into the room, up along the wall
  ring(at, inn, up, h, tint) {
    const box = (p, q, r) => { p.moveTo(-q + r, -q); p.lineTo(q - r, -q); p.quadraticCurveTo(q, -q, q, -q + r); p.lineTo(q, q - r); p.quadraticCurveTo(q, q, q - r, q); p.lineTo(-q + r, q); p.quadraticCurveTo(-q, q, -q, q - r); p.lineTo(-q, -q + r); p.quadraticCurveTo(-q, -q, -q + r, -q); return p; }, round = this.o.look.kit === 'ru', s = new THREE.Shape(), hole = new THREE.Path();
    if (round) { s.absarc(0, 0, h * 1.5, 0, Math.PI * 2); box(hole, h - .005, .04); } else { box(s, h + .1, .3); box(hole, h - .01, .26); } s.holes.push(hole);
    const m = new THREE.Matrix4().makeBasis(up.clone().cross(inn), up, inn).setPosition(at), put = (g, t, k) => this.prop(g.applyMatrix4(m), t, false, k);
    put(new THREE.ExtrudeGeometry(s, { depth: .022, bevelThickness: .008, bevelSize: .008, bevelSegments: 1, curveSegments: round ? 22 : 7 }), tint);
    const n = round ? 16 : 20; for (let i = 0; i < n; i++) { const t = (i + .5) / n * 6.2832, c = Math.cos(t), q = Math.sin(t), k = round ? h * 1.3 : (h + .055) / Math.max(Math.abs(c), Math.abs(q)) * (Math.abs(Math.abs(c) - Math.abs(q)) < .3 ? .9 : 1); put(new THREE.CylinderGeometry(.014, .014, .014, 7).rotateX(Math.PI / 2).translate(c * k, q * k, .036), '#6d7479'); }
  }
  // a shut hatch: a dished door with ribs, a crank in the middle and a small window
  hatch(at, inn, up, h) {
    const ru = this.o.look.kit === 'ru', m = new THREE.Matrix4().makeBasis(up.clone().cross(inn), up, inn).setPosition(at), put = (g, t) => this.prop(g.applyMatrix4(m), t), disc = (r, r2, d, z, t, x = 0, y = 0) => put(new THREE.CylinderGeometry(r2, r, d, 36).rotateX(Math.PI / 2).translate(x, y, z), t), bar = (a, b, c, x, y, z, t, turn = 0) => put(new THREE.BoxGeometry(a, b, c).translate(x, y, z).applyMatrix4(new THREE.Matrix4().makeRotationZ(turn)), t);
    const skin = ru ? '#c9ccb0' : '#e6e8e8', rib = ru ? '#a3a88a' : '#b9bfc3'; if (ru) disc(h, h * .93, .05, .02, skin); else put(new THREE.BoxGeometry(h * 1.98, h * 1.98, .04).translate(0, 0, .015), skin);
    disc(h * .82, h * .76, .03, .045, ru ? '#d6d8c0' : '#dadedf'); for (let i = 0; i < 8; i++) bar(h * .5, .035, .035, h * .5, 0, .065, rib, i * Math.PI / 4); disc(h * .27, h * .24, .05, .075, rib); disc(.05, .04, .12, .12, '#666d72'); bar(.34, .035, .03, .1, 0, .18, ru ? '#d2a736' : '#2f6fc0', .5); disc(.022, .022, .07, .2, '#24282c', .2, .11);
    disc(.085, .085, .03, .06, '#8b9298', -h * .42, h * .42); disc(.06, .06, .034, .064, '#15202a', -h * .42, h * .42); for (let i = 0; i < 12; i++) { const t = (i + .5) / 12 * 6.2832; bar(.07, .045, .03, Math.cos(t) * h * .9, Math.sin(t) * h * .9, .05, '#828a8f'); }
  }
  // The rubber seal where two modules meet: a square frame round the mouth, a little into the doorway and a little past it, so no join shows
  // the outside. A side port's is a hair bigger than an end's, or the two would flicker where they overlap
  seal(at, out, up, h, k = .016) {
    const q = h - k, z = .03 + k / 8, s = new THREE.Shape(), hole = new THREE.Path(), sq = (p, e) => p.moveTo(-e, -e).lineTo(e, -e).lineTo(e, e).lineTo(-e, e).closePath(); sq(s, h + (this.o.lip || .05)); sq(hole, q); s.holes.push(hole);
    this.prop(new THREE.ExtrudeGeometry(s, { depth: z * 2, bevelEnabled: false }).translate(0, 0, -z).applyMatrix4(new THREE.Matrix4().makeBasis(up.clone().cross(out), up, out).setPosition(at)), '#6b7278');
  }
  // the lining of a doorway: the same cloth or panels as the walls
  way(f4, d0, d1, h, cell) { for (const [P, inn] of f4) { this.span = [.02, .02 + Math.min(.46, h)]; this.quad(P(-h, d0), P(-h, d1), P(h, d1), P(h, d0), inn, '#d3d5d3', cell); } this.span = null; }
  free(f, x, r) { const o = this.o; return x - r > o.a + .05 && x + r < o.b - .05 && ![...o.ports, ...(o.windows || []), ...(o.hold || [])].some(p => p.f === f && Math.abs(p.x - x) < r + (p.h || (p.r ? p.r + .14 : o.h)) + .12); }
  build() {
    const { a, b, w, L, h, ends, ports, windows = [], look, x0 = 0 } = this.o, S = this.S = { frame: look.wall }, B = BEAM * Math.min(1, w), across = w - B + .04, holes = windows.filter(q => q.f && !q.at).map(q => ({ ...q, e: q.pit ? q.pit + .06 : q.r + .1 })), far = windows.filter(q => q.end), Y = [-1, -.72, -.32, .32, .72, 1].map(q => q * w);
    for (const f of 'udlr') {
      const list = look[f]; let k = 0, x = a;
      const run = (x0, x1) => { if (x1 - x0 < .04) return; const n = Math.max(1, Math.round((x1 - x0) / .96)), s = (x1 - x0) / n; for (let i = 0; i < n; i++) { const c = list[k++ % list.length], q = Math.min(1, s / .8); if (q < 1) this.crop = q; this.face(f, x0 + s * i, x0 + s * (i + 1), -across, across, w, look.wall, c); this.crop = 0; } };
      for (const p of [...ports, ...holes].filter(q => q.f === f).sort((p, q) => p.x - q.x)) { const e = p.r ? p.e : (p.h || h) + .13; run(x, p.x - e); if (p.r) this.pane(f, p); else this.port(f, p, e); x = p.x + e; } run(x, b);
    }
    // angled corners: lights along the ceiling, cables and vents along the floor
    for (const up of [1, -1]) for (const s of [-1, 1]) { const n = Math.max(1, Math.round((b - a) / .8)), l = (b - a) / n, inn = V(0, -up, -s).normalize(); for (let i = 0; i < n; i++) { const q = up > 0 ? (look.dim && i % 2 ? 3 : 0) : [1, 2, 1, 3][(i + (s > 0 ? 2 : 0)) % 4], lo = up > 0 ? [w - B, w] : [w, w - B], hi = up > 0 ? [w, w - B] : [w - B, w], m = this.steps(a + l * i, a + l * (i + 1)); this.span = [1 - (q + 1) / 4 + .012, 1 - q / 4 - .012];
      for (let j = 0; j < m; j++) { this.along = [j / m, (j + 1) / m]; const x0 = a + l * (i + j / m), x1 = a + l * (i + (j + 1) / m); this.ao = up > 0 ? [1.08, 1.08, 1.08, 1.08] : [.95, .95, 1, 1]; this.quad(V(x0, up * lo[0], s * lo[1]), V(x1, up * lo[0], s * lo[1]), V(x1, up * hi[0], s * hi[1]), V(x0, up * hi[0], s * hi[1]), inn, look.wall, this.kit.beams); } } }
    this.span = this.along = this.ao = null;
    [[a, x0, ends[0], 1], [b, L, ends[1], -1]].forEach(([x, xo, he, s]) => {
      const cut2 = far.length && s < 0 ? c => far.flatMap(q => [q[c] - q.r - .06, q[c] + q.r + .06]) : () => [], hatch = he ? [-he, he] : [], glazed = (z, y) => s < 0 && far.some(q => Math.max(Math.abs(y - q.y), Math.abs(z - q.z)) < q.r + .06);
      this.bulk((z, y) => V(x, y, z), V(s), [0, ...Y, ...hatch, ...cut2('z')], [...Y, ...hatch, ...cut2('y')], (z, y) => glazed(z, y) || he && Math.max(Math.abs(y), Math.abs(z)) < he, look.end || look.wall);
      if (s < 0) for (const q of far) this.round(q);
      if (!he && this.o.lock) return this.airlock(x, s); const inn = V(s);
      if (!he) { this.ring(V(x, 0, 0), inn, V(0, 1), .56, look.door); this.hatch(V(x, 0, 0), inn, V(0, 1), .55); return; }
      this.ring(V(x, 0, 0), inn, V(0, 1), he, look.door); const lo = Math.min(x, xo), hi = Math.max(x, xo); if (hi - lo > .02) this.way([[-1, 0], [1, 0], [0, -1], [0, 1]].map(([p, q]) => [(c, d) => V(d, p * he + (q ? c : 0), q * he + (p ? c : 0)), V(0, -p, -q)]), lo, hi, he, look.way); this.seal(V(xo, 0, 0), V(-s), V(0, 1), he);
    });
    this.life(); this.o.extra?.(this);
  }
  // Pictures are never back to front, whichever way round the corners are given. crop: a short wall shows part of a rack, not a squashed one
  quad(a, b, c, d, inward, tint, k = 0) {
    const flip = !!k && b.clone().sub(a).cross(d.clone().sub(a)).dot(inward) < 0, keep = this.along; if (this.crop) this.along = (keep || [0, 1]).map(t => t * this.crop); super.quad(a, b, c, d, inward, tint, k, flip); this.along = keep;
  }
  pane(f, { x, s = 0, r, e, pit = e, deep = 0 }) {
    const { w, look } = this.o, [n, t] = WALL[f], P = (a, b) => V(x + a).addScaledVector(n, w).addScaledVector(t, b), m = this.steps(x - e, x + e), A = [-e, -pit, 0, pit, e]; for (let i = 1; i < m; i++) A.push(-e + 2 * e * i / m);
    this.bulk(P, n.clone().negate(), A, [-1, -.72, -.32, .32, .72, 1].map(q => q * w).concat(s - pit, s + pit), (a, b) => Math.abs(a) < pit && Math.abs(b - s) < pit, look.wall);
    if (deep) this.tunnel(f, x, pit, w, w + deep, '#dfe2e2'); porthole(this, (a, b, d) => V(x + a).addScaledVector(n, w + deep + d).addScaledVector(t, s + b), pit, r, n, deep ? '#cfd3d4' : look.wall);
  }
  round(q) { const w = this.o.b; porthole(this, (a, b, d) => V(w + d, q.y + a, q.z + b), q.r + .06, q.r, V(1), this.S.frame); }
  port(f, p, e) {
    const { w, look } = this.o, h = p.h || this.o.h, [n, t] = WALL[f], P = (a, b) => V(p.x + a).addScaledVector(n, w).addScaledVector(t, b), m = this.steps(p.x - e, p.x + e), A = [-e, -h, 0, h, e]; if (m > 1) for (let i = 1; i < m; i++) A.push(-e + 2 * e * i / m);
    this.bulk(P, n.clone().negate(), A, [-1, -.72, -.32, .32, .72, 1].map(q => q * w).concat(-h, h), (a, b) => Math.max(Math.abs(a), Math.abs(b)) < h, look.wall); this.ring(P(0, 0), n.clone().negate(), t, h, look.door);
    if (p.shut) { this.face(f, p.x - h, p.x + h, -h, h, w + .12, '#d6dadb'); this.tunnel(f, p.x, h, w, w + .13, '#cfd3d3'); this.hatch(P(0, 0).addScaledVector(n, .1), n.clone().negate(), t, h - .06); return; }
    this.way([[-1, 0], [1, 0], [0, -1], [0, 1]].map(([i, j]) => [(c, d) => V(p.x + i * h + (j ? c : 0)).addScaledVector(n, d).addScaledVector(t, j * h + (i ? c : 0)), V(-i).addScaledVector(t, -j)]), w, p.d, h, look.way); this.seal(P(0, 0).addScaledVector(n, p.d - w), n, t, h, .012);
  }
  airlock(x, s) { const c = (r, d, q, t, y = 0, z = 0, r2 = r) => this.prop(new THREE.CylinderGeometry(s > 0 ? r2 : r, s > 0 ? r : r2, d, 40).rotateZ(Math.PI / 2).translate(x + s * q, y - .32, z), t); c(.64, .08, .04, '#b9bfc3'); c(.56, .1, .1, '#e9ebeb', 0, 0, .52); c(.4, .02, .155, '#d2d7d9'); c(.13, .05, .17, '#8f969b', .26); c(.1, .02, .2, '#1b2a36', .26); c(.06, .14, .22, '#767e84'); for (let i = 0; i < 12; i++) c(.02, .05, .14, '#737b81', Math.cos(i * .5236) * .59, Math.sin(i * .5236) * .59); this.bx(x + s * .28, -.32, 0, .03, .04, .54, '#2f6fc0'); this.bx(x + s * .06, -.32, .84, .1, .34, .2, '#dfe3e4', false, METAL); this.bx(x + s * .13, -.27, .84, .02, .16, .15, '#ffffff', true, SCREEN); }

  /* ---------- loose things ---------- */
  rail(x0, x1, y, s, tint = this.o.look.rail) { const z = s * (this.o.w - .075); this.prop(new THREE.CylinderGeometry(.0155, .0155, x1 - x0, 8, 2).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z), tint); for (const x of [x0 + .03, x1 - .03]) this.bx(x, y, s * (this.o.w - .04), .04, .045, .08, '#9aa1a6', false, METAL); }
  bag(x, y, z, a, b, c, tint, tile = BAG) { // a box, puffed up
    const g = new THREE.BoxGeometry(a, b, c, 6, 5, 4), P = g.attributes.position, h = [a / 2, b / 2, c / 2], p = V(); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const q = [p.x / h[0], p.y / h[1], p.z / h[2]], n = (Math.abs(q[0]) ** 5 + Math.abs(q[1]) ** 5 + Math.abs(q[2]) ** 5) ** -.2, m = Math.max(...q.map(Math.abs)); P.setXYZ(i, q[0] * n * m * h[0], q[1] * n * m * h[1], q[2] * n * m * h[2]); } g.computeVertexNormals(); this.prop(g.translate(x, y, z), tint, false, tile);
  }
  laptop(x, y, s) {
    const w = this.o.w, z = s * (w - .3), rod = (p, q, r = .011) => { const d = q.clone().sub(p); this.prop(new THREE.CylinderGeometry(r, r, d.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), d.normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2), '#7f868b'); };
    this.prop(new THREE.BoxGeometry(.36, .022, .25).translate(x, y, z), '#cfd2d6', false, KEYS); const g = new THREE.BoxGeometry(.36, .25, .014).rotateX(s * .28).translate(x, y + .13, z + s * .155); this.prop(g, '#17191c'); this.prop(new THREE.PlaneGeometry(.335, .225).rotateY(s > 0 ? Math.PI : 0).rotateX(s * .28).translate(x, y + .13, z + s * .146), '#ffffff', true, SCREEN);
    this.bx(x, y - .02, z, .2, .016, .16, '#9aa1a6', false, METAL); rod(V(x, y - .03, z), V(x + .05, y - .2, s * (w - .16))); rod(V(x + .05, y - .2, s * (w - .16)), V(x + .05, y - .24, s * w)); this.cable([V(x + .17, y, z + s * .1), V(x + .24, y - .09, s * (w - .13)), V(x + .27, y - .06, s * (w - .04)), V(x + .3, y + .05, s * (w - .005))], '#dcdcd6', .006);
  }
  // Loose things keep their shape: where a round hull is close they move in whole, rather than bend as the walls do
  whole(make) {
    const k = this.geos.length; make(); if (!this.o.fit) return; const p = V(), q = V();
    for (let t = 0; t < 4; t++) { const by = V(); for (const g of this.geos.slice(k)) for (let i = 0, P = g.attributes.position; i < P.count; i++) { q.copy(p.fromBufferAttribute(P, i)); tuck(this.o.fit, q); q.sub(p); if (q.lengthSq() > by.lengthSq()) by.copy(q); } if (by.lengthSq() < 1e-6) return; for (const g of this.geos.slice(k)) { g.translate(by.x, by.y, by.z); (g.userData.by ||= V()).add(by); } }
  }
  cable(p, tint, r = .009) { this.prop(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), p.length * 5, r, 5), tint); }
  life() {
    const { a, b, w, L, ends, look } = this.o, ru = look.kit === 'ru', n = Math.round((b - a) / .96), l = (b - a) / n, one = q => q[rnd(0, q.length) | 0]; if (n < 2 || b - a < 1.6) return;
    const wire = ru ? ['#d8d4c4', '#2c2e31', '#2c2e31', '#a9a48f', '#9b4a32'] : ['#ebeae4', '#ebeae4', '#3b70ba', '#2c2e31', '#c9c9c4'];
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
      const f = s > 0 ? 'r' : 'l', x = a + l * (i + .5); if (!this.free(f, x, .4)) continue;
      if (rnd() < .62) this.rail(x - .3, x + .3, w - .27, s); if (rnd() < .72) this.rail(x - .32, x + .3, -w + .27, s);
      const y = rnd(-.25, .2), pickd = rnd(); if (pickd < look.laptops) this.whole(() => this.laptop(x, y, s)); else if (pickd < look.laptops + look.bags) { const c = rnd(.13, .2); this.whole(() => this.bag(x, rnd(-.5, .35), s * (w - c / 2 + .02), rnd(.4, .56), rnd(.3, .42), c, one(ru ? ['#e2d9c0', '#b89a6a', '#f2eee2', '#9a9f7c'] : ['#ffffff', '#ffffff', '#dfe3e8', '#d9c090', '#8fa9cf']), rnd() < .3 ? QUILT : BAG)); }
      else if (pickd > .93) { this.prop(new THREE.CylinderGeometry(.055, .055, .34, 14).translate(x, y, s * (w - .08)), '#c23a28'); this.prop(new THREE.CylinderGeometry(.02, .03, .07, 10).translate(x, y + .2, s * (w - .08)), '#22252a'); this.bx(x, y, s * (w - .03), .16, .05, .05, '#9aa1a6', false, METAL); }
      else if (pickd > .86) this.bx(x, y + .1, s * (w - .012), .22, .3, .01, '#ffffff', false, PAPER);
      if (rnd() < .4 && x + l < b) for (let j = 0, m = 1 + rnd(0, 3) | 0, y0 = rnd(-.55, .6) * w, y1 = y0 + rnd(-.3, .3); j < m; j++) { const g = rnd(.06, .2), x1 = x + rnd(.5, .85), at = t => V(lerp(x, x1, t), lerp(y0, y1, t) - g * 4 * t * (1 - t) - j * .025, s * (w - .012 - .1 * Math.sin(Math.PI * t))); this.cable([0, .12, .3, .5, .7, .88, 1].map(at), one(wire), rnd(.006, .01)); }
    }
    // cables that run the length of the room, and out through the doors as they do on the real station
    for (const [s, up] of [[-1, 1], [1, -1]]) { const p = []; for (let x = a + .1; x < b; x += .45) p.push(V(x, up * (w - .1) + rnd(-.02, .02), s * (w - .15) + rnd(-.02, .02))); if (p.length > 2) for (let j = 0; j < (ru ? 3 : 2); j++) this.cable(p.map(q => q.clone().add(V(0, up * -.022 * j, s * .022 * j))), wire[(j + (up > 0 ? 0 : 2)) % wire.length], .011); }
    ends.forEach((he, i) => { if (!he) return; const x = i ? b : a, xo = i ? L : this.o.x0 || 0, k = i ? -1 : 1; for (let j = 0; j < 3; j++) { const q = he * .78 + j * .03; this.cable([V(x + k * .3, -w + .16, q + .16), V(x + k * .13, -he - .1, q + .05), V(x + k * .06, -he + .03, q), V((x + xo) / 2, -he + .025, q), V(xo, -he + .025, q)], wire[j], .012); this.prop(new THREE.CircleGeometry(.012, 5).rotateY(-k * Math.PI / 2).translate(xo, -he + .025, q), wire[j]); } });
  }
}

// The ways between modules (PMA-1): narrow and packed
class Tunnel extends Module { constructor(L, h = .36) { super('pma1', { L, w: h, a: 0, b: L, h, lip: .09, ends: [h, h] }); } life() { for (const s of [-1, 1]) this.rail(.3, this.o.L - .3, .12, s, '#2f6fc0'); } }

// Seven windows facing Earth. Local +x points down at the planet
class Cupola extends Module {
  constructor() { super('cupola', { L: 1.5, w: 1.2, a: 0, b: 1.5, cupola: true, windows: [{ at: [1.28, 0, 0], dir: [1, 0, 0], r: .42 }] }); }
  shade(p) { return 1.05 - p.x * .22; }
  build() {
    const R = 1.32, R2 = .62, n = 6, P = (i, r, x) => V(x, r * Math.cos(i / n * 6.283 + .5236), r * Math.sin(i / n * 6.283 + .5236)), inn = (a, b, c) => a.clone().add(b).add(c).multiplyScalar(-1).setX(0).normalize(), mix = (p, q, t) => p.clone().lerp(q, t), bolt = (p, N) => this.prop(new THREE.CylinderGeometry(.011, .011, .014, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), N)).translate(p.x, p.y, p.z), '#aab0b4');
    // the way up into Tranquility, and the wall around it
    const door = .6, top = new THREE.Shape(), gap = new THREE.Path(); for (let i = 0; i < n; i++) { const p = P(i, R + .01, 0); top[i ? 'lineTo' : 'moveTo'](p.z, p.y); } top.closePath(); gap.moveTo(-door, -door).lineTo(door, -door).lineTo(door, door).lineTo(-door, door).closePath(); top.holes.push(gap);
    this.prop(new THREE.ShapeGeometry(top).applyMatrix4(new THREE.Matrix4().makeBasis(V(0, 0, -1), V(0, 1), V(1))).translate(-.12, 0, 0), '#d5d7d5'); this.seal(V(-.16, 0, 0), V(-1), V(0, 1), door);
    for (let i = 0; i < n; i++) {
      const a = P(i, R, -.12), b = P(i + 1, R, -.12), c = P(i + 1, R, .4), d = P(i, R, .4), e = P(i, R2, 1.24), f = P(i + 1, R2, 1.24), N = inn(a, b, c); this.span = [.05, .3]; this.quad(a, b, c, d, N, '#e7e4da', i % 3 === 1 ? AVIONICS : FABRIC); this.span = null;
      const m = .1, face = c.clone().sub(d).cross(e.clone().sub(d)).normalize(); if (face.dot(N) < 0) face.negate();
      const d1 = mix(mix(d, c, m), mix(e, f, m * 1.5), .07), c1 = mix(mix(c, d, m), mix(f, e, m * 1.5), .07), f1 = mix(mix(f, e, m * 1.5), mix(c, d, m), .08), e1 = mix(mix(e, f, m * 1.5), mix(d, c, m), .08), rim = [d1, c1, f1, e1], out = [d, c, f, e];
      for (let j = 0; j < 4; j++) { const p = out[j], q = out[(j + 1) % 4], p1 = rim[j], q1 = rim[(j + 1) % 4]; this.quad(p, q, q1, p1, N, '#565c62'); const lift = face.clone().multiplyScalar(.03), P2 = mix(p1, p, .3).add(lift), Q2 = mix(q1, q, .3).add(lift); this.quad(p1, q1, Q2, P2, N, '#8b9298'); this.quad(P2, Q2, mix(q1, q, .55), mix(p1, p, .55), N, '#70777d'); for (let k = 0, z = j % 2 ? 7 : 6; k < z; k++) bolt(mix(mix(p, q, (k + .5) / z), mix(p1, q1, (k + .5) / z), .26), face); }
      const g = mix(a, b, .5).multiplyScalar(.95); if (i % 3 === 0) this.bag(.12, g.y, g.z, .3, .3, .3, '#ffffff'); else if (i % 3 === 2) this.bx(.12, g.y, g.z, .24, .18, .2, '#d9dcdd', false, METAL); const k = mix(d, c, .5).multiplyScalar(.965); this.prop(new THREE.CylinderGeometry(.05, .05, .04, 14).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), N)).translate(.33, k.y, k.z), '#2b2f34'); this.prop(new THREE.SphereGeometry(.024, 10, 8).translate(.33, k.y * .97, k.z * .97), '#c43d2c');
    }
    for (let i = 0; i < 24; i++) { const t = i / 24 * 6.283 + .5236, u = (i + 1) / 24 * 6.283 + .5236, h = a => { const q = ((a - .5236) % (6.283 / 6) + 6.283 / 6) % (6.283 / 6) - 6.283 / 12; return R2 * Math.cos(6.283 / 12) / Math.cos(q); }, r = .42; this.quad(V(1.24, h(t) * Math.cos(t), h(t) * Math.sin(t)), V(1.24, h(u) * Math.cos(u), h(u) * Math.sin(u)), V(1.28, r * Math.cos(u), r * Math.sin(u)), V(1.28, r * Math.cos(t), r * Math.sin(t)), V(-1), '#61676d'); bolt(V(1.25, Math.cos(t + .13) * .49, Math.sin(t + .13) * .49), V(-1)); }
    this.prop(new THREE.TorusGeometry(.43, .016, 8, 40).rotateY(Math.PI / 2).translate(1.265, 0, 0), '#9aa1a6');
    // the two robot arm stations: a screen, a laptop and a pair of hand controllers
    for (const s of [-1, 1]) { this.bx(.2, .8, s * .62, .3, .04, .34, '#24272b', false, RIBS); this.prop(new THREE.PlaneGeometry(.3, .26).rotateX(Math.PI / 2).translate(.2, .776, s * .62), '#ffffff', true, SCREEN); this.bx(.24, .52, s * .86, .1, .07, .12, '#2c2f34', false, RIBS); this.prop(new THREE.CylinderGeometry(.018, .024, .13, 10).translate(.24, .45, s * .82), '#17191c'); this.cable([V(.1, .8, s * .7), V(.05, .7, s * .95), V(.0, .4, s * 1.12), V(-.05, .1, s * 1.16)], '#e9e8e2', .009); }
  }
}
export const isModule = id => id in LOOK;
export const moduleRoom = (d, fit) => d.room.tube ? new Tunnel(d.room.L) : d.room.cupola ? new Cupola() : new Module(d.id, { ...d.room, fit });
