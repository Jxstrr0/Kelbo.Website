"""Skylab from outside, as its last crew left it: one wing gone, two sunshades over the bare gold workshop. See kit.py for how to run it."""
from outside import *
S = Sheet(2048); tiles(S); T = S.tile
@T('sail', 1.4, 1.4, 260, (.85, 0))
def _(t): t.field(lambda x, y: .03 * math.sin(x * 2 * math.pi / .2 + .6 * noise(x * 3, y * 3)) + .02 * noise(x * 7, y * 5) + .01 * noise(x * 25, y * 22), '#efeade|cloth', 150, 150)
@T('sun', 1.6, 1.6, 300, (.45, .1))
def _(t):  # the end of the telescope drum, with a door for each instrument
    t.base('#cfd1d0'); t.disc(.8, .8, .78, 0, .02, '#f0f0ec', .006, 56)
    for i, (x, y, q) in enumerate(((.8, 1.2, .2), (1.15, 1.0, .17), (1.17, .6, .19), (.8, .42, .2), (.44, .6, .17), (.42, 1.0, .19), (.8, .8, .13), (.62, .98, .06), (.98, .78, .06))): t.disc(x, y, q, .02, .05, '#d5d7d6', .01, 32); t.disc(x, y, q * .72, .05, .052, '#0b0d10', .002, 32) if i % 3 else (t.disc(x, y, q * .9, .05, .06, '#e8e8e4', .004, 32), t.box(x - q * .7, y - .015, q * 1.4, .03, .06, .07, 'steel', .003))
@T('usa', 2.4, .5, 260, (.55, .1))
def _(t): t.base('#ecedec'); t.text(.16, .15, .22, 'UNITED STATES', '#a3262b', .002)
BLK, GOLD, ORG, TITAN = X('#24262a'), X('#e6a24a'), X('#e39a4c'), X('#b9b3a4')

