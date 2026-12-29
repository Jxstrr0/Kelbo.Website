// Interiors. Walls face inward only, so from outside in X-ray you look straight through the near wall like a dollhouse.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { interiorAtlas, rnd, srand, pick, ATLAS } from './textures.js';
import { V, cut } from './parts.js';
import { reach, tuck, STEP } from './fit.js';
import { WALL as F, porthole, openings, panes } from './windows.js';

export let roomMat; const PAD = 0.004;
export function makeRoomMaterial(scale) { roomMat = new THREE.MeshBasicMaterial({ map: interiorAtlas(scale), vertexColors: true, clippingPlanes: [cut] }); return roomMat; }
const lerp = (a, b, t) => a + (b - a) * t;
const cell = i => { const u = i % ATLAS.cols, v = ATLAS.rows - 1 - (i / ATLAS.cols | 0); return [u / ATLAS.cols + PAD / 2, v / ATLAS.rows + PAD, (u + 1) / ATLAS.cols - PAD / 2, (v + 1) / ATLAS.rows - PAD]; };
export const STYLE = {
  us: { racks: [1, 2, 3, 4, 5, 1, 8, 2], tint: '#ffffff', frame: '#cfd3d5', light: '#fffdf4', rail: '#2d6db3' },
  node: { racks: [2, 4, 8, 13, 7, 2], tint: '#fbf6ea', frame: '#d6d2c4', light: '#fff6df', rail: '#2d6db3' },
  lab: { racks: [1, 5, 6, 3, 1, 4], tint: '#ffffff', frame: '#ccd2d6', light: '#ffffff', rail: '#2d6db3' },
  jem: { racks: [12, 12, 1, 12, 4, 12], tint: '#ffffff', frame: '#e6e8e8', light: '#ffffff', rail: '#2d6db3' },
  store: { racks: [13, 13, 2, 13], tint: '#fffaf0', frame: '#c9c8c0', light: '#fff4dd', rail: '#2d6db3' },
  ru: { racks: [9, 10, 9, 11, 10], tint: '#fff6dc', frame: '#cdbf95', light: '#fff1cf', rail: '#c9a53a', floor: '#8d7a4e' },
  mir: { racks: [10, 9, 15, 10, 11], tint: '#f3e6c0', frame: '#b8a878', light: '#ffe9b8', rail: '#c9a53a', floor: '#7f6f49' },
  sal: { racks: [15, 9, 15, 11], tint: '#e9e6bd', frame: '#a9a578', light: '#fff0c4', rail: '#8a8250', floor: '#76724c' },
  cold: { racks: [15, 9, 15, 11, 10], tint: '#8fb0d6', frame: '#7d97bb', light: '#6f8db5', rail: '#8fa2c0', floor: '#5d7698' },
  sky: { racks: [12, 15, 12, 13, 15], tint: '#f0e2bd', frame: '#c4b388', light: '#fff0c8', rail: '#4f6fa0', floor: '#a08f63' },
  tg: { racks: [14, 14, 12, 14], tint: '#ffffff', frame: '#eef2f4', light: '#eaf6ff', rail: '#58a9dc' },
};

