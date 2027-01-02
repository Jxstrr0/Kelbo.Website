import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { V, B, DIR, FACE, M, makeMaterials, scan, scanInv, cut, CUT_AWAY, picked } from './parts.js';
import { FIT } from './fit.js';
import { nose } from './windows.js';
import { Room, roomSharpness } from './rooms.js?v=3';
import { isModule, moduleRoom, furnish, unfurnish, roomGrain } from './modules.js?v=3';
import { person, suit, bake, live, dressCrew, dressSuit, idle } from './crew.js?v=5';
import { Sky, LIMB } from './earth.js';
import { ISS } from './iss.js?v=4';
import { sound } from './sound.js';
import { loadStation, fitStation, finishHull, goIndoors, isDrawn } from './station.js';
import { SALYUT1, SKYLAB, SALYUT7, MIR, TIANGONG } from './ancestors.js?v=8';
import { CREW, poster } from './cards.js?v=4';
import { handy } from './handy.js?v=3';
import { sizes } from './sizes.js?v=2';
import { finishRooms } from './interiors.js';
import { windowsLit, unlit } from './windows-lit.js';
import { docking, docks } from './dock.js?v=2';
import { tour as tours } from './tour.js?v=2';
import { engrave } from './stamp.js?v=2';
import { kept, keep, units, reword, openSettings, watch } from './settings.js';

const $ = id => document.getElementById(id), STATIONS = [SALYUT1, SKYLAB, SALYUT7, MIR, ISS, TIANGONG];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), ease = t => 1 - Math.pow(1 - t, 3), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const boot = (t, p) => { $('bootT').textContent = t; $('bar').firstElementChild.style.width = p + '%'; return new Promise(r => setTimeout(r, 20)); };

/* ---------- renderer ---------- */
await boot('Loading Earth…', 12);
const canvas = $('stage'), R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
R.autoClear = false; R.localClippingEnabled = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
const best = Math.min(devicePixelRatio || 1, 2); let dpr = best, floor = best; watch(canvas);
const L = new THREE.TextureLoader(), load = u => L.loadAsync(u).catch(() => new Promise(r => setTimeout(r, 1500)).then(() => L.loadAsync(u))); // a dropped download gets a second try
const fine = loadStation(load('tex/station.webp')).catch(e => console.warn(e)); // the detailed station; the page doesn't wait for it long
// A small Earth to start with. The full one takes its place as soon as it's here, so nobody waits for 4 MB of clouds
const [day, aux, blanket] = await Promise.all(['day-first.webp', 'land-clouds-first.jpg', 'blanket.jpg'].map(n => load('tex/' + n))), whole = Promise.all(['day.webp', 'land-clouds.jpg'].map(n => load('tex/' + n)));
await boot('Painting hull panels…', 38);
makeMaterials(blanket); roomSharpness(Math.min(1, R.capabilities.maxTextureSize / 4096) * (touch ? .75 : 1)); roomGrain(Math.min(8, R.capabilities.getMaxAnisotropy()));
await boot('Lighting the scene…', 58);
const sky = new Sky({ day, aux }, R.capabilities.getMaxAnisotropy(), R);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, .5, 900), pm = new THREE.PMREMGenerator(R);
const ENV = Object.fromEntries(['day', 'dusk', 'night'].map(k => [k, pm.fromScene(sky.envScene(k), .02).texture]));
const sun = new THREE.DirectionalLight('#fff', 4); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; scene.add(sun, sun.target);
const shine = new THREE.HemisphereLight('#1a1f2b', '#6ea4e6', .5), moon = new THREE.DirectionalLight('#7f9cd8', 0); moon.position.set(-30, 60, 40); scene.add(shine, moon);

/* ---------- state ---------- */
let place; // the conveniences in handy.js, once the page is up
const st = { s: null, step: 0, mode: 'out', peel: 1, slice: 0, light: kept.light, tags: kept.tags, field: false, sel: null, playing: 0, room: null, busy: false, spin: !calm, t: 0, sizes: false };
const built = {}; let cur;
const orbit = new OrbitControls(cam, canvas); Object.assign(orbit, { enableDamping: true, dampingFactor: .07, rotateSpeed: .75, zoomSpeed: 1.1, enablePan: true, screenSpacePanning: true, autoRotateSpeed: .28 });
orbit.addEventListener('start', () => { tour.hold(); st.spin = false; tween = null; if (!dock.free()) hint(''); });

/* ---------- building a station ---------- */
const dirQ = d => d ? DIR[d] : new THREE.Quaternion();
function build(def) {
  if (built[def.id]) return built[def.id];
  const S = { def, g: new THREE.Group(), els: new Map(), anims: [], people: [], outs: [], spins: null }; scene.add(S.g);
  if (def.spinAxis) S.spins = ['P', 'S'].map(() => { const g = new THREE.Group(); g.position.set(def.spinAxis[0], def.spinAxis[1], 0); S.g.add(g); return g; });
  def.elements.forEach((d, i) => {
    const el = { d, i, g: new THREE.Group(), parts: [], show: 0, want: 0, covers: [], box: new THREE.Box3() }; el.g.userData.el = el; S.g.add(el.g); el.parts.push(el.g);
    if (d.build) { const b = new B(i + 2); b.open = []; d.build(b); b.mesh(el.g); }
    if (d.make) d.make(el.g, S.anims);
    if (d.buildSpin) for (const [k, s] of [[0, -1], [1, 1]]) if (d.spin === 'both' || d.spin === 'PS'[k]) { const b = new B(i + 40 + k); d.buildSpin(b, s); const g = new THREE.Group(); b.mesh(g); g.userData.el = el; g.userData.side = s; S.spins[k].add(g); el.parts.push(g); }
    if (d.room) {
      const r = d.room; const fit = FIT[def.id]?.[d.id]; el.room = def === ISS && isModule(d.id) ? moduleRoom(d, fit) : new Room({ ...r, fit }); el.rm = el.room.mesh(); if (r.at) el.rm.position.set(...r.at); el.g.add(el.rm); el.rm.visible = false;
    }
    addCovers(el); S.els.set(d.id, el);
  });
  for (const p of def.people || []) { const el = S.els.get(p.id), f = person(p.pose, p.look), o = p.run ? live(f) : bake(f); const g = new THREE.Group(); g.add(o); g.position.set(p.x, p.y, p.z); if (p.front) g.rotation.set(0, p.yaw, Math.PI / 2, 'ZYX'); else if (p.tilt) g.rotation.z = -Math.PI / 2; else g.rotation.y = p.yaw; g.userData = { crew: p.crew, p, y0: p.y, ph: S.people.length * 1.7, fig: f, el }; el.g.add(g); S.people.push(g); }
  for (const p of def.outside || []) { const g = bake(suit(p.pose, { kind: p.kind || 'emu', stripe: p.stripe || '#c5281c' }), true); g.position.set(...p.at); g.rotation.set(...p.rot); g.userData = { crew: p.crew, p, y0: p.at[1], ph: 2 }; S.g.add(g); S.outs.push(g); dressSuit(g, p.wear || `${p.kind || 'emu'}-${p.pose}`, load).catch(e => console.warn(e));
    if (p.tether) { const a = V(...p.tether), b = V(...p.at), m = a.clone().lerp(b, .5).add(V(.5, .6, .4)); const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, m, b]), 24, .018, 5), M.white); t.userData.p = p; S.g.add(t); S.outs.push(t); } }
  S.g.traverse(o => { if (o.name === 'eva') { S.outs.push(o); dressSuit(o.children[0], 'emu-eva', load).catch(e => console.warn(e)); } });
  return built[def.id] = S;
}
// Plates that close a doorway until the next module arrives
function addCovers(el) {
  const d = el.d, r = d.room, add = (g, to) => { const m = new THREE.Mesh(g, M.white); m.userData.mat = 'white'; m.userData.solid = true; m.userData.to = to; el.g.add(m); el.covers.push(m); };
  const len = r?.L; if (!r || r.cupola || r.tube) { // no interior: just cap both ends generously
    if (d.dir && !r && d.cat !== 'ship' && d.build && !/^(pma|ida|z1|cupola)/.test(d.id)) add(new THREE.CircleGeometry(.6, 24).rotateY(-Math.PI / 2).translate(.06, 0, 0), null); return; }
  const small = /ru|mir|sal|cold|tg|sky/.test(r.style), rad = small ? .62 : .95;
  if (!r.end0) { add(new THREE.CircleGeometry(rad, 28).rotateY(-Math.PI / 2).translate(.03, 0, 0), r.to[0]); }
  add(new THREE.CircleGeometry(rad, 28).rotateY(Math.PI / 2).translate(len - .03, 0, 0), r.to[1]);
  const faces = { unity: [[3.35, 'u', null]], }[d.id] || []; const all = [...(r.ports || []).map(p => [p.x, p.f, p.shut ? null : p.to, p.d]), ...faces];
  for (const [x, f, to, dd] of all) { const q = (small ? 1.05 : 2.02) + (d.id === 'node3' ? .05 : 0); const g = new THREE.CircleGeometry(small ? .62 : .93, 28).rotateX(-Math.PI / 2).translate(0, Math.min(q, (dd || 9) - .05), 0).applyMatrix4(new THREE.Matrix4().makeRotationX(FACE[f]).setPosition(x, 0, 0)); add(g, to); }
}
const placeAt = (d, t) => { let p = d.at, q = d.dir; for (const m of d.moves || []) if (t >= m[0]) { p = m[1]; q = m[2] || q; } return [V(...p), dirQ(q)]; };
const stepT = i => cur.def.steps[clamp(i, 0, cur.def.steps.length - 1)][0];
// What arrives with a step, and whether a part is there at that step
const arrivals = i => { const { steps, elements } = cur.def, was = i ? steps[i - 1][0] : -1; return elements.filter(d => d.t <= steps[i][0] && d.t > was); };
const present = (d, i, news = arrivals(i)) => { const t = cur.def.steps[i][0]; return d.t <= t && (!d.t1 || t < d.t1) && (!d.onlyWith || news.some(n => n !== d && n.ride && d.onlyWith.test(n.ride))); };
function setStep(i, snap = false) {
  const D = cur.def; i = clamp(i, 0, D.steps.length - 1); const t = D.steps[i][0]; st.step = i;
  const news = arrivals(i);
  for (const el of cur.els.values()) {
    const d = el.d; el.want = present(d, i, news) ? 1 : 0; if (snap) el.show = el.want;
    if (d.at) { const [p, q] = placeAt(d, t); el.p = p; el.q = q; if (snap || el.show < .01) { el.g.position.copy(p); el.g.quaternion.copy(q); } }
  }
  covers(); shadowDirty = 2; if (st.sel && !st.sel.want) select(null); ui(); if (snap) pose(0); else if (news.some(d => d.cat === 'ship')) sound.hit('thrust');
}
const visible = id => id && cur.els.get(id)?.want;
function reskin(S) { unlit(S); if (cur === S) { dress(); if (st.sel) select(st.sel); } shadowDirty = 2; } // a better outside has landed
function covers() { for (const el of cur.els.values()) for (const c of el.covers) c.visible = st.mode === 'out' || !visible(c.userData.to); }
const APP = { fwd: V(1), aft: V(-1), zen: V(0, 1), nad: V(0, -1), port: V(0, 0, -1), stbd: V(0, 0, 1) }, tv = V(), tq = new THREE.Quaternion();
function pose(dt) { // fly pieces in and out
  let moving = false;
  for (const el of cur.els.values()) {
    if (el.show !== el.want) { el.show = clamp(el.show + Math.sign(el.want - el.show) * dt / 1.25, 0, 1); moving = true; if (el.show === 1 && dt) sound.hit('dock'); }
    const k = 1 - ease(el.show), d = el.d, off = k * 26, on = el.show > .004 && !(st.mode === 'cut' && d.high);
    if (el.p) { el.g.position.lerp(el.p, el.show >= 1 && dt ? 1 - Math.exp(-dt * 3) : 1); if (el.g.position.distanceToSquared(el.p) > 1e-4) moving = true; el.g.quaternion.slerp(el.q, dt ? 1 - Math.exp(-dt * 3) : 1); tv.copy(d.cat === 'arm' ? APP.zen : d.dir ? tv.set(1, 0, 0).applyQuaternion(el.q) : d.truss && d.spin !== 'both' && Math.abs(el.box.min.z + el.box.max.z) > 20 ? tv.set(0, 0, Math.sign(el.box.min.z + el.box.max.z)) : APP.zen); if (el.show < 1) el.g.position.copy(el.p).addScaledVector(tv, off); else if (el.away) { el.g.position.copy(el.p).addScaledVector(tv, el.away); moving = true; } }
    for (const g of el.parts) { g.visible = on; if (g !== el.g) { const s = g.userData.side; g.position.set(0, d.spin === 'both' ? off * .6 : 0, d.spin === 'both' ? 0 : s * off); } }
  }
  if (moving) shadowDirty = 2; return moving;
}

