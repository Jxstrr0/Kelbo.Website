"""What the outsides of the older stations share: the picture tiles and the parts that turn up on more than one of them.
Every tile is close to white and takes its colour from the tint of the shape that wears it, so one sheet does for a whole station."""
from kit import *
X = lambda c: tuple(lin(c)); W3 = lambda p, *_: np.array(p, float)
pol = lambda x, a, r: np.array([x, r * math.cos(math.radians(a)), r * math.sin(math.radians(a))]); rad = lambda a: np.array([0, math.cos(math.radians(a)), math.sin(math.radians(a))]); tan = lambda a: rad(a + 90); AX = np.array((1., 0, 0))
WHITE, GREY, DARK, STEEL = X('#ffffff'), X('#9a9ea1'), X('#2b2d30'), X('#c3c6c8')

def tiles(S):
    T = S.tile
    @T('blanket', 1.4, 1.4, 330, (.9, 0))
    def _(t):  # sewn insulation cloth: soft creases, seams, tie-down buttons
        fold = [(random.Random(i).uniform(0, 1.4), random.Random(i + 50).uniform(0, 1.4), random.Random(i + 90).uniform(0, 3.1), random.Random(i + 9).uniform(.15, .5)) for i in range(34)]
        def f(x, y):
            z = .016 * noise(x * 5, y * 5) + .007 * noise(x * 17, y * 15)
            for a, b, g, L in fold:
                u, v = (x - a) * math.cos(g) + (y - b) * math.sin(g), -(x - a) * math.sin(g) + (y - b) * math.cos(g)
                if abs(u) < L: z += .012 * math.exp(-(v / .018) ** 2) * (1 - (u / L) ** 2)
            return z - .02 * math.exp(-((x % .7) / .012) ** 2) - .02 * math.exp(-(((y + .2) % .7) / .012) ** 2)
        t.field(f, '#e9e8e2|cloth', 150, 150)
        for i in range(5):
            for j in range(5): t.disc(.14 + i * .28, .14 + j * .28, .014, .012, .03, '#b9b9b2', .003, 12)
    @T('plate', 1.5, 1.2, 330, (.55, .1))
    def _(t):  # painted metal panels with rivets, covers and small labels
        t.base('#cfd1d0'); r = random.Random(4)
        for x, y, w, h in ((0, 0, .74, .58), (.76, 0, .74, .38), (0, .6, .48, .6), (.5, .6, .24, .6), (.76, .4, .74, .8)):
            t.box(x + .006, y + .006, w - .008, h - .012, 0, .008, r.choice(('#eceded', '#e2e4e3', '#f1f0ea')), .003); t.screws(x + .025, y + .025, w - .05, h - .05, .008, r=.005, step=.07)
        t.box(.1, .12, .24, .16, .008, .03, '#d8dad9', .006, .02); t.screws(.115, .135, .21, .13, .03, r=.005); t.disc(1.1, .2, .07, .008, .03, '#c7c9ca', .008); t.disc(1.1, .2, .04, .03, .034, '#77797b'); t.box(.95, .75, .34, .2, .008, .02, '#dfe1e0', .004); t.text(.97, .7, .035, 'NO STEP', '#8c2b22', .009); t.text(.06, .7, .03, '1A 204', '#333638', .009); t.wire([(1.3, .45, .016), (1.32, .8, .016), (1.4, 1.1, .016)], .008, '#a5a7a8')
    @T('rib', .8, .8, 300, (.55, .1))
    def _(t): t.base('#d9dad8'); [t.box(-.05, .02 + i * .05, .9, .022, 0, .022, '#f0f0ec', .005) for i in range(16)]; [t.box(x, -.05, .02, .9, 0, .026, '#dedfdc', .003) for x in (.1, .7)]
    @T('foil', 1.2, 1.2, 330, (.34, .55))
    def _(t):  # crinkled metal film, taped along its seams
        t.field(lambda x, y: .02 * abs(noise(x * 9, y * 9)) + .014 * abs(noise(x * 21 + 5, y * 23)) + .006 * noise(x * 60, y * 60), 'foil', 170, 170)
        for y in (.3, .9): t.box(-.1, y - .02, 1.4, .04, .02, .024, '#d8d6cf', .001)
        t.box(.58, -.1, .04, 1.4, .02, .024, '#d8d6cf', .001)
    @T('cells', 1.0, 1.0, 330, (.3, .15, 1))
    def _(t):
        t.base('#aeb2b6')
        for i in range(10):
            for j in range(10): x, y, q, c = i * .1 + .003, j * .1 + .003, .094, .014; t.poly([(x + c, y), (x + q - c, y), (x + q, y + c), (x + q, y + q - c), (x + q - c, y + q), (x + c, y + q), (x, y + q - c), (x, y + c)], 0, .003, '#141a2e' if (i * 7 + j * 3) % 5 else '#182038', .0005); [t.box(x + .01, y + .022 + k * .025, q - .02, .0016, .003, .0036, '#5d6880', .0002) for k in range(3)]
    @T('cellback', 1.0, 1.0, 180, (.7, 0))
    def _(t): t.base('#e4e2da'); [t.box(-.1, i * .25 - .012, 1.2, .024, 0, .012, '#c9c8c1', .003) for i in range(5)]; [t.box(i * .5 - .015, -.1, .03, 1.2, 0, .016, '#bcbcb6', .003) for i in range(3)]; t.wire([(.1, -.1, .015), (.13, .5, .015), (.1, 1.1, .015)], .008, '#a87b46')
    @T('radiator', 1.0, 1.0, 230, (.45, 0))
    def _(t): t.base('#f1f1ed'); [t.wire([(-.05, .06 + i * .11, .0), (1.05, .06 + i * .11, .0)], .012, '#e3e4e1', 6) for i in range(9)]; t.box(-.05, .985, 1.1, .02, 0, .012, '#c8cac9', .002); t.screws(.03, .03, .94, .94, 0, r=.007, step=.2)
    @T('port', .5, .5, 330, (.25, .1))
    def _(t): t.base('#cfd1d0'); t.disc(.25, .25, .23, 0, .03, 'steel', .01, 40); t.ring(.25, .25, .15, .19, .03, .045, '#9a9da0'); t.disc(.25, .25, .15, .03, .032, 'glass', .001, 36); [t.disc(.25 + .21 * math.cos(i * math.pi / 6), .25 + .21 * math.sin(i * math.pi / 6), .01, .03, .04, 'steel') for i in range(12)]
    @T('dock', 1.0, 1.0, 330, (.45, .4))
    def _(t):  # a docking port seen from the front: latches round a cone
        t.base('#7d8184'); t.disc(.5, .5, .48, 0, .03, '#b4b7b9', .01, 48); t.ring(.5, .5, .36, .46, .03, .05, 'steel', 48); [t.box(.5 + .41 * math.cos(i * math.pi / 6) - .03, .5 + .41 * math.sin(i * math.pi / 6) - .03, .06, .06, .05, .08, '#6d7174', .008) for i in range(12)]
        t.disc(.5, .5, .35, .03, .032, '#d9d2b8', .002, 48); t.ring(.5, .5, .2, .215, .032, .036, '#a8a28c'); t.disc(.5, .5, .1, .032, .034, '#17191b', .002)
    @T('bell', .8, .6, 200, (.4, .5))
    def _(t): t.base('#5d5a57'); [t.box(-.1, i * .075, 1, .02, 0, .012, '#8d8984', .005) for i in range(9)]
    @T('box', .8, .6, 330, (.6, .1))
    def _(t): t.base('#d6d8d7'); t.box(.02, .02, .76, .56, 0, .02, '#eff0ee', .008, .02); t.screws(.05, .05, .7, .5, .02, r=.006, step=.12); t.box(.1, .3, .22, .16, .02, .035, '#dadcdb', .006, .01); t.vent(.42, .3, .28, .16, .021); t.disc(.2, .16, .045, .02, .05, 'steel'); t.disc(.33, .16, .03, .02, .05, 'steel'); t.text(.44, .12, .05, 'E 07', z=.021)
    T('plain', .3, .3, 180, (.6, .1))(lambda t: t.base('#ffffff')); T('metal', .3, .3, 180, (.35, .7))(lambda t: t.base('alu'))
    @T('ringbolts', .8, .14, 300, (.4, .5))
    def _(t): t.base('#d2d4d4'); [t.disc(.05 + i * .1, .07, .016, 0, .016, 'steel', .004, 12) for i in range(8)]; t.box(-.1, .0, 1, .015, 0, .012, '#a9acad', .002); t.box(-.1, .125, 1, .015, 0, .012, '#a9acad', .002)

