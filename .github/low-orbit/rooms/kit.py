"""Builds the insides of the older stations for Low Orbit (Skylab, Mir, the Salyuts, Tiangong).

Needs: python3 -m venv /tmp/bl && /tmp/bl/bin/pip install bpy numpy pillow
Run:   /tmp/bl/bin/python .github/low-orbit/rooms/skylab.py   (or mir.py, salyut.py, tiangong.py)
Words: "tiles" makes only the picture sheet, "rooms" only the shapes and their light, "files" writes the files again
from the last light picture, "leaks" only looks for gaps in the walls, "quick" is rough and fast.

Two steps, both in Blender's Cycles:
1. Sheet: every kind of panel, locker, control desk, cloth and hose is modelled flat on a table and photographed from above, so
   latches, screws and switches are real shapes with real shadows. Nothing is a photo and nothing is made by an image generator.
2. Rooms: shapes are put together from those tiles, then the room's own lamps are switched on and the light on every surface is
   baked into a second, small picture.
It writes low-orbit/tex/rooms-<id>.webp and rooms-<id>-light.webp (with half-size twins for Saver) and
low-orbit/models/rooms/<id>.bin.gz, which js/interiors.js reads. Metres, in each module's own axes: x runs along it, y is up.
"""
import bpy, numpy as np, math, json, gzip, struct, os, sys, random
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.abspath(os.path.join(HERE, '../../../low-orbit'))
WORK = os.environ.get('WORK', '/tmp/w/rooms'); os.makedirs(WORK, exist_ok=True)
QUICK = 'quick' in sys.argv
RANGE = 2.5  # the brightest light the light picture can hold

def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)

# ---------------------------------------------------------------- the picture sheet
class Sheet:
    """Tiles laid out on a table. 1 unit on the table is 1000 pixels of the sheet."""
    def __init__(s, size=2048, pad=6, zoom=1):
        s.size, s.pad, s.zoom, s.tiles, s.uv, s.m, s.look = size, pad, zoom, [], {}, {}, {}
    def tile(s, name, w, h, ppm, look=(.6, 0)):  # look: how rough and how metal, for the outsides; a third number of 1 marks solar cells
        def add(f): s.tiles.append((name, w, h, ppm * s.zoom, f)); s.look[name] = (*look, 0)[:3]; return f
        return add
    def pack(s):
        order = sorted(s.tiles, key=lambda t: (-round(t[2] * t[3]), -t[1] * t[3])); shelves = []; y = 0; P = s.pad
        for name, w, h, ppm, f in order:
            W, H = round(w * ppm) + 2 * P, round(h * ppm) + 2 * P
            for sh in shelves:
                if sh[1] >= H and sh[1] - H < sh[1] * .35 and sh[2] + W <= s.size: break
            else:
                sh = [y, H, 0]; y += H; shelves.append(sh)
                if y > s.size: raise SystemExit(f'sheet full at {name}: {y}')
            x0, y0 = sh[2] + P, sh[0] + P; sh[2] += W
            s.uv[name] = (x0 / s.size, y0 / s.size, (W - 2 * P) / s.size, (H - 2 * P) / s.size, w, h)
        print('sheet used', y, 'of', s.size)
    def render(s, out):
        reset(); s.pack(); sc = bpy.context.scene; groups = {}
        for name, w, h, ppm, f in s.tiles:
            u = s.uv[name]; f(Table(s, groups, u[0] * s.size / 1000, u[1] * s.size / 1000, ppm / 1000, w, h, s.pad / ppm))
        for mat, (V, F) in groups.items(): mesh(mat, V, F, [material(mat)])
        world((.6, .61, .63)); sun((.42, .34, 0), .45 * math.pi, 28)
        cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
        k = s.size / 1000; cam.data.type = 'ORTHO'; cam.data.ortho_scale = k; cam.location = (k / 2, k / 2, 5)
        cycles(24 if QUICK else 160); sc.render.resolution_x = sc.render.resolution_y = s.size; sc.render.filepath = out
        sc.view_settings.view_transform = 'Standard'; bpy.ops.render.render(write_still=True)

