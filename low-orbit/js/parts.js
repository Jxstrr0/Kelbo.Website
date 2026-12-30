// Building blocks. Everything is in metres. Each piece is built along its own +x axis, starting at the docking end.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hullTextures, rnd, srand, pick } from './textures.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Q = (ax, a) => new THREE.Quaternion().setFromAxisAngle(ax, a);
// fwd = direction of flight, zen = away from Earth, nad = toward Earth, stbd / port = right / left
export const DIR = { fwd: Q(V(0, 1), 0), aft: Q(V(0, 1), Math.PI), stbd: Q(V(0, 1), -Math.PI / 2), port: Q(V(0, 1), Math.PI / 2), zen: Q(V(0, 0, 1), Math.PI / 2), nad: Q(V(0, 0, 1), -Math.PI / 2) };
export const FACE = { u: 0, r: Math.PI / 2, d: Math.PI, l: Math.PI * 1.5 };

/* ---------- clipping: scan peels hulls to glass, cut slices the top off ---------- */
export const scan = new THREE.Plane(V(-1, 0, 0), 1e4);     // keeps x < constant
export const scanInv = new THREE.Plane(V(1, 0, 0), -1e4);  // keeps x > constant
export const cut = new THREE.Plane(V(0, -1, 0), 1e4);      // keeps y < constant

export const CUT_AWAY = 3; // the layer for pieces that are wholly cut away: not drawn, but a finger still finds them

export let M, glass, picked, liner;
export function makeMaterials(blanket) {
  blanket.wrapS = blanket.wrapT = THREE.RepeatWrapping; blanket.anisotropy = 8; const crease = k => ({ normalMap: blanket, normalScale: new THREE.Vector2(k, k) });
  const t = hullTextures();
  const S = (o, b = 0) => { const m = new THREE.MeshStandardMaterial({ clippingPlanes: [scan, cut], clipShadows: true, ...o }); if (b) m.bumpScale = b; return m; };
  M = {
    us: S({ map: t.us, bumpMap: t.usB, roughness: .52, metalness: .28 }, 1.2),
    jem: S({ map: t.jem, bumpMap: t.jemB, roughness: .36, metalness: .62 }, 1.2),
    ru: S({ map: t.ru, ...crease(0.9), roughness: .82, metalness: .04 }),
    soy: S({ map: t.soy, ...crease(1), roughness: .8, metalness: .05 }),
    grn: S({ map: t.grn, ...crease(1), roughness: .8, metalness: .05 }),
    gold: S({ map: t.gold, ...crease(1.1), roughness: .34, metalness: .75 }),
    white: S({ map: t.wht, bumpMap: t.usB, roughness: .55, metalness: .05 }, .5),
    truss: S({ color: '#a9abad', roughness: .42, metalness: .65 }),
    grey: S({ color: '#6d7175', roughness: .55, metalness: .45 }),
    dark: S({ color: '#1b1c1f', roughness: .5, metalness: .3 }),
    pane: S({ color: '#0a1220', roughness: .08, metalness: .85 }),
    brown: S({ color: '#4a372c', roughness: .75 }),
    orange: S({ color: '#e0662a', roughness: .6 }),
    red: S({ color: '#b32c22', roughness: .6 }),
    fabric: S({ color: '#d9d4c6', roughness: .9, ...crease(1) }),
    saw: S({ map: t.saw, roughness: .32, metalness: .35 }),
    sawB: S({ map: t.sawB, roughness: .55, metalness: .3 }),
    ro: S({ map: t.ro, roughness: .3, metalness: .4 }),
    roB: S({ color: '#b9bcc2', roughness: .6, metalness: .3 }),
    ruS: S({ map: t.ruS, roughness: .3, metalness: .4 }),
    ruSB: S({ map: t.rad, color: '#b9bbb2', roughness: .7 }),
    rad: S({ map: t.rad, roughness: .35, metalness: .05, side: THREE.DoubleSide }),
    suit: S({ vertexColors: true, roughness: .72, metalness: .02 }),
    visor: S({ color: '#e0a63a', roughness: .06, metalness: 1 }),
    nodeR: S({ map: t.ru, ...crease(0.9), roughness: .82, metalness: .04 }), nodeW: S({ map: t.wht, roughness: .55, metalness: .05 }), nodeF: S({ color: '#cfcabc', roughness: .9, ...crease(1.3) }),
    lamp: new THREE.MeshBasicMaterial({ color: '#fff3d6', clippingPlanes: [scan, cut] }),
  };
  const fres = (col, base, k, side) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, clipping: true, clippingPlanes: [scanInv, cut], blending: THREE.AdditiveBlending,
    uniforms: { c: { value: new THREE.Color(col) }, b: { value: base }, k: { value: k } },
    vertexShader: `varying vec3 n,v;
#include <clipping_planes_pars_vertex>
void main(){ vec4 mvPosition=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=-mvPosition.xyz; gl_Position=projectionMatrix*mvPosition;
#include <clipping_planes_vertex>
}`,
    fragmentShader: `uniform vec3 c; uniform float b,k; varying vec3 n,v;
#include <clipping_planes_pars_fragment>
void main(){
#include <clipping_planes_fragment>
 float f=1.-abs(dot(normalize(n),normalize(v))); gl_FragColor=vec4(c,b+k*pow(f,2.6)); }`,
  });
  glass = fres('#7fc4ff', .035, .62, THREE.FrontSide);
  glass.faint = fres('#7fc4ff', .03, .16, THREE.FrontSide);
  picked = new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: .26, depthWrite: false, clippingPlanes: [cut], polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  liner = new THREE.MeshBasicMaterial({ color: '#8f9499', side: THREE.BackSide, clippingPlanes: [scan, cut] });
  M.liner = liner;
  return M;
}
const HULLS = new Set(['us', 'jem', 'ru', 'soy', 'grn', 'gold', 'white', 'fabric', 'brown', 'nodeR', 'nodeW', 'nodeF']);
const FAINT = new Set(['saw', 'sawB', 'ro', 'roB', 'ruS', 'ruSB', 'rad', 'truss', 'grey']);

