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
# The picture every figure shares: (x, y, width, height) out of 2048 x 1536
SKINS = ['young_caucasian_male', 'middleage_caucasian_male', 'young_african_male', 'young_asian_male', 'young_caucasian_female', 'young_asian_female']
ATLAS = {f'skin:{s}': (256 * i, 0, 256, 256) for i, s in enumerate(SKINS)}
ATLAS |= {'hair:short01': (0, 1024, 512, 512), 'hair:short02': (512, 1024, 512, 512), 'hair:short04': (1024, 1024, 512, 512), 'hair:mhair02': (1536, 1024, 512, 512), 'hair:ponytail01': (1024, 256, 512, 512)}
ATLAS |= {'cloth:polo': (0, 512, 512, 512), 'cloth:cargo_pants': (512, 512, 512, 512), 'cloth:tee_tucked': (1536, 0, 256, 256), 'cloth:sweater': (1536, 256, 512, 512)}
ATLAS |= {f'eye:{e}': (1792 + 64 * i, 0, 64, 64) for i, e in enumerate(['brown', 'blue', 'green', 'grey'])}
ATLAS |= {'brow': (1792, 64, 256, 96), 'lash': (1792, 160, 256, 96), 'white': (1984, 900, 32, 32)}
MARKS = json.loads((Path(__file__).parent / 'marks.json').read_text())   # the crews' flags, tags and patches, copied smaller from marks.webp
_k = lambda a: [m for m in MARKS if m.startswith(a)]; _tags = [m for m in _k('tag') if m != 'tag:russia']
ATLAS |= {m: (1024 + 128 * i, 768, 128, 128) for i, m in enumerate(m for m in _k('patch') if m != 'patch:feitian')} | {m: (1024 + 96 * i, 896, 96, 64) for i, m in enumerate(_k('flag'))}
ATLAS |= {m: ((1792 + 128 * (i % 2), 768 + 43 * (i // 2)) if i < 6 else (1024 + 128 * (i - 6), 964)) + (128, 42) for i, m in enumerate(_tags)}
W, H = 2048, 1536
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


def welded(p):   # points that share a place, so a seam moves as one
    return np.unique(np.round(p * 1e5).astype(int), axis=0, return_inverse=True)[1].ravel()


def normals(q):
    """Smooth normals for one piece, worked out again after its points have moved."""
    k = welded(q['p']); t = np.cross(q['p'][q['f'][:, 1]] - q['p'][q['f'][:, 0]], q['p'][q['f'][:, 2]] - q['p'][q['f'][:, 0]]); n = np.zeros((k.max() + 1, 3))
    for j in range(3): np.add.at(n, k[q['f'][:, j]], t)
    n = n[k]; q['n'] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def clear(q, tree, gap, reach=.05, where=None, spread=3):
    """Pushes a piece of cloth out until it lies `gap` clear of what it covers, and eases its neighbours along."""
    from mathutils import Vector
    k = welded(q['p']); m = k.max() + 1; at = np.zeros((m, 3)); at[k] = q['p']; on = np.ones(m, bool) if where is None else np.zeros(m, bool)
    if where is not None: on[k[where(q['p'])]] = True
    E = np.unique(np.sort(np.concatenate([k[q['f'][:, [a, b]]] for a, b in ((0, 1), (1, 2), (2, 0))]), 1), axis=0); deg = np.maximum(np.bincount(E.ravel(), minlength=m), 1)[:, None]
    face = np.zeros((m, 3)); face[k] = q['n']; face = [Vector(v) for v in face]
    for _ in range(3):
        d = np.zeros((m, 3))
        for i in np.flatnonzero(on):
            h, n, _, far = tree.find_nearest(Vector(at[i]))
            if h is None or far > reach or face[i].dot(n) < -.15: continue   # the inside of a fold stays inside
            s = (Vector(at[i]) - h).dot(n)
            if s < gap: d[i] = np.array(n) * (gap - s)
        e = d.copy()
        for _ in range(spread):
            a = np.zeros((m, 3)); np.add.at(a, E[:, 0], e[E[:, 1]]); np.add.at(a, E[:, 1], e[E[:, 0]]); a /= deg; far = np.linalg.norm(a, axis=1) > np.linalg.norm(e, axis=1); e[far] = a[far] * .9
        at += np.where((np.linalg.norm(d, axis=1) > 0)[:, None], d, e)
    q['p'] = at[k]; normals(q)


def lip(q, deep=.011):
    """Turns every open edge of a piece of cloth in a little, so it has a thickness instead of ending like paper."""
    k = welded(q['p']); e = np.concatenate([q['f'][:, [a, b]] for a, b in ((0, 1), (1, 2), (2, 0))]); u, i, n = np.unique(np.sort(k[e], 1), axis=0, return_index=True, return_counts=True); e = e[i[n == 1]]
    v, j = np.unique(e, return_inverse=True); j = j.reshape(-1, 2) + len(q['p']); q['p'] = np.concatenate([q['p'], q['p'][v] - q['n'][v] * deep])
    for c in ('uv', 'c', 'b'): q[c] = np.concatenate([q[c], q[c][v]])
    q['f'] = np.concatenate([q['f'], np.c_[e[:, 1], e[:, 0], j[:, 0]], np.c_[e[:, 1], j[:, 0], j[:, 1]]]); normals(q)


def shared():
    from PIL import Image
    return np.asarray(Image.open(OUT / 'people.webp').convert('RGBA'), np.float32) / 255


def plain(uv):   # the spot whose cloth is the most ordinary, so a band never picks up a seam or a print
    a = shared(); g = a[np.clip(((1 - uv[:, 1]) * H).astype(int), 0, H - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1)]; g = g[:, :3].mean(1); return uv[np.argmin(np.abs(g - np.quantile(g, .6)))]


def ribbed(T, rows, n, A):
    """A knitted band as part of a top: rows of (along, out) round a centre line, coloured in ribs."""
    r = len(rows); G = np.array(rows).reshape(-1, 3); i = (np.arange(r - 1)[:, None] * n + np.arange(n)).ravel(); j = (np.arange(r - 1)[:, None] * n + (np.arange(n) + 1) % n).ravel(); f = np.concatenate([np.c_[i, j, j + n], np.c_[i, j + n, i + n]])
    near = np.array([np.argmin(((T['p'] - p) ** 2).sum(1)) for p in G]); q = dict(p=G, n=np.zeros_like(G), f=f, uv=np.repeat(plain(T['uv'][near])[None], len(G), 0), b=T['b'][near], c=T['c'][near] * np.tile(np.where(np.arange(n) % 2, 1.0, .8), r)[:, None]); normals(q)
    first = slice(0, 2 * n); mid = q['p'].mean(0)
    if (((q['p'] - mid) - np.outer((q['p'] - mid) @ A, A))[first] * q['n'][first]).sum() < 0: q['f'] = q['f'][:, ::-1]; q['n'] *= -1
    k = len(T['p'])
    for c in ('p', 'n', 'uv', 'c', 'b'): T[c] = np.concatenate([T[c], q[c]])
    T['f'] = np.concatenate([T['f'], q['f'] + k])


def rim(T, flesh, which, c, d, long, fat, arms, legs):
    """Finishes one end of a long-sleeved top with a knitted band: a cuff (l, r), the hem or the neck."""
    from scipy.ndimage import gaussian_filter1d as soft
    d = np.array(d); aw = lambda b: b[:, 3:7].sum(1); own = (aw(T['b']) < .35) if len(which) > 1 else T['b'][:, 4 if which == 'l' else 6] > .3
    k = welded(T['p']); e = np.concatenate([T['f'][:, [x, y]] for x, y in ((0, 1), (1, 2), (2, 0))]); u, i, m = np.unique(np.sort(k[e], 1), axis=0, return_index=True, return_counts=True); edge = np.unique(e[i[m == 1]]); edge = edge[own[edge]]; E = T['p'][edge]
    along = E @ d; E = E[along > along.max() - (.1 if which == 'neck' else .04)]
    if which == 'neck': E = E[np.linalg.norm(E - np.median(E, 0), axis=1) < .16]
    c = np.array(c) if c is not None else (E.max(0) + E.min(0)) / 2
    c = c - d * ((c - E.mean(0)) @ d); u = np.cross(d, [1, 0, 0] if abs(d[0]) < .8 else [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(d, u); n = 48 if len(which) == 1 else 96; t = np.arange(n) / n * math.tau
    polar = lambda p: (np.arctan2((p - c) @ v, (p - c) @ u) % math.tau, np.hypot((p - c) @ u, (p - c) @ v), (p - c) @ d)
    def around(p, pick, wide=.22, most=.85):   # a smooth value all the way round, from scattered points
        a, r, z = polar(p); x = r if pick == 'r' else z; o = np.array([np.nan if not (on := np.abs((a - q + math.pi) % math.tau - math.pi) < wide).any() else np.quantile(x[on], most) if pick == 'r' else x[on].mean() for q in t]); bad = np.isnan(o)
        if bad.any(): o[bad] = np.interp(t[bad], t[~bad], o[~bad], period=math.tau)
        return soft(o, n / 32, mode='wrap')
    P = lambda r, z: c + np.outer(np.cos(t), u) * r[:, None] + np.outer(np.sin(t), v) * r[:, None] + d * (z[:, None] if np.ndim(z) else z)
    if which == 'neck':
        r = around(E, 'r'); z = around(E, 'z'); h = .02 + fat * .8; w = .0045 + fat * .4; prof = [(.006, -h), (w + .003, -h * .55), (w + .002, 0), (w * .4, .006 + fat * .3), (-w * .6, .003), (-w, -.012), (-w, -h - .012)]
        a, q, y = polar(T['p']); y = y - np.interp(a, t, z, period=math.tau); lim = np.interp(a, t, r, period=math.tau); in_ = own & (y > -h * .8) & (y < .06) & (q < lim + w + fat * 1.2)   # the cloth's own edge goes inside the band
        s_ = np.minimum(1, (lim - w * .3) / np.maximum(q, 1e-6))[in_, None]; o = T['p'][in_] - c; ax = np.outer(o @ d, d); T['p'][in_] = c + ax + (o - ax) * s_ - np.outer(np.maximum(y[in_] + .006, 0), d); T['f'] = T['f'][~in_[T['f']].all(1)]
        ribbed(T, [P(r + o, z + a) for o, a in prof], n, d); return
    a, r, z = polar(T['p']); top = own & (z > -long * 1.25) & (z < .03); cloth = T['p'][top & (z > -long * 1.25) & (z < -long * .7)]; a2, r2, z2 = polar(flesh); near = flesh[(np.abs(z2 + long / 2) < long * .7) & (r2 < (.075 if len(which) == 1 else .3))]
    R = around(cloth if len(cloth) > 8 else T['p'][top], 'r') + .002
    if len(which) == 1: skin = around(flesh[(z2 > -.028) & (z2 < .004) & (r2 < .07)], 'r'); F = around(near, 'r') + .004 + fat * .6; R0 = np.maximum(R, F); R1 = np.maximum(F, R0 * .8)
    else: low = around(T['p'][top & (z > -long * .5)], 'r'); hips = legs['p'][legs['b'][:, 0] > .4]; hips = hips[np.abs((hips - c) @ d + long / 2) < long * .7]; R0 = np.maximum(R, around(hips, 'r', .12, 1) + .003) + .002; R1 = np.maximum(low + .001, R0 * .97)
    # the cloth's own end tucks in under the band; a sleeve's is cut off first
    cut = top & (z > -long * .8) & (len(which) == 1); T['f'] = T['f'][~cut[T['f']].any(1)]; tuck = top & (z > -long * 1.05) & ~cut; lim = np.interp(a[tuck], t, np.minimum(R0, R1) - .007, period=math.tau) * np.where(z[tuck] < -long * .9, 1.01, 1); f = np.minimum(1, lim / np.maximum(r[tuck], 1e-6)); q = T['p'][tuck] - c; h = q @ d; ax = np.outer(h, d); T['p'][tuck] = c + np.outer(np.minimum(h, -.012), d) + (q - ax) * f[:, None]
    puff = .003 + fat * .3; prof = [(R0 - .004, -long - .004), (R0 + .001, -long), (R0 * .7 + R1 * .3 + puff, -long * .7), (R0 * .3 + R1 * .7 + puff, -long * .3), (R1 + .002, -.002), (R1 - .001, .002), (R1 - .005, -.001)] + ([(R1 * .5 + skin * .5, -.01), (skin * .95, -.013)] if len(which) == 1 else [(R1 - .008, -.02)])
    ribbed(T, [P(x, y) for x, y in prof], n, d)
    if len(which) == 1: a, r, z = polar(arms['p']); gone = (arms['b'][:, 4 if which == 'l' else 6] > .3) & (z < -.03) & (r < .12); arms['f'] = arms['f'][~gone[arms['f']].all(1)]
    if len(which) == 1:   # the wrist just inside the cuff takes the hand's own colour, and is round
        mine = (arms['b'][:, 4 if which == 'l' else 6] > .3) & (r < .12); w = mine & (z < .014); arms['c'][w] = np.median(arms['c'][mine & (z > .014) & (z < .05)], 0); x = arms['p'][w] - c; x -= np.outer(x @ d, d); arms['n'][w] = x / np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-6)


def hide(q, tree, depth=.05):
    """Drops the triangles that cloth covers completely."""
    from mathutils import Vector
    c = np.array([(h := tree.ray_cast(Vector(p + n * .0005), Vector(n), depth))[0] is not None and h[1].dot(Vector(n)) > .2 for p, n in zip(q['p'], q['n'])]); q['f'] = q['f'][~c[q['f']].all(1)]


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
    body = human.copy(); body.data = human.data.copy(); sc().collection.objects.link(body)   # what the clothes must stay outside of
    bm = bmesh.new(); bm.from_mesh(human.data); dl = bm.verts.layers.deform.active; gn = {g.index: g.name for g in human.vertex_groups}
    def lead(v): w = [(x, gn[i]) for i, x in v[dl].items() if gn[i] in rig.data.bones]; return max(w)[1] if w else ''
    long = spec['clothes'][0] is LONG; keepers = ('head', 'neck', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb', 'foot', 'ball') + (() if long else ('upperarm',))
    wrist = {k: rig.data.bones[f'hand_{k}'].head_local for k in 'lr'}; sleeve = lambda v: long and lead(v).startswith('lowerarm') and (rig.matrix_world.inverted() @ human.matrix_world @ v.co - wrist[lead(v)[-1]]).length * rig.matrix_world.median_scale > .075
    gone = [v for v in bm.verts if sleeve(v) or not lead(v).startswith(keepers) and not (lead(v).startswith(('spine_03', 'clavicle')) and (rig.matrix_world.inverted() @ human.matrix_world @ v.co).z * rig.matrix_world.median_scale > (rig.data.bones['neck_01'].head_local.z * rig.matrix_world.median_scale - .09))]
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(human.data); bm.free()
    head = human.vertex_groups.new(name='keep'); hb = rig.data.bones['head'].head_local.z
    head.add([v.index for v in human.data.vertices if (human.matrix_world @ v.co).z > (rig.matrix_world @ Vector((0, 0, hb))).z - .01], 1, 'REPLACE')
    print('kept', len(human.data.vertices))
    thin(human, .45)
    def trim(o, parts, co, no):
        """Cuts cloth off clean at a plane: the hem of a shirt, a cuff, the end of a trouser leg."""
        bm = bmesh.new(); bm.from_mesh(o.data); dl = bm.verts.layers.deform.active; ids = {g.index for g in o.vertex_groups if g.name.startswith(parts)}; mi = o.matrix_world.inverted(); u = 1 / o.matrix_world.median_scale; c = mi @ co; n = (mi.to_3x3() @ no).normalized()
        V = {v for v in bm.verts if sum(w for i, w in v[dl].items() if i in ids) > .3 and (v.co - c).length < .4 * u}; fs = [q for q in bm.faces if all(v in V for v in q.verts)]; es = list({e for q in fs for e in q.edges})
        bmesh.ops.bisect_plane(bm, geom=list(V) + es + fs, plane_co=c, plane_no=n, clear_outer=True)
        bm.normal_update(); bm.to_mesh(o.data); bm.free()
    bone = lambda b: rig.matrix_world @ rig.data.bones[b].head_local
    for o, k in kind.items():
        if k == 'hair' and len(o.data.vertices) > 2200: thin(o, 2200 / len(o.data.vertices))
        if k == 'top' and spec['clothes'][0] is TEE:   # a tucked shirt goes on down inside the trousers, so a stride never opens a gap
            bm = bmesh.new(); bm.from_mesh(o.data); low = min(v.co.z for v in bm.verts); u = 1 / o.matrix_world.median_scale; E = [e for e in bm.edges if e.is_boundary and max(v.co.z for v in e.verts) < low + .05 * u]
            for _ in range(3):
                g = bmesh.ops.extrude_edge_only(bm, edges=E)['geom']; E = [e for e in g if isinstance(e, bmesh.types.BMEdge) and e.is_boundary and all(v in g for v in e.verts)]; q = [v for v in g if isinstance(v, bmesh.types.BMVert)]; m = sum((v.co for v in q), Vector()) / len(q)
                for v in q: v.co = Vector((m.x + (v.co.x - m.x) * .97, m.y + (v.co.y - m.y) * .97, v.co.z - .035 * u))
            bm.to_mesh(o.data); bm.free()
        if k == 'bottom':
            m = o.modifiers.new('sub', 'SUBSURF'); m.levels = 1; act(o); bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0); bpy.ops.object.modifier_apply(modifier=m.name)
        if k == 'bottom':
            if spec['clothes'][0] is TEE:   # up over the tucked-in edge
                bm = bmesh.new(); bm.from_mesh(o.data); top = max(v.co.z for v in bm.verts); u = 1 / o.matrix_world.median_scale; g = bmesh.ops.extrude_edge_only(bm, edges=[e for e in bm.edges if e.is_boundary and min(v.co.z for v in e.verts) > top - .08 * u])['geom']
                mid = np.mean([v.co.y for v in g if isinstance(v, bmesh.types.BMVert)])
                for v in g:
                    if isinstance(v, bmesh.types.BMVert): v.co.z += .04 * u; v.co.x *= .95; v.co.y = mid + (v.co.y - mid) * .95
                bm.to_mesh(o.data); bm.free()
            for q in 'lr': d = (bone(f'foot_{q}') - bone(f'calf_{q}')).normalized(); trim(o, (f'calf_{q}', f'foot_{q}', f'ball_{q}'), bone(f'foot_{q}') - d * .015, d)
        if k == 'top' and spec['clothes'][0] is not TEE:   # a straight hem above the legs, so they can bend without tearing it
            trim(o, ('pelvis', 'spine', 'thigh'), Vector((0, bone('pelvis').y, bone('thigh_l').z + .045)), Vector((0, 0, -1))); hem = bone('spine_01').z
            for v in o.data.vertices: v.co += v.normal * .008 * min(1, max(0, (hem - (o.matrix_world @ v.co).z) / .06)) / o.matrix_world.median_scale
        if k == 'top' and long:
            for q in 'lr': d = (bone(f'hand_{q}') - bone(f'lowerarm_{q}')).normalized(); trim(o, (f'lowerarm_{q}', f'hand_{q}', f'index', f'thumb', f'middle', f'ring', f'pinky'), bone(f'hand_{q}') - d * .012, d)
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
    tilt = lambda: (rig.pose.bones['head'].matrix @ rig.data.bones['head'].matrix_local.inverted()).to_3x3()   # how far the head has turned
    prop = spec.get('prop'); chest = (at('spine_03') + at('neck_01')) / 2
    if spec['pose'] == 'type': desk = Vector((0, chest.y - .43, chest.z - .3)); grab('l', desk + Vector((.1, .15, .095)), (.5, .3, -1)); grab('r', desk + Vector((-.1, .15, .095)), (-.5, .3, -1))
    if prop == 'pouch': drink = at('head') + Vector((.02, -.225, -.1)); grab('l', drink + Vector((.075, .035, -.115)), (.7, .1, -1))
    if prop == 'guitar':
        from mathutils import Matrix
        d = Vector((.9, -.18, .3)).normalized(); f = Vector((.12, -1, .12)); f = (f - d * f.dot(d)).normalized(); gq = Matrix((d, d.cross(f) * -1, f)).transposed(); gq.col[1] = f.cross(d); gq = gq.to_quaternion(); go = Vector((-.07, chest.y - .235, chest.z - .27))
        grab('r', go + gq @ Vector((-.09, .1, .1)), (-1, .5, .1)); grab('l', go + gq @ Vector((.47, -.03, -.036)), (.7, .2, -1))
    for i, k in enumerate('lr'):   # turn the palm the way it should face, then let the fingers curl
        ax = (at(f'hand_{k}') - at(f'lowerarm_{k}')).normalized()
        def palm(): f = at(f'middle_01_{k}') - at(f'hand_{k}'); w = at(f'index_01_{k}') - at(f'pinky_01_{k}'); n = f.cross(w); return (n if k == 'l' else -n).normalized()
        want = Vector(pose['palm'][i]); want = (want - ax * want.dot(ax)).normalized(); now = palm(); now = (now - ax * now.dot(ax)).normalized()
        ang = math.atan2(ax.dot(now.cross(want)), now.dot(want)); L.turn(rig, f'lowerarm_{k}', ax, ang * .6); L.turn(rig, f'hand_{k}', ax, ang * .4)
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            for j in (1, 2, 3):
                b = f'{f}_0{j}_{k}'
                if b not in rig.pose.bones: continue
                d = (at(b, 'tail') - at(b)).normalized(); hinge = d.cross(palm()); a = (.28 if f != 'thumb' else .12) * (1.7 if spec['pose'] in ('sip', 'run') else .55 if spec['pose'] == 'type' and j > 1 else 2.3 if prop == 'guitar' and k == 'l' else 1)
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
            emit(hd, skin, one('#ffffff')); face_ = P[-1]
            gl = spec.get('glove')
            emit(tl[zt == 1], 'white', one(gl) if gl else lambda l, v: sample(o, uv[l]), False)
            if gl: P[-1]['p'] += P[-1]['n'] * .006
            arms = P[-1]
            feet = [(co, [lv[t] for t in tl[(zt == 2) & (B[lv[tl]][:, :, j].min(1) > .4)]], j) for j in (8, 10)]
        elif k == 'eye': emit(tl, 'eye:' + spec.get('eyes', 'brown'), one('#ffffff'))
        elif k in ('brow', 'lash'): emit(tl, k, one(spec.get('hairColour', '#2a1c14') if k == 'brow' else '#1a1310'))
        elif k == 'hair':
            if spec.get('hat'): h = (co[lv[tl]] - np.array(at('head'))) @ np.array(tilt()); tl = tl[(h[:, :, 2] < np.interp(h[:, :, 1], [0, .06], [.066, .04])).all(1) & (h[:, :, 1].min(1) > .004)]   # only what shows below a hat, behind the ears
            emit(tl, 'hair:' + spec['hair'], one(spec['hairColour'])); hairs = P[-1]
        else:
            g = spec['clothes'][0 if k == 'top' else 1][0]; box = 'cloth:' + g
            if spec.get('plain') and k == 'top': box = 'white'
            emit(tl, box, one(spec['top'] if k == 'top' else spec['leg']), box != 'white')
            if k == 'top': T = P[-1]
            else: trousers = P[-1]
        e.to_mesh_clear()
    # nothing pokes through: trousers clear the body, a shirt clears both, and skin that cloth covers goes
    of = lambda q: BVHTree.FromPolygons(q['p'].tolist(), q['f'].tolist()); e = body.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); mt = np.array(e.matrix_world); flesh_p = np.array([v.co[:] for v in me.vertices]) @ mt[:3, :3].T + mt[:3, 3]
    flesh_f = [t.vertices[:] for t in me.loop_triangles]; flesh = BVHTree.FromPolygons(flesh_p.tolist(), flesh_f); e.to_mesh_clear(); bpy.data.objects.remove(body); fat = spec.get('bulk', 0)
    clear(trousers, flesh, .006 + fat * .4)
    clear(T, flesh, (.004 if spec['clothes'][0] is TEE else .008) + fat * .6)
    if spec['clothes'][0] is TEE: waist = at('spine_01').z; clear(trousers, of(T), .005, where=lambda p: p[:, 2] > waist - .12)
    else: clear(T, of(trousers), .007)
    if spec.get('glove'): clear(T, of(arms), .006)
    if long:   # knitted cuffs, a waistband and a round collar, made here: the cloth's own edges tear when the arms bend
        up = (at('head') - at('neck_01')).normalized(); L_ = .045 + fat
        ends = [(q[-1], at(f'hand_{q[-1]}'), (at(f'hand_{q[-1]}') - at(f'lowerarm_{q[-1]}')).normalized()) for q in ('l', 'r')] + [('hem', None, Vector((0, 0, -1))), ('neck', None, up)]
        for which, c, d in ends: rim(T, flesh_p, which, c, d, L_, fat, arms, trousers)
        if spec['pose'] == 'run':   # legs that swing: what is under the waistband stays with the hips, or it pokes out as the thigh moves
            y = trousers['p'][:, 2]; k = np.clip((y - np.quantile(T['p'][np.unique(T['f'])][:, 2], .02) + .01) / .03, 0, 1)[:, None]; trousers['b'] = trousers['b'] * (1 - k) + np.eye(trousers['b'].shape[1])[0] * k; h = T['b'][:, 7:].sum(1); T['b'][:, 7:] = 0; T['b'][:, 0] += h
    else: lip(T)
    lip(trousers); hide(arms, of(T), .035); hide(trousers, of(T), .03)
    if spec['clothes'][0] is TEE: hide(T, of(trousers), .05)
    # a soft hairline: skin takes a little of the hair's colour where the hair lies on it
    tree = of(hairs); seen = shared()[:, :, 3]; mid = hairs['uv'][hairs['f']].mean(1); there = np.array([seen[max(0, int((1 - y) * H) - 5):int((1 - y) * H) + 6, max(0, int(x * W) - 5):int(x * W) + 6].mean() for x, y in mid])
    for i, p in enumerate(face_['p']):
        h, _, at_, far = tree.find_nearest(Vector(p))
        if h is not None and far < .012 and (h - Vector(p)).dot(Vector(face_['n'][i])) > -.002: face_['c'][i] = face_['c'][i] * (1 - (k := .5 * (1 - far / .012) * max(0, there[at_] * 1.6 - .6))) + srgb(spec['hairColour']) * k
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
    def sheet(G, col, bone, wrap=False, out=None):   # a grid of points as one smooth piece of cloth; `out` is a point its outside faces away from
        r, c = G.shape[:2]; w = c if wrap else c - 1; i = (np.arange(r - 1)[:, None] * c + np.arange(w)).ravel(); j = (np.arange(r - 1)[:, None] * c + (np.arange(w) + 1) % c).ravel(); f = np.concatenate([np.c_[i, j, j + c], np.c_[i, j + c, i + c]]); b = np.zeros((r * c, 11)); b[:, bone] = 1
        piece(G.reshape(-1, 3), np.zeros((r * c, 3)), [], np.broadcast_to(col, G.shape).reshape(-1, 3), f, b, 'white'); q = P[-1]; normals(q); o = q['p'].mean(0) if out is None else np.array(out)
        if ((q['p'] - o) * q['n']).sum() < 0: q['f'] = q['f'][:, ::-1]; q['n'] *= -1
        return q
    def prim(op, colour, bone, loc, scale, rot=None, bevel=.004, smooth=False, **kw):
        getattr(bpy.ops.mesh, f'primitive_{op}_add')(**kw); o = bpy.context.active_object; o.scale = scale; o.location = loc
        if rot is not None: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = rot
        bpy.context.view_layer.update(); act(o); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        if bevel: m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; m.limit_method = 'ANGLE'
        if smooth: bpy.ops.object.shade_smooth()
        bpy.context.view_layer.update(); solid(o, colour, bone)
    for co, tris, j in feet if prop != 'bag' else []:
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
        from scipy.interpolate import PchipInterpolator as Curve
        from scipy.ndimage import gaussian_filter as blur
        green, cream, web = srgb('#6d8a69'), srgb('#d9d0b8'), srgb('#39465c'); nk = at('neck_01'); sh = at('upperarm_l'); core = flesh_p[(np.abs(flesh_p[:, 0]) < .1) & (flesh_p[:, 1] > sh.y - .19)]; hip = at('thigh_l').z; knee = at('calf_l').z; toe = flesh_p[:, 2].min(); wall = flesh_p[flesh_p[:, 2] > hip][:, 1].max() + .022
        # how wide it is and where its front lies at each height, from the toes to the neck; the back is flat against the wall
        wide = abs(sh.x) + .085; keys = [toe - .045, toe - .02, toe + .06, knee, hip, sh.z - .2, sh.z - .06, sh.z + .03, max(nk.z - .012, sh.z + .06), max(nk.z + .022, sh.z + .09)]; width = Curve(keys, [.1, .15, .172, .188, .228, wide - .008, wide, wide - .035, .115, .084])
        near = lambda z: (core[np.abs(core[:, 2] - z) < .05][:, 1].min() if (np.abs(core[:, 2] - z) < .05).any() else 0) - .022
        neck_y = at('neck_01').y - .078; front = Curve(keys, [wall - .06, near(toe + .02) + .01, near(toe + .06), near(knee) - .012, near(hip) - .012, near(sh.z - .2), near(sh.z - .06), near(sh.z - .03), neck_y - .012, neck_y]); belts = [sh.z - .235, hip - .03, knee - .12]
        zs = np.linspace(keys[0], keys[-1], 76); na = 64; ang = np.arange(na) / na * math.tau; rng = np.random.default_rng(5); crease = blur(rng.normal(size=(len(zs), na)), (5, 2.2), mode=('nearest', 'wrap')); crease /= crease.std(); G = []; tint = []
        def ring(z, grow=0, row=0):
            w, y0 = float(width(z)) + grow, float(front(z)) - grow; up = max(0, min(1, (z - sh.z) / (nk.z - sh.z))); y1 = wall - up * .02; yc = y0 * .45 + y1 * .55; k = sum(math.exp(-((z - q) / .03) ** 2) for q in belts); pin = 1 - k * .05; out = []
            for j, t in enumerate(ang):
                sx, cy = math.sin(t), math.cos(t); x = w * math.copysign(abs(sx) ** .84, sx); y = yc - (yc - y0) * pin * cy ** .8 if cy > 0 else yc + (y1 - yc) * (-cy) ** .34
                fold = (.0045 * crease[row, j] + .006 * sum(math.exp(-abs(z - q) / .07) for q in belts) * math.sin(t * 13 + 2 * math.sin(z * 9))) * (cy > -.2) * (1 - up); out.append([x * (1 + fold * 2), y - fold * max(cy, 0), z])
            return out
        G.append([[0, wall - .035, keys[0] - .004]] * na); tint.append(green)
        for r, z in enumerate(zs): G.append(ring(z, 0, r)); tint.append(green)
        for grow, dz, c in ((.001, .008, green), (-.006, .013, cream), (-.013, .009, cream), (-.016, -.004, cream), (-.018, -.03, cream)): G.append(ring(keys[-1], grow, -1)); G[-1] = [[x, y, z + dz] for x, y, z in G[-1]]; tint.append(c)
        sack = sheet(np.array(G), np.array(tint)[:, None], 0, True); bag = of(sack)
        def lay(x, z, lift):   # the front of the bag at x, z
            h = bag.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)), 3); return None if h[0] is None else h[0] + h[1] * math.copysign(lift, -h[1].y)
        # what is inside the bag isn't there; only the arms and the head come out
        for q in (T, arms, trousers):
            low = np.array([(p[2] < nk.z + .02) and (lambda h: (Vector(p) - h[0]).dot(h[1]) < -.006)(bag.find_nearest(Vector(p))) for p in q['p']]); q['f'] = q['f'][~low[q['f']].all(1)]
        P[:] = [q for q in P if q is not trousers]
        for q in (T, arms):   # nor does a sleeve show before its arm hole
            keep = np.zeros(len(q['p']), bool)
            for s in 'lr': a, b = at(f'upperarm_{s}'), at(f'lowerarm_{s}'); d = (b - a).normalized(); h = bag.ray_cast(b, -d, 1); keep |= ((q['p'] - np.array(h[0] or a)) @ np.array(d) > -.08) & (q['b'][:, (3, 4) if s == 'l' else (5, 6)].sum(1) > .5)
            q['f'] = q['f'][keep[q['f']].all(1)]
        # arm holes: a bound edge that sits snugly round each sleeve
        for s in 'lr':
            a, b = at(f'upperarm_{s}'), at(f'lowerarm_{s}'); d = (b - a).normalized(); h = bag.ray_cast(b, -d, 1)
            if h[0] is None: continue
            u = d.orthogonal().normalized(); v = d.cross(u); rel = T['p'] - np.array(h[0]); rel = rel[(np.abs(rel @ np.array(d)) < .03) & (np.linalg.norm(rel, axis=1) < .14) & (T['b'][:, [3 if s == 'l' else 5, 4 if s == 'l' else 6]].sum(1) > .85)]; phi = np.arctan2(rel @ np.array(v), rel @ np.array(u)); rad = np.hypot(rel @ np.array(v), rel @ np.array(u)); n = 40
            R = np.array([max([.05] + rad[np.abs((phi - t + math.pi) % math.tau - math.pi) < .3].tolist()) for t in np.arange(n) / n * math.tau]); R = blur(R, 2.5, mode='wrap') + .003; tube = []
            mid = [];
            for i, t in enumerate(np.arange(n) / n * math.tau):
                o = (u * math.cos(t) + v * math.sin(t)); p = h[0] + o * R[i] + d * .2; hh = bag.ray_cast(p, -d, .5); mid.append((hh[0] if hh[0] is not None else h[0] + o * R[i], o))
            along = blur(np.array([(m - h[0]).dot(d) for m, _ in mid]), 1.5, mode='wrap')
            for k in range(9): q = k / 8 * math.tau; tube.append([(h[0] + o * (R[i] + .009 * math.cos(q) + .003) + d * (along[i] + .0085 * math.sin(q)))[:] for i, (_, o) in enumerate(mid)])
            tube = np.array(tube); sheet(tube, srgb('#4c6549'), 0, True, None); q = P[-1]; o = np.repeat(np.array([(h[0] + o * (R[i] + .003) + d * along[i])[:] for i, (_, o) in enumerate(mid)])[None], 9, 0).reshape(-1, 3)
            if ((q['p'] - o) * q['n']).sum() < 0: q['f'] = q['f'][:, ::-1]; q['n'] *= -1
        # the zip down the middle: tape, teeth and a pull
        zz = np.arange(knee - .05, nk.z + .016, .0065)
        for half, lift, c in ((.013, .0022, None), (.0042, .0046, 1)):
            rows = [[lay(x, z, l) for x, l in ((-half, 0), (-half * .85, lift), (0, lift), (half * .85, lift), (half, 0))] for z in zz]; ok = [i for i, r in enumerate(rows) if all(p is not None for p in r)]
            if len(ok) > 2: sheet(np.array([[p[:] for p in rows[i]] for i in ok]), srgb('#2f3b31') if c is None else np.array([srgb('#d9dcd8') if i % 2 else srgb('#83897f') for i in ok])[:, None], 0, out=(0, 1, hip))
        p = lay(0, nk.z - .03, .009); prim('cube', '#c9ccc8', 0, p, (.0075, .004, .011), None, .002, size=2); prim('cube', '#c65a2c', 0, p + Vector((0, -.004, -.026)), (.005, .0018, .018), Quaternion(X, -.12), .0015, size=2)
        # webbing straps hold it to the wall, pulled tight
        for z in belts:
            xs = np.linspace(-.35, .35, 71); edges = []
            for dz in (-.0145, -.012, .012, .0145):
                ys = np.array([(lambda h: wall - .004 if h is None else min(h.y, wall - .004))(lay(x, z + dz, .003)) for x in xs]); hull = []
                for q in zip(xs, ys):
                    while len(hull) > 1 and (hull[-1][0] - hull[-2][0]) * (q[1] - hull[-2][1]) - (hull[-1][1] - hull[-2][1]) * (q[0] - hull[-2][0]) <= 0: hull.pop()
                    hull.append(q)
                edges.append([[x, y + (.003 if abs(dz) > .013 else 0), z + dz] for x, y in zip(xs, np.interp(xs, *np.array(hull).T))])
            sheet(np.array(edges), web, 0, out=(0, 1, z)); y = edges[1][45][1]; tilt = math.atan2(edges[1][47][1] - edges[1][43][1], xs[47] - xs[43]); prim('cube', '#22262b', 0, Vector((xs[45], y - .004, z)), (.02, .0045, .019), Quaternion((0, 0, 1), tilt), .003, size=2); prim('cube', '#8b9199', 0, Vector((xs[45], y - .009, z)), (.012, .0015, .004), Quaternion((0, 0, 1), tilt), .001, size=2)
            for x in (-.35, .35): prim('cube', '#aeb3b8', 0, Vector((x, wall - .004, z)), (.016, .005, .021), None, .002, size=2)
        # a hood behind the head, cream inside, lying on the wall
        c = at('head') + Vector((0, .012, .06)); both = BVHTree.FromPolygons(np.concatenate([flesh_p, hairs['p']]).tolist(), flesh_f + (hairs['f'] + len(flesh_p)).tolist()); nt, nf = 16, 48; D = np.array([[(math.sin(t) * math.sin(q), math.cos(t), math.sin(t) * math.cos(q)) for q in np.arange(nf) / nf * math.tau] for t in np.linspace(0, 1, nt) * 1.62])
        far = np.array([[(lambda h: .12 if h[0] is None else min((h[0] - c).length, .16))(both.ray_cast(c + Vector(e) * .3, -Vector(e), .3)) for e in r] for r in D]); far = np.where(D[:, :, 2] < -.35, np.maximum(far, .17), far); far = blur(np.maximum(far, .095), (1.5, 2.5), mode=('nearest', 'wrap')); G = []; tint = []
        for r, add, c_ in [(i, .012, cream) for i in range(nt)] + [(nt - 1, .02, cream), (nt - 1, .028, green)] + [(i, .031, green) for i in range(nt - 1, -1, -1)]: G.append(np.array(c) + D[r] * (far[r] + add)[:, None] - np.array([0, .007 if add in (.02, .028) else 0, 0])); tint.append(c_)
        G = np.array(G); G[:, :, 1] = np.minimum(G[:, :, 1], wall - .004 - .012 * (np.arange(len(G)) < nt)[:, None]); G[:, :, 2] = np.maximum(G[:, :, 2], nk.z - .01); hood = sheet(G, np.array(tint)[:, None], 0, True)
        mid = np.array(c); half = np.arange(len(G)).repeat(nf) >= nt + 1; side = ((hood['p'] - mid) * hood['n']).sum(1); 
        if side[half].sum() < 0: hood['f'] = hood['f'][:, ::-1]; hood['n'] *= -1
    if spec.get('hat'):
        nod = np.array(tilt()); c = at('head') + Vector(nod @ (0, .005, .075)); na = 96; rows = []; col = []   # a knitted cap: the head's own shape, ribbed, with the edge turned up
        brim = lambda a: -.024 + .02 * math.cos(a) if math.cos(a) > 0 else -.024 + .03 * math.cos(a)   # over the brows at the front, down over the ears to the nape
        dome = np.array([[max([(h[0] - c).length for h in [flesh.ray_cast(c, Vector(nod @ (math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))), .3)] if h[0] is not None] + [.09]) for a in np.arange(na) / na * math.tau] for e in np.linspace(-.5, math.pi / 2, 22)])
        from scipy.ndimage import gaussian_filter
        dome = np.minimum(gaussian_filter(dome, (1.5, 4), mode=('nearest', 'wrap')), .135)
        def spot(j, z, up):   # a point on the cap, `up` of the way from the turned-up edge to the crown
            a = j / na * math.tau; r0 = np.interp(0, np.linspace(-.5, math.pi / 2, 22), dome[:, j]); e0 = math.asin(max(-.6, min(.6, brim(a) / r0))); e = e0 + (math.pi / 2 - e0) * up; r = np.interp(e, np.linspace(-.5, math.pi / 2, 22), dome[:, j]); return a, e, r + z - .007 + .0022 * math.cos(a * 24) * math.cos(e)
        for up, z in [(.05, .008), (0, .010), (-.012, .016), (0, .021), (.06, .0225), (.17, .0225), (.225, .021), (.235, .016), (.22, .0125), (.26, .0135), (.34, .015), (.44, .0165), (.54, .018), (.64, .019), (.73, .0195), (.81, .019), (.88, .018), (.94, .017), (.98, .016), (1, .0155)]:
            ring = [spot(j, z, up) for j in range(na)]; rows.append([np.array(c) + nod @ (r * math.sin(a) * math.cos(e), -r * math.cos(a) * math.cos(e), r * math.sin(e)) for a, e, r in ring]); col.append([.93 + .14 * math.cos(a * 24) for a, e, r in ring])
        sheet(np.array(rows), srgb(spec['hat']) * np.array(col)[:, :, None], 2, True)
    cloth = BVHTree.FromPolygons(T['p'].tolist(), T['f'].tolist())
    def sew(mark, c, n, up, size, round_=False):
        W2, N2, F2, G2 = moulded(cloth, c, n, up, size, round_, lift=.0035); piece(W2, N2, np.c_[(G2[:, 0] + 1) / 2, (G2[:, 1] + 1) / 2], np.ones((len(W2), 3)), F2, T['b'][((W2[:, None] - T['p'][None]) ** 2).sum(2).argmin(1)], mark)
    for k, s in (('l', 1),):   # the flag on the left shoulder, turned a little to the front
        a, b = at(f'upperarm_{k}'), at(f'lowerarm_{k}'); d = (b - a).normalized(); f = d.cross(Vector((1, 0, 0))); sew('flag:' + spec['flag'], a + (b - a) * (.74 if prop == 'bag' else .42 if long else .3), Vector((s * .85, 0, 0)) + f * .5, -d, (.078, .052))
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