class Table:
    """Draws one tile in its own metres, from its bottom left corner. z is how far things stand out."""
    def __init__(s, sheet, groups, x, y, k, w, h, pad): s.S, s.G, s.x, s.y, s.k, s.w, s.h, s.pad = sheet, groups, x, y, k, w, h, pad; s.r = random.Random(f'{x:.3f}{y:.3f}')
    def _add(s, mat, V, F):
        p = s.pad; lim = ((0, -p, 1), (0, s.w + p, -1), (1, -p, 1), (1, s.h + p, -1))  # cut off whatever would land on the next tile
        if any((v[a] - q) * d < -1e-9 for v in V for a, q, d in lim):
            V = list(V); N = []
            for f in F:
                P = [V[i] for i in f]
                for a, q, d in lim:
                    O = []
                    for A, B in zip(P, P[1:] + P[:1]):
                        u, v = (A[a] - q) * d, (B[a] - q) * d
                        if u >= 0: O.append(A)
                        if u * v < 0: t = u / (u - v); O.append(tuple(A[k] + (B[k] - A[k]) * t for k in range(3)))
                    P = O
                    if len(P) < 3: break
                if len(P) >= 3: N.append(tuple(range(len(V), len(V) + len(P)))); V += P
            F = N
        g = s.G.setdefault(mat, ([], [])); n = len(g[0]); g[0].extend((s.x + a * s.k, s.y + b * s.k, c * s.k) for a, b, c in V); g[1].extend([tuple(i + n for i in f) for f in F])
    def base(s, mat, z=0): p = s.pad; s._add(mat, [(-p, -p, z), (s.w + p, -p, z), (s.w + p, s.h + p, z), (-p, s.h + p, z)], [(0, 1, 2, 3)])
    def poly(s, P, z0, z1, mat, bev=.004):
        """A flat shape pushed up from z0 to z1, its top edge rounded off"""
        n = len(P); a = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); P = P if a > 0 else P[::-1]; I = []
        for i in range(n):
            (x0, y0), (x1, y1), (x2, y2) = P[i - 1], P[i], P[(i + 1) % n]; ax, ay, bx, by = x1 - x0, y1 - y0, x2 - x1, y2 - y1; la, lb = math.hypot(ax, ay) or 1, math.hypot(bx, by) or 1
            nx, ny = -ay / la - by / lb, ax / la + bx / lb; q = nx * nx + ny * ny or 1; I.append((x1 + nx * bev * 2 / q, y1 + ny * bev * 2 / q))
        V = [(x, y, z0) for x, y in P] + [(x, y, z1 - bev * .8) for x, y in P] + [(x, y, z1) for x, y in I]
        s._add(mat, V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [(n + i, n + (i + 1) % n, 2 * n + (i + 1) % n, 2 * n + i) for i in range(n)] + [tuple(range(2 * n, 3 * n))])
    def box(s, x, y, w, h, z0, z1, mat, bev=.004, r=0):
        if r: P = [(cx + r * math.cos(a), cy + r * math.sin(a)) for cx, cy, a0 in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)) for a in (math.radians(a0 + t) for t in (0, 22, 45, 68, 90))]
        else: P = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
        s.poly(P, z0, z1, mat, bev)
    def disc(s, x, y, r, z0, z1, mat, bev=.003, n=28): s.poly([(x + r * math.cos(i * 2 * math.pi / n), y + r * math.sin(i * 2 * math.pi / n)) for i in range(n)], z0, z1, mat, min(bev, r * .4))
    def ring(s, x, y, r0, r1, z0, z1, mat, n=40, bev=.004):
        V = []; F = []
        for i in range(n):
            c, d = math.cos(i * 2 * math.pi / n), math.sin(i * 2 * math.pi / n); V += [(x + q * c, y + q * d, z) for q, z in ((r1, z0), (r1, z1 - bev), (r1 - bev, z1), (r0 + bev, z1), (r0, z1 - bev), (r0, z0))]
        for i in range(n):
            j = (i + 1) % n; F += [(i * 6 + k, j * 6 + k, j * 6 + k + 1, i * 6 + k + 1) for k in range(5)]
        s._add(mat, V, F)
    def wire(s, P, r, mat, n=8, z=None):
        """A cable or rod through the points (x, y, z)"""
        P = np.array([(p[0], p[1], p[2] if len(p) > 2 else (z if z is not None else r)) for p in P], float); V = []; F = []
        for i, p in enumerate(P):
            t = P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]; t /= np.linalg.norm(t) + 1e-9; a = np.cross(t, (0, 0, 1)); a /= np.linalg.norm(a) + 1e-9; b = np.cross(a, t); V += [tuple(p + r * (math.cos(k * 2 * math.pi / n) * a + math.sin(k * 2 * math.pi / n) * b)) for k in range(n)]
        for i in range(len(P) - 1): F += [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for k in range(n)]
        s._add(mat, V, F)
    def field(s, f, mat, nx=60, ny=60, x=None, y=None, w=None, h=None):
        """A soft surface: f(x, y) gives its height"""
        p = s.pad if x is None else 0; x0, y0, W, H = (-p, -p, s.w + 2 * p, s.h + 2 * p) if x is None else (x, y, w, h)
        V = [(x0 + W * i / nx, y0 + H * j / ny, f(x0 + W * i / nx, y0 + H * j / ny)) for j in range(ny + 1) for i in range(nx + 1)]
        s._add(mat + '|smooth', V, [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(ny) for i in range(nx)])
    def text(s, x, y, size, words, mat='#1c1e20', z=.001, font=None, align='LEFT'):
        c = bpy.data.curves.new('t', 'FONT'); c.body = words; c.size = size * s.k * 1.35; c.align_x = align; c.resolution_u = 3
        if font: c.font = bpy.data.fonts.load(font, check_existing=True)
        o = bpy.data.objects.new('t', c); o.location = (s.x + x * s.k, s.y + y * s.k, z * s.k + .00005); c.materials.append(material(mat)); bpy.context.scene.collection.objects.link(o)
    # --- things most panels need
    def screws(s, x, y, w, h, z, mat='steel', r=.006, step=None):
        P = {(x, y), (x + w, y), (x, y + h), (x + w, y + h)}
        if step:
            for i in range(1, max(1, round(w / step))): P |= {(x + w * i / round(w / step), y), (x + w * i / round(w / step), y + h)}
            for i in range(1, max(1, round(h / step))): P |= {(x, y + h * i / round(h / step)), (x + w, y + h * i / round(h / step))}
        for a, b in P: s.disc(a, b, r, z, z + .003, mat, .0015, 10)
    def switches(s, x, y, w, h, z, step=.045, body='#d8d8d2', mix=None):
        """A field of toggles, knobs, lamps and little gauges"""
        nx, ny = max(1, int(w / step)), max(1, int(h / step)); dx, dy = w / nx, h / ny
        for j in range(ny):
            for i in range(nx):
                cx, cy, t = x + (i + .5) * dx, y + (j + .5) * dy, s.r.random()
                if t < .5: s.disc(cx, cy, step * .16, z, z + .004, 'steel', .001, 10); s.wire([(cx, cy, z), (cx + s.r.choice((-1, 1)) * step * .02, cy + step * .2 * s.r.choice((-1, 1)), z + .02)], step * .07, body, 6)
                elif t < .68: s.disc(cx, cy, step * .32, z, z + .014, '#1d1f22', .003, 14); s.box(cx - step * .03, cy, step * .06, step * .3, z + .014, z + .016, '#e8e8e0', .0005)
                elif t < .8: s.box(cx - step * .28, cy - step * .16, step * .56, step * .32, z, z + .006, s.r.choice(mix or ('#c9b25a', '#d8d6cc', '#8aa07c', '#a64b3c', '#d8d6cc')), .002)
                elif t < .88: s.ring(cx, cy, step * .3, step * .4, z, z + .007, '#2a2c2f', 18, .002); s.disc(cx, cy, step * .31, z, z + .002, '#e9e7dc', .0005, 16); s.wire([(cx, cy, z + .004), (cx + step * .16, cy + step * .16, z + .004)], step * .025, '#1c1e20', 4)
                if t < .7: s.box(cx - step * .24, cy + step * .36, step * .48, step * .06, z, z + .0006, '#e8e8e2' if s.r.random() < .5 else '#33363a', .0001)
    def gauge(s, x, y, r, z, face='#efece0'):
        s.ring(x, y, r * .84, r, z, z + .014, '#2a2c2f', 30); s.disc(x, y, r * .86, z, z + .003, face, .0005)
        for i in range(11): a = math.radians(220 - i * 26); s.wire([(x + r * .62 * math.cos(a), y + r * .62 * math.sin(a), z + .0035), (x + r * .76 * math.cos(a), y + r * .76 * math.sin(a), z + .0035)], r * .018, '#1c1e20', 4)
        a = math.radians(s.r.uniform(-20, 200)); s.wire([(x, y, z + .005), (x + r * .6 * math.cos(a), y + r * .6 * math.sin(a), z + .005)], r * .03, '#b23a22', 4); s.disc(x, y, r * .1, z, z + .008, '#1c1e20', .002, 10)
    def latch(s, x, y, z, w=.06, h=.035, mat='#26282b'): s.box(x - w / 2, y - h / 2, w, h, z, z + .006, 'steel', .002); s.box(x - w * .3, y - h * .3, w * .6, h * .6, z + .006, z + .014, mat, .003)
    def vent(s, x, y, w, h, z, mat='#2a2c2f', n=None):
        n = n or max(3, round(h / .018)); s.box(x, y, w, h, z, z + .002, '#0c0d0e', .0005)
        for i in range(n): s.box(x, y + h * (i + .15) / n, w, h * .55 / n, z + .002, z + .009, mat, .002)
    def screen(s, x, y, w, h, z, glow='#1d4a5c', body='#2a2d30', lines=6):
        s.box(x, y, w, h, z, z + .02, body, .006, .012); m = min(w, h) * .09; s.box(x + m, y + m, w - 2 * m, h - 2 * m, z + .02, z + .021, glow + '|lit', .0005, .006)
        for i in range(lines): s.box(x + m * 1.8, y + h - m * 2.2 - (h - 4 * m) * i / lines, (w - 4 * m) * s.r.uniform(.3, .95), (h - 4 * m) / lines * .32, z + .0212, z + .0214, s.r.choice(('#9fd8c8', '#d9e6e2', '#e2c878', '#7fb4d8')) + '|lit', .0001)

