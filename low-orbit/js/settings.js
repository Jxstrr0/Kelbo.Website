// What the visitor picked, kept on this device between visits: name tags, light, units and how hard the phone works.
// Also the Settings and help sheet, and what to do if the browser drops the 3D.
const KEY = 'kelbo.lowOrbit', OK = { tags: [false, true], light: [0, 1, 2, 3], units: ['metric', 'feet'], picture: ['auto', 'saver', 'full'], tour: [false, true] };
export const kept = { tags: false, light: 0, units: 'metric', picture: 'auto', tour: false }; // tour: the invitation has been answered
try { const old = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in OK) if (OK[k].includes(old[k])) kept[k] = old[k]; } catch { /* nothing kept, or storage is off */ }
export function keep(k, v) { kept[k] = v; try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* this visit only */ } }

/* ---------- feet and miles ---------- */
// The pages are written in metric. A number with its unit right after it is reworded as it goes on screen, so new text needs nothing
const TO = { m: [3.28084, 'ft'], cm: [.393701, 'in'], km: [.621371, 'miles'], 'km/h': [.621371, 'mph'], kg: [2.20462, 'lb'], tonnes: [2204.62, 'lb'], 'm³': [35.3147, 'cu ft'] };
const SAID = /(\d[\d,.]*(?:\s*×\s*\d[\d,.]*)*)\s(km\/h|km|kg|cm|m³|m|tonnes)(?![\p{L}\p{N}²³/])/gu;
function round(x, from) { const some = from < 1000 && from >= 100 && from % 10 === 0 ? 2 : 3, r = x < 10 ? Math.round(x * 10) / 10 : x < 100 ? Math.round(x) : +x.toPrecision(some); return r.toLocaleString('en-CA'); }
export const units = text => kept.units === 'metric' ? String(text).replace(SAID, '$1\u00a0$2') : // a number and its unit stay on one line
  String(text).replace(SAID, (all, n, u) => n.replace(/\d[\d,]*(?:\.\d+)?/g, q => { const v = +q.replace(/,/g, ''); return round(v * TO[u][0], v); }) + '\u00a0' + TO[u][1]);
export function reword(box) { const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const t = units(w.currentNode.data); if (t !== w.currentNode.data) w.currentNode.data = t; } }

/* ---------- the sheet ---------- */
const PICKS = [
  ['units', 'Units', [['metric', 'Metric'], ['feet', 'Feet and miles']]],
  ['picture', 'Picture', [['auto', 'Auto'], ['saver', 'Saver'], ['full', 'Full']], 'Saver draws a softer picture, half as often. Try it if your phone gets warm or the battery runs down.'],
];
const BUTTONS = [['bParts', 'Every part and room of the station. Go to one, or go straight inside.'], ['bCrew', 'Real astronauts by country, the record book, the firsts, and life on board.'], ['bTags', 'Names on the parts you can see.'], ['bLight', 'Moving with the orbit, or stay in day, sunrise or night.'], ['bField', 'Puts a football field beside the station, for size.'], ['bSizes', 'All six stations side by side, at the same scale.'], ['bSound', 'A hum outside, fans inside.'], ['hide', 'Hides the buttons, for a clean view.']];
export function openSettings({ sheet, touch, tour, apply }) {
  const face = id => { const b = document.getElementById(id); return `<li>${b.querySelector('svg').outerHTML}<span><b>${b.querySelector('span').textContent}</b>`; };
  const e = sheet('settings', `<h2>Settings and help</h2>${PICKS.map(([k, name, all, note]) => `<h3 id="h-${k}">${name}</h3><div class="picks" role="group" aria-labelledby="h-${k}">${all.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${kept[k] === v}">${t}</button>`).join('')}</div>${note ? `<p class="note">${note}</p>` : ''}`).join('')}
    <h3>Getting around</h3><p class="note">${touch ? 'Drag to turn. Pinch to size. Slide two fingers to move the station. Tap any part to read about it.' : 'Drag to turn, scroll to size, right-drag to move the station, click any part to read about it. On a keyboard: the arrows turn, C brings the whole station back, Esc closes.'} Inside, ${touch ? 'drag to look around and tap a doorway to go through it' : 'drag to look around and click a doorway to go through it'}.</p>
    <p class="nav"><button class="btn" id="sTour">Take the one-minute tour</button></p>
    <h3>The buttons</h3><ul class="what">${BUTTONS.map(([id, t]) => `${face(id)}${t}</span></li>`).join('')}</ul>
    <p class="note">Your picks, the names and the light are remembered on this device.</p>`);
  document.getElementById('sTour').onclick = tour;
  e.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { keep(b.dataset.k, b.dataset.v); for (const o of b.parentNode.children) o.setAttribute('aria-pressed', o === b); apply(b.dataset.k); });
}

/* ---------- when the browser drops the 3D ---------- */
// Phones do this to free memory, mostly while you're in another app. The address holds your place, so a reload brings you back to it.
// Coming back to a dropped page reloads by itself, at most once a minute; otherwise it asks
export function watch(canvas) {
  const again = () => location.reload(), once = () => { try { const t = +sessionStorage.getItem(KEY) || 0; sessionStorage.setItem(KEY, Date.now()); return Date.now() - t > 60000; } catch { return false; } };
  const ask = () => {
    const box = document.createElement('div'); box.id = 'lost'; box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', 'The 3D picture stopped');
    box.innerHTML = `<b>The picture stopped</b><p>Your browser dropped the 3D, usually to free up memory. Reload and you’ll be back where you were.</p><p><button class="btn hi">Reload</button>${kept.picture === 'saver' ? '' : ' <button class="btn">Reload in Saver</button>'}</p>`;
    const [a, b] = box.querySelectorAll('button'); a.onclick = again; if (b) b.onclick = () => { keep('picture', 'saver'); again(); };
    for (const o of document.body.children) o.inert = true; document.body.append(box); a.focus();
  };
  canvas.addEventListener('webglcontextlost', () => { if (!document.hidden) return ask(); document.addEventListener('visibilitychange', () => { if (once()) again(); else ask(); }, { once: true }); });
}
