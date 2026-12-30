"""Salyut 1 and Salyut 7 inside. The same tube, eleven years apart: a small round lobby, the narrow part with the control post, and the wide part with the big telescope housing, the table and the exercise machines.
python salyuts.py salyut1 (or salyut7) runs one of them; see kit.py for the rest."""
from boxy import *
OLD = 'salyut7' not in sys.argv; ID = 'salyut1' if OLD else 'salyut7'
S = Sheet(2048, zoom=1.2); T = S.tile
tiles(S, ('ПИТ 2', 'БЛОК 7', 'ПРИБОР', 'ВОЗДУХ', 'РТ-3', 'СВЕТ', 'ОДЕЖДА', 'ЧАЙ') if OLD else ('ПИТ 1', 'БЛОК 9', 'ДЕЛЬТА', 'ВОДА', 'ТС-5', 'СВЯЗЬ', 'ГРУЗ 4', 'ЧАЙ')); soviet(S, '17К' if OLD else '17К-125')
@T('cone', .9, .9, 300)
def _(t):  # the housing of the big telescope: riveted, painted, with covers
    t.base('#d5d6cf'); [t.box(x, -.1, .03, 1.1, 0, .014, '#c3c5be', .003) for x in (.0, .3, .6)]; [t.box(-.1, y, 1.1, .03, 0, .013, '#c3c5be', .003) for y in (.0, .45)]; t.box(.08, .1, .18, .26, 0, .02, '#e6e6df', .004, .02); t.latch(.17, .14, .02, .07, .03); t.vent(.38, .12, .18, .22, .002); t.disc(.46, .68, .09, 0, .03, '#2d3134', .008); t.disc(.46, .68, .06, .03, .034, '#4a5a68')
    label(t, .66, .24, .18, 'ОСТ-1' if OLD else 'РТ-4М', .002); label(t, .08, .6, .18, 'НЕ ТРОГАТЬ', .002, edge='#b7372c', size=.016); [t.disc(x, y, .006, 0, .006, '#8f928f', .002, 8) for i in range(12) for x, y in ((i * .078 + .02, .465), (.315, i * .078 + .02), (.615, i * .078 + .02))]
@T('globe', .5, .25, 380)
def _(t):  # the little turning globe that showed where they were
    t.base('#3f6fa8'); q = t.r; [t.disc(x + q.uniform(-.03, .03), y + q.uniform(-.03, .03), q.uniform(.01, .028), 0, .001 + q.random() * .001, q.choice(('#6d8f52', '#b99f62', '#7f9a5c')), .0002, 9) for x, y in ((.08, .17), (.1, .1), (.13, .06), (.26, .17), (.27, .1), (.33, .18), (.37, .15), (.4, .19), (.44, .07)) for _ in range(5)]; [t.wire([(-.1, y, .0022), (.6, y, .0022)], .0008, '#dfe8ee', 4) for y in (.06, .125, .19)]
if not OLD:
    @T('frost', .9, .6, 330)
    def _(t):  # June 1985: ice still on the panels after months with no power
        panel(t); label(t, .5, .1, .16, 'ПИТ 1', edge='#b7372c'); q = t.r
        edge = lambda x, y: max(0, 1 - min(x, .9 - x, y, .6 - y) / .15); t.field(lambda x, y: .017 * edge(x, y) + .007 * noise(x * 16, y * 16) + .004 * noise(x * 60, y * 60), '#eef6fc|cloth', 130, 90)
        for i in range(90): x, y = q.choice(((q.uniform(0, .9), q.choice((0, .6))), (q.choice((0, .9)), q.uniform(0, .6)))); a = math.atan2(.3 - y, .45 - x) + q.uniform(-.7, .7); L = q.uniform(.12, .24); t.wire([(x, y, .02), (x + math.cos(a) * L * .6, y + math.sin(a) * L * .6, .014), (x + math.cos(a + .2) * L, y + math.sin(a + .2) * L, .012)], q.uniform(.0012, .003), '#f8fcff', 4)