/* ---------- views: outside, X-ray, cutaway, inside ---------- */
function setMode(m) {
  if (m === st.mode && m !== 'in') return; before = null; const prev = st.mode; st.mode = m; document.body.classList.toggle('in', m === 'in');
  for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === m);
  if (m === 'xray' && prev !== 'xray') { st.peel = calm ? 1 : 0; peelTo = 1; } if (m === 'cut') st.slice = .5;
  if ((m === 'xray' || m === 'cut') && prev === 'out' && cam.position.distanceTo(orbit.target) > cur.def.size * .62) {
    const iss = cur.def.id === 'iss', upright = innerWidth < innerHeight, s = m === 'xray' ? V(...cur.def.view).setY(.5) : !upright ? V(.42, 1, .55) : V(.85, 1, .6);
    if (iss) { const c = cur.def.near || [cur.def.home, 1], t = V(...c[0]), a = Math.max(1, 1.5 / (innerWidth / innerHeight)); flyTo(t.clone().addScaledVector(s.normalize(), (m === 'cut' ? 44 : 50) * Math.min(a, m === 'cut' ? 2.3 : 2.1)), t, 1.8); }
    else { const f = fit(cur.def, m === 'xray' ? undefined : s); if (innerHeight <= 520) f.p.lerp(f.t, .28); flyTo(f.p, f.t, 1.8); } // sideways there's little room, so a bit closer
  }
  if (m === 'in') { const go = startRoom(); select(null); enter(go); } else if (prev === 'in') leave();
  dress(); ui(); shadowDirty = 2;
}
let peelTo = null;
// The real Russian half sits 73 cm higher than the American half, and PMA-1 leans to meet it. Indoors the floors stay level
function lift(on) {
  for (const el of cur.els.values()) { const r = el.d.room; if (cur.def === ISS && el.rm) el.room.open(el.rm.geometry.attributes.position, !on); if (r?.lean) el.rm.rotation.z = on ? Math.atan2(r.lean, r.L) : 0; if (!r?.lift) continue; const y = on ? r.lift : 0; el.rm.position.y = y; reachOut(el.rm, r, y); el.g.traverse(o => { if (o.userData.twin) o.position.y = r.lift; }); for (const p of cur.people) if (p.userData.el === el) { p.userData.lift = y; p.position.y = p.userData.y0 + y; } }
}
// the short ways up and down keep their far ends where the neighbours are
function reachOut(rm, r, y) {
  const P = rm.geometry.attributes.position; rm.userData.tips ||= Array.from({ length: P.count }, (_, i) => i).filter(i => r.ports.some(p => Math.abs(P.getY(i) - (p.f === 'u' ? p.d : -p.d)) < .04 && Math.abs(P.getX(i) - p.x) < p.h + .06 && Math.abs(P.getZ(i)) < p.h + .06)).map(i => [i, P.getY(i)]);
  for (const [i, y0] of rm.userData.tips) P.setY(i, y0 - y); P.needsUpdate = true;
}
// The pictures for the ISS rooms are big, so they come when you first look indoors and go when you leave for another station
const indoors = () => cur?.def === ISS ? st.mode !== 'out' && furnish({ light: kept.picture === 'saver', small: touch }) : unfurnish();
function dress() {
  indoors();
  const m = st.mode, B0 = cur.bounds;
  cur.g.traverse(o => { const t = o.userData.twin; if (o.userData.sleeve) o.visible = m !== 'in'; if (t === 'glass') o.visible = m === 'xray'; else if (t === 'liner') o.visible = m === 'cut'; else if (/^node/.test(o.userData.mat)) o.visible = m !== 'in'; });
  for (const el of cur.els.values()) if (el.rm) { el.rm.visible = m !== 'out'; if (el.d.room.cupola && cur.fine) el.rm.scale.set(1, m === 'in' ? 1 : .82, m === 'in' ? 1 : .82); } for (const p of cur.people) p.visible = m !== 'out';
  if (m !== 'out') dressCrew(cur, load).catch(e => console.warn(e));
  if (cur.fine) lift(m !== 'in'); if (cur.fine) { goIndoors(cur, m === 'in'); const side = m === 'cut' ? THREE.DoubleSide : THREE.FrontSide; if (cur.fine.side !== side) { cur.fine.side = side; cur.fine.needsUpdate = true; } } covers(); clips();
}
function clips() {
  const b = cur.bounds, m = st.mode, x = m === 'xray' ? lerp(b.max.x + 1, b.min.x - 1, st.peel) : 1e4; scan.constant = x; scanInv.constant = -x;
  cut.constant = m === 'cut' ? lerp(cur.def.id === 'iss' ? 3 : 3.2, -1.4, st.slice) : 1e4; shadowDirty = 2;
}

// X-ray and Cutaway cut the hull away pixel by pixel, after all of it has been drawn. A piece that's cut away whole is skipped instead: it moves to a layer the camera doesn't draw
let trimNow = false, trimmed = false; const ball = new THREE.Sphere();
function trim() {
  const on = st.mode === 'xray' || st.mode === 'cut'; if (!on && !trimmed) return; trimmed = on;
  scene.updateMatrixWorld();
  scene.traverse(o => {
    const planes = o.isMesh && !o.isSkinnedMesh && o.material.clippingPlanes; if (!planes?.length || !(o.layers.isEnabled(0) || o.layers.isEnabled(CUT_AWAY))) return;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); ball.copy(o.boundingSphere); } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); ball.copy(o.geometry.boundingSphere); }
    ball.applyMatrix4(o.matrixWorld); o.layers.set(planes.some(p => p.distanceToPoint(ball.center) < -ball.radius - .02) ? CUT_AWAY : 0);
  });
}

