"""Turns NASA's free 3D model of the Space Station into the two files Low Orbit loads:
  low-orbit/models/station.bin.gz   every outside piece, sorted by the piece it belongs to
  low-orbit/tex/station.jpg         all of its pictures on one sheet

  python station.py <the .glb from NASA> <folder for the two files>      (needs: pip install bpy numpy pillow)

The model: "International Space Station 3D Model", NASA Visualization Technology Applications and Development, 2019,
https://science.nasa.gov/resource/international-space-station-3d-model/ (NASA asks to be named, and that nobody
suggests it endorses anything, so agency logos, mission patches and the people in the windows are painted out here).
Blender's part: reading it, and working out the soft shade in every corner."""
import bpy, sys, os, json, gzip, math, re, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
AXIS = (4.87, 5.0)     # the truss axis (x, y): the same as T in iss.js
WIDE = .97             # NASA's truss comes out 112 m wide; the real one is 109
DIRS = {None: np.eye(3), 'fwd': np.eye(3), 'aft': np.diag([-1., 1, -1]),
        'stbd': np.array([[0., 0, -1], [0, 1, 0], [1, 0, 0]]), 'port': np.array([[0., 0, 1], [0, 1, 0], [-1, 0, 0]]),
        'zen': np.array([[0., -1, 0], [1, 0, 0], [0, 0, 1]]), 'nad': np.array([[0., 1, 0], [-1, 0, 0], [0, 0, 1]])}
# Which of NASA's pieces make up each of ours, how far to slide them along the station, and where ours sits (iss.js)
P = [
  ('zarya', r'01 |(panel|hinge)_0\d_[ps]$(?<!panel_05_p)(?<!panel_05_s)', 1.3, (-4.6, 0, 0), 'aft'),
  ('zvezda', r'05 |panel_0\d_[ps]\.001|panel_0[5-9]_|panel_bracket', 1.6, (-17.2, 0, 0), 'aft'),
  ('unity', r'02 ', .6, (-2.75, 0, 0), 'fwd'), ('pma1', r'03 ', .6, (-2.75, 0, 0), 'aft'), ('pma2', r'04 ', 0, (18.5, 0, 0), 'fwd'),
  ('pma3', r'07 ', .6, (.6, 0, -9), 'port'), ('z1', r'06 ', .6, (.6, 2.2, 0), 'zen'), ('destiny', r'09 |10 |Destiny', .09, (2.75, 0, 0), 'fwd'),
  ('quest', r'12 ', .65, (.6, 0, 2.3), 'stbd'), ('pirs', r'13 ', 1.49, (-18.5, -1.3, 0), 'nad'), ('poisk', r'34 ', 1.49, (-18.5, 1.3, 0), 'zen'),
  ('rassvet', r'39 ', 1.0, (-6, -1.4, 0), 'nad'), ('harmony', r'26 ', 0, (11.3, 0, 0), 'fwd'), ('columbus', r'27 ', 0, (16.2, 0, 2.25), 'stbd'),
  ('kibo', r'30 |31 ', 0, (16.2, 0, -2.25), 'port'), ('jlp', r'28 ', 0, (16.2, 2.25, -9.6), 'zen'), ('jef', r'33 |OCO3|ECOStress', 0, (16.2, -.6, -13.9), 'port'),
  ('node3', r'37 ', .6, (.6, 0, -2.3), 'port'), ('cupola', r'38 ', .6, (.6, -2.2, -7.12), 'nad'), ('leonardo', r'40 ', .6, (.6, -2.2, 0), 'nad'),
  ('s0', r'14 |15 ', .09, 'truss', None), ('s1', r'16 ', .09, 'truss', None), ('p1', r'17 ', .09, 'truss', None),
  ('s34', r'22 ', .09, 'truss', None), ('p34', r'19 ', .09, 'truss', None), ('elc', r'18 |25 |35 |36 |41 |43 |44 ', .09, 'truss', None), ('ams', r'42 ', .09, 'truss', None),
  ('s34~', r'23 ', .09, 'spinS', None), ('s5~', r'24 ', .09, 'spinS', None), ('s6~', r'32 ', .09, 'spinS', None),
  ('p34~', r'20 ', .09, 'spinP', None), ('p5~', r'21 ', .09, 'spinP', None), ('p6~', r'08 ', .09, 'spinP', None),
  # Canadarm2 and Dextre in pieces, each along the bone that moves it: (names, where the joint is, NASA's axes that become x, y, z)
  ('arm.yaw', r'11 Canadarm2(_02|_03)?$', 0, (-4.59, -8.6, 6.14), ((1, 0, 0), (0, -1, 0), (0, 0, -1))),
  ('arm.sh', r'11 Canadarm2_04', 0, (-4.96, -10.16, 6.87), ((-1, 0, 0), (0, -1, 0), (0, 0, 1))),
  ('arm.el', r'11 Canadarm2_05', 0, (-12.08, -11.15, 7.1), ((0, 0, 1), (0, -1, 0), (1, 0, 0))),
  ('arm.wr', r'11 Canadarm2_0[678]', 0, (-12.3, -11.5, 14.2), ((0, 0, 1), (0, -1, 0), (1, 0, 0))),
  ('dextre', r'29 ', 0, (-12.78, -11.6, 17.6), ((0, -1, 0), (0, 0, -1), (1, 0, 0))),
]
GONE = r'45 |RapidScat|CATS|ISS$'   # came home, or burned up, or a stray square

