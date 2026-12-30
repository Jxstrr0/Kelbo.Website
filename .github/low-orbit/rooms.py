# Makes low-orbit/tex/rooms-us.webp and rooms-ru.webp: every rack, wall, floor and bag front inside the ISS, modelled here and lit softly.
# Laid out from NASA's photos of the real rooms (nothing is copied from them). Surfaces are scans from ambientCG, all CC0 1.0:
# Fabric036, Fabric061, Metal009, Fingerprints002 and Scratches003 (https://ambientcg.com), 1K JPG, each unzipped in a folder of its name.
#   python -I rooms.py TEXDIR OUTDIR [us|ru|us:express ...]   needs bpy and pillow. Renders one picture per cell, then packs what is there.
# A cell is 1 m along the module by 2 m across it, 512 by 1024 pixels. Cell 0 is eight small tiles for loose things. modules.js lists them in KIT.
import bpy, bmesh, sys, math, os, random
from mathutils import Vector, noise
from PIL import Image
TEX, OUT = sys.argv[1], sys.argv[2]; want = sys.argv[3:]; os.makedirs(OUT, exist_ok=True)
D, C = bpy.data, bpy.context; R = random.Random(1); PX = 512

def rgb(h, k=1): return tuple((lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) * k for i in (1, 3, 5)) + (1,)
MAT = {}
def mat(kind, c, glow=0):
    key = (kind, c, glow)
    if key in MAT: return MAT[key]
    m = D.materials.new('m'); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = rgb(c); MAT[key] = m
    if glow: b.inputs['Emission Color'].default_value = rgb(c); b.inputs['Emission Strength'].default_value = glow; return m
    def scan(name, part, size):
        t = N.new('ShaderNodeTexImage'); t.image = D.images.load(f'{TEX}/{name}/{name}_1K-JPG_{part}.jpg', check_existing=True); t.image.colorspace_settings.name = 'Non-Color'; t.projection = 'BOX'; t.projection_blend = .3
        g, v = N.new('ShaderNodeNewGeometry'), N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; v.inputs['Scale'].default_value = 1 / size; L.new(g.outputs['Position'], v.inputs[0]); L.new(v.outputs[0], t.inputs[0]); return t.outputs[0]
    def tint(src, lo, hi):  # the scan's light and dark, as a gentle change in the colour
        r, x = N.new('ShaderNodeMapRange'), N.new('ShaderNodeVectorMath'); x.operation = 'SCALE'; r.inputs[3].default_value, r.inputs[4].default_value = lo, hi; x.inputs[0].default_value = rgb(c)[:3]; L.new(src, r.inputs[0]); L.new(r.outputs[0], x.inputs['Scale']); L.new(x.outputs[0], b.inputs['Base Color'])
    def bump(src, k, d): q = N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = k; q.inputs['Distance'].default_value = d; L.new(src, q.inputs['Height']); L.new(q.outputs[0], b.inputs['Normal'])
    rough = {'paint': .42, 'metal': .36, 'cloth': .9, 'canvas': .9, 'plastic': .38}[kind]; b.inputs['Roughness'].default_value = rough
    if kind == 'metal': b.inputs['Metallic'].default_value = .8; tint(scan('Metal009', 'Roughness', .5), 1.15, .7); bump(scan('Metal009', 'Displacement', .5), .15, .001)
    if kind == 'paint': tint(scan('Fingerprints002', 'Opacity', 1.3), 1, .86); bump(scan('Scratches003', 'Opacity', .9), .12, .0006)
    if kind == 'cloth': tint(scan('Fabric061', 'Displacement', .22), .72, 1.12); bump(scan('Fabric061', 'Displacement', .22), .5, .002)
    if kind == 'canvas': tint(scan('Fabric036', 'Displacement', .4), .84, 1.08); bump(scan('Fabric036', 'Displacement', .4), .5, .002)
    return m
P = lambda c: mat('paint', c); M = lambda c='#b9bec2': mat('metal', c); K = lambda c='#1d1f22': mat('plastic', c); W = lambda c: mat('cloth', c); A = lambda c: mat('canvas', c); G = lambda c, k=1.0: mat('glow', c, k)

def put(me, m, smooth=False):
    o = D.objects.new('o', me); C.scene.collection.objects.link(o); me.materials.append(m)
    if smooth and hasattr(me, 'polygons'):
        for f in me.polygons: f.use_smooth = True
    return o
def box(x, y, w, h, d, m, z=0, bev=.004, turn=0):  # x y is the bottom left corner, z what it stands on, d how far it sticks out
    b = bmesh.new(); bmesh.ops.create_cube(b, size=1); bmesh.ops.scale(b, vec=(w, h, d), verts=b.verts); bev = min(bev, w * .45, h * .45, d * .45)
    if bev > 0: bmesh.ops.bevel(b, geom=b.edges[:], offset=bev, segments=2, affect='EDGES', profile=.6)
    me = D.meshes.new('b'); b.to_mesh(me); b.free(); o = put(me, m); o.location = (x + w / 2, y + h / 2, z + d / 2); o.rotation_euler.z = turn; return o
def cyl(x, y, r, d, m, z=0, r2=None, n=28):
    b = bmesh.new(); bmesh.ops.create_cone(b, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=d); top = [e for e in b.edges if all(v.co.z > 0 for v in e.verts)]; bmesh.ops.bevel(b, geom=top, offset=min(.003, r * .2, d * .3), segments=2, affect='EDGES')
    me = D.meshes.new('c'); b.to_mesh(me); b.free(); o = put(me, m); o.location = (x, y, z + d / 2); return o
def ring(x, y, r, t, m, z=0):
    n, q = 40, 10; vs = [(x + (r + t * math.cos(j / q * math.tau)) * math.cos(i / n * math.tau), y + (r + t * math.cos(j / q * math.tau)) * math.sin(i / n * math.tau), z + t * math.sin(j / q * math.tau)) for i in range(n) for j in range(q)]
    me = D.meshes.new('t'); me.from_pydata(vs, [], [(i * q + j, (i + 1) % n * q + j, (i + 1) % n * q + (j + 1) % q, i * q + (j + 1) % q) for i in range(n) for j in range(q)]); return put(me, m, True)