def workshop():
    r = Room('ows', S); R = 3.28; checks = lambda k: BLK if k % 6 in (0, 1) else X('#f2f2ee')
    lid(r, 0, .75, R, -1, 'foil', GOLD, 12, 3); sector(r, [(0, R), (1, R)], 18, 'rib', checks); band(r, .06, R, STEEL); band(r, 1, R, STEEL)
    sector(r, [(1, R), (2.1, R)], 12, 'plate', lambda k: BLK if k % 3 else X('#d8d9d6')); band(r, 2.1, R, X('#cbb489'), .16)
    for i in range(6): sector(r, [(2.1 + i * 1.584, R), (2.1 + (i + 1) * 1.584, R)], 15, 'foil', lambda k, i=i: tuple(c * (.86 + .14 * ((k * 5 + i * 3) % 4) / 3) for c in GOLD), off=i * 5)
    for x in (4.2, 6.85, 9.5): band(r, x, R - .01, X('#c9a35c'), .1, .03)
    for a in (20, 200, 285): r.box(pol(6.85, a, R + .03), (9.3, .3, .14), 'plate', 'plain', X('#d9d5c8'), n=rad(a), up=tan(a))  # tunnels for wiring
    r.box(pol(6.85, 262, R + .02), (9.3, .12, .1), 'foil', 'plain', X('#9c6c30'), n=rad(262), up=tan(262))
    band(r, 11.6, R, STEEL, .16); sector(r, [(11.6, R), (13.2, R)], 18, 'rib', lambda k: checks(k + 3)); band(r, 13.2, R, STEEL)
    sector(r, [(13.2, R), (14.6, 1.55), (14.7, 1.4)], 12, 'plate', X('#a5a8a7'), 2)
    for k in range(22): a = k * 360 / 22; q = pol(13.72, a, 2.98); r.ball(q, .33, 'metal', TITAN, 12)  # gas bottles for the thrusters
    r.cyl((14.7, 0, 0), (15.35, 0, 0), .8, 'foil', seg=16, tint=GOLD, caps=False); r.cyl((15.35, 0, 0), (15.6, 0, 0), 1.42, 'radiator', 'radiator', seg=8)
    for a in (45, 225): r.box(pol(13.0, a, R + .22), (.7, .5, .5), 'box', 'plain', n=rad(a), up=tan(a)); [r.cyl(pol(13.0, a, R + .25) + tan(a) * .22 * s, pol(13.0, a, R + .25) + tan(a) * .52 * s, .07, 'bell', seg=10, r1=.15, tint=GREY) for s in (-1, 1)]
    # the wing that opened
    b = np.array((2.7, 0, 0)); r.box((2.7, 0, 3.55), (1.1, 1.0, .7), 'box', 'plate', X('#dfe0dc'), n=(0, 0, 1), up=(0, 1, 0)); r.box((2.7, 0, 8.35), (.62, .55, 9.0), 'plain', 'usa', n=(0, 0, 1), up=(0, 1, 0)); r.quad((3.02, -.27, 3.9), (3.02, -.27, 12.8), (3.02, .27, 12.8), (3.02, .27, 3.9), 'radiator'); [r.tube([(2.7 + s * .3, -.25, 4.0), (2.7 + s * .5, -.4, 3.3)], .05, 'plain', GREY, seg=5) for s in (-1, 1)]
    for i in range(3): z = 4.35 + i * 2.85; sheet(r, (3.12, .02, z + 2.62), (1, 0, 0), (0, 0, -1), 8.9, 2.62, 10, 2, tint=X('#dfe4f4'), btint=X('#dcd9cd'), gap=.05); [r.tube([(3.0, 0, z + q), (12.0, -.03, z + q)], .035, 'plain', GREY, seg=5) for q in (.65, 1.97)]
    # what was left of the one that tore away
    r.box((2.7, 0, -3.5), (1.0, .9, .5), 'box', 'plate', X('#c9cac6'), n=(0, 0, -1), up=(0, 1, 0)); [r.tube([(2.5 + i * .13, .2 - i * .1, -3.7), (2.6 + i * .2, .15 - i * .2, -3.95 - .12 * (i % 2)), (2.75 + i * .1, .3 - i * .3, -4.2 - .1 * i)], .022, 'plain', (GREY, X('#a5452f'), X('#e6e2d2'))[i % 3], seg=4, smooth=3) for i in range(6)]
    # the sunshades: the first crew's orange parasol, and the second crew's sail tied over it
    def shade(x0, x1, w, y, tint, seed, under):
        q = random.Random(seed); ph = [q.uniform(0, 6) for _ in range(5)]; nx, nz = 14, 14; G = [[None] * (nz + 1) for _ in range(nx + 1)]
        for i in range(nx + 1):
            for j in range(nz + 1): u, v = i / nx, j / nz * 2 - 1; edge = abs(v) ** 3; G[i][j] = (x0 + (x1 - x0) * u + .1 * math.sin(3 * v + ph[0]), y + .05 * math.sin(9 * u + ph[1]) * math.cos(5 * v + ph[2]) + .03 * math.sin(23 * u + 6 * v + ph[3]) - .28 * edge - .12 * max(0, u * 2 - 1) ** 3, v * w / 2 * (1 - .05 * math.sin(u * math.pi)))
        G = np.array(G)
        for a, b in ((0, 7), (7, 14)):
            for c, d in ((0, 7), (7, 14)): g = G[a:b + 1, c:d + 1]; r.grid(g, 'sail', tint); r.grid(g - (0, .012, 0), 'sail', under, flip=True)
    shade(3.0, 10.1, 7.0, 3.78, ORG, 2, X('#d8d2c2')); shade(2.2, 9.2, 6.3, 3.98, X('#efe3c4'), 5, X('#cbb98f'))
    r.tube([(6.4, 3.2, 0), (6.4, 3.8, 0)], .07, 'metal', seg=8); [r.tube([(-.6, 3.05, s * .5), (9.6, 4.0, s * 3.0)], .035, 'metal', seg=6) for s in (-1, 1)]; r.box((6.4, 3.3, 0), (.6, .6, .2), 'box', 'plain', n=(0, 1, 0), up=(1, 0, 0))
    # small things on the skin
    r.disc(pol(8.25, 97.5, R + .015), rad(97.5), .27, 'port'); rail(r, .1, 2.0, 40, R, X('#4b74b8')); rail(r, .1, 2.0, 140, R, X('#4b74b8')); rail(r, 11.7, 13.1, 90, R, X('#4b74b8'))
    q = random.Random(12)
    for i in range(26): x = q.choice((q.uniform(.2, 1.9), q.uniform(11.8, 13.0), q.uniform(2.4, 11.2))); a = q.uniform(25, 335); on(r, x, a, R, (q.uniform(.2, .55), q.uniform(.2, .5), q.uniform(.1, .2)), 'box', q.choice((WHITE, X('#d9d5c8'), GREY, X('#c9a35c'))))
    return r

