"""Tiangong from outside: clean white blankets with blue lettering, two bare metal radiators round the narrow parts, robot arms, and the big flexible wings, which are bronze-red. Laid out from pictures of the real station. See kit.py for how to run it."""
from russian import *
S = Sheet(2048); tiles(S); T = S.tile
WH, ICE, GOLD, FLEX, FLEXB = X('#fbfbf8'), X('#eef1f3'), X('#d9a441'), X('#ffffff'), X('#e0a184'); QUIET = X('#c9d0d5')
@T('flex', 1.0, 1.0, 330, (.32, .2))
def _(t):  # thin film cells: bronze-red strips with fine gold lines, laid on a sheet that folds up
    t.base('#c8743f'); r = random.Random(7)
    for i in range(6):
        for j in range(4): t.box(i / 6 + .004, j / 4 + .004, 1 / 6 - .008, .242, 0, .003, r.choice(('#6d2f22', '#74342a', '#662a20', '#7a3a2a')), .0005); [t.box(i / 6 + .012, j / 4 + .03 + k * .046, 1 / 6 - .024, .002, .003, .0036, '#b8794f', .0002) for k in range(5)]
@T('name', 4.2, .62, 300, (.8, 0))
def _(t): t.base('#f4f4f0|cloth'); t.text(.12, .16, .4, '中国空间站', '#1f3f7d', z=.002); t.text(2.94, .19, .15, 'TIANGONG', '#1f3f7d', z=.002)
@T('flag', .96, .64, 300, (.6, 0))
def _(t):  # the national flag, stars where its rules put them
    t.base('#de2910'); u = .64 / 20
    def star(x, y, q, a): t.poly([(x + q * (1 if k % 2 == 0 else .382) * math.sin(a + k * math.pi / 5), y + q * (1 if k % 2 == 0 else .382) * math.cos(a + k * math.pi / 5)) for k in range(10)], .001, .003, '#ffde00', .0002)
    X0, Y0 = 5 * u, 15 * u; star(X0, Y0, 3 * u, 0)
    for x, y in ((10, 18), (12, 16), (12, 13), (10, 11)): star(x * u, y * u, u, math.atan2(X0 - x * u, Y0 - y * u))
def put(r, x, a, R, w, h, tile):
    """A picture on the round side of the hull, the right way up for someone looking at that side"""
    s = -1 if a < 180 else 1; r.grid([[pol(x - s * (i / 8 - .5) * w, a + math.degrees(s * k * h / 2 / R), R + .03) for i in range(9)] for k in np.linspace(-1, 1, 5)], tile, WHITE)
def flexwing(r, base, d, root, L, w, face, n, skin=0):
    """A wing that unfolds like a paper fan: film cells, a mast behind, a box at each end"""
    base, d, face = W3(base), unit(d), unit(face); v = np.cross(face, d); at = lambda u, h=0, k=0: base + d * u + v * k - face * h
    sheet(r, at(root) - v * w / 2, d, v, L, w, n, 2, 'flex', 'cellback', FLEX, FLEXB, gap=.05, edge=X('#d8c9a8'), thick=.02)
    lattice(r, at(root - .1, .16), at(root + L, .16), .16, max(6, round(L * .8)), X('#c9ccd0'), .012)
    for u in (root - .06, root + L + .06): r.box(at(u), (w + .1, .14, .16), 'plain', 'plain', X('#e6e8ea'), n=face, up=d, back=True)
    r.cyl(base + d * max(root - 1.1, skin), base + d * (root - .12), .2, 'metal', 'metal', seg=16, tint=X('#e3e5e8')); r.cyl(at(root - .5), at(root - .25), .3, 'plate', 'plate', seg=18, tint=ICE)
def arm(r, P, q=.13):
    """A robot arm: white tubes, a grey joint at each bend and a hand at both ends"""
    P = [W3(p) for p in P]
    for a, b in zip(P, P[1:]): d = unit(b - a); r.tube([a, b], q, 'plain', WH, seg=12); [r.cyl(a + (b - a) * k - d * .05, a + (b - a) * k + d * .05, q * 1.12, 'plain', 'plain', seg=12, tint=X('#2f5fa8')) for k in (.3, .7)]
    for p in P[1:-1]: r.ball(p, q * 1.55, 'metal', QUIET, 14)
    for p in (P[0], P[-1]): r.ball(p, q * 1.35, 'metal', QUIET, 12)
    r.box(P[1] + (0, q * 2, 0), (.2, .14, .14), 'box', 'plain', QUIET)
