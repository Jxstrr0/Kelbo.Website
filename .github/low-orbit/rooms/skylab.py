"""Skylab's insides: the two-storey workshop, and the hall with the airlock and the telescope controls. See kit.py for how to run it.
Laid out from NASA's photographs and cutaway drawings (S73-23919, 7030268, 7030269, 7030165, sl4-150-5075, sl3-108-1288)."""
from kit import *

S = Sheet(2048); T = S.tile
PAINT, CREAM, TAN, GREY, DARK, BLUE = '#d6d6cc', '#dedac9', '#b3a78c', '#8d979b', '#3b3f42', '#3f5f8f'

@T('dome', 1.25, 1.0, 250)
def _(t):  # the painted skin of the tank: welded straps and rivets
    t.base(PAINT); t.box(-.1, .47, 1.45, .06, 0, .006, '#c3c4bb', .002); t.box(.6, -.1, .05, 1.2, 0, .008, '#c3c4bb', .002)
    for i in range(12): t.disc(.05 + i * .105, .44, .006, 0, .004, 'alu', .001, 8); t.disc(.05 + i * .105, .56, .006, 0, .004, 'alu', .001, 8)
    t.box(.14, .12, .2, .14, 0, .012, CREAM, .003); t.screws(.16, .14, .16, .1, .012, r=.005); t.text(.17, .18, .03, 'NO STEP', '#5a2a22', .013)
    t.disc(1.0, .22, .035, 0, .012, '#6f4a34'); t.disc(1.0, .8, .03, 0, .01, 'steel')
def iso(t, col=TAN, rib='#c4b99f'):
    t.base(col); a = .15; h = a * .866
    for j in range(-1, round(t.h / h) + 2):
        y = j * h; t.box(-.1, y - .005, t.w + .2, .01, 0, .0145, rib, .002)
        for i in range(-1, round(t.w / a) + 2):
            x = i * a + (j % 2) * a / 2; t.poly([(x - .005, y), (x + .005, y), (x + a / 2 + .005, y + h), (x + a / 2 - .005, y + h)], 0, .013, rib, .002); t.poly([(x - .005, y), (x + .005, y), (x - a / 2 + .005, y + h), (x - a / 2 - .005, y + h)], 0, .0138, rib, .002); t.disc(x, y, .014, 0, .017, rib, .002, 10)
T('iso', 1.2, 1.039, 250)(iso)
T('isoGreen', .9, 1.039, 250)(lambda t: iso(t, '#bfc2b8', '#d8d9d0'))
@T('partition', 1.1, 1.0, 230)
def _(t): t.base('#a89f8b'); t.box(.02, .02, 1.06, .96, 0, .008, '#b9b09b', .003); t.screws(.05, .05, 1.0, .9, .008, step=.2); t.box(.35, .1, .4, .05, .008, .03, 'alu', .01, .02); t.box(.12, .62, .16, .1, .008, .011, '#e6e2d2', .001); t.text(.14, .655, .034, 'E 624', z=.012)
def locker(num, col=CREAM, kind=0):
    def f(t):
        t.base('#6b6759'); t.box(.012, .012, t.w - .024, t.h - .024, 0, .02, col, .008, .018)
        if kind == 1: t.vent(.1, .1, t.w - .2, .16, .021)
        if kind == 2:
            for i in range(9): t.box(.06, .07 + i * .052, t.w - .12, .02, .02, .028, col, .006)
        t.latch(t.w / 2, t.h - .1, .02, .11, .05); t.latch(.07, t.h / 2, .02, .035, .07); t.box(t.w - .23, t.h - .13, .15, .06, .02, .03, '#f0eddf', .001); t.text(t.w - .215, t.h - .112, .032, num, z=.031); t.screws(.04, .04, t.w - .08, t.h - .08, .02, r=.005)
        if kind == 0: t.box(.1, .13, .25, .12, .02, .0215, '#f0eddf', .0005); [t.box(.115, .16 + k * .025, .2 - .04 * (k % 2), .008, .0215, .022, '#55554f', .0001) for k in range(3)]
    return f
for i, (n, c, k) in enumerate((('D 424', CREAM, 0), ('W 752', '#cfcab6', 1), ('F 580', '#e4e1d4', 0), ('H 830', TAN, 2))): T(f'locker{i}', .6, .6, 340)(locker(n, c, k))
@T('atm', 1.5, 1.0, 470)
def _(t):  # the solar telescope console
    t.base('#59636a'); t.box(.01, .01, 1.48, .98, 0, .012, GREY, .004); r = t.r
    for x, y, w, h in ((.03, .7, .34, .27), (.4, .7, .3, .27), (1.13, .7, .34, .27), (.03, .4, .34, .27), (1.13, .4, .34, .27), (.03, .04, .46, .33), (.52, .04, .46, .16), (1.01, .04, .46, .33)): t.box(x, y, w, h, .012, .02, '#9aa5a9', .003); t.screws(x + .015, y + .015, w - .03, h - .03, .02, r=.005); t.switches(x + .025, y + .025, w - .05, h - .05, .02, .044)
    for x in (.42, .76): t.box(x, .38, .32, .29, .012, .04, '#2c3135', .01, .03); t.box(x + .035, .415, .25, .22, .04, .041, '#24564e|lit', .001, .03); t.disc(x + .16, .525, .07, .041, .042, '#79c9a6|lit', .0005); t.ring(x + .16, .525, .072, .08, .041, .0415, '#a8e6c8|lit', 30, .0002)
    for x in (.77, .9, 1.03): t.gauge(x, .83, .055, .012)
    t.box(.55, .22, .4, .14, .012, .03, '#3b4247', .004); t.switches(.56, .23, .38, .12, .03, .05); t.wire([(.72, .29, .03), (.72, .29, .12)], .012, '#1c1e20'); t.disc(.72, .29, .03, .1, .14, '#1c1e20', .01)