/* ---------- camera ---------- */
let tween = null; const homeOf = d => V(...d.home);
// The part of the screen the buttons leave free, in pixels. The camera's middle is moved to the middle of it (aim), so a station is never behind the buttons
const free = () => {
  const w = innerWidth, h = innerHeight; if (tour.on) return { l: 8, r: w - 8, t: 14, b: h - 14, ...(h <= 520 ? { l: $('tour').getBoundingClientRect().right + 16 } : { b: $('tour').getBoundingClientRect().top || h * .68 }) };
  const card = !$('info').hidden && $('info'); if (card) { const c = card.getBoundingClientRect(); return h > 520 && w < 760 ? { l: 24, r: w - 24, t: $('top').firstElementChild.getBoundingClientRect().top + 4, b: h - card.offsetHeight - 26 } : { l: c.right + 16, r: w - (h <= 520 ? 16 : 100), t: h <= 520 ? 14 : 76, b: h - (h <= 520 ? 14 : $('dock').offsetHeight - 40) }; }
  const s = $('side').getBoundingClientRect(), low = $('dock').offsetHeight - 40; // the dock starts with a fade that hides nothing
  return h <= 520 ? { l: 14, r: w - 14, t: 66, b: h - low } : { l: 8, r: (s.width ? s.left : w) - 8, t: s.width ? s.top : 70, b: h - low };
};
const PLAIN = () => [0, innerHeight * (innerWidth < innerHeight ? .035 : .03)]; // inside, and in Sizes the middle stays the middle
const aim = { x: 0, y: 0, want: [0, 0] };
function lookAt(jump) { const f = free(), plain = st.mode === 'in' || st.sizes || dock.on || document.body.classList.contains('bare'); aim.want = plain ? PLAIN() : [innerWidth / 2 - (f.l + f.r) / 2, innerHeight / 2 - (f.t + f.b) / 2]; if (jump || calm) { [aim.x, aim.y] = aim.want; offset(); } }
const offset = () => { cam.setViewOffset(innerWidth, innerHeight, aim.x, aim.y, innerWidth, innerHeight); cam.updateProjectionMatrix(); };
// Where to stand to see the whole station from a side: every part's box inside the free part of the screen. Or only the boxes it's given
function fit(d, side = V(...(innerWidth < innerHeight && d.tall || d.view)), boxes = built[d.id]?.frame) {
  const v = side.clone().normalize(), right = V(0, 1).cross(v).normalize(), top = v.clone().cross(right), t = homeOf(d), f = free(), one = Math.tan(38 * Math.PI / 360) / (innerHeight / 2), hw = (f.r - f.l) / 2 * one, hh = (f.b - f.t) / 2 * one, c = V(); let far = d.size * 1.6;
  if (boxes?.length && boxes !== built[d.id]?.frame) { const b = new THREE.Box3(); for (const o of boxes) b.union(o); b.getCenter(t); far = b.getSize(c).length() * 2; } // one part: turn round the part itself
  if (!boxes?.length) return { p: t.clone().addScaledVector(v, far), t };
  for (let n = 0; n < 9; n++) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const b of boxes) for (let i = 0; i < 8; i++) { c.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(t); const z = Math.max(1, far - c.dot(v)), x = c.dot(right) / z, y = c.dot(top) / z; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    t.addScaledVector(right, (x0 + x1) / 2 * far).addScaledVector(top, (y0 + y1) / 2 * far); far *= Math.max((x1 - x0) / 2 / hw, (y1 - y0) / 2 / hh);
  }
  return { p: t.clone().addScaledVector(v, far), t };
}
// Flies to a new spot, swinging round what it's looking at. A long way round goes a little wider, so it never cuts through the station
function flyTo(p, t, s = 1.3) {
  if (calm) { cam.position.copy(p); orbit.target.copy(t); return; }
  const from = new THREE.Spherical().setFromVector3(cam.position.clone().sub(orbit.target)), to = new THREE.Spherical().setFromVector3(p.clone().sub(t)), turn = Math.atan2(Math.sin(to.theta - from.theta), Math.cos(to.theta - from.theta));
  tween = { t0: orbit.target.clone(), p, t, k: 0, s, from, to, turn, wide: Math.min(1, Math.hypot(turn, to.phi - from.phi) / Math.PI) * cur.def.size * .55 };
}
// The first thing anyone sees: the station a little way off, then the camera comes round and in
function arrive() { if (calm || st.sel || st.sizes || st.mode === 'in') return; const p = cam.position.clone(), t = orbit.target.clone(); cam.position.copy(p.clone().sub(t).applyAxisAngle(V(0, 1), .5).multiplyScalar(1.75).add(t)); flyTo(p, t, 3.4); tween.wide = 0; }
const way = new THREE.Spherical();
function fly(w, k) { // k: 0 to 1, eased
  orbit.target.lerpVectors(w.t0, w.t, k); if (k >= 1) return cam.position.copy(w.p);
  way.set(lerp(w.from.radius, w.to.radius, k) + Math.sin(k * Math.PI) * w.wide, lerp(w.from.phi, w.to.phi, k), w.from.theta + w.turn * k); cam.position.setFromSpherical(way).add(orbit.target);
}
// Where to stand to look at one part from a side, with some room round it. Small parts keep more of their neighbours in view
function shot(el, dir, room = 1.35) {
  const box = el.box.clone(), z = box.getSize(V()); box.expandByVector(V(Math.max(0, 3 - z.x), Math.max(0, 3 - z.y), Math.max(0, 3 - z.z)).multiplyScalar(.5)); const f = fit(cur.def, dir, [box]);
  return { p: f.t.clone().addScaledVector(f.p.sub(f.t), room), t: f.t };
}
const side = () => cam.position.clone().sub(orbit.target).normalize();
function closeUp(el, dir = side(), room) { const s = shot(el, dir, room); flyTo(s.p, s.t); st.spin = false; before = null; }
// A tap brings the part into the open beside its card, no closer than it has to. Closing the card takes you back to where you were
let before = null;
function glance(el) {
  const was = before || { p: (tween?.p || cam.position).clone(), t: (tween?.t || orbit.target).clone(), spin: st.spin }, dir = side(), near = shot(el, dir, 1.35), far = cam.position.distanceTo(orbit.target), lo = near.p.distanceTo(near.t);
  flyTo(near.t.clone().addScaledVector(dir, clamp(far, lo, lo * 2.4)), near.t, 1.1); before = was;
}
function unpick() { const b = before; select(null); if (b) { flyTo(b.p, b.t, 1.1); st.spin = b.spin; } }
// How much room a part takes up as it stands now. The arms move, so theirs is measured again when they're picked
function sizeUp(el, b = new THREE.Box3()) { el.g.updateWorldMatrix(true, true); el.box.makeEmpty(); for (const g of el.parts) g.traverse(o => { if (o.isMesh && o.userData.solid) { o.geometry.boundingBox || o.geometry.computeBoundingBox(); el.box.union(b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } }); }
function measure() { cur.g.updateMatrixWorld(true); cur.bounds = new THREE.Box3(); for (const el of cur.els.values()) { sizeUp(el); if (el.want) cur.bounds.union(el.box); } }
function show(def) {
  before = null; if (st.sizes) row.clear(); if (cur) cur.g.visible = false; select(null); st.playing = 0; if (st.mode === 'in') { document.body.classList.remove('in'); orbit.enabled = true; st.mode = 'out'; st.room = null; cam.near = .5; cam.fov = 38; } st.mode = 'out'; for (const b of $('modes').children) b.setAttribute('aria-pressed', b.dataset.m === 'out');
  cur = build(def); st.s = def; cur.g.visible = true; setStep(def.start ?? def.steps.length - 1, true); for (const s of cur.spins || []) s.rotation.z = 0; measure(); cur.frame ||= [...cur.els.values()].filter(e => e.want && !e.box.isEmpty()).map(e => e.box.clone()); layField(); dress();
  const f = fit(def); orbit.minDistance = 3; orbit.maxDistance = def.size * 6; cam.position.copy(f.p); orbit.target.copy(f.t); tween = null; orbit.autoRotate = st.spin; lookAt(true); shade(def.size * .62); ui(true); tags();
  const S = cur, lite = kept.picture === 'saver'; for (const p of [finishHull(S, load, lite).then(on => on && reskin(S)), finishRooms(S, load, lite)]) p.catch(e => console.warn(e));
}
function shade(r) { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 }); sun.shadow.camera.updateProjectionMatrix(); shadowDirty = 2; } // how far around the middle shadows fall

