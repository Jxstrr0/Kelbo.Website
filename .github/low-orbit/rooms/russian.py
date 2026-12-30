"""What Mir and the Salyuts share outside: sewn hulls, solar wings, portholes, masts and the Soyuz and Progress ships. See outside.py for the tiles"""
from outside import *
import re, json
CREAM, SOY, BLUE, YEL, SILV, SOOT = X('#f3efe2'), X('#a9ad98'), X('#4b74b8'), X('#d9b64a'), X('#cfd3d6'), X('#2b2d30'); CELL, BACK = X('#d6d2ea'), X('#eee6cc')

def across(prof): xs, rs = zip(*prof); return lambda x: float(np.interp(x, xs, rs))
def hull(r, prof, tint=CREAM, tile='blanket', step=1.35, seams=True, seed=0):
    """A stepped round body in sewn pieces, each a slightly different white, with a metal strap where the shape changes"""
    q = random.Random(seed); shade = lambda k: tuple(c * q.uniform(.86, 1) for c in tint)
    for (x0, a), (x1, b) in zip(prof, prof[1:]):
        m = max(1, round((x1 - x0) / step)); n = max(6, round(2 * math.pi * max(a, b) / step)); f = lambda i: (x0 + (x1 - x0) * i / m, a + (b - a) * i / m)
        for i in range(m): sector(r, [f(i), f(i + 1)], n, tile, shade, 3, off=q.uniform(0, 40))
    if seams: [band(r, x, R - .005, SILV, .07, .025, 10) for x, R in prof[1:-1]]
def porthole(r, R, at, dir, q):
    """A window's rim outside, straight out from the pane in the room behind it (the at, dir and r that ancestors.js lists). It is open at the back, so you can see out"""
    c, d = np.array(at, float), np.array(dir, float); t = 0
    while math.hypot(*(c + d * t)[1:]) < R(at[0]) + .03: t += .01
    p = c + d * t; r.cyl(p - d * .3, p, q * 1.7, 'metal', seg=20, caps=False); r.disc(p, d, q * 1.7, 'port', seg=20)
SITE_JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../low-orbit/js/ancestors.js')
def panes(station, id):
    """The windows of a room, as the page lists them, so the rims outside sit right over them"""
    t = open(SITE_JS).read(); t = t[t.index(f"id: '{station}', "):]; t = t[t.index(f"{{ id: '{id}',"):]; t = t[:t.index('] },')] if '] },' in t else t; m = re.search(r'panes: \[(.*?\})\]', t); return [json.loads(re.sub(r'(\w+):', r'"\1":', q)) for q in re.findall(r'\{[^}]*\}', m[1])]
def windows(r, R, station):
    P = panes(station, r.id); [porthole(r, R, p['at'], p['dir'], p['r']) for p in P]; return [(p['at'][0], math.degrees(math.atan2(p['at'][2], p['at'][1]))) for p in P]
def wing(r, base, d, root, L, w, face=(0, 1, 0), tint=CELL, back=BACK, n=None, nv=None, skin=0):
    """One solar wing standing out along d from base, its cells looking along face, on a drum and a boom. skin keeps the drum out of the room inside"""
    base, d, face = np.array(base, float), unit(d), np.array(face, float); face = unit(face - d * face.dot(d)); v = np.cross(face, d); n = n or max(2, round(L / 1.2))
    sheet(r, base + d * root - v * w / 2, d, v, L, w, n, nv or max(1, round(w / 1.2)), tint=tint, btint=back, gap=.04, edge=X('#c9c4b2')); r.cyl(base + d * max(root - .95, skin), base + d * (root - .35), .17, 'metal', 'metal', seg=12); r.tube([base + d * (root - .4), base + d * (root + .05)], .06, 'metal', seg=8)
    for s in (-1, 1): r.tube([base + d * (root - .3), base + d * root + v * s * w * .45], .03, 'plain', SILV, seg=5)
    r.tube([base + d * root - face * .05, base + d * (root + L) - face * .05], .045, 'plain', X('#d8d2bd'), seg=5)