/* Adds the hidden twins a mesh needs for X-ray and cutaway. */
export function twins(root) {
  const list = []; root.traverse(o => o.isMesh && !o.userData.twin && o.material !== M.pane2 && list.push(o));
  for (const o of list) {
    const key = o.userData.mat; o.castShadow = o.receiveShadow = true; o.userData.solid = true;
    const g = new THREE.Mesh(o.geometry, FAINT.has(key) ? glass.faint : glass); g.userData.twin = 'glass'; g.visible = false; g.renderOrder = 5; o.add(g);
    if (HULLS.has(key)) { const l = new THREE.Mesh(o.geometry, liner); l.userData.twin = 'liner'; l.visible = false; o.add(l); }
  }
}

export class B {
  constructor(s = 1) { this.g = {}; this.prof = null; srand(s * 131 + 7); }
  add(mat, geo, m) {
    if (m) geo.applyMatrix4(m);
    if (!geo.index) { const n = geo.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; geo.setIndex(new THREE.BufferAttribute(a, 1)); }
    for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) geo.deleteAttribute(k);
    (this.g[mat] ||= []).push(geo); return this;
  }
  mesh(group = new THREE.Group()) {
    for (const [k, a] of Object.entries(this.g)) { const m = new THREE.Mesh(mergeGeometries(a, false), M[k]); m.userData.mat = k; group.add(m); }
    twins(group); return group;
  }
  // tube along x from x0 (radius r0) to x1 (radius r1)
  cyl(mat, x0, x1, r0, r1 = r0, { y = 0, z = 0, seg = 40, cap = 0 } = {}) {
    const L = x1 - x0, g = new THREE.CylinderGeometry(r1, r0, L, seg, 1, !cap); g.rotateZ(-Math.PI / 2); g.translate((x0 + x1) / 2, y, z);
    const uv = g.attributes.uv, R = Math.max(r0, r1) * 6.283 / 4; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, Math.round(R * 2) / 2), uv.getY(i) * L / 4 + x0 / 4);
    return this.add(mat, g);
  }
  // flat ring facing +x (s=1) or -x (s=-1)
  ring(mat, x, a, b, s = 1, { y = 0, z = 0, seg = 40 } = {}) { const g = a > 0 ? new THREE.RingGeometry(a, b, seg) : new THREE.CircleGeometry(b, seg); g.rotateY(s * Math.PI / 2); g.translate(x, y, z); return this.add(mat, g); }
  box(mat, x, y, z, a, b, c, rot) { const g = new THREE.BoxGeometry(a, b, c); const uv = g.attributes.uv, m = Math.max(a, b, c); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * m / 4, uv.getY(i) * m / 4); if (rot) g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]); g.translate(x, y, z); return this.add(mat, g); }
  ball(mat, x, y, z, r, seg = 28) { const g = new THREE.SphereGeometry(r, seg, seg * .6 | 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(r * 1.6 + .5), uv.getY(i) * Math.round(r + .5)); g.translate(x, y, z); return this.add(mat, g); }
  rod(mat, p, q, r = .05, seg = 5) { const d = q.clone().sub(p), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, seg, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1), d.normalize())); g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2); return this.add(mat, g); }
  dish(mat, x, y, z, r, dir) { const g = new THREE.SphereGeometry(r * 1.4, 20, 6, 0, 6.283, 0, .8); g.translate(0, -r * 1.4, 0); g.rotateX(Math.PI); const g2 = g.clone(); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1), dir.clone().normalize()); for (const h of [g, g2]) h.applyQuaternion(q).translate(x, y, z); const ix = g2.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; const n = g2.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return this.add(mat, g).add(mat, g2); }
  // tube wall with square doorways cut in it. holes: [{x, f:'u|r|d|l', h: half width}]
  skin(mat, x0, x1, r, holes = [], seg = 44) {
    const T = [], X = [x0, x1]; for (let i = 0; i <= seg; i++) T.push(i / seg * Math.PI * 2);
    const hs = holes.map(h => { const c = FACE[h.f], a = Math.asin(Math.min(.95, h.h / r)); X.push(h.x - h.h, h.x + h.h); for (const e of [c - a, c + a]) T.push((e + Math.PI * 2) % (Math.PI * 2)); return { c, a, x: h.x, h: h.h }; });
    T.sort((a, b) => a - b); X.sort((a, b) => a - b);
    const p = [], n = [], u = [], ix = [];
    for (let i = 0; i < T.length - 1; i++) for (let j = 0; j < X.length - 1; j++) {
      const a = T[i], b = T[i + 1], c = X[j], d = X[j + 1]; if (b - a < 1e-6 || d - c < 1e-6) continue;
      const m = (a + b) / 2, q = (c + d) / 2;
      if (hs.some(h => Math.abs(q - h.x) < h.h && Math.abs(Math.atan2(Math.sin(m - h.c), Math.cos(m - h.c))) < h.a)) continue;
      const k = p.length / 3; for (const [t, x] of [[a, c], [a, d], [b, d], [b, c]]) { p.push(x, r * Math.cos(t), r * Math.sin(t)); n.push(0, Math.cos(t), Math.sin(t)); u.push(t * r / 4, x / 4); }
      ix.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    return this.add(mat, g);
  }
  // a short collar around a side doorway
  collar(mat, x, f, r0, r1, rad) { const g = new THREE.CylinderGeometry(rad, rad * 1.06, r1 - r0, 32, 1, true); g.translate(0, (r0 + r1) / 2, 0); const e = new THREE.RingGeometry(rad * .86, rad, 32); e.rotateX(-Math.PI / 2).translate(0, r1, 0); const m = new THREE.Matrix4().makeRotationX(FACE[f]).setPosition(x, 0, 0); return this.add(mat, g, m).add('grey', e, m); }
  // hull radius at x, so gear sits on the skin even where the tube narrows
  at(x, r) { const P = this.prof; if (!P) return r; for (let i = 0; i < P.length - 1; i++) if (x >= P[i][0] && x <= P[i + 1][0] && P[i + 1][0] > P[i][0]) { const k = (x - P[i][0]) / (P[i + 1][0] - P[i][0]); return P[i][1] + (P[i + 1][1] - P[i][1]) * k; } return r; }
  bell(x0, x1, r0, r1, o = {}) { this.cyl('dark', x0, x1, r0, r1, o); const g = this.g.dark.at(-1).clone(), ix = g.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); return this.add('grey', g).ring('dark', x0 + (x1 - x0) * .2, 0, r0 + (r1 - r0) * .2, 1, o); }
  // handrails around the outside
  rails(x0, x1, r, n = 6, mat = 'gold') { for (let i = 0; i < n; i++) { const t = i / n * 6.283 + .35, c = Math.cos(t), s = Math.sin(t); for (let x = x0 + rnd(.6); x < x1 - 1; x += rnd(1.7, 2.8)) { const L = Math.min(1.3, x1 - x - .1), q = this.at(x, r), w = this.at(x + L, r); if (Math.abs(q - w) > .02) continue; this.rod(mat, V(x, c * (q + .13), s * (q + .13)), V(x + L, c * (q + .13), s * (q + .13)), .025, 4); for (const e of [x + .06, x + L - .06]) this.rod(mat, V(e, c * q, s * q), V(e, c * (q + .13), s * (q + .13)), .02, 4); } } return this; }
  // scattered small gear: boxes, antennas, trunnion pins
  bits(x0, x1, r, n = 10, mats = ['white', 'grey', 'gold']) { for (let i = 0; i < n; i++) { const t = rnd(6.283), x = rnd(x0, x1), s = rnd(.14, .42), g = new THREE.BoxGeometry(s * rnd(1, 2), .16, s); g.translate(0, this.at(x, r) + .06, 0); this.add(pick(mats), g, new THREE.Matrix4().makeRotationX(t).setPosition(x, 0, 0)); } return this; }
  pins(xs, r) { for (const x of xs) for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(.08, .08, .34, 10); g.rotateX(Math.PI / 2).translate(x, .3, s * (r + .14)); this.add('truss', g); } return this; }
  panel(front, back, cx, cy, cz, L, W, { axis = 'x', th = .04 } = {}) { // sun-facing sheet: length along x (or z), normal +y
    for (const [m, s] of [[front, 1], [back, -1]]) { const g = new THREE.PlaneGeometry(L, W); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i) * W); g.rotateX(-s * Math.PI / 2); if (axis === 'z') g.rotateY(Math.PI / 2); g.translate(cx, cy + s * th / 2, cz); this.add(m, g); } return this;
  }
}