/* ---------- inside ---------- */
const walk = { q: new THREE.Quaternion(), path: null, up: V(0, 1), look: null, win: null, slack: 0 };
const startRoom = () => st.sel?.room ? st.sel.d.id : cur.def.id === 'iss' && visible('destiny') ? 'destiny' : [...cur.els.values()].find(e => e.want && e.room && !e.d.room.tube)?.d.id || 'core';
const at = (el, x, y = 0, z = 0) => V(x, y, z).applyQuaternion(el.q).add(el.p);
// Where you arrive in a room: a third of the way along, or right back by the door when the far end is a closed hatch
const mid = el => { const r = el.d.room; return at(el, r.start ? r.start : r.cupola ? .1 : r.tube ? r.L * .3 : !r.to[1] ? r.a + .45 : clamp((r.a + r.b) / 2 - (r.b - r.a) * .16, r.a + .7, r.b - .7)); };
const axis = el => V(1, 0, 0).applyQuaternion(el.q);
const upOf = el => V(...el.d.room.up || [0, 1, 0]).applyQuaternion(el.q); // Skylab's floors lay across the station, not along it
const face = (dir, up) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(V(), dir, up));
async function enter(id) {
  const el = cur.els.get(id); st.busy = true; $('fade').style.opacity = 1; await Promise.all([new Promise(r => setTimeout(r, calm ? 0 : 280)), Promise.race([indoors(), new Promise(r => setTimeout(r, 2500))])]); if (st.mode !== 'in') { $('fade').style.opacity = 0; st.busy = false; return; }
  if (!st.room) walk.back = { p: cam.position.clone(), t: orbit.target.clone() }; orbit.enabled = false; orbit.autoRotate = false; tween = null; st.room = el; walk.up = upOf(el); walk.path = walk.win = null; cam.fov = innerWidth < innerHeight ? 82 : 68; cam.near = .04; cam.updateProjectionMatrix(); cam.position.copy(mid(el)); walk.q.copy(face(el.d.room.look ? V(...el.d.room.look).applyQuaternion(el.q).normalize() : axis(el), walk.up)); cam.quaternion.copy(walk.q); $('fade').style.opacity = 0; st.busy = false; ui(); tags(); if (!walk.told) { walk.told = 1; hint(touch ? 'Drag to look around. Tap where you want to float.' : 'Drag to look around. Click where you want to float, scroll to zoom.', 5200); }
}
function leave() { st.room = null; orbit.enabled = true; cam.fov = 38; cam.near = .5; cam.updateProjectionMatrix(); const b = walk.back || fit(cur.def); cam.position.copy(b.p); orbit.target.copy(b.t); tags(); }
function doors(el) { const r = el.d.room, o = []; r.to.forEach((t, i) => { if (visible(t)) o.push({ to: t, p: at(el, i ? r.L : 0), a: at(el, i ? r.b - .4 : r.a + .4) }); }); for (const p of r.ports || []) if (visible(p.to)) { const n = V(0, 1, 0).applyAxisAngle(V(1), FACE[p.f]); o.push({ to: p.to, p: at(el, p.x, n.y * p.d, n.z * p.d), a: at(el, p.x) }); }
  for (const [t, x, y, z] of r.doors || []) if (visible(t)) o.push({ to: t, p: at(el, x, y, z), a: at(el, x) }); return o; }
function goRoom(id) { const a = st.room, b = cur.els.get(id), d = doors(a).find(x => x.to === id); if (!d) return; const e = doors(b).find(x => x.to === a.d.id), pts = [d.a, d.p]; if (e && e.a.distanceTo(d.p) > .3) pts.push(e.a); pts.push(mid(b)); walk.win = null; walk.path = { pts, i: 0, to: b }; sound.hit('float'); hint(''); }
// Windows: float up to the glass and look out, or tap anywhere in the room to float back
const views = el => (el.room?.views || []).map(v => ({ ...v, p: at(el, v.p.x + (el.d.room.at?.[0] || 0), v.p.y, v.p.z), n: v.n.clone().applyQuaternion(el.q) }));
function goWindow(v) { if (walk.win === v) return; const back = v.p.clone().addScaledVector(v.n, -.9); walk.win = v; walk.path = { pts: [...(cam.position.distanceTo(back) > .8 ? [back] : []), v.p.clone().addScaledVector(v.n, -nose(v.r))], i: 0, free: true, look: v.n }; sound.hit('float'); hint('Drag to look around.', 2600); tags(); }
function offWindow() { const v = walk.win; if (!v) return; walk.win = null; walk.path = { pts: [v.p.clone().addScaledVector(v.n, -1.1)], i: 0, free: true }; sound.hit('float'); tags(); }
const walls = () => [...cur.els.values()].filter(e => e.want && e.rm).map(e => e.walls || e.rm); // what stops you, or your finger
function goRay(ray) {
  const v = !walk.win && st.room && views(st.room).find(v => { const d = ray.ray.direction.dot(v.n), k = d > .05 && tv.copy(v.p).sub(cam.position).dot(v.n) / d; return k > 0 && k < 9 && ray.ray.at(k, tv).distanceTo(v.p) < v.r * 1.4; }); if (v) return goWindow(v); if (walk.win && ray.ray.direction.dot(walk.win.n) > .2) return; if (walk.win) { walk.win = null; tags(); }
  const hit = ray.intersectObjects(walls(), false)[0], d = hit ? clamp(hit.distance - .75, 0, 7) : 1.4; if (d < .15) return; walk.path = { pts: [cam.position.clone().addScaledVector(ray.ray.direction, d)], i: 0, free: true }; sound.hit('float'); hint('');
}
const inv = new THREE.Matrix4();
function locate() { for (const el of cur.els.values()) if (el.want && el.room) { const r = el.d.room, p = tv.copy(cam.position).sub(el.p).applyQuaternion(tq.copy(el.q).invert()), w = r.cupola ? 1.3 : r.reach || el.room.o.w; if (p.x > -.02 && p.x < r.L && Math.abs(p.y) < w && Math.abs(p.z) < w) return el; } return null; }
function keepIn() { const el = locate(); if (!el) return; if (el !== st.room) { st.room = el; ui(); tags(); } const o = el.room.o, r = el.d.room, p = V().copy(cam.position).sub(el.p).applyQuaternion(tq.copy(el.q).invert()); if (r.cupola) { p.x = Math.min(p.x, .95 + walk.slack); const k = Math.hypot(p.y, p.z), mx = lerp(.95, .3, clamp(p.x / .95, 0, 1)) + walk.slack; if (k > mx) { p.y *= mx / k; p.z *= mx / k; } } else if (p.x > o.a && p.x < o.b && !r.tube && !(r.ports || []).some(q => Math.abs(q.x - p.x) < .5)) { const m = (r.reach || o.w) - .3 + walk.slack; if (r.round) { const k = m / Math.max(m, Math.hypot(p.y, p.z)); p.y *= k; p.z *= k; } else { p.y = clamp(p.y, -m, m); p.z = clamp(p.z, -m, m); } } cam.position.copy(p.applyQuaternion(el.q).add(el.p)); }
function insideTick(dt) {
  walk.slack = walk.win ? .6 : Math.max(0, walk.slack - dt * .9);
  const P = walk.path; if (P) { const g = P.pts[P.i], d = tv.copy(g).sub(cam.position), L2 = d.length(); if (P.look) drag.on || walk.q.slerp(face(P.look, Math.abs(P.look.dot(walk.up)) > .8 ? axis(st.room) : walk.up), 1 - Math.exp(-dt * 3)); else if (!P.free && L2 > .5) { const f = d.clone().normalize(); if (Math.abs(f.dot(walk.up)) < .9 || true) { const up = Math.abs(f.dot(walk.up)) > .8 ? V(0, 1, 0).applyQuaternion(walk.q) : walk.up; walk.q.slerp(face(f, up), 1 - Math.exp(-dt * 3.2)); } } P.v = Math.min((P.v || 0) + dt * 5, P.free ? 3.4 : 3.1); const s = Math.min(L2, P.v * dt * Math.min(1, .25 + L2)); if (L2 < .06) { P.i++; if (P.i >= P.pts.length) { walk.path = null; if (P.to) { st.room = P.to; walk.up = upOf(P.to); ui(); } } } else cam.position.addScaledVector(d.normalize(), s); keepIn(); }
  // drift back to level, unless looking straight up or down the module
  const f = V(0, 0, -1).applyQuaternion(walk.q), up = st.room ? upOf(st.room) : walk.up; if (!drag.on && Math.abs(f.dot(up)) < .82) walk.q.slerp(face(f, up), 1 - Math.exp(-dt * 1.1)); cam.quaternion.copy(walk.q); cam.updateMatrixWorld();
}