def sector(r, prof, n, tile, tint=WHITE, seg=3, off=0, reps=1):
    """A round wall in n pieces. tint can be a function of the piece"""
    for k in range(n): r.shell(prof, off + k * 360 / n, off + (k + 1) * 360 / n, tile, tint(k) if callable(tint) else tint, seg, False)
def band(r, x, R, tint=GREY, w=.08, h=.035, n=12): [r.shell([(x - w / 2, R), (x - w / 2, R + h), (x + w / 2, R + h), (x + w / 2, R)], k * 360 / n, (k + 1) * 360 / n, 'metal', tint, 4, False) for k in range(n)]
def lid(r, x, r0, r1, way, tile='plate', tint=GREY, n=8, seg=4):
    """A flat ring across the axis, facing forward along x (1) or back (-1)"""
    p = [(x, r0), (x, r1)] if way > 0 else [(x, r1), (x, r0)]; [r.shell(p, k * 360 / n, (k + 1) * 360 / n, tile, tint, seg, False) for k in range(n)]
def on(r, x, a, R, size, tile='box', tint=WHITE, side='plain'): r.box(pol(x, a, R + size[2] / 2 - .04), size, tile, side, tint, n=rad(a), up=tan(a))
def rail(r, x0, x1, a, R, tint=X('#d9c25a'), q=.018):
    n = max(1, round((x1 - x0) / 1.1)); r.tube([pol(x0, a, R), pol(x0 + .06, a, R + .1), pol(x1 - .06, a, R + .1), pol(x1, a, R)], q, 'plain', tint, seg=5); [r.tube([pol(x0 + (x1 - x0) * i / n, a, R), pol(x0 + (x1 - x0) * i / n, a, R + .1)], q * .8, 'plain', tint, seg=4) for i in range(1, n)]
