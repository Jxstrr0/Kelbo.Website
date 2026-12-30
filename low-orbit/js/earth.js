// Earth, atmosphere, stars and Sun. Drawn in their own scene with a camera that only turns, so they feel infinitely far away.
import * as THREE from 'three';
import { V } from './parts.js';

export const DIST = 1.16; // Earth radii from its centre. The real ISS sits at 1.066; a little further out shows more of the curve.
export const LIMB = Math.asin(1 / DIST);
const INC = 51.6 * Math.PI / 180;

/* The sharp Earth: 128 day tiles (16384 px around the world) and 128 cloud/light/land tiles (8192 px).
   Only the ones under the station are loaded. They sit in a 4 x 4 grid that wraps, so nothing is ever redrawn. */
class Tiles {
  constructor(R) {
    this.R = R; this.gl = R.getContext(); this.day = this.store(1024, true); this.aux = this.store(512, false);
    this.ok = new Uint8Array(16 * 8 * 4); this.map = new THREE.DataTexture(this.ok, 16, 8); this.map.needsUpdate = true; this.slot = {}; this.busy = 0; this.fade = new Map(); this.bad = new Set();
  }
  store(n, srgb) { // plain GPU storage, filled piece by piece
    const gl = this.gl, t = new THREE.Texture(), g = gl.createTexture(); this.R.state.bindTexture(gl.TEXTURE_2D, g); gl.texStorage2D(gl.TEXTURE_2D, 1, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, n * 4, n * 4);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.R.state.unbindTexture(); const p = this.R.properties.get(t); p.__webglTexture = g; p.__webglInit = true; t.userData.n = n; return t;
  }
  put(t, i, j, bmp) { const gl = this.gl, n = t.userData.n; this.R.state.bindTexture(gl.TEXTURE_2D, this.R.properties.get(t).__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texSubImage2D(gl.TEXTURE_2D, 0, (i % 4) * n, (j % 4) * n, gl.RGBA, gl.UNSIGNED_BYTE, bmp); this.R.state.unbindTexture(); bmp.close?.(); }
  // each picture on disk holds 2 x 2 tiles; keep the last few in memory
  async grab(kind, i, j) { const n = kind === 'D' ? 1024 : 512, u = `tiles/${kind}${i >> 1}${j >> 1}.jpg`, C = this.cache ||= new Map(); let p = C.get(u); if (p) C.delete(u); else p = fetch(u).then(r => { if (!r.ok) throw 0; return r.blob(); }); C.set(u, p); if (C.size > 20) C.delete(C.keys().next().value); return createImageBitmap(await p, (i & 1) * n, (j & 1) * n, n, n, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }
  update(lat, lon, dt) { // degrees
    let dirty = false; for (const [k, v] of this.fade) { const n = Math.min(255, v + dt * 420); this.ok[k * 4] = n; dirty = true; n >= 255 ? this.fade.delete(k) : this.fade.set(k, n); } if (dirty) this.map.needsUpdate = true;
    if (this.busy > 1) return; const rad = Math.PI / 180, want = {};
    for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { const la = 90 - (j + .5) * 22.5, lo = (i + .5) * 22.5 - 180, d = Math.acos(Math.min(1, Math.sin(la * rad) * Math.sin(lat * rad) + Math.cos(la * rad) * Math.cos(lat * rad) * Math.cos((lo - lon) * rad))) / rad; if (d > 44) continue; const s = (i % 4) + (j % 4) * 4; if (!want[s] || d < want[s].d) want[s] = { d, i, j, k: i + j * 16 }; }
    const todo = Object.entries(want).filter(([s, w]) => this.slot[s] !== w.k && !this.bad.has(w.k)).sort((a, b) => a[1].d - b[1].d)[0]; if (!todo) return;
    const [s, w] = todo, old = this.slot[s]; this.busy++;
    Promise.all([this.grab('D', w.i, w.j), this.grab('A', w.i, w.j)]).then(([d, a]) => { if (old !== undefined) { this.ok[old * 4] = 0; this.fade.delete(old); } this.put(this.day, w.i, w.j, d); this.put(this.aux, w.i, w.j, a); this.slot[s] = w.k; this.ok[w.k * 4] = 0; this.fade.set(w.k, 0); this.map.needsUpdate = true; }).catch(() => this.bad.add(w.k)).finally(() => this.busy--);
    this.slot[s] === undefined && (this.slot[s] = -1);
  }
}
const grain = () => { let k = 1234567; const n = 32, a = new Uint8Array(n * n * n * 4); for (let i = 0; i < a.length; i++) a[i] = (k = (k * 16807) % 0x7fffffff) & 255; const t = new THREE.Data3DTexture(a, n, n, n); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const noise = `uniform highp sampler3D grain;
vec4 n4(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return texture(grain,(i+f+.5)/32.); }
vec4 fbm4(vec3 p){ return n4(p)*.55+n4(p*2.03+7.1)*.3+n4(p*4.17+3.7)*.15; }`;

// Eight bytes a star: where it is, how bright (magnitude) and what colour (B-V)
function catalogue(v) {
  const out = []; for (let i = 0; i < v.byteLength; i += 8) {
    const mag = v.getUint8(i + 6) / 255 * 8 - 1.5, bv = v.getUint8(i + 7) / 255 * 2.4 - .4, k = Math.min(1.3, .3 + 1.1 * 10 ** (-.17 * mag)), warm = Math.min(1, Math.max(0, (bv - .4) / 1.3)), cool = Math.min(1, Math.max(0, (.4 - bv) / .6));
    out.push([v.getInt16(i, true) / 32767, v.getInt16(i + 2, true) / 32767, v.getInt16(i + 4, true) / 32767, 1.5 + 4 * 10 ** (-.17 * (mag + 1.5)), k * (1 - cool * .28), k * (1 - warm * .26 - cool * .1), k * (1 - warm * .6)]);
  } return out;
}
// The Milky Way along its real plane: a soft glow, wider and warmer towards the centre in Sagittarius, with the dark rift down the
// middle there. The cloudy shapes in it are made up. One small picture, worked out once, on a strip of the sky
function milkyWay(k) {
  let n = 9; const W = 1024, H = 96, HIGH = .62, r = () => (n = (n * 16807) % 0x7fffffff) / 0x7fffffff, spots = Float32Array.from({ length: 65536 }, r), at = (x, y) => spots[(x & 255) + (y & 255) * 256], ease = t => t * t * (3 - 2 * t);
  const cloud = (x, y, wrap) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j), a = i % wrap, b = (i + 1) % wrap; return (at(a, j) * (1 - u) + at(b, j) * u) * (1 - v) + (at(a, j + 1) * (1 - u) + at(b, j + 1) * u) * v; };
  const px = new Uint8Array(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const l = (i / W - .5) * 2 * Math.PI, b = (j / (H - 1) - .5) * 2 * HIGH, near = Math.exp(-l * l / .9), X = i / W, Y = b * 2.5, c = cloud(X * 16, Y * 2 + 9, 16) * .45 + cloud(X * 48, Y * 7 + 40, 48) * .32 + cloud(X * 128, Y * 18 + 80, 128) * .23;
    const wide = .1 + .13 * near, glow = Math.exp(-b * b / wide / wide / 1.4) * (.3 + .7 * near) * (.35 + 1.1 * c), rift = Math.exp(-(((b - .02 - (c - .5) * .22) / (.03 + .035 * near)) ** 2)) * (.25 + .6 * near), edge = 1 - (Math.abs(b) / HIGH) ** 4;
    px[(i + j * W) * 4] = 255 * Math.min(1, glow * (1 - rift) * edge); px[(i + j * W) * 4 + 1] = 255 * near;
  }
  const map = new THREE.DataTexture(px, W, H); map.magFilter = map.minFilter = THREE.LinearFilter; map.wrapS = THREE.RepeatWrapping; map.needsUpdate = true;
  const dir = (ra, dec) => { const a = ra * Math.PI / 180, d = dec * Math.PI / 180; return V(Math.cos(d) * Math.cos(a), Math.sin(d), -Math.cos(d) * Math.sin(a)); }, up = dir(192.86, 27.13), mid = dir(266.4, -28.94);
  const m = new THREE.Mesh(new THREE.SphereGeometry(21, 64, 12, 0, Math.PI * 2, Math.PI / 2 - HIGH, HIGH * 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { map: { value: map }, k },
    vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float k; varying vec2 u; void main(){ vec2 t=texture2D(map,u).rg; float d=fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5)-.5; gl_FragColor=vec4(max(vec3(0.),mix(vec3(.62,.72,1.),vec3(1.,.9,.8),t.g)*t.r*max(0.,k-.55)*.24+d/160.*step(.004,t.r)),1.); }` }));
  // the strip's own axes: SphereGeometry puts u = .5 on +x, and u grows towards -z
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(mid, up, mid.clone().cross(up))); return m;
}
export class Sky {
  constructor(tex, maxAniso, R) {
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(40, 1, .01, 50); this.sun = V(0, 1, 0); this.u = 1.92; this.lon = -1.62; this.on = 1;
    this.sharp = maxAniso; const { day, aux } = this.ready(tex);
    const C = V(0, -DIST, 0); this.tiles = new Tiles(R); this.grain = grain();
    this.mat = new THREE.ShaderMaterial({
      uniforms: { day: { value: day }, aux: { value: aux }, hd: { value: this.tiles.day }, ha: { value: this.tiles.aux }, ok: { value: this.tiles.map }, grain: { value: this.grain }, sun: { value: this.sun }, sunO: { value: V() } },
      vertexShader: `varying vec3 N,P,O; varying vec2 U; void main(){ U=uv; O=normalize(position); N=normalize(mat3(modelMatrix)*position); vec4 w=modelMatrix*vec4(position,1.); P=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `precision highp float; uniform sampler2D day,aux,hd,ha,ok; uniform vec3 sun,sunO; varying vec3 N,P,O; varying vec2 U; ${noise}
float near; 
vec2 cell(vec2 uv,float n,out float k){ vec2 t=vec2(fract(uv.x),clamp(1.-uv.y,0.,.99999))*vec2(16.,8.),i=floor(t),f=clamp(t-i,.5/n,1.-.5/n); k=texture(ok,(i+.5)/vec2(16.,8.)).r; return (mod(i,4.)+f)*.25; }
vec3 getDay(vec2 uv){ vec3 b=texture(day,uv).rgb; if(near<=0.) return b; float k; vec2 c=cell(uv,1024.,k); return mix(b,textureLod(hd,c,0.).rgb,k*near); }
vec3 getAux(vec2 uv,vec2 dx,vec2 dy){ vec3 b=textureGrad(aux,uv,dx,dy).rgb; if(near<=0.) return b; float k; vec2 c=cell(uv,512.,k); return mix(b,textureLod(ha,c,0.).rgb,k*near); }
void main(){
 vec3 n=normalize(N), v=normalize(-P); float nl=dot(n,sun), nv=max(dot(n,v),0.);
 vec2 dx=dFdx(U),dy=dFdy(U); dx.x-=floor(dx.x+.5); dy.x-=floor(dy.x+.5); float px=max(length(dx*vec2(16384.,8192.)),length(dy*vec2(16384.,8192.))); near=1.-smoothstep(1.6,4.5,px);
 vec4 w=fbm4(O*70.), k=fbm4(O*620.), m=mix(vec4(.5),n4(O*2600.),1.-smoothstep(.35,1.1,px));
 vec2 fuzz=(k.xy-.5)*.00032; vec3 base=getDay(U+fuzz); vec3 ax=getAux(U+fuzz*.7,dx,dy); float land=ax.b;
 // clouds: real map, with finer wisps worked into the edges and shading from the Sun's side
 vec2 cu=U+vec2(.013,0.)+(w.xy-.5)*.0011+(k.zw-.5)*.00055; vec3 E=normalize(cross(vec3(0.,1.,0.),O)),Nn=cross(O,E); vec2 toS=vec2(dot(sunO,E),dot(sunO,Nn)*2.)*.00085;
 float c0=getAux(cu,dx,dy).r, c1=getAux(cu+toS,dx,dy).r, c2=getAux(cu+toS*2.6,dx,dy).r; float wisp=(k.x-.5)*.5+(w.z-.5)*.35+(m.y-.5)*.16;
 float cl=smoothstep(.13,.8,c0*(1.+wisp*1.5)+wisp*.1*smoothstep(.02,.25,c0)); float shadow=smoothstep(.2,.95,c2); float relief=clamp((c0-c1)*2.4,-.45,.5);
 // ground and sea
 float grit=(k.z-.5)*.34+(m.x-.5)*.2; base*=1.+grit*land; vec3 sea=base*.8+vec3(.004,.022,.055); base=mix(sea,base*1.1,land);
 float lit=smoothstep(-.06,.3,nl); vec3 warm=mix(vec3(1.,.4,.14),vec3(1.,.985,.96),smoothstep(-.02,.3,nl)); float day1=max(nl,0.);
 vec3 col=base*(1.-shadow*.5)*(.02+1.42*day1)*warm;
 vec3 r=reflect(-sun,normalize(n+(vec3(m.z,k.y,m.w)-.5)*.018)); float sp=max(dot(r,v),0.); col+=(1.-land)*(1.-cl)*warm*(pow(sp,260.)*2.2+pow(sp,34.)*.3)*lit;
 col=mix(col,vec3(.93,.955,1.)*(.03+1.22*pow(day1,.82))*warm*(.84+relief+wisp*.22),cl*.95);
 // city lights: amber towns, whiter centres
 float city=ax.g*ax.g; city*=1.+(m.w-.5)*.9; vec3 glow=mix(vec3(1.,.5,.16),vec3(1.,.86,.62),smoothstep(.12,.7,city))*(city*2.6+pow(ax.g,1.3)*.16); col+=glow*(1.-smoothstep(-.15,.03,nl))*(1.-cl*.8);
 col+=vec3(.010,.016,.034)*(1.-lit)*(.3+cl*1.2+land*.25);
 // air
 float haze=1.-nv; vec3 air=mix(vec3(1.,.45,.2),vec3(.3,.56,1.),smoothstep(-.1,.22,nl)); col=mix(col,air*(1.02*smoothstep(-.16,.3,nl)),pow(haze,4.6)*.85); col+=vec3(.05,.13,.3)*.55*lit*(.12+pow(haze,1.6));
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}` });
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 192, 128), this.mat); this.earth.position.copy(C); this.scene.add(this.earth);
    this.air = new THREE.Mesh(new THREE.SphereGeometry(1.09, 96, 64), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { sun: { value: this.sun }, C: { value: C } },
      vertexShader: `varying vec3 P; void main(){ vec4 w=modelMatrix*vec4(position,1.); P=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `uniform vec3 sun,C; varying vec3 P; void main(){ vec3 d=normalize(P); float t=max(dot(C,d),0.); vec3 q=d*t-C; float h=length(q)-1.; if(h<-.012) discard; vec3 n=normalize(q); float nl=dot(n,sun);
 float a=exp(-max(h,0.)*150.), b=exp(-abs(h-.016)*420.)*.16; float s=smoothstep(-.3,.25,nl); vec3 c=mix(vec3(1.,.38,.12),vec3(.3,.6,1.),smoothstep(-.14,.2,nl)); vec3 o=c*a*s*1.15+vec3(.25,.9,.45)*b*(1.-s)*.8+vec3(.03,.06,.12)*a*(1.-s); gl_FragColor=vec4(o,1.);
 #include <colorspace_fragment>
}` })); this.air.position.copy(C); this.scene.add(this.air);
    // stars: the real ones (tex/stars.bin, made by .github/low-orbit/stars.py), and the Milky Way
    this.starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 1 }, r: { value: 2 } }, vertexShader: `attribute float s; attribute vec3 color; varying vec3 c; uniform float r; void main(){ c=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=s*r; }`, fragmentShader: `varying vec3 c; uniform float k; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c*k*smoothstep(.5,.12,d),1.); }` });
    this.stars = new THREE.Group(); this.scene.add(this.stars); this.stars.add(milkyWay(this.starMat.uniforms.k));
    fetch('tex/stars.bin').then(r => { if (!r.ok) throw new Error('no stars'); return r.arrayBuffer(); }).then(b => this.stars.add(this.dots(catalogue(new DataView(b))))).catch(e => console.warn(e));
    // sun
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.09, 'rgba(255,252,240,1)'); gr.addColorStop(.16, 'rgba(255,235,200,.38)'); gr.addColorStop(.45, 'rgba(255,200,140,.08)'); gr.addColorStop(1, 'rgba(255,180,120,0)'); x.fillStyle = gr; x.fillRect(0, 0, 256, 256); x.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { x.save(); x.translate(128, 128); x.rotate(i * Math.PI / 6 + .2); const l = x.createLinearGradient(-128, 0, 128, 0); l.addColorStop(0, 'rgba(255,230,190,0)'); l.addColorStop(.5, 'rgba(255,240,215,.5)'); l.addColorStop(1, 'rgba(255,230,190,0)'); x.fillStyle = l; x.fillRect(-128, -.8, 256, 1.6); x.restore(); }
    this.sunS = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); this.sunS.scale.setScalar(5); this.scene.add(this.sunS);
  }
  dots(list) { // [x, y, z, size, red, green, blue], x to the March equinox and z to the north pole
    const g = new THREE.BufferGeometry(), put = (name, n, f) => g.setAttribute(name, new THREE.Float32BufferAttribute(list.flatMap(f), n)); put('position', 3, d => [d[0] * 20, d[2] * 20, -d[1] * 20]); put('s', 1, d => d[3]); put('color', 3, d => d.slice(4)); return new THREE.Points(g, this.starMat);
  }
  ready(tex) { for (const t of [tex.day, tex.aux]) { t.anisotropy = this.sharp; t.wrapS = THREE.RepeatWrapping; } tex.day.colorSpace = THREE.SRGBColorSpace; return tex; }
  swap(tex) { this.ready(tex); for (const k of ['day', 'aux']) { const u = this.mat.uniforms[k]; u.value.dispose(); u.value = tex[k]; } } // the full-size Earth, once it has come down
  update(dt, speed = 1) { // move along the 51.6 degree orbit; one lap takes about 5 minutes here instead of 93
    this.u += dt * speed * Math.PI * 2 / 300; this.lon -= dt * speed * Math.PI * 2 / 300 / 15.5;
    const cu = Math.cos(this.u), su = Math.sin(this.u), ci = Math.cos(INC), si = Math.sin(INC);
    const turn = (o, lon) => { // Earth spins under the orbit; the stars don't
      const cl = Math.cos(lon), sl = Math.sin(lon), eci = (x, y, z) => V(x * cl - y * sl, z, -x * sl - y * cl), r = eci(cu, su * ci, su * si), f = eci(-su, cu * ci, cu * si), z = f.clone().cross(r); // to mesh axes
      o.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(f.x, f.y, f.z, 0, r.x, r.y, r.z, 0, z.x, z.y, z.z, 0, 0, 0, 0, 1)); return r;
    };
    turn(this.stars, 0); const r = turn(this.earth, this.lon);
    this.mat.uniforms.sunO.value.copy(this.sun).applyQuaternion(this.earth.quaternion.clone().invert()); this.tiles.update(Math.asin(r.y) * 57.29578, Math.atan2(-r.z, r.x) * 57.29578, dt);
    this.sunS.position.copy(this.sun).multiplyScalar(18);
  }
  render(R, cam) {
    this.cam.fov = cam.fov; this.cam.aspect = cam.aspect; this.cam.quaternion.copy(cam.quaternion); if (cam.view?.enabled) this.cam.setViewOffset(cam.view.fullWidth, cam.view.fullHeight, cam.view.offsetX, cam.view.offsetY, cam.view.width, cam.view.height); this.cam.updateProjectionMatrix(); this.starMat.uniforms.r.value = R.getPixelRatio() * 1.05; R.render(this.scene, this.cam); }
  envScene(kind) { // tiny stand-in sky used for reflections
    const s = new THREE.Scene(), k = { day: [[.2, .42, .85], [.75, .84, .95]], dusk: [[.12, .12, .2], [.9, .42, .2]], night: [[.01, .015, .03], [.03, .04, .07]] }[kind];
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { grain: { value: this.grain }, a: { value: V(...k[0]) }, b: { value: V(...k[1]) } }, vertexShader: 'varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `precision highp float; uniform vec3 a,b; varying vec3 p; ${noise} void main(){ vec3 d=normalize(p); float y=-d.y; float e=smoothstep(.46,.54,y); float rim=exp(-abs(y-.5)*16.); vec3 c=mix(vec3(.012,.014,.02),mix(a,b,smoothstep(.35,.75,fbm4(d*5.).x))*.85,e)+b*rim*.45; gl_FragColor=vec4(c,1.); }` })));
    const l = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(kind === 'day' ? 1.5 : .1, kind === 'day' ? 1.5 : .1, kind === 'day' ? 1.45 : .12), side: 2 })); l.position.set(3, 8, 4); l.lookAt(0, 0, 0); s.add(l); return s;
  }
}
