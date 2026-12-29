// Every surface here is drawn in code on a canvas. Only the three Earth images are photographs (NASA, public domain).
import * as THREE from 'three';

let seed = 7;
export const srand = s => { seed = s; };
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 0x7fffffff; const r = (seed - 1) / 0x7ffffffe; return b === undefined ? r * a : a + r * (b - a); };
export const pick = a => a[Math.floor(rnd() * a.length)];

export function canvasTex(w, h, draw, { srgb = true, wrap = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}
const grey = v => `rgb(${v | 0},${v | 0},${v | 0})`;

// Hull panels. One tile is 4 m x 4 m. bump=true draws the matching height map.
function panels(base, spread, { cols = 4, rows = 3, bump = false, rivets = true, s = 11 } = {}) {
  return (g, w, h) => {
    srand(s);
    g.fillStyle = bump ? grey(150) : base; g.fillRect(0, 0, w, h);
    const pw = w / cols, ph = h / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const x = i * pw, y = j * ph, v = rnd(-spread, spread), split = rnd() < .35;
      if (!bump) { g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(40,38,30,${-v})`; g.fillRect(x, y, pw, ph); }
      const line = (a, b, c, d) => {
        g.strokeStyle = bump ? grey(40) : 'rgba(30,30,32,.62)'; g.lineWidth = 3; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke();
        if (!bump) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a + 3, b + 3); g.lineTo(c + 3, d + 3); g.stroke(); }
      };
      line(x, y, x + pw, y); line(x, y, x, y + ph);
      if (split) line(x + pw / 2, y, x + pw / 2, y + ph);
      if (rivets) for (let k = 0; k < 14; k++) for (const [rx, ry] of [[x + (k + .5) * pw / 14, y + 12], [x + 12, y + (k + .5) * ph / 14]]) {
        g.fillStyle = bump ? grey(215) : 'rgba(60,60,60,.42)'; g.fillRect(rx - 1.5, ry - 1.5, 3, 3);
      }
      if (rnd() < .3) { const bx = x + rnd(.2, .6) * pw, by = y + rnd(.2, .6) * ph, bw = rnd(24, 70), bh = rnd(18, 50);
        g.fillStyle = bump ? grey(200) : pick(['rgba(120,120,120,.35)', 'rgba(255,255,255,.4)', 'rgba(150,120,70,.35)']); g.fillRect(bx, by, bw, bh); }
    }
    if (!bump) for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(70,60,40,${rnd(.015, .05)})`; const r = rnd(8, 70); g.beginPath(); g.ellipse(rnd(w), rnd(h), r, r * rnd(.2, 1), rnd(3), 0, 7); g.fill(); }
  };
}
// Quilted thermal blanket, the look of the Russian modules.
function quilt(base, { bump = false, s = 23, seam = 'rgba(70,66,52,.5)' } = {}) {
  return (g, w, h) => {
    srand(s);
    g.fillStyle = bump ? grey(140) : base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = rnd(w), y = rnd(h), l = rnd(10, 60), a = rnd(6.3), v = rnd();
      g.strokeStyle = bump ? `rgba(${v > .5 ? '255,255,255' : '0,0,0'},.16)` : `rgba(${v > .5 ? '255,255,250' : '60,58,46'},${rnd(.04, .14)})`;
      g.lineWidth = rnd(1, 7); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + rnd(-14, 14), y + rnd(-14, 14), x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
      const x = i * w / 6, y = j * h / 6;
      if (!bump && rnd() < .16) { g.fillStyle = pick(['rgba(96,104,82,.3)', 'rgba(255,255,255,.3)', 'rgba(120,112,92,.28)']); g.fillRect(x, y, w / 6, h / 6); }
      g.strokeStyle = bump ? grey(50) : seam; g.lineWidth = 3; g.strokeRect(x, y, w / 6, h / 6);
      g.fillStyle = bump ? grey(230) : 'rgba(40,40,36,.6)'; g.beginPath(); g.arc(x + w / 12, y + h / 12, 4, 0, 7); g.fill();
    }
  };
}
// Solar cells. One tile is 1 m x 1 m.
function cells(a, b, line, n = 12, fold = 'rgba(210,150,80,.5)') {
  return (g, w, h) => {
    srand(5); g.fillStyle = line; g.fillRect(0, 0, w, h);
    const s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const gr = g.createLinearGradient(i * s, j * s, (i + 1) * s, (j + 1) * s); gr.addColorStop(0, a); gr.addColorStop(1, b);
      g.fillStyle = gr; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
      g.fillStyle = `rgba(255,255,255,${rnd(.05)})`; g.fillRect(i * s + 2, j * s + 2, s - 4, s - 4);
    }
    g.fillStyle = fold; g.fillRect(0, 0, 5, h); g.fillRect(w / 2, 0, 3, h);
  };
}