NOISE = np.random.RandomState(4).rand(64, 64)
def noise(x, y):
    i, j = int(math.floor(x)), int(math.floor(y)); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v); n = lambda a, b: NOISE[a % 64, b % 64]
    return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v

# ---------------------------------------------------------------- Blender helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MAT.clear()
def cycles(n):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = n; c.use_denoising = False; c.use_adaptive_sampling = False; c.max_bounces = 6; c.diffuse_bounces = 5; c.glossy_bounces = 2; c.caustics_reflective = c.caustics_refractive = False; c.device = 'CPU'
def world(c):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*c, 1)
def sun(rot, power, soft):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.angle = math.radians(soft); o = bpy.data.objects.new('sun', l); o.rotation_euler = rot; bpy.context.scene.collection.objects.link(o)
def mesh(name, V, F, mats):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, v)) for v in V], [], F); [m.materials.append(x) for x in mats]
    if name.endswith('|smooth'): m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
MAT = {}
NAMED = {'steel': ('#a9adb0', .35, .8), 'alu': ('#b9bcb8', .45, .5), 'gold': ('#c8973a', .35, .7), 'foil': ('#c4c6c4', .25, .9), 'glass': ('#1a2226', .08, 0)}
def material(name):
    """'#rrggbb' paint, or a named metal. '|smooth' rounds the shading, '|lit' glows, '|cloth' is woven"""
    if name in MAT: return MAT[name]
    key, *flags = name.split('|'); col, rough, metal = NAMED.get(key, (key, .55, 0)); c = lin(col); m = MAT[name] = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = .95 if 'cloth' in flags else rough; b.inputs['Metallic'].default_value = metal
    if 'cloth' in flags: b.inputs['Specular IOR Level'].default_value = .1
    if 'lit' in flags: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = 1; b.inputs['Base Color'].default_value = (0, 0, 0, 1); return m
    co = N.new('ShaderNodeNewGeometry'); mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1; mix.inputs[6].default_value = (*c, 1)
    big = N.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 9; big.inputs['Detail'].default_value = 8; big.inputs['Roughness'].default_value = .65; L.new(co.outputs['Position'], big.inputs['Vector'])
    r = N.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .3; r.inputs['From Max'].default_value = .7; r.inputs['To Min'].default_value = .93; r.inputs['To Max'].default_value = 1.04; L.new(big.outputs[0], r.inputs['Value']); L.new(r.outputs[0], mix.inputs[7])
    L.new(mix.outputs[2], b.inputs['Base Color']); fine = N.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 420 if 'cloth' not in flags else 260; fine.inputs['Detail'].default_value = 2; L.new(co.outputs['Position'], fine.inputs['Vector'])
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = .08 if 'cloth' not in flags else .5; bump.inputs['Distance'].default_value = .002; L.new(fine.outputs[0], bump.inputs['Height']); L.new(bump.outputs[0], b.inputs['Normal'])
    return m