def console(col, seed, screen=0):
    def f(t):
        t.base(DARK); t.box(.008, .008, t.w - .016, t.h - .016, 0, .01, col, .003); w = t.w / 3
        for i in range(3):
            for j in range(2):
                x, y, a, b = i * w + .025, j * t.h / 2 + .025, w - .035, t.h / 2 - .035; t.box(x, y, a, b, .01, .017, '#a7afb0' if (i + j + seed) % 2 else col, .003); t.screws(x + .012, y + .012, a - .024, b - .024, .017, r=.004); k = (i * 2 + j + seed) % 5
                if k == 0: t.gauge(x + a * .28, y + b * .62, .06, .017); t.gauge(x + a * .72, y + b * .62, .06, .017); t.switches(x + .02, y + .02, a - .04, .08, .017)
                elif k == 1: [t.box(x + .025 + q * .03, y + .04 + p * .09, .02, .05, .017, .03, '#1f2123', .003) for q in range(int((a - .05) / .03)) for p in range(int((b - .06) / .09))]
                elif k == 2 and screen: t.screen(x + .02, y + .03, a - .04, b - .06, .017)
                elif k == 3: t.vent(x + .03, y + .03, a - .06, b * .4, .017); t.switches(x + .02, y + b * .55, a - .04, b * .4, .017)
                else: t.switches(x + .02, y + .02, a - .04, b - .04, .017)
    return f
T('panelA', .9, .6, 420)(console(GREY, 0)); T('panelB', .9, .6, 420)(console('#a9a693', 2)); T('panelC', .9, .6, 420)(console('#7d8a92', 4, 1))
@T('tank', .9, .9, 200)
def _(t): t.base('steel'); [t.box(-.1, y, 1.2, .035, 0, .012, '#8b8f90', .004) for y in (.1, .8)]; t.box(.3, .35, .2, .12, 0, .004, CREAM, .001); t.text(.33, .39, .05, 'H2O 4', z=.005); t.wire([(.7, -.05, .02), (.7, 1, .02)], .014, 'alu')
@T('duct', .3, .5, 300)
def _(t): t.field(lambda x, y: .012 * math.sin(x * 2 * math.pi / .05) + .008 * noise(x * 20, y * 16), '#e4e4de|cloth', 72, 20); t.box(.13, -.1, .03, .7, .012, .018, '#9a9c9a', .002)
@T('vault', 1.0, 1.1, 260)
def _(t):  # the film safe: thick drawers
    t.base('#6f675a'); [(t.box(.02 + i * .49, .02 + j * .27, .47, .25, 0, .025, '#a99d86', .008, .01), t.latch(.02 + i * .49 + .235, .12 + j * .27, .025, .14, .05), t.box(.07 + i * .49, .2 + j * .27, .14, .045, .025, .027, '#efeadb', .001), t.text(.08 + i * .49, .213 + j * .27, .026, f'FILM {i * 4 + j + 1}', z=.028)) for i in range(2) for j in range(4)]
@T('freezer', .7, .9, 260)
def _(t): t.base('#8c9091'); t.box(.015, .015, .67, .87, 0, .03, '#e6e6df', .012, .03); t.box(.06, .06, .58, .78, .03, .036, '#d6d7d0', .004, .02); t.latch(.6, .5, .036, .06, .2); t.text(.12, .74, .05, 'FOOD', z=.037); t.vent(.12, .1, .3, .12, .036)
def cloth(col, quilt=0, strap=None, zipper=0):
    def f(t):
        q = quilt or 9; t.field(lambda x, y: .02 * noise(x * 9, y * 9) + .012 * noise(x * 26, y * 22) + (.022 * abs(math.sin(x * math.pi / q)) ** .5 * abs(math.sin(y * math.pi / q)) ** .5 if quilt else 0), col + '|cloth', 90, 90)
        for y in ((t.h * .3, t.h * .72) if strap else ()): t.field(lambda x, v: .04 + .012 * noise(x * 9, v * 9), strap + '|cloth', 40, 3, -.05, y - .02, t.w + .1, .04); t.box(t.w * .45, y - .03, .06, .06, .04, .06, 'steel', .004, .01)
        if zipper: t.wire([(t.w * .5 + .01 * math.sin(i), -.05 + i * (t.h + .1) / 20, .045) for i in range(21)], .006, '#d2d0c4', 6)
    return f