def hall():
    r = Room('mda', S); W = lambda k: X('#eeeeea') if k % 3 else X('#d2d4d2')
    # the airlock's narrow tube with its gas bottles, and the frame that carried the telescopes
    sector(r, [(0, 1.56), (3.5, 1.56)], 8, 'plate', lambda k: X('#d5d6d2') if k % 2 else X('#b7b9b6')); lid(r, 0, .5, 1.56, -1)
    for k in range(6): a = k * 60 + 30; r.ball(pol(1.15, a, 2.25), .56, 'foil', X('#d9d6cc'), 16); r.shell([(1.12, .575), (1.18, .575)], 0, 360, 'metal', STEEL, 16, False, cy=pol(0, a, 2.25)[1], cz=pol(0, a, 2.25)[2]); [r.tube([pol(x, a - 14, 3.0 if x < .2 else 1.6), pol(1.15 if x < 1 else 2.6, a - 14, 2.9 if x < 1 else 1.6)], .05, 'plain', STEEL, seg=6) for x in (.1, 2.2)]
    for k in range(6): a = k * 60; r.ball(pol(2.35, a, 1.95), .36, 'metal', TITAN, 12)
    for k in range(12): a = k * 30; r.tube([pol(.0, a, 3.1), pol(3.3, a + (15 if k % 2 else -15), 1.62)], .045, 'plain', X('#dcdcd8'), seg=5)
    # the control deck, wrapped in radiators, with four windows. Their rims are open at the back, or you couldn't see out from inside
    band(r, 3.5, 1.58, STEEL); sector(r, [(3.5, 1.6), (5.0, 1.6)], 8, 'radiator', X('#f4f4f0')); band(r, 5.0, 1.6, STEEL)
    for k in range(4): a = k * 90 + 45; r.cyl(pol(4.15, a, 1.56), pol(4.15, a, 1.66), .3, 'metal', seg=20, caps=False); r.disc(pol(4.15, a, 1.66), rad(a), .3, 'port', seg=20); r.tube([pol(4.15 - .36, a, 1.68), pol(4.15 - .36, a, 1.9)], .02, 'plain', GREY, seg=4); r.disc(pol(4.15 - .62, a, 1.72), rad(a), .27, 'plain', X('#e8e8e4'), 16)
    for x in (5.0, 6.75, 8.5): sector(r, [(x, 1.6), (x + 1.7, 1.6)], 10, 'plate', W, 3, off=x * 9); band(r, x + 1.7, 1.6, GREY, .06, .025)
    sector(r, [(10.2, 1.6), (10.62, .82), (10.7, .8)], 8, 'plate', X('#dfe0dc')); r.cyl((10.6, 0, 0), (10.72, 0, 0), .55, 'metal', 'dock', seg=28)
    r.cyl((9.2, -1.5, 0), (9.2, -2.35, 0), .55, 'plate', 'dock', seg=24); r.cyl((9.2, -2.1, 0), (9.2, -2.2, 0), .62, 'ringbolts', seg=24)  # the spare port, kept for a rescue
    q = random.Random(4)
    for i in range(34): x, a = q.uniform(3.7, 10.0), q.uniform(0, 360); s = (q.uniform(.25, .8), q.uniform(.2, .55), q.uniform(.12, .32)); (x < 4.7 or 150 < a < 210 and x > 8.4) or on(r, x, a, 1.6, s, 'box', q.choice((WHITE, X('#e4e2d8'), GREY, X('#caa25a'), BLK)))
    for a in (15, 75, 165, 195, 285, 345): rail(r, 5.2, 10.0, a, 1.6, X('#4b74b8'))
    on(r, 7.4, 180, 1.6, (1.9, 1.0, .55), 'plate', X('#d9d5c8')); [r.cyl(pol(6.9 + i * .5, 180, 2.1), pol(6.9 + i * .5, 180, 2.4), .17, 'metal', 'port', seg=14) for i in range(3)]  # cameras looking at Earth
    dish(r, pol(6.2, 215, 2.5), (.2, -1, -.3), .5, mast=pol(6.2, 215, 1.6))
    # the frame that swung the telescopes up
    J = [(2.5, 2.9, 1.7), (2.5, 2.9, -1.7), (7.9, 3.35, 1.5), (7.9, 3.35, -1.5), (4.5, 3.35, 1.5), (4.5, 3.35, -1.5)]; F = [(.05, 2.55, 1.9), (.05, 2.55, -1.9), (.05, 3.1, .3), (.05, 3.1, -.3), (5.05, 1.45, .75), (5.05, 1.45, -.75), (8.4, 1.45, .75), (8.4, 1.45, -.75)]
    for a, b in ((F[0], J[4]), (F[1], J[5]), (F[2], J[4]), (F[3], J[5]), (J[4], J[2]), (J[5], J[3]), (J[4], J[5]), (J[2], J[3]), (F[4], J[4]), (F[5], J[5]), (F[4], J[2]), (F[5], J[3]), (F[6], J[2]), (F[7], J[3]), (J[2], J[5])): r.tube([a, b], .07, 'plain', X('#e6e6e2'), seg=8)
    # two long whiskers with cone antennas
    for s in (-1, 1):
        p0, p1 = pol(.1, 100 * s, 3.25), pol(1.2, 118 * s, 10.5); d = unit(p1 - p0); r.tube([p0, p1], .05, 'plain', STEEL, seg=6); r.cyl(p1, p1 + d * .75, .06, 'metal', seg=12, r1=.42, tint=STEEL); r.disc(p1 - d * .05, -d, .5, 'plain', X('#d8d8d4'), 14); r.disc(p1 - d * .06, d, .5, 'plain', X('#d8d8d4'), 14)
    return r