def lattice(r, a, b, w, n, tint=X('#dcdcd8'), q=.022):
    """A square girder from a to b with crossed braces"""
    a, b = np.array(a, float), np.array(b, float); d = unit(b - a); u = unit(np.cross(d, (1, 0, 0) if abs(d[0]) < .9 else (0, 0, 1))); v = np.cross(d, u); C = [(u + v) * w / 2, (u - v) * w / 2, (-u - v) * w / 2, (v - u) * w / 2]
    for c in C: r.tube([a + c, b + c], q, 'plain', tint, seg=4)
    for i in range(n):
        p, e = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        for k in range(4): r.tube([p + C[k], e + C[(k + 1) % 4]] if i % 2 else [p + C[(k + 1) % 4], e + C[k]], q * .7, 'plain', tint, seg=3); r.tube([e + C[k], e + C[(k + 1) % 4]], q * .7, 'plain', tint, seg=3)
def bits(r, x0, x1, R, n, seed=0, keep=(), size=1):
    """Boxes, sensors, little whips and covers scattered over the skin, clear of what is in keep: (x, angle)"""
    q = random.Random(seed); far = lambda x, a: all(math.hypot(x - b, R(x) * math.radians((a - c + 180) % 360 - 180)) > .6 for b, c in keep)
    for i in range(n):
        x, a = q.uniform(x0, x1), q.uniform(0, 360)
        if not far(x, a) or abs(R(x + .2) - R(x - .2)) > .06: continue
        k = i % 8
        if k == 7: p = pol(x, a, R(x)); r.tube([p, p + rad(a) * q.uniform(.5, .9) + AX * q.uniform(-.3, .3)], .012, 'plain', SILV, seg=4)
        elif k == 5: r.cyl(pol(x, a, R(x) - .02), pol(x, a, R(x) + q.uniform(.12, .3)), q.uniform(.07, .16), 'metal', 'port', seg=12)
        elif k == 3: r.box(pol(x, a, R(x) + .0), (q.uniform(.5, 1.1) * size, q.uniform(.3, .6), .05), 'plate', 'plain', q.choice((X('#e2d9b8'), X('#c9b483'), WHITE)), n=rad(a), up=tan(a))
        else: on(r, x, a, R(x), (q.uniform(.16, .6) * size, q.uniform(.14, .45), q.uniform(.08, .26)), 'box', q.choice((WHITE, X('#e8e2cd'), GREY, X('#c7ab6c'), X('#6b6d70'))))
def rails(r, x0, x1, R, angles, tint=YEL): [rail(r, x0, x1, a, R, tint) for a in angles]
def thrusters(r, x, a, R, s=1): c = pol(x, a, R + .1); r.box(c, (.42 * s, .34 * s, .2), 'box', 'plain', X('#d8d4c4'), n=rad(a), up=tan(a)); [r.cyl(c + d * .16 * s, c + d * .36 * s, .035, 'bell', seg=8, r1=.08, tint=X('#c9b08a')) for d in (tan(a), -tan(a), rad(a) * .6 + AX * .8)]