T('brown', .7, .7, 260)(cloth('#6d4a2f', 0, '#2f2a25', 1)); T('beige', .6, .6, 260)(cloth('#c9c0a6', 0, '#6b6a5e')); T('white', .6, .6, 200)(cloth('#dcdcd2', .15)); T('blue', .4, .4, 200)(cloth('#3b5682', 0, '#22262b'))
@T('table', .9, .9, 280)
def _(t):  # the kitchen table: three heated trays round a middle
    t.base('#b9b7ab'); t.disc(.45, .45, .13, 0, .02, 'alu'); t.disc(.45, .45, .06, .02, .05, '#c33d2c')
    for k in range(3):
        a = math.radians(90 + k * 120); cx, cy = .45 + .27 * math.cos(a), .45 + .27 * math.sin(a); t.box(cx - .15, cy - .11, .3, .22, 0, .015, '#8f958f', .004, .02)
        for i in range(4): x, y = cx - .11 + i * .073, cy + .045; t.ring(x, y, .024, .032, .015, .03, 'steel', 18, .002); t.disc(x, y, .025, .015, .024, ('#b5562f', '#d8c06a', '#7c8f4c', '#a9713f')[(i + k) % 4], .004, 14)
        for i in range(3): t.ring(cx - .09 + i * .085, cy - .045, .03, .037, .015, .03, 'steel', 18, .002); t.disc(cx - .09 + i * .085, cy - .045, .03, .015, .022, ('#e3dcc4', '#8c4a2f', '#c7a24a')[(i + k) % 3], .004, 14)
@T('hatch', 1.1, 1.1, 230)
def _(t):
    t.base('#adb0a8'); t.disc(.55, .55, .53, 0, .03, '#cfd0c8', .012, 48); t.ring(.55, .55, .4, .44, .03, .045, '#a9aca4'); t.disc(.55, .55, .13, .03, .05, 'alu'); t.box(.33, .53, .44, .04, .05, .08, 'steel', .01, .015); [t.disc(.55 + .48 * math.cos(i * math.pi / 6), .55 + .48 * math.sin(i * math.pi / 6), .02, .03, .05, 'steel') for i in range(12)]; t.disc(.55, .78, .06, .03, .036, 'glass')
@T('tankdome', 1.0, 1.0, 200)
def _(t): t.field(lambda x, y: .01 * noise(x * 14, y * 14) + .008 * noise(x * 30, y * 8), 'foil', 50, 50); [t.box(-.1, y, 1.2, .04, .012, .018, '#c9b98c', .002) for y in (.24, .74)]
@T('tray', .6, .22, 300)
def _(t): t.base('#8f9290'); [t.disc(.05 + i * .1, .11, .032, 0, .001, '#33363a', .0003, 18) for i in range(6)]; t.box(-.1, 0, .8, .014, 0, .012, '#b3b5b1', .002); t.box(-.1, .206, .8, .014, 0, .012, '#b3b5b1', .002)
@T('lamp', .6, .14, 260)
def _(t): t.base('#ffffff|lit')
@T('lampbody', .6, .16, 200)
def _(t): t.base('alu'); [t.box(.02 + i * .05, .02, .03, .12, 0, .01, '#8f9391', .003) for i in range(11)]
for n, c in (('plain', '#ffffff'), ('metal', 'alu'), ('dark', '#2a2c2e'), ('rubber', '#17181a|cloth')): T(n, .3, .3, 180)(lambda t, c=c: t.base(c))
@T('beam', .8, .12, 260)
def _(t): t.base('#97958a'); [t.disc(.06 + i * .097, .06, .03, 0, .001, '#2b2b28', .0003, 20) for i in range(8)]; t.box(-.1, 0, 1, .012, 0, .008, '#b6b4a7', .002); t.box(-.1, .108, 1, .012, 0, .008, '#b6b4a7', .002)

X = lambda c: tuple(lin(c)); BLU, YEL, WARM = X('#4b74b8'), X('#d9a441'), X('#fff1d8')
pol = lambda x, a, r: np.array([x, r * math.cos(math.radians(a)), r * math.sin(math.radians(a))]); rad = lambda a: np.array([0, math.cos(math.radians(a)), math.sin(math.radians(a))]); tan = lambda a: rad(a + 90)
UP = (-1, 0, 0)  # towards the front of the station: the ceiling, for anyone standing on Skylab's floors

def at_wall(r, x, a, q, size, front, side='metal', **k):
    """Something against the round wall at angle a, its front q from the middle, facing in"""
    r.box(pol(x, a, q + size[2] / 2), size, front, side, n=-rad(a), up=UP, **k)
def rail(r, pts, tint, q=.016, posts=()): r.tube(pts, q, 'plain', tint, seg=6, lm=8); [r.tube([a, b], q * .8, 'plain', tint, seg=5, lm=6) for a, b in posts]
def lamp(r, c, n, up, w=.6): r.box(c, (w, .16, .1), 'lampbody', n=n, up=up, back=True, lm=8); c = np.asarray(c, float) + unit(n) * .052; a = unit(np.cross(up, n)) * w * .46; b = unit(up) * .055; r.quad(c - a - b, c + a - b, c + a + b, c - a + b, 'lamp', lit=1, tint=WARM)