APPLE, LEMON, PALE, DARK, BEIGE, RUST = map(X, ('#c6d9ac', '#ece1b4', '#e6e7e3', '#77736a', '#e2d2b2', '#8f6a56'))
if OLD: L_, R_, C_, F_, B_ = APPLE, LEMON, PALE, DARK, PALE
else: L_, R_, C_, F_, B_ = X('#c9dcbc'), BEIGE, WHITE, RUST, X('#eeeae0')
walls = lambda k: C_ if k in (3, 4, 5) else F_ if k in (0, 1, 7) else (R_ if k == 2 else L_)
FLOOR = ('carpet', 'carpet', 'wallC'); SIDE = ('wall', 'wallB', 'wallC', 'wall', 'xbrace', 'unit') if OLD else ('wall', 'wallB', 'net', 'unit', 'frost', 'frost', 'xbrace', 'plugs')
UP = ('ceil', 'wallB', 'ceil') if OLD else ('ceil', 'frost', 'wallB')

def housing(r, x, h, R0, R1):
    """The big telescope housing: a cone standing on the floor in the middle of the wide room"""
    y0 = -r.at(x)[1]; n = 9; P = [(R0, 0), (R0, .12), (R0 * .9, .3), (R1, h - .1), (R1 * .9, h)]; ang = np.linspace(0, 2 * math.pi, 4 * n + 1)
    for (a, y), (b, z) in zip(P, P[1:]):
        for k in range(4): s = ang[k * n:(k + 1) * n + 1]; r.grid(np.array([[W3((x + q * math.cos(t), y0 + w, q * math.sin(t))) for t in s] for q, w in ((b, z), (a, y))]), 'cone' if z - y > .3 else 'metal', tint=X('#dfe2d8') if OLD else X('#d3dbe2'), lm=16)
    top = W3((x, y0 + h, 0)); r.disc(top, (0, 1, 0), R1 * .9, 'drum', seg=28); r.tube([top + (R1 * .8 * math.cos(t), .02, R1 * .8 * math.sin(t)) for t in np.linspace(0, 6.2832, 25)], .025, 'metal', seg=6, reps=4); r.cyl(top, top + (0, .2, 0), .1, 'metal', 'port' if 'port' in S.uv else 'dark', seg=16); r.box(top + (0, .26, 0), (.3, .14, .16), 'black', back=True)
    [r.box((x + R0 * .98 * math.cos(a), y0 + .5, R0 * .98 * math.sin(a)), (.34, .3, .14), 'deskB' if i % 2 else 'deskC', 'metal', n=(math.cos(a), .35, math.sin(a)), back=True) for i, a in enumerate((.6, 2.5, 3.8, 5.6))]
def sleeper(r, w, x, v, col, L=1.6): r.bag(w, x, v, (L, .56, .17), 'strapped', col, seed=int(x * 10)); [r.on(w, x + s * L * .32, v, (.05, .66, .03), 'cloth', 'cloth', tint=X('#59636c'), lift=.19) for s in (-1, 1)]; r.bag(w, x - L * .38, v, (.26, .4, .1), 'cloth', WHITE, lift=.2, seed=3)
def flask(r, w, x, v, q=.2, h=.62, col=X('#d9e2e6')): c = r.pt(w, x, v, q + .02); r.cyl(c - (0, h / 2, 0), c + (0, h / 2, 0), q, 'metal', 'hatch', seg=18, tint=col); [r.cyl(c + (0, s, 0), c + (0, s + .03, 0), q + .012, 'dark', seg=18, caps=False) for s in (-h * .3, h * .24)]; r.cable([c + (0, h / 2, 0), c + (.1, h / 2 + .13, .0), c + (.28, h / 2 + .05, 0), r.pt(w, x + .3, v + .1, .05)], .018, X('#4f78ac'))