def cable(pts, r, m):
    cu = D.curves.new('k', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; cu.resolution_u = 8; s = cu.splines.new('BEZIER'); s.bezier_points.add(len(pts) - 1)
    for p, q in zip(s.bezier_points, pts): p.co = q; p.handle_left_type = p.handle_right_type = 'AUTO'
    return put(cu, m)
def field(x, y, w, h, f, m, n=40):  # a soft sheet: f(u, v) from -1 to 1 gives its height
    a, b = n, max(8, int(n * h / w)); b = min(b, 120); vs = []
    for j in range(b + 1):
        for i in range(a + 1): u, v = i / a * 2 - 1, j / b * 2 - 1; vs.append((x + (u + 1) / 2 * w, y + (v + 1) / 2 * h, f(u, v)))
    me = D.meshes.new('f'); me.from_pydata(vs, [], [(j * (a + 1) + i, j * (a + 1) + i + 1, (j + 1) * (a + 1) + i + 1, (j + 1) * (a + 1) + i) for j in range(b) for i in range(a)]); return put(me, m, True)
def crease(x, y, s=1, seed=0):  # folds in cloth
    n = lambda k, o: noise.noise(Vector((x * k * s + o, y * k * s - o, seed * 3.7 + o))); return (1 - abs(n(5, 1)) * 2) * .6 + n(11, 4) * .35 + n(24, 9) * .12
def text(s, x, y, size, m=None, z=.001, turn=0, mid=True):
    cu = D.curves.new('w', 'FONT'); cu.body = s; cu.size = size; cu.extrude = .0004; cu.align_x = 'CENTER' if mid else 'LEFT'; cu.align_y = 'CENTER'; o = put(cu, m or K('#22252a')); o.location = (x, y, z); o.rotation_euler.z = turn; return o

# ---- parts a rack is made of ----
def screw(x, y, z=0, m=None): cyl(x, y, .0065, .003, m or M('#8d9296'), z, n=12); box(x - .005, y - .0008, .01, .0016, .001, K(), z + .003, 0, R.uniform(0, 3))
def screws(x, y, w, h, z, e=.02):
    for a in (x + e, x + w - e):
        for b in (y + e, y + h - e): screw(a, b, z)
def note(x, y, w, h, z=0, c='#f4f3ee', turn=0):  # paper with print too small to read
    box(x, y, w, h, .0015, P(c), z, 0, turn); n = max(2, int(h / .013))
    if not turn:
        for i in range(n):
            if R.random() < .85: box(x + w * .1, y + h * (.1 + .8 * i / n), w * R.uniform(.35, .8), .0035, .0004, K('#5a5f66'), z + .0015, 0)
def tag(x, y, s, z=0, w=None, c='#f2f2ee', ink=None, size=.024): w = w or len(s) * size * .62 + .02; box(x - w / 2, y - size * .75, w, size * 1.5, .0015, P(c), z, 0); text(s, x, y, size, ink, z + .0017)
def rail(x0, y0, x1, y1, z=0, c='#2a6fc0', r=.014, off=.05):  # a handrail on its two posts
    for x, y in ((x0, y0), (x1, y1)): box(x - .022, y - .022, .044, .044, off - .01, M('#9aa0a5'), z, .006)
    cable([(x0, y0, z + off), ((x0 + x1) / 2, (y0 + y1) / 2, z + off), (x1, y1, z + off)], r, mat('metal', c))
def strap(x0, y0, x1, y1, z, w=.024, c='#2c2f34'):
    dx, dy = x1 - x0, y1 - y0; L = math.hypot(dx, dy); box((x0 + x1) / 2 - L / 2, (y0 + y1) / 2 - w / 2, L, w, .004, W(c), z, .001, math.atan2(dy, dx))
def grille(x, y, w, h, z=0, up=False, c='#c6cacb', step=.018):
    box(x, y, w, h, .002, K('#15171a'), z, 0); n = int((w if up else h) / step)
    for i in range(n): box(*((x + (i + .25) * step, y, step * .5, h) if up else (x, y + (i + .25) * step, w, step * .5)), .007, M(c), z, .001)
    for q in ((x - .008, y - .008, w + .016, .01), (x - .008, y + h - .002, w + .016, .01), (x - .008, y, .01, h), (x + w - .002, y, .01, h)): box(*q, .01, P(c), z, .002)
def plug(x, y, z, c='#a8adb0'): cyl(x, y, .02, .012, M(c), z); cyl(x, y, .015, .035, K('#3a3d42'), z + .01)
def wire(a, b, m, r=.006, sag=.12, z=.05, clip=0):
    n = 5; pts = []
    for i in range(n + 1): t = i / n; s = math.sin(t * math.pi); pts.append((a[0] + (b[0] - a[0]) * t + s * R.uniform(-.06, .06), a[1] + (b[1] - a[1]) * t - s * sag, z + s * R.uniform(.0, .04)))
    cable(pts, r, m)
CABLE = ['#e9e8e2', '#e9e8e2', '#d8d8d2', '#3b6fb8', '#2b2d31', '#c9c9c4', '#cf4a34']
def tangle(x, y, w, h, n, z=.04, cols=CABLE, r=(.004, .008)):
    for _ in range(n): wire((x + R.random() * w, y + R.random() * h), (x + R.random() * w, y + R.random() * h), K(R.choice(cols)), R.uniform(*r), R.uniform(-.05, .2), z)
def knob(x, y, r=.017, z=0, c='#24262a'): cyl(x, y, r * 1.5, .003, P('#d9dbda'), z); cyl(x, y, r, .02, K(c), z + .003, r * .85); box(x - .0015, y, .003, r * .9, .002, P('#ffffff'), z + .023, 0, 0)
def dial(x, y, r=.045, z=0): ring(x, y, r, .006, M('#6d7276'), z + .006); cyl(x, y, r, .004, P('#f5f3ea'), z); [box(x + math.cos(t) * r * .78 - .001, y + math.sin(t) * r * .78 - .004, .002, .008, .001, K(), z + .004, 0, t - 1.57) for t in [a * .5 - .6 for a in range(9)]]; box(x - .002, y - .002, r * .7, .004, .002, K('#b3261c'), z + .006, 0, R.uniform(.4, 2)).location = (x + .008, y + .012, z + .007)
def led(x, y, c='#58e07a', z=0): cyl(x, y, .0055, .004, G(c, 2.2), z, n=12)
def toggles(x, y, n, z=0, gap=.034):
    for i in range(n): cyl(x + i * gap, y, .009, .004, M(), z, n=14); cyl(x + i * gap, y + R.choice((-.005, .005)), .0038, .016, M('#d8dcde'), z + .004, n=10)
def screen(x, y, w, h, z=0, kind=0):
    box(x - .014, y - .014, w + .028, h + .028, .012, K('#17191c'), z); bg = ['#123a63', '#0d2733', '#d9e6ee'][kind % 3]; box(x, y, w, h, .001, G(bg, .75), z + .012, 0); ink = ['#9fe4ff', '#69e6a0', '#2b5f94'][kind % 3]
    for i in range(int(h / .022)): box(x + w * .07, y + h - .02 - i * .022, w * R.uniform(.15, .5), .006, .0006, G(ink, .8), z + .013, 0)
    cable([(x + w * (.62 + .33 * i / 9), y + h * (.5 + .3 * math.sin(i * 1.1 + kind)), z + .014) for i in range(10)], .0018, G('#ffd36a' if kind != 2 else '#c4472c', 1.1))
def laptop(x, y, w=.34, z=.02, kind=0): box(x - .012, y - .004, w + .024, w * .66, .02, K('#26282c'), z, .008); screen(x + .012, y + .016, w - .024, w * .58, z + .01, kind); box(x - .012, y - w * .3, w + .024, w * .3, .055, K('#2b2d31'), z, .006); [box(x + .01 + i * (w - .02) / 12, y - w * .27 + j * .022, (w - .02) / 14, .017, .004, K('#3e4147'), z + .055, .002) for i in range(12) for j in range(4)]
def bag(x, y, w, h, d, m, straps=2, c='#8a8d90', label=True, seed=None):  # a stuffed soft bag
    s = R.random() * 50 if seed is None else seed; f = lambda u, v: d * ((1 - abs(u) ** 5) * (1 - abs(v) ** 5)) ** .45 + (crease(x + u * w / 2, y + v * h / 2, 1.3, s) * .013 + crease(x + u * w / 2, y + v * h / 2, .5, s + 9) * .012) * min(1, d / .06) * (1 - max(abs(u), abs(v)) ** 6)
    field(x, y, w, h, f, m, 56)
    for i in range(straps):
        t = (i + .5) / straps * 2 - 1
        cable([(x + (t + 1) / 2 * w, y + (q / 14) * h, f(t, q / 14 * 1.96 - .98) + .001) for q in range(15)], .004, W(c)); o = C.scene.collection.objects[-1]; o.scale.x = 1
        for k in (-1, 1): cable([(x + (t + 1) / 2 * w + k * .008, y + (q / 14) * h, f(t, q / 14 * 1.96 - .98) + .0015) for q in range(15)], .0045, W(c))
        box(x + (t + 1) / 2 * w - .018, y + h * .62, .036, .03, .01, K('#3a3d42'), f(t, .24) - .002, .003)
    if label: note(x + w * .36, y + h * .16, min(.12, w * .3), min(.075, h * .24), f(-.05, -.5) + .004)
def cover(x, y, w, h, m, seed=0, z=.03, amp=.012, pins=True):  # a cloth panel held flat by its fasteners
    def f(u, v): e = min(1 - abs(u), 1 - abs(v)); return z * min(1, e * 14) ** .5 + amp * crease(x + u * w / 2, y + v * h / 2, .55, seed) * min(1, e * 4) + .004 * crease(x + u * w / 2, y + v * h / 2, 1.6, seed + 5)
    field(x, y, w, h, f, m, 80)
    if pins:
        for i in range(4):
            for q in (.03, w - .03): cyl(x + q, y + h * (i + .5) / 4, .012, .006, M('#8f9599'), z + .004, n=16)
def plate(x, y, w, h, m, d=.02, z=0, bolts=True):
    box(x, y, w, h, d, m, z, .004); bolts and screws(x, y, w, h, z + d)
def back(c='#2a2c2f'): box(-.2, -.2, 1.4, 2.4, .1, P(c), -.1, 0)
def frame(c='#cfd3d4'):  # the rack's own posts and the holes along them
    for x in (0, .965): box(x, 0, .035, 2, .03, P(c), 0, .003); [cyl(x + .0175, .05 + i * .1, .006, .001, K(), .03, n=12) for i in range(20)]

# ---- the American, European and Japanese side ----
def express():
    back(); frame(); g = ['#d9dcdb', '#c9cdcd', '#e6e6e1']
    for j in range(4):
        for i in range(2):
            x, y = .045 + i * .458, .56 + j * .36
            if (i, j) == (1, 2): plate(x, y, .45, .352, P('#8c9296'), .03); grille(x + .03, y + .05, .16, .25, .03); [knob(x + .25 + k * .06, y + .28, .015, .03) for k in range(3)]; dial(x + .3, y + .14, .05, .03); led(x + .4, y + .2, z=.03); plug(x + .4, y + .07, .03); continue
            if (i, j) == (0, 1): plate(x, y, .45, .352, P('#2f5d9c'), .035); [plug(x + .06 + k * .075, y + .07, .035) for k in range(5)]; toggles(x + .05, y + .16, 6, .035); screen(x + .28, y + .17, .13, .11, .035, 1); tag(x + .14, y + .28, 'PAYLOAD 4', .035); continue
            box(x, y, .45, .352, .03, P(R.choice(g)), 0, .008); box(x + .03, y + .03, .39, .292, .006, P(R.choice(g)), .03, .01); [box(x + .06 + q * .27, y + .165, .06, .024, .014, M('#7f858a'), .036, .005) for q in (0, 1)]; [cyl(x + .09 + q * .27, y + .177, .014, .01, K(), .05) for q in (0, 1)]; note(x + .16, y + .22, .13, .06, .036)
            if R.random() < .6: box(x + .05, y + .06, .09, .09, .003, W('#e8e6de'), .036, .001)
    plate(.045, .3, .91, .25, P('#b6bbbd'), .03); toggles(.09, .47, 9, .03); [knob(.1 + k * .075, .39, .017, .03) for k in range(5)]; screen(.55, .35, .2, .14, .03, 0); [led(.8 + k * .03, .48, c, .03) for k, c in enumerate(('#58e07a', '#58e07a', '#ffb648', '#58e07a'))]; [plug(.8 + k * .055, .37, .03) for k in range(3)]
    grille(.06, .04, .88, .22, .01); wire((.4, .84), (.8, .37), K('#e9e8e2'), .008, .16, .07); wire((.33, .84), (.91, .37), K('#3b6fb8'), .006, .1, .08); wire((.855, .37), (.94, 1.4), K('#e9e8e2'), .007, -.05, .07); tag(.5, 1.985 - .02, 'EXPRESS RACK 2', .06, size=.024); strap(.02, 1.28, .98, 1.3, .055, .022, '#2f64ad')
def fabric():
    back('#3a3c3e'); cover(.01, .01, .98, 1.98, A('#ecebe5'), 3, .03, .02)
    for y in (.5, 1.02, 1.5): strap(0, y, 1, y + .008, .055, .03, '#d9d7cf'); box(.46, y - .018, .05, .044, .012, K('#4a4d52'), .056, .004)
    rail(.16, .72, .16, 1.32, .05); note(.62, 1.62, .19, .13, .062); note(.3, 1.66, .1, .13, .062, '#f7f0c8'); tag(.55, 1.88, 'LAB1 P3', .06, size=.034); box(.68, 1.14, .16, .11, .004, W('#c9c5b8'), .055, .001); box(.55, .3, .2, .13, .004, W('#e3e1d8'), .06, .001)
def avionics():
    back(); frame('#b9bdbf'); s = ['#c3c6c4', '#aeb3b3', '#d4d5d0', '#a59f90']; y = .03
    for j, h in enumerate((.3, .24, .4, .28, .34, .34)):
        c = s[(j * 3 + 1) % 4]; plate(.045, y, .91, h - .012, P(c), .028); zz = .028
        if j == 0: grille(.09, y + .05, .5, .18, zz, True); [plug(.68 + k % 3 * .085, y + .08 + k // 3 * .09, zz) for k in range(6)]
        if j == 1: [dial(.13 + k * .13, y + .115, .048, zz) for k in range(4)]; toggles(.66, y + .15, 7, zz); toggles(.66, y + .08, 7, zz)
        if j == 2: [plug(.12 + k % 6 * .075, y + .09 + k // 6 * .1, zz, '#8f9498') for k in range(18)]; plate(.6, y + .05, .31, .29, P('#5b6064'), .02, zz); [knob(.67 + k * .085, y + .27, .02, zz + .02) for k in range(3)]; screen(.64, y + .09, .22, .11, zz + .02, 1)
        if j == 3: box(.1, y + .05, .34, .17, .03, M('#8a8f93'), zz, .01); [box(.12 + k * .03, y + .07, .012, .13, .006, K(), zz + .03, .002) for k in range(10)]; [box(q, y + .03, .02, .21, .035, M('#c9cdd0'), zz, .006) for q in (.5, .88)]; note(.58, y + .12, .22, .1, zz); [led(.6 + k * .03, y + .07, z=zz) for k in range(6)]
        if j == 4: [knob(.13 + k % 5 * .08, y + .1 + k // 5 * .12, .022, zz) for k in range(10)]; dial(.66, y + .165, .085, zz); ring(.84, y + .165, .05, .012, M('#777c80'), zz + .01); cyl(.84, y + .165, .045, .01, K('#0f1113'), zz)
        if j == 5: screen(.1, y + .07, .3, .2, zz, 0); [box(.48 + k % 6 * .052, y + .07 + k // 6 * .055, .04, .04, .01, P(R.choice(['#e8e6da', '#e8e6da', '#d7b13f', '#c4472c', '#7da36a'])), zz, .004) for k in range(18)]; tag(.65, y + .285, 'AVIONICS 1', zz, size=.022)
        y += h
    for a, b in (((.12, .67), (.7, .13)), ((.27, .77), (.93, .2)), ((.2, .87), (.68, 1.1)), ((.49, .67), (.85, .22)), ((.34, .77), (.77, .13))): wire(a, b, K(R.choice(CABLE)), .008, .1, .07)
def work():
    back('#33363a'); cover(.01, 1.36, .98, .63, A('#eceae3'), 8, .03, .014); plate(.02, .02, .96, .46, P('#dcdedc'), .03); grille(.08, .08, .3, .32, .03, True); [plug(.5 + k * .08, .12, .03) for k in range(5)]; toggles(.5, .24, 8, .03); tag(.68, .4, 'UOP 4', .031, size=.03)
    plate(.02, .5, .96, .84, P('#c9cdce'), .02); box(.06, .82, .88, .05, .1, M('#a4a9ad'), .02, .008); laptop(.09, .96, .38, .06, 0); laptop(.55, .98, .34, .05, 2); note(.1, .57, .15, .2, .022); note(.28, .6, .14, .17, .022, '#fbf3c4'); note(.76, .56, .16, .21, .022); box(.5, .56, .18, .17, .05, K('#24262a'), .02, .01); [led(.53 + k * .03, .7, z=.07) for k in range(4)]
    wire((.5, .12), (.2, .98), K('#e9e8e2'), .007, .1, .08); wire((.58, .12), (.72, 1), K('#e9e8e2'), .007, .08, .08); wire((.66, .12), (.98, .9), K('#3b6fb8'), .007, .12, .07); rail(.1, 1.5, .1, 1.92, .04); rail(.35, 1.72, .9, 1.72, .04); note(.5, 1.5, .2, .13, .06); box(.75, 1.48, .16, .12, .05, W('#2f5d9c'), .04, .01); tag(.62, 1.86, 'LAB1 S5', .055, size=.03)
def freezer():
    back(); frame('#dfe2e2'); plate(.045, 1.72, .91, .27, P('#e4e5e2'), .03); screen(.1, 1.78, .2, .13, .03, 1); [led(.36 + k * .035, 1.9, c, .03) for k, c in enumerate(['#58e07a'] * 4)]; [knob(.37 + k * .07, 1.82, .018, .03) for k in range(3)]; tag(.76, 1.88, '-80 C', .03, size=.045); note(.64, 1.76, .24, .07, .03)
    for i in range(2):
        for j in range(2):
            x, y = .05 + i * .455, .5 + j * .61; box(x, y, .445, .6, .04, P('#eceeec'), 0, .02); box(x + .035, y + .035, .375, .53, .012, P('#dfe2e2'), .04, .02); cyl(x + .2225, y + .3, .15, .02, M('#c9ced1'), .05); ring(x + .2225, y + .3, .15, .01, M('#8f959a'), .07); cyl(x + .2225, y + .3, .05, .035, P('#2f64ad'), .07); box(x + .11, y + .285, .225, .03, .025, M('#aeb4b8'), .1, .01); tag(x + .2225, y + .515, f'DEWAR {i * 2 + 2 - j}', .052, size=.026); [box(x + .02 + q * .37, y + .27, .035, .06, .03, M('#80868b'), .045, .008) for q in (0, 1)]
    plate(.045, .25, .91, .24, P('#c5c9ca'), .03); [plug(.12 + k * .08, .32, .03) for k in range(6)]; toggles(.12, .42, 8, .03); note(.7, .31, .2, .11, .03); grille(.06, .03, .88, .19, .01); wire((.12, .32), (.9, .6), K('#e9e8e2'), .008, .1, .07); wire((.28, .32), (.5, .9), K('#3b6fb8'), .006, .05, .08)
def nets():
    back('#6f7376'); y = .02
    for j, h in enumerate((.47, .5, .46, .5)):
        x = .015; ws = [(.5, .45), (.3, .34, .3), (.62, .33), (.46, .49)][j]
        for w in ws: bag(x, y, w, h, .11 + R.random() * .04, R.choice([W('#e9e7e0'), W('#dedcd4'), W('#e9e7e0'), W('#c9b48b'), W('#6d7f9c')]), R.choice((1, 2, 2)), R.choice(['#7d8084', '#c9c5b8', '#2f64ad'])); x += w + .012
        y += h + .012
    for i in range(7): cable([(i / 6, q / 12 * 2, .15 + .02 * math.sin(q * 1.6 + i)) for q in range(13)], .0045, W('#3b5f96'))
    for j in range(13): cable([(q / 8, .06 + j * .157, .15 + .02 * math.sin(q * 1.2 + j)) for q in range(9)], .0045, W('#3b5f96'))
def ceiling():
    back(); [cover(.01, y, .98, .39, A('#e9e8e1'), 5 + y, .02, .008) for y in (.01, 1.6)]; plate(.01, .41, .98, 1.18, P('#dcdedb'), .02); grille(.1, .82, .8, .36, .02, True, '#d3d6d5', .024)
    for y in (.5, 1.38): box(.06, y, .88, .12, .05, P('#e9eae6'), .02, .012); box(.09, y + .025, .82, .07, .012, G('#fff9ea', 1.25), .068, .01)
    for y in (.1, 1.7): rail(.2, y + .1, .8, y + .1, .03)
    note(.07, 1.24, .13, .08, .021); tag(.6, 1.27, 'LAB1 O4', .02, size=.03); tag(.32, .74, 'AIR RETURN', .02, size=.02); tangle(.02, .2, .96, .2, 4, .05); tangle(.0, 1.5, 1, .15, 3, .06); [screw(x, y, .02) for x in (.04, .96) for y in (.7, 1, 1.3)]
def floor():
    back('#202225')
    for y, h in ((.02, .44), (.48, .5), (1.0, .5), (1.52, .46)): plate(.01, y, .98, h, P('#e4e4de'), .02); box(.03, y + .02, .94, h - .04, .002, P('#dbdbd4'), .02, .001); [cyl(x, y + h / 2, .018, .004, M('#7d8388'), .021) for x in (.08, .92)]
    for y in (.47, .99, 1.51): box(0, y - .022, 1, .044, .012, P('#2a62ad'), .015, .003); [cyl(.025 + k * .05, y, .009, .002, K('#101215'), .027, n=14) for k in range(20)]
    rail(.22, 1.24, .78, 1.24, .02); [cable([(x, .66, .03), (x + .03, .74, .09), (x + .11, .74, .09), (x + .14, .66, .03)], .012, W('#2f64ad')) for x in (.25, .58)]; box(.22, .63, .52, .035, .012, M(), .02, .004); note(.7, 1.68, .17, .1, .023); note(.14, .12, .12, .09, .023); tag(.32, 1.72, 'DECK', .022, size=.05); tag(.6, .3, 'LAB1 D3', .022, size=.03); box(.1, 1.08, .15, .1, .003, W('#e9e6da'), .022, 0); wire((0, .3), (1, .22), K('#e9e8e2'), .009, .05, .04)
def soft():
    back('#4a4d50'); c = ['#ece9e1', '#e5e2d9', '#efede6']
    for j in range(5):
        for i in range(2): x, y = .015 + i * .49, .015 + j * .395; bag(x, y, .48, .38, .085, W(R.choice(c)), 2, '#b9b19c', True, i * 3 + j * 7)
    for i in range(2): strap(.25 + i * .49, 0, .255 + i * .49, 2, .115, .028, '#2f64ad'); [box(.232 + i * .49, .3 + j * .55, .04, .05, .012, M('#7f858a'), .117, .003) for j in range(3)]
    tag(.25, 1.86, 'FOOD', .125, size=.04); tag(.74, .66, 'CLOTHES', .125, size=.034); tag(.74, 1.45, 'M03 HYG', .125, size=.03)
def water():
    back(); frame('#c2c5c4'); plate(.045, 1.42, .91, .57, P('#cfd1cd'), .025); [(cyl(.17 + k * .2, 1.7, .08, .09, M('#aab0b4'), .025), ring(.17 + k * .2, 1.7, .08, .008, M('#777d82'), .11), cyl(.17 + k * .2, 1.7, .025, .03, K('#2f64ad'), .11)) for k in range(3)]; screen(.73, 1.75, .18, .12, .025, 1); note(.73, 1.55, .17, .13, .025); [led(.75 + k * .03, 1.93, c, .025) for k, c in enumerate(('#58e07a', '#ffb648', '#58e07a'))]
    plate(.045, .78, .91, .63, P('#a8a294'), .02); box(.1, .86, .4, .3, .1, M('#b7bcbf'), .02, .02); [box(.13 + k * .055, .89, .02, .24, .012, M('#83898d'), .12, .004) for k in range(6)]; [plug(.6 + k % 4 * .085, .88 + k // 4 * .1, .02) for k in range(8)]; dial(.62, 1.22, .055, .02); dial(.77, 1.22, .055, .02); [knob(.17 + k * .09, 1.28, .022, .02, '#8f2f22') for k in range(4)]
    plate(.045, .3, .91, .47, P('#dfe0db'), .025); bag(.09, .35, .3, .36, .07, W('#d2b98a'), 1, '#4a4d52'); box(.45, .38, .22, .28, .08, P('#e9e9e4'), .025, .02); cyl(.56, .55, .07, .03, G('#7fb8d8', .5), .1); ring(.56, .55, .07, .012, M(), .12); grille(.73, .37, .18, .3, .025, True); grille(.06, .04, .88, .22, .01)
    for a, b, c, r in (((.17, 1.65), (.65, .9), '#d9d8d0', .016), ((.37, 1.65), (.3, 1.1), '#b7bcbf', .02), ((.57, 1.65), (.88, .96), '#2f64ad', .012), ((.6, .88), (.55, .5), '#d9d8d0', .013), ((.85, .88), (.95, .3), '#e0b23a', .009)): wire(a, b, K(c), r, .08, .1)
    tag(.4, 1.93, 'WATER RECOVERY 1', .026, size=.03); tag(.84, 1.355, 'NOT DRINKABLE', .05, size=.024, c='#e9c33f')
def jem():
    back('#33363a')
    for x, y, w, h in ((.01, 1.35, .98, .64), (.01, .7, .485, .64), (.505, .7, .485, .64), (.01, .35, .98, .34), (.01, .01, .98, .33)): box(x, y, w, h, .025, P('#f1f2f0'), 0, .01); [(box(a - .018, b - .011, .036, .022, .008, M('#969ca0'), .025, .003)) for a in (x + .05, x + w - .05) for b in (y + .05, y + h - .05)]
    cover(.06, 1.41, .88, .52, A('#f4f3ee'), 2, .03, .008); [cyl(.12 + k * .19, q, .009, .006, K('#34373b'), .056, n=14) for k in range(5) for q in (1.44, 1.9)]; rail(.25, .8, .25, 1.24, .025, off=.055); box(.24, .98, .03, .1, .012, W('#17191c'), .09, .003); screen(.6, 1.02, .28, .2, .025, 0); [knob(.62 + k * .08, .86, .018, .025) for k in range(4)]; [led(.62 + k * .03, .95, z=.025) for k in range(8)]
    grille(.1, .42, .36, .2, .025); [plug(.58 + k * .085, .53, .025) for k in range(4)]; note(.72, 1.27, .16, .05, .026); tag(.2, .22, 'JPM1 A2', .026, size=.034); note(.6, .1, .2, .12, .026); box(.4, .11, .12, .1, .003, W('#e9e6da'), .026, 0); strap(.02, 1.38, .98, 1.37, .058, .02, '#1f2226'); wire((.6, .53), (.92, .7), K('#e9e8e2'), .008, .08, .06)
def sleep():
    back('#3a3c3e'); cover(.01, .01, .29, 1.98, W('#d9d3c3'), 4, .04, .01); cover(.7, .01, .29, 1.98, W('#d9d3c3'), 6, .04, .01); box(.3, .03, .4, 1.94, .01, K('#111316'), 0, 0); box(.33, .06, .34, 1.1, .02, A('#c7d3e2'), .005, .01); bag(.35, .3, .3, 1.35, .07, W('#4f6e9d'), 0, label=False); box(.38, 1.42, .24, .2, .05, A('#f1efe8'), .02, .02); laptop(.4, 1.72, .2, .03, 0); box(.35, 1.9, .3, .04, .02, G('#ffe9bd', 1.4), .02, .004)
    for x in (.295, .69): box(x, .02, .02, 1.96, .07, M('#a5abb0'), 0, .005)
    [note(x, y, .1, .13, .056, c) for x, y, c in ((.08, 1.5, '#7aa2c4'), (.09, 1.2, '#d6c08c'), (.82, 1.42, '#9fb77d'), (.8, 1.7, '#e9e3d0'), (.83, 1.05, '#c78d72'))]; grille(.08, .12, .16, .22, .05); grille(.77, .12, .16, .22, .05); rail(.85, .5, .85, .92, .05); tag(.15, 1.8, 'CREW 3', .056, size=.036)
def science():
    back(); frame('#9fa4a7'); plate(.045, 1.3, .91, .69, P('#8f9594'), .03); box(.1, 1.38, .56, .5, .05, M('#a7acaf'), .03, .02); box(.14, 1.42, .48, .42, .004, G('#ffb7e3', .95), .08, 0); [(cable([(.17 + k * .075, 1.43, .09), (.17 + k * .075 + R.uniform(-.03, .03), 1.5 + R.random() * .1, .11)], .004, K('#3f8f3f')), [cyl(.17 + k * .075 + R.uniform(-.04, .04), 1.52 + R.random() * .16, R.uniform(.014, .03), .006, G('#4fae4a', .55), .1 + R.random() * .02, n=9) for _ in range(6)]) for k in range(6)]
    [knob(.73 + k % 3 * .08, 1.82 - k // 3 * .1, .02, .03) for k in range(6)]; screen(.71, 1.42, .2, .16, .03, 1); tag(.38, 1.93, 'PLANT GROWTH', .03, size=.026)
    plate(.045, .72, .91, .57, P('#d3d5d2'), .03); [(ring(x, 1.0, .11, .018, M('#8a9094'), .04), cyl(x, 1.0, .1, .01, K('#16181b'), .03), cyl(x, 1.0, .06, .06, W('#3d434b'), .03, .04)) for x in (.24, .56)]; box(.1, 1.17, .6, .09, .01, G('#bfe3ef', .6), .03, .01); toggles(.76, 1.2, 5, .03); [plug(.76 + k % 2 * .1, .82 + k // 2 * .1, .03) for k in range(6)]; tag(.4, .82, 'GLOVEBOX', .031, size=.034)
    plate(.045, .27, .91, .44, P('#c0b9a8'), .03); [box(.09 + k * .28, .32, .26, .33, .025, P('#e2e2dc'), .03, .008) for k in range(3)]; [box(.16 + k * .28, .47, .12, .025, .02, M('#6f757a'), .055, .006) for k in range(3)]; [note(.13 + k * .28, .55, .16, .06, .056) for k in range(3)]; grille(.06, .03, .88, .2, .01); wire((.76, .82), (.95, .3), K('#e9e8e2'), .007, .1, .07)
def beams_us():  # four strips, each half a metre of the angled corner between a wall and the ceiling or floor
    back('#2a2d31'); box(0, 1.51, 1, .48, .02, P('#dfe1de'), 0, .004); box(.05, 1.64, .9, .22, .06, P('#eeeeea'), .02, .02); box(.09, 1.69, .82, .12, .02, G('#fffaf0', 1.4), .075, .01); [grille(x, 1.54, .3, .07, .02, True) for x in (.08, .6)]; tag(.5, 1.93, 'LAB1 PO2', .02, size=.03)
    box(0, 1.01, 1, .48, .01, P('#23467c'), 0, 0); [cable([(q / 6, 1.07 + k * .045 + R.uniform(-.012, .012), .03 + R.random() * .03) for q in range(7)], R.uniform(.008, .016), K(R.choice(CABLE))) for k in range(9)]; [box(x, 1.02, .03, .46, .07, W('#e7e5dd'), .01, .004) for x in (.16, .52, .86)]
    box(0, .51, 1, .48, .02, P('#2d5fa6'), 0, .004); [plate(.03 + k * .32, .54, .3, .42, P('#3a6db5'), .02, .02) for k in range(3)]; note(.1, .7, .15, .1, .042); [plug(.42 + k * .08, .74, .04) for k in range(3)]; rail(.7, .75, .95, .75, .04, '#d9dde0'); wire((.42, .74), (1, .6), K('#e9e8e2'), .009, .05, .07)
    box(0, .01, 1, .48, .02, P('#d6d8d5'), 0, .004); grille(.05, .1, .4, .3, .02); plate(.5, .06, .46, .38, P('#e8e8e3'), .015, .02); note(.56, .2, .16, .1, .037); [screw(.05 + k * .1, .03, .02) for k in range(10)]; box(.78, .16, .12, .12, .03, K('#b3261c'), .03, .01)
def bulk_us():  # half of an end wall, mirrored by the game: x is how far from the middle
    box(-.2, -.2, 1.4, 2.4, .1, P('#e3e3de'), -.1, 0); [box(x, y, w, h, .012, P('#e9e9e4'), 0, .006) for x, y, w, h in ((.01, 1.67, .47, .32), (.5, 1.67, .49, .32), (.01, .01, .47, .32), (.5, .01, .49, .32), (.69, .35, .3, .63), (.69, 1.0, .3, .65), (.01, .35, .66, .63), (.01, 1.0, .66, .65))]
    screws(.69, .35, .3, .63, .012); screws(.69, 1.0, .3, .65, .012); screws(.5, 1.67, .49, .32, .012); screws(.5, .01, .49, .32, .012); rail(.8, .62, .8, 1.36, .012); grille(.56, 1.76, .3, .14, .012); note(.86, 1.48, .1, .12, .013); note(.1, 1.76, .2, .08, .013); grille(.1, .1, .28, .12, .012); [plug(.62 + k * .08, .2, .012) for k in range(4)]; box(.86, .42, .1, .12, .05, P('#c4472c'), .012, .012); wire((.7, .2), (.95, .5), K('#e9e8e2'), .009, .1, .05); box(.87, 1.05, .09, .2, .003, W('#f0eee6'), .013, 0)
def tiles_us():
    box(0, 1.5, .5, .5, .01, P('#f4f4f1')); box(.5, 1.5, .5, .5, .01, M('#e2e6e8'))
    box(-.1, .96, 1.2, .54, .01, W('#e9e7e0'), -.02, 0); bag(-.03, .97, .56, .56, .07, W('#f3f1ea'), 2, '#9a9c9e'); field(.5, 1, .5, .5, lambda u, v: .02 + .02 * (abs(math.sin((u + v) * 6.28)) ** .4 + abs(math.sin((u - v) * 6.28)) ** .4), A('#efefec'))
    box(0, .5, .5, .5, .01, K('#17191c'), 0, 0); screen(.02, .52, .46, .46, 0, 0); box(.5, .5, .5, .5, .02, K('#2a2c30'), 0, 0); [box(.52 + i * .038, .66 + j * .062, .032, .05, .01, K('#474b52'), .02, .004) for i in range(12) for j in range(5)]; box(.68, .53, .14, .09, .004, K('#3a3d43'), .02, .004)
    box(0, 0, .5, .5, .01, K('#2b2d31'), 0, 0); [box(0, .01 + k * .05, .5, .03, .012, K('#34373c'), .01, .006) for k in range(10)]; box(.5, 0, .5, .5, .01, P('#f6f5f0'), 0, 0); [box(.55, .05 + k * .04, R.uniform(.15, .4), .013, .001, K('#4a4f57'), .01, 0) for k in range(9)]; text('CHECKLIST', .75, .45, .055, None, .012)

# ---- the Russian side ----
def panels():
    back('#4c4738'); c = ['#d8cca6', '#d3c69d', '#dccfab']
    for j in range(5):
        for i in range(2):
            x, y = .03 + i * .475, .03 + j * .392; box(x, y, .462, .378, .022, P(R.choice(c)), 0, .008); [(box(q, y + .165, .034, .05, .016, M('#8d8a7c'), .022, .004), cyl(q + .017, y + .19, .01, .012, K('#2a2a28'), .036, n=14)) for q in (x + .02, x + .41)]
            if R.random() < .7: tag(x + .23, y + .31, str(R.randint(110, 460)), .022, size=.03)
            if R.random() < .5: note(x + .13, y + .08, .17, .1, .022)
    for x in (.02, .5, .98): cable([(x, q / 6 * 2, .055) for q in range(7)], .011, P('#d9a92e')); [box(x - .018, .22 + k * .39, .036, .03, .05, P('#c99a25'), .01, .005) for k in range(5)]
    for y in (.41, 1.2): cable([(q / 5, y, .05) for q in range(6)], .011, P('#d9a92e'))
def control():
    back('#4c4738'); plate(.02, 1.5, .96, .48, P('#cfc49f'), .025); [box(.06 + k * .23, 1.56, .21, .36, .09, P('#2a86a8'), .025, .012) for k in range(4)]; [(grille(.085 + k * .23, 1.6, .16, .1, .115, True, '#2f8fb3'), [plug(.1 + k * .23 + q * .055, 1.82, .115) for q in range(3)], tag(.165 + k * .23, 1.885, f'BK-{k + 3}', .115, size=.022)) for k in range(4)]
    plate(.02, .82, .96, .66, P('#b9b596'), .03); screen(.07, 1.16, .3, .24, .03, 1); screen(.44, 1.16, .3, .24, .03, 0); [box(.07 + k % 11 * .062, .88 + k // 11 * .06, .046, .044, .012, P(R.choice(['#efe9d6', '#efe9d6', '#d8a62e', '#b63a28', '#6f9c5d', '#efe9d6'])), .03, .004) for k in range(44)]; [knob(.82 + k % 2 * .08, 1.36 - k // 2 * .09, .02, .03) for k in range(6)]; dial(.86, .98, .06, .03); [led(.8 + k * .03, 1.08, c, .03) for k, c in enumerate(('#58e07a', '#58e07a', '#ffb648', '#ff6a55'))]
    plate(.02, .36, .96, .44, P('#d6caa4'), .025); laptop(.1, .56, .32, .04, 0); box(.52, .42, .4, .3, .06, K('#35373a'), .025, .015); [plug(.58 + k * .075, .5, .085) for k in range(5)]; toggles(.56, .62, 9, .085); plate(.02, .02, .96, .32, P('#8c9a68'), .02); [note(.08 + k * .3, .1, .2, .16, .02, c) for k, c in enumerate(('#f4f1e4', '#f4ecc0', '#f4f1e4'))]; [wire((.58 + k * .15, .5), (.9 - k * .02, .1), K(c), .008, .06, .1) for k, c in enumerate(('#d9d6c8', '#2b2d31'))]
def wall():
    back('#5c5642'); cover(.01, .01, .98, 1.98, W('#d6cba8'), 7, .03, .01, False)
    for y in (.52, 1.14, 1.7): box(0, y, 1, .03, .008, W('#8b8a5c'), .036, .001)
    [box(x, y, .05, .05, .003, W('#f0ead2'), .043, 0) for x in (.1, .3, .5, .7, .9) for y in (.3, .82, 1.42, 1.86)]; [(cyl(x, y, r, .09, K('#1b1d20'), .035), ring(x, y, r, .008, K('#33363b'), .12), cyl(x, y, r * .72, .004, G('#3a4f66', .35), .12)) for x, y, r in ((.2, 1.32, .06), (.38, 1.28, .085), (.62, 1.34, .05), (.8, 1.3, .07))]; box(.12, .92, .2, .14, .09, K('#202226'), .035, .02); cyl(.22, .99, .05, .03, K('#101215'), .125)
    [note(x, y, .13, .09, .043, c) for x, y, c in ((.45, .95, '#8aa7bd'), (.62, .96, '#c9b184'), (.79, .94, '#93a878'), (.1, 1.52, '#e9e4d2'), (.75, 1.52, '#a98a70'))]; note(.4, 1.5, .2, .15, .043); cyl(.2, .4, .055, .1, K('#c43a28'), .035); box(.38, .22, .26, .22, .1, W('#c8b58a'), .035, .03); box(.72, .2, .2, .26, .07, P('#5f7a4a'), .035, .015); wire((.32, .95), (.9, .3), K('#2b2d31'), .008, .12, .07); wire((.05, 1.75), (.95, 1.6), K('#d9d6c8'), .009, .15, .06)
def cream():
    back('#8f8a76')
    for x, y, w, h in ((.01, 1.36, .98, .63), (.01, .7, .485, .65), (.505, .7, .485, .65), (.01, .01, .98, .68)): box(x, y, w, h, .025, P('#efe8d0'), 0, .012); [(box(a - .02, b - .014, .04, .028, .012, K('#2b2b2a'), .025, .004), box(a - .007, b - .02, .014, .04, .01, M(), .035, .003)) for a in (x + .06, x + w - .06) for b in (y + .06, y + h - .06)]
    cable([(.05, 1.03, .03), (.05, 1.05, .08), (.95, 1.05, .08), (.95, 1.03, .03)], .014, P('#b9cfd9')); cable([(.05, .4, .03), (.05, .42, .08), (.95, .42, .08), (.95, .4, .03)], .014, P('#b9cfd9')); [box(x - .02, y - .03, .04, .06, .06, M('#a7a591'), .02, .006) for x in (.05, .5, .95) for y in (1.04, .41)]; ring(.76, 1.68, .1, .012, M('#a9a58f'), .03); cyl(.76, 1.68, .095, .004, K('#3c3b34'), .025); grille(.1, 1.55, .4, .24, .025, False, '#d9d2b8'); tag(.25, .9, '217', .025, size=.045); tag(.75, .9, '219', .025, size=.045); note(.3, .16, .22, .14, .025); strap(0, .56, 1, .6, .07, .028, '#d2702a')
def rubags():
    back('#6a6450'); y = .02
    for j, h in enumerate((.5, .46, .5, .46)):
        x = .015
        for w in [(.55, .4), (.33, .3, .32), (.42, .53), (.6, .35)][j]: bag(x, y, w, h, .11 + R.random() * .05, R.choice([W('#e4dfd0'), W('#b59d72'), W('#cbb68c'), W('#e4dfd0'), W('#8c8f73')]), R.choice((1, 2)), R.choice(['#d2702a', '#8b7a52', '#4a4d52'])); x += w + .012
        y += h + .012
    for q in range(4): strap(-.1, q * .5 + .1, 1.1, q * .5 + .5, .19, .026, '#d2702a'); strap(-.1, q * .5 + .5, 1.1, q * .5 + .1, .194, .026, '#d2702a')
def fans():
    back(); plate(.01, .01, .98, 1.98, P('#d9cfae'), .02)
    for y in (.32, 1.5): box(.06, y, .88, .18, .06, P('#ece5cf'), .02, .015); box(.09, y + .03, .82, .12, .012, G('#fff3d6', 1.2), .078, .012)
    grille(.08, .74, .5, .52, .02, False, '#cfc6a6', .026); cyl(.78, 1.02, .15, .03, M('#a5a294'), .02); ring(.78, 1.02, .15, .014, M('#7f7d70'), .05); [box(.78 - .055 + .085 * math.cos(a) - .02, 1.02 + .085 * math.sin(a) - .02, .15, .045, .006, K('#4c4c48'), .05, .003, a) for a in (0, 1.26, 2.51, 3.77, 5.03)]; cyl(.78, 1.02, .035, .03, K(), .05)
    for y in (.16, 1.84): cable([(q / 5, y, .06) for q in range(6)], .012, P('#d9a92e')); [box(x, y - .02, .03, .04, .05, P('#c99a25'), .015, .004) for x in (.15, .8)]
    tag(.3, .66, 'BB-1', .02, size=.032); note(.62, .62, .18, .11, .02)
def olive():
    back('#2c2e20')
    for y, h in ((.01, .49), (.51, .49), (1.01, .49), (1.51, .48)): box(.008, y, .984, h, .016, W('#7d8748'), 0, .006); screws(.01, y, .98, h, .016, .03); [cyl(x, y + h / 2, .02, .003, M('#8b8a72'), .016) for x in (.25, .75)]
    for x in (.33, .66): box(x - .012, 0, .024, 2, .014, M('#a9a78f'), .008, .003)
    cable([(.12, .7, .02), (.12, .74, .07), (.88, .74, .07), (.88, .7, .02)], .013, P('#d9a92e')); note(.45, 1.2, .12, .09, .017); tag(.5, 1.75, '304', .017, size=.04); box(.72, 1.18, .14, .1, .003, W('#efe9d6'), .016, 0)
def cabin():
    back('#4c4738'); cover(.01, .01, .24, 1.98, W('#cfc39d'), 4, .035, .008, False); cover(.75, .01, .24, 1.98, W('#cfc39d'), 5, .035, .008, False); box(.25, .02, .5, 1.96, .01, K('#1a1a17'), 0, 0); box(.28, .05, .44, 1.9, .01, W('#7c8a55'), .005, .005); bag(.33, .25, .34, 1.35, .08, W('#8c6f45'), 0, label=False); box(.38, 1.38, .24, .18, .05, A('#f1ecdc'), .02, .02); laptop(.4, 1.7, .2, .03, 0); box(.3, 1.9, .4, .04, .02, G('#ffe2ad', 1.4), .02, .004)
    for x in (.24, .74): box(x, .02, .02, 1.96, .06, P('#d9a92e'), 0, .005)
    [note(x, y, .11, .14, .045, c) for x, y, c in ((.06, 1.5, '#8aa7bd'), (.07, 1.2, '#c9b184'), (.83, 1.46, '#a98a70'), (.82, 1.15, '#e9e4d2'), (.07, .8, '#93a878'))]; ring(.87, .7, .055, .01, M(), .045); cyl(.87, .7, .05, .004, G('#4d86b0', .5), .04)
def cables():
    back('#3d3a2f'); plate(.01, .01, .98, 1.98, P('#cbbf98'), .015); [box(.05 + i * .31, .1 + j * .62, .28, .5, .07, P(R.choice(['#6d7a4a', '#b9b08c', '#d9d0b0', '#5f6a6f'])), .015, .015) for i in range(3) for j in range(3)]
    for i in range(3):
        for j in range(3): x, y = .05 + i * .31, .1 + j * .62; [plug(x + .06 + k * .08, y + .07, .085) for k in range(3)]; (toggles(x + .05, y + .2, 6, .085) if (i + j) % 2 else dial(x + .14, y + .24, .055, .085)); tag(x + .14, y + .42, f'{R.choice("ABK")}-{R.randint(2, 48)}', .085, size=.032); led(x + .24, y + .35, z=.085)
    for k in range(16): a, b = R.randrange(9), R.randrange(9); wire((.11 + a % 3 * .31 + R.randrange(3) * .08, .17 + a // 3 * .62), (.11 + b % 3 * .31 + R.randrange(3) * .08, .17 + b // 3 * .62), K(R.choice(['#d9d6c8', '#2b2d31', '#2b2d31', '#b7b19a', '#a8482f'])), R.uniform(.006, .012), .13, .12)
    cable([(-.1, 1.93, .12), (.3, 1.9, .14), (.6, 1.95, .12), (1.1, 1.92, .13)], .035, W('#d9d4c4'))
def beams_ru():
    back('#3a3728'); box(0, 1.51, 1, .48, .02, P('#dcd2b1'), 0, .004); box(.05, 1.65, .9, .2, .06, P('#efe8d2'), .02, .02); box(.09, 1.69, .82, .12, .02, G('#fff1cf', 1.35), .075, .01); [screw(.06 + k * .11, 1.55, .02) for k in range(9)]
    box(0, 1.01, 1, .48, .01, P('#6b6a48'), 0, 0); [cable([(q / 6, 1.08 + k * .055, .04) for q in range(7)], r, P(c)) for k, (r, c) in enumerate(((.02, '#c9c4b0'), (.02, '#c9c4b0'), (.014, '#d9a92e'), (.014, '#7f8a6a'), (.018, '#b7b8b0'), (.012, '#2b2d31'), (.012, '#2b2d31'), (.012, '#8c4a34')))]; [box(x, 1.03, .03, .44, .07, M('#9a9884'), .01, .004) for x in (.2, .55, .88)]
    box(0, .51, 1, .48, .02, W('#c9bd97'), 0, .004); cable([(q / 6, .75, .07) for q in range(7)], .015, P('#d9a92e')); [box(x, .72, .035, .06, .06, P('#c99a25'), .015, .005) for x in (.15, .5, .85)]; note(.25, .57, .14, .09, .021); tag(.68, .88, '401', .02, size=.036)
    box(0, .01, 1, .48, .02, W('#7d8748'), 0, .004); [screw(.05 + k * .1, .05, .02) for k in range(10)]; box(.1, .16, .3, .2, .06, W('#c8b58a'), .02, .02); box(.55, .15, .35, .22, .04, P('#8c9a68'), .02, .01)
def bulk_ru():
    box(-.2, -.2, 1.4, 2.4, .1, P('#d9d6c4'), -.1, 0); [box(x, y, w, h, .012, P('#e2dfce'), 0, .006) for x, y, w, h in ((.01, 1.5, .98, .49), (.01, .01, .98, .49), (.62, .52, .37, .96), (.01, .52, .59, .96))]; screws(.62, .52, .37, .96, .012); screws(.01, 1.5, .98, .49, .012); screws(.01, .01, .98, .49, .012)
    [cyl(.7, .62 + k * .19, .012, .004, M(), .012) for k in range(5)]; cable([(.84, .6, .02), (.84, .63, .07), (.84, 1.37, .07), (.84, 1.4, .02)], .014, P('#e0b030')); grille(.5, 1.62, .34, .22, .012, True, '#d5d1bd'); [plug(.55 + k * .09, .24, .012) for k in range(4)]; box(.12, 1.6, .24, .22, .05, P('#c9c6b2'), .012, .015); note(.15, .16, .2, .13, .013); cyl(.92, .3, .045, .12, K('#c43a28'), .012); wire((.64, .24), (.96, .7), K('#2b2d31'), .009, .08, .05)
def tiles_ru(): tiles_us()

US = [tiles_us, express, fabric, avionics, work, freezer, nets, ceiling, floor, soft, water, jem, sleep, science, beams_us, bulk_us]; RU = [tiles_ru, panels, control, wall, cream, rubags, fans, olive, cabin, cables, beams_ru, bulk_ru]
SHEET = {'us': (US, 8), 'ru': (RU, 6)}
FLAT = {ceiling, floor, fans, olive, beams_us, beams_ru, tiles_us, tiles_ru}  # lit evenly; the walls are lit from the ceiling

def render(f, path, seed):
    global R; bpy.ops.wm.read_factory_settings(use_empty=True); MAT.clear(); R = random.Random(seed); s = C.scene; f()
    w = D.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.93, .96, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .5
    def lamp(loc, aim, e, sx, sy): l = D.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy = sx, sy, e; o = D.objects.new('l', l); s.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    if f in FLAT: lamp((.5, 3.2, 1.6), (.5, 1, 0), 26, 3, .5); lamp((.5, -1.2, 1.6), (.5, 1, 0), 20, 3, .5)
    else: lamp((.3, 3.0, 1.5), (.5, 1, 0), 46, 3, .5); lamp((-1.4, 1.2, 1.8), (.5, 1, 0), 9, .6, 1.6)
    c = D.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 2; o = D.objects.new('c', c); s.collection.objects.link(o); o.location = (.5, 1, 4); s.camera = o
    r = s.render; r.engine = 'CYCLES'; r.resolution_x, r.resolution_y = PX, PX * 2; s.cycles.samples = 72; s.cycles.use_denoising = True; s.cycles.max_bounces = 5; r.film_transparent = False; s.view_settings.view_transform = 'Standard'; r.filepath = path; r.image_settings.file_format = 'PNG'; bpy.ops.render.render(write_still=True)
for name, (cells, cols) in SHEET.items():
    for i, f in enumerate(cells):
        key = f'{name}:{f.__name__}'
        if not want or name in want or key in want: render(f, f'{OUT}/{name}-{i:02d}.png', i * 7 + 3); print('did', key, flush=True)
    rows = -(-len(cells) // cols); S = Image.new('RGB', (cols * PX, rows * PX * 2), '#cfcfca')
    for i in range(len(cells)):
        p = f'{OUT}/{name}-{i:02d}.png'
        if os.path.exists(p): S.paste(Image.open(p).convert('RGB'), (i % cols * PX, i // cols * PX * 2))
    S.save(f'{OUT}/rooms-{name}.webp', quality=80, method=6); S.resize((S.width // 2, S.height // 2), Image.LANCZOS).save(f'{OUT}/rooms-{name}-half.webp', quality=80, method=6)