/* ---------- pressurised modules ---------- */
export function usModule(b, L, r, { mat = 'us', holes = [], endR = 1.05, bits = 12, rails = 6, pins = true, open = [.92, .92] } = {}) {
  const e = .5; b.skin(mat, e, L - e, r, holes.map(h => ({ ...h, h: .76 })));
  b.cyl(mat, .12, e, endR + .1, r).cyl(mat, L - e, L - .12, r, endR + .1);
  b.cyl('grey', 0, .14, endR, endR + .1).cyl('grey', L - .14, L, endR + .1, endR);
  b.ring('grey', .005, open[0], endR, -1).ring('grey', L - .005, open[1], endR, 1);
  for (const x of [e, L - e]) b.cyl('truss', x - .05, x + .05, r + .035);
  for (const h of holes) b.collar('truss', h.x, h.f, r - .12, r + .1, .98);
  b.rails(e, L - e, r, rails).bits(e + .3, L - e - .3, r, bits); if (pins) b.pins([L * .22, L * .78], r);
}
// A tube described as steps: [[x, radius], ...]. Russian, Chinese and early American hulls are all built this way.
export function stepped(b, steps, mat = 'ru', { holes = [], bands = true, open = .6 } = {}) {
  b.prof = steps;
  for (let i = 0; i < steps.length - 1; i++) {
    const [x0, r0, m] = steps[i], [x1, r1] = steps[i + 1], k = m || mat;
    if (x1 - x0 < .001) { b.ring(k, x0, Math.min(r0, r1), Math.max(r0, r1), r1 > r0 ? -1 : 1); continue; }
    const hs = holes.filter(h => h.x > x0 && h.x < x1);
    if (Math.abs(r0 - r1) < .001) b.skin(k, x0, x1, r0, hs.map(h => ({ h: .5, ...h }))); else b.cyl(k, x0, x1, r0, r1);
    if (bands && i) b.cyl('grey', x0 - .04, x0 + .04, r0 + .025);
    for (const h of hs) b.collar('truss', h.x, h.f, r0 - .15, r0 + (h.out || .16), h.c || .66);
  }
  const a = steps[0], z = steps[steps.length - 1]; if (a[1] > open) b.ring('grey', a[0], open, a[1], -1); if (z[1] > open) b.ring('grey', z[0], open, z[1], 1);
}
// Hinged Soviet-style wing pair, reaching out along +z and -z
export function wings(b, x, span, w, { y = 0, root = 2, segs = 4, mats = ['ruS', 'ruSB'], tilt = 0, sides = [1, -1] } = {}) {
  const L = (span / 2 - root); for (const s of sides) { const g = L / segs;
    b.rod('truss', V(x, y, s * (root - .9)), V(x, y, s * (root + .1)), .09, 8);
    for (let i = 0; i < segs; i++) { const c = s * (root + g * (i + .5)); b.panel(mats[0], mats[1], x, y, c, g - .1, w, { axis: 'z' }); b.box('truss', x - w / 2, y, c, .06, .07, g - .08).box('truss', x + w / 2, y, c, .06, .07, g - .08).box('truss', x, y, c - s * g / 2, w, .07, .06); }
    b.box('truss', x, y, s * span / 2, w, .07, .06); } }