def workshop():
    r = Room('ows', S, lambda x: 3.21); r.eyes = 0, 9.8; R = 3.16; rnd = random.Random(3); C = lambda x: R * math.sqrt(max(0, 1 - ((2.05 - x) / 1.5) ** 2)) if x < 2.05 else R
    # the way in, and the domed front wall
    r.shell([(0, .5), (.3, .5), (.62, .5)], 0, 360, 'dome', seg=28); x0 = .62; prof = [(x0 + (2.05 - x0) * (1 - math.cos(i / 10 * math.pi / 2)) , 0) for i in range(11)]; prof = [(x, max(.5, C(x)) if i else .5) for i, (x, _) in enumerate(prof)]
    r.shell([(.62, .5), (.6, .56), (.7, .62), (.76, .6)], 0, 360, 'metal', seg=28)
    for k in range(12): r.shell(prof[:5], k * 30, k * 30 + 30, 'dome', seg=3); r.shell(prof[4:], k * 30, k * 30 + 15, 'dome', seg=2); r.shell(prof[4:], k * 30 + 15, k * 30 + 30, 'dome', seg=2)
    d = pol(1.02, 205, 1.75); n = unit(-rad(205) * .55 + np.array((1, 0, 0))); r.disc(d + n * .1, n, .55, 'hatch', seg=32); r.cyl(d, d + n * .098, .55, 'metal', seg=32, caps=False)
    for a in (22, 82, 142, 262, 322): n = unit(-rad(a) + np.array((.9, 0, 0))); lamp(r, pol(1.02, a, C(1.0) - .12), n, tan(a))
    for a in (52, 112, 172, 292): rail(r, [pol(.95, a - 13, 1.8), pol(.95, a, 1.86), pol(.95, a + 13, 1.8)], BLU, .018, [(pol(.95, a - 12, 1.8), pol(.72, a - 12, 1.75)), (pol(.95, a + 12, 1.8), pol(.72, a + 12, 1.75))])
    for a in (38, 158, 278):  # air ducts from the dome down to the floors
        r.tube([pol(.95, a - 20, 1.0), pol(1.05, a - 9, 1.65), pol(1.5, a, 2.4), pol(2.2, a, 2.48), pol(3.2, a, 2.42), pol(5, a, 2.5), pol(7.5, a, 2.5)], .17, 'duct', seg=14, smooth=5, lm=12); r.cyl(pol(.78, a - 20, .98), pol(1.0, a - 20, .98), .24, 'metal', seg=6)
        for x in (2.9, 4.4, 5.9): r.cyl(pol(x, a, 2.49), pol(x + .06, a, 2.49), .185, 'dark', seg=14)
    def tray(pts, w=.22):  # a flat holed tray that carries the cables, with two cables lying in it
        P = [pol(*p) for p in pts]
        for p, q, (x, a, _) in zip(P, P[1:], pts): n = unit(-rad(a) + np.array((.6 if x < 1.9 else 0, 0, 0))); d = unit(q - p); e = unit(np.cross(n, d)) * w / 2; r.quad(p + e, q + e, q - e, p - e, 'tray', lm=6); r.quad(p - e + n * .006, q - e + n * .006, q + e + n * .006, p + e + n * .006, 'tray', lm=30); [r.tube([p + e * k + n * .02, q + e * k + n * .02], .013, 'plain', c, seg=5, lm=6) for k, c in ((.4, X('#2d2f33')), (-.3, X('#cfcfc6')))]
    for a in (70, 190, 340): tray([(.84, a, .75), (.9, a, 1.5), (1.15, a, 2.15), (1.6, a, 2.75), (2.05, a, 2.6)]); tray([(2.8, a, 2.56), (4.6, a, 2.56), (6.4, a, 2.56), (7.45, a, 2.56)])
    # the ring of lockers people jogged round, then the water tanks
    for k in range(25): a = k * 14.4; at_wall(r, 2.42, a, 2.68, (.66, .62, .44), f'locker{rnd.choice((0, 0, 2, 1))}', 'metal', lm=18)
    r.shell([(2.76, 2.66), (2.76, 3.16)], 0, 360, 'metal', seg=50, inward=False, lm=8); r.shell([(2.09, 3.16), (2.09, 2.66)], 0, 360, 'metal', seg=50, inward=False, lm=8)
    for k in range(10):
        a = k * 36 + 18; r.cyl(pol(2.95, a, 2.84), pol(3.95, a, 2.84), .3, 'tank', 'metal', seg=20); r.cyl(pol(3.95, a, 2.84), pol(4.02, a, 2.84), .12, 'metal', seg=12); r.tube([pol(4.0, a, 2.84), pol(4.15, a + 3, 2.9), pol(4.18, a + 18, 3.02), pol(4.15, a + 33, 2.9), pol(4.0, a + 36, 2.84)], .018, 'metal', seg=6, smooth=3, lm=6)
    for k in range(24):
        for i, (x0, x1) in enumerate(((2.05, 3.4), (3.4, 4.75), (4.75, 6.1), (6.1, 7.45))): r.shell([(x0, R), (x1, R)], k * 15, k * 15 + 15, 'dome' if i < 2 else 'isoGreen', seg=2)
    r.tube([pol(4.45, k * 7.5, 2.62) for k in range(49)], .024, 'plain', BLU, seg=6, lm=6, reps=12)
    for k in range(12): rail(r, [pol(4.45, k * 30 + 5, 2.62), pol(4.45, k * 30 + 5, 3.14)], BLU, .015)
    # what stood on the upper floor
    F = 7.5; on = lambda a, q, size, front, side='metal', **k: at_wall(r, F - size[1] / 2, a, q, size, front, side, **k)
    on(205, 1.95, (1.1, 1.25, .85), 'vault', 'partition'); on(228, 2.15, (.9, 1.0, .7), 'panelB', 'partition')
    for a in (100, 119): on(a, 2.2, (.75, 1.1, .7), 'freezer', 'white')
    for i, a in enumerate((60, 74)):
        for j in range(3): at_wall(r, F - .33 - j * .62, a, 2.45, (.62, .6, .5), f'locker{(3, 2, 3, 0, 3, 1)[i * 3 + j]}', lm=16)
    for a in (320, 334, 348): [at_wall(r, F - .33 - j * .62, a, 2.4, (.6, .6, .55), 'locker3', lm=16) for j in range(3)]
    for a in (90, 270): at_wall(r, 5.35, a, 2.78, (.55, .55, .34), 'dark', 'dark'); r.box(pol(5.35, a, 2.74), (.42, .42, .1), 'panelA', 'metal', n=-rad(a), up=UP); rail(r, [pol(4.95, a - 8, 2.75), pol(5.75, a - 8, 2.75)], BLU)
    c = pol(6.75, 180, 1.95)  # the flying backpack, parked in its stand
    r.box(c, (.62, .95, .3), 'white', 'white', n=-rad(180), up=UP, back=True); r.cyl(c + (-.35, -.08, -.17), c + (.35, -.08, -.17), .15, 'tank', seg=16); r.cyl(c + (-.35, -.08, .17), c + (.35, -.08, .17), .15, 'tank', seg=16)
    for s in (-1, 1): r.box(c + np.array((.12, .3, .36 * s)), (.09, .1, .62), 'panelC', 'metal', n=-rad(180), up=UP, back=True); rail(r, [c + (.75, -.1, .3 * s), c + (-.45, -.1, .33 * s)], X('#d8d8d2'), .02)
    r.soft(pol(6.95, 150, 2.4), (.6, .75, .45), 'beige', n=-rad(150), up=UP, seed=2); r.soft(pol(7.1, 290, 2.5), (.7, .55, .45), 'beige', n=-rad(290), up=UP, seed=5); r.soft(pol(7.15, 20, 2.55), (.6, .5, .4), 'blue', n=-rad(20), up=UP, seed=8)
    for a in (0, 130, 250): at_wall(r, 5.1, a, 2.9, (.8, .55, .22), 'panelA' if a else 'panelC', 'metal')
    for a in (30, 105, 195, 300): p = pol(4.72, a, 2.86); lamp(r, p, unit(-rad(a) + np.array((.5, 0, 0))), UP)
    # the two open floors: triangle grids with beams between them
    def floor(x0, x1, hub):
        hexa = [pol(0, k * 60 + 30, hub)[1:] for k in range(7)]; tint = X('#d5d0bd')
        for x in (x0, x1):
            for k in range(6):
                A, B = hexa[k], hexa[k + 1]; m = 6; out = [pol(0, k * 60 + 30 + 60 * i / m, R)[1:] for i in range(m + 1)]
                for i in range(m): p, q = A + (B - A) * i / m, A + (B - A) * (i + 1) / m; r.grate((x, *p), (x, *q), (x, *out[i + 1]), (x, *out[i]), tint=tint)
                r.uv[-m:] = [np.array([(v[1] / .2 / 64 + .5, v[2] / .2 / 64 + .5) for v in P]) for P in r.P[-m:]]
        w = x1 - x0 - .01; xm = (x0 + x1) / 2
        def beam(p, q): p, q = np.array((xm, *p)), np.array((xm, *q)); d = q - p; L = np.linalg.norm(d); n = unit(np.cross(d, (1, 0, 0))); m = max(1, round(L / .8)); [r.box(p + d * (i + .5) / m, (L / m, w, .035), 'beam', 'metal', n=n, up=UP, back=True, lm=10) for i in range(m)]
        for k in range(6): beam(hexa[k], hexa[k + 1]); beam(hexa[k], pol(0, k * 60 + 30, R)[1:]); beam(pol(0, k * 60 + 30, R * .62)[1:], pol(0, k * 60 + 90, R * .62)[1:])
        r.shell([(x0 - .02, R - .1), (x0 - .02, R)], 0, 360, 'metal', seg=48, inward=False, lm=6); r.shell([(x0 - .02, R - .1), (x1 + .02, R - .1)], 0, 360, 'metal', seg=48, lm=6); r.shell([(x1 + .02, R), (x1 + .02, R - .1)], 0, 360, 'metal', seg=48, inward=False, lm=6)
    floor(7.5, 7.68, .72); floor(9.92, 10.1, .5)
    # downstairs: kitchen, washroom, bedrooms and the medical lab
    A0, A1 = 7.7, 9.9; H = A1 - A0; xm = (A0 + A1) / 2
    for k in range(24):
        for i in range(2):
            if k * 15 == 90 and i == 0: continue
            r.shell([(A0 + H / 2 * i, R), (A0 + H / 2 * (i + 1), R)], k * 15, k * 15 + 15, 'iso', seg=2)
    r.hole((A0 + H / 4, 0, 0), -rad(97.5), .23, R * math.radians(15), H / 2, 'partition', up=UP, bend=lambda p: pol(p[0], 97.5 + math.degrees(p.dot(tan(97.5)) / R), R))
    r.tube([pol(A0 + H / 4 + .25 * math.cos(t), 97.5 + math.degrees(.25 * math.sin(t) / R), R - .03) for t in np.linspace(0, 2 * math.pi, 29)], .035, 'metal', seg=8, reps=6)
    def wall(a, q0, q1, front='partition', back='partition', x0=A0, x1=A1, side=0):  # a partition along a radius
        n = max(1, round((q1 - q0) / 1.05)); [r.box(pol((x0 + x1) / 2, a, q0 + (q1 - q0) * (i + .5) / n), ((q1 - q0) / n, x1 - x0, .05), front, 'metal', n=tan(a), up=UP, lm=18) or r.quad(*[pol(x, a, q) - tan(a) * .026 for x, q in ((x1, q0 + (q1 - q0) * (i + 1) / n), (x1, q0 + (q1 - q0) * i / n), (x0, q0 + (q1 - q0) * i / n), (x0, q0 + (q1 - q0) * (i + 1) / n))][::1], back, lm=18) for i in range(n)]
    for a, q in ((52, 1.25), (150, 1.25), (305, 1.0), (0, 1.0)): wall(a, q, 3.12)
    def cupboards(a, s, q0, n, kinds, m=3, d=.3, w=.6):  # rows of lockers on a partition, s = which side
        for i in range(n):
            for j in range(m): r.box(pol(A1 - .33 - j * .62, a, q0 + w * (i + .5)) + tan(a) * s * (.026 + d / 2), (w, .6, d), kinds[(i * 2 + j) % len(kinds)], 'metal', n=tan(a) * s, up=UP, lm=18)
    cupboards(52, 1, 1.3, 3, ['locker2', 'locker0', 'locker3']); cupboards(150, -1, 1.3, 3, ['locker3', 'locker2', 'locker1'])
    t = pol(0, 101, 1.75)  # the kitchen table
    r.cyl(t + (A1 - .02, 0, 0), t + (A1 - .8, 0, 0), .26, 'white', seg=8, caps=False); r.box(t + np.array((A1 - .45, 0, 0)) - rad(101) * .27, (.34, .5, .05), 'panelB', 'metal', n=-rad(101), up=UP); r.disc(t + (A1 - .86, 0, 0), (-1, 0, 0), .5, 'table', seg=30, up=-rad(101)); r.cyl(t + (A1 - .8, 0, 0), t + (A1 - .858, 0, 0), .5, 'metal', seg=30)
    for k in range(3): a = 101 + k * 120; b = t + rad(a) * .78 * 0 + (pol(0, a + 60, .8)); r.tube([b + (A1 - .02, 0, 0), b + (A1 - .5, 0, 0)], .025, 'metal', seg=6); r.box(b + np.array((A1 - .52, 0, 0)), (.3, .22, .05), 'dark', n=(-1, 0, 0), up=rad(a), back=True)
    cupboards(52, -1, 1.3, 3, ['locker1', 'freezer', 'panelB']); r.cyl(pol(9.0, 26, 2.85), pol(9.0, 26, 2.6), .3, 'metal', 'hatch', seg=24); at_wall(r, 8.35, 12, 2.7, (.7, .8, .35), 'panelA'); at_wall(r, 9.3, 40, 2.7, (.7, .9, .35), 'freezer'); at_wall(r, 9.4, 10, 2.75, (.7, .7, .3), 'locker1')
    for k, a in enumerate((312, 329, 346)):  # three beds, standing up
        c = pol(xm + .05, a, 2.75); r.box(c + rad(a) * .12, (.78, 1.98, .04), 'brown', 'metal', n=-rad(a), up=UP); r.soft(c, (.62, 1.85, .26), 'brown', n=-rad(a), up=UP, seed=k, wob=.03); r.box(c - rad(a) * .13 + np.array((.2, 0, 0)), (.72, .05, .012), 'dark', n=-rad(a), up=UP); r.box(c - rad(a) * .13 - np.array((.35, 0, 0)), (.72, .05, .012), 'dark', n=-rad(a), up=UP)
        r.soft(c - np.array((.82, 0, 0)) - rad(a) * .06, (.42, .26, .16), 'white', n=-rad(a), up=UP, seed=k + 9)
        if k: wall(a - 8.5, 2.0, 3.12, 'white', 'white')
    cupboards(305, 1, 1.05, 2, ['locker0', 'locker2']); cupboards(0, -1, 1.05, 2, ['locker2', 'locker3', 'locker0'])
    # the medical lab: pressure barrel, exercise bike, spinning chair, instrument racks and the shower
    c = pol(9.25, 262, 1.9); u = tan(262); r.cyl(c - u * .65, c + u * .6, .42, 'tank', 'hatch', seg=26); r.tube([c + u * .62 + pol(0, 262, .43) * math.cos(t) + np.array((.43 * math.sin(t), 0, 0)) for t in np.linspace(0, 6.283, 25)], .03, 'dark', seg=6, reps=4)
    for s in (-.45, .4): [r.tube([c + u * s + rad(262) * .25 * q, pol(9.9, 262, 1.9 + .3 * q) + u * s], .025, 'metal', seg=6) for q in (-1, 1)]
    c = pol(9.45, 200, 1.6); r.box(c, (.28, .62, .5), 'panelA', 'blue', n=-tan(200), up=UP, back=True); r.tube([c + (-.3, 0, 0), c + (-.62, 0, 0)], .035, 'metal', seg=8); r.soft(c + (-.68, 0, 0), (.24, .1, .34), 'rubber', n=-tan(200), up=UP, wob=0); r.tube([c - tan(200) * .3, c - tan(200) * .42 + (-.55, 0, 0), c - tan(200) * .3 + (-.72, 0, 0)], .025, 'metal', seg=6, smooth=4); r.tube([c - tan(200) * .3 + np.array((-.72, 0, 0)) + rad(200) * q for q in (-.24, .24)], .022, 'rubber', seg=6)
    for q in (-1, 1): r.tube([c + rad(200) * .15 * q, c + rad(200) * .24 * q + (.16 * q, 0, 0)], .02, 'metal', seg=6); r.box(c + rad(200) * .3 * q + (.16 * q, 0, 0), (.12, .04, .1), 'rubber', n=-tan(200), up=UP, back=True)
    c = pol(9.4, 228, 1.7); r.tube([(9.9, *c[1:]), (9.45, *c[1:])], .09, 'metal', seg=12); r.box(c, (.46, .07, .46), 'dark', n=-rad(228), up=UP, back=True); r.box(c + rad(228) * .24 + (-.4, 0, 0), (.44, .75, .07), 'blue', 'metal', n=-rad(228), up=UP, back=True)
    for a, f in ((165, 'panelA'), (182, 'panelC'), (222, 'panelB'), (239, 'panelA'), (285, 'panelC')): at_wall(r, 8.2, a, 2.7, (.85, .8, .36), f, 'metal'); at_wall(r, 9.25, a, 2.62, (.85, 1.1, .44), 'locker1' if f == 'panelC' else 'panelB', 'metal')
    cupboards(150, 1, 1.4, 2, ['panelB', 'locker0', 'panelA'], 2, .25, .85); cupboards(305, -1, 1.2, 2, ['panelA', 'panelC'], 2, .25, .85)
    c = pol(0, 288, 1.35); [r.cyl(c + (x, 0, 0), c + (x + .06, 0, 0), .46, 'white', 'metal', seg=26, caps=x > 9) for x in (9.8, 7.72)]; [r.tube([c + np.array((9.8 - i * .06, 0, 0)) + rad(k * 15) * (.45 - .02 * (i % 2)) for k in range(25)], .03, 'white', seg=5, reps=6, lm=6) for i in range(1, 5)]
    r.cyl(pol(9.88, 0, 0), pol(9.55, 0, 0), .26, 'plain', 'hatch', seg=6, tint=X('#a05a34'))  # the hole for the trash, down to the empty tank
    for a, q in ((75, 2.0), (128, 2.0), (25, 1.9), (330, 1.7), (175, 1.9), (212, 2.1), (250, 1.5), (272, 2.3)): lamp(r, pol(7.8, a, q), (1, 0, 0), rad(a))
    # below: the old oxygen tank, used for trash
    for k in range(24): r.shell([(10.1, R), (12.4, R)], k * 15, k * 15 + 15, 'isoGreen', seg=2, lm=8)
    cap = [(12.45 - 2.1 * math.cos(i / 8 * math.pi / 2), max(.01, (R - .02) * math.sin(i / 8 * math.pi / 2))) for i in range(9)]
    for k in range(12): r.shell(cap[:5], k * 30, k * 30 + 30, 'tankdome', seg=3, inward=False, lm=10); r.shell(cap[4:], k * 30, k * 30 + 30, 'tankdome', seg=3, inward=False, lm=10)
    lamp(r, pol(10.2, 60, 2.2), (1, 0, 0), rad(60)); lamp(r, pol(10.2, 240, 2.2), (1, 0, 0), rad(240))
    return r