/* ---------- pointer ---------- */
const drag = { on: false, x: 0, y: 0, moved: 0, t: 0, pts: new Map() }, ray = new THREE.Raycaster(), ndc = new THREE.Vector2(); ray.layers.enable(1); ray.layers.enable(CUT_AWAY);
const rayAt = (x, y) => { ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, cam); return ray; };
canvas.addEventListener('pointerdown', e => { drag.pts.set(e.pointerId, [e.clientX, e.clientY]); if (st.mode === 'in') tour.hold(); if (drag.pts.size === 1) Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: 0, t: performance.now(), multi: false }); else { drag.multi = true; drag.d = dist(); } if (st.mode === 'in') canvas.setPointerCapture(e.pointerId); });
const dist = () => { const [a, b] = [...drag.pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
canvas.addEventListener('pointermove', e => {
  const p = drag.pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; drag.pts.set(e.pointerId, [e.clientX, e.clientY]); drag.moved += Math.abs(dx) + Math.abs(dy); if (drag.moved > 9) before = null; if (st.mode !== 'in') return;
  if (drag.pts.size > 1) { const d = dist(); zoomIn(drag.d / d); drag.d = d; return; }
  const k = cam.fov / innerHeight * Math.PI / 180 * 1.15; walk.q.multiply(tq.setFromAxisAngle(V(0, 1), dx * k)).multiply(tq.setFromAxisAngle(V(1), dy * k)).normalize(); if (walk.path && !walk.path.free) walk.path = null;
});
const zoomIn = f => { cam.fov = clamp(cam.fov * f, 24, 98); cam.updateProjectionMatrix(); };
const up = e => { drag.pts.delete(e.pointerId); if (drag.pts.size) return; drag.on = false; if (e.type === 'pointerup' && !drag.multi && drag.moved < 9 && performance.now() - drag.t < 450) tap(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { before = null; if (st.mode === 'in') { e.preventDefault(); zoomIn(Math.exp(e.deltaY * .0012)); } }, { passive: false });
const owner = o => { while (o) { if (o.userData.el) return o.userData.el; o = o.parent; } }, crewOf = o => { while (o) { if (o.userData.crew) return o.userData.crew; o = o.parent; } };
const solids = () => { const o = []; for (const el of cur.els.values()) if (el.want && el.g.visible) for (const g of el.parts) g.traverse(m => m.isMesh && m.userData.solid && m.visible && o.push(m)); return o; };
function tap(x, y) {
  if (document.body.classList.contains('bare')) return bare(false); if (tour.on) return; const r = rayAt(x, y); if (st.busy) return; if (st.sizes) return row.tap(r.ray);
  const folk = [...(st.mode === 'out' ? [] : cur.people), ...cur.outs].filter(o => o.visible && o.parent.visible), h = r.intersectObjects(folk, true).find(q => q.object.visible);
  if (st.mode === 'in') { const w = r.intersectObjects(walls(), false)[0]; if (h && (!w || h.distance < w.distance) && h.distance < 6) return openCrew(crewOf(h.object)); return goRay(r); }
  const w = r.intersectObjects(solids(), false).find(q => q.point.y < cut.constant); if (h && (st.mode !== 'out' || !w || h.distance < w.distance)) return openCrew(crewOf(h.object));
  const el = w && owner(w.object); if (el) { select(el); glance(el); } else unpick();
}
const now2 = { t: 0 }; canvas.addEventListener('dblclick', () => { if (st.sel) closeUp(st.sel); });
addEventListener('keydown', e => { if (e.key === 'Escape') { const s = openSheet(); if (s) close(s.id); else if (tour.on) tour.end(); else if (st.sel) unpick(); else if (st.sizes) row.toggle(); else if (walk.win) offWindow(); else if (st.mode === 'in') setMode('out'); } if (e.target !== canvas && e.target !== document.body) return; const k = { ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, -.07], ArrowDown: [0, .07] }[e.key]; if (k) { e.preventDefault(); st.spin = false; if (st.mode === 'in') walk.q.multiply(tq.setFromAxisAngle(V(0, 1), -k[0])).multiply(tq.setFromAxisAngle(V(1), -k[1])); else { const s = new THREE.Spherical().setFromVector3(tv.copy(cam.position).sub(orbit.target)); s.theta -= k[0]; s.phi = clamp(s.phi + k[1], .05, 3.09); cam.position.setFromSpherical(s).add(orbit.target); } } if (e.key === '+' || e.key === '=' || e.key === '-') { const f = e.key === '-' ? 1.12 : .89; if (st.mode === 'in') zoomIn(f); else cam.position.sub(orbit.target).multiplyScalar(f).add(orbit.target); } if (e.key === 'h') bare(!document.body.classList.contains('bare')); });

/* ---------- selection and the info card ---------- */
const glow = [];
const tongue = t => /[\u0400-\u04ff]/.test(t) ? 'ru' : /[\u3040-\u30ff]/.test(t) ? 'ja' : 'zh';
// Puts the engraving in once the card is on screen, so a tap never waits for it
function print(face, el, still) {
  requestAnimationFrame(() => setTimeout(() => {
    if (!still() || !face.clientWidth) return; const at = face.getBoundingClientRect(), tall = el.whole ? innerWidth < 900 ? Math.max(150, Math.min(230, innerHeight * .24)) : face.clientHeight - face.lastElementChild.offsetHeight - 16 : face.clientHeight, small = !el.whole && tall < 150, left = small ? face.clientWidth * .37 : 0; // a short card has its picture on the right, beside the name
    const low = Math.max(small ? 8 : 0, ...[...face.querySelectorAll('h2,.own')].map(e => e.getBoundingClientRect()).filter(b => b.right - at.left > left + 24).map(b => b.bottom - at.top));
    try { const c = engrave(R, el, face.clientWidth * 2, Math.round(tall * 2), { top: low * 2 * .9, left: left * 2, right: small ? 68 : 0, foot: 18, pad: el.whole ? 40 : 26, from: el.d?.id === 'cupola' ? [-.62, -.62, 1] : undefined }); if (c) face.prepend(c); } catch (e) { console.warn(e); } // the card reads fine without it
  }));
}
function select(el) { if (el?.d.cat === 'arm') sizeUp(el);
  for (const g of glow) g.parent?.remove(g); glow.length = 0; st.sel = el; place?.moved(); const box = $('info'); if (!el) { box.hidden = true; before = null; return; }
  for (const p of el.parts) p.traverse(o => { if (o.isMesh && isDrawn(o)) glow.push(Object.assign(new THREE.Mesh(o.geometry, picked), { renderOrder: 6, _p: o })); }); for (const g of glow) g._p.add(g);
  // The card is a stamp: the part engraved, its name, its name at home and the year it flew. The words go under it
  const d = el.d, own = d.ru || d.jp; box.replaceChildren(); let on; const add = (tag, txt, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; on.append(e); return e; };
  on = box; const face = add('div', '', 'face' + (d.name.length > 16 ? ' longer' : d.name.length > 12 ? ' long' : '')), x = add('button', '', 'x'); x.setAttribute('aria-label', 'Close'); x.innerHTML = X; x.onclick = unpick; const more = add('div', '', 'more');
  on = face; add('h2', d.name); if (own) add('p', own, 'own').lang = tongue(own); const year = d.when?.match(/(?:19|20)\d\d/)?.[0] || Math.floor(cur.def.steps.find((_, i) => present(d, i))?.[0] || 0); if (year) add('span', year, 'yr');
  on = more; if (own) add('p', `The name means “${d.mean}”.`, 'mean'); else if (d.sub) add('p', d.sub + '.', 'mean');
  add('p', d.text); const dl = add('dl'); for (const [k, v] of [[d.cat === 'ship' ? 'When' : 'Launched', d.when], ['Ride', d.ride], ['Size', d.size], ['By', d.by]]) if (v) { dl.append(Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: v })); }
  const a = add('div', '', 'acts'); if (el.room) { const b = Object.assign(document.createElement('button'), { className: 'btn hi', textContent: 'Go inside' }); b.onclick = () => setMode('in'); a.append(b); } const c = Object.assign(document.createElement('button'), { className: 'btn ln', textContent: 'Look closer' }); c.onclick = () => { if (innerWidth < 760) select(null); closeUp(el, side(), 1.15); }; if (docks(d)) { const w = Object.assign(document.createElement('button'), { className: 'btn ln', textContent: 'Watch it dock' }); w.onclick = () => dock.start(el); a.append(w); } const s = Object.assign(document.createElement('button'), { className: 'btn ln', textContent: 'Share' }); s.onclick = () => place.share(s); a.append(c, s); reword(box); box.hidden = false; hint(''); print(face, el, () => st.sel === el);
}
const X = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16"/></svg>';

/* ---------- name tags ---------- */
let tagEls = [];
function tags() {
  $('tags').replaceChildren(); tagEls = []; const mk = (txt, cls, f) => { const b = document.createElement('button'); b.className = 'tag ' + cls; b.textContent = txt; b.onclick = f; $('tags').append(b); return b; };
  if (st.sizes) { for (const t of row.labels()) tagEls.push({ e: mk(units(t.text), 'door size', t.go), p: t.p, door: 1 }); return; }
  if (st.mode === 'in' && walk.win) { tagEls.push({ e: mk('Back into the room', 'door fix', offWindow), p: V(), fix: 1 }); return; }
  if (st.mode === 'in' && st.room) { for (const v of views(st.room)) tagEls.push({ e: mk('Look out', 'door out', () => goWindow(v)), p: v.p, door: 1, near: 4.8 }); // only the windows close by, or a long room is all tags
 for (const d of doors(st.room)) tagEls.push({ e: mk(cur.els.get(d.to).d.name, 'door', () => goRoom(d.to)), p: d.p, door: 1 }); return; }
  if (!st.tags) return; for (const el of cur.els.values()) if (!el.d.minor && !el.d.same) tagEls.push({ e: mk(el.d.name.replace(/^(.+) solar wings$/, 'Solar wings $1'), '', () => select(el)), el, pr: el.d.truss ? 1 : el.d.cat ? 2 : KNOWN.has(el.d.id) ? 4 : 3 }); tagEls.sort((a, b) => b.pr - a.pr);
}
// Where the title and the buttons are, so no tag sits on them
let blocks; const block = () => blocks ||= ['title', 'bSet', 'hide', 'side', 'whole', 'ask', 'dock'].map(id => $(id)).filter(e => e?.offsetWidth).map(e => { const r = e.getBoundingClientRect(), fade = e.id === 'dock' ? 40 : 0; return [r.left, r.top + fade, r.width, r.height - fade]; });
const KNOWN = new Set(['kibo', 'columbus', 'cupola', 'destiny', 'zvezda']); // the ISS has too many names for a phone, so these get their place first
const RISE = [0, 32, 64, 96, 128], clear = (taken, x, y, w, h) => y > 4 && !taken.some(([a, b, c, d]) => x < a + c + 4 && x + w + 4 > a && y < b + d + 4 && y + h + 4 > b); // a name with no room where it belongs goes up on a longer line
function tagTick() {
  const taken = [...block()], col = st.sizes || innerHeight <= 520 ? null : $('side').offsetWidth && blocks.find(b => b[0] > innerWidth / 2 && b[3] > 90); for (const t of tagEls) {
    if (t.fix) { t.e.style.transform = `translate(${(innerWidth - (t.w ||= t.e.offsetWidth)) / 2}px,${innerHeight - 170}px)`; continue; }
    if (t.el) { if (!t.el.want || !t.el.g.visible) { t.e.style.visibility = 'hidden'; continue; } t.el.box.getCenter(tv); tv.y = t.el.d.truss ? tv.y : t.el.box.max.y; if (t.el.d.truss) { const z = t.el.box.getCenter(V()).z; tv.set(cur.def.spinAxis[0], cur.def.spinAxis[1] + 2, z); } if (st.mode === 'cut') tv.y = Math.min(tv.y, cut.constant); } else { tv.copy(t.p); if (t.near && tv.distanceTo(cam.position) > t.near) { t.e.style.visibility = 'hidden'; continue; } }
    const far = tv.distanceTo(cam.position); tv.project(cam); let x = (tv.x + 1) / 2 * innerWidth, y = (1 - tv.y) / 2 * innerHeight, ok = tv.z < 1 && Math.abs(tv.x) < 1.05 && Math.abs(tv.y) < 1.02; if (t.door && far < .5) ok = false; const w = t.w ||= t.e.offsetWidth, h = t.door ? t.h ||= t.e.offsetHeight : 28; const px = x, py = y; x -= w / 2; y -= h + 10; if (t.el && (x < 4 || x + w > innerWidth - 4)) ok = false; if (ok && t.el) { const at = [t.up || 0, ...RISE.slice(0, t.pr > 2 ? 5 : 1)].find(u => clear(taken, x, y - u, w, h) && (!u || clear(taken, px - 5, y - u + h + 5, 10, u))); if (ok = at !== undefined) { if (at !== t.up) t.e.style.setProperty('--up', 10 + (t.up = at) + 'px'); y -= at; } } if (t.door) { y = clamp(y, innerHeight > 520 ? 120 : 66, innerHeight - (st.sizes ? 130 : 200)); x = clamp(x, 6, (col && y < col[1] + col[3] + 6 ? col[0] : innerWidth) - w - 6); t.e.style.setProperty('--at', clamp(px - x, 8, w - 8).toFixed(0) + 'px'); t.e.classList.toggle('off', py < y + h); }
    if (ok && clear(taken, x, y, w, h)) { taken.push([x, y, w, h]); if (t.up) taken.push([px - 1, y + h, 2, t.up]); t.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; } else ok = false; t.e.style.visibility = ok ? 'visible' : 'hidden';
  }
}