/* ---------- ISS hardware ---------- */
export function trussSeg(b, z0, z1, { front = true, gear = 14, end = false } = {}) {
  const C = [[-1.35, 1.65], [1.35, 1.65], [2.2, .15], [1.45, -1.7], [-1.45, -1.7], [-2.2, .15]], L = z1 - z0, n = Math.max(1, Math.round(Math.abs(L) / 2.25)), P = (i, z) => V(C[i % 6][0], C[i % 6][1], z);
  for (let i = 0; i < 6; i++) b.rod('truss', P(i, z0), P(i, z1), .09, 6);
  for (let k = 0; k <= n; k++) { const z = z0 + L * k / n; for (let i = 0; i < 6; i++) b.rod('truss', P(i, z), P(i + 1, z), .065, 5); if (k < n) for (let i = 0; i < 6; i++) b.rod('truss', P(i + (k % 2), z), P(i + 1 - (k % 2), z + L / n), .045, 4); }
  for (let i = 0; i < gear; i++) { const z = rnd(Math.min(z0, z1) + .8, Math.max(z0, z1) - .8); const bx = rnd(-1, 1), by = pick([-.9, .1, 1.15]) + rnd(-.2, .2); b.box(pick(['white', 'white', 'us', 'grey', 'gold']), bx, by, z, rnd(.6, 1.5), rnd(.4, .9), rnd(.6, 1.5)); const near = [...C].sort((p, q) => Math.hypot(p[0] - bx, p[1] - by) - Math.hypot(q[0] - bx, q[1] - by)); for (const q of near.slice(0, 2)) b.rod('truss', V(bx, by, z), V(q[0], q[1], z), .045, 4); }
  if (front) for (const y of [.75, -.45]) b.box('truss', 2.28, y, (z0 + z1) / 2, .12, .16, Math.abs(L));
}
// One of the eight big wings: s = which way it reaches (+x or -x), zc = distance along the truss
export function sawWing(b, s, zc) {
  b.cyl('dark', Math.min(s * .9, s * 2.4), Math.max(s * .9, s * 2.4), .55, .55, { z: zc, seg: 18, cap: 1 });
  const x0 = 2.4, x1 = 34.4, h = .36; const c = [[h, h], [h, -h], [-h, -h], [-h, h]];
  for (const [y, z] of c) b.rod('truss', V(s * x0, y - .1, zc + z), V(s * x1, y - .1, zc + z), .035, 4);
  for (let i = 0; i < 28; i++) { const a = x0 + (x1 - x0) * i / 28, e = x0 + (x1 - x0) * (i + 1) / 28; for (let k = 0; k < 4; k++) { const [y, z] = c[k], [y2, z2] = c[(k + 1) % 4]; b.rod('truss', V(s * a, y - .1, zc + z), V(s * e, y2 - .1, zc + z2), .02, 3); } }
  for (const o of [-1, 1]) { b.panel('saw', 'sawB', s * 18.6, .18, zc + o * 3.05, 31.4, 4.57); b.box('white', s * 2.75, .15, zc + o * 3.05, .42, .3, 4.7).box('white', s * 34.4, .15, zc + o * 3.05, .3, .2, 4.7); }
}
export function rosa(b, s, zc) { // roll-out array laid over the old wing, tipped up 10 degrees
  const a = 10 * Math.PI / 180, L = 18.3, x0 = 2.6, y0 = 1.15, rot = s > 0 ? a : -a, cx = s * (x0 + Math.cos(a) * L / 2), cy = y0 + Math.sin(a) * L / 2, t = new B(2);
  t.panel('ro', 'roB', 0, 0, 0, L, 5.9); for (const e of [-1, 1]) t.box('white', 0, 0, e * 3.02, L, .13, .13);
  t.box('white', s * L / 2, 0, 0, .3, .3, 6.2).box('white', -s * L / 2, 0, 0, .4, .4, 6.2);
  const m = new THREE.Matrix4().makeRotationZ(rot).setPosition(cx, cy, zc); for (const [k, l] of Object.entries(t.g)) for (const g of l) b.add(k, g, m);
  for (const e of [-.8, .8]) b.rod('truss', V(s * 1.6, .3, zc + e), V(s * 2.7, 1.1, zc + e * 2), .06);
}
export function pma(b) { b.cyl('dark', 0, .35, 1, 1).cyl('dark', .35, 1.6, 1, .72).cyl('grey', 1.6, 1.86, .8, .8).ring('grey', 1.86, .5, .8, 1); b.bits(.4, 1.4, .85, 6, ['grey', 'white']); for (let i = 0; i < 3; i++) { const t = i * 2.094; b.box('truss', 1.95, Math.cos(t) * .62, Math.sin(t) * .62, .22, .16, .3, [-t, 0, 0]); } }
export function ida(b) { b.cyl('white', 0, .5, .8, .95).cyl('white', .5, 1.05, .95, .78).ring('grey', 1.05, .5, .78, 1).ring('dark', .9, 0, .55, 1); for (let i = 0; i < 3; i++) { const t = i * 2.094 + .5; b.box('grey', 1.12, Math.cos(t) * .62, Math.sin(t) * .62, .2, .18, .32, [-t, 0, 0]); } }