# ---------- the pictures, on one sheet ----------
W, H = 2048, 3200; SHEET = Image.new('RGB', (W, H), (150, 150, 150)); CELL = {}
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
tmp = tempfile.mkdtemp()
def picture(name):
    i = bpy.data.images[name]; f = os.path.join(tmp, name + '.png'); i.filepath_raw = f; i.file_format = 'PNG'; i.save(); return Image.open(f).convert('RGB')
def wipe(im, box, frm):   # lay a clean patch from (frm) over a logo, with soft edges
    x0, y0, x1, y1 = box; w, h = x1 - x0, y1 - y0; pad = 6; patch = im.crop((frm[0] - pad, frm[1] - pad, frm[0] + w + pad, frm[1] + h + pad)); m = Image.new('L', patch.size, 0)
    ImageDraw.Draw(m).rectangle((pad, pad, pad + w, pad + h), fill=255); im.paste(patch, (x0 - pad, y0 - pad), m.filter(ImageFilter.GaussianBlur(3)))
def flat(im, poly, col, blur=2): m = Image.new('L', im.size, 0); ImageDraw.Draw(m).polygon(poly, fill=255); im.paste(Image.new('RGB', im.size, col), (0, 0), m.filter(ImageFilter.GaussianBlur(blur)))
def cleaned(n):
    im = picture(f'ISS_0{n}.jpg')
    if n == 1:
        px = im.load(); flat(im, [(828, 46), (868, 46), (872, 82), (826, 82)], px[815, 70], 5); flat(im, [(682, 50), (730, 50), (730, 78), (682, 78)], px[690, 90], 5)
    if n == 3: px = im.load(); flat(im, [(629, 115), (748, 115), (748, 154), (629, 154)], px[633, 150], 1)
    if n == 4:
        for poly in ([(459, 57), (587, 57), (571, 153), (483, 153)], [(11, 241), (139, 241), (121, 337), (33, 337)], [(158, 241), (286, 241), (269, 337), (180, 337)],
                     [(173, 780), (302, 778), (282, 876), (200, 878)], [(303, 836), (386, 836), (408, 932), (283, 934)], [(629, 830), (690, 791), (757, 850), (658, 914)]): flat(im, poly, (9, 12, 18), 1.5)
        for x in (450, 527): flat(im, [(x + 6, 208), (x + 57, 208), (x + 57, 276), (x + 6, 276)], (176, 182, 190), 2)
        flat(im, [(365, 334), (398, 334), (398, 372), (365, 372)], (139, 144, 153), 3)
    return im
for n in range(1, 5): x, y = (n - 1) % 2 * 1024, (n - 1) // 2 * 1024; SHEET.paste(cleaned(n), (x, y)); CELL[f'ISS_0{n}'] = (x, y, 1024, 1024)
for n in range(1, 9): x, y = (n - 1) % 4 * 512, 2048 + (n - 1) // 4 * 512; SHEET.paste(picture(f'ISS_AO_0{n}.jpg').resize((512, 512), Image.LANCZOS), (x, y)); CELL[f'ISS_AO_0{n}'] = (x, y, 512, 512)
SW = dict(olive=(132, 126, 100), foil=(214, 214, 218), white=(232, 232, 228), black=(24, 25, 28), metal=(150, 152, 156), gold=(196, 150, 70), inner=(120, 122, 124))
for k, (n, c) in enumerate(SW.items()): SHEET.paste(c, (k * 128, 3072, k * 128 + 128, 3200)); CELL[n] = (k * 128 + 48, 3120, 32, 32)
SHEET.save(os.path.join(OUT, 'station.jpg'), quality=86, optimize=True, progressive=True)

