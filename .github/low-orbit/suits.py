"""Low Orbit's spacesuits, modelled here from scratch with photographs as a guide: NASA's shuttle and station suit (emu),
the Apollo suit Skylab's crews wore (a7lb), Russia's Orlan and China's Feitian.

    python3 .github/low-orbit/suits.py low-orbit/models/crew [emu-reach ...]

Flags, tags and patches come from marks.cjs's picture and are moulded onto the cloth. No agency's logo is on any of them.
Needs bpy, numpy. Each is built in its pose from soft shapes melted into one skin, creased where cloth bunches up, then
given its hard parts. Axes are the page's own: x left, y up, z forward, hips at the middle. js/crew.js reads the file."""
import math, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from pathlib import Path
from crew import rx, rz, srgb, columns, save, moulded, MARKS

EVA, REACH = dict(sp=.06, sh=(-1.05, -1.25), ab=(.4, .35), el=(-.65, -.5), hp=(-.45, -.3), kn=(.65, .55)), dict(sp=.05, sh=(-1.9, -.7), ab=(.25, .3), el=(-.35, -1.2), hp=(-.4, -.7), kn=(.6, 1))
GREY, DARK, METAL = '#8b8f94', '#2b2e33', '#a9adb2'
RED, BLUE = '#c5281c', '#1f4f9c'
# Red and blue tell two spacewalkers apart. `trim` runs the colour down the limbs too, as on the newer Orlan and Feitian.
SUITS = {
    'emu-reach': dict(kind='emu', pose=REACH, stripe=RED, flag='us', patch='iss'),
    'emu-eva': dict(kind='emu', pose=EVA, stripe=None, flag='ca', patch='iss'),
    'a7lb-reach': dict(kind='a7lb', pose=REACH, stripe=None, flag='us', patch='skylab'),
    'orlan-salyut7': dict(kind='orlan', pose=REACH, stripe=RED, flag='su', patch='salyut7', tag='cccp'),
    'orlan-mir': dict(kind='orlan', pose=REACH, stripe=BLUE, flag='su', patch='mir', tag='cccp'),
    'orlan-iss': dict(kind='orlan', pose=EVA, stripe=BLUE, flag='ru', patch='iss', tag='russia', trim=1),
    'feitian-eva': dict(kind='feitian', pose=EVA, stripe=BLUE, flag='cn', patch='feitian', trim=1),
}
CLOTH = {'emu': '#f3f2ee', 'a7lb': '#efece2', 'orlan': '#e6dfcd', 'feitian': '#f1f0ec'}


def spot(mark, u, v):
    """A place on the shared picture, u and v from 0 to 1 across the mark, from its top left."""
    x, y, w, h = MARKS[mark]; return np.c_[(x + 1.5 + np.asarray(u) * (w - 3)) / 1024, 1 - (y + 1.5 + np.asarray(v) * (h - 3)) / 1024]


def mat(r=np.eye(3), t=(0, 0, 0)): m = np.eye(4); m[:3, :3] = r; m[:3, 3] = t; return m
def at(m, *p): return (m @ np.array([*p, 1]))[:3]