/* ---------- football field ---------- */
const field = new THREE.Group(); { const p = [], a = 54.85, w = 24.4, ln = (x1, z1, x2, z2) => p.push(x1, 0, z1, x2, 0, z2); ln(-w, -a, w, -a); ln(w, -a, w, a); ln(w, a, -w, a); ln(-w, a, -w, -a); for (let y = -50; y <= 50; y += 5) ln(-w, y * .9144, w, y * .9144); for (let y = -49; y < 50; y++) for (const x of [-w, -2.8, 2.8, w - .9]) ln(x, y * .9144, x + .9, y * .9144); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); field.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff', transparent: true, opacity: .75, depthWrite: false }))); const q = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, a * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2f8f4a', transparent: true, opacity: .3, depthWrite: false })); field.add(q); for (const s of [-1, 1]) { const m = new THREE.MeshBasicMaterial({ color: '#ffd23c' }), t = (x, y, a1, b, c) => { const k = new THREE.Mesh(new THREE.BoxGeometry(a1, b, c), m); k.position.set(x, y, s * a); field.add(k); }; t(0, 1.5, .25, 3, .25); t(0, 3.05, 5.64, .2, .2); t(-2.82, 7.6, .16, 9.1, .16); t(2.82, 7.6, .16, 9.1, .16); } field.visible = false; scene.add(field); }

// Always below the lowest thing this station ever has, Shuttle and turning wings included
function layField() { let low = cur.def.spinAxis ? cur.def.spinAxis[1] - 35 : -12; for (const el of cur.els.values()) if (!el.box.isEmpty()) low = Math.min(low, el.box.min.y); field.position.set(cur.def.home[0] + (cur.def.id === 'iss' ? 4 : 0), low - 5, 0); }

/* ---------- light ---------- */
const LIGHTS = [['moving with the orbit', null], ['day', 1.12], ['sunrise', 5.96], ['night', 4.6]]; let phi = LIGHTS[st.light][1] ?? 1, shadowDirty = 2, envK = '', drawnAt = [];
function lightTick(dt) {
  const w = LIGHTS[st.light][1]; if (w === null) phi = (phi + dt * Math.PI * 2 / 300) % 6.2832; else { let d = ((w - phi + 9.4248) % 6.2832) - 3.1416; phi += d * (calm ? 1 : 1 - Math.exp(-dt * 1.6)); }
  const s = sky.sun.set(Math.cos(phi), Math.sin(phi), .42).normalize(), down = Math.acos(clamp(-s.y, -1, 1)), vis = smooth(LIMB - .035, LIMB + .05, down), warm = smooth(LIMB + .5, LIMB, down);
  sun.position.copy(orbit.target).setY(0).addScaledVector(s, (cur.def.size || 60) * 1.25); if (st.mode === 'in') sun.position.copy(homeOf(cur.def)).addScaledVector(s, cur.def.size * 1.25); sun.target.position.copy(sun.position).addScaledVector(s, -cur.def.size * 1.25); sun.target.updateMatrixWorld();
  sun.color.setRGB(1, lerp(.97, .5, warm), lerp(.92, .22, warm)); sun.intensity = 3.7 * vis; const under = smooth(-.35, .7, s.y); shine.intensity = .1 + 1.15 * under; moon.intensity = 1.25 * (1 - vis); sky.starMat.uniforms.k.value = lerp(1.5, .55, vis); windowsLit(Object.values(built), st.mode === 'out' ? 1 - vis : 0, cam, canvas.height);
  const k = vis < .3 ? 'night' : warm > .45 ? 'dusk' : 'day'; if (k !== envK) { envK = k; scene.environment = ENV[k]; } scene.environmentIntensity = k === 'night' ? 3 : lerp(.35, .72, under) * (.3 + .7 * vis);
  for (const g of cur.spins || []) { const target = Math.atan2(s.y, s.x) - Math.PI / 2; let d = ((target - g.rotation.z + 9.4248) % 6.2832) - 3.1416; g.rotation.z += d * (dt ? 1 - Math.exp(-dt * 1.4) : 1); }
  // The shadows are redrawn in the very frame the sun or a wing has turned a tenth of a degree. Any later and the wings, 34 m long, would shade themselves and flash black
  if (vis > 0) { const at = [phi, ...(cur.spins || []).map(g => g.rotation.z)]; if (at.length !== drawnAt.length || at.some((a, i) => Math.abs(a - drawnAt[i]) > .002)) { drawnAt = at; shadowDirty = Math.max(shadowDirty, 1); } } M.lamp.color.set('#fff3d6');
}