def sheet(r, o, u, v, L, W, nu, nv, front='cells', back='cellback', tint=WHITE, btint=WHITE, gap=.03, edge=GREY, thick=.03):
    """A flat solar wing: it starts at o, runs L along u and W across v, and its cells face u x v"""
    o, u, v = (np.asarray(p, float) for p in (o, u, v)); n = np.cross(u, v); P = lambda i, j, h: o + u * i + v * j + n * h
    for a in range(nu):
        x0, x1 = L * a / nu + gap / 2, L * (a + 1) / nu - gap / 2
        for b in range(nv): y0, y1 = W * b / nv, W * (b + 1) / nv; r.quad(P(x0, y0, thick), P(x1, y0, thick), P(x1, y1, thick), P(x0, y1, thick), front, tint=tint); r.quad(P(x1, y0, 0), P(x0, y0, 0), P(x0, y1, 0), P(x1, y1, 0), back, tint=btint)
        for y in (0, W): r.tube([P(x0, y, thick / 2), P(x1, y, thick / 2)], thick * .8, 'plain', edge, seg=4)
        for x in (x0, x1): r.tube([P(x, 0, thick / 2), P(x, W, thick / 2)], thick * .6, 'plain', edge, seg=4)
def dish(r, c, n, R, tint=WHITE, mast=None):
    """A bowl antenna looking along n"""
    c, n = np.asarray(c, float), unit(n); a = unit(np.cross(n, (0, 1, 0) if abs(n[1]) < .9 else (0, 0, 1))); b = np.cross(n, a); G = [[c + n * (R * .28 * (q / R) ** 2) + (a * math.cos(t) + b * math.sin(t)) * q for t in np.linspace(0, 2 * math.pi, 17)] for q in (1e-3, R * .4, R * .75, R)]
    r.grid(G, 'plain', tint); r.grid(G, 'plain', tint, flip=True); r.tube([c, c + n * R * .55], .015, 'plain', GREY, seg=4); r.ball(c + n * R * .55, .05, 'plain', GREY, 6)
    if mast is not None: r.tube([mast, c], .03, 'plain', GREY, seg=5)