def core():
    end = 12.0 if OLD else 14.0; r = Boxy('core', S, lambda x: np.interp(x, *zip(*([(0, .7), (.3, 1), (2.9, 1), (3.4, 1.45), (7, 1.45), (8.2, 2.07), (12.2, 2.07), (12.5, 1.12)] if OLD else [(0, .7), (.3, 1), (2.9, 1), (3.4, 1.45), (7, 1.45), (8.2, 2.07), (14.4, 2.07), (16, .9)]))) - .03, 71 if OLD else 77); q = r.rnd
    n0, n1, n2 = (.7, .7, .3), (1.08, 1.06, .32), (1.45, 1.25, .4); r.section(.42, 2.85, n0); r.section(3.42, 7.0, n1); r.section(7.0, 8.3, n1, n2); r.section(8.3, end, n2)
    r.neck(-.02, .44, .42, 'metal', hoops=1); r.end(.42, 1, .42, 'bulk', B_); r.end(2.85, -1, .42, 'bulk', B_); r.neck(2.83, 3.44, .42, 'metal'); r.end(3.42, 1, .42, 'bulk', B_); r.end(end, -1, .42, 'bulk', B_)
    # the lobby at the front: the way in, and the way out for a spacewalk
    [r.window(w, .95 if OLD else 1.6, .05, .12, (.6, .5), .16) for w in 'lr']; [r.window(w, 4.6, .24, .13, (.62, .48), .28) for w in 'lr']; r.window('f', 5.8, 0, .13, (.62, .5), .3); r.window('f', 9.0 if OLD else 12.2, 0, .18, (.8, .56), .5); [r.window(w, 11.1, .3, .13, (.66, .54), .48) for w in 'lr']; [r.window(w, 6.5 if OLD else 9.4, .24, .13, (.62, .48), .28 if OLD else .48) for w in 'lr']
    r.skin(.42, 2.85, corners('wall', 'strapped', 'wallB'), walls); r.skin(3.42, 7.0, corners(), walls); r.skin(7.0, 8.3, corners('wall', 'wall'), walls); r.skin(8.3, end, corners(), walls)
    dress(r, .5, 2.8, {'f': (('wallC', 'wallB'), F_, .6, 2), 'c': (UP, C_, .6, 2), 'l': (SIDE, L_, .6, 2), 'r': (SIDE, R_, .6, 2)})
    dress(r, 3.45, 7.0, {'f': (FLOOR, F_, .6, 3), 'c': (UP, C_, .7, 3), 'l': (SIDE, L_, .6, 3), 'r': (SIDE, R_, .6, 3)})
    dress(r, 8.3, end, {'f': (FLOOR, F_, .72, 3), 'c': (UP, C_, .72, 4), 'l': (SIDE, L_, .62, 4), 'r': (SIDE, R_, .62, 4)})
    r.lid(r.pt('l', 2.5, -.1, .16), (-.12, 0, 1), .43, 'hatch', X('#d8e2cf')); r.lid(r.pt('c', 1.62, 0, .02), (0, -1, 0), .4, 'hatch', X('#d8e2cf'), up=AX)
    if OLD: c = r.pt('r', 2.2, .1, .16); r.cyl(c + (0, 0, .14), c - (0, 0, .2), .19, 'metal', 'drum', seg=22, tint=X('#c9d0d2')); r.box(c - (0, .32, .02), (.4, .26, .2), 'deskC', 'metal', n=(0, 0, -1))  # the little star telescope
    else: suit(r, r.pt('r', 2.35, .1, .3), (0, 0, -1), X('#3f68a8')); suit(r, r.pt('l', .95, .1, .3), (0, 0, 1))
    r.rail('f', .7, 2.6, .3, YEL); r.rail('c', .7, 2.6, -.42, YEL)
    # the control post
    helm(r, .52, ('deskB', 'deskC', 'deskA'), ('deskC', 'deskB') if OLD else ('deskA', 'deskC'), X('#7a5a45') if OLD else X('#596a58')); G = W3((4.12, -.12, .1)); r.ball(G, .13, 'globe', (1, 1, 1), 20); r.tube([G + (.17 * math.cos(t), .17 * math.sin(t), 0) for t in np.linspace(0, 6.2832, 25)], .014, 'metal', seg=6); r.cyl(G - (0, .28, 0), G - (0, .12, 0), .06, 'black', seg=12)
    r.on('l', 5.55, .15, (.66, .62, .22), 'deskC', 'metal'); r.on('r', 5.55, .15, (.66, .62, .22), 'deskB', 'metal'); r.on('l', 5.55, -.5, (.6, .5, .3), 'unit', 'metal'); r.on('r', 5.55, -.5, (.6, .5, .3), 'black', 'black')
    # the cone between the two parts, with cupboards for food
    [r.box(r.pt(w, 7.6, v, .16), (.62, .44, .3), 'wallB', 'metal', n=-WALL[w][0], tint=t, up=(0, 1, 0)) for w, t in (('l', L_), ('r', R_)) for v in (-.55, .0, .55)]
    # the wide part
    dinner(r, 7.55); xh = 10.1 if OLD else 10.6; housing(r, xh, 1.12, .62, .4)
    if OLD:
        run_and_ride(r, 11.35, 10.95); [sleeper(r, w, 10.05, -.55, t) for w, t in (('l', X('#7d8a62')), ('r', X('#a08a5c')))]; sleeper(r, 'c', 9.4, .5, X('#7d8a62')); [flask(r, 'l', 8.75 + i * .45, .35) for i in range(2)]; r.on('r', 9.05, .3, (.8, .62, .3), 'unit', 'metal'); r.on('r', 9.95, .34, (.62, .32, .1), 'books', 'wood', lift=.05); r.on('l', 11.75, -.3, (.4, 1.3, .5), 'strapped', 'metal', tint=X('#e6e3d2'))
    else:
        run_and_ride(r, 9.2, 13.1); [sleeper(r, w, 12.5, .05, t) for w, t in (('l', X('#8a6f55')), ('c', X('#6d7f93')))]; sleeper(r, 'r', 13.0, .55, X('#8a6f55'), 1.3); [flask(r, 'l', 10.1 + i * .45, -.45) for i in range(4)]; r.on('r', 10.1, .3, (.8, .7, .34), 'deskA', 'black'); r.on('r', 10.2, -.5, (.9, .5, .34), 'unit', 'metal'); r.on('l', 10.4, .36, (.62, .32, .1), 'books', 'wood', lift=.05); r.on('r', 11.95, -.45, (.8, .6, .4), 'xbrace', 'metal')
        c = r.pt('c', 11.6, -.6, .0); r.cyl(c - (0, .02, 0), c - (0, .3, 0), .4, 'metal', 'hatch', seg=24, tint=X('#dfe6ea')); r.cyl(c - (0, .3, 0), c - (0, .62, 0), .37, 'duct', 'hatch', seg=24, tint=X('#dfe8ee'))  # the shower, folded up at the ceiling
        for i, (x, v) in enumerate(((5.0, -.62), (9.0, -.7), (12.9, -.72))): r.bag('r', x, v, (.5, .36, .26), 'cloth', (ORANGE, WHITE, BLUE)[i], seed=i)
    r.on('l' if OLD else 'r', 8.55 if OLD else 11.05, .62 if OLD else -.02, (.4, .28, .012), 'photo', lift=.12)
    if not OLD: r.section(end + .5, 15.2, (.6, .6, .24)); r.neck(end - .02, end + .52, .42, 'metal'); r.end(end + .5, 1, .42, 'bulk', B_); r.skin(end + .5, 15.2, corners('wall', 'wall', 'wall'), walls); r.end(15.2, -1, .42, 'bulk', B_); r.neck(15.18, 15.96, .42, 'metal'); r.lid((15.9, 0, 0), (-1, 0, 0), .43, 'hatch', X('#d8e2cf')); [r.tube_lamp('c', 14.9, 0, .4)]
    else: r.lid((end - .03, 0, 0), (-1, 0, 0), .5, 'hatch', X('#d8e2cf'))
    litter(r, 3.8, 6.9, 0 if OLD else 5, 2 if OLD else 4, hose=False, seed=1); litter(r, 8.5, end - .2, 3 if OLD else 9, 1 if OLD else 3, hose=False, seed=4); loops(r, 5 if OLD else 11, 3.7, 6.6); loops(r, 4 if OLD else 14, 8.5, end - .3)
    r.hose([(-.0, .26, .16), (.6, .32, .3), (1.6, .42, .4), (2.6, .32, .3), (3.4, .24, .2), (4.1, .78, .5), (5.6, .82, .55), (7, .82, .55), (8.4, 1.0, .8), (10.2, 1.02, .85), (end - .3, .95, .8)], .075, X('#eef0ea'))
    for x in (.95, 2.3): r.tube_lamp('c', x, .22, .4)
    for x in (4.1, 5.3, 6.5): r.tube_lamp('c', x, -.1, .6, across=True)
    for x in (7.6, 8.9, 10.2, 11.4) + (() if OLD else (12.6, 13.5)): [r.tube_lamp('c', x, z, .6) for z in ((-.3, .35) if abs(x - 11.4) > .1 or OLD else (.35,))]
    r.eyes = (.9, end - .4); return r

ROOMS = core,
if __name__ == '__main__': run(ID, S, lambda: [core()], lamp=60, ambient=.035, fine=2)