export class Room {
  constructor(o) {
    this.o = { h: .64, style: 'us', ends: [0, 0], ports: [], ...o }; this.S = STYLE[this.o.style]; this.p = []; this.c = []; this.u = []; this.i = []; this.geos = [];
    srand((o.seed || 5) * 97 + 3); this.build();
  }
  shade(p, n) { const w = this.o.w, y = p.y / w; const f = n.y > .5 ? 1 : n.y < -.5 ? .74 : .88; return f * (.93 + .09 * y) * (Math.abs(n.x) > .5 ? .86 : 1); }
  quad(a, b, c, d, inward, tint, k = 0, flip = false) { // a b c d around the edge; uv 0,0 / 1,0 / 1,1 / 0,1
    let [u0, v0, u1, v1] = cell(k); if (this.span) [v0, v1] = [lerp(v0, v1, this.span[0]), lerp(v0, v1, this.span[1])]; if (this.along) { const [s, e] = flip ? this.along.map(q => 1 - q).reverse() : this.along; [u0, u1] = [lerp(u0, u1, s), lerp(u0, u1, e)]; } const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), j = this.p.length / 3, t = new THREE.Color(tint), P = [a, b, c, d];
    const uv = k ? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] : Array(4).fill([(u0 + u1) / 2, (v0 + v1) / 2]); const s = n.dot(inward) < 0;
    P.forEach((q, m) => { const h = this.shade(q, inward) * (this.ao ? this.ao[m] : 1); this.p.push(q.x, q.y, q.z); this.c.push(t.r * h, t.g * h, t.b * h); this.u.push(...uv[flip ? (m ^ 1) : m]); });
    this.i.push(...(s ? [j, j + 2, j + 1, j, j + 3, j + 2] : [j, j + 1, j + 2, j, j + 2, j + 3]));
  }
  // where a round hull is close, the walls are cut into short lengths so they can follow it
  steps(x0, x1) { const t = this.o.fit, m = Math.ceil((x1 - x0) / STEP); if (!t || m < 2) return 1; for (let i = 0; i <= m; i++) for (let q = 0; q < 4; q++) if (reach(t, lerp(x0, x1, i / m), q % 2 ? 1 : -1, q > 1 ? 1 : -1) < this.o.w * 1.8) return m; return 1; }
  // rectangle on face f from x0..x1, across s0..s1, at distance w
  face(f, x0, x1, ...rest) { const m = this.steps(x0, x1); for (let i = 0; i < m; i++) { this.along = [i / m, (i + 1) / m]; this.strip(f, lerp(x0, x1, i / m), lerp(x0, x1, (i + 1) / m), ...rest); } this.along = null; }
  strip(f, x0, x1, s0, s1, w, tint, k = 0, flip) { const [n, s] = F[f], P = (x, t) => V(x, 0, 0).addScaledVector(n, w).addScaledVector(s, t); const W = this.o.w, st = [s0, ...[-.72, -.32, .32, .72].map(q => q * W).filter(q => q > s0 + .01 && q < s1 - .01), s1].map(q => (q - s0) / (s1 - s0)), nn = n.clone().negate(); // corners sit in soft shadow
    for (let i = 0; i < st.length - 1; i++) { const a = lerp(s0, s1, st[i]), b = lerp(s0, s1, st[i + 1]); this.span = [st[i], st[i + 1]]; this.ao = [a, a, b, b].map(q => .66 + .34 * Math.min(1, (this.o.w - Math.abs(q)) / (this.o.w * .5))); this.quad(P(x0, a), P(x1, a), P(x1, b), P(x0, b), nn, tint, k, flip); } this.span = this.ao = null; }
  prop(geo, tint, glow = false) { // any solid thing inside the room
    if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]); const t = new THREE.Color(tint), P = geo.attributes.position, N = geo.attributes.normal, n = P.count, c = new Float32Array(n * 3), u = new Float32Array(n * 2), [u0, v0, u1, v1] = cell(0), a = V(), b = V();
    for (let i = 0; i < n; i++) { const h = glow ? 1 : this.shade(a.fromBufferAttribute(P, i), b.fromBufferAttribute(N, i)); c[i * 3] = t.r * h; c[i * 3 + 1] = t.g * h; c[i * 3 + 2] = t.b * h; u[i * 2] = (u0 + u1) / 2; u[i * 2 + 1] = (v0 + v1) / 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setIndex(geo.index); this.geos.push(g);
  }
  bx(x, y, z, a, b, c, tint, glow) { this.prop(new THREE.BoxGeometry(a, b, c, a > STEP ? this.steps(x - a / 2, x + a / 2) : 1).translate(x, y, z), tint, glow); }
  tunnel(f, x, h, d0, d1, tint) { // square passage through a wall
    const [n, s] = F[f], P = (a, b, d) => V(x + a, 0, 0).addScaledVector(n, d).addScaledVector(s, b);
    for (const [a0, b0, a1, b1] of [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]]) { const inn = V(-(a0 + a1) / 2).addScaledVector(s, -(b0 + b1) / 2).normalize(); this.quad(P(a0, b0, d0), P(a1, b1, d0), P(a1, b1, d1), P(a0, b0, d1), inn, tint); }
  }
  build() {
    const { a, b, w, L, h, ends, ports, bay = 1.06, windows = [] } = this.o, S = this.S, holes = windows.filter(q => q.f && !q.at).map(q => ({ ...q, e: q.pit ? q.pit + .06 : q.r + .1 })), far = windows.filter(q => q.end); let k = 0;
    for (const f of ['u', 'd', 'l', 'r']) {
      const cuts = [...ports, ...holes].filter(p => p.f === f).sort((p, q) => p.x - q.x); let x = a; const run = (x0, x1) => { const n = Math.max(1, Math.round((x1 - x0) / bay)), s = (x1 - x0) / n; if (x1 - x0 < .05) return; for (let i = 0; i < n; i++) { const c = f === 'd' && S.floor ? 0 : S.racks[(k++ * 7 + (f === 'l' ? 3 : 0)) % S.racks.length]; this.face(f, x0 + s * i + .015, x0 + s * (i + 1) - .015, -w, w, w, f === 'd' && S.floor ? S.floor : S.tint, c, f === 'r' || f === 'd'); } for (let i = 0; i <= n; i++) this.face(f, Math.max(x0, x0 + s * i - .015), Math.min(x1, x0 + s * i + .015), -w, w, w, '#55585a'); }; // the dark seams between racks
      for (const p of cuts) { if (p.r) { run(x, p.x - p.e); this.pane(f, p); x = p.x + p.e; continue; } const h = p.h || this.o.h, e = h + .1; run(x, p.x - e); this.face(f, p.x - e, p.x - h, -w, w, w, S.frame); this.face(f, p.x + h, p.x + e, -w, w, w, S.frame); this.face(f, p.x - h, p.x + h, -w, -h, w, S.frame); this.face(f, p.x - h, p.x + h, h, w, w, S.frame); if (p.shut) this.face(f, p.x - h, p.x + h, -h, h, w + .12, '#9ba3a9'); this.tunnel(f, p.x, h, w, p.shut ? w + .13 : p.d, '#dfe2e2'); this.rim(f, p.x, h, w); x = p.x + e; }
      run(x, b);
    }
    [[a, this.o.x0 || 0, ends[0], 1], [b, L, ends[1], -1]].forEach(([x, xo, he, s]) => { // end walls with their hatch
      const n = V(s), P = (y, z, q = x) => V(q, y, z);
      const m = [-1, -.72, -.32, .32, .72, 1].map(q => q * w).concat(he ? [-he, he] : [], s < 0 ? far.flatMap(q => [q.y, q.z].flatMap(c => [c - q.r - .06, c + q.r + .06])) : []).sort((p, q) => p - q), glazed = (y, z) => s < 0 && far.some(q => Math.max(Math.abs(y - q.y), Math.abs(z - q.z)) < q.r + .06); // the same corners as the walls, so no gap opens where they bend
      for (let i = 1; i < m.length; i++) for (let j = 1; j < m.length; j++) { const mid = Math.max(Math.abs(m[i] + m[i - 1]), Math.abs(m[j] + m[j - 1])) / 2; if (mid > he - 1e-4 && !glazed((m[i] + m[i - 1]) / 2, (m[j] + m[j - 1]) / 2) && m[i] - m[i - 1] > 1e-4 && m[j] - m[j - 1] > 1e-4) this.quad(P(m[i - 1], m[j - 1]), P(m[i - 1], m[j]), P(m[i], m[j]), P(m[i], m[j - 1]), n, S.frame); }
      if (s < 0) for (const q of far) porthole(this, (a, b, d) => V(x + d, q.y + a, q.z + b), q.r + .06, q.r, V(1), S.frame);
      if (!he && this.o.lock) { const c = (r, d, q, t, y = 0, z = 0) => this.prop(new THREE.CylinderGeometry(r, r, d, 36).rotateZ(Math.PI / 2).translate(x + s * q, y - .32, z), t); c(.62, .1, .05, '#c9ced2'); c(.55, .1, .1, '#eceeee'); c(.13, .04, .17, '#a9afb4', .26); c(.1, .05, .175, '#24303a', .26); c(.05, .14, .2, '#8d959b'); for (let i = 0; i < 8; i++) c(.022, .05, .16, '#7d858b', Math.cos(i * .785 + .4) * .5, Math.sin(i * .785 + .4) * .5); this.bx(x + s * .25, -.32, 0, .03, .04, .5, '#3a75b8'); return; }
      if (!he) { this.bx(x + s * .04, 0, 0, .05, 1.2, 1.2, '#aeb6bb'); this.bx(x + s * .09, 0, 0, .06, .5, .1, '#4b5157'); return; }
      for (const [y0, z0, y1, z1] of [[-he, -he, -he, he], [-he, he, he, he], [he, he, he, -he], [he, -he, -he, -he]]) this.quad(P(y0, z0), P(y1, z1), P(y1, z1, xo), P(y0, z0, xo), V(0, -(y0 + y1) / 2, -(z0 + z1) / 2).normalize(), '#dfe2e2');
      for (const q of [-1, 1]) { this.bx(x + s * .02, q * (he + .035), 0, .05, .07, he * 2 + .14, '#a5adb3'); this.bx(x + s * .02, 0, q * (he + .035), .05, he * 2 + .14, .07, '#a5adb3'); }
    });
    const Lr = b - a; // ceiling light strips and handrails
    for (const s of [-1, 1]) { const n = Math.max(1, Math.round(Lr / 1.5)); for (let i = 0; i < n; i++) { this.bx(a + Lr * (i + .5) / n, w - .07, s * (w - .07), Lr / n * .7, .07, .07, S.light, true); } for (let i = 0; i < n; i++) { const x = a + Lr * (i + .5) / n; if (rnd() < .8) { this.bx(x, -w + .09, s * (w - .09), Lr / n * .55, .035, .035, S.rail); } } }
    if (Lr > 3 && this.o.style !== 'cold') for (let i = 0; i < Lr / 1.6; i++) { // loose life: laptops, bags, cables
      const x = rnd(a + .5, b - .5), s = pick([-1, 1]); if ([...ports, ...holes].some(p => Math.abs(p.x - x) < .95)) continue; const y = rnd(-.4, .4);
      if (rnd() < .5 && !/sal|cold|sky/.test(this.o.style)) { this.bx(x, y, s * (w - .2), .36, .025, .26, '#2b2e32'); this.bx(x, y + .13, s * (w - .08), .36, .25, .025, '#6fb1e6', true); this.bx(x + .1, y - .05, s * (w - .1), .02, .02, .2, '#777'); }
      else { this.bx(x, y - .3, s * (w - .13), .4, .28, .22, pick(['#f0eee8', '#d9dcde', '#c7b48a', '#5f7fa8'])); }
      const c = new THREE.CatmullRomCurve3([V(x - .5, w - .1, s * (w - .1)), V(x - .3, .3, s * (w - .16)), V(x + .1, -.1, s * (w - .05)), V(x + .6, -.5, s * (w - .05))]); this.prop(new THREE.TubeGeometry(c, 14, .012, 5), pick(['#2f6fb5', '#d2b23c', '#333', '#c2482f']));
    }
    this.o.extra?.(this);
  }
  // a window in a wall: the panels around it, a square well if it has one, then the round hole
  pane(f, { x, s = 0, r, e, pit = e, deep = 0 }) {
    const { w } = this.o, S = this.S, [n, t] = F[f]; this.face(f, x - e, x + e, -w, s - pit, w, S.frame); this.face(f, x - e, x + e, s + pit, w, w, S.frame); if (e > pit) for (const q of [-1, 1]) this.face(f, x + q * (e + pit) / 2 - (e - pit) / 2, x + q * (e + pit) / 2 + (e - pit) / 2, s - pit, s + pit, w, S.frame);
    if (deep) this.tunnel(f, x, pit, w, w + deep, '#c4c8ca'); porthole(this, (a, b, d) => V(x + a).addScaledVector(n, w + deep + d).addScaledVector(t, s + b), pit, r, n, deep ? '#b4b9bc' : S.frame);
  }
  rim(f, x, h, w) { const [n, s] = F[f]; const P = (a, b) => V(x + a, 0, 0).addScaledVector(n, w - .02).addScaledVector(s, b); for (const q of [-1, 1]) { const c = P(0, q * (h + .035)), d = P(q * (h + .035), 0); const long = s.y ? [h * 2 + .14, .07, .05] : f === 'u' || f === 'd' ? [h * 2 + .14, .05, .07] : 0; this.bx(c.x, c.y, c.z, ...long, '#a5adb3'); this.bx(d.x, d.y, d.z, ...(s.y ? [.07, h * 2 + .14, .05] : [.07, .05, h * 2 + .14]), '#a5adb3'); } }
  mesh() {
    if (this.o.node) { const x = this.o.node, n = new Room({ L: x * 2, a: x - .75, b: x + .75, w: .72, h: .42, style: this.o.style, seed: 21, ends: [0, .42], ports: ['u', 'd', 'l', 'r'].map(f => ({ x, f, h: .42, d: x - .05 })) }); this.geos.push(...n.raw()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i);
    const all = mergeGeometries([g, ...this.geos], false); this.squeeze(all.attributes.position); const m = new THREE.Mesh(all, roomMat); m.userData.room = this; this.views = openings(this.o); const g2 = panes(this.views); if (g2) m.add(g2); return m;
  }
  // Rooms are square and hulls are round: ease every corner in under the skin. Open ports lead out to a neighbour, so those are left alone
  squeeze(P) {
    const { fit, w, node } = this.o, p = V(); if (!fit) return; const ports = [...this.o.ports, ...(node ? 'udlr' : '').split('').map(f => ({ f, x: node, h: .42 }))]; const out = { u: q => [q.y, q.z], d: q => [-q.y, q.z], r: q => [q.z, q.y], l: q => [-q.z, q.y] };
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); if (ports.some(q => { const [up, side] = out[q.f](p), h = (q.h || this.o.h) + .02; return !q.shut && up > w + .05 && Math.abs(p.x - q.x) < h && Math.abs(side) < h; })) continue; tuck(fit, p); P.setXYZ(i, p.x, p.y, p.z); }
  }
  raw() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return [g, ...this.geos]; }
}
// The round, narrow ways between modules (PMA-1, docking tunnels)
export function tube(L, h = .39) { return new Room({ L, w: h, a: 0, b: L, h, ends: [h, h], style: 'node', bay: 3 }); }