/* ---------- sheets ---------- */
// While a sheet is open the rest of the page is inert, so Tab stays inside it
let covered = false; const openSheet = () => document.querySelector('.sheet:not([hidden])'), behind = off => { covered = off; for (const e of document.body.children) if (!e.matches('.sheet')) e.inert = off; place?.moved(); };
let backTo; const close = id => { $(id).hidden = true; behind(false); sound.suit(false); backTo?.focus?.({ preventScroll: true }); };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function sheet(id, html) { tour.hold(); backTo = document.activeElement; const e = $(id); e.innerHTML = `<div tabindex="-1"><button class="x" aria-label="Close">${X}</button>${html}</div>`; reword(e); e.hidden = false; behind(true); e.onclick = q => { if (q.target === e || q.target.closest('.x')) close(id); }; e.firstElementChild.focus({ preventScroll: true }); return e; }
// The Crew sheet: real people, the record book and the firsts (crewbook.js, fetched when needed), and the posters. Tapping a figure opens its poster.
const PAGES = [['people', 'People'], ['records', 'Record book'], ['firsts', 'Firsts'], ['suits', 'Suits'], ['life', 'Life on board']]; let crewPage = 'people';
function openCrew(id, page = id ? 'life' : crewPage) {
  st.playing = 0; sound.suit(!!id && cur.outs.some(o => o.userData.crew === id)); // a spacewalker's own breathing
  const e = sheet('crew', `<h2>The crews</h2><div class="tabs" role="group" aria-label="Pages">${PAGES.map(([k, n]) => `<button data-page="${k}">${n}</button>`).join('')}</div><div class="page"></div>`), box = e.querySelector('.page');
  const api = { cur: cur.def, STATIONS, reword, top: () => e.firstElementChild.scrollTop = 0, visit(def) { close('crew'); if (cur.def !== def) show(def); } };
  const turn = async page => {
    crewPage = page; api.top(); e.querySelectorAll('[data-page]').forEach(b => b.setAttribute('aria-pressed', b.dataset.page === page)); if (page === 'life') return life(box, id);
    box.innerHTML = '<p class="lead">Fetching the crew files…</p>';
    try { const book = await import('./crewbook.js?v=7'); if (crewPage === page) book.fill(box, page, api); } catch (err) { console.warn(err); box.innerHTML = '<p class="lead">These pages didn’t load. Check your connection, then close this and try again.</p>'; }
  };
  e.querySelectorAll('[data-page]').forEach(b => b.onclick = () => turn(b.dataset.page)); return turn(page);
}
function life(box, id) {
  const ids = Object.keys(CREW); id = CREW[id] ? id : ids.find(k => CREW[k].st === cur.def.id);
  box.innerHTML = `<p class="lead">What living up there was like, from 1971 to now. The people on the posters are invented; what they’re doing is real.</p><div class="row" tabindex="0">${ids.map(k => { const c = CREW[k]; return `<article class="card perf" id="c-${k}">${poster(k)}<div><h3>${esc(c.role)}</h3><span>${esc(c.where)}</span><p>${esc(c.text)}</p><p>${esc(c.fact)}</p></div></article>`; }).join('')}</div><div class="nav"><button class="btn" data-d="-1">Previous</button><button class="btn" data-d="1">Next</button></div>`; reword(box);
  const row = box.querySelector('.row'), go = (i, b) => { const c = row.children[i]; row.scrollTo({ left: c.offsetLeft - (row.clientWidth - c.offsetWidth) / 2, behavior: b }); }; go(ids.indexOf(id), 'instant');
  box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const w = row.children[1].offsetLeft - row.children[0].offsetLeft; row.scrollBy({ left: b.dataset.d * w, behavior: calm ? 'instant' : 'smooth' }); });
}
const MADE = [
  ['The ISS outside', '<a href="https://science.nasa.gov/resource/international-space-station-3d-model/">NASA’s own 3D model</a>, made by its visualization team (VTAD) and reworked in Blender to run on a phone. NASA doesn’t endorse this page.'],
  ['Everything else', 'The newest parts, the other stations and all the rooms were built by hand in Blender from published sizes and NASA’s photos. They’re close, not exact.'],
  ['Facts', 'ISS dates, sizes and docked ships were checked in January 2027 against NASA, ESA, the Canadian Space Agency and Wikipedia.'],
  ['People', 'The people in the crew pages are real. Their photos are mostly NASA’s, each with its own credit, and none of them endorse this page. The figures and posters are invented people, posed in Blender from MakeHuman bodies and clothes (CC0).'],
  ['Earth', '<a href="https://visibleearth.nasa.gov/collection/1484/blue-marble">NASA’s Blue Marble</a>, with clouds and city lights from <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), reworked to fit this page. It’s drawn a little farther away than it really is so you can see the curve, and one lap takes 5 minutes here instead of 93.'],
  ['Stars', 'The <a href="http://tdc-www.harvard.edu/catalogs/bsc5.html">Yale Bright Star Catalogue</a>, 5th edition. The Milky Way’s clouds are our own, and so are the exact spots of the lit windows.'],
  ['Materials', 'Blanket creases, and the metal and cloth indoors: <a href="https://ambientcg.com/">ambientCG</a> (CC0).'],
  ['Sounds', 'Made with ElevenLabs. Space itself is silent, so the hum outside is invented.'],
  ['Lettering', 'Prosto One by Jovanny Lemonad and Pavel Emelyanov, and Alegreya Sans by the Alegreya Sans Project Authors (<a href="https://openfontlicense.org/">SIL Open Font License</a>).'],
  ['Who', 'Made by Kelbo with Claude.']];
function openAbout() { const d = cur.def; st.playing = 0;
  const e = sheet('about', `<h2>${esc(d.name)}</h2><div class="story"><div class="face"><p>${d.ru ? `<span lang="${tongue(d.ru)}">${esc(d.ru)}</span>` : ''}<span>${esc(d.years)}</span></p></div><div class="told"><p class="lead">${d.ru ? `<b>The name means “${esc(d.mean)}”.</b> ` : ''}${esc(d.line)}</p>${d.note ? `<p class="note">${esc(d.note)}</p>` : ''}<dl class="facts">${d.stats.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${d.id === 'iss' ? '<p class="note">A US law signed in December 2026 keeps it running through September 2032, as long as it stays safe. NASA’s plan after that is to steer it down into the ocean, but the law also asks for a study of leaving it in orbit.</p>' : ''}<p class="nav"><button class="btn hi" id="aTour">Take the tour</button><button class="btn" id="aShare">Share this view</button><a class="btn ln" href="../lab.html">More from the Lab</a></p></div><section class="made"><h3>How it was made</h3><dl>${MADE.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section></div>`); $('aShare').onclick = e => place.share(e.currentTarget); $('aTour').onclick = () => { close('about'); tour.start(); };
  print(e.querySelector('.face'), { parts: [...cur.els.values()].filter(o => o.want).flatMap(o => o.parts), whole: true }, () => !e.hidden);
}