/* ---------- visiting ships, nose at x = 0 ---------- */
export function soyuz(b, cargo = false, m = 'soy') {
  b.cyl('grey', 0, .35, .45, .6);
  if (cargo) { b.cyl(m, .35, .7, .6, 1.05).cyl(m, .7, 2.6, 1.1).cyl(m, 2.6, 2.95, 1.1, .85).cyl(m, 2.95, 4.9, .85, 1.05); }
  else { b.ball(m, 1.45, 0, 0, 1.13).cyl('grey', 2.4, 2.65, .62, .62); const pr = [[2.65, .7], [2.9, .86], [3.6, 1.02], [4.4, 1.09], [4.7, 1.09]]; for (let i = 0; i < 4; i++) b.cyl(m, pr[i][0], pr[i + 1][0], pr[i][1], pr[i + 1][1]); b.cyl('pane', 3.4, 3.42, .2, .2, { y: 1 }); }
  b.cyl('white', 4.7, 4.95, 1.1).cyl(m, 4.95, 6.6, 1.1, 1.12).cyl('white', 6.6, 7.2, 1.12, 1.36).ring('grey', 7.2, 0, 1.36, 1).bell(7.2, 7.6, .28, .46);
  wings(b, 5.9, 10.6, 1.05, { root: 1.5, segs: 4 }); b.rod('grey', V(1.2, 1.1, 0), V(.6, 1.9, 0), .03).dish('white', .6, 1.9, 0, .3, V(-1, .2, 0)); b.rod('grey', V(2, 0, 1), V(1.1, .2, 2), .03);
}
export function dragon(b) {
  b.cyl('grey', 0, .25, .7).cyl('white', .25, .8, .8, 1.2).cyl('white', .8, 3.9, 1.2, 1.95).cyl('white', 3.9, 4.35, 1.95, 1.95).cyl('dark', 4.35, 4.5, 1.95, 1.85);
  for (const t of [.6, 2.54, 3.74, 5.68]) { const g = new THREE.CapsuleGeometry(.42, 1.7, 6, 14); g.rotateZ(-Math.PI / 2 + .24).translate(2.9, 1.65, 0); b.add('white', g, new THREE.Matrix4().makeRotationX(t)); }
  for (const t of [-.4, .4]) { const g = new THREE.CircleGeometry(.26, 20); g.rotateX(-Math.PI / 2).rotateZ(.24).translate(2.2, 1.6, 0); b.add('pane', g, new THREE.Matrix4().makeRotationX(t)); }
  const h = new THREE.CylinderGeometry(1.96, 1.96, 3.4, 30, 1, true, 0, Math.PI); h.rotateZ(-Math.PI / 2).translate(6.3, 0, 0); const h2 = h.clone().applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI)); b.add('dark', h).add('white', h2);
  b.cyl('white', 4.5, 4.7, 1.96); for (let i = 0; i < 4; i++) b.box('white', 7, 0, 0, 2, .08, 1.1, [0, 0, 0]).g.white.at(-1).translate(0, 0, 2.4).applyMatrix4(new THREE.Matrix4().makeRotationX(i * Math.PI / 2 + .785));
  b.ring('dark', 7.98, 0, 1.94, 1); const n = new THREE.SphereGeometry(.95, 20, 10, 0, 6.283, 0, 1.4); n.rotateZ(-.6).translate(.4, 1.9, 0); b.add('white', n);
}
export function cygnus(b) { b.cyl('grey', 0, .3, 1.05).cyl('white', .3, .7, 1.05, 1.53).cyl('white', .7, 6.2, 1.53).cyl('white', 6.2, 6.6, 1.53, 1.3).cyl('gold', 6.6, 7.7, 1.3).bell(7.7, 8.2, .25, .45).ring('grey', 7.7, 0, 1.3, 1); b.rails(.8, 6, 1.53, 4); for (const s of [-1, 1]) { b.rod('truss', V(7.1, 0, s * 1.2), V(7.1, 0, s * 2.2), .06); for (const [m, d] of [['ruS', -1], ['gold', 1]]) { const g = new THREE.CircleGeometry(1.87, 10); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3.7, uv.getY(i) * 3.7); g.rotateY(d * Math.PI / 2).translate(7.1 + d * .03, 0, s * 4); b.add(m, g); } } }
export function shuttle(b) { // nose toward +y, payload bay facing the station (-x), docking ring at the origin
  const X = 4.1, S = (y0, y1, r0, r1) => { for (const [m, a] of [['dark', .25], ['white', Math.PI - .25]]) { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, 20, 1, true, a, a < 1 ? Math.PI - .5 : Math.PI + .5); g.scale(.95, 1, 1).translate(X, (y0 + y1) / 2, 0); b.add(m, g); } };
  S(-19, -9.8, 2.75, 2.75); const bay = new THREE.CylinderGeometry(2.7, 2.7, 18.3, 24, 1, true, 0, Math.PI); bay.translate(X, -.65, 0); b.add('dark', bay); const inb = new THREE.CylinderGeometry(2.55, 2.55, 18.3, 24, 1, true, 0, Math.PI).translate(X, -.65, 0); const ix = inb.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; b.add('ru', inb);
  for (const y of [-9.8, 8.5]) { const c = new THREE.CircleGeometry(2.6, 24); c.rotateX(y < 0 ? -Math.PI / 2 : Math.PI / 2).translate(X, y, 0); b.add('white', c); }
  S(8.5, 13.6, 2.75, 2.6); S(13.6, 16, 2.6, 1.9); S(16, 17.6, 1.9, .9); const nose = new THREE.SphereGeometry(.92, 20, 12); nose.translate(X, 17.5, 0); b.add('dark', nose);
  for (const s of [-1, 1]) { const d = new THREE.CylinderGeometry(2.7, 2.7, 18.2, 12, 1, true, Math.PI, Math.PI / 2); const g = new THREE.PlaneGeometry(4.2, 18.2); g.rotateY(-s * 2.094).translate(X - 1.2, -.65, s * 4.35); b.add('rad', g);
    const w = new THREE.Shape(); w.moveTo(0, 9); w.lineTo(3.2, 0); w.lineTo(9.2, -8.6); w.lineTo(9.2, -11.6); w.lineTo(0, -12.5); const e = new THREE.ExtrudeGeometry(w, { depth: .5, bevelEnabled: false }); e.rotateY(-Math.PI / 2); if (s < 0) e.scale(1, 1, -1); e.translate(X + 2.2, -5.2, s * 2.4); if (s < 0) { const p = e.attributes.position, a = p.array; for (let i = 0; i < p.count; i += 3) for (let k = 0; k < 3; k++) { const t = a[i * 3 + k]; a[i * 3 + k] = a[i * 3 + 3 + k]; a[i * 3 + 3 + k] = t; } e.computeVertexNormals(); } b.add('dark', e.clone().translate(.12, 0, 0)).add('white', e);
    const o = new THREE.CapsuleGeometry(1.15, 4.6, 8, 18); o.translate(X - 2.3, -16.2, s * 1.9); b.add('white', o); const n2 = new THREE.CylinderGeometry(.55, 1.15, 2.4, 20, 1, true); n2.translate(X + .5, -20.2, s * 1.35); b.add('dark', n2); }
  const n1 = new THREE.CylinderGeometry(.55, 1.15, 2.4, 20, 1, true); n1.translate(X - 1.5, -20.2, 0); b.add('dark', n1);
  const f = new THREE.Shape(); f.moveTo(0, -11.5); f.lineTo(-7.8, -18.6); f.lineTo(-7.8, -21.4); f.lineTo(0, -19.6); const fe = new THREE.ExtrudeGeometry(f, { depth: .4, bevelEnabled: false }); fe.translate(X - 2.4, 0, -.2); b.add('white', fe);
  for (const z of [-.95, -.35, .35, .95]) b.box('pane', X - 1.75, 14.9, z, .1, .8, .5, [0, 0, .35]);
  b.cyl('white', 0, 2.2, .82, .95).cyl('grey', 2.2, 2.6, 1.3); b.box('white', X, 4.6, 0, 3, 7.6, 3.4);
}
export function apollo(b) { b.cyl('grey', 0, .4, .45, .6).cyl('jem', .4, 3.4, .6, 1.95).cyl('us', 3.4, 10.9 - 2.6, 1.95).ring('grey', 8.3, 0, 1.95, 1).bell(8.3, 11, .45, 1.2); for (let i = 0; i < 4; i++) { const g = new THREE.BoxGeometry(.9, .2, .5); g.translate(5, 2, 0); b.add('grey', g, new THREE.Matrix4().makeRotationX(i * Math.PI / 2 + .4)); } b.dish('white', 8, -2.8, 0, .5, V(-1, -.3, 0)); b.rod('grey', V(8, -1.9, 0), V(8, -2.8, 0), .05); }
export function tks(b) { stepped(b, [[0, .7], [.5, 1.2], [1.6, 1.45], [6, 1.45], [7, 2.05], [10.4, 2.05], [11, 1.4], [13, 1.2]], 'grn'); wings(b, 7.6, 17, 2.8, { root: 2.6, segs: 4 }); b.bits(1.6, 10, 1.6, 14); }

