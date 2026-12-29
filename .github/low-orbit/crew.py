"""Low Orbit's crew: real-looking people, posed and dressed for each station, written for low-orbit/js/crew.js.

    PEOPLE_CACHE=/tmp/low-orbit-people python3 .github/low-orbit/crew.py person iss-type /tmp/crew    one figure
    python3 .github/low-orbit/crew.py pack /tmp/crew                                                  all figures

The faces are made up: MakeHuman's own CC0 people, mixed with its sliders, never a real astronaut. Needs bpy, numpy,
pillow and MPFB (see people_lib.py). Every figure is saved posed, with 11 joints in the pose it was made in, so the
page can add a little life. People face -Y here and +z on the page: page (x, y, z) = here (x, z, -y)."""
import gzip, json, math, struct, sys
from pathlib import Path
import numpy as np

OUT = Path(__file__).resolve().parents[2] / 'low-orbit' / 'models' / 'crew'
C, A, K = dict(caucasian=1, asian=0, african=0), dict(caucasian=0, asian=1, african=0), dict(caucasian=0, asian=0, african=1)
BASE = dict(gender=1, age=.55, weight=.5, muscle=.58, height=.5)
MAN, WOMAN = {**BASE}, {**BASE, 'gender': 0, 'height': .44, 'muscle': .52, 'weight': .47}
POLO, TEE, LONG, CARGO = ['polo', 'top'], ['tee_tucked', 'top'], ['sweater', 'top'], ['cargo_pants', 'bottom']
# pose angles in radians, the page's own: lean, nod, then left and right shoulder, spread, elbow, hip, knee
POSE = {
    'float': dict(sp=.16, hd=-.1, sh=(-.95, -.8), ab=(.35, .4), el=(-.9, -1.1), hp=(-.75, -.6), kn=(.95, .8), palm=((0, -.2, -1), (0, -.2, -1))),
    'type': dict(sp=.12, hd=.2, sh=(-.7, -.66), ab=(.1, .1), el=(-.95, -1), hp=(-.7, -.9), kn=(1, 1.1), palm=((0, 0, -1), (0, 0, -1))),
    'reach': dict(sp=.05, hd=-.15, sh=(-1.9, -.7), ab=(.25, .3), el=(-.35, -1.2), hp=(-.4, -.7), kn=(.6, 1), palm=((0, -1, .2), (-.3, 0, -1))),
    'gaze': dict(sp=.1, hd=.05, sh=(-1.15, -1.25), ab=(.75, .7), el=(-.6, -.5), hp=(-.35, -.5), kn=(.7, .9), palm=((0, -1, -.3), (0, -1, -.3))),
    'sip': dict(sp=.08, hd=-.06, sh=(-.8, -.7), ab=(.12, .3), el=(-2.0, -.9), hp=(-1, -.95), kn=(1.2, 1.1), palm=((-1, .1, 0), (0, 0, -1))),
    'sleep': dict(sp=.05, hd=.12, sh=(-1.1, -1.05), ab=(.15, .15), el=(-1, -.9), hp=(-.04, -.05), kn=(.08, .1), legs=.015, palm=((0, 0, -1), (0, 0, -1))),
    'run': dict(sp=.14, hd=0, sh=(0, 0), ab=(.14, .14), el=(-1.45, -1.45), hp=(0, 0), kn=(0, 0), palm=((-1, 0, 0), (1, 0, 0)), foot=0),
    'strum': dict(sp=.1, hd=.16, sh=(-.75, -.45), ab=(.5, .3), el=(-1.0, -1.5), hp=(-.9, -.75), kn=(1.1, .95), palm=((0, .6, .8), (0, 1, -.2))),
}
G = '#efece4'
# flag, tag and patch are marks from marks.cjs: whose country, whose (made-up) name, which station
PEOPLE = {
    'iss-type': dict(MAN, pose='type', race=dict(caucasian=.7, asian=.3, african=0), skin='young_caucasian_male', hair='short02', hairColour='#1d1612', clothes=[POLO, CARGO], top='#2f5f9e', leg='#7b6f58', prop='laptop', flag='it', tag='elio', patch='iss'),
    'iss-run': dict(MAN, muscle=.75, pose='run', race=K, skin='young_african_male', hair='short04', hairColour='#15100d', clothes=[TEE, CARGO], top='#d9d9d4', leg='#2b2e34', sock='#f0522a', flag='us', patch='iss'),
    'iss-gaze': dict(WOMAN, pose='gaze', race=C, skin='young_caucasian_female', hair='ponytail01', hairColour='#7a4a26', clothes=[POLO, CARGO], top='#1f7a70', leg='#5d5647', flag='ca', tag='june', patch='iss'),
    'iss-sleep': dict(MAN, pose='sleep', race=dict(caucasian=.5, asian=.5, african=0), skin='young_asian_male', hair='short01', hairColour='#2a1a12', clothes=[LONG, CARGO], top='#8a94a3', leg='#8a94a3', prop='bag', closed=1, flag='jp'),
    'iss-sip': dict(MAN, age=.68, pose='sip', race=C, skin='middleage_caucasian_male', hair='mhair02', hairColour='#6d4b2c', eyes='blue', clothes=[POLO, CARGO], top='#b8392b', leg='#4b5560', prop='pouch', flag='ru', tag='timur', patch='iss'),
    'salyut1-a': dict(MAN, age=.6, pose='reach', race=C, skin='middleage_caucasian_male', hair='mhair02', hairColour='#3a261a', clothes=[LONG, CARGO], top='#5f7352', leg='#5f7352', plain=1, flag='su', tag='cccp', patch='salyut1'),
    'salyut1-b': dict(MAN, pose='type', race=C, skin='young_caucasian_male', hair='short02', hairColour='#20150f', clothes=[LONG, CARGO], top='#7d6a4a', leg='#7d6a4a', plain=1, flag='su', tag='cccp', patch='salyut1'),
    'salyut1-c': dict(MAN, age=.5, pose='float', race=C, skin='young_caucasian_male', hair='short04', hairColour='#6b4a2c', eyes='grey', clothes=[LONG, CARGO], top='#5f7352', leg='#5f7352', plain=1, flag='su', tag='cccp', patch='salyut1'),
    'skylab-run': dict(MAN, age=.62, pose='run', race=C, skin='middleage_caucasian_male', hair='short02', hairColour='#4a2f1b', clothes=[LONG, CARGO], top='#b5792f', leg='#b5792f', plain=1, flag='us', tag='wes', patch='skylab'),
    'skylab-float': dict(MAN, age=.6, pose='float', race=C, skin='middleage_caucasian_male', hair='mhair02', hairColour='#8a6236', eyes='blue', clothes=[LONG, CARGO], top='#b5792f', leg='#b5792f', plain=1, flag='us', tag='roy', patch='skylab'),
    'salyut7-a': dict(MAN, age=.62, pose='reach', race=C, skin='middleage_caucasian_male', hair='short04', hairColour='#3a261a', clothes=[LONG, CARGO], top='#4e5b46', leg='#3e463a', plain=1, bulk=.022, glove='#4a3524', hat='#5a4430', flag='su', tag='ussr', patch='salyut7'),
    'salyut7-b': dict(MAN, pose='type', race=C, skin='young_caucasian_male', hair='short02', hairColour='#20150f', clothes=[LONG, CARGO], top='#5a4a3a', leg='#3e3a34', plain=1, bulk=.022, glove='#2d2d2d', hat='#7b8088', flag='su', tag='ussr', patch='salyut7'),
    'mir-sip': dict(MAN, age=.6, pose='sip', race=C, skin='middleage_caucasian_male', hair='short02', hairColour='#5a3a20', clothes=[LONG, CARGO], top='#2d5f8c', leg='#2d5f8c', plain=1, prop='pouch', flag='su', tag='ilya', patch='mir'),
    'mir-guitar': dict(MAN, pose='strum', race=C, skin='young_caucasian_male', hair='mhair02', hairColour='#2a1a12', clothes=[TEE, CARGO], top='#7a2f2a', leg='#3a4150', prop='guitar', flag='su', tag='mark', patch='mir'),
    'mir-reach': dict(WOMAN, pose='reach', race=C, skin='young_caucasian_female', hair='ponytail01', hairColour='#8a6236', eyes='green', clothes=[POLO, CARGO], top='#c9c4ae', leg='#4b5560', flag='su', tag='nina', patch='mir'),
    'tiangong-type': dict(MAN, pose='type', race=A, skin='young_asian_male', hair='short01', hairColour='#14100e', clothes=[LONG, CARGO], top='#2c4f8f', leg='#2c4f8f', plain=1, prop='laptop', flag='cn', tag='xiaoyu', patch='tiangong'),
    'tiangong-reach': dict(WOMAN, pose='reach', race=A, skin='young_asian_female', hair='ponytail01', hairColour='#14100e', clothes=[LONG, CARGO], top='#2c4f8f', leg='#2c4f8f', plain=1, flag='cn', tag='yuxin', patch='tiangong'),
}
# The picture every figure shares: (x, y, width, height) out of 2048 x 1024
SKINS = ['young_caucasian_male', 'middleage_caucasian_male', 'young_african_male', 'young_asian_male', 'young_caucasian_female', 'young_asian_female']
ATLAS = {f'skin:{s}': (256 * i, 0, 256, 256) for i, s in enumerate(SKINS)}
ATLAS |= {'hair:short01': (0, 256, 256, 256), 'hair:short02': (256, 256, 256, 256), 'hair:short04': (512, 256, 256, 256), 'hair:mhair02': (768, 256, 256, 256), 'hair:ponytail01': (1024, 256, 512, 512)}
ATLAS |= {'cloth:polo': (0, 512, 512, 512), 'cloth:cargo_pants': (512, 512, 512, 512), 'cloth:tee_tucked': (1536, 0, 256, 256), 'cloth:sweater': (1536, 256, 512, 512)}
ATLAS |= {f'eye:{e}': (1792 + 64 * i, 0, 64, 64) for i, e in enumerate(['brown', 'blue', 'green', 'grey'])}
ATLAS |= {'brow': (1792, 64, 256, 96), 'lash': (1792, 160, 256, 96), 'white': (1984, 900, 32, 32)}
MARKS = json.loads((Path(__file__).parent / 'marks.json').read_text())   # the crews' flags, tags and patches, copied smaller from marks.webp
_k = lambda a: [m for m in MARKS if m.startswith(a)]; _tags = [m for m in _k('tag') if m != 'tag:russia']
ATLAS |= {m: (1024 + 128 * i, 768, 128, 128) for i, m in enumerate(m for m in _k('patch') if m != 'patch:feitian')} | {m: (1024 + 96 * i, 896, 96, 64) for i, m in enumerate(_k('flag'))}
ATLAS |= {m: ((1792 + 128 * (i % 2), 768 + 43 * (i // 2)) if i < 6 else (1024 + 128 * (i - 6), 964)) + (128, 42) for i, m in enumerate(_tags)}
W, H = 2048, 1024
BONES = ['hips', 'spine', 'head', 'uaL', 'faL', 'uaR', 'faR', 'thL', 'caL', 'thR', 'caR']


def srgb(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def here(v): return (v[0], -v[2], v[1])   # the page's direction, in Blender's axes


def moulded(tree, c, n, up, size, round_=False, grid=(12, 8), lift=.0035):
    """A flag, tag, patch or stripe laid over cloth: its points, normals, triangles, and where each point sits from -1 to 1."""
    from mathutils import Vector
    unit = lambda v: v / np.linalg.norm(v); n = unit(np.array(n, float)); u = np.array(up, float); u = unit(u - n * (u @ n)); x = np.cross(u, n); c = np.array(c, float); gx, gy = grid
    if round_: G = [(0, 0)] + [(q / 5 * math.cos(a), q / 5 * math.sin(a)) for q in range(1, 6) for a in np.arange(28) / 28 * math.tau]; F = [(0, 1 + i, 1 + (i + 1) % 28) for i in range(28)] + [t for q in range(4) for i in range(28) for a, b in [(1 + q * 28 + i, 1 + q * 28 + (i + 1) % 28)] for t in ((a, a + 28, b + 28), (a, b + 28, b))]
    else: G = [(i / gx * 2 - 1, j / gy * 2 - 1) for j in range(gy + 1) for i in range(gx + 1)]; F = [t for j in range(gy) for i in range(gx) for a in [j * (gx + 1) + i] for t in ((a, a + 1, a + gx + 2), (a, a + gx + 2, a + gx + 1))]
    G, F = np.array(G, float), np.array(F); W = c + x * G[:, :1] * size[0] / 2 + u * G[:, 1:] * size[1] / 2; d = np.full(len(G), np.nan)
    for i, p in enumerate(W):
        h = tree.ray_cast(Vector(p + n * .2), Vector(-n), .34)
        if h[0] is not None: d[i] = .2 - h[3]
    assert np.isfinite(d).any(), 'the mark missed the cloth'; d = np.where(np.isnan(d), np.nanmin(d), d); k = np.exp(-((W[:, None] - W[None]) ** 2).sum(2) / (2 * .009 ** 2)); k /= k.sum(1, keepdims=True); d = np.maximum(k @ np.maximum(k @ d, d), d); W = W + n * (d + lift)[:, None]   # bridges the small folds
    N = np.zeros_like(W); t = np.cross(W[F[:, 1]] - W[F[:, 0]], W[F[:, 2]] - W[F[:, 0]])
    for j in range(3): np.add.at(N, F[:, j], t)
    return W, N / np.linalg.norm(N, axis=1, keepdims=True), F, G


def directions(p):
    """Where each limb points, worked out the way the page's old figures did."""
    d, sp, down = {}, rx(p['sp']), np.array([0, -1, 0])
    for i, (s, k) in enumerate(((1, 'l'), (-1, 'r'))):
        up = sp @ rz(s * p['ab'][i]) @ rx(p['sh'][i]); d[f'upperarm_{k}'] = here(up @ down); d[f'lowerarm_{k}'] = here(up @ rx(p['el'][i]) @ down)
        th = rx(p['hp'][i]) @ rz(s * p.get('legs', .1)); d[f'thigh_{k}'] = here(th @ down); ca = th @ rx(p['kn'][i]); d[f'calf_{k}'] = here(ca @ down)
        d[f'foot_{k}'] = here(ca @ (np.array([0, -.8, .6]) if p.get('foot', 1) else np.array([0, -.5, .85])))
    return d


def bone_of(name):
    s = 'L' if name.endswith('_l') else 'R'
    if name.startswith('head'): return 2
    if name.startswith(('spine', 'clavicle', 'neck', 'breast')): return 1
    if name.startswith('upperarm'): return BONES.index('ua' + s)
    if name.startswith(('lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')): return BONES.index('fa' + s)
    if name.startswith('thigh'): return BONES.index('th' + s)
    if name.startswith(('calf', 'foot', 'ball')): return BONES.index('ca' + s)
    return 0


def make(name, out):
    import bpy, bmesh
    from mathutils import Vector, Quaternion
    from mathutils.bvhtree import BVHTree
    import people_lib as L
    spec = PEOPLE[name]; pose = POSE[spec['pose']]; sc = lambda: bpy.context.scene
    face = {'mouth/mouth-angles-up': .55}
    if spec.get('closed'): face |= {f'expression/units/{k}/eye-{e}-closure': w for k, w in spec['race'].items() if w for e in ('left', 'right')}
    rig, reg = L.make_person(spec, face)
    human = next(o for o in reg if o.name == 'Human')
    kind = {}
    for o in reg:
        n = o.name.split('.')[-1] if '.' in o.name else 'Human'
        kind[o] = 'skin' if o is human else 'eye' if n == 'low-poly' else 'brow' if 'eyebrow' in n else 'lash' if 'eyelash' in n else 'hair' if reg[o] == 'hair' else reg[o]
    # what clothes hide goes for good; then thin out what a phone can't see
    def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    def thin(o, ratio, group=None):
        m = o.modifiers.new('thin', 'DECIMATE'); m.ratio = ratio
        if group: m.vertex_group = group; m.invert_vertex_group = True
        act(o); bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0); bpy.ops.object.modifier_apply(modifier=m.name)
    for o in list(reg):
        act(o)
        for m in list(o.modifiers):
            if m.type == 'MASK': bpy.ops.object.modifier_apply(modifier=m.name)
    bm = bmesh.new(); bm.from_mesh(human.data); dl = bm.verts.layers.deform.active; gn = {g.index: g.name for g in human.vertex_groups}
    def lead(v): w = [(x, gn[i]) for i, x in v[dl].items() if gn[i] in rig.data.bones]; return max(w)[1] if w else ''
    long = spec['clothes'][0] is LONG; keepers = ('head', 'neck', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb', 'foot', 'ball') + (() if long else ('upperarm',))
    wrist = {k: rig.data.bones[f'hand_{k}'].head_local for k in 'lr'}; sleeve = lambda v: long and lead(v).startswith('lowerarm') and (rig.matrix_world.inverted() @ human.matrix_world @ v.co - wrist[lead(v)[-1]]).length * rig.matrix_world.median_scale > .075
    gone = [v for v in bm.verts if sleeve(v) or not lead(v).startswith(keepers) and not (lead(v).startswith(('spine_03', 'clavicle')) and v.co.z > 1.36 * .1 / .1)]
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(human.data); bm.free()
    head = human.vertex_groups.new(name='keep'); hb = rig.data.bones['head'].head_local.z
    head.add([v.index for v in human.data.vertices if (human.matrix_world @ v.co).z > (rig.matrix_world @ Vector((0, 0, hb))).z - .01], 1, 'REPLACE')
    print('kept', len(human.data.vertices))
    thin(human, .45)
    for o, k in kind.items():
        if k == 'hair': thin(o, min(1, 900 / len(o.data.vertices)))
        if k == 'top': thin(o, min(1, 1000 / len(o.data.vertices)))
        if k == 'bottom':
            m = o.modifiers.new('sub', 'SUBSURF'); m.levels = 1; act(o); bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0); bpy.ops.object.modifier_apply(modifier=m.name)
        if k == 'top' and spec['clothes'][0] is POLO:   # hangs clear of the trousers
            hem = (rig.matrix_world @ rig.data.bones['spine_01'].head_local).z
            for v in o.data.vertices: v.co += v.normal * .014 * min(1, max(0, (hem - (o.matrix_world @ v.co).z) / .06)) / o.matrix_world.median_scale
        if spec.get('bulk') and k in ('top', 'bottom'):
            for v in o.data.vertices: v.co += v.normal * (spec['bulk'] if k == 'top' else spec['bulk'] * .5) / o.matrix_world.median_scale
    # the pose
    X = (1, 0, 0)
    L.turn(rig, 'spine_01', X, pose['sp'] * .5); L.turn(rig, 'spine_02', X, pose['sp'] * .3); L.turn(rig, 'spine_03', X, pose['sp'] * .2)
    L.turn(rig, 'neck_01', X, pose['hd'] * .4 - pose['sp'] * .3); L.turn(rig, 'head', X, pose['hd'] * .6 - pose['sp'] * .4)
    for i, k in enumerate('lr'):
        if pose['sh'][i] < -1.6: L.turn(rig, f'clavicle_{k}', (0, 1, 0), (-.35 if k == 'l' else .35))
    D = directions(pose)
    for b, v in D.items(): L.aim(rig, b, v)
    mw = rig.matrix_world; at = lambda b, e='head': mw @ getattr(rig.pose.bones[b], e)
    def grab(k, to, out):   # bend the arm so the wrist gets to a place, elbow pointing the way `out` says
        s, e, w = at(f'upperarm_{k}'), at(f'lowerarm_{k}'), at(f'hand_{k}'); a, b = (e - s).length, (w - e).length; d = Vector(to) - s; n = min(d.length, (a + b) * .99); d.normalize()
        x = (a * a - b * b + n * n) / (2 * n); o = Vector(out); o = (o - d * o.dot(d)).normalized(); el = s + d * x + o * math.sqrt(max(a * a - x * x, 0)); L.aim(rig, f'upperarm_{k}', el - s); L.aim(rig, f'lowerarm_{k}', s + d * n - at(f'lowerarm_{k}'))
    prop = spec.get('prop'); chest = (at('spine_03') + at('neck_01')) / 2
    if spec['pose'] == 'type': desk = Vector((0, chest.y - .43, chest.z - .3)); grab('l', desk + Vector((.1, .15, .095)), (.5, .3, -1)); grab('r', desk + Vector((-.1, .15, .095)), (-.5, .3, -1))
    if prop == 'pouch': drink = at('head') + Vector((.02, -.225, -.1)); grab('l', drink + Vector((.075, .035, -.115)), (.7, .1, -1))
    if prop == 'guitar':
        from mathutils import Matrix
        d = Vector((.9, -.18, .3)).normalized(); f = Vector((.12, -1, .12)); f = (f - d * f.dot(d)).normalized(); gq = Matrix((d, d.cross(f) * -1, f)).transposed(); gq.col[1] = f.cross(d); gq = gq.to_quaternion(); go = Vector((-.07, chest.y - .235, chest.z - .27))
        grab('r', go + gq @ Vector((-.09, .1, .1)), (-1, .5, .1)); grab('l', go + gq @ Vector((.47, -.06, .01)), (.7, .2, -1))
    for i, k in enumerate('lr'):   # turn the palm the way it should face, then let the fingers curl
        ax = (at(f'hand_{k}') - at(f'lowerarm_{k}')).normalized()
        def palm(): f = at(f'middle_01_{k}') - at(f'hand_{k}'); w = at(f'index_01_{k}') - at(f'pinky_01_{k}'); n = f.cross(w); return (n if k == 'l' else -n).normalized()
        want = Vector(pose['palm'][i]); want = (want - ax * want.dot(ax)).normalized(); now = palm(); now = (now - ax * now.dot(ax)).normalized()
        ang = math.atan2(ax.dot(now.cross(want)), now.dot(want)); L.turn(rig, f'lowerarm_{k}', ax, ang * .6); L.turn(rig, f'hand_{k}', ax, ang * .4)
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            for j in (1, 2, 3):
                b = f'{f}_0{j}_{k}'
                if b not in rig.pose.bones: continue
                d = (at(b, 'tail') - at(b)).normalized(); hinge = d.cross(palm()); a = (.28 if f != 'thumb' else .12) * (1.7 if spec['pose'] in ('sip', 'run') else .55 if spec['pose'] == 'type' and j > 1 else 1)
                if hinge.length > 1e-4: L.turn(rig, b, hinge, a)
    # collect every piece, posed
    dg = bpy.context.evaluated_depsgraph_get(); P = []; img = {}
    def sample(o, uv):
        t = next(n.image for n in o.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
        if t.name not in img: a = np.empty(t.size[0] * t.size[1] * 4, np.float32); t.pixels.foreach_get(a); img[t.name] = a.reshape(t.size[1], t.size[0], 4)[:, :, :3]
        a = img[t.name]; h, w = a.shape[:2]; return a[np.clip((uv[:, 1] * h).astype(int), 0, h - 1), np.clip((uv[:, 0] * w).astype(int), 0, w - 1)]
    def piece(co, nr, uv, col, tri, bones, box):
        x, y, w, h = ATLAS[box]; uv = np.clip(uv, 0, 1) if len(uv) else np.full((len(co), 2), .5)
        P.append(dict(p=np.asarray(co, float), n=np.asarray(nr, float), uv=np.c_[(x + 1 + uv[:, 0] * (w - 2)) / W, 1 - (y + 1 + (1 - uv[:, 1]) * (h - 2)) / H], c=np.asarray(col, float), f=np.asarray(tri, int), b=np.asarray(bones, float)))
    feet = []
    for o, k in kind.items():
        gn = {g.index: bone_of(g.name) for g in o.vertex_groups if g.name in rig.data.bones}
        B = np.zeros((len(o.data.vertices), 11))
        for v in o.data.vertices:
            for g in v.groups:
                if g.group in gn: B[v.index, gn[g.group]] += g.weight
        if not B.any(): B[:, 2] = 1
        B /= np.maximum(B.sum(1, keepdims=True), 1e-6)
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); mat = np.array(e.matrix_world); r3 = np.linalg.inv(mat[:3, :3]).T
        nv = len(me.vertices); co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3) @ mat[:3, :3].T + mat[:3, 3]
        nl = len(me.loops); lv = np.empty(nl, int); me.loops.foreach_get('vertex_index', lv); uv = np.empty(nl * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        vn = np.empty(nv * 3, np.float32); me.vertices.foreach_get('normal', vn); vn = vn.reshape(-1, 3) @ r3.T; vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-9)
        tl = np.array([t.loops[:] for t in me.loop_triangles]); assert len(B) == nv, (o.name, len(B), nv)
        def emit(tris, box, tint, mapuv=True):
            key = np.c_[lv[tris.ravel()], (uv[tris.ravel()] * 4096).round().astype(int)]; u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            l = tris.ravel()[first]; v = lv[l]; piece(co[v], vn[v], uv[l] if mapuv else [], tint(l, v), inv.reshape(-1, 3), B[v], box)
        one = lambda c: lambda l, v: np.repeat(srgb(c)[None], len(l), 0)
        if k == 'skin':
            rest = np.array([(o.matrix_world @ v.co)[:] for v in o.data.vertices]); zh = (rig.matrix_world @ Vector((0, 0, hb))).z; zone = np.where(B[:, [8, 10]].sum(1) > .5, 2, np.where(B[:, [3, 4, 5, 6]].sum(1) > .5, 1, 0))
            zt = zone[lv[tl]].max(1); hd = tl[zt == 0]; skin = 'skin:' + spec['skin']
            emit(hd, skin, one('#ffffff'))
            gl = spec.get('glove')
            emit(tl[zt == 1], 'white', one(gl) if gl else lambda l, v: sample(o, uv[l]), False)
            if gl: P[-1]['p'] += P[-1]['n'] * .006
            feet = [(co, [lv[t] for t in tl[(zt == 2) & (B[lv[tl]][:, :, j].min(1) > .4)]], j) for j in (8, 10)]
        elif k == 'eye': emit(tl, 'eye:' + spec.get('eyes', 'brown'), one('#ffffff'))
        elif k in ('brow', 'lash'): emit(tl, k, one(spec.get('hairColour', '#2a1c14') if k == 'brow' else '#1a1310'))
        elif k == 'hair':
            if spec.get('hat'):   # only what shows under a hat
                top = at('head').z + .085; tl = tl[co[lv[tl]][:, :, 2].max(1) < top]
            emit(tl, 'hair:' + spec['hair'], one(spec['hairColour']))
        else:
            g = spec['clothes'][0 if k == 'top' else 1][0]; box = 'cloth:' + g
            if spec.get('plain') and k == 'top': box = 'white'
            emit(tl, box, one(spec['top'] if k == 'top' else spec['leg']), box != 'white')
            if k == 'top': T = P[-1]
        e.to_mesh_clear()
    # soft shapes of our own: socks over the feet, then the props
    def soft(bm, colour, bone, size=.008, smooth=6, tris=500, grow=0, shell=0):
        me = bpy.data.meshes.new('s'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('s', me); sc().collection.objects.link(o)
        m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size
        if shell: k = o.modifiers.new('w', 'SOLIDIFY'); k.thickness = shell; k.offset = -1; o.modifiers.move(1, 0)
        if smooth: m = o.modifiers.new('s', 'SMOOTH'); m.iterations = smooth; m.factor = .5
        if grow: m = o.modifiers.new('d', 'DISPLACE'); m.strength = grow; m.mid_level = 0
        solid(o, colour, bone, tris, True)
    def solid(o, colour, bone, tris=None, smooth=False):
        dg = bpy.context.evaluated_depsgraph_get()
        if tris:
            n = len(o.evaluated_get(dg).data.polygons) * 2
            if n > tris: m = o.modifiers.new('t', 'DECIMATE'); m.ratio = tris / n; dg = bpy.context.evaluated_depsgraph_get()
        me = o.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); mt = np.array(o.matrix_world); co = np.array([v.co[:] for v in me.vertices]) @ mt[:3, :3].T + mt[:3, 3]
        cn = np.array([me.vertices[l.vertex_index].normal[:] for l in me.loops] if smooth else [c.vector[:] for c in me.corner_normals]) @ np.linalg.inv(mt[:3, :3]); cn /= np.linalg.norm(cn, axis=1, keepdims=True); tl = np.array([t.loops[:] for t in me.loop_triangles]); lv = np.array([l.vertex_index for l in me.loops])
        key = np.c_[lv, (cn * 12).round().astype(int) * (not smooth)]; u, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        b = np.zeros((len(first), 11)); b[:, bone] = 1; piece(co[lv[first]], cn[first], [], np.repeat(srgb(colour)[None], len(first), 0), inv[tl], b, 'white'); o.evaluated_get(dg).to_mesh_clear(); bpy.data.objects.remove(o)
    def prim(op, colour, bone, loc, scale, rot=None, bevel=.004, smooth=False, **kw):
        getattr(bpy.ops.mesh, f'primitive_{op}_add')(**kw); o = bpy.context.active_object; o.scale = scale; o.location = loc
        if rot is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rot
        bpy.context.view_layer.update(); act(o); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if bevel: m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
        if smooth: bpy.ops.object.shade_smooth()
        bpy.context.view_layer.update(); solid(o, colour, bone)
    for co, tris, j in feet:
        bm = bmesh.new(); vs = {}
        for t in tris:
            f = [vs.setdefault(int(i), None) or vs.__setitem__(int(i), bm.verts.new(co[int(i)])) or vs[int(i)] for i in t]
            try: bm.faces.new(f)
            except ValueError: pass
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
        soft(bm, spec.get('sock', '#e7e5df'), j, .009, 5, 420, .004, .02)
    chest = (at('spine_03') + at('neck_01')) / 2; lean = Quaternion(X, pose['sp'])
    if prop == 'laptop':
        c = desk; q = Quaternion(X, .12)
        prim('cube', '#2b2f34', 1, c, (.17, .12, .009), q, size=2); prim('cube', '#50565d', 1, c + q @ Vector((0, .02, .0095)), (.15, .07, .001), q, bevel=0, size=2)
        for r in range(4):
            for n in range(11): prim('cube', '#1b1e22', 1, c + q @ Vector((-.135 + n * .027, .075 - r * .026, .012)), (.011, .0105, .002), q, bevel=0, size=2)
        s = q @ Quaternion(X, -.25); h = c + q @ Vector((0, -.12, .008)); prim('cube', '#2b2f34', 1, h + s @ Vector((0, 0, .115)), (.17, .006, .115), s, size=2); prim('cube', '#5b93c9', 1, h + s @ Vector((0, .0065, .118)), (.158, .001, .1), s, bevel=0, size=2)
        prim('cube', '#dfeaf4', 1, h + s @ Vector((-.06, .008, .15)), (.07, .0008, .045), s, bevel=0, size=2); prim('cube', '#e9b44a', 1, h + s @ Vector((.07, .008, .09)), (.05, .0008, .03), s, bevel=0, size=2)
    if prop == 'pouch':
        g = drink; m = at('head') + Vector((0, -.118, -.028)); u = Vector((0, 0, 1))
        prim('uv_sphere', '#d9dee2', 4, g + Vector((0, -.012, -.035)), (.048, .02, .075), None, 0, True, radius=1, segments=16, ring_count=10); prim('cube', '#c4442c', 4, g + Vector((0, -.033, -.03)), (.024, .002, .03), None, .001, size=2)
        t = g + Vector((0, -.012, .035)); d = m - t; prim('cylinder', '#f2efe6', 4, t + d / 2, (.0035, .0035, d.length / 2), u.rotation_difference(d), 0, True, radius=1, depth=2, vertices=8)
    if prop == 'guitar':
        q, o = gq, go
        bm = bmesh.new()
        for x, rad in ((-.1, .19), (.12, .145), (.02, .13)):
            v = bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=rad, radius2=rad, depth=.085)['verts']
            for a in v: a.co = o + q @ Vector((a.co.x + x, a.co.y, a.co.z))
        soft(bm, '#b06f33', 1, .012, 8, 1100)
        prim('cylinder', '#1d120b', 1, o + q @ Vector((.03, 0, .0435)), (.045, .045, .001), q, 0, radius=1, depth=2, vertices=24); prim('cube', '#4a2c16', 1, o + q @ Vector((.42, 0, .042)), (.26, .023, .01), q, .003, size=2); prim('cube', '#4a2c16', 1, o + q @ Vector((.73, 0, .036)), (.07, .035, .008), q, .004, size=2)
        prim('cube', '#2e1a0e', 1, o + q @ Vector((-.13, 0, .046)), (.012, .06, .005), q, .002, size=2)
        for n in range(6): prim('cube', '#e9e2cf', 1, o + q @ Vector((.28, -.0135 + n * .0054, .054)), (.41, .0006, .0006), q, 0, size=2)
    if prop == 'bag':
        bm = bmesh.new(); hz = at('thigh_l').z
        for z, a, b in ((hz + .36, .27, .2), (hz + .2, .29, .22), (hz, .28, .2), (hz - .25, .27, .2), (hz - .5, .26, .2), (hz - .75, .24, .2), (hz - .95, .2, .19)):
            v = bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=16, radius=1)['verts']
            for p in v: p.co = Vector((p.co.x * a, -.02 + p.co.y * b, z + p.co.z * .24))
        soft(bm, '#3f7d58', 0, .018, 24, 1400)
        for z in (.3, -.05, -.45): prim('torus', '#24432f', 0, Vector((0, -.02, hz + z)), (1.03, .77, 1), None, 0, True, major_radius=.285 - max(0, -z) * .03, minor_radius=.011, major_segments=36, minor_segments=6)
    if spec.get('hat'):
        c = at('head') + Vector((0, .0, .085)); rng = np.random.default_rng(3); bm = bmesh.new()
        for d, r in (((0, 0, .045), (.1, .12, .075)), ((0, -.095, .045), (.078, .032, .042)), ((.088, .012, .02), (.03, .062, .07)), ((-.088, .012, .02), (.03, .062, .07)), ((0, .085, .02), (.088, .038, .062)), ((0, 0, .025), (.105, .122, .035))):
            v = bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)['verts']
            for p in v: p.co = Vector((p.co.x * r[0], p.co.y * r[1], p.co.z * r[2])) + Vector(d) + c
        soft(bm, spec['hat'], 2, .009, 3, 1300, .004)
        q = P[-1]; q['p'] += q['n'] * (rng.random((len(q['p']), 1)) * .006); q['c'] *= .82 + rng.random((len(q['p']), 1)) * .36
    cloth = BVHTree.FromPolygons(T['p'].tolist(), T['f'].tolist())
    def sew(mark, c, n, up, size, round_=False):
        W2, N2, F2, G2 = moulded(cloth, c, n, up, size, round_, lift=.0035); piece(W2, N2, np.c_[(G2[:, 0] + 1) / 2, (G2[:, 1] + 1) / 2], np.ones((len(W2), 3)), F2, T['b'][((W2[:, None] - T['p'][None]) ** 2).sum(2).argmin(1)], mark)
    for k, s in (('l', 1),):   # the flag on the left shoulder, turned a little to the front
        a, b = at(f'upperarm_{k}'), at(f'lowerarm_{k}'); d = (b - a).normalized(); f = d.cross(Vector((1, 0, 0))); sew('flag:' + spec['flag'], a + (b - a) * (.42 if long else .3), Vector((s * .85, 0, 0)) + f * .5, -d, (.078, .052))
    if prop != 'bag':
        up = lean @ Vector((0, 0, 1)); f = lean @ Vector((0, -1, .12)); mid = chest + up * .012
        if spec.get('tag'): sew('tag:' + spec['tag'], mid + Vector((.082, 0, 0)), f + Vector((.3, 0, 0)), up, (.078, .0256))
        if spec.get('patch'): sew('patch:' + spec['patch'], mid + Vector((-.082, 0, 0)), f - Vector((.3, 0, 0)), up, (.074, .074) if long else (.06, .06), True)
    # how much open air each point sees
    V = np.concatenate([q['p'] for q in P]); N = np.concatenate([q['n'] for q in P]); o = np.cumsum([0] + [len(q['p']) for q in P]); F = np.concatenate([q['f'] + o[i] for i, q in enumerate(P)])
    tree = BVHTree.FromPolygons(V.tolist(), F.tolist()); rng = np.random.default_rng(1); dirs = rng.normal(size=(40, 3)); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True); ao = np.empty(len(V))
    for i in range(len(V)):
        n = N[i]; p = Vector(V[i] + n * .004); hit = tot = 0
        for d in dirs:
            c = d @ n; d = d if c > 0 else -d; c = abs(c); tot += c
            h = tree.ray_cast(p, Vector(d), .45)
            if h[0] is not None: hit += c * (1 - h[3] / .45)
        ao[i] = 1 - hit / tot
    j0 = (at('thigh_l') + at('thigh_r')) / 2; org = np.array([0, j0.y, j0.z + .03]); page = lambda v: np.c_[v[:, 0], v[:, 2], -v[:, 1]]
    J = [at('pelvis'), at('spine_01'), at('head')] + [at(f'{b}_{s}') for s in 'lr' for b in ('upperarm', 'lowerarm')] + [at(f'{b}_{s}') for s in 'lr' for b in ('thigh', 'calf')]
    Path(out).mkdir(parents=True, exist_ok=True)
    np.savez(Path(out) / f'{name}.npz', p=page(V - org), n=page(N), f=F, uv=np.concatenate([q['uv'] for q in P]), c=np.concatenate([q['c'] for q in P]) * (.42 + .58 * ao[:, None] ** .8), b=np.concatenate([q['b'] for q in P]), j=page(np.array([v[:] for v in J]) - org))
    print('DONE', name, len(V), 'points', len(F), 'triangles', [len(q['p']) for q in P])