def build(name):
    S = SUITS[name]; P, kind, us = S['pose'], S['kind'], S['kind'] in ('emu', 'a7lb'); WHITE = CLOTH[kind]; bpy.ops.wm.read_factory_settings(use_empty=True); parts, visor, soft = [], [], []
    sp = mat(t=(0, .1, 0)) @ mat(rx(P['sp'])); hd = sp @ mat(t=(0, .665, .03)); arms, legs = [], []
    for i, s in enumerate((1, -1)):
        sh = sp @ mat(t=(s * .235, .455, 0)) @ mat(rz(s * P['ab'][i]) @ rx(P['sh'][i])); el = sh @ mat(t=(0, -.3, 0)) @ mat(rx(P['el'][i])); arms.append((s, sh, el))
        hp = mat(t=(s * .115, -.08, 0)) @ mat(rx(P['hp'][i]) @ rz(s * .1)); kn = hp @ mat(t=(0, -.42, 0)) @ mat(rx(P['kn'][i])); legs.append((s, hp, kn))

    def link(bm): me = bpy.data.meshes.new('m'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); return o
    def take(o, colour, to=None, smooth=False):
        dg = bpy.context.evaluated_depsgraph_get(); me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); lv = np.array([l.vertex_index for l in me.loops]); co = np.array([v.co[:] for v in me.vertices]); vn = np.array([v.normal[:] for v in me.vertices])
        n = vn[lv] if smooth else np.array([c.vector[:] for c in me.corner_normals]); key = np.c_[lv, (n * 9).round().astype(int) * (not smooth)]; _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); tl = np.array([t.loops[:] for t in me.loop_triangles])
        c = colour(co[lv[first]]) if callable(colour) else np.repeat(srgb(colour)[None], len(first), 0); (parts if to is None else to).append(dict(p=co[lv[first]], n=n[first], c=c, f=inv.ravel()[tl])); bpy.data.objects.remove(o)
    def ball(bm, m, c, r, seg=24):
        for v in bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)['verts']: v.co = Vector(at(m, *(np.array(v.co[:]) * r + c)))
    def tube(bm, m, a, b, ra, rb, seg=20):   # a limb: two balls and what lies between them
        a, b = np.array(a, float), np.array(b, float)
        for k in range(9): t = k / 8; r = ra + (rb - ra) * t; ball(bm, m, a + (b - a) * t, np.array([r, r, r]), seg)
    def hard(m, c, half, colour, bevel=.012, rot=None, seg=3):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2)
        if bevel: 
            for v in bm.verts: v.co = Vector(np.array(v.co[:]) * half)
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bevel, min(half) * .95), segments=seg, profile=.5, affect='EDGES')
        else:
            for v in bm.verts: v.co = Vector(np.array(v.co[:]) * half)
        for v in bm.verts: v.co = Vector(at(m, *((rot @ np.array(v.co[:]) if rot is not None else np.array(v.co[:])) + c)))
        o = link(bm); bpy.context.view_layer.objects.active = o; o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.set_sharp_from_angle(angle=.7); take(o, colour)
    def ring(m, y, r, thick, h, colour, sx=1, sz=1, seg=22, x=0, z=0):   # a cuff around a limb
        bm = bmesh.new(); pr = [(r, -h), (r + thick * .7, -h), (r + thick, -h * .5), (r + thick, h * .5), (r + thick * .7, h), (r, h)]; vs = [[bm.verts.new(at(m, x + math.cos(a) * q * sx, y + dy, z + math.sin(a) * q * sz)) for q, dy in pr] for a in np.arange(seg) / seg * math.tau]
        for i in range(seg):
            for j in range(len(pr) - 1): bm.faces.new((vs[i][j], vs[i][j + 1], vs[(i + 1) % seg][j + 1], vs[(i + 1) % seg][j]))
        o = link(bm); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.set_sharp_from_angle(angle=.9); take(o, colour)
    def hose(pts, r, colour, m=sp, seg=8):
        P3 = [np.array(at(m, *p)) for p in pts]; n = 14; cr = []
        for i in range(n + 1):
            u = i / n * (len(P3) - 1); k = min(int(u), len(P3) - 2); t = u - k; a, b, c, d = P3[max(k - 1, 0)], P3[k], P3[k + 1], P3[min(k + 2, len(P3) - 1)]; cr.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
        bm = bmesh.new(); rows = []
        for i, p in enumerate(cr):
            d = cr[min(i + 1, n)] - cr[max(i - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, [.3, .1, .9]); u /= np.linalg.norm(u); w = np.cross(d, u); rows.append([bm.verts.new(p + r * (math.cos(a) * u + math.sin(a) * w)) for a in np.arange(seg) / seg * math.tau])
        for i in range(n):
            for j in range(seg): bm.faces.new((rows[i][j], rows[i][(j + 1) % seg], rows[i + 1][(j + 1) % seg], rows[i + 1][j]))
        o = link(bm); take(o, colour, smooth=True)

    # the cloth: everything melts into one skin
    bm = bmesh.new(); fat = {'emu': 1, 'a7lb': .9, 'orlan': 1.05, 'feitian': 1.05}[kind]; root = mat()
    ball(bm, sp, (0, .3, -.01), (.235, .27, .165)); ball(bm, sp, (0, .42, -.02), (.255, .15, .15)); ball(bm, sp, (0, .12, 0), (.205, .2, .165)); ball(bm, root, (0, -.03, 0), (.2, .17, .165))
    for s, sh, el in arms: ball(bm, sh, (-s * .02, .0, 0), (.125 * fat,) * 3); tube(bm, sh, (0, 0, 0), (0, -.3, 0), .108 * fat, .088 * fat); tube(bm, el, (0, 0, 0), (0, -.23, 0), .09 * fat, .068 * fat)
    for s, hp, kn in legs: tube(bm, hp, (0, .02, 0), (0, -.42, 0), .135 * fat, .108 * fat); tube(bm, kn, (0, 0, 0), (0, -.35, 0), .108 * fat, .09 * fat)
    o = link(bm); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0105; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 9; m.factor = .5
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    limbs = [(np.array(at(m, 0, 0, 0)), np.array(at(m, 0, -l, 0)), l, r) for _, a, b in arms for m, l, r in ((a, .3, .11), (b, .25, .085))] + [(np.array(at(m, 0, 0, 0)), np.array(at(m, 0, -l, 0)), l, r) for _, a, b in legs for m, l, r in ((a, .42, .125), (b, .36, .1))]
    Q = np.array([v.co[:] for v in me.vertices]); near = []   # creases run round a limb and gather at its ends
    for a, b, l, r in limbs: y = np.clip((Q - a) @ (b - a) / l, 0, l); near.append((np.linalg.norm(Q - a - y[:, None] * (b - a) / l, axis=1) / r, y, np.full(len(Q), l)))
    near = np.array(near); which = near[:, 0].argmin(0); d, y, l = near[which, :, np.arange(len(Q))].T; w = (.35 + .65 * np.exp(-(np.minimum(y, l - y) / .085) ** 2)) * np.where(d < 1.45, 1, .25)
    for i, v in enumerate(me.vertices): p = v.co; k = float(which[i]); wob = noise.noise(p * 7 + Vector((k * 5,) * 3)) * 2.6 + noise.noise(p * 17 + Vector((k,) * 3)) * .8; v.co += v.normal * ((abs(math.sin(y[i] * 62 + wob * 1.6)) ** .6 - .7) * .0125 * w[i] + noise.noise(p * 26) * .003)
    m = o.modifiers.new('s2', 'SMOOTH'); m.iterations = 1; m.factor = .4; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 6200 / (len(me.polygons) * 2)); take(o, WHITE, smooth=True)

    skin = BVHTree.FromPolygons(parts[0]['p'].tolist(), parts[0]['f'].tolist())
    def sew(m, c, out, size, mark=None, colour='#ffffff', round_=False, grid=(14, 10)):   # a flag, tag, patch or stripe laid over the folds
        W, N, F, G = moulded(skin, at(m, *c), m[:3, :3] @ np.array(out, float), m[:3, 1], size, round_, grid)
        parts.append(dict(p=W, n=N, c=np.repeat(srgb(colour)[None], len(W), 0), f=F, u=spot(mark, (G[:, 0] + 1) / 2, (1 - G[:, 1]) / 2) if mark else None))

    # helmet and visor
    R = {'emu': .165, 'a7lb': .158, 'orlan': .17, 'feitian': .17}[kind]
    def dome(lim, r, colour, to=None, sq=(1, 1.06, 1), back=False):   # part of a ball: the shell round the face opening, or the visor that fills it
        w, h, e0 = lim[0], (lim[2] - lim[1]) / 2, (lim[2] + lim[1]) / 2; n, rows = 56, 13 if back else 9; bm = bmesh.new(); vs = []; turn = rx(-e0)
        for j in range(rows):
            row = []
            for a in np.arange(n) / n * math.tau:
                edge = (abs(math.cos(a) / w) ** 2.7 + abs(math.sin(a) / h) ** 2.7) ** (-1 / 2.7); t = j / (rows - 1); q = edge + (3.12 - edge) * t if back else edge * t + .004
                row.append(bm.verts.new(at(hd, *((turn @ np.array([math.sin(q) * math.cos(a), math.sin(q) * math.sin(a), math.cos(q)])) * r * np.array(sq)))))
            vs.append(row)
        for j in range(rows - 1):
            for i in range(n): bm.faces.new((vs[j][i], vs[j + 1][i], vs[j + 1][(i + 1) % n], vs[j][(i + 1) % n]))
        o = link(bm)
        if to is None: m = o.modifiers.new('t', 'SOLIDIFY'); m.thickness = .014; m.offset = -1
        take(o, colour, to, True)
    face = {'emu': (1.12, -.62, .72), 'a7lb': (1.15, -.55, .75), 'orlan': (1.0, -.5, .62), 'feitian': (1.0, -.5, .62)}[kind]
    dome(face, R + .012, WHITE, back=True); dome((face[0] + .1, face[1] - .1, face[2] + .1), R + .001, '#ffffff', visor)
    ring(hd, -.135, .128, .028, .02, METAL, z=-.005)
    if kind == 'emu':
        for s in (1, -1): hard(hd, (s * .188, .06, .035), (.026, .036, .055), WHITE, .01); hard(hd, (s * .188, .06, .092), (.019, .026, .004), '#cfd8dd', .002); hard(hd, (s * .172, .115, .0), (.017, .02, .04), GREY, .006)
        hard(hd, (0, .185, .03), (.06, .012, .05), WHITE, .01)
    if kind == 'a7lb':
        for s in (1, -1): ring(hd @ mat(rz(math.pi / 2)), -s * .163, .001, .04, .008, GREY)
    if not us: hard(hd, (0, .155, .075), (.05, .024, .03), DARK, .01, rx(-.7)); [hard(hd, (s * .165, .09, .05), (.022, .028, .04), GREY, .008) for s in (1, -1)]

    # the pack, the chest and the belt
    if kind == 'emu':
        hard(sp, (0, .4, -.265), (.275, .36, .105), WHITE, .035); hard(sp, (0, .4, -.374), (.21, .29, .006), '#e2e0d9', .004); hard(sp, (0, .73, -.2), (.2, .05, .07), WHITE, .025); hard(sp, (0, -.02, -.27), (.3, .1, .13), '#e6e4dd', .025)
        for s in (1, -1): hard(sp, (s * .29, .28, -.26), (.02, .22, .075), '#dddbd4', .012); hard(sp, (s * .325, -.03, -.24), (.03, .07, .07), GREY, .01)
        hard(sp, (0, .3, .205), (.155, .09, .06), WHITE, .016); hard(sp, (0, .392, .2), (.14, .006, .05), DARK, .003); hard(sp, (-.03, .399, .21), (.05, .003, .022), '#7ea3b8', 0)
        for x, c in ((-.115, '#c5281c'), (.05, METAL), (.09, METAL), (.125, '#d9a62e')): ring(sp, .405, .001, .013, .009, c, x=x, z=.21, seg=12)
        hard(sp, (.0, .3, .267), (.09, .045, .003), '#d9d7d0', .002); hose([(.15, .3, .22), (.23, .2, .2), (.24, .05, .13), (.27, .0, -.12)], .018, '#dcdad3'); hose([(-.15, .28, .22), (-.22, .2, .19), (-.25, .28, .02), (-.26, .3, -.16)], .016, '#dcdad3')
        ring(root, .085, .168, .016, .02, METAL, 1.14, .95); [hard(sp, (s * .1, .07, .19), (.03, .05, .018), GREY, .008) for s in (1, -1)]
    elif kind == 'a7lb':
        for x, y, c in ((-.085, .38, '#c5281c'), (.085, .38, '#2f5ea8'), (-.085, .27, '#2f5ea8'), (.085, .27, '#c5281c')): ring(sp @ mat(rx(math.pi / 2), (x, y, .155)), 0, .001, .032, .018, METAL); ring(sp @ mat(rx(math.pi / 2), (x, y, .172)), 0, .001, .024, .012, c)
        hard(sp, (0, .17, .175), (.1, .055, .035), '#d9d7d0', .014); hose([(.085, .27, .17), (.12, .12, .27), (.24, -.02, .16), (.32, -.2, -.05), (.36, -.3, -.4)], .021, '#d9d3c0'); hard(legs[1][1], (-.135, -.18, .02), (.035, .11, .07), WHITE, .02); ring(root, .08, .165, .014, .024, '#d5d2c9', 1.12, .95)
        hard(sp, (0, .4, -.175), (.17, .17, .04), WHITE, .025); sew(sp, (-.0, .475, 0), (0, .3, 1), (.07, .07), 'patch:' + S['patch'], round_=True)
    else:
        hard(sp, (0, .4, -.24), (.245, .37, .1), WHITE, .05); hard(sp, (0, .41, -.342), (.17, .27, .008), '#e4e2db', .006); hard(sp, (0, .81, -.17), (.15, .05, .08), WHITE, .03)
        ring(sp @ mat(rx(math.pi / 2), (0, .4, -.15)), 0, .205, .022, .014, METAL, 1.15, 1.6)
        hard(sp, (0, .23, .19), (.115, .075, .04), '#cfd0cc', .012); hard(sp, (0, .25, .232), (.085, .035, .003), DARK, .001); [ring(sp @ mat(rx(math.pi / 2), (x, .185, .235)), 0, .001, .013, .01, c, seg=12) for x, c in ((-.07, '#c5281c'), (-.025, METAL), (.025, METAL), (.07, S['stripe']))]
        hose([(.12, .24, .2), (.22, .3, .16), (.22, .42, .1), (.17, .56, .1)], .015, '#6d7277'); hose([(-.12, .24, .2), (-.23, .2, .14), (-.25, .1, 0), (-.22, .12, -.18)], .015, '#6d7277'); ring(root, .07, .17, .014, .022, '#b9bbb8', 1.12, .95)
        sew(sp, (0, .395, 0), (0, .12, 1), (.15, .05), 'tag:' + S['tag']) if S.get('tag') else sew(sp, (0, .4, 0), (0, .12, 1), (.105, .07), 'flag:' + S['flag'])
        if S['stripe']: [hard(sp, (s * .213, .4, -.24), (.036, .374, .03), S['stripe'], .028) for s in (1, -1)]   # round the edge of the pack
    # arms, gloves, boots
    for i, (s, sh, el) in enumerate(arms):
        ring(sh, -.05, .108 * fat, .012, .012, METAL if us else '#d9d7d0'); ring(el, -.225, .062 * fat, .02, .016, METAL)
        sew(sh, (0, -.118, 0), (s * .85, .12, .5), (.108,) * 2 if i else (.129, .086), ('patch:' + S['patch']) if i else 'flag:' + S['flag'], round_=bool(i))
        if S['stripe'] and kind != 'emu': ring(sh, -.2, .099 * fat, .009, .018, S['stripe'])
        if S.get('trim'): sew(sh, (0, -.15, 0), (s, 0, -.45), (.016, .27), colour=S['stripe'], grid=(2, 20)); sew(el, (0, -.11, 0), (s, 0, -.45), (.016, .2), colour=S['stripe'], grid=(2, 16))
        if kind == 'emu' and not i: hard(el, (0, -.165, .088), (.036, .026, .006), '#f5f4ee', .002); hard(el, (0, -.147, .0955), (.03, .003, .001), BLUE, 0); [hard(el, (0, -.158 - k * .009, .0955), (.028, .0012, .001), '#8b8f94', 0) for k in range(3)]   # the list on the cuff
        hn = el @ mat(t=(0, -.245, 0)); bm = bmesh.new(); curl = .5 if i == 0 else .75
        tube(bm, hn, (0, 0, 0), (0, -.03, 0), .056, .05, 16); ball(bm, hn, (0, -.085, .004), (.03, .06, .052), 18)   # fingers curl toward the palm, which faces in
        tips = []
        for f in range(4):
            m = hn @ mat(t=(0, -.125, .036 - f * .024)); L = (.042, .034, .026) if f in (1, 2) else (.036, .03, .023)
            for l in L: m = m @ mat(rz(-s * curl * .62)); tube(bm, m, (0, 0, 0), (0, -l, 0), .0145, .0135, 10); m = m @ mat(t=(0, -l, 0))
            tips.append(at(m, 0, 0, 0))
        m = hn @ mat(t=(-s * .012, -.05, .045)) @ mat(rx(-.75) @ rz(-s * .35))
        for l in (.045, .034): tube(bm, m, (0, 0, 0), (0, -l, 0), .0165, .0145, 10); m = m @ mat(t=(0, -l, 0)) @ mat(rx(.35))
        tips.append(at(m, 0, 0, 0)); o = link(bm); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .0052; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .5; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .07
        T = np.array(tips); take(o, lambda p: np.where((np.linalg.norm(p[:, None] - T[None], axis=2).min(1) < .026)[:, None], srgb('#b9a88f' if us else '#5d6166'), srgb('#e3e1da')), smooth=True)
    for s, hp, kn in legs:
        if S['stripe']: ring(hp, -.24, .118 * fat, .01, .026, S['stripe'])
        if S.get('trim'): sew(hp, (0, -.2, 0), (s, 0, -.1), (.018, .36), colour=S['stripe'], grid=(2, 24)); sew(kn, (0, -.16, 0), (s, 0, -.1), (.018, .3), colour=S['stripe'], grid=(2, 20))
        ring(kn, -.33, .09 * fat, .012, .014, METAL if us else '#b9bbb8'); ft = kn @ mat(t=(0, -.4, 0)) @ mat(rx(.12)); bm = bmesh.new(); tube(bm, ft, (0, .06, 0), (0, -.01, 0), .092, .085, 18); ball(bm, ft, (0, -.035, .06), (.068, .055, .135)); ball(bm, ft, (0, -.035, -.01), (.07, .06, .085))
        o = link(bm); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .011; m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 4; m = o.modifiers.new('d', 'DECIMATE'); m.ratio = .16; take(o, '#e9e7e0', smooth=True)
        bm = bmesh.new(); n = 26; prof = [(math.cos(a) * (.066 + .008 * math.sin(a)), .045 + math.sin(a) * .152) for a in np.arange(n) / n * math.tau]; low, up = [[bm.verts.new(at(ft, x, y, z)) for x, z in prof] for y in (-.1, -.066)]; bm.faces.new(low[::1]); [bm.faces.new((low[k], up[k], up[(k + 1) % n], low[(k + 1) % n])) for k in range(n)]; bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); take(link(bm), GREY if us else '#4c5056')
    return parts, visor