def telescopes():
    r = Room('atm', S); R = 1.72; o = [pol(0, 22.5 + k * 45, R)[1:] for k in range(9)]; at = lambda x, k: np.array((x, *o[k % 8]))
    r.cyl((.1, 0, 0), (4.05, 0, 0), 1.08, 'radiator', 'plate', seg=24, reps=3); r.disc((4.42, 0, 0), (1, 0, 0), 1.05, 'sun', seg=32)
    for k in range(8):
        for x in (.05, 1.7, 3.3): r.tube([at(x, k), at(x, k + 1)], .06, 'plain', X('#e6e6e2'), seg=6)
        r.tube([at(.05, k), at(3.3, k)], .07, 'plain', X('#e6e6e2'), seg=6); r.tube([at(.05, k), at(1.7, k + 1)], .04, 'plain', X('#dcdcd8'), seg=5); m = (at(0, k) + at(0, k + 1)) / 2; n = unit(m); u = unit(at(0, k + 1) - at(0, k))
        r.box(m * .95 + (.85, 0, 0), (1.0, 1.4, .3), 'box', 'plain', (WHITE, X('#d5d6d2'), X('#e8e4d4'))[k % 3], n=n, up=AX) if k % 2 else r.box(m * .97 + (2.5, 0, 0), (1.0, 1.3, .25), 'plate', 'plain', X('#eceae0'), n=n, up=AX); k % 2 and r.box(m * .95 + (2.5, 0, 0), (.9, 1.1, .3), 'box', 'plain', X('#c8cac8'), n=n, up=AX)
        r.quad(at(4.38, k), at(4.38, k + 1), .6 * (at(0, k + 1)) + (4.38, 0, 0), .6 * at(0, k) + (4.38, 0, 0), 'plate', tint=X('#f0f0ec')); r.quad(at(4.05, k + 1), at(4.05, k), at(0, k) * .6 + (4.05, 0, 0), at(0, k + 1) * .6 + (4.05, 0, 0), 'plate', tint=GREY); r.quad(at(4.05, k), at(4.05, k + 1), at(4.38, k + 1), at(4.38, k), 'plate', tint=X('#e6e6e2')); r.tube([at(3.3, k), at(4.05, k)], .05, 'plain', X('#e6e6e2'), seg=5)
    for i in range(4):  # the windmill
        a = 45 + i * 90; u, v = rad(a), np.cross(AX, rad(a)); s = 2.1
        sheet(r, pol(3.12, a, s) - v * 1.3, u, v, 12.6, 2.6, 5, 3, tint=X('#d8def2'), btint=X('#e2e0d6'), gap=.12, thick=.05)
        for j in range(5):  # the folding struts behind
            for q, w in ((-1, 1), (1, -1)): r.tube([pol(3.04, a, s + j * 2.52 + .1) + v * q * .9, pol(3.0, a, s + (j + 1) * 2.52 - .1) + v * w * .9], .035, 'plain', STEEL, seg=5)
        r.tube([pol(3.2, a, 1.6), pol(3.12, a, 2.25)], .09, 'metal', seg=8)
    return r

