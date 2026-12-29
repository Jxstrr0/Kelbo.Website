// Stylized people: no real astronaut is modelled. Built from soft shapes with painted vertices, posed at the joints.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matcap } from './textures.js';
import { V, M, cut } from './parts.js';

let inMat; const mat = () => inMat ||= new THREE.MeshMatcapMaterial({ matcap: matcap(), vertexColors: true });
const col = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const limb = (r0, r1, L, c, seg = 14) => { const p = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i / 5 * Math.PI / 2; p.push(new THREE.Vector2(Math.cos(a) * r1, -L + Math.sin(a) * r1)); } for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; p.push(new THREE.Vector2(Math.max(.0001, Math.cos(a) * r0), Math.sin(a) * r0)); } return col(new THREE.LatheGeometry(p, seg), c); };
const ball = (r, c, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0) => col(new THREE.SphereGeometry(r, 18, 14).scale(sx, sy, sz).translate(x, y, z), c);
const box = (a, b, d, c, x = 0, y = 0, z = 0) => col(new THREE.BoxGeometry(a, b, d).translate(x, y, z), c);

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
