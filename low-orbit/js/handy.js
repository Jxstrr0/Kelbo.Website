// The conveniences around the 3D: the Whole station button, the parts list, links to a place, and the Back button.
// main.js runs the scene and hands over what this file needs to steer it (`lo`).
import { Color, DoubleSide, InstancedMesh, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Vector3, WebGLRenderTarget } from 'three';
import { isDrawn } from './station.js';
const $ = id => document.getElementById(id);
const LIVE = self.LIVE; // set only in the copy inside Claude: this page's own address. That copy sits in a frame, so it shares links to the real page, writes its own as #iss-cupola-inside, and leaves the Back button alone
const VIEW = { xray: 'xray', cutaway: 'cut', inside: 'in' }; // the words a link uses for the views

export function handy(lo) {
  const { st, esc, hint } = lo;

  /* ---------- going to a part or a room ---------- */
  // The step to be at to see a part: this one if it's there, otherwise the last one it was
  function stepWith(d) { if (lo.present(d, st.step)) return st.step; for (let i = lo.cur.def.steps.length - 1; i >= 0; i--) if (lo.present(d, i)) return i; return -1; }
  // A side the part can be seen from: the one you're on if most of it shows, otherwise the one that shows the most of it, sunny sides
  // first. It counts what really shows: from each side the station is drawn tiny and black with the part in white
  const SIDES = [[.6, .5, .8], [-.6, .5, .8], [.6, .5, -.8], [-.6, .5, -.8], [.5, -.7, .7], [-.5, -.7, .7], [.5, -.7, -.7], [-.5, -.7, -.7], [1, .2, .1], [-1, .2, .1], [.1, .2, 1], [.1, .2, -1], [0, -1, .25], [0, 1, .25]].map(v => new Vector3(...v).normalize());
  function clearSide(el) {
    const R = lo.R, s = new Scene(), mat = c => new MeshBasicMaterial({ color: c, side: DoubleSide }), black = mat('#000'), white = mat('#fff'), others = [];
    for (const e of lo.cur.els.values()) if (e.want && e.g.visible) for (const p of e.parts) p.traverseVisible(o => {
      if (!o.isMesh || !isDrawn(o) || o.material.transparent && o.material.opacity < .5) return; const m = o.isInstancedMesh ? new InstancedMesh(o.geometry, null, 0) : new Mesh(o.geometry);
      if (o.isInstancedMesh) { m.instanceMatrix = o.instanceMatrix; m.count = o.count; m.frustumCulled = false; } m.material = e === el ? white : black; m.matrixAutoUpdate = false; m.matrix.copy(o.matrixWorld); s.add(m); if (e !== el) others.push(m);
    });
    const a = lo.cam.aspect, w = Math.round(150 * Math.sqrt(a)), h = Math.round(150 / Math.sqrt(a)), eye = new PerspectiveCamera(lo.cam.fov, a, lo.cam.near, lo.cam.far), rt = new WebGLRenderTarget(w, h), px = new Uint8Array(w * h * 4), was = R.getRenderTarget(), col = R.getClearColor(new Color()), al = R.getClearAlpha(), shadows = R.shadowMap.autoUpdate;
    const shows = (side, alone) => { const v = lo.shot(el, side); eye.position.copy(v.p); eye.lookAt(v.t); for (const m of others) m.visible = !alone; R.clear(); R.render(s, eye); R.readRenderTargetPixels(rt, 0, 0, w, h, px); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 127) n++; return n; };
    R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 1); const now = lo.side(); let best = now;
    if (shows(now) < shows(now, true) * .75) { let most = -1; for (const side of SIDES) { const n = shows(side) * (1 + .3 * lo.sun().dot(side)) * (Math.max(...side.toArray().map(Math.abs)) > .9 ? .55 : 1); /* a corner view has more depth than a flat one */ if (n > most) { most = n; best = side; } } }
    R.setRenderTarget(was); R.setClearColor(col, al); R.shadowMap.autoUpdate = shadows; rt.dispose(); black.dispose(); white.dispose(); return best;
  }
  function goTo(id, inside) {
    const el = lo.cur.els.get(id), i = el ? stepWith(el.d) : -1; if (i < 0) return false; const travelled = i !== st.step; inside &&= !!el.room;
    if (!inside && (st.mode === 'in' || st.mode === 'cut' && !el.room)) lo.setMode('out'); // Cutaway hides much of what isn't a room
    if (travelled) { st.playing = 0; lo.setStep(i, true); lo.measure(); }
    if (st.mode === 'in') lo.enter(id); else { lo.select(el); if (inside) lo.setMode('in'); else lo.closeUp(el, clearSide(el)); }
    if (travelled && !inside) hint(`Moved to ${Math.floor(lo.cur.def.steps[i][0])}, when it was there.`); return true;
  }

  /* ---------- the whole station again ---------- */
  function away() {
    if (st.mode === 'in' || st.playing || st.sizes || lo.flying || !lo.cur) return false; const f = lo.fit(lo.cur.def, lo.side()), far = lo.cam.position.distanceTo(lo.orbit.target) / f.p.distanceTo(f.t);
    return lo.orbit.target.distanceTo(f.t) > lo.cur.def.size * .1 || far < .6 || far > 1.7;
  }
  function whole() { if (st.sizes) { const v = lo.row.view(); return lo.flyTo(v.p, v.t); } lo.select(null); const f = lo.fit(lo.cur.def, lo.side()); lo.flyTo(f.p, f.t); }
  $('whole').onclick = whole; setInterval(() => { const was = $('whole').hidden; if ((($('whole').hidden = !away())) !== was) lo.unblock(); }, 300);
  addEventListener('keydown', e => { if (e.key === 'c' && !e.ctrlKey && !e.metaKey && st.mode !== 'in' && !lo.openSheet()) whole(); });

  /* ---------- the parts list ---------- */
  const GROUPS = [['Rooms', d => d.room], ['Ships', d => d.cat === 'ship'], ['Arms and robots', d => d.cat === 'arm'], ['Backbone and solar wings', d => d.truss], ['Everything else', () => true]];
  function openParts() {
    st.playing = 0; const left = [...lo.cur.els.values()].map(e => e.d).filter(d => !d.same && stepWith(d) >= 0), here = st.mode === 'in' ? st.room?.d.id : st.sel?.d.id;
    const row = d => `<li><button class="pick" data-go="${d.id}"${d.id === here ? ' aria-current="true"' : ''}><b>${esc(d.name)}</b><span>${esc([d.sub, d.when].filter(Boolean).join(', ').replace(', From', ', from') + (d.mean && d.cat !== 'ship' ? `. The name means “${d.mean}”.` : ''))}</span></button>${d.room ? `<button class="btn" data-in="${d.id}" aria-label="Go inside ${esc(d.name)}">Go inside</button>` : ''}</li>`;
    const html = GROUPS.map(([name, is]) => { const mine = left.filter(is); for (const d of mine) left.splice(left.indexOf(d), 1); return mine.length ? `<h3>${name}</h3><ul class="list">${mine.map(row).join('')}</ul>` : ''; }).join('');
    const e = lo.sheet('parts', `<h2>Parts</h2><p class="lead">Tap one to fly to it.</p>${html}`);
    e.querySelectorAll('[data-go],[data-in]').forEach(b => b.onclick = () => { lo.close('parts'); goTo(b.dataset.go || b.dataset.in, !!b.dataset.in); });
  }
  $('bParts').onclick = openParts;

  /* ---------- links: #sizes, #mir, #iss/cupola, #iss/cupola/inside, #iss/step3, #iss/xray ---------- */
  function address() {
    if (st.sizes) return '#sizes';
    const D = lo.cur.def, a = [D.id], part = st.mode === 'in' ? st.room?.d.id : st.sel?.d.id, view = Object.keys(VIEW).find(k => VIEW[k] === st.mode);
    if (st.step !== (D.start ?? D.steps.length - 1)) a.push('step' + (st.step + 1)); if (part) a.push(part); if (view && (part || view !== 'inside')) a.push(view);
    return a.length === 1 && D.id === 'iss' ? '' : '#' + a.join('/');
  }
  function follow(hash) {
    if (hash === '#sizes') { if (!st.sizes) lo.row.toggle(); return; }
    const [id, ...rest] = hash.replace(/^#/, '').toLowerCase().split(/[/-]/), D = lo.STATIONS.find(s => s.id === id); if (!D) return;
    lo.show(D); const n = +rest.find(w => /^step\d+$/.test(w))?.slice(4); if (n) { lo.setStep(n - 1, true); lo.measure(); }
    const view = VIEW[rest.find(w => Object.hasOwn(VIEW, w))], part = rest.find(w => lo.cur.els.has(w));
    if (view === 'xray' || view === 'cut') lo.setMode(view); if (part) goTo(part, view === 'in'); else if (view === 'in') lo.setMode('in');
  }
  async function share(b) {
    const say = text => { const was = b.textContent; b.textContent = text; setTimeout(() => { b.textContent = was; }, 2600); };
    const url = (LIVE || location.origin + location.pathname) + address(), title = `${st.sel?.d.name || st.room?.d.name || lo.cur.def.name} | Low Orbit`;
    if (lo.touch && navigator.share && !LIVE) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(url); say('Link copied'); } catch { say(LIVE ? 'Couldn’t copy it here' : 'Copy it from the address bar'); }
  }

  /* ---------- the Back button ----------
     While a panel, a card or a room is open there is one extra entry in the browser's history (lo: 1). Back uses it up, which closes
     the top one instead of leaving the page. Closing it by hand takes the entry away again. */
  const plain = () => address().replaceAll('/', '-');
  let extra = !LIVE && history.state?.lo === 1, undoing = false, timer;
  const anyOpen = () => !!(lo.openSheet() || st.sel || st.sizes || st.mode === 'in' || lo.tour.on);
  function closeTop() { const s = lo.openSheet(); if (s) lo.close(s.id); else if (lo.tour.on) lo.tour.end(); else if (st.sel) lo.unpick(); else if (st.sizes) lo.row.toggle(); else if (st.mode === 'in') lo.setMode('out'); }
  function settle() {
    if (LIVE) { if (location.hash !== plain()) location.replace(plain() || '#'); return; }
    if (undoing) return; const open = anyOpen(), url = location.pathname + location.search + address();
    if (!open && extra) { undoing = true; extra = false; history.back(); return; }
    if (open && !extra) { extra = true; history.pushState({ lo: 1 }, '', url); } else if (location.hash !== address() || !history.state) history.replaceState({ lo: +extra }, '', url);
  }
  const moved = () => { clearTimeout(timer); timer = setTimeout(settle, 250); }; // main.js calls this whenever the place changes
  addEventListener('popstate', e => {
    if (!e.state) return; // a new link was typed: hashchange has it
    extra = e.state.lo === 1; if (undoing) undoing = false; else if (!extra) closeTop(); moved();
  });
  addEventListener('hashchange', () => { if (LIVE ? location.hash === plain() : history.state) return; const s = lo.openSheet(); if (s) lo.close(s.id); extra = false; follow(location.hash); moved(); });
  function start() { const h = location.hash; if (!LIVE) history.replaceState({ lo: +extra }, ''); if (h) follow(h); moved(); }

  return { moved, start, share, goTo, look: el => { lo.select(el); lo.glance(el); } };
}
