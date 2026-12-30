// The picture on a fact card: the part itself, drawn once with the page's own 3D engine and turned into an engraving,
// white lines that swell where the light is stronger, the way stamps are printed. Nothing is downloaded for it.
import * as THREE from 'three';
import { isDrawn } from './station.js';

const PITCH = 5; // device pixels from line to line
const facing = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }); let last = []; // the materials of the last picture, kept until the next one so its shaders aren't built again

// el: a part, or { parts, whole: true } for a station. top, left, right, foot, pad: room to leave, in the canvas's own pixels.
// Bend the lines a little over the shape, as an engraver would, and give each its width from the light on it
export function engrave(R, el, W, H, { top = 0, left = 0, right = 0, foot = 0, pad = 20, from = [-.62, .5, 1] } = {}) {
  const s = new THREE.Scene(), box = new THREE.Box3(), mats = new Map(), cut = el.box && !el.whole ? [0, 1, 2].flatMap(i => [1, -1].map(g => new THREE.Plane(new THREE.Vector3().setComponent(i, -g), g > 0 ? el.box.max.getComponent(i) + .3 : .3 - el.box.min.getComponent(i)))) : [];
  for (const p of el.parts) p.traverseVisible(o => {
    if (!o.isMesh || !isDrawn(o)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.transparent && m.opacity < .5) return;
    if (!mats.has(m)) mats.set(m, new THREE.MeshLambertMaterial({ clippingPlanes: cut, map: m.map || null, color: new THREE.Color('#fff').lerp(m.color || new THREE.Color('#fff'), .45), side: THREE.DoubleSide }));
    const c = new THREE.Mesh(o.geometry, mats.get(m)); c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); s.add(c); if (!el.box || el.whole) box.expandByObject(o);
  });
  if (el.box && !el.whole) box.copy(el.box);
  if (box.isEmpty()) return null;
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), d = new THREE.Vector3(...from); if (size.x > size.z) d.set(from[0], from[1], from[2]); else d.set(from[2], from[1], -from[0]);
  const cam = new THREE.OrthographicCamera(), far = size.length() * 2 + 5; cam.position.copy(mid).addScaledVector(d.normalize(), far); cam.up.set(0, 1, 0); cam.lookAt(mid); cam.updateMatrixWorld();
  // Fit the points themselves, not the box round them: a round hull leaves a box's corners empty
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const v = new THREE.Vector3(), roomy = box.clone().expandByScalar(.3);
  for (const m of s.children) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i += p.count > 6000 ? 5 : 1) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrix); if (!roomy.containsPoint(v)) continue; v.applyMatrix4(cam.matrixWorldInverse); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } }
  const k = Math.max((x1 - x0) / (W - left - right - pad * 2), (y1 - y0) / (H - top - foot)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + (top - foot) / 2 * k;
  Object.assign(cam, { left: cx - k * (W + left - right) / 2, right: cx + k * (W - left + right) / 2, top: cy + k * H / 2, bottom: cy - k * H / 2, near: .1, far: far * 2 }); cam.updateProjectionMatrix();
  const key = new THREE.DirectionalLight('#fff', 2.6), fill = new THREE.HemisphereLight('#fff', '#222', .55); key.position.copy(d).add(new THREE.Vector3(-.5, 1.3, .1)); s.add(key, fill);
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), was = R.getRenderTarget(), col = R.getClearColor(new THREE.Color()), al = R.getClearAlpha(), px = new Uint8Array(W * H * 4);
  R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(s, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, px);
  const nm = new Uint8Array(W * H * 4); facing.clippingPlanes = cut; s.overrideMaterial = facing; R.clear(); R.render(s, cam); R.readRenderTargetPixels(rt, 0, 0, W, H, nm); R.setRenderTarget(was); R.setClearColor(col, al);
  rt.dispose(); for (const m of last) m.dispose(); last = [...mats.values()];
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d'), out = g.createImageData(W, H), a = out.data;
  const lum = (x, y) => { const i = (y * W + x) * 4; return px[i + 3] ? Math.min(1, Math.sqrt((px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11) / 255)) : 0; };
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] > 127;
  // A line wherever the surface turns sharply: panel edges, rings, the seam between two hulls
  const turn = (x, y) => { const i = (y * W + x) * 4; let d = 0; for (const j of [i + 8, i + W * 8]) if (nm[i + 3] && nm[j + 3]) d = Math.max(d, Math.abs(nm[i] - nm[j]) + Math.abs(nm[i + 1] - nm[j + 1]) + Math.abs(nm[i + 2] - nm[j + 2])); return d; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = ((H - 1 - y) * W + x) * 4, L = lum(x, y); let ink = 0;
    if (L) { const q = Math.abs(((y + x * .35 + (nm[(y * W + x) * 4 + 1] - 128) * .09 + 4 * PITCH) % PITCH) - PITCH / 2), half = (.1 + L * L * .8) * PITCH / 2; ink = Math.max(0, Math.min(1, half - q + .5)); }
    if (on(x, y) && !(on(x - 2, y) && on(x + 2, y) && on(x, y - 2) && on(x, y + 2))) ink = 1; // the outline
    else if (on(x, y) && x < W - 2 && y < H - 2) ink = Math.max(ink, Math.min(1, Math.max(0, turn(x, y) - 100) / 90));
    a[o] = a[o + 1] = a[o + 2] = 255; a[o + 3] = ink * 255;
  }
  g.putImageData(out, 0, 0); return c;
}
