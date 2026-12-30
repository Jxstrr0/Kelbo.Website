"""What the insides of Mir, the Salyuts and Tiangong share: rooms with flat walls inside a round hull, built from panels that each stand
out a little differently, and the hoses, cables, bags and rails that go over them. skylab.py has round rooms and doesn't use this."""
from kit import *
X = lambda c: tuple(lin(c)); W3 = np.array
AX = W3((1., 0, 0)); WARM, COOL = X('#fff4e2'), X('#eef4ff')
# the four walls: which way is out, and which way runs across them
WALL = {'f': (W3((0, -1., 0)), W3((0, 0, 1.))), 'c': (W3((0, 1., 0)), W3((0, 0, 1.))), 'l': (W3((0, 0, -1.)), W3((0, 1., 0))), 'r': (W3((0, 0, 1.)), W3((0, 1., 0)))}

class Boxy(Room):
    """x runs along the room. hw and hh are half the width and height between the walls, ch the size of the cut-off corners"""
    def __init__(s, id, sheet, limit, seed=1): super().__init__(id, sheet, limit); s.rnd = random.Random(seed); s.sec = []; s.door = []; s.panes = []
    def at(s, x):
        for x0, x1, a, b in s.sec:
            if x0 - 1e-6 <= x <= x1 + 1e-6: t = (x - x0) / (x1 - x0); return [p + (q - p) * t for p, q in zip(a, b)]
        raise ValueError(f'nothing at {x} in {s.id}')
    def pt(s, w, x, v, d=0):
        """A point on wall w: x along, v across it, d in from it"""
        hw, hh, ch = s.at(x); n, t = WALL[w]; return AX * x + t * v + n * ((hh if w in 'fc' else hw) - d)
    def near(s, w, x, v, pad=0):
        """Is this in front of a window?"""
        return any(w == o and abs(x - (a + b) / 2) < (b - a) / 2 + pad and abs(v - (c + d) / 2) < (d - c) / 2 + pad for o, a, b, c, d in s.panes)
    def clear(s, w, *R):
        """What is left of a piece of wall (x0, x1, v0, v1) once the windows are cut out of it. So make the windows first"""
        L = [R]
        for o, a, b, c, d in s.panes:
            if o != w: continue
            N = []
            for x0, x1, v0, v1 in L:
                if a >= x1 or b <= x0 or c >= v1 or d <= v0: N.append((x0, x1, v0, v1)); continue
                m, n = max(x0, a), min(x1, b); N += [q for q in ((x0, m, v0, v1), (n, x1, v0, v1), (m, n, v0, c), (m, n, d, v1)) if q[1] - q[0] > .002 and q[3] - q[2] > .002]
            L = N
        return L
    def on(s, w, x, v, size, front, side='metal', lift=0, turn=0, **k):
        """Something on wall w. size is along the room, across the wall, and how far it stands out"""
        n, t = WALL[w]; up = t if w in 'lr' else -AX; a, b, d = size; c = s.pt(w, x, v, lift + d / 2)
        if w in 'fc': a, b = b, a
        if turn: up = unit(up * math.cos(turn) + np.cross(-n, up) * math.sin(turn))
        s.box(c, (a, b, d), front, side, n=-n, up=up, **k)
    def section(s, x0, x1, a, b=None): s.sec.append((x0, x1, a, b or a))
    def ring(s, x): hw, hh, ch = s.at(x); return [W3((x, y, z)) for y, z in ((-hh, -hw + ch), (-hh, hw - ch), (-hh + ch, hw), (hh - ch, hw), (hh, hw - ch), (hh, -hw + ch), (hh - ch, -hw), (-hh + ch, -hw))]
    def skin(s, x0, x1, tile, tint=(1, 1, 1), back=None, sides=range(8)):
        """Plain walls between two places. Their backs stay off, so the X-ray looks straight in"""
        A, B = s.ring(x0), s.ring(x1); n = max(1, round((x1 - x0) / 1.2))
        for k in sides:
            j = (k + 1) % 8; t = tint(k) if callable(tint) else tint; f = tile(k) if callable(tile) else tile
            for i in range(n):
                p = lambda q, r, i=i: q + (r - q) * i / n; a, b, c, d = p(A[k], B[k]), p(A[k], B[k], i + 1), p(A[j], B[j], i + 1), p(A[j], B[j]); w = 'frcl'[k // 2] if k % 2 == 0 else ''; xa, xb = a[0], b[0]
                if any(o[0] == w and o[1] < xb and o[2] > xa for o in s.panes):
                    va, vd = (q.dot(WALL[w][1]) for q in (a, d)); lo, hi = sorted((va, vd)); at = lambda x, v: (lambda y, z: y + (z - y) * (v - va) / (vd - va))(a + (b - a) * (x - xa) / (xb - xa), d + (c - d) * (x - xa) / (xb - xa))
                    for x0_, x1_, v0, v1 in s.clear(w, xa, xb, lo, hi):
                        if va > vd: v0, v1 = v1, v0
                        s.quad(at(x1_, v0), at(x0_, v0), at(x0_, v1), at(x1_, v1), f, tint=t, lm=14)
                    continue
                s.quad(b, a, d, c, f, tint=t, lm=14)
                if back: o = unit(np.cross(b - a, d - a)) * .012; s.quad(a + o, b + o, c + o, d + o, back, lm=4)
    def panels(s, w, x0, x1, rows, cell, pick, deep=.07, gap=.012):
        """Covers wall w with panels, cut to fit round its windows. rows are the heights where they meet; pick(i, j) gives (tile, tint) or None for a gap"""
        n = max(1, round((x1 - x0) / cell)); dx = (x1 - x0) / n; q = s.rnd
        for i in range(n):
            xm = x0 + dx * (i + .5)
            for j, (v0, v1) in enumerate(zip(rows, rows[1:])):
                f = pick(i, j); d = q.uniform(.25, 1) * deep; L = s.clear(w, xm - dx / 2, xm + dx / 2, v0, v1)
                for a, b, c, e in L if f else ():
                    if min(b - a, e - c) > .04: s.on(w, (a + b) / 2, (c + e) / 2, (b - a - gap, e - c - gap, d), 'wall' if len(L) > 1 or b - a < dx * .9 else f[0], 'edge', tint=f[1])
    def window(s, w, x, v, r, size, out, tile='rim', tint=(1, 1, 1), lift=.05, ring=(1, 1, 1)):
        """A real window: a panel with a hole, then a round well out to the glass, out metres further. Returns what ancestors.js needs"""
        n, t = WALL[w]; c = s.pt(w, x, v, lift); a, b = size; s.panes.append((w, x - a / 2 + .01, x + a / 2 - .01, v - b / 2 + .01, v + b / 2 - .01))
        if w in 'fc': a, b = b, a
        s.hole(c, -n, r + .015, a, b, tile, up=t if w in 'lr' else -AX, tint=tint, seg=6)
        e = unit(np.cross(n, AX)); circ = lambda q, d, m=28: [c + n * d + (AX * math.cos(u) + e * math.sin(u)) * q for u in np.linspace(0, 2 * math.pi, m + 1)]
        G = np.array([circ(r + .015, 0), circ(r + .015, out)]); g = np.cross(G[0][1] - G[0][0], G[1][0] - G[0][0]).dot(c - G[0][0]); s.grid(G, 'metal', tint=ring, flip=g < 0, lm=20)
        s.tube(circ(r + .045, -.012), .026, 'metal', seg=8, reps=4); s.tube(circ(r + .008, out - .02), .018, 'dark', seg=6, reps=4)
        for a0 in range(8): u = a0 * math.pi / 4 + .39; p = c + (AX * math.cos(u) + e * math.sin(u)) * (r + .1); s.cyl(p, p - n * .02, .014, 'metal', seg=6)
        g = c + n * (out - .01); print(s.id, f'{{ at: [{", ".join(f"{q:.3f}" for q in g)}], dir: [{", ".join(f"{q:g}" for q in n)}], r: {r} }}')
    def neck(s, x0, x1, R, tile='wall', tint=(1, 1, 1), hoops=2, seg=28):
        """The round way through between two rooms"""
        s.shell([(x0, R), (x1, R)], 0, 360, tile, tint=tint, seg=seg); G = [[(x, R + .02), (x, R)] for x in (x0, x1)]
        for i in range(hoops): x = x0 + (x1 - x0) * (i + .5) / hoops; s.shell([(x - .03, R), (x - .03, R - .03), (x + .03, R - .03), (x + .03, R)], 0, 360, 'metal', seg=seg, lm=10)
    def end(s, x, way, R, tile, tint=(1, 1, 1)):
        """The wall across the end of a room with a round doorway. way is which way it faces: 1 or -1"""
        O = s.ring(x); N = 4; pts = [O[k] + (O[(k + 1) % 8] - O[k]) * i / N for k in range(8) for i in range(N)]; pts.append(pts[0]); inn = [W3((x, *(unit(p[1:]) * R))) for p in pts]; hw, hh, _ = s.at(x)
        def lay(f, tl, tn, lm):
            u = s.S.uv[tl]; m = len(pts) // 4
            for k in range(4):
                a, b = k * m, (k + 1) * m + 1; G = np.array([[p + (q - p) * z for p, q in zip(pts[a:b], inn[a:b])] for z in (0, .5, 1)]); s.grid(G, tl, tint=tn, flip=f, lm=lm); s.uv[-1] = np.array([(u[0] + u[2] * (.5 + p[2] / hw / 2.02), u[1] + u[3] * (.5 + p[1] / hh / 2.02)) for p in G.reshape(-1, 3)])
        lay(way > 0, tile, tint, 20)
        s.tube([W3((x + way * .01, R * math.cos(t), R * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 33)], .028, 'metal', seg=8, reps=6)
    # ---- the things that go over the walls
    def cable(s, pts, q=.012, tint=(1, 1, 1), sm=4, tile='plain', seg=5): s.tube(pts, q, tile, tint, seg=seg, lm=6, smooth=sm)
    def mess(s, w, x0, x1, v, n, tints, spread=.12, q=.009, lift=.1):
        """A loose bundle of n cables along a wall, tied every so often"""
        r = s.rnd; m = max(2, round((x1 - x0) / .5))
        for k in range(n):
            o = r.uniform(-spread, spread) / 2; s.cable([s.pt(w, x0 + (x1 - x0) * i / m, v + o * (.35 if i % 2 else 1) + r.uniform(-.02, .02), lift + r.uniform(0, .035)) for i in range(m + 1)], q * r.uniform(.6, 1.5), tints[k % len(tints)])
        for i in range(1, m, 2): s.on(w, x0 + (x1 - x0) * i / m, v, (.03, spread * .7, .05), 'cloth', 'cloth', lift=lift, tint=X('#d8d8d0'))
    def rail(s, w, x0, x1, v, tint=(1, 1, 1), q=.014, h=.07, base=.05, across=False):
        a, b = ((x0, v), (x1, v)) if not across else ((v, x0), (v, x1)); p = lambda t, d: s.pt(w, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, base + d)
        s.tube([p(0, 0), p(.02, h * .7), p(.06, h), p(.94, h), p(.98, h * .7), p(1, 0)], q, 'plain', tint, seg=6, lm=8)
    def tube_lamp(s, w, x, v, L=.6, across=False, tint=WARM, lift=.0, up=None, n=None, c=None):
        """A tube lamp in a tray, on a wall or anywhere"""
        N, t = WALL[w]; n = -N if n is None else unit(n); a = AX if not across else t; c = s.pt(w, x, v, lift + .035) if c is None else c; up = unit(np.cross(n, a))
        s.box(c, (L, .15, .07), 'lampbody', 'lampbody', n=n, up=up, lm=8); c = c + n * .037; a = a * L * .46; b = up * .05
        if np.cross(a, b).dot(n) < 0: a = -a
        s.quad(c - a - b, c + a - b, c + a + b, c - a + b, 'lamp', lit=1, tint=tint)
    def bag(s, w, x, v, size, tile, tint=(1, 1, 1), lift=.04, seed=0, turn=0):
        n, t = WALL[w]; up = t if w in 'lr' else -AX; a, b, d = size; c = s.pt(w, x, v, lift + d / 2)
        if w in 'fc': a, b = b, a
        if turn: up = unit(up * math.cos(turn) + np.cross(-n, up) * math.sin(turn))
        s.soft(c, (a, b, d), 'sack' if tile == 'cloth' else tile, tint=tint, n=-n, up=up, seed=seed, seg=12, p=6.5, wob=.035)
    def hose(s, pts, q=.09, tint=(1, 1, 1), tile='duct', seg=11): s.tube(pts, q, tile, tint, seg=seg, smooth=5, lm=12)
    def lid(s, c, n, R, tile='hatch', tint=(1, 1, 1), thick=.07, up=(0, 1, 0)):
        c, n = W3(c, float), unit(n); s.disc(c + n * thick / 2, n, R, tile, tint, 28, up=up); s.disc(c - n * thick / 2, -n, R, tile, tint, 28, up=up); s.cyl(c - n * thick / 2, c + n * thick / 2, R, 'metal', seg=28, caps=False)
    def laptop(s, c, n, up, w=.3, tile='laptop'):
        n, up = unit(n), unit(up); r = unit(np.cross(up, n)); c = W3(c, float); s.box(c, (w, w * .72, .016), tile, 'dark', n=n, up=up, back=True); b = c - up * w * .36 + n * w * .34; s.box(b, (w, w * .7, .022), 'keys', 'dark', n=unit(up + n * .25), up=unit(-n + up * .25), back=True)
    def niche(s, w, x0, x1, v0, v1, deep, tile, tint=(1, 1, 1), bottom=None, faces='bflr'):
        """A recess in wall w, like a cabin: its two ends, floor and roof, and its back unless that is a window panel of its own"""
        P = lambda x, v, d: s.pt(w, x, v, -d); m = (P((x0 + x1) / 2, (v0 + v1) / 2, deep / 2))
        def face(a, b, c, d, tl):
            n = np.cross(b - a, d - a)
            if n.dot(m - (a + c) / 2) < 0: a, b, c, d = b, a, d, c
            s.quad(a, b, c, d, tl, tint=tint, lm=20)
        if 'l' in faces: face(P(x0, v0, 0), P(x0, v0, deep), P(x0, v1, deep), P(x0, v1, 0), tile)
        if 'r' in faces: face(P(x1, v0, 0), P(x1, v0, deep), P(x1, v1, deep), P(x1, v1, 0), tile)
        if 'f' in faces: face(P(x0, v0, 0), P(x1, v0, 0), P(x1, v0, deep), P(x0, v0, deep), bottom or tile); face(P(x0, v1, 0), P(x1, v1, 0), P(x1, v1, deep), P(x0, v1, deep), tile)
        if 'b' in faces: face(P(x0, v0, deep), P(x1, v0, deep), P(x1, v1, deep), P(x0, v1, deep), tile)
    def ballroom(s, c, R, ports, tile='wall', tint=(1, 1, 1), hatch=.4):
        """The round room where the modules meet. ports are the ways out that are open, as unit vectors"""
        c = W3(c, float); s.door += [(c + W3(p, float) * R, hatch) for p in ports]
        for n in [W3(v, float) for v in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]:
            up = W3((0, 1., 0)) if abs(n[1]) < .5 else AX; to = lambda q: c + unit(q) * R
            o = len(s.out); s.hole(n, -n, hatch / math.sqrt(R * R - hatch * hatch), 2, 2, tile, up=up, tint=tint, seg=6, lm=20, bend=to); del s.out[o:]
            a = unit(np.cross(up, n)); m = c + n * math.sqrt(R * R - hatch * hatch); s.tube([m - n * .02 + (a * math.cos(t) + up * math.sin(t)) * (hatch + .03) for t in np.linspace(0, 2 * math.pi, 33)], .04, 'metal', seg=8, reps=6)
            for i in range(16): t = i * math.pi / 8 + .1; p = c + unit(n * math.sqrt(R * R - .3) + (a * math.cos(t) + up * math.sin(t)) * (hatch + .12)) * (R - .005); s.cyl(p, p - unit(p - c) * .03, .02, 'metal', seg=6)

def suit(r, c, n, band=X('#b9443a')):
    """An empty spacewalk suit on its stand, facing n: hard body, round helmet with a gold visor, ringed joints, a pack behind"""
    c, n = W3(c, float), unit(n); up = W3((0, 1., 0)); a = np.cross(up, n); p = lambda x, y, z=0: c + a * x + up * y + n * z; W = X('#f1f0ea'); GY = X('#8e9498')
    r.soft(p(0, .1), (.52, .6, .36), 'sack', W, n=n, p=5, wob=.02, seg=14); r.soft(p(0, .12, -.22), (.5, .78, .2), 'strapped', W, n=n, p=7, wob=.01, seg=10); r.box(p(0, .1, .21), (.34, .2, .08), 'deskB', 'metal', n=n, up=up); r.ball(p(0, .5), .19, 'plain', W, 18); r.ball(p(0, .505, .055), .158, 'metal', X('#d0982e'), 18); G = lambda t: p(.17 * math.cos(t), .505 + .17 * math.sin(t), .1); r.tube([G(t) for t in np.linspace(0, 2 * math.pi, 25)], .02, 'metal', seg=8)
    for s in (-1, 1):
        A = [p(s * .27, .3), p(s * .4, .1, .03), p(s * .39, -.12, .14), p(s * .33, -.24, .26)]; r.tube(A, .088, 'duct', W, seg=12, smooth=3); r.ball(p(s * .315, -.29, .31), .07, 'cloth', GY, 10); L = [p(s * .13, -.16), p(s * .15, -.5, .03), p(s * .15, -.82)]; r.tube(L, .117, 'duct', W, seg=12, smooth=3); r.soft(p(s * .15, -.88, .05), (.17, .14, .3), 'cloth', GY, n=n, p=4)
        for P, Q, k in ((A[0], A[1], .108), (L[0], L[1], .134)): m = P + (Q - P) * .55; d = unit(Q - P); r.cyl(m - d * .02, m + d * .02, k, 'plain', seg=16, tint=band, caps=False)
        r.cyl(A[3] - (A[3] - A[2]) * .1, A[3] + (A[3] - A[2]) * .1, .082, 'metal', seg=14)
    r.tube([p(-.12, .02, .24), p(-.3, -.1, .34), p(-.34, .1, .1), p(-.2, .3, -.1)], .018, 'plain', X('#4f78ac'), seg=6, smooth=4)

def panel(t, col='#e9e8e2', z=.012):
    """The start of most panels: a painted plate with round quarter-turn fasteners in its corners"""
    t.base('#77796f'); t.box(.006, .006, t.w - .012, t.h - .012, 0, z, col, .005, .015)
    for x in (.04, t.w - .04):
        for y in (.04, t.h - .04): t.disc(x, y, .016, z, z + .004, '#9a9c98', .002, 16); t.box(x - .012, y - .002, .024, .004, z + .004, z + .0045, '#3a3c3d', .0002)
def label(t, x, y, w, words, z=.0125, col='#f7f6f0', ink='#1f2328', edge=None, size=.02):
    if edge: t.box(x - .006, y - .006, w + .012, size * 1.9 + .012, z - .0005, z, edge, .0002)
    t.box(x, y, w, size * 1.9, z, z + .0008, col, .0003); t.text(x + .012, y + size * .55, size, words, ink, z=z + .0012)

def tiles(S, words):
    """The panels all of these stations use. words: a list of short labels in the station's own language"""
    T = S.tile; w = lambda i: words[i % len(words)]
    @T('wall', .9, .6, 330)
    def _(t): panel(t); label(t, .1, .47, .16, w(0), edge='#b7372c'); t.box(.3, .27, .3, .05, .012, .03, '#d3d3cc', .008, .02); t.box(.35, .285, .2, .02, .03, .032, '#55585a', .001)
    @T('wallB', .9, .6, 330)
    def _(t): panel(t, '#e2e1da'); t.box(.09, .1, .34, .4, .012, .02, '#edece6', .004, .01); t.latch(.26, .14, .02, .08, .035); t.box(.48, .1, .34, .4, .012, .02, '#edece6', .004, .01); t.latch(.65, .14, .02, .08, .035); label(t, .15, .42, .12, w(1), .0205); label(t, .55, .42, .16, w(2), .0205)
    @T('wallC', .9, .6, 330)
    def _(t): panel(t, '#dedfda'); t.vent(.1, .1, .3, .4, .013); label(t, .5, .46, .2, w(3), edge='#b7372c'); t.disc(.6, .26, .09, .012, .03, '#c4c6c3', .008); t.disc(.6, .26, .06, .03, .034, '#2f3335'); t.disc(.77, .26, .035, .012, .03, 'steel')
    @T('plugs', .9, .6, 380)
    def _(t):  # a connector panel with cables running across it
        panel(t, '#c9ccca'); r = t.r
        for i in range(6):
            for j in range(3):
                x, y = .13 + i * .13, .13 + j * .17; t.ring(x, y, .024, .034, .012, .022, '#6d7274', 16, .002); t.disc(x, y, .025, .012, .04, r.choice(('#22262a', '#3a4c5e', '#8b8e8f', '#22262a')), .004, 14)
                if r.random() < .75: e = r.uniform(-.2, .2); t.wire([(x, y, .04), (x + e * .3, y - .04, .07), (x + e, y - .16, .055), (x + e * 1.4, y - .35, .05)], r.uniform(.005, .01), r.choice(('#e6e4da', '#2b2e31', '#c9b98b', '#4f6f93', '#a85a2f', '#e6e4da')), 6)
    def desk(col, seed, screen, dark='#33383b'):
        def f(t):
            t.base(dark); t.box(.008, .008, t.w - .016, t.h - .016, 0, .01, col, .003); a = t.w / 3
            for i in range(3):
                for j in range(2):
                    x, y, q, h = i * a + .022, j * t.h / 2 + .022, a - .03, t.h / 2 - .03; k = (i * 2 + j * 3 + seed) % 6; t.box(x, y, q, h, .01, .017, '#c3c8c8' if (i + j + seed) % 2 else col, .003); t.screws(x + .012, y + .012, q - .024, h - .024, .017, r=.004)
                    if k == 0 or k == 3 and screen: t.screen(x + .015, y + .015, q - .03, h - .03, .017, glow=screen or '#1c4a3c', lines=5)
                    elif k == 1: t.gauge(x + q * .28, y + h * .6, .055, .017); t.gauge(x + q * .74, y + h * .6, .055, .017); t.switches(x + .02, y + .018, q - .04, .07, .017)
                    elif k == 2: [t.box(x + .02 + p * .045, y + .02 + o * .042, .034, .03, .017, .029, t.r.choice(('#f0efe6', '#f0efe6', '#d8a93a', '#b8452f', '#7fa36b')), .004, .004) for p in range(int((q - .03) / .045)) for o in range(int((h - .03) / .042))]
                    elif k == 4: t.vent(x + .03, y + .03, q - .06, h * .4, .017); t.switches(x + .02, y + h * .55, q - .04, h * .4, .017)
                    else: t.switches(x + .015, y + .015, q - .03, h - .03, .017, .038)
        return f
    T('deskA', .9, .6, 460)(desk('#aebcc6', 0, '#17463a')); T('deskB', .9, .6, 460)(desk('#d7d4c6', 1, None)); T('deskC', .9, .6, 460)(desk('#8fa6b8', 3, '#1b3f55'))
    @T('unit', .6, .5, 360)
    def _(t): t.base('#6c7073'); t.box(.01, .01, .58, .48, 0, .02, '#cfd2d1', .008, .02); t.vent(.06, .3, .24, .13, .021); t.disc(.42, .36, .05, .02, .035, '#2b2f32', .004); label(t, .06, .2, .18, w(4), .0205); t.switches(.06, .05, .28, .11, .02, .045); t.box(.4, .06, .13, .16, .02, .03, '#a9aeb0', .004); t.wire([(.42, .36, .035), (.5, .3, .07), (.55, .15, .06), (.52, -.05, .05)], .012, '#2a2d30'); t.screws(.03, .03, .54, .44, .02, r=.006)
    @T('black', .5, .5, 330)
    def _(t): t.base('#26292c'); t.box(.012, .012, .476, .476, 0, .02, '#34383c', .008, .02); t.vent(.05, .28, .4, .16, .021, '#15171a'); t.disc(.15, .14, .06, .02, .05, '#1b1d20', .008); t.disc(.33, .16, .035, .02, .04, 'steel'); t.box(.27, .06, .16, .035, .02, .022, '#d9d8cf', .0005); t.text(.28, .067, .02, w(5), z=.0225)
    @T('net', .8, .5, 300)
    def _(t):  # bags held behind elastic straps
        t.base('#b9b8ae'); r = t.r
        t.field(lambda x, y: .03 + .035 * abs(math.sin(x * 9.5)) ** .4 + .014 * noise(x * 14, y * 14), '#dedcd0|cloth', 80, 50); [t.box(x, .07 + .12 * (i % 2), .13, .13, .06, .078, c, .004, .01) for i, (x, c) in enumerate(((.05, '#e8e6da'), (.25, '#8aa3bb'), (.44, '#e8e6da'), (.62, '#d5b26a')))]
        for y in (.13, .36): t.box(-.1, y, 1, .03, .08, .088, '#2f4f7c|cloth', .002)
        for x in (.2, .42, .62): t.box(x, -.1, .025, .7, .08, .092, '#2f4f7c|cloth', .002)
    @T('books', .7, .32, 420)
    def _(t):
        t.base('#3a3b38'); x = .01
        while x < .67: a = t.r.uniform(.016, .042); h = t.r.uniform(.2, .29); t.box(x, .01, a - .002, h, 0, .03, t.r.choice(('#e9e6da', '#c9b27a', '#7d95ad', '#a5402f', '#5a7a5c', '#e9e6da', '#d9d2bd')), .005); t.box(x + a * .2, .05 + h * .4, a * .6, .05, .03, .031, '#f4f2ea', .0002); x += a
        t.wire([(-.05, .15, .035), (.75, .16, .035)], .006, '#c9c9c2')
    T('cloth', .5, .5, 240)(lambda t: t.field(lambda x, y: .014 * noise(x * 11, y * 11) + .008 * noise(x * 28, y * 24), '#eceae2|cloth', 70, 70))
    @T('strapped', .6, .6, 270)
    def _(t):
        t.field(lambda x, y: .02 * noise(x * 9, y * 9) + .012 * noise(x * 26, y * 22), '#e6e4da|cloth', 90, 90)
        for y in (.17, .42): t.box(-.1, y, .8, .035, .02, .034, '#5b6a78|cloth', .003); t.box(.26, y - .008, .06, .05, .03, .044, 'steel', .004, .008)
        t.wire([(-.05, .3, .024), (.65, .31, .024)], .006, '#8c8f90'); t.box(.36, .27, .16, .07, .02, .03, '#f7f6f0', .001); t.text(.375, .295, .026, w(6), z=.031)
    @T('sack', .5, .4, 330)
    def _(t):  # a cloth bag: a zip, two straps with buckles, a label, and creases
        t.field(lambda x, y: .012 * noise(x * 10, y * 12) + .01 * abs(math.sin((x + y * .4) * 13 + 2 * noise(x * 4, y * 4))) ** 3 + .004 * noise(x * 40, y * 40), '#e9e7de|cloth', 90, 70); t.box(.03, .315, .44, .012, .014, .02, '#54585b', .002); t.box(.4, .306, .02, .03, .018, .026, 'steel', .003)
        for x in (.11, .36): t.box(x, -.1, .03, .6, .016, .024, '#8f9496|cloth', .002); t.box(x - .006, .13, .042, .045, .022, .032, '#3b3f43', .004, .006)
        t.box(.185, .16, .13, .07, .017, .021, '#f8f7f1', .0005); t.text(.195, .185, .02, w(6), z=.0215)
    @T('bulk', 1.6, 1.6, 230)
    def _(t):  # the wall across a room's end, round its door: small covers, dials, vents and switches
        t.base('#6d7068'); q = t.r; e = .32
        for i in range(5):
            for j in range(5):
                if i == j == 2: continue
                x, y = i * e + .008, j * e + .008; a = e - .016; k = (i * 3 + j * 5 + i * j) % 7; t.box(x, y, a, a, 0, .014 + .01 * q.random(), q.choice(('#e9e8e0', '#e2e2da', '#dcdfd8', '#e9e8e0')), .005, .015); z = .026
                if k == 0: t.vent(x + .05, y + .06, a - .1, a - .12, z)
                elif k == 1: t.gauge(x + a * .3, y + a * .55, .06, z); t.gauge(x + a * .72, y + a * .55, .05, z); label(t, x + .06, y + .04, .16, w(i + j), z + .0005)
                elif k == 2: t.switches(x + .04, y + .05, a - .08, a * .55, z); label(t, x + .06, y + a * .76, .14, w(i), z + .0005, edge='#b7372c')
                elif k == 3: t.latch(x + a / 2, y + .05, .02, .08, z + .015); label(t, x + .05, y + a * .7, .18, w(j), z + .0005)
                elif k == 4: t.disc(x + a / 2, y + a / 2, .1, z - .005, z + .02, '#c4c6c3', .008); t.disc(x + a / 2, y + a / 2, .06, z + .02, z + .024, '#2f3335')
                elif k == 5: [t.disc(x + .07 + n * .08, y + .08 + m * .08, .024, z, z + .03, q.choice(('#22262a', '#3a4c5e', '#8b8e8f')), .004, 14) for n in range(3) for m in range(2)]; t.wire([(x + .07, y + .16, z + .03), (x + .15, y + .27, z + .06), (x + .23, y + .1, z + .03)], .008, '#e6e4da')
                t.screws(x + .015, y + .015, a - .03, a - .03, z - .004, r=.006)
    @T('duct', .3, .5, 300)
    def _(t): t.field(lambda x, y: .013 * math.sin(x * 2 * math.pi / .05) + .008 * noise(x * 20, y * 16), '#e8e7df|cloth', 72, 20)
    @T('carpet', .8, .8, 200)
    def _(t): t.field(lambda x, y: .007 * noise(x * 60, y * 60) + .005 * noise(x * 23, y * 27), '#d9d9d2|cloth', 110, 110); [t.box(-.1, y - .01, 1, .02, .006, .011, '#a3a39b|cloth', .001) for y in (.2, .6)]
    @T('wood', .8, .8, 300)
    def _(t): t.base('#a5794a'); [t.box(-.1, i * .1 + .002, 1, .096, 0, .006, ('#b88a57', '#ad804f', '#c0935e', '#b28452')[i % 4], .002) for i in range(8)]; [t.wire([(-.1, i * .025 + .01, .0062), (.3, i * .025 + .014 + .004 * math.sin(i), .0062), (.9, i * .025 + .008, .0062)], .0008, '#8a6238', 4) for i in range(32)]; t.screws(.05, .05, .7, .7, .006, r=.008)
    @T('ceil', .9, .6, 280)
    def _(t): panel(t, '#f3f3ef'); [t.disc(.14 + i * .05, .14 + j * .05, .012, .012, .0125, '#4b4e50', .0001, 10) for i in range(13) for j in range(7) if not 4 < i < 8]; t.box(.4, .1, .12, .4, .012, .022, '#e2e3df', .004, .01)
    @T('hatch', 1.0, 1.0, 260)
    def _(t):
        t.base('#b9beb6'); t.disc(.5, .5, .49, 0, .02, '#e3e6de', .01, 48); t.ring(.5, .5, .4, .46, .02, .045, 'steel', 48); t.disc(.5, .5, .39, .02, .05, '#dfe3d9', .03, 48); t.disc(.5, .5, .1, .05, .08, '#c7cbc3', .01); t.box(.3, .48, .4, .04, .08, .1, 'steel', .008, .015)
        for i in range(12): a = i * math.pi / 6; t.disc(.5 + .43 * math.cos(a), .5 + .43 * math.sin(a), .016, .045, .06, '#6f7577', .003, 12)
        for i in range(6): a = i * math.pi / 3; t.wire([(.5 + .1 * math.cos(a), .5 + .1 * math.sin(a), .055), (.5 + .38 * math.cos(a), .5 + .38 * math.sin(a), .05)], .012, '#cfd3ca', 6)
    @T('rim', .7, .7, 330)
    def _(t): t.base('#77796f'); t.box(.006, .006, .688, .688, 0, .012, '#e9e8e2', .005, .02); t.ring(.35, .35, .24, .335, .012, .024, '#d6d7d2', 48); t.screws(.05, .05, .6, .6, .012, r=.01, step=.3)
    @T('laptop', .4, .29, 420)
    def _(t): t.screen(0, 0, .4, .29, 0, glow='#2c5f8c', lines=8); t.box(.06, .07, .12, .09, .0215, .0217, '#cfe0ea|lit', .0001)
    @T('keys', .4, .28, 420)
    def _(t): t.base('#2b2e31'); [t.box(.03 + i * .0265, .11 + j * .03, .022, .025, 0, .006, '#43474b', .002) for i in range(13) for j in range(5)]; t.box(.14, .02, .12, .07, 0, .002, '#3b3f43', .001)
    @T('tread', .5, .9, 300)
    def _(t): t.base('#4b4e50'); t.box(.05, -.05, .4, 1.0, 0, .01, '#23262a|cloth', .003); [t.box(.05, i * .06, .4, .006, .01, .012, '#3b3f44', .001) for i in range(16)]; [t.box(x, -.05, .035, 1.0, 0, .025, 'alu', .004) for x in (.008, .457)]
    @T('table', 1.0, .7, 330)
    def _(t):  # the dinner table: food warmers, tins held by elastic, a tap
        t.base('#c49a63'); t.box(.01, .01, .98, .68, 0, .012, '#cfa76f', .004, .04)
        for i in range(6): x = .12 + i * .1; t.ring(x, .56, .034, .044, .012, .03, 'steel', 20, .002); t.disc(x, .56, .034, .012, .026, ('#b5562f', '#7c8f4c', '#d8c06a', '#c9c9c2', '#8c4a2f', '#d9b98a')[i], .003, 16)
        for x, c in ((.12, '#e9e6da'), (.34, '#4f6f93'), (.74, '#e9e6da')): t.box(x, .18, .17, .2, .012, .035, c, .006, .02); t.box(x + .02, .25, .13, .05, .035, .036, '#f7f6f0', .0005); t.text(x + .03, .265, .024, w(7), z=.0365)
        for y in (.14, .28, .42): t.wire([(.03, y, .038), (.97, y, .038)], .004, '#3b4c63')
        t.disc(.62, .28, .05, .012, .05, 'steel', .01); t.box(.6, .08, .28, .03, .012, .02, 'steel', .003)
    @T('photo', .5, .36, 380)
    def _(t):  # snapshots and postcards: a river, a field, a birch wood, a night sky
        t.base('#e0ded4'); sky = ('#8fb3cf', '#dba36b', '#a9c2cf', '#1d2743'); land = ('#5b7d4c', '#c9a64a', '#6f8a55', '#0f1420')
        for i in range(4):
            x, y = .02 + (i % 2) * .245, .02 + (i // 2) * .17; t.box(x, y, .215, .15, 0, .004, '#f8f7f1', .001); t.box(x + .01, y + .01, .195, .13, .004, .0044, sky[i], .0001); t.box(x + .01, y + .01, .195, .05, .0044, .0046, land[i], .0001)
            if i == 0: t.wire([(x + .02, y + .012, .005), (x + .1, y + .035, .005), (x + .08, y + .058, .005)], .006, '#b9d2df', 4)
            if i == 2: [t.box(x + .03 + k * .025, y + .02, .005, .1, .0046, .0052, '#f0efe8', .0001) for k in range(7)]
            if i == 3: [t.disc(x + t.r.uniform(.02, .19), y + t.r.uniform(.07, .13), .0018, .0046, .005, '#ffffff', .0001, 6) for _ in range(16)]
    @T('lamp', .6, .14, 200)
    def _(t): t.base('#ffffff|lit')
    @T('lampbody', .6, .16, 200)
    def _(t): t.base('alu'); [t.box(.02 + i * .05, .02, .03, .12, 0, .01, '#8f9391', .003) for i in range(11)]
    @T('frame', 1.0, 1.0, 150)
    def _(t): t.base('#6b6f70'); [t.box(-.1, y, 1.2, .05, 0, .02, '#8c9091', .004) for y in (.02, .5, .93)]; [t.box(x, -.1, .05, 1.2, 0, .026, '#969a9b', .004) for x in (.02, .5)]; [t.wire([(.1 + i * .07, -.1, .02), (.15 + i * .05, .5, .03), (.1 + i * .08, 1.1, .02)], .012, c, 6) for i, c in enumerate(('#d9d6c9', '#2c2f31', '#b98f4a'))]
    @T('fan', .5, .5, 300)
    def _(t): t.base('#d5d6d1'); t.disc(.25, .25, .22, 0, .005, '#1a1c1e', .001, 40); [t.poly([(.25 + .05 * math.cos(a), .25 + .05 * math.sin(a)), (.25 + .2 * math.cos(a - .1), .25 + .2 * math.sin(a - .1)), (.25 + .2 * math.cos(a + .5), .25 + .2 * math.sin(a + .5))], .005, .02, '#54595c') for a in (i * math.pi / 3 for i in range(6))]; [t.ring(.25, .25, q, q + .012, .03, .036, 'steel', 40, .002) for q in (.07, .13, .19)]; t.wire([(.03, .25, .034), (.47, .25, .034)], .006, 'steel'); t.wire([(.25, .03, .034), (.25, .47, .034)], .006, 'steel')
    for n, c in (('plain', '#ffffff'), ('edge', '#c9cac4'), ('metal', 'alu'), ('dark', '#2a2c2e'), ('rubber', '#17181a|cloth')): T(n, .3, .3, 170)(lambda t, c=c: t.base(c))

def soviet(S, code):
    """More panels, for Mir and the Salyuts. code is the station's factory number"""
    T = S.tile
    @T('xbrace', .9, .6, 330)
    def _(t):  # an equipment cover with pressed-in braces and corner latches
        panel(t, '#ecebe3'); [t.wire([(.07, .07, .014), (.83, .53, .014)] if k else [(.07, .53, .014), (.83, .07, .014)], .013, '#dddcd3', 6) for k in (0, 1)]; [t.box(x, y, .07, .045, .012, .03, 'steel', .004, .008) for x in (.02, .81) for y in (.1, .455)]; label(t, .36, .5, .18, code, .0205, edge='#2f4f7c')
    @T('bluegrid', .8, .8, 270)
    def _(t): t.base('#101318'); [t.box(-.1, i * .2 - .018, 1, .036, .02, .05, '#2f4c7a', .006) for i in range(5)]; [t.box(i * .2 - .018, -.1, .036, 1, .02, .046, '#2f4c7a', .006) for i in range(5)]; [t.box(i * .2 + .04, j * .2 + .04, .12, .1, 0, .02, t.r.choice(('#c9cccb', '#8d9396', '#23282d', '#c9cccb')), .004) for i in range(4) for j in range(4)]; [t.disc(i * .2, j * .2, .011, .05, .056, 'steel', .002, 10) for i in range(5) for j in range(5)]
    @T('drum', .8, .8, 330)
    def _(t):  # the round end of a big black instrument
        t.base('#1b1d20'); t.disc(.4, .4, .39, 0, .03, '#24272b', .01, 48); t.ring(.4, .4, .3, .345, .03, .05, '#31353a', 48); t.disc(.4, .4, .12, .03, .07, '#2b2f34', .015)
        for i in range(8): a = i * math.pi / 4; t.wire([(.4 + .12 * math.cos(a), .4 + .12 * math.sin(a), .04), (.4 + .37 * math.cos(a), .4 + .37 * math.sin(a), .036)], .014, '#3a3f45', 6); t.disc(.4 + .34 * math.cos(a + .39), .4 + .34 * math.sin(a + .39), .02, .05, .06, 'steel', .003, 12)
        t.box(.3, .6, .1, .05, .05, .052, '#e8d25a', .0005); t.box(.52, .2, .12, .06, .05, .052, '#f1f0ea', .0005)
    @T('redband', .8, .3, 270)
    def _(t): panel(t, '#ebeae4'); [t.poly([(x, .05), (x + .06, .05), (x + .14, .25), (x + .08, .25)], .012, .0128, '#b3332b', .0002) for x in (i * .13 - .02 for i in range(6))]

# ---- what gathers in any of these rooms
GREEN, CREAM, BLUE, ORANGE, SAND, WHITE, DGREEN, BROWN, YEL, RED = map(X, ('#cfe0c4', '#f3f0e7', '#5f86b8', '#e08a3a', '#d9c9a4', '#f4f4ee', '#4d6a48', '#a98a68', '#e2c24a', '#b9443a'))
WIRES = [X(c) for c in ('#f2f1ea', '#e8e6da', '#30343a', '#f2f1ea', '#c9b98b', '#4f78ac', '#d2783a')]

def dress(r, x0, x1, walls, seed=0):
    """Panels on the four walls. walls: for each wall its tiles, tint, panel width and number of rows"""
    for w, (kinds, tint, cell, n) in walls.items():
        hw, hh, ch = [min(a, b) for a, b in zip(r.at(x0), r.at(x1))]; e = (hw if w in 'fc' else hh) - ch; r.panels(w, x0, x1, np.linspace(-e, e, n + 1), cell, lambda i, j, k=kinds, t=tint: None if (f := r.rnd.choice(k)) is None else (f, (1, 1, 1) if f in ('net', 'books', 'photo', 'plugs', 'black', 'bluegrid') else t))
def corners(back='frame', c='strapped', low='wallB'): return lambda k: back if k % 2 == 0 else (c if k in (3, 5) else low)
def litter(r, x0, x1, bags, wires=3, hose=True, seed=0):
    """What gathers over the years: bundles of cable down each side, a white air hose along the ceiling, bags tied to the walls"""
    q = r.rnd; e = lambda w, x: (r.at(x)[0] if w in 'fc' else r.at(x)[1]) - r.at(x)[2]
    for w, v in (('l', .75), ('r', .7), ('l', -.55), ('r', -.8), ('c', .5))[:wires]: r.mess(w, x0, x1, e(w, x0) * v, 6, WIRES, .16, lift=.1)
    if hose: n = max(3, round((x1 - x0) / .8)); r.hose([r.pt('c', x0 + (x1 - x0) * i / n, -e('c', x0) * .62 + .07 * math.sin(i * 2.1 + seed), .17 + .05 * (i % 2)) for i in range(n + 1)], .085)
    for k in range(bags):
        while True:
            w = q.choice('llrrc'); x = q.uniform(x0 + .3, x1 - .3); v = q.uniform(-.8, .8) * e(w, x)
            if not r.near(w, x, v, .12): break
        f, t = q.choice((('cloth', WHITE), ('cloth', WHITE), ('cloth', BLUE), ('strapped', WHITE), ('cloth', SAND), ('cloth', ORANGE), ('net', (1, 1, 1))))
        r.bag(w, x, v, (q.uniform(.28, .55), q.uniform(.22, .42), q.uniform(.14, .26)), f, t, seed=k, turn=q.uniform(-.3, .3))
def loops(r, n, x0, x1, walls='lr'):
    """Loose loops of cable, plugged in at both ends"""
    q = r.rnd
    for k in range(n): w = q.choice(walls); x = q.uniform(x0, x1); v = q.uniform(-.5, .6); d = q.uniform(.12, .5) * (1 if x < (x0 + x1) / 2 else -1); any(r.near(w, x + d * i / 4, v - .15, .18) for i in range(5)) or r.cable([r.pt(w, x, v, .06), r.pt(w, x, v - .03, .16), r.pt(w, x + d * .5, v - q.uniform(.1, .35), .2), r.pt(w, x + d, v + q.uniform(-.1, .1), .15), r.pt(w, x + d, v + .02, .06)], q.uniform(.007, .014), q.choice(WIRES))

def helm(r, dx, desk=('deskA', 'deskB', 'deskC'), top=('laptop', 'deskC'), seat=X('#6b7f94')):
    """The control post: a desk under the hatch, screens at both sides, two seats. Mir's is at dx 0"""
    r.box((3.42 + dx, -.62, 0), (1.5, .72, .3), desk[0], 'metal', n=unit((.55, .8, 0)), up=(-.8, .55, 0), lm=26)
    for z in (-.36, .36): r.box((3.1 + dx, -.02 + (z > 0) * .0, z * 2.05), (.5, .55, .22), (desk[2], desk[1])[z > 0], 'metal', n=unit((1, 0, -z * 1.4)), lm=26); r.box((3.1 + dx, .62, z * 1.3), (.62, .42, .24), top[z > 0], 'black', n=unit((1, -.35, -z * .6)), lm=26)
    for z in (-.34, .34): r.box((4.35 + dx, -.72, z), (.36, .1, .4), 'cloth', 'cloth', seat, back=True, n=(1, 0, 0)); r.box((4.6 + dx, -.48, z), (.36, .5, .08), 'cloth', 'cloth', seat, back=True, n=(-1, .2, 0)); r.tube([(4.4 + dx, -.76, z), (4.4 + dx, -1.02, z)], .03, 'metal', seg=8)
def dinner(r, x):
    """The table everyone eats at"""
    r.box((x, -.5, 0), (.95, .72, .07), 'table', 'wood', n=(0, 1, 0), up=(1, 0, 0), back=True, lm=30); [r.tube([(x + a, -.53, b), (x + a * .8, -1.22, b * .8)], .022, 'metal', seg=8) for a in (-.32, .32) for b in (-.25, .25)]
def run_and_ride(r, x, xb):
    """The treadmill, and the exercise bicycle"""
    r.on('f', x, .0, (.85, .46, .06), 'tread', 'metal', lift=.03); [r.tube([(x - .32, -1.14, z), (x - .4, -.4, z), (x - .27, -.3, z * .6), (x - .27, -.3, 0)], .02, 'metal', seg=8, smooth=3) for z in (-.28, .28)]  # treadmill
    b = W3((xb, -.75, .92)); r.box(b, (.36, .4, .26), 'unit', 'black', n=(0, 0, -1), back=True); r.soft(b + (0, .42, 0), (.26, .1, .22), 'rubber', wob=0); r.tube([b, b + (0, .4, 0)], .03, 'metal', seg=8); r.tube([b + (-.2, 0, 0), b + (-.42, .55, 0), b + (-.36, .62, 0)], .022, 'metal', seg=8); r.tube([b + (-.36, .62, -.2), b + (-.36, .62, .2)], .018, 'rubber', seg=6); [r.box(b + (.1 * z, -.08 * z, .19 * z), (.12, .04, .1), 'rubber', back=True) for z in (-1, 1)]