def dress(name):   # NASA's material -> (cell, roughness, metalness)
    n = name.split(' ')[0]
    if n == 'shiny_panel': return 'ISS_02', .2, .3
    m = re.match(r'(ISS_AO_0\d|ISS_0\d)(_shiny_n|_dull|_dark)?', n)
    if m: return m[1], *({'_shiny_n': (.38, .45), '_dark': (.6, .5)}.get(m[2]) or {'ISS_01': (.55, .15), 'ISS_02': (.6, .4), 'ISS_03': (.75, .05), 'ISS_04': (.55, .1)}.get(m[1], (.55, .35)))
    if name.startswith('olive'): return 'olive', .45, .6
    if 'foil' in name: return 'foil', .3, .95
    if 'black' in name or 'dexter' in name: return 'black', .5, .2
    if 'metal' in name: return 'metal', .35, .8
    return 'white', .6, .05

# ---------- the shapes ----------
pieces = {k: [] for k, *_ in P}; allv, alli, owner = [], [], []; nv = 0; used = set()
for o in sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name):
    if re.match(GONE, o.name): continue
    hit = next((p for p in P if re.match(p[1], o.name)), None)
    if not hit: print('left out:', o.name); continue
    used.add(hit[0]); me = o.data; me.calc_loop_triangles(); mw = np.array(o.matrix_world); nl = len(me.loops)
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
    lv = np.empty(nl, int); me.loops.foreach_get('vertex_index', lv); no = np.empty(nl * 3); me.corner_normals.foreach_get('vector', no); nm = np.linalg.inv(mw[:3, :3]); no = no.reshape(-1, 3) @ nm; no /= np.linalg.norm(no, axis=1)[:, None] + 1e-12
    uv = np.zeros(nl * 2)
    if me.uv_layers: me.uv_layers[0].data.foreach_get('uv', uv)
    uv = uv.reshape(-1, 2); tl = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3); tm = np.empty(len(tl), int); me.loop_triangles.foreach_get('material_index', tm)
    if np.linalg.det(mw[:3, :3]) < 0: tl = tl[:, ::-1]
    mats = [m.name if m else None for m in me.materials] or [None]; keep = np.array([mats[i] is not None for i in tm]); tl, tm = tl[keep], tm[keep]   # no material = the inside of a doorway
    out = np.zeros((nl, 4))   # u, v, rough, metal
    for i, m in enumerate(mats):
        if m is None: continue
        cell, r, me_ = dress(m); x, y, w, h = CELL[cell]; ls = np.unique(tl[tm == i]); u = np.clip(uv[ls], 0, 1); out[ls] = np.c_[(x + u[:, 0] * w) / W, 1 - (y + (1 - u[:, 1]) * h) / H, np.full(len(ls), r), np.full(len(ls), me_)]
    pieces[hit[0]].append((nv, co, lv, no, out, tl)); allv.append(co); alli.append(lv[tl] + nv); nv += len(co)
    shiny = [i for i, m in enumerate(mats) if m == 'shiny_panel']
    if hit[3] in ('spinS', 'spinP') and re.search(r'Truss_0[12]$', o.name) and shiny:   # which way NASA's wings point, and which side has the cells
        a = tl[np.isin(tm, shiny)]; e1, e2 = co[lv[a[:, 1]]] - co[lv[a[:, 0]]], co[lv[a[:, 2]]] - co[lv[a[:, 0]]]; pieces.setdefault('wing' + hit[3][-1], []).append((co[lv[a]].reshape(-1, 3).mean(0), np.cross(e1, e2).sum(0)))
print('empty:', [k for k, *_ in P if k not in used])

