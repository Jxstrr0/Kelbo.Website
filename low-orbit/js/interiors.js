// The finished rooms of the older stations: modelled and lit in Blender by .github/low-orbit/rooms/, one file for each station, fetched
// when it's opened. Until they land, or if they never do, the drawn rooms in rooms.js stand in; they step aside once these are here.
import * as THREE from 'three';
import { cut } from './parts.js';
import { unpack, HAND } from './station.js';
import { openings, panes } from './windows.js';

// Skylab's floors were an open grid of triangles, so you could see from one storey to the next
function grid() {
  const c = document.createElement('canvas'), w = 128, h = 222, g = c.getContext('2d'); c.width = w; c.height = h; g.strokeStyle = '#fff'; g.lineWidth = 13; g.beginPath();
  for (const y of [0, h / 2, h]) { g.moveTo(-9, y); g.lineTo(w + 9, y); } for (const x of [-w, 0, w]) { g.moveTo(x, 0); g.lineTo(x + w, h); g.moveTo(x + w, 0); g.lineTo(x, h); } g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(64, 64 / Math.sqrt(3)); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
let floors;
export async function fetchRooms(id, load, lite) {
  const pic = n => load(`tex/rooms-${id}${n}.webp`), [{ head, read }, map, lightMap] = await Promise.all([unpack(`models/rooms/${id}.bin.gz`), pic(lite ? '-lite' : ''), pic('-light')]);
  map.colorSpace = lightMap.colorSpace = THREE.SRGBColorSpace; map.anisotropy = lite ? 2 : 8; lightMap.channel = 1; lightMap.generateMipmaps = false; lightMap.minFilter = THREE.LinearFilter;
  const look = { lightMap, lightMapIntensity: head.range * Math.PI, vertexColors: true, clippingPlanes: [cut] }, solid = new THREE.MeshBasicMaterial({ map, ...look }); let open;
  return new Map(head.rooms.map(h => {
    const g = new THREE.BufferGeometry(), n = h.v, put = (name, a, w) => g.setAttribute(name, new THREE.BufferAttribute(a, w, true)), mats = [solid];
    put('position', read(n, 3, 2, new Uint16Array(n * 4), 4), 4); put('uv', read(n, 2, 2, new Uint16Array(n * 2), 2), 2); put('uv1', read(n, 2, 2, new Uint16Array(n * 2), 2), 2); put('color', read(n, 3, 1, new Uint8Array(n * 4).fill(255), 4), 4);
    g.setIndex(new THREE.BufferAttribute(read(h.t * 3, 1, 3, new (n > 65535 ? Uint32Array : Uint16Array)(h.t * 3), 1), 1)); g.addGroup(0, h.one * 3, 0);
    if (h.t > h.one) { g.addGroup(h.one * 3, (h.t - h.one) * 3, 1); mats.push(open ||= new THREE.MeshBasicMaterial({ ...look, map: floors ||= grid(), transparent: true, depthWrite: false, side: THREE.DoubleSide })); }
    const o = new THREE.Mesh(g, mats); o.position.set(...h.lo); o.scale.setScalar(h.s); return [h.id, o];
  }));
}
export async function finishRooms(S, load, lite) {
  if (!S.def.rooms || S.rooms) return; S.rooms = true;
  try { for (const [id, o] of await fetchRooms(S.def.id, load, lite)) { const el = S.els.get(id); el.rm.layers.set(HAND); el.rm.add(o); el.walls = o; el.room.views = openings({ windows: el.d.room.panes }); const g = panes(el.room.views); if (g) { g.scale.divide(o.scale); g.position.copy(o.position).negate().divide(o.scale); o.add(g); } } } catch (e) { S.rooms = false; throw e; }
}