export function hullTextures() {
  const P = 1024;
  return {
    us: canvasTex(P, P, panels('#c6c2b8', .1)), usB: canvasTex(P, P, panels('', 0, { bump: true }), { srgb: false }),
    wht: canvasTex(P, P, panels('#d6d4cd', .045, { cols: 5, rows: 5, s: 61, rivets: false })),
    jem: canvasTex(P, P, panels('#b4b8bc', .13, { cols: 3, rows: 4, s: 31 })), jemB: canvasTex(P, P, panels('', 0, { cols: 3, rows: 4, s: 31, bump: true }), { srgb: false }),
    ru: canvasTex(P, P, quilt('#cfcdc2')), ruB: canvasTex(P, P, quilt('', { bump: true }), { srgb: false }),
    soy: canvasTex(P, P, quilt('#5f6358', { s: 41, seam: 'rgba(20,22,18,.6)' })),
    grn: canvasTex(P, P, quilt('#7f8a72', { s: 47 })),
    gold: canvasTex(512, 512, quilt('#c08a35', { s: 53, seam: 'rgba(90,50,10,.5)' })),
    saw: canvasTex(512, 512, cells('#2a2748', '#171a38', '#8a6238')),
    sawB: canvasTex(512, 512, cells('#c98f45', '#a8702f', '#e3b877', 12, 'rgba(90,50,20,.5)')),
    ro: canvasTex(512, 512, cells('#1d2a5c', '#0f1738', '#4a5a88', 10, 'rgba(160,170,200,.35)')),
    ruS: canvasTex(512, 512, cells('#22335f', '#141d3c', '#7e88a0', 14, 'rgba(190,190,190,.5)')),
    rad: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#d2d3d1'; g.fillRect(0, 0, w, h); srand(3); for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(90,95,100,${i % 4 ? .14 : .4})`; g.fillRect(0, i * h / 16, w, 2); } g.fillStyle = 'rgba(60,60,60,.45)'; g.fillRect(0, 0, 5, h); g.fillRect(w / 2, 0, 3, h); }),
  };
}