/* ---------- controls ---------- */
let hintT; function hint(t, ms = 6000) { clearTimeout(hintT); const h = $('hint'); if (!t || tour?.on) { h.style.opacity = 0; return; } h.textContent = units(t); h.style.opacity = 1; hintT = setTimeout(() => h.style.opacity = 0, ms); }
const bare = on => { document.body.classList.toggle('bare', on); $('hide').setAttribute('aria-pressed', on); $('hide').setAttribute('aria-label', on ? 'Show the controls again' : 'Hide everything but the view'); $('hide').lastElementChild.textContent = on ? 'Show' : 'Hide'; if (on) select(null); };
function ui(full) {
  place?.moved(); blocks = null;
  sound.place(st.mode === 'in' && st.room ? st.room.d.room.style || 'us' : null);
  const D = cur.def, r = $('range'), m = st.mode, s = D.steps[st.step]; if (full) { document.body.dataset.s = D.id; $('tName').textContent = D.id === 'iss' && (innerWidth < 760 || innerHeight <= 520) ? 'The ISS' : D.name; [...$('eras').children].forEach((b, i) => { const on = STATIONS[i] === D && !st.sizes; b.setAttribute('aria-pressed', on); if (on) $('eras').scrollTo({ left: b.offsetLeft - ($('eras').clientWidth - b.offsetWidth) / 2, behavior: calm ? 'instant' : 'smooth' }); }); }
  $('tSub').innerHTML = m === 'in' && st.room ? `${st.room.d.name.length > 15 ? '' : 'You’re in '}<i>${esc(st.room.d.name)}</i>` : `${esc(D.years)} <i class="go">About it</i>`;
  document.body.classList.toggle('sizes', st.sizes); $('bSizes').setAttribute('aria-pressed', st.sizes); if (st.sizes) { $('tName').textContent = 'Side by side'; $('tSub').textContent = 'All to one scale. Tap one.'; }
  const tl = m === 'out' || m === 'in'; $('play').hidden = m !== 'out'; $('slide').style.visibility = m === 'in' ? 'hidden' : ''; $('slide').style.display = m === 'in' ? 'none' : '';
  if (tl) { r.max = D.steps.length - 1; r.step = 1; r.value = st.step; r.setAttribute('aria-label', 'Build timeline'); $('sA').textContent = s[1]; $('sB').textContent = Math.floor(s[0]); r.setAttribute('aria-valuetext', `${Math.floor(s[0])}: ${s[1]}`); }
  else { r.max = 1; r.step = .005; r.value = m === 'xray' ? st.peel : st.slice; r.setAttribute('aria-label', m === 'xray' ? 'How much hull is peeled' : 'Slice height'); $('sA').textContent = m === 'xray' ? 'Slide to peel the hull, front to back' : 'Slide to slice, top to bottom'; $('sB').textContent = ''; r.removeAttribute('aria-valuetext'); }
  bar(); $('playI').setAttribute('d', st.playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5l12 7-12 7z'); $('play').setAttribute('aria-label', st.playing ? 'Pause' : 'Play the build from the start');
}
const bar = () => { const r = $('range'); r.style.setProperty('--p', r.value / r.max * 100 + '%'); };
$('range').oninput = e => { const v = +e.target.value; bar(); st.spin = st.spin && st.mode === 'out'; if (st.mode === 'xray') { st.peel = v; peelTo = null; clips(); } else if (st.mode === 'cut') { st.slice = v; clips(); } else { st.playing = 0; setStep(v); } };
$('play').onclick = () => { if (st.playing) st.playing = 0; else { if (st.step >= cur.def.steps.length - 1) setStep(0); st.playing = 1.5; select(null); frameUp(); } ui(); };
// Stay close while the station is small, then back away as it grows
let framed; function frameUp() { const k = cur.def.id === 'iss' ? lerp(.46, 1, smooth(4, 14, st.step)) : 1, d = side(), f = fit(cur.def, d); if (st.playing && (k !== framed || !tween)) { framed = k; flyTo(f.t.clone().addScaledVector(d, f.p.distanceTo(f.t) * k), f.t, 1.9); } }
// Dips to black while the scene changes, so nobody sees it being built
async function travel(change, line) { if (st.busy) return; st.busy = true; $('fade').style.opacity = 1; await new Promise(r => setTimeout(r, calm ? 30 : 290)); change(); await R.compileAsync(scene, cam).catch(() => 0); $('fade').style.opacity = 0; st.busy = false; hint(line, 6500); }
const row = sizes({ st, cam, orbit, STATIONS, get cur() { return cur; }, show, travel, flyTo, shade, redraw() { ui(true); tags(); } }); $('bSizes').onclick = row.toggle;
for (const b of $('modes').children) b.onclick = () => { st.playing = 0; if (b.dataset.m === 'in' && st.mode === 'in') return; setMode(b.dataset.m); };
$('eras').append(...STATIONS.map(d => { const b = document.createElement('button'); b.innerHTML = `<b>${esc(d.short)}</b><span>${d.from}</span>`; b.onclick = () => { if (d !== cur.def || st.sizes) travel(() => show(d), d.line); }; return b; }));
$('title').onclick = () => { if (!st.sizes) openAbout(); }; $('bCrew').onclick = () => openCrew(); $('hide').onclick = () => bare(!document.body.classList.contains('bare'));
const pressed = () => { $('bTags').setAttribute('aria-pressed', st.tags); $('bLight').setAttribute('aria-pressed', st.light > 0); $('bLight').setAttribute('aria-label', 'Light: ' + LIGHTS[st.light][0]); }; pressed();
$('bTags').onclick = () => { keep('tags', st.tags = !st.tags); pressed(); tags(); };
$('bSet').onclick = () => { st.playing = 0; openSettings({ sheet, touch, tour: () => { close('settings'); tour.start(); }, apply: k => { if (k === 'picture') quality(); else if (st.sel) select(st.sel); } }); };
$('bSound').onclick = e => { const on = sound.toggle(); e.currentTarget.setAttribute('aria-pressed', on); hint(on ? 'Sound on. Go inside to hear the fans.' : 'Sound off', 2600); };
$('bLight').onclick = () => { keep('light', st.light = (st.light + 1) % LIGHTS.length); pressed(); hint('Light: ' + LIGHTS[st.light][0], 1600); };
$('bField').onclick = e => { st.field = !st.field; field.visible = st.field; e.currentTarget.setAttribute('aria-pressed', st.field); if (st.field) { layField(); const f = fit(cur.def); if (cur.def.id !== 'iss') flyTo(f.p.sub(f.t).multiplyScalar(110 / cur.def.size * .75).add(f.t), f.t); hint(`An American football field, end zones included: ${kept.units === 'feet' ? '360 ft. A Canadian one is longer, at 450 ft.' : '110 m. A Canadian one is longer, at 137 m.'}`, 7000); } };

const dock = docking({ st, cam, orbit, select, flyTo, say: hint, sound: k => sound.hit(k), calm: () => calm, outside: () => { st.playing = 0; setMode('out'); ui(); } });

const tour = tours({ get sunAt() { return phi; }, set sunAt(v) { phi = v; }, side, st, ISS, X, canvas, calm, kept, keep, units, hint, ui, get cur() { return cur; }, travel, show, select, setStep, setMode, measure, fit, shot, flyTo, moved: () => place.moved(), goTo: (id, inside) => place.goTo(id, inside) });

/* ---------- loop ---------- */
let still = 2; // frames left to draw behind an open sheet, where the picture then rests to save heat
function size() { still = 2; const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; lookAt(true); blocks = null; for (const t of tagEls) t.w = 0; }
addEventListener('resize', () => { const turned = innerWidth < innerHeight !== cam.aspect < 1; size(); if (cur) ui(true); if (st.sizes && turned) { row.again(); tags(); } });
let last = 0, slow = .016, n = 0, wasMoving = false;
// How hard the phone works. Auto lowers the sharpness by itself when frames come slowly; Saver starts low and draws 30 times a second
function quality() {
  const q = kept.picture; dpr = q === 'saver' ? Math.min(best, 1.3) : best; floor = q === 'full' ? best : Math.min(dpr, 1.5); slow = .016; n = 0; R.setPixelRatio(dpr); size();
  sun.shadow.mapSize.setScalar(q === 'saver' ? 1024 : touch ? 2048 : 4096); sun.shadow.map?.dispose(); sun.shadow.map = null; shadowDirty = 2; indoors();
}
quality();
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden) { last = t; still = 2; return; } if (covered && still-- <= 0) { still = 0; last = t; return; } if (kept.picture === 'saver' && t - last < 28) return; const raw = (t - last) / 1000; last = t; const dt = Math.min(raw, .06); st.t += dt; n++;
  if (n > 90 && raw < .5) { slow = slow * .96 + raw * .04; if (slow > .042 && dpr > floor) { dpr = Math.max(floor, dpr - .25); R.setPixelRatio(dpr); size(); slow = .03; n = 30; } }
  if (st.playing && !(st.playing -= dt, st.playing > 0)) { if (st.step < cur.def.steps.length - 1) { setStep(st.step + 1); st.playing = 1.75; frameUp(); } else { st.playing = 0; ui(); } }
  if (peelTo !== null && st.mode === 'xray') { st.peel = Math.min(peelTo, st.peel + dt * .62); clips(); $('range').value = st.peel; bar(); if (st.peel >= peelTo) peelTo = null; }
  dock.tick(dt); tour.tick(dt); const moved = pose(dt); if (!calm) for (const f of cur.anims) f(st.t); else if (n === 1) for (const f of cur.anims) f(0);
  if (moved && n % 6 === 0 || moved !== wasMoving) measure(); wasMoving = moved;
  for (const p of cur.people) { const u = p.userData; if (!u.p.run && !calm && u.p.pose !== 'sleep') { p.position.y = u.y0 + (u.lift || 0) + Math.sin(st.t * .5 + u.ph) * .035; p.rotation.x = Math.sin(st.t * .31 + u.ph) * .05; } if (u.p.run) runTick(u, p); if (!calm && p.visible) idle(p, st.t, dt, st.mode === 'in' && cam.position); if (st.mode === 'cut') p.visible = p.getWorldPosition(tv).y < cut.constant + .8; if (st.mode === 'in') p.visible = p.getWorldPosition(tv).distanceTo(cam.position) > (u.p.tilt ? 1.9 : .75); }
  const T = stepT(st.step); for (const o of cur.outs) { const p = o.userData.p; if (p) o.visible = T >= p.t; else if (o.userData.t) o.visible = T >= o.userData.t; if (st.mode === 'cut' && (p?.at ? p.at[1] : o.getWorldPosition(tv).y) > cut.constant) o.visible = false; if (p && o.userData.crew && !calm) { o.position.y = o.userData.y0 + Math.sin(st.t * .4) * .06; o.rotation.z = p.rot[2] + Math.sin(st.t * .27) * .06; } }
  lookAt(); if (Math.abs(aim.want[0] - aim.x) + Math.abs(aim.want[1] - aim.y) > .3) { const k = 1 - Math.exp(-dt * 6); aim.x = lerp(aim.x, aim.want[0], k); aim.y = lerp(aim.y, aim.want[1], k); offset(); }
  if (st.mode === 'in') { if (!st.busy) insideTick(dt); } else { if (tween) { tween.k = Math.min(1, tween.k + dt / tween.s); const k = tween.k < .5 ? 4 * tween.k ** 3 : 1 - Math.pow(-2 * tween.k + 2, 3) / 2; fly(tween, k); if (tween.k >= 1) tween = null; } orbit.autoRotate = st.spin && !st.sel; orbit.update(); }
  sky.update(dt); lightTick(dt); if (shadowDirty) { R.shadowMap.needsUpdate = true; shadowDirty--; trimNow = true; }
  R.clear(); sky.render(R, cam); if (trimNow) { trimNow = false; trim(); } R.clearDepth(); R.render(scene, cam); if (tagEls.length) tagTick();
}
function runTick(u, p) { const t = st.t * (calm ? 0 : 9), { A, G } = u.fig.userData, s = Math.sin(t), c = Math.cos(t); G[0][0].rotation.x = -.35 + s * .75; G[1][0].rotation.x = -.35 - s * .75; G[0][1].rotation.x = .75 - c * .6; G[1][1].rotation.x = .75 + c * .6; A[0][0].rotation.x = -.1 - s * .6; A[1][0].rotation.x = -.1 + s * .6; p.position.y = Math.max(...G.map(plant, u.p.run)); }
// how high a runner stands so the lower foot meets the floor: from the hip and knee angles to the heel and toe. run is [floor height, how fast it rises to either side (Skylab's ring curves up)]
function plant([hip, knee]) { const a = hip.rotation.x, b = a + knee.rotation.x; return Math.max(...[[-.56, -.08], [-.55, .19]].map(([y, z]) => { const h = -.03 - .418 * Math.cos(a) + y * Math.cos(b) - z * Math.sin(b), f = -.418 * Math.sin(a) + y * Math.sin(b) + z * Math.cos(b); return this[0] + Math.abs(f) * this[1] - h; })); }

await boot('Bolting modules together…', 74); show(ISS);
const refit = k => { if (!k) return; const S = built.iss; fitStation(S, k); S.fine = k.mat; reskin(S); };
await Promise.race([fine.then(refit), new Promise(r => setTimeout(r, 7000))]);
place = handy({ get flying() { return !!tween; }, unblock() { blocks = null; }, st, cam, orbit, STATIONS, touch, get cur() { return cur; }, show, setStep, setMode, enter, select, unpick, glance, shot, side, closeUp, measure, present, R, sun: () => tv.copy(sun.position).sub(sun.target.position).normalize(), fit, flyTo, sheet, close, openSheet, esc, hint, row, tour });
await boot('Waking the crew…', 92); if (st.tags) tags(); place.start(); lightTick(0);
await R.compileAsync(scene, cam).catch(() => 0); requestAnimationFrame(t => { last = t; frame(t); });
whole.then(([day, aux]) => sky.swap({ day, aux })).catch(e => console.warn(e));
await boot('Ready', 100); arrive(); $('boot').style.opacity = 0; setTimeout(() => $('boot').remove(), 1000); setTimeout(() => st.sel || st.sizes || st.mode === 'in' || tour.on || tour.invite() || hint(touch ? 'Drag to turn, pinch to size, tap any part.' : 'Drag to turn, scroll to size, click any part.'), 900);
self.LO = { st, cam, orbit, sky, show, STATIONS, setMode, setStep, select, get cur() { return cur; }, set phi(v) { phi = v; }, walk, goRoom, goWindow, offWindow, views, closeUp, R, scene, openCrew, openAbout, clips, place, row, tour };