# ---------------------------------------------------------------- shapes for the rooms
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-12)
class Room:
    """Shapes for one module. Every surface is a grid of points; each gets a tile from the sheet and its own patch of the light picture"""
    def __init__(s, id, sheet, limit=None): s.id, s.S, s.limit = id, sheet, limit; s.P, s.uv, s.lm, s.col, s.F, s.lamp, s.two = [], [], [], [], [], [], []; s.n = 0; s.charts = []; s.xf = None; s.look = []; s.out = []
    def grid(s, G, tile, tint=(1, 1, 1), sub=(0, 0, 1, 1), lm=22, lit=0, flip=False, cut=False, stretch=None):
        """G[j][i] are points, i along the tile's width and j up its height; it faces the side from which that reads the right way round.
        sub picks a part of the tile (from x, from y, to x, to y). lm is light pixels a metre"""
        G = np.asarray(G, float); 
        if flip: G = G[:, ::-1]
        nj, ni = G.shape[:2]; u = s.S.uv[tile]
        if s.xf is not None: G = G @ s.xf[0].T + s.xf[1]
        dw = np.linalg.norm(np.diff(G, axis=1), axis=2).max(0); dh = np.linalg.norm(np.diff(G, axis=0), axis=2).max(1); cw, ch = np.r_[0, np.cumsum(dw)], np.r_[0, np.cumsum(dh)]; W, H = cw[-1] or 1e-6, ch[-1] or 1e-6
        a, b = np.meshgrid(cw / W, ch / H); base = s.n; s.P.append(G.reshape(-1, 3)); s.uv.append(np.stack([u[0] + u[2] * (sub[0] + (sub[2] - sub[0]) * a), u[1] + u[3] * (sub[1] + (sub[3] - sub[1]) * b)], -1).reshape(-1, 2))
        s.charts.append((base, nj * ni, W * lm, H * lm, lit)); s.lm.append(np.stack([a, b], -1).reshape(-1, 2)); s.col.append(np.tile(np.asarray(tint, float), (nj * ni, 1))); s.look.append(np.tile(np.asarray(s.S.look[tile], float), (nj * ni, 1))); s.n += nj * ni
        for j in range(nj - 1):
            for i in range(ni - 1):
                q = base + j * ni + i, base + j * ni + i + 1, base + (j + 1) * ni + i + 1, base + (j + 1) * ni + i
                for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])):
                    A, B, C = (G.reshape(-1, 3)[k - base] for k in t)
                    if np.linalg.norm(np.cross(B - A, C - A)) > 1e-9: s.F.append(t); s.lamp.append(lit); s.two.append(cut)
    def quad(s, a, b, c, d, tile, **k): s.grid([[a, b], [d, c]], tile, **k)  # a, b, c, d: bottom left, bottom right, top right, top left, as seen
    def box(s, c, size, front, side=None, tint=(1, 1, 1), n=(0, 0, 1), up=(0, 1, 0), back=False, lm=14, lit=0, sub=(0, 0, 1, 1), top=None):
        """A box standing with its middle at c. Its front faces n. size is width, height, depth"""
        n, up = unit(n), unit(up); r = unit(np.cross(up, n)); up = np.cross(n, r); w, h, d = (q / 2 for q in size); c = np.asarray(c, float); P = lambda x, y, z: c + r * x * w + up * y * h + n * z * d; side = side or front; top = top or side; k = dict(tint=tint, lm=lm)
        s.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), front, lit=lit, sub=sub, **k); s.quad(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), side, **k); s.quad(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), side, **k)
        s.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), top, **k); s.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), top, **k)
        if back: s.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), side, **k)
    def grate(s, a, b, c, d, tint=(1, 1, 1), pitch=.2, lm=10):
        """An open triangle grid, seen from both sides. js/interiors.js draws the holes; here it's a surface that lets most light by"""
        A, B, C, D = (np.asarray(p, float) for p in (a, b, c, d)); s.grid([[A, B], [D, C]], 'plain', tint=tint, lm=lm, cut=True); W = max(np.linalg.norm(B - A), np.linalg.norm(C - D)); r = unit(B - A); u = unit(np.cross(np.cross(r, D - A), r)); s.uv[-1] = np.array([((p - A).dot(r) / pitch / 64 + .5, (p - A).dot(u) / pitch / 64 + .5) for p in (A, B, D, C)])
    def soft(s, c, size, tile, tint=(1, 1, 1), n=(0, 0, 1), up=(0, 1, 0), p=3.2, seed=0, lm=14, wob=.05, seg=12):
        """A stuffed bag: a box with everything rounded, a little lumpy"""
        n, up = unit(n), unit(up); r = unit(np.cross(up, n)); up = np.cross(n, r); rnd = random.Random(seed); ph = [rnd.uniform(0, 6) for _ in range(4)]; c = np.asarray(c, float); e = 2 / p
        sg = lambda v: math.copysign(abs(v) ** e, v)
        for h0 in range(2):  # two halves, so the tile isn't stretched round the back
            G = []
            for j in range(seg // 2 + 1):
                v = -math.pi / 2 + math.pi * j / (seg // 2); row = []
                for i in range(seg // 2 + 1):
                    u = math.pi * h0 + math.pi * i / (seg // 2) - math.pi / 2; a, b, d = sg(math.cos(v)) * sg(math.sin(u)), sg(math.sin(v)), sg(math.cos(v)) * sg(math.cos(u)); q = 1 + wob * math.sin(3 * a + ph[0]) * math.cos(4 * b + ph[1]) + wob * .6 * math.sin(7 * b + 5 * d + ph[2]); row.append(c + (r * a * size[0] + up * b * size[1] + n * d * size[2]) * .5 * q)
                G.append(row)
            s.grid(G, tile, tint=tint, lm=lm)
    def tube(s, pts, r, tile, tint=(1, 1, 1), seg=8, lm=14, reps=None, smooth=0, caps=False):
        """A pipe, hose, rail or cable. The tile runs round it once and along it as often as its shape asks"""
        P = [np.asarray(p, float) for p in pts]
        if smooth:  # Catmull-Rom
            Q = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; O = []
            for i in range(1, len(Q) - 2):
                for k in range(smooth): t = k / smooth; a, b, c, d = Q[i - 1:i + 3]; O.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            P = O + [P[-1]]
        R = r if hasattr(r, '__len__') else [r] * len(P); T = [unit(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]) for i in range(len(P))]; a = np.cross(T[0], (0, 1, 0)); a = unit(a) if np.linalg.norm(a) > .1 else unit(np.cross(T[0], (0, 0, 1))); rings = []
        for p, t, q in zip(P, T, R): a = unit(a - t * a.dot(t)); b = np.cross(t, a); rings.append([p + q * (math.cos(k * 2 * math.pi / seg) * a + math.sin(k * 2 * math.pi / seg) * b) for k in range(seg + 1)])
        u = s.S.uv[tile]; L = np.r_[0, np.cumsum([np.linalg.norm(P[i + 1] - P[i]) for i in range(len(P) - 1)])]; reps = reps or max(1, round(L[-1] / (u[4] * max(1, 2 * math.pi * max(R) / u[5] if u[5] > 1.5 * u[4] else 1)))); i0 = 0
        for k in range(reps):  # cut at each repeat of the tile
            e = L[-1] * (k + 1) / reps; i1 = max(i0 + 1, int(np.argmin(abs(L - e)))) if k < reps - 1 else len(P) - 1
            if i1 <= i0 or i0 >= len(P) - 1: continue
            G = np.transpose(np.array(rings[i0:i1 + 1]), (1, 0, 2)); s.grid(G, tile, tint=tint, lm=lm, flip=True); i0 = i1
        if caps:
            for p, rg, t, f in ((P[0], rings[0], -T[0], 1), (P[-1], rings[-1], T[-1], 0)): s.fan(p, rg, tile, tint, f, lm)
    def fan(s, c, ring, tile, tint=(1, 1, 1), flip=0, lm=14):
        ring = ring[::-1] if flip else ring; G = [[c + (q - c) * f for q in ring] for f in (1, 1e-4)]; s.grid(G, tile, tint=tint, lm=lm, sub=(0, .2, 1, .8))
    def cyl(s, a, b, r, tile, cap=None, seg=20, tint=(1, 1, 1), r1=None, lm=14, reps=None, caps=True):
        a, b = np.asarray(a, float), np.asarray(b, float); s.tube([a, b], [r, r1 if r1 is not None else r], tile, tint, seg, lm, reps or 1)
        if caps:
            for p, n, q in ((a, unit(a - b), r), (b, unit(b - a), r1 if r1 is not None else r)): s.disc(p, n, q, cap or tile, tint, seg, lm)
    def disc(s, c, n, r, tile, tint=(1, 1, 1), seg=24, lm=16, up=(0, 1, 0), lit=0, r0=0):
        """A round plate with the tile laid flat across it"""
        c, n = np.asarray(c, float), unit(n); up = np.asarray(up, float); up = up if abs(n.dot(unit(up))) < .95 else np.array((1., 0, 0)); a = unit(np.cross(up, n)); b = np.cross(n, a); base = s.n; u = s.S.uv[tile]; P = []; U = []
        if s.xf is not None: raise ValueError('discs are not moved')
        for q in (r0, r):
            for k in range(seg): t = k * 2 * math.pi / seg; P.append(c + (a * math.cos(t) + b * math.sin(t)) * q); U.append((.5 + math.cos(t) * q / r / 2, .5 + math.sin(t) * q / r / 2))
        U = np.array(U); s.P.append(np.array(P)); s.uv.append(np.stack([u[0] + u[2] * U[:, 0], u[1] + u[3] * U[:, 1]], -1)); s.lm.append(U); s.col.append(np.tile(np.asarray(tint, float), (2 * seg, 1))); s.look.append(np.tile(np.asarray(s.S.look[tile], float), (2 * seg, 1))); s.charts.append((base, 2 * seg, r * 2 * lm, r * 2 * lm, lit)); s.n += 2 * seg
        for k in range(seg):
            j = (k + 1) % seg
            for t in ((base + k, base + seg + k, base + seg + j), (base + k, base + seg + j, base + j)):
                if r0 or t[0] != t[2] and not (t[2] == base + j): s.F.append(t); s.lamp.append(lit); s.two.append(False)
    def shell(s, prof, a0, a1, tile, tint=(1, 1, 1), seg=6, inward=True, lm=22, sub=(0, 0, 1, 1), cy=0, cz=0):
        """Part of a round wall: prof is [(x, r)...], angles in degrees from +y towards +z. The tile's width runs along x"""
        G = [[(x, cy + r * math.cos(math.radians(a0 + (a1 - a0) * j / seg)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * j / seg))) for x, r in prof] for j in range(seg + 1)]; s.grid(G, tile, tint=tint, flip=not inward, lm=lm, sub=sub)
    def ball(s, c, r, tile, tint=(1, 1, 1), seg=16, a0=0, a1=180, lm=14):
        c = np.asarray(c, float); k = seg // 2; ang = [math.radians(a0 + (a1 - a0) * i / k) for i in range(k + 1)]; s.shell([(c[0] - r * math.cos(t), max(1e-4, r * math.sin(t))) for t in ang], 0, 360, tile, tint, seg, False, lm, cy=c[1], cz=c[2])
    def hole(s, c, n, r, w, h, tile, up=(0, 1, 0), tint=(1, 1, 1), seg=8, lm=22, bend=None):
        """A flat wall panel w by h with a round hole of radius r in the middle"""
        s.out.append((bend(np.asarray(c, float)) if bend else np.asarray(c, float), r))
        c, n, up = np.asarray(c, float), unit(n), unit(up); a = unit(np.cross(up, n)); b = np.cross(n, a); corner = [(1, -1), (1, 1), (-1, 1), (-1, -1)]; bend = bend or (lambda p: p)
        for k in range(4):
            (x0, y0), (x1, y1) = corner[k], corner[(k + 1) % 4]; O = []; I = []; uvO = []
            for i in range(seg + 1): t = i / seg; x, y = (x0 + (x1 - x0) * t) * w / 2, (y0 + (y1 - y0) * t) * h / 2; g = math.atan2(y0, x0) + math.pi / 2 * t; O.append((x, y)); I.append((r * math.cos(g), r * math.sin(g)))
            rows = [[(ox + (ix - ox) * f, oy + (iy - oy) * f) for (ox, oy), (ix, iy) in zip(O, I)] for f in (0, .5, 1)]; base = s.n
            s.grid([[bend(c + a * x + b * y) for x, y in row] for row in rows], tile, tint=tint, lm=lm); u = s.S.uv[tile]; s.uv[-1] = np.array([(u[0] + u[2] * (.5 + x / w), u[1] + u[3] * (.5 + y / h)) for row in rows for x, y in row])

# ---------------------------------------------------------------- the light, and the file
def bake(id, sheet, rooms, lamp=9, ambient=.0, size=2048, samples=96, fine=1):
    """Packs every surface into one light picture, bakes it, and writes the station's files"""
    if QUICK: samples = 24
    px = lambda v: min(size - 8, max(2, math.ceil(v * fine) + 1)); charts = [(r, b, n, px(w), px(h), lit) for r in rooms for b, n, w, h, lit in r.charts]; order = sorted(range(len(charts)), key=lambda i: (-charts[i][4], -charts[i][3])); pos = {}; x = 4; y = 0; row = 4
    for i in order:
        r, base, n, w, h, lit = charts[i]
        if lit: pos[i] = None; continue
        if x + w + 2 > size: x = 0; y += row; row = 0
        pos[i] = (x + 1, y + 1); x += w + 2; row = max(row, h + 2)
    used = y + row; print('light picture used', used, 'of', size, len(charts), 'surfaces')
    if used > size: raise SystemExit('light picture full')
    LM = {r: np.concatenate(r.lm) for r in rooms}
    for i, (r, base, n, w, h, lit) in enumerate(charts):
        q = LM[r][base:base + n]
        if pos[i] is None: q[:] = 1.5 / size
        else: q[:, 0] = (pos[i][0] + .5 + q[:, 0] * (w - 1)) / size; q[:, 1] = (pos[i][1] + .5 + q[:, 1] * (h - 1)) / size
    if 'files' in sys.argv: return write(id, sheet, rooms, LM, Image.open(f'{WORK}/{id}-light.png'), size)
    reset(); world((ambient,) * 3); sc = bpy.context.scene; tex = bpy.data.images.load(f'{WORK}/{id}.png'); img = bpy.data.images.new('light', size, size, float_buffer=True, alpha=False); obs = []
    def mat(lit, cut):
        m = bpy.data.materials.new('m'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear(); o = N.new('ShaderNodeOutputMaterial'); t = N.new('ShaderNodeTexImage'); t.image = tex; uv = N.new('ShaderNodeUVMap'); uv.uv_map = 'uv'; L.new(uv.outputs[0], t.inputs[0]); a = N.new('ShaderNodeVertexColor'); a.layer_name = 'tint'; x = N.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; L.new(t.outputs[0], x.inputs[6]); L.new(a.outputs[0], x.inputs[7])
        if lit: e = N.new('ShaderNodeEmission'); L.new(x.outputs[2], e.inputs[0]); e.inputs[1].default_value = lamp * lit; L.new(e.outputs[0], o.inputs[0])
        else:
            d = N.new('ShaderNodeBsdfDiffuse'); L.new(a.outputs[0] if cut else x.outputs[2], d.inputs[0])
            if cut: g = N.new('ShaderNodeMixShader'); g.inputs[0].default_value = .35; L.new(N.new('ShaderNodeBsdfTransparent').outputs[0], g.inputs[1]); L.new(d.outputs[0], g.inputs[2]); d = g
            L.new(d.outputs[0], o.inputs[0])
        b = N.new('ShaderNodeTexImage'); b.image = img; ub = N.new('ShaderNodeUVMap'); ub.uv_map = 'lm'; L.new(ub.outputs[0], b.inputs[0]); N.active = b; return m
    for k, r in enumerate(rooms):
        P, U, C = np.concatenate(r.P), np.concatenate(r.uv), np.concatenate(r.col); F = np.array(r.F); kinds = list(zip(r.lamp, r.two)); lits = sorted(set(kinds)); m = bpy.data.meshes.new(r.id); m.from_pydata(P.tolist(), [], F.tolist()); [m.materials.append(mat(*l)) for l in lits]; m.polygons.foreach_set('material_index', [lits.index(l) for l in kinds]); m.polygons.foreach_set('use_smooth', [False] * len(F)); ix = F.reshape(-1)
        assert len(m.polygons) == len(F)
        for name, A in (('uv', U), ('lm', LM[r])): l = m.uv_layers.new(name=name); l.data.foreach_set('uv', A[ix].reshape(-1))
        l = m.color_attributes.new('tint', 'FLOAT_COLOR', 'CORNER'); l.data.foreach_set('color', np.c_[C[ix], np.ones(len(ix))].reshape(-1)); m.uv_layers.active = m.uv_layers['lm']
        o = bpy.data.objects.new(r.id, m); o.location = (0, k * 40, 0); sc.collection.objects.link(o); obs.append(o)
    bpy.context.view_layer.update(); cycles(samples); sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = True; sc.render.bake.use_pass_color = False; sc.render.bake.margin = 0
    # what a wall sees from its back must not count, so faces only take light on the side they show
    for i, o in enumerate(obs):
        for q in obs: q.select_set(q is o)
        bpy.context.view_layer.objects.active = o; sc.render.bake.use_clear = i == 0; bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, uv_layer='lm', use_clear=i == 0); print('lit', o.name, flush=True)
    A = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(A); A = A.reshape(size, size, 4)[..., :3].copy()
    for i, (r, base, n, w, h, lit) in enumerate(charts):  # smooth each patch by itself, and carry its edge out so nothing bleeds in
        if pos[i] is None: continue
        px, py = pos[i]; T = A[py:py + h, px:px + w]; 
        if w > 2 and h > 2: E = np.pad(T, ((1, 1), (1, 1), (0, 0)), 'edge'); S = np.stack([E[1 + a:h + 1 + a, 1 + b:w + 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); M = np.median(S, 0); T = (M * 2 + S.mean(0)) / 3; A[py:py + h, px:px + w] = T
        A[py - 1, px:px + w] = A[py, px:px + w]; A[py + h, px:px + w] = A[py + h - 1, px:px + w]; A[py - 1:py + h + 1, px - 1] = A[py - 1:py + h + 1, px]; A[py - 1:py + h + 1, px + w] = A[py - 1:py + h + 1, px + w - 1]
    np.save(f'{WORK}/{id}-light.npy', A.astype(np.float16)); A[:4, :4] = RANGE
    im = Image.fromarray((np.clip(A / RANGE, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)[::-1]); used = min(size, 256 * math.ceil(used / 256)); im.save(f'{WORK}/{id}-light.png'); print('mean light', float(A[A > 0].mean()))
    write(id, sheet, rooms, LM, im, size)

def leaks(r):
    """Looks round from the middle of a room, all along it: every way you look there has to be something facing you, apart from windows and doorways.
    r.door lists the doorways that aren't at the ends: (middle, radius), r.eyes how far along you can go, r.mouth how wide the end doorways are"""
    from mathutils.bvhtree import BVHTree; from mathutils import Vector as Vec
    P = np.concatenate(r.P); T = BVHTree.FromPolygons(P.tolist(), [tuple(map(int, f)) for f in r.F]); q = random.Random(1); x0, x1 = P[:, 0].min(), P[:, 0].max(); bad = []; n = 9000; open_ = r.out + getattr(r, 'door', [])
    for i in range(n):
        e0, e1 = getattr(r, 'eyes', (x0, x1)); o = Vec((e0 + (e1 - e0) * (.02 + .96 * q.random()), q.uniform(-.3, .3), q.uniform(-.3, .3))); d = Vec((q.gauss(0, 1), q.gauss(0, 1), q.gauss(0, 1))).normalized(); p = o.copy(); last = None
        for _ in range(40):
            h, m, _, _ = T.ray_cast(p, d)
            if h is None or m.dot(d) < 0: break
            last = h; p = h + d * 1e-4
        if h is not None or last is None and abs(d.x) > .9: continue
        t = [((Vec(c) - o).dot(d), Vec(c), k) for c, k in open_]; e = last or o + d * 2
        if any((o + d * a - c).length < k * 1.5 for a, c, k in t if a > 0): continue
        ends = [(x - o.x) / d.x for x in (x0, x1) if d.x and (x - o.x) / d.x > 0]
        if ends and math.hypot(*(o + d * min(ends))[1:]) < getattr(r, 'mouth', .6): continue
        bad.append((round(e.x, 1), round(math.degrees(math.atan2(e.z, e.y)) / 20) * 20))
    from collections import Counter
    print(r.id, 'ways out that should be shut:', len(bad), 'of', n, Counter(bad).most_common(6))

def write(id, sheet, rooms, LM, light, size):
    os.makedirs(f'{SITE}/models/rooms', exist_ok=True); art = Image.open(f'{WORK}/{id}.png').convert('RGB')
    art.save(f'{SITE}/tex/rooms-{id}.webp', quality=84, method=6); art.resize((sheet.size // 2,) * 2, Image.LANCZOS).save(f'{SITE}/tex/rooms-{id}-lite.webp', quality=80, method=6); light.save(f'{SITE}/tex/rooms-{id}-light.webp', quality=82, method=6)
    head = []; body = b''
    def cols(A, bytes):  # each column as steps from the point before, all the low bytes first
        nonlocal body
        D = [np.diff(np.r_[0, A[:, c].astype(np.int64)]) & (2 ** (8 * bytes) - 1) for c in range(A.shape[1])]
        for b in range(bytes): body += b''.join(((d >> (8 * b)) & 255).astype(np.uint8).tobytes() for d in D)
    for r in rooms:
        P, U, C, F = np.concatenate(r.P), np.concatenate(r.uv), np.concatenate(r.col), np.array(r.F); two = np.array(r.two); F = np.r_[F[~two], F[two]]; lo = P.min(0); k = float((P.max(0) - lo).max())
        if r.limit: far = np.hypot(P[:, 1], P[:, 2]) - np.array([r.limit(x) for x in P[:, 0]]); i = far.argmax(); print(r.id, 'closest to the hull:', round(float(-far[i]), 3), 'm at', P[i].round(2)); assert far[i] <= .001, r.id + ' pokes out'
        cols(np.round((P - lo) / k * 65535), 2); cols(np.round(U * 65535), 2); cols(np.round(LM[r] * 65535), 2); cols(np.round(np.clip(C, 0, 1) * 255), 1); cols(F.reshape(-1, 1), 3)
        head.append(dict(id=r.id, v=len(P), t=len(F), one=int((~two).sum()), lo=[round(float(x), 5) for x in lo], s=round(k, 5))); print(r.id, len(P), 'points', len(F), 'triangles')
    h = json.dumps(dict(range=RANGE, rooms=head), separators=(',', ':')).encode(); raw = struct.pack('<I', len(h)) + h + body; out = f'{SITE}/models/rooms/{id}.bin.gz'; open(out, 'wb').write(gzip.compress(raw, 9, mtime=0)); print(out, os.path.getsize(out) // 1024, 'KB')

# ---------------------------------------------------------------- the outsides
TURN = {'fwd': np.eye(3), 'aft': np.diag([-1., 1, -1]), 'stbd': np.array([[0., 0, -1], [0, 1, 0], [1, 0, 0]]), 'port': np.array([[0., 0, 1], [0, 1, 0], [-1, 0, 0]]), 'zen': np.array([[0., -1, 0], [1, 0, 0], [0, 0, 1]]), 'nad': np.array([[0., 1, 0], [-1, 0, 0], [0, 0, 1]])}
def hulls(id, sheet, parts, reach=4):
    """parts: (shapes, where the module sits, which way it points), the same as in js/. Writes the format loadStation in js/station.js reads:
    each corner carries its own soft shade, worked out here with the whole station standing"""
    geo = []
    for r, at, way in parts:
        P, U, K, F = np.concatenate(r.P), np.concatenate(r.uv), np.c_[np.concatenate(r.look), np.concatenate(r.col)], np.array(r.F); A = P[F]; n = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); L = np.linalg.norm(n, axis=1, keepdims=True); f = n / L
        _, w = np.unique(np.round(P * 500).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(-1); near = [[] for _ in range(w.max() + 1)]  # corners that meet share their shading, unless the edge is sharp
        for i, t in enumerate(F):
            for v in t: near[w[v]].append(i)
        N = np.empty((len(F), 3, 3))
        for i, t in enumerate(F):
            for c, v in enumerate(t): q = near[w[v]]; q = [j for j in q if f[j].dot(f[i]) > .8]; N[i, c] = unit(n[q].sum(0))
        geo.append((r.id, P, U, K, F, N, P @ TURN[way].T + at))
    reset(); V = np.concatenate([g[6] for g in geo]); off = np.cumsum([0] + [len(g[1]) for g in geo]); FF = np.concatenate([g[4] + o for g, o in zip(geo, off)]); me = bpy.data.meshes.new('all'); me.from_pydata(V.tolist(), [], FF.tolist()); assert len(me.polygons) == len(FF); ob = bpy.data.objects.new('all', me); sc = bpy.context.scene; sc.collection.objects.link(ob)
    me.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); me.color_attributes.active_color_index = 0; me.materials.append(bpy.data.materials.new('m')); cycles(16 if QUICK else 128); world((1, 1, 1)); sc.world.light_settings.distance = reach; bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); ao = np.empty(len(V) * 4, np.float32); me.color_attributes['ao'].data.foreach_get('color', ao); AO = ao.reshape(-1, 4)[:, 0]; head = []; body = b''
    def cols(A, bytes):
        nonlocal body
        D = [np.diff(np.r_[0, A[:, c]]) & (2 ** (8 * bytes) - 1) for c in range(A.shape[1])]
        for b in range(bytes): body += b''.join(((d >> (8 * b)) & 255).astype(np.uint8).tobytes() for d in D)
    for (name, P, U, K, F, N, _), o in zip(geo, off):
        lo = P.min(0); k = float((P.max(0) - lo).max()); v = F.reshape(-1); q = np.c_[np.round((P[v] - lo) / k * 65535), np.round(N.reshape(-1, 3) * 127) + 128, np.round(U[v] * 65535), np.round(AO[o + v] * 255), np.round(K[v, :2] * 255), np.round(K[v, 2:] * 255)].clip(0, 65535).astype(np.int64)
        u, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); order = np.argsort(first); rank = np.empty(len(u), np.int64); rank[order] = np.arange(len(u)); u = u[order]; tri = rank[inv.reshape(-1)]
        cols(u[:, :3], 2); cols(u[:, 3:6], 1); cols(u[:, 6:8], 2); cols(u[:, 8:15], 1); cols(tri.reshape(-1, 1), 3); head.append(dict(id=name, v=len(u), t=len(F), tint=1, lo=[round(float(x), 5) for x in lo], s=round(k, 5))); print(name, len(u), 'points', len(F), 'triangles', P.min(0).round(2), P.max(0).round(2))
    os.makedirs(f'{SITE}/models/hulls', exist_ok=True); art = Image.open(f'{WORK}/{id}.png').convert('RGB'); art.save(f'{SITE}/tex/{id}.webp', quality=86, method=6); art.resize((sheet.size // 2,) * 2, Image.LANCZOS).save(f'{SITE}/tex/{id}-lite.webp', quality=82, method=6)
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); out = f'{SITE}/models/hulls/{id[5:]}.bin.gz'; open(out, 'wb').write(gzip.compress(len(h).to_bytes(4, 'little') + h + body, 9, mtime=0)); print(sum(x['t'] for x in head), 'triangles', out, os.path.getsize(out) // 1024, 'KB')

def run(id, sheet, rooms, **k):
    """rooms is a function, so the sheet can be packed first"""
    if 'leaks' in sys.argv: sheet.pack(); [leaks(r) for r in rooms()]; return
    if not {'rooms', 'files'} & set(sys.argv): sheet.render(f'{WORK}/{id}.png')
    else: sheet.pack()
    if 'tiles' not in sys.argv: bake(id, sheet, rooms(), **k)
def run_hull(id, sheet, parts):  # the same words on the command line: tiles, rooms (just the shapes), quick
    if not {'rooms', 'files'} & set(sys.argv): sheet.render(f'{WORK}/hull-{id}.png')
    else: sheet.pack()
    if 'tiles' not in sys.argv: hulls('hull-' + id, sheet, parts())