def fin(r, x0, x1, R, a0, a1, n): [r.shell([(x0, R), (x1, R)], a0 + (a1 - a0) * k / n, a0 + (a1 - a0) * (k + 1) / n, 'radiator', WHITE, 4, False) for k in range(n)]
def port(r, c, d, q=.74): c, d = W3(c), W3(d); r.cyl(c, c + d * .2, q, 'ringbolts', 'dock', seg=28)
def core():
    r = Room('core', S); prof = [(2.5, 1.1), (3, 1.4), (8.6, 1.4), (9.6, 2.1), (15, 2.1), (15.6, 1.6), (16.6, .9)]; R = across(prof); w = windows(r, R, 'tiangong')
    hull(r, [(1.4 + 1.4 * math.cos(t), 1.4 * math.sin(t)) for t in np.linspace(math.pi - .55, .62, 9)], WH, step=1.15, seams=False, seed=2); r.cyl((0, 0, 0), (.32, 0, 0), .7, 'ringbolts', 'dock', seg=28, r1=.82)
    for d in ((0, 1, 0), (0, -1, 0)): port(r, W3((1.4, 0, 0)) + W3(d) * 1.2, d)
    for d in ((0, 0, 1), (0, 0, -1)): c = W3((1.4, 0, 0)); d = W3(d); r.cyl(c + d * 1.15, c + d * 1.4, .84, 'ringbolts', seg=28, caps=False)
    hull(r, prof[:3], WH, seed=3); hull(r, prof[2:4], ICE, 'plate', seed=4); hull(r, prof[3:], WH, seed=5); [band(r, x, 1.4, QUIET) for x in (4.3, 5.8, 7.4)]; [band(r, x, 2.1, QUIET) for x in (11.2, 13.2)]
    for a in (35, 145, 215, 325): fin(r, 3.2, 8.4, 1.45, a - 20, a + 20, 2)
    for s in (-1, 1): flexwing(r, (6.4, 0, 0), (0, 0, s), 2.4, 12.6, 2.8, (0, 1, 0), 11, skin=1.4)
    arm(r, [(4, 1.5, 0), (4, 2.2, 0), (8.4, 3.6, .8), (12.6, 2.75, 1.0), (12.9, 2.15, .85)], .15); r.box((4, 1.5, 0), (.5, .5, .2), 'plate', 'plain', n=(0, 1, 0), up=AX)
    [put(r, 12.3, a, 2.1, 4.2, .62, 'name') for a in (62, 298)]; [put(r, 15.0, a, 2.1, .96, .64, 'flag') for a in (62, 298)]
    bits(r, 3, 8.4, R, 22, 5, w + [(4, 0), (6.4, 90), (6.4, 270), (7, 180)] + [(x, a) for x in (4, 5, 6, 7, 8) for a in (35, 145, 215, 325)], .7); bits(r, 9.8, 14.8, R, 56, 6, w + [(x, a) for x in (10.6, 11.4, 12.2, 13, 13.8, 14.6) for a in (54, 70, 290, 306)], .7)
    rails(r, 9.8, 14.8, 2.1, (22, 106, 140, 163, 220, 254, 338), SKY); rails(r, 3.1, 8.4, 1.4, (8, 172), SKY); [thrusters(r, 15.1, a, 1.95, .9) for a in (45, 135, 225, 315)]
    q = pol(14.2, 180, 2.1); dish(r, q + (0, -1.0, 0), (.2, -1, 0), .55, WH, q); r.cyl((16.55, 0, 0), (16.68, 0, 0), .78, 'ringbolts', 'dock', seg=28); return r