/* ---------- arms ---------- */
export function arm(len = 7.1, r = .19, mat = 'white') { // two booms with joints; returns {root, yaw, sh, el, wr, tip}
  const N = name => Object.assign(new THREE.Group(), { name }), yaw = N('yaw'), sh = N('sh'), el = N('el'), wr = N('wr'), tip = N('tip');
  const joint = g => { const b = new B(3); b.cyl('white', -.28, .28, .24, .24, { cap: 1, seg: 16 }); const m = b.mesh(); m.rotation.y = Math.PI / 2; g.add(m); };
  let b = new B(4); b.box('grey', 0, .15, 0, .7, .3, .7).rod('white', V(0, 0, 0), V(0, 1, 0), .22, 14); yaw.add(b.mesh()); sh.position.y = 1; yaw.add(sh); joint(sh);
  for (const [g, nx] of [[sh, el], [el, wr]]) { b = new B(5); b.cyl(mat, 0, len, r, r, { seg: 16 }).cyl('grey', len * .3, len * .3 + .12, r + .02).cyl('grey', len * .7, len * .7 + .12, r + .02).box('white', len * .5, r + .1, 0, .3, .2, .24); g.add(b.mesh()); nx.position.x = len; g.add(nx); joint(nx); }
  b = new B(6); b.cyl('white', 0, 1.1, .2).cyl('dark', 1.1, 1.4, .26, .2); wr.add(b.mesh()); tip.position.x = 1.4; wr.add(tip);
  return { root: yaw, yaw, sh, el, wr, tip };
}