# ---------- soft shade: how much of the sky each corner sees ----------
V, F = np.concatenate(allv), np.concatenate(alli); me = bpy.data.meshes.new('all'); me.from_pydata(V.tolist(), [], F.tolist()); me.validate(clean_customdata=False); ob = bpy.data.objects.new('all', me)
for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.collection.objects.link(ob); me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color_index = 0; me.materials.append(bpy.data.materials.new('m'))
sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 4; bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); ao = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', ao); AO = ao.reshape(-1, 4)[:, 0]
print('shade', np.percentile(AO, [1, 10, 50, 90]))

# ---------- each piece in its own space, packed small ----------
APP = np.array([[0., -1, 0], [0, 0, 1], [-1, 0, 0]])   # Blender (left, back, up) -> the page (forward, up, right)
def wingturn(s):
    a = [(APP @ c, APP @ n) for c, n in pieces['wing' + s]]; d = (a[0][0] - a[1][0])[:2]; ang = -math.atan2(d[1], d[0]); n = sum(n for _, n in a); R = lambda t: np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1.]])
    mid = (a[0][0] + a[1][0]) / 2; print('wing', s, 'middle', mid, 'turn', math.degrees(ang), 'cells face', R(ang) @ n)
    return R(ang if (R(ang) @ n)[1] > 0 else ang + math.pi)
head, blob = [], []
def planes(a, bits):   # differences from the point before, low bytes then high bytes: zips to about half
    d = np.diff(a.astype(np.int64), axis=0, prepend=np.zeros((1, a.shape[1]), np.int64)) & (2 ** bits - 1); d = d.T.reshape(-1); return b''.join(((d >> s) & 255).astype(np.uint8).tobytes() for s in range(0, bits, 8))
for k, _, dx, at, dr in P:
    if not pieces[k]: continue
    if isinstance(at, tuple) and isinstance(dr, tuple): M, off = np.array(dr, float), None
    elif isinstance(at, tuple): M, off = DIRS[dr].T @ APP, np.array(at, float)
    else: M, off = (wingturn(at[-1]) if at != 'truss' else np.eye(3)) @ APP, None
    pos, nor, ext, shade, idx = [], [], [], [], []; base = 0
    for nv0, co, lv, no, out, tl in pieces[k]:
        if off is not None: p = (co @ APP.T + [dx, 0, 0] - off) @ DIRS[dr]
        elif isinstance(at, tuple): p = (co - at) @ M.T
        else: q = co @ APP.T + [dx - AXIS[0], -AXIS[1], 0]; p = q @ (M @ APP.T).T * [1, 1, WIDE]
        pos.append(p[lv]); nor.append(no @ M.T); ext.append(out); shade.append(AO[nv0 + lv]); idx.append(tl + base); base += len(lv)
    pos, nor, ext, shade, idx = map(np.concatenate, (pos, nor, ext, shade, idx)); lo, hi = pos.min(0), pos.max(0); size = float((hi - lo).max())
    q = np.c_[np.round((pos - lo) / size * 65535), np.round(nor * 127) + 128, np.round(ext[:, :2] * 65535), np.round(shade * 255), np.round(ext[:, 2:] * 255)].clip(0, 65535).astype(np.int64)
    u, inv = np.unique(q, axis=0, return_inverse=True); tri = inv.reshape(-1)[idx]; tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
    order = np.full(len(u), -1); flatt = tri.reshape(-1); _, first = np.unique(flatt, return_index=True); seq = flatt[np.sort(first)]; order[seq] = np.arange(len(seq)); u, tri = u[seq], order[tri]   # points in the order they're used
    head.append(dict(id=k, v=len(u), t=len(tri), lo=[round(float(x), 4) for x in lo], s=round(size, 5))); blob += [planes(u[:, :3], 16), planes(u[:, 3:6], 8), planes(u[:, 6:8], 16), planes(u[:, 8:11], 8), planes(tri.reshape(-1, 1), 24)]
    print(k, len(u), len(tri), lo.round(2), hi.round(2))
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); raw = len(h).to_bytes(4, 'little') + h + b''.join(blob)
with open(os.path.join(OUT, 'station.bin.gz'), 'wb') as f: f.write(gzip.compress(raw, 9, mtime=0))
print('points', sum(x['v'] for x in head), 'triangles', sum(x['t'] for x in head), 'raw', len(raw), 'zipped', os.path.getsize(os.path.join(OUT, 'station.bin.gz')), 'sheet', os.path.getsize(os.path.join(OUT, 'station.jpg')))
