// Measures how much space each hull leaves for the room inside it, and writes low-orbit/js/fit.js. The rooms are square and the hulls are
// round, so without this their corners come out through the skin. Run it again after changing a hull, a room or the station model.
//
//   python3 -m http.server 8123      (in the repo root)
//   node .github/low-orbit/fit.cjs   (needs Playwright with Chromium)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 240 } });
  await p.route(/cloudflareinsights|posthog/, r => r.abort()); await p.goto('http://localhost:8123/low-orbit/'); await p.waitForFunction(() => window.LO && !document.getElementById('boot'), null, { timeout: 240000 });
  const fit = await p.evaluate(async () => {
    const T = await import('three'), { loadStation } = await import('/low-orbit/js/station.js'), { STEP, TURNS, code } = await import('/low-orbit/js/fit.js');
    const { shapes } = await loadStation(Promise.resolve(new T.Texture())), out = {}, DX = .05, NT = TURNS * 4, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), n = new T.Vector3(), q = new T.Vector3(); LO.st.spin = false;
    for (const def of LO.STATIONS) {
      LO.show(def); const S = LO.cur; S.g.updateMatrixWorld(true);
      for (const el of S.els.values()) {
        const r = el.d.room; if (!r || r.cupola || r.tube) continue; const nx = Math.ceil(r.L / DX), far = Array.from({ length: nx }, () => new Float32Array(NT));
        const add = (g, m) => { // the outermost outward-facing surface in each little patch
          const P = g.attributes.position, I = g.index.array; for (let i = 0; i < I.length; i += 3) {
            A.fromBufferAttribute(P, I[i]).applyMatrix4(m); B.fromBufferAttribute(P, I[i + 1]).applyMatrix4(m); C.fromBufferAttribute(P, I[i + 2]).applyMatrix4(m); n.subVectors(B, A).cross(q.subVectors(C, A)); if (n.length() < 2e-4) continue; n.normalize();
            const k = Math.min(160, Math.ceil(Math.max(A.distanceTo(B), B.distanceTo(C), A.distanceTo(C)) / .03)); for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) { const s = u / k, t = v / k, x = A.x + (B.x - A.x) * s + (C.x - A.x) * t, y = A.y + (B.y - A.y) * s + (C.y - A.y) * t, z = A.z + (B.z - A.z) * s + (C.z - A.z) * t, d = Math.hypot(y, z); if (x < 0 || x >= r.L || d < (x > r.a - .1 && x < r.b + .1 ? .55 : .3) || n.y * y + n.z * z < .05 * d) continue; const i = x / DX | 0, j = ((Math.atan2(z, y) / 6.2832 + 1) % 1) * NT | 0; if (d > far[i][j]) far[i][j] = d; }
          }
        };
        const h = def.id === 'iss' && shapes.get(el.d.id); if (h) add(h.g, new T.Matrix4().compose(new T.Vector3(h.lo[0], h.lo[1] - (r.lift || 0), h.lo[2]), new T.Quaternion(), new T.Vector3().setScalar(h.s)));
        else { const inv = el.g.matrixWorld.clone().invert(); el.g.traverse(o => { if (o.userData.solid && !el.covers.includes(o)) add(o.geometry, inv.clone().multiply(o.matrixWorld)); }); }
        for (const row of far) { const m = Math.min(...row.filter(Boolean)); if (m < 9) for (let j = 0; j < NT; j++) row[j] ||= m; } // a hole in the hull: go by the tightest side
        // the tightest spot around each corner of the table, so a handrail or an aerial doesn't count as hull
        let s = '', tight = false; for (let i = 0; i * STEP <= r.L + STEP; i++) for (let j = 0; j < TURNS; j++) { let m = 9; const c = Math.round(i * STEP / DX), e = Math.round(STEP / DX * .7); for (let x = Math.max(0, c - e); x <= Math.min(nx - 1, c + e); x++) for (let t = -3; t <= 3; t++) { const d = far[x][(j * 4 + t + NT) % NT]; if (d && d < m) m = d; } s += code(m); if (i * STEP > r.a - .3 && i * STEP < r.b + .3 && m < r.w * 1.6) tight = true; }
        if (tight) (out[def.id] ||= {})[el.d.id] = s;
      }
    }
    return out;
  });
  const file = path.join(__dirname, '../../low-orbit/js/fit.js'), src = fs.readFileSync(file, 'utf8'); fs.writeFileSync(file, src.slice(0, src.indexOf('export const FIT')) + 'export const FIT = {\n' + Object.entries(fit).map(([k, v]) => `  ${k}: {\n` + Object.entries(v).map(([i, s]) => `    ${i}: '${s}',\n`).join('') + '  },\n').join('') + '};\n');
  for (const [k, v] of Object.entries(fit)) console.log(k, Object.keys(v).join(' ')); await b.close();
})();