SKY = X('#4f86c6')
def lab(id, seed):
    r = Room(id, S); prof = [(0, .8), (.4, 1.35), (3.2, 1.35), (4, 2.1), (12, 2.1), (12.6, 1.5), (15.4, 1.5), (15.8, 1.3), (17.9, .7)]; R = across(prof); w = windows(r, R, 'tiangong')
    hull(r, prof[:3], WH, seed=seed); hull(r, prof[2:4], ICE, 'plate', seed=seed + 1); hull(r, prof[3:5], WH, seed=seed + 2); hull(r, prof[4:7], WH, seed=seed + 3); hull(r, prof[6:8], ICE, 'plate', seed=seed + 4, step=.9); hull(r, [(15.8, 1.3), (16.9, .98)], WH, 'rib', step=.8, seams=False); sector(r, [(16.9, .98), (17.9, .7)], 6, 'foil', GOLD); r.disc((17.9, 0, 0), AX, .7, 'plate', WH, 24)
    [band(r, x, 2.1, QUIET) for x in (6.4, 8.6, 10.6)]; band(r, 12.68, 1.5, QUIET); sector(r, [(12.75, 1.54), (13.55, 1.54)], 8, 'foil', GOLD); [band(r, x, 1.52, QUIET, .05) for x in (12.75, 13.55)]; band(r, 1.6, 1.35, QUIET)
    for a in (40, 320): fin(r, 4.4, 11.6, 2.15, a - 13, a + 13, 2)
    for q in (-1, 1): flexwing(r, (16.4, 0, 0), (0, 0, q), 2.2, 25.3, 3.6, (0, 1, 0), 20, skin=1.0)
    r.cyl((16.4, 0, -1.6), (16.4, 0, 1.6), .32, 'plate', 'plate', seg=20, tint=ICE)
    [put(r, 7.6, a, 2.1, 4.2, .62, 'name') for a in (68, 292)]; [put(r, 10.5, a, 2.1, .96, .64, 'flag') for a in (68, 292)]
    keep = [(x, a) for x in np.arange(4.4, 11.8, .8) for a in (34, 46, 314, 326)] + [(x, a) for x in np.arange(6, 10.6, .7) for a in (62, 74, 286, 298)]
    bits(r, 4.1, 11.8, R, 80, seed + 5, w + keep, .7); bits(r, .6, 3, R, 12, seed + 6, w, .6); bits(r, 13.8, 15.3, R, 14, seed + 7, w, .6); rails(r, 4.2, 11.8, 2.1, (10, 95, 130, 165, 195, 230, 265, 350), SKY); rails(r, .6, 3.1, 1.35, (45, 135, 225, 315), SKY); return r, R
def wentian():
    r, R = lab('wentian', 20); arm(r, [(6, 2.05, 0), (6, 2.7, 0), (8.6, 3.2, .3), (11, 2.7, .3), (11.2, 2.2, .25)], .1); r.cyl((14.4, -1.4, 0), (14.4, -1.62, 0), .62, 'ringbolts', 'plate', seg=28); r.tube([(14.4 + .5 * math.cos(t), -1.68, .5 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 17)], .02, 'plain', SKY, seg=5); return r  # the airlock's door faces Earth
def mengtian():
    r, R = lab('mengtian', 40); r.box((14.4, -1.5, 0), (1.3, 1.2, .16), 'plate', 'plain', WH, n=(0, -1, 0), up=(0, 0, 1)); [r.box((14.4, -1.62, s * .3), (1.1, .5, .1), 'box', 'plain', n=(0, -1, 0), up=(0, 0, 1)) for s in (-1, 1)]
    for k, x in enumerate((5, 8, 9.4, 10.8)): on(r, x, 180, 2.1, (.9, .7, .22), 'plate' if k % 2 else 'box', WH)  # shelves for experiments that live outside
    return r
def shenzhou():
    r = soyuz(S, 'sz24', tint=X('#eceeea')); r.P[:] = [np.asarray(p, float) * 1.22 for p in r.P]; return r
def tianzhou():
    r = Room('tz10', S); prof = [(0, .8), (.6, 1.3), (1.2, 1.67), (7, 1.67), (7.4, 1.4), (10.6, 1.4)]; R = across(prof); hull(r, prof[:4], WH, seed=61); hull(r, prof[3:], ICE, 'plate', seed=62, step=1.1); r.cyl((0, 0, 0), (.2, 0, 0), .76, 'ringbolts', 'dock', seg=28); [band(r, x, 1.67, QUIET) for x in (3.1, 5)]
    lid(r, 10.6, .1, 1.4, 1, 'foil', GOLD, 8, 3); [r.cyl((10.58, .75 * math.cos(a), .75 * math.sin(a)), (11.0, .75 * math.cos(a), .75 * math.sin(a)), .13, 'bell', seg=14, r1=.27) for a in (.8, 2.4, 3.9, 5.5)]
    for s in (-1, 1): wing(r, (9, 0, 0), (0, 0, s), 1.8, 5.65, 2, face=(0, 1, 0), n=4, nv=2, back=X('#d9dcde'))
    [put(r, 4.0, a, 1.67, .96, .64, 'flag') for a in (62, 298)]; bits(r, 1.4, 6.9, R, 40, 63, [(4, 62), (4, 298)], .7); rails(r, 1.4, 6.8, 1.67, (30, 90, 150, 210, 270, 330), SKY); [thrusters(r, 9.9, a, 1.4, .9) for a in (45, 135, 225, 315)]; return r

if __name__ == '__main__': run_hull('tiangong', S, lambda: [(core(), (1.4, 0, 0), 'aft'), (wentian(), (0, 0, 1.35), 'stbd'), (mengtian(), (0, 0, -1.35), 'port'), (shenzhou(), (1.4, 0, 0), 'fwd'), (tianzhou(), (-15.2, 0, 0), 'aft')])