def picture():
    """The shared picture: faces, hair, eyes and cloth, with the cloth in greys so the page can colour it."""
    from PIL import Image
    import people_lib as L
    im = np.zeros((H, W, 4), np.float32)
    def tex(p): return Image.open(p).convert('RGBA')
    def put(box, t): x, y, w, h = ATLAS[box]; im[y:y + h, x:x + w] = np.asarray(t.resize((w, h), Image.LANCZOS), np.float32) / 255
    def grey(t, mean, alpha=True):
        a = np.asarray(t, np.float32) / 255; g = a[:, :, :3] @ (.3, .59, .11); on = a[:, :, 3] > .4; g = np.clip(g / max(g[on].mean(), .02) * mean, 0, 1); a = np.dstack([g, g, g, a[:, :, 3] if alpha else np.ones_like(g)])
        return Image.fromarray((a * 255).astype(np.uint8))
    for s in SKINS: d = L.data(f'skins/{s}'); t = tex(d / L.mhmat(next(d.glob('*.mhmat')))['diffuseTexture']); t.putalpha(255); put(f'skin:{s}', t)
    for k in ATLAS:
        a, _, n = k.partition(':')
        if a not in ('hair', 'cloth'): continue
        f = L.data(f'community:{n}' if n in L.COMMUNITY else f'{"hair" if a == "hair" else "clothes"}/{n}/{n}.mhclo').parent; m = L.mhmat(next(f.glob('*.mhmat'))); put(k, grey(tex(f / m['diffuseTexture']), .8 if a == 'hair' else .86, a == 'hair'))
    for e in ('brown', 'blue', 'green', 'grey'): t = tex(L.data(f'eyes/materials/{e}_eye.png')); t.putalpha(255); put(f'eye:{e}', t)
    for k, f in (('brow', 'eyebrows/eyebrow001'), ('lash', 'eyelashes/eyelashes01')): d = L.data(f'{f}/{f.split("/")[1]}.mhclo').parent; put(k, grey(tex(d / L.mhmat(next(d.glob('*.mhmat')))['diffuseTexture']), .85))
    x, y, w, h = ATLAS['white']; im[y:y + h, x:x + w] = 1; marks = Image.open(OUT / 'marks.webp').convert('RGBA')
    for m, (x, y, w, h) in MARKS.items():
        if ':' in m and m in ATLAS: put(m, marks.crop((x, y, x + w, y + h)))
    # colour bleeds past every cut-out edge, so small sizes don't show a dark rim
    from scipy import ndimage
    solid = im[:, :, 3] > .3; idx = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True); im[:, :, :3] = np.where(solid[:, :, None], im[:, :, :3], im[idx[0], idx[1], :3])
    OUT.mkdir(parents=True, exist_ok=True); Image.fromarray((im * 255).astype(np.uint8)).save(OUT / 'people.webp', quality=82, method=6, exact=True); print('picture', (OUT / 'people.webp').stat().st_size)