def shade(parts, others):
    """Joins the pieces and darkens what little light gets into."""
    cat = lambda Q, k: np.concatenate([q[k] for q in Q]); V, N, C = cat(parts, 'p'), cat(parts, 'n'), cat(parts, 'c'); o = np.cumsum([0] + [len(q['p']) for q in parts]); F = np.concatenate([q['f'] + o[i] for i, q in enumerate(parts)]); N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    if others is None: return V, N, C, F
    tree = BVHTree.FromPolygons(V.tolist(), F.tolist()); rng = np.random.default_rng(1); D = rng.normal(size=(40, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True); ao = np.empty(len(V))
    for i in range(len(V)):
        c = D @ N[i]; d = D * np.sign(c)[:, None]; c = abs(c); p = Vector(V[i] + N[i] * .004); hit = 0
        for k in range(40):
            h = tree.ray_cast(p, Vector(d[k]), .3)
            if h[0] is not None: hit += c[k] * (1 - h[3] / .3)
        ao[i] = 1 - hit / c.sum()
    return V, N, C * (.35 + .65 * ao[:, None] ** .9), F


if __name__ == '__main__':
    for name in sys.argv[2:] or SUITS:
        parts, visor = build(name); head, body = {}, b''
        for k, Q, ao in (('suit', parts, 1), ('visor', visor, None)): V, N, C, F = shade(Q, ao); h, b = columns(V, N, np.concatenate([q['u'] if q.get('u') is not None else np.repeat(spot('white', .5, .5), len(q['p']), 0) for q in Q]), C, F); head[k] = h; body += b
        save(Path(sys.argv[1]) / f'suit-{name}.bin.gz', head, body)