/* ---------- interior atlas: 8 x 2 cells, each 512 x 1024 (a rack about 1 m x 2 m) ---------- */
const rr = (g, x, y, w, h, r = 8) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const box = (g, x, y, w, h, f, { r = 8, edge = 'rgba(0,0,0,.28)', lit = .3 } = {}) => {
  g.fillStyle = 'rgba(0,0,0,.22)'; rr(g, x + 3, y + 5, w, h, r); g.fill();
  g.fillStyle = f; rr(g, x, y, w, h, r); g.fill();
  g.strokeStyle = edge; g.lineWidth = 2; g.stroke();
  g.strokeStyle = `rgba(255,255,255,${lit})`; g.lineWidth = 2; g.beginPath(); g.moveTo(x + r, y + 3); g.lineTo(x + w - r, y + 3); g.stroke();
};
const txt = (g, s, x, y, z = 16, c = '#333') => { g.fillStyle = c; g.font = `600 ${z}px Arial,sans-serif`; g.fillText(s, x, y); };
const screen = (g, x, y, w, h, c = '#1c3f66') => {
  box(g, x, y, w, h, '#16181b', { r: 6 }); g.fillStyle = c; g.fillRect(x + 8, y + 8, w - 16, h - 16);
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(190,235,255,${rnd(.3, .9)})`; g.fillRect(x + 16, y + 18 + i * (h - 34) / 6, rnd(.2, .8) * (w - 32), 4); }
  g.strokeStyle = 'rgba(140,255,190,.9)'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 14; i++) g.lineTo(x + w * .45 + i * (w * .48) / 14, y + h * .72 - rnd(h * .32)); g.stroke();
};
const knob = (g, x, y, r = 9, c = '#2c2f33') => { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.arc(x + 2, y + 3, r, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * .7, y - r * .6); g.stroke(); };
const latch = (g, x, y) => { g.fillStyle = '#8b8f94'; g.fillRect(x, y, 26, 10); g.fillStyle = '#5d6166'; g.fillRect(x + 8, y - 3, 10, 16); };
const cable = (g, x1, y1, x2, y2, c) => { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 8; const m = () => { g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(x1 + 60, y1 + 90, x2 - 80, y2 + 70, x2, y2); g.stroke(); }; g.translate(3, 5); m(); g.translate(-3, -5); g.strokeStyle = c; g.lineWidth = 6; m(); };
const bag = (g, x, y, w, h, c = '#eceae4') => { box(g, x, y, w, h, c, { r: 14 }); g.strokeStyle = 'rgba(60,70,90,.75)'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + w * .3, y); g.lineTo(x + w * .3, y + h); g.moveTo(x + w * .72, y); g.lineTo(x + w * .72, y + h); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x + w * .38, y + h * .3, w * .26, h * .34); g.fillStyle = '#333'; for (let i = 0; i < 9; i++) g.fillRect(x + w * .4 + i * w * .024, y + h * .36, rnd(1, 4), h * .14); };

const CELL = [
  g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 1024); },
  g => { base(g, '#dfe1e2'); txt(g, 'EXPRESS', 30, 44, 24, '#1f3d6b'); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = 28 + j * 232, y = 70 + i * 150; box(g, x, y, 220, 138, pick(['#c9ced2', '#e9eaea', '#b9c2ca'])); latch(g, x + 12, y + 14); latch(g, x + 180, y + 14); if ((i + j) % 3 == 0) screen(g, x + 40, y + 34, 140, 84); else { for (let k = 0; k < 5; k++) knob(g, x + 36 + k * 36, y + 60, 9); g.fillStyle = '#3aa35b'; g.fillRect(x + 24, y + 96, 8, 8); txt(g, 'LKR ' + (i * 2 + j + 1), x + 44, y + 112, 15); } } box(g, 28, 680, 452, 130, '#aeb6bd'); for (let k = 0; k < 10; k++) { g.fillStyle = '#30353b'; g.fillRect(46 + k * 43, 700, 24, 90); } screen(g, 60, 830, 190, 140, '#0f4b3a'); box(g, 280, 830, 200, 140, '#d2d5d6'); cable(g, 250, 860, 420, 790, '#2f6fb5'); cable(g, 120, 660, 330, 700, '#c94f35'); },
  g => { base(g, '#cfd2d2'); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) bag(g, 22 + j * 238, 24 + i * 196, 228, 184, pick(['#edebe5', '#f4f3ef', '#dfe0dd', '#cfd6dc'])); g.strokeStyle = '#2867a8'; g.lineWidth = 12; for (const y of [110, 306, 502, 698, 894]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y + 6); g.stroke(); } },
  g => { base(g, '#d8dbdc'); txt(g, 'MELFI  -95 C', 34, 48, 24, '#1f3d6b'); for (let i = 0; i < 4; i++) { const y = 80 + i * 150; box(g, 40, y, 432, 136, '#eef0f0'); g.fillStyle = '#7fb6df'; g.beginPath(); g.arc(110, y + 68, 46, 0, 7); g.fill(); g.fillStyle = '#d9ecf8'; g.beginPath(); g.arc(110, y + 68, 32, 0, 7); g.fill(); g.fillStyle = '#4a4f55'; g.fillRect(190, y + 56, 240, 22); } screen(g, 60, 710, 180, 120, '#143a5a'); box(g, 270, 710, 200, 250, '#bcc3c9'); for (let i = 0; i < 9; i++) { g.fillStyle = '#454b52'; g.fillRect(290, 730 + i * 24, 160, 10); } },
  g => { base(g, '#e2e2de'); box(g, 30, 30, 452, 220, '#cfd4d8'); for (let i = 0; i < 24; i++) knob(g, 60 + (i % 8) * 54, 70 + (i / 8 | 0) * 60, 11, pick(['#2c2f33', '#7a2a22', '#24507e'])); screen(g, 50, 300, 260, 180); screen(g, 330, 320, 150, 130, '#3a1f52'); g.fillStyle = '#24272b'; rr(g, 50, 492, 260, 70, 6); g.fill(); g.fillStyle = '#5b6066'; for (let i = 0; i < 40; i++) g.fillRect(60 + (i % 10) * 25, 500 + (i / 10 | 0) * 15, 20, 10); cable(g, 310, 420, 440, 620, '#d9b13b'); cable(g, 90, 560, 250, 640, '#2f6fb5'); bag(g, 40, 640, 210, 160); bag(g, 264, 640, 210, 160); box(g, 40, 830, 430, 150, '#b6bec5'); txt(g, 'UTIL PWR 28V', 70, 910, 22); },
  g => { base(g, '#d9dcdd'); txt(g, 'GLOVEBOX', 34, 46, 24, '#1f3d6b'); box(g, 40, 80, 432, 420, '#aeb8c0', { r: 26 }); g.fillStyle = '#e9f6ff'; rr(g, 70, 110, 372, 250, 18); g.fill(); g.fillStyle = 'rgba(120,180,220,.4)'; g.fill(); box(g, 120, 210, 90, 110, '#f6d58a'); box(g, 250, 180, 60, 140, '#9fc7a5'); box(g, 340, 230, 70, 90, '#e8a08a'); for (const x of [165, 345]) { g.fillStyle = '#2a2d31'; g.beginPath(); g.arc(x, 425, 56, 0, 7); g.fill(); g.fillStyle = '#e8e8e6'; g.beginPath(); g.arc(x, 425, 40, 0, 7); g.fill(); } for (let i = 0; i < 3; i++) { box(g, 40, 530 + i * 150, 432, 136, '#e8eaea'); latch(g, 60, 545 + i * 150); latch(g, 420, 545 + i * 150); } },
  g => { base(g, '#dcdfe0'); box(g, 40, 40, 432, 380, '#3b2340', { r: 14 }); const gr = g.createLinearGradient(0, 40, 0, 420); gr.addColorStop(0, '#ff7ad0'); gr.addColorStop(1, '#9a2f86'); g.fillStyle = gr; g.fillRect(56, 56, 400, 348); for (let i = 0; i < 80; i++) { g.fillStyle = pick(['#3f8f3a', '#5fb04c', '#2f7036', '#8fce6a']); g.beginPath(); g.ellipse(rnd(80, 430), rnd(230, 380), rnd(12, 34), rnd(6, 14), rnd(3), 0, 7); g.fill(); } box(g, 56, 380, 400, 34, '#ece9e0'); txt(g, 'VEGGIE', 200, 404, 20); for (let i = 0; i < 3; i++) { box(g, 40, 450 + i * 180, 210, 166, '#eceeee'); box(g, 262, 450 + i * 180, 210, 166, '#c7ced4'); knob(g, 300, 500 + i * 180, 14); } },
  g => { base(g, '#d6d9da'); box(g, 60, 30, 392, 960, '#f1f0ec', { r: 24 }); box(g, 100, 80, 312, 860, '#c6d3de', { r: 18 }); g.fillStyle = '#28313b'; g.fillRect(250, 80, 12, 860); g.fillStyle = 'rgba(255,220,160,.85)'; rr(g, 274, 110, 120, 800, 10); g.fill(); box(g, 290, 200, 90, 130, '#4d6fa3'); box(g, 290, 360, 90, 90, '#fff'); screen(g, 288, 480, 96, 90); txt(g, 'CREW QTRS', 118, 62, 22, '#1f3d6b'); },
  g => { base(g, '#d3d6d6'); txt(g, 'WATER RECOVERY', 32, 46, 24, '#1f3d6b'); for (let i = 0; i < 3; i++) { box(g, 34, 70 + i * 170, 210, 156, '#e6e7e6'); box(g, 262, 70 + i * 170, 216, 156, '#a9b3bb'); g.fillStyle = '#5b6771'; g.beginPath(); g.arc(370, 148 + i * 170, 54, 0, 7); g.fill(); g.fillStyle = '#909ca6'; g.beginPath(); g.arc(370, 148 + i * 170, 26, 0, 7); g.fill(); knob(g, 90, 130 + i * 170, 18, '#a8322a'); knob(g, 160, 130 + i * 170, 18, '#24507e'); } g.lineWidth = 16; for (const [c, y] of [['#c9cdd0', 610], ['#7fa8c9', 650], ['#d6b04a', 690]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(30, y); g.lineTo(300, y); g.quadraticCurveTo(360, y, 360, y + 60); g.lineTo(360, 1000); g.stroke(); } screen(g, 50, 750, 230, 160, '#10424a'); },
  g => { base(g, '#d9cfae'); for (let i = 0; i < 4; i++) { box(g, 20, 20 + i * 250, 472, 238, pick(['#dfd6b8', '#d2c8a6', '#e4dcc2']), { r: 4 }); for (const [x, y] of [[40, 40], [470, 40], [40, 238], [470, 238]]) knob(g, x, y + i * 250, 7, '#8a8262'); } g.fillStyle = '#7d8f6a'; g.fillRect(150, 330, 210, 120); for (let k = 0; k < 12; k++) knob(g, 172 + (k % 6) * 34, 360 + (k / 6 | 0) * 50, 10, pick(['#eee', '#a8322a', '#222'])); g.strokeStyle = 'rgba(70,60,30,.7)'; g.lineWidth = 5; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40, 560 + i * 30); g.lineTo(470, 560 + i * 30); g.stroke(); g.beginPath(); g.moveTo(60 + i * 95, 540); g.lineTo(60 + i * 95, 700); g.stroke(); } bag(g, 90, 770, 150, 180, '#8c9a78'); bag(g, 270, 780, 170, 170, '#e8e4d6'); },
  g => { base(g, '#cbbf98'); g.fillStyle = '#a39366'; for (let i = 0; i < 9; i++) g.fillRect(16 + i * 56, 0, 24, 1024); for (let i = 0; i < 7; i++) { const x = 30 + rnd(250), y = 20 + i * 142; pick([() => bag(g, x, y, 180, 124, '#e7e1cc'), () => box(g, x, y, 200, 120, '#6f7f63'), () => screen(g, x, y, 190, 124, '#29402b')])(); } cable(g, 60, 300, 460, 520, '#333'); cable(g, 420, 120, 90, 700, '#8a3a2a'); },
  g => { base(g, '#c9c2a5'); box(g, 26, 30, 460, 620, '#6e7a68', { r: 10 }); for (let i = 0; i < 2; i++) screen(g, 50 + i * 216, 60, 196, 160, '#1d3c25'); for (let i = 0; i < 60; i++) { g.fillStyle = pick(['#e9e6d8', '#d8a53a', '#b43c2c', '#3f8a55', '#dedbd0']); rr(g, 54 + (i % 10) * 41, 250 + (i / 10 | 0) * 38, 30, 26, 4); g.fill(); } for (let i = 0; i < 6; i++) knob(g, 90 + i * 66, 540, 20); box(g, 60, 590, 390, 36, '#d9d4be'); txt(g, 'ПУЛЬТ УПРАВЛЕНИЯ', 130, 616, 22); box(g, 26, 680, 460, 300, '#ded7bd'); g.fillStyle = '#222'; g.beginPath(); g.arc(256, 830, 96, 0, 7); g.fill(); g.fillStyle = '#5aa0d8'; g.beginPath(); g.arc(256, 830, 78, 0, 7); g.fill(); g.fillStyle = '#e8f3fb'; g.beginPath(); g.ellipse(240, 850, 60, 18, .3, 0, 7); g.fill(); },
  g => { base(g, '#eceeee'); for (let i = 0; i < 5; i++) { box(g, 26, 24 + i * 196, 460, 184, '#f7f8f8', { r: 12, edge: 'rgba(0,0,0,.18)' }); latch(g, 50, 44 + i * 196); latch(g, 436, 44 + i * 196); if (i == 1) { screen(g, 80, 262, 200, 120); knob(g, 340, 320, 24); knob(g, 410, 320, 24); } if (i == 3) { box(g, 90, 660, 330, 100, '#cfd8df'); for (let k = 0; k < 8; k++) { g.fillStyle = '#5b6771'; g.fillRect(110 + k * 38, 676, 20, 68); } } } g.fillStyle = '#c0453a'; g.beginPath(); g.arc(440, 960, 14, 0, 7); g.fill(); },
  g => { base(g, '#b9bcbb'); for (let i = 0; i < 6; i++) { let x = 10; while (x < 470) { const w = rnd(120, 230); bag(g, x, 14 + i * 168, Math.min(w, 500 - x), 158, pick(['#edebe5', '#f4f3ef', '#d4d7d6', '#b9c6d1', '#e6dcc4'])); x += w + 8; } } g.strokeStyle = 'rgba(210,60,40,.8)'; g.lineWidth = 6; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(60 + i * 100, 0); g.lineTo(60 + i * 100, 1024); g.stroke(); } },
  g => { base(g, '#f3f5f6'); for (let i = 0; i < 4; i++) { box(g, 24, 24 + i * 246, 464, 234, '#fbfcfc', { r: 26, edge: 'rgba(60,90,120,.3)' }); g.fillStyle = '#58b7ee'; g.fillRect(60, 40 + i * 246, 392, 8); } screen(g, 90, 310, 330, 160, '#124a78'); box(g, 110, 570, 290, 130, '#dfe7ec', { r: 18 }); g.fillStyle = '#c8302a'; g.fillRect(60, 810, 70, 46); knob(g, 330, 880, 28, '#7fa7bd'); knob(g, 410, 880, 28, '#7fa7bd'); },
  g => { base(g, '#8f8a63'); for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { box(g, 16 + j * 244, 16 + i * 200, 236, 190, pick(['#a19c74', '#948f68', '#b0aa84', '#7f8560']), { r: 6 }); knob(g, 40 + j * 244, 40 + i * 200, 7, '#55523a'); g.fillStyle = '#efe9d0'; g.fillRect(90 + j * 244, 40 + i * 200, 90, 26); } screen(g, 46, 440, 170, 130, '#1f3a22'); for (let k = 0; k < 12; k++) knob(g, 300 + (k % 4) * 46, 460 + (k / 4 | 0) * 40, 12, pick(['#ddd', '#a8322a', '#222', '#caa23a'])); },
];
function base(g, c) { g.fillStyle = c; g.fillRect(0, 0, 512, 1024); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 10; g.strokeRect(0, 0, 512, 1024); }
export const ATLAS = { cols: 8, rows: 2 };
export function interiorAtlas(scale = 1) {
  return canvasTex(4096 * scale, 2048 * scale, g => {
    g.scale(scale, scale);
    CELL.forEach((f, i) => { srand(100 + i * 17); g.save(); g.translate((i % 8) * 512, (i / 8 | 0) * 1024); g.beginPath(); g.rect(0, 0, 512, 1024); g.clip(); f(g); g.restore(); });
  }, { wrap: false });
}
// Soft studio lighting baked in a ball, so people inside look lit without needing real lamps.
export const matcap = () => canvasTex(256, 256, (g, w) => {
  g.fillStyle = '#4a4d55'; g.fillRect(0, 0, w, w);
  let r = g.createRadialGradient(108, 74, 8, 128, 128, 128); r.addColorStop(0, '#ffffff'); r.addColorStop(.45, '#d4d5d8'); r.addColorStop(.85, '#8b8e97'); r.addColorStop(1, '#6d7280');
  g.fillStyle = r; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
}, { wrap: false });