// Seven windows facing Earth. Local +x points down at the planet.
export class CupolaRoom extends Room {
  constructor() { super({ L: 1.5, w: 1.2, a: 0, b: 1.5, style: 'node', cupola: true, windows: [{ at: [1.28, 0, 0], dir: [1, 0, 0], r: .42 }] }); }
  shade(p) { return 1.05 - p.x * .22; }
  build() {
    const R = 1.32, R2 = .62, n = 6, P = (i, r, x) => V(x, r * Math.cos(i / n * 6.283 + .5236), r * Math.sin(i / n * 6.283 + .5236)), inn = (a, b, c) => a.clone().add(b).add(c).multiplyScalar(-1).setX(0).normalize();
    for (let i = 0; i < n; i++) {
      const a = P(i, R, -.12), b = P(i + 1, R, -.12), c = P(i + 1, R, .4), d = P(i, R, .4), e = P(i, R2, 1.24), f = P(i + 1, R2, 1.24), N = inn(a, b, c); this.quad(a, b, c, d, N, '#c9c4b4');
      const lerp = (p, q, t) => p.clone().lerp(q, t), m = .1; // frame around each side window
      const d1 = lerp(lerp(d, c, m), lerp(e, f, m * 1.5), .07), c1 = lerp(lerp(c, d, m), lerp(f, e, m * 1.5), .07), f1 = lerp(lerp(f, e, m * 1.5), lerp(c, d, m), .08), e1 = lerp(lerp(e, f, m * 1.5), lerp(d, c, m), .08);
      for (const q of [[d, c, c1, d1], [c, f, f1, c1], [f, e, e1, f1], [e, d, d1, e1]]) this.quad(...q, N, '#8f949a');
      const mid = lerp(a, b, .5).multiplyScalar(.96); this.bx(.1, mid.y, mid.z, .22, .16, .16, ['#33373c', '#d7d9da', '#2d6db3'][i % 3]); this.bx(.32, mid.y, mid.z, .05, .1, .1, '#c43d2c');
    }
    for (let i = 0; i < 24; i++) { const t = i / 24 * 6.283 + .5236, u = (i + 1) / 24 * 6.283 + .5236, h = a => { const q = ((a - .5236) % (6.283 / 6) + 6.283 / 6) % (6.283 / 6) - 6.283 / 12; return R2 * Math.cos(6.283 / 12) / Math.cos(q); }, r = .42; this.quad(V(1.24, h(t) * Math.cos(t), h(t) * Math.sin(t)), V(1.24, h(u) * Math.cos(u), h(u) * Math.sin(u)), V(1.28, r * Math.cos(u), r * Math.sin(u)), V(1.28, r * Math.cos(t), r * Math.sin(t)), V(-1), '#82878d'); }
    for (const s of [-1, 1]) { this.bx(.2, .75, s * .62, .3, .3, .03, '#1d2024'); this.bx(.2, .735, s * .62, .26, .02, .22, '#4aa3df', true); this.bx(.26, .5, s * .82, .05, .05, .22, '#24272b'); }
  }
}
