// Real windows: a round hole in the wall, a metal ring, glass, and a way to float right up to it. The sky and the station outside are
// drawn anyway, so an open hole shows the real Earth, stars and neighbours. NOTES.md says how to give a room some.
import * as THREE from 'three';
import { V, cut } from './parts.js';

export const WALL = { u: [V(0, 1, 0), V(0, 0, 1)], d: [V(0, -1, 0), V(0, 0, 1)], r: [V(0, 0, 1), V(0, 1, 0)], l: [V(0, 0, -1), V(0, 1, 0)] };
const RING = 40, sleeve = r => Math.min(.16, r * .6);
// Where a room's windows are, in the module's own metres: p the middle of the rim, n the way out, r the size. Two ways to write one:
//   { x, f, s, r }        in wall f (u d l r), x along the room and s off the middle line; or { end: 1, y, z, r } in the far wall.
//                         pit: h, deep: d   sinks it into a square well. The room cuts the hole and draws the ring.
//   { at: [x, y, z], dir: [x, y, z], r }   for a room with holes and rings of its own. bare: 1 leaves the glass out too.
export function openings(o) {
  return (o.windows || []).map(q => {
    if (q.at) return { q, p: V(...q.at), n: V(...q.dir).normalize(), r: q.r, own: 1 };
    if (q.end) return { q, p: V(o.b, q.y || 0, q.z || 0), n: V(1), r: q.r };
    const [n, s] = WALL[q.f]; return { q, p: V(q.x).addScaledVector(n, o.w + (q.deep || 0)).addScaledVector(s, q.s || 0), n: n.clone(), r: q.r };
  });
}
// Fills the square of half-width h around a round hole, then the short way through the wall. P(a, b, d) is a point in the wall, d outward
export function porthole(room, P, h, r, n, tint) {
  const inn = n.clone().negate(), deep = sleeve(r), edge = t => { const c = Math.cos(t), s = Math.sin(t), k = h / Math.max(Math.abs(c), Math.abs(s)); return [c * k, s * k]; };
  for (let i = 0; i < RING; i++) {
    const t = i / RING * 6.2832, u = (i + 1) / RING * 6.2832, [a0, b0] = edge(t), [a1, b1] = edge(u), c = q => [Math.cos(q) * r, Math.sin(q) * r], [c0, d0] = c(t), [c1, d1] = c(u);
    room.quad(P(a0, b0, 0), P(a1, b1, 0), P(c1, d1, 0), P(c0, d0, 0), inn, tint);
    const mid = P(0, 0, 0).sub(P((c0 + c1) / 2, (d0 + d1) / 2, 0)).normalize(); room.quad(P(c0, d0, 0), P(c1, d1, 0), P(c1, d1, deep), P(c0, d0, deep), mid, '#6d7378');
  }
  const m = new THREE.Matrix4().makeBasis(P(1, 0, 0).sub(P(0, 0, 0)), P(0, 1, 0).sub(P(0, 0, 0)), n).setPosition(P(0, 0, 0)), put = (g, c) => { if (m.determinant() < 0) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]]; } room.prop(g.applyMatrix4(m), c); };
  const wide = Math.min(r * .3, .07), L = [[r, 0], [r, -.028], [r + wide * .25, -.036], [r + wide * .85, -.036], [r + wide, -.026], [r + wide, 0]].map(p => new THREE.Vector2(...p)); put(new THREE.LatheGeometry(L.reverse(), RING).rotateX(Math.PI / 2), '#a9afb4');
  const N = r > .3 ? 20 : 12; for (let i = 0; i < N; i++) { const t = (i + .5) / N * 6.2832, k = r + wide * .56; put(new THREE.CylinderGeometry(wide * .13, wide * .13, .012, 6).rotateX(Math.PI / 2).translate(Math.cos(t) * k, Math.sin(t) * k, -.04), '#5f656a'); }
}
let glassMat; function glass() { // almost nothing in the middle, a cool tint and a soft streak of room light near the edge
  if (glassMat) return glassMat; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  let q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(150,190,205,.03)'); q.addColorStop(.72, 'rgba(150,195,205,.06)'); q.addColorStop(.93, 'rgba(120,175,185,.26)'); q.addColorStop(1, 'rgba(60,95,105,.7)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  q = g.createLinearGradient(40, 20, 120, 120); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(.5, 'rgba(255,255,255,.13)'); q.addColorStop(.56, 'rgba(255,255,255,.02)'); q.addColorStop(.62, 'rgba(255,255,255,.09)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return glassMat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, clippingPlanes: [cut] });
}
// One mesh with a pane for every window of a room; hang it on the room
export function panes(list) {
  const P = [], U = [], I = []; for (const { q, p, n, r } of list) { if (q.bare) continue;
    const c = p.clone().addScaledVector(n, q.at ? 0 : sleeve(r)), a = V(Math.abs(n.x) > .9 ? 0 : 1, 0, Math.abs(n.x) > .9 ? 1 : 0).cross(n).normalize(), b = n.clone().cross(a), j = P.length / 3; P.push(c.x, c.y, c.z); U.push(.5, .5);
    for (let i = 0; i <= RING; i++) { const t = i / RING * 6.2832, v = c.clone().addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r); P.push(v.x, v.y, v.z); U.push(.5 + Math.cos(t) * .5, .5 + Math.sin(t) * .5); if (i) I.push(j, j + i + 1, j + i); } }
  if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = new THREE.Mesh(g, glass()); m.renderOrder = 3; m.userData.pane = true; return m;
}
export const nose = r => Math.max(.05, r * .35); // how far from the rim your eyes stop