def columns(p, n, uv, c, f, b=None, j=None):
    """One figure the way station.py writes its own models: each column as steps from the point before, low bytes first."""
    def col(a, size): d = np.diff(np.round(a).astype(np.int64), axis=0, prepend=0).T.reshape(-1) & (256 ** size - 1); return b''.join(((d >> (8 * k)) & 255).astype(np.uint8).tobytes() for k in range(size))
    lo, hi = p.min(0), p.max(0); o = np.lexsort((np.round((p[:, 0] - lo[0]) * 25), np.round((p[:, 2] - lo[2]) * 25), np.round((p[:, 1] - lo[1]) * 40)))   # neighbours next to each other, so the numbers change slowly
    back = np.empty(len(p), int); back[o] = np.arange(len(p)); tri = back[f]; tri = tri[np.argsort(tri.min(1))]; head = dict(n=len(p), t=len(tri), lo=lo.round(4).tolist(), size=(hi - lo).round(4).tolist())
    out = col((p[o] - lo) / (hi - lo) * 65535, 2) + col(n[o] * 127 + 128, 1) + col(uv[o].clip(0, 1) * 65535, 2) + col(c[o].clip(0, 1) * 255, 1)
    if j is not None: two = np.argsort(-b, 1)[:, :2]; w = np.take_along_axis(b, two, 1); w = w[:, 0] / np.maximum(w.sum(1), 1e-6); out += col(np.c_[two[o], np.round(w[o] * 255)], 1); head['j'] = j.round(4).tolist()
    return head, out + col(tri.reshape(-1, 1), 2)


def save(path, head, body):
    h = json.dumps(head, separators=(',', ':')).encode(); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(gzip.compress(struct.pack('<I', len(h)) + h + body, 9, mtime=0)); print(path.name, path.stat().st_size, {k: (v['n'], v['t']) for k, v in head.items()})


def pack(src):
    for st in sorted({n.split('-')[0] for n in PEOPLE}):
        head, body = {}, b''
        for name in [n for n in PEOPLE if n.split('-')[0] == st]: d = np.load(Path(src) / f'{name}.npz'); h, b = columns(d['p'], d['n'], d['uv'], d['c'], d['f'], d['b'], d['j']); head[name.split('-')[1]] = h; body += b
        save(OUT / f'{st}.bin.gz', head, body)


if __name__ == '__main__':
    sys.path.insert(0, str(Path(__file__).resolve().parent)); a = sys.argv[1:]
    if a[0] == 'person': make(a[1], a[2])
    if a[0] == 'picture': picture()
    if a[0] == 'pack': pack(a[1])