def soyuz(S, id, cargo=False, tint=SOY, old=False):
    """Soyuz, or its cargo sister Progress, with its docking end at the origin. The first ones wore a paler coat"""
    r = Room(id, S); G = tint; W = X('#e9e6d8'); r.cyl((0, 0, 0), (.35, 0, 0), .45, 'ringbolts', 'dock', seg=20, r1=.6)
    if cargo: p = [(.35, .6), (.7, 1.05), (2.6, 1.1), (2.95, .87), (4.4, .92), (4.75, 1.07)]; hull(r, p, G, step=1.1, seed=3); [r.ball(pol(3.7, k * 45, .86), .24, 'metal', X('#cfd2d0'), 10) for k in range(8)]; [r.box(pol(1.6, a, 1.12), (.9, .5, .16), 'box', 'plain', W, n=rad(a), up=tan(a)) for a in (60, 200, 300)]
    else:
        p = [(1.45 + 1.13 * math.cos(t), 1.13 * math.sin(t)) for t in np.linspace(math.pi - .5, .5, 9)]; hull(r, p, G, step=1.2, seams=False, seed=5); band(r, 1.45, 1.12, SILV, .1, .03); r.cyl((2.4, 0, 0), (2.68, 0, 0), .64, 'ringbolts', seg=20, caps=False)
        hull(r, [(2.65, .7), (2.9, .86), (3.6, 1.02), (4.4, 1.09), (4.7, 1.09)], tuple(c * .9 for c in G), step=1.0, seams=False, seed=6); [r.disc(pol(3.7, a, 1.045), unit(rad(a) - AX * .12), .17, 'port', seg=18) for a in (0, 180)]; r.cyl(pol(1.45, 180, 1.1), pol(1.45, 180, 1.16), .17, 'metal', 'port', seg=16); r.cyl(pol(1.45, 0, 1.1), pol(1.45, 0, 1.16), .17, 'metal', 'port', seg=16)
        r.disc(pol(1.45, 90, 1.14), rad(90), .36, 'plate', X('#c9cbb9'), 20); r.tube([pol(3.9, 210, 1.05), pol(3.75, 210, 1.45)], .06, 'plain', GREY, seg=8)  # the side hatch, and the pilot's periscope
    band(r, 4.72, 1.09, SILV, .1, .03); [r.tube([pol(4.72, k * 30, 1.08), pol(4.96, k * 30 + 15 * (-1) ** k, 1.1)], .025, 'plain', SILV, seg=4) for k in range(12)]; lid(r, 4.93, .3, 1.1, -1, 'plain', GREY, 4)
    hull(r, [(4.95, 1.1), (6.6, 1.12)], W, 'radiator', step=.85, seams=False, seed=8); hull(r, [(6.6, 1.12), (7.2, 1.36)], X('#dcd8c6'), 'rib', step=.9, seams=False); band(r, 6.6, 1.12, SILV); band(r, 7.18, 1.35, SILV); lid(r, 7.2, .1, 1.36, 1, 'foil', X('#b9b6aa'), 8, 3); r.shell([(7.2, .28), (7.4, .33), (7.62, .47)], 0, 360, 'bell', X('#b8b2ac'), 20, False); r.disc((7.3, 0, 0), (1, 0, 0), .3, 'plain', SOOT, 16)
    [r.cyl((7.2, .75 * math.cos(a), .75 * math.sin(a)), (7.42, .75 * math.cos(a), .75 * math.sin(a)), .06, 'bell', seg=8, r1=.12) for a in (.6, 2.5, 3.8, 5.7)]; [thrusters(r, 6.35, a, 1.12, .8) for a in (45, 135, 225, 315)]; [on(r, 5.6, a, 1.11, (.5, .4, .14), 'box', X('#d9d5c5')) for a in (15, 160, 200, 340)]
    for s in (-1, 1): wing(r, (5.9, 0, 0), (0, 0, s), 1.5, 3.8, 1.05, n=4, nv=1)
    c = (.6, 1.9, 0); r.tube([(1.2, 1.1, 0), c], .03, 'plain', GREY, seg=5); dish(r, c, (-1, .2, 0), .28, X('#e8e8e2')); r.tube([(2, 0, 1), (1.1, .2, 2)], .025, 'plain', GREY, seg=5); r.box((1.05, .2, 2.03), (.24, .24, .06), 'box', 'plain', n=(-1, 0, .3)); r.tube([pol(1.0, 250, 1.0), pol(.6, 250, 1.7)], .02, 'plain', GREY, seg=4)
    if old: r.tube([pol(4.9, 45, 1.1), pol(6.9, 45, 1.9)], .015, 'plain', SILV, seg=4)
    return r
