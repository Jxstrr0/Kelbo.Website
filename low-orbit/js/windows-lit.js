// At night the windows glow. Each one is a small warm pane with a soft halo, set on whatever hull is drawn there, so a new hull needs nothing.
// Which modules have windows is real; just where along the hull is about right, not measured.
import * as THREE from 'three';
import { DIR } from './parts.js';
import { isDrawn } from './station.js';

const WAY = { U: [0, 1, 0], D: [0, -1, 0], F: [1, 0, 0], A: [-1, 0, 0], P: [0, 0, -1], S: [0, 0, 1] }; // away from Earth, toward it, forward, aft, left, right
const soyuz = [[1.45, 'UD', .11], [3.7, 'UD', .11]], cabins = [[8.7, 'PS', .12]];
const PANES = { // station: module: [metres along it, which sides, half-width]. A room that lists its own panes (ancestors.js) isn't here
  iss: { zvezda: [[4.1, 'D', .13], [5, 'D', .13], [5.9, 'D', .13], [8.2, 'D', .21], ...cabins, [1.3, 'PS', .12]], destiny: [[4.7, 'D', .26]], cupola: [], kibo: [], nauka: [[5, 'FA', .12], [8.5, 'FA', .13]], crewdragon: [[2.1, 'FA', .15]], soyuzms: soyuz.map(([x, , r]) => [x, 'FA', r]) },
  mir: { core: [[4.2, 'D', .13], [5.6, 'D', .13], [9.8, 'D', .2], ...cabins], kvant1: [[3.4, 'PS', .12]], kvant2: [[4, 'FA', .13], [8, 'F', .13]], kristall: [[4, 'UD', .13], [8, 'D', .13]], spektr: [[3.5, 'FA', .13]], priroda: [[4, 'D', .13], [8, 'D', .2]], soyuztm: soyuz, atlantis: [] },
  salyut1: { core: [[4.4, 'PS', .13], [5.6, 'PSD', .13], [6.6, 'PS', .13], [9.4, 'PSD', .13], [11, 'PS', .13], [1.6, 'PS', .12]], soyuz11: soyuz },
  salyut7: { core: [[4.4, 'PS', .13], [5.8, 'PSD', .13], [9.4, 'PSD', .13], [11, 'PS', .13], [1.6, 'PS', .12]], t13: soyuz, t14: soyuz },
  tiangong: { core: [[5, 'DPS', .13], [7.4, 'D', .13], [11.2, 'PSD', .14], [13.4, 'PS', .13]], wentian: [[6, 'FA', .13], [9.5, 'FD', .14]], mengtian: [[6.5, 'FD', .13], [2.2, 'D', .12]], sz24: soyuz },
};
const glow = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { k: { value: 0 }, px: { value: .001 } },
  // from far away a pane is never drawn smaller than a couple of pixels, or it would twinkle
  vertexShader: 'attribute vec3 middle, out3; attribute float half1; varying vec2 u; varying float face; uniform float px; void main(){ u=uv; vec4 m=modelViewMatrix*vec4(middle,1.); float s=max(1.,-m.z*px/half1); face=dot(normalize(normalMatrix*out3),normalize(-m.xyz)); gl_Position=projectionMatrix*modelViewMatrix*vec4(middle+(position-middle)*s,1.); }',
  fragmentShader: 'varying vec2 u; varying float face; uniform float k; void main(){ float d=length(u); float pane=smoothstep(1.08,.92,d), halo=pow(max(0.,1.-d/4.),2.4)*.5; gl_FragColor=vec4((vec3(1.,.9,.7)*pane*(1.-.25*d)+vec3(1.,.66,.32)*halo)*k*smoothstep(0.,.25,face),1.); }',
});
const ray = new THREE.Raycaster(), v = () => new THREE.Vector3();
function light(S, el, panes) {
  const back = (el.d.dir ? DIR[el.d.dir].clone() : new THREE.Quaternion()).invert(), solid = [], pos = [], mid = [], out = [], uv = [], half = [], ix = [];
  el.g.updateMatrixWorld(true); el.g.traverse(o => o.isMesh && isDrawn(o) && solid.push(o)); const turn = el.g.getWorldQuaternion(new THREE.Quaternion());
  const add = (p, n, r) => { const a = v().crossVectors(n, Math.abs(n.x) > .9 ? WAYV.U : WAYV.F).normalize(), b = v().crossVectors(n, a), c = p.clone().addScaledVector(n, .03), i = half.length; for (const [x, y] of [[-4, -4], [4, -4], [4, 4], [-4, 4]]) { pos.push(...c.clone().addScaledVector(a, x * r).addScaledVector(b, y * r)); mid.push(...c); out.push(...n); uv.push(x, y); half.push(r); } ix.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const real = el.d.room?.panes?.map(q => [q.at[0], [v().set(...q.dir)], q.r * .92]);
  for (const [x, sides, r] of real || panes) for (const s of sides) { // look in from outside until something is hit
    const n = s.isVector3 ? s : v().set(...WAY[s]).applyQuaternion(back), from = v().set(x, 0, 0).addScaledVector(n, 3.4); ray.set(el.g.localToWorld(from), n.clone().negate().applyQuaternion(turn)); ray.far = 3.2; const hit = ray.intersectObjects(solid, false)[0]; if (hit) add(el.g.worldToLocal(hit.point), n, r);
  }
  if (el.d.id === 'cupola') { add(v().set(1.62, 0, 0), WAYV.F, .4); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + Math.PI / 6, n = v().set(.62, Math.cos(a), Math.sin(a)).normalize(); add(v().set(1.12, Math.cos(a) * 1.13, Math.sin(a) * 1.13), n, .24); } }
  if (el.d.id === 'kibo') for (const z of [-.6, .6]) add(v().set(11.25, 1, z), WAYV.F, .3); // the two over the porch
  if (!half.length) return; const g = new THREE.BufferGeometry(), put = (name, a, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(a, n)); put('position', pos, 3); put('middle', mid, 3); put('out3', out, 3); put('uv', uv, 2); put('half1', half, 1); g.setIndex(ix);
  const m = new THREE.Mesh(g, glow); m.frustumCulled = false; m.renderOrder = 6; el.g.add(m); S.lit.push(m);
}
const WAYV = { U: v().set(0, 1, 0), F: v().set(1, 0, 0) };

// k: how dark it is, 0 to 1. tall: the picture's height in pixels
export function windowsLit(stations, k, cam, tall) {
  glow.visible = k > .01; if (!glow.visible) return; glow.uniforms.k.value = k; glow.uniforms.px.value = 2.6 * Math.tan(cam.fov * Math.PI / 360) / tall;
  const S = stations.find(s => s.g.visible && !s.lit); if (!S) return; S.lit = []; for (const el of S.els.values()) { const panes = PANES[S.def.id]?.[el.d.id]; if (panes || el.d.room?.panes) light(S, el, panes); }
}
export const unlit = S => { for (const m of S.lit || []) { m.removeFromParent(); m.geometry.dispose(); } S.lit = null; }; // after a hull changes