def ferry():
    """The Apollo ship, nose to the station"""
    r = Room('csm', S); MY = X('#d6d9dc')
    r.cyl((0, 0, 0), (.42, 0, 0), .45, 'ringbolts', 'dock', seg=20, r1=.6); sector(r, [(.42, .62), (3.35, 1.92), (3.5, 1.955)], 12, 'foil', lambda k: MY if k % 2 else X('#c3c7cb'), 2); lid(r, .42, .3, .62, -1, 'plain', GREY, 4)
    for a, x, w in ((-14, 1.9, .3), (14, 1.9, .3), (-48, 2.2, .32), (48, 2.2, .32), (0, 2.55, .26)): R = .62 + (x - .42) * .4437; n = unit(rad(a) - AX * .4437); r.box(pol(x, a, R + .0), (w, .3, .06), 'plain', 'plain', X('#15181c'), n=n, up=tan(a))
    R = 1.955; sector(r, [(3.55, R), (8.3, R)], 1, 'plain', X('#d3d6d8'), 48)
    for k in range(6): a = k * 60 + 30; f = (('radiator', X('#f6f6f2')), ('plate', X('#d0d4d7')))[k % 2]; [r.shell([(x, R + .012), (x + 2.2, R + .012)], a - 25, a + 25, f[0], f[1], 6, False) for x in (3.75, 6.0)]
    band(r, 3.5, R, STEEL, .1, .02); band(r, 8.28, R, STEEL, .1, .02); lid(r, 8.3, .4, R, 1, 'foil', X('#c9ccd0'))
    for k in range(4):  # little thrusters in fours
        a = k * 90 + 40; c = pol(4.95, a, R + .1); r.box(pol(4.95, a, R + .02), (.9, .5, .12), 'plain', 'plain', X('#dcdcd8'), n=rad(a), up=tan(a)); r.box(c + rad(a) * .05, (.26, .26, .2), 'box', 'plain', n=rad(a), up=tan(a)); [r.cyl(c + d * .1 + rad(a) * .06, c + d * .4 + rad(a) * .12, .035, 'bell', seg=8, r1=.09, tint=X('#c9b08a')) for d in (AX, -AX, tan(a), -tan(a))]
    r.box(pol(3.35, 180, 1.98), (.9, .5, .2), 'plate', 'plain', n=rad(180), up=tan(180)); r.box(pol(6.2, 90, R + .03), (2.4, .5, .02), 'usa', 'plain', n=rad(90), up=-tan(90)); r.box(pol(6.2, 270, R + .03), (2.4, .5, .02), 'usa', 'plain', n=rad(270), up=tan(270))
    b = [(8.3, .42), (8.75, .36), (9.1, .55), (9.8, .88), (10.6, 1.12), (11.0, 1.2)]; r.shell(b, 0, 360, 'bell', X('#b8b2ac'), 28, False); r.shell([(x, q - .015) for x, q in b], 0, 360, 'bell', X('#6a625c'), 28)
    for s in (-1, 1): r.tube([pol(8.2, 150 * s, 1.6), pol(8.6, 150 * s, 2.3)], .03, 'plain', GREY, seg=5)
    p = pol(8.35, 215, 2.7); r.tube([pol(8.2, 215, 1.7), p], .04, 'plain', GREY, seg=5); [dish(r, p + np.array((.05, y, z)) * 1, (-.8, -.6, 0), .36, X('#e8e8e4')) for y, z in ((.3, .35), (.3, -.35), (-.35, .35), (-.35, -.35))]
    return r

if __name__ == '__main__': run_hull('skylab', S, lambda: [(workshop(), (-2, 0, 0), 'aft'), (hall(), (-2, 0, 0), 'fwd'), (telescopes(), (4.2, 3.4, 0), 'zen'), (ferry(), (8.7, 0, 0), 'fwd')])