def hall():
    r = Room('mda', S, lambda x: 1.54 if x < 10.2 else 1.54 - (x - 10.2) * 1.5); R = 1.5; rnd = random.Random(8)
    # the airlock: a narrow tube between two hatches
    r.shell([(0, .5), (.42, .5)], 0, 360, 'dome', seg=28); r.shell([(.42, .5), (.42, .86)], 0, 360, 'metal', seg=28, inward=True, lm=14)
    for i in range(3): [r.shell([(.42 + i * 1.02, .86), (1.44 + i * 1.02, .86)], k * 45, k * 45 + 45, 'dome' if (k + i) % 3 else 'panelB', seg=3) for k in range(8)]
    for x in (.9, 2.0, 3.1): r.cyl((x, 0, 0), (x + .07, 0, 0), .84, 'metal', seg=30, caps=False); r.shell([(x, .86), (x, .8), (x + .07, .8), (x + .07, .86)], 0, 360, 'metal', seg=30, lm=10)
    for a in (30, 150, 270): rail(r, [pol(.7, a, .76), pol(3.3, a, .76)], BLU, .015, [(pol(x, a, .76), pol(x, a, .86)) for x in (.7, 1.5, 2.4, 3.3)])
    d = pol(2.6, 225, .62); r.box(d, (.5, .9, .1), 'hatch', 'metal', n=-rad(225), up=UP); lamp(r, pol(1.5, 90, .78), -rad(90), rad(0), .45); lamp(r, pol(2.75, 0, .78), -rad(0), tan(0), .45); lamp(r, pol(1.0, 200, .78), -rad(200), tan(200), .45)
    r.shell([(3.48, .86), (3.48, R)], 0, 360, 'dome', seg=36, lm=14)
    # the control deck, with its four windows
    for k in range(4):
        a = k * 90 + 45; r.hole((4.15, 0, 0), -rad(a), .2, .9, 1.34, 'partition', up=UP, bend=lambda p, a=a: pol(p[0], a + math.degrees(p.dot(tan(a)) / R), R), seg=6)
        r.tube([pol(4.15 + .22 * math.cos(t), a + math.degrees(.22 * math.sin(t) / R), R - .02) for t in np.linspace(0, 6.2832, 25)], .03, 'metal', seg=8, reps=5)
        w = math.degrees(.45 / R); r.shell([(3.48, R), (4.82, R)], a + w, a + 90 - w, 'dome', seg=5)
        for i, f in enumerate(('panelA', 'panelC') if k % 2 else ('panelB', 'panelA')): at_wall(r, 3.82 + i * .64, a + 45, 1.24, (.85, .6, .2), f, 'metal', lm=22)
    # the docking hall
    for i in range(5):
        for k in range(8): r.shell([(4.82 + i * 1.03, R), (4.82 + (i + 1) * 1.03, R)], k * 45, k * 45 + 45, 'isoGreen' if (k + i) % 4 == 0 else 'dome', seg=5)
    r.shell([(9.97, R), (10.2, 1.36), (10.62, .72), (10.68, .5)], 0, 360, 'dome', seg=36)
    r.shell([(10.6, .5), (10.7, .5)], 0, 360, 'metal', seg=30)
    for x in (4.82, 6.4, 8.0, 9.5): r.shell([(x, R), (x, 1.42), (x + .06, 1.42), (x + .06, R)], 0, 360, 'metal', seg=36, lm=10)
    # the telescope desk: it leans back, with a shelf and a foot platform
    c = pol(7.2, 58, 1.02); n = unit(-rad(58) + np.array((.0, 0, 0))); r.box(c, (1.35, .95, .3), 'atm', 'metal', n=n, up=UP, lm=30); b = pol(7.86, 58, .84); r.box(b, (1.35, .5, .1), 'panelC', 'metal', n=unit(-rad(58) * .55 + np.array((-1, 0, 0))), up=unit(rad(58) + np.array((-.55, 0, 0))), lm=30, back=True); rail(r, [b - rad(58) * .3 + tan(58) * .6, b - rad(58) * .3 - tan(58) * .6], X('#d8d8d2'), .018)
    r.box(pol(8.55, 58, .95), (1.2, .5, .5), 'locker3', 'metal', n=-rad(58), up=UP); r.box(pol(6.4, 58, 1.2), (1.2, .45, .3), 'panelB', 'metal', n=-rad(58), up=UP)
    # film safes, the furnace, cameras, lockers and bags round the other sides
    for x, a, size, f, s in ((5.45, 130, (.8, .7, .35), 'vault', 'partition'), (6.3, 135, (.8, .85, .35), 'vault', 'partition'), (7.3, 128, (.75, .8, .34), 'locker2', 'metal'), (8.3, 134, (.8, .9, .3), 'panelA', 'metal'), (5.5, 215, (.85, .75, .34), 'panelC', 'metal'), (7.6, 220, (.8, .8, .4), 'freezer', 'white'), (8.6, 215, (.75, .8, .33), 'locker0', 'metal'), (5.5, 305, (.8, .7, .35), 'locker1', 'metal'), (6.4, 300, (.8, .85, .32), 'panelB', 'metal'), (8.5, 305, (.8, .8, .34), 'panelA', 'metal'), (5.4, 20, (.7, .6, .3), 'locker3', 'metal'), (9.3, 170, (.6, .5, .25), 'locker2', 'metal')): at_wall(r, x, a, 1.45 - size[2] - (.06 if size[0] > .7 else 0), size, f, s, lm=20)
    c = pol(6.55, 218, 1.05); r.cyl(c, c - rad(218) * .001 + rad(218) * .35, .33, 'tank', 'hatch', seg=24); r.cyl(c - rad(218) * .16, c, .14, 'dark', 'metal', seg=16)  # the round metal-melting chamber
    c = pol(7.45, 302, 1.15); r.cyl(c - (.42, 0, 0), c + (.42, 0, 0), .2, 'tank', 'metal', seg=20); r.box(c - rad(302) * .2, (.2, .3, .12), 'dark', n=-rad(302), up=UP)
    r.soft(pol(9.2, 40, 1.15), (.6, .5, .35), 'beige', n=-rad(40), up=UP, seed=3); r.soft(pol(9.25, 260, 1.15), (.7, .55, .36), 'blue', n=-rad(260), up=UP, seed=4); r.soft(pol(9.4, 330, 1.12), (.5, .5, .36), 'beige', n=-rad(330), up=UP, seed=6)
    for a in (92, 178, 262, 345): r.tube([pol(5.0, a, 1.34), pol(6.6, a + 2, 1.31), pol(8.2, a - 2, 1.33), pol(9.6, a, 1.3), pol(10.1, a, 1.1)], .07 if a != 178 else .1, 'duct', seg=10, smooth=4, lm=10)
    for a in (96, 182, 258): r.tube([pol(5.0, a, 1.42), pol(7, a + 3, 1.41), pol(9.5, a - 2, 1.42)], .016, 'dark' if a != 182 else 'plain', YEL if a == 182 else (1, 1, 1), seg=5, smooth=4, lm=6)
    for x, a in ((5.2, 78), (6.9, 100), (8.7, 82), (5.9, 262), (7.6, 268), (8.9, 190), (6.3, 190), (4.15, 90 * 3 - 45 + 24)): lamp(r, pol(x, a, 1.32), -rad(a), tan(a), .5)
    for a in (110, 200, 290): rail(r, [pol(5.2, a, 1.0), pol(6.2, a, 1.0)], BLU, .015, [(pol(x, a, 1.0), pol(x, a, 1.45)) for x in (5.2, 6.2)])
    d = pol(9.95, 150, .9); r.disc(d, unit(np.array((-1, 0, 0)) - rad(150) * .4), .42, 'hatch', seg=28)
    return r

if __name__ == '__main__': run('skylab', S, lambda: [workshop(), hall()], lamp=95, ambient=.03, fine=1.8)
