"""Mir's insides as they were near the end: ten years of cables, hoses and bags over cream and pale green panels. See kit.py for how to run it.
Laid out from NASA's photographs of the Shuttle visits (sts074-331-036, sts076-350-028, sts079-357-009, sts081-347-031, sts084-305-016, sts091-362-032, NM21-386-012)."""
from boxy import *

S = Sheet(2048, zoom=1.2); T = S.tile; tiles(S, ('ПИТ 3', 'БЛОК 4', 'СИСТ. А', 'ВОДА 2', 'ТС-7', 'АВС', 'ГРУЗ 12', 'ЧАЙ'))
@T('xbrace', .9, .6, 330)
def _(t):  # an equipment cover with pressed-in braces and corner latches
    panel(t, '#ecebe3'); [t.wire([(.07, .07, .014), (.83, .53, .014)] if k else [(.07, .53, .014), (.83, .07, .014)], .013, '#dddcd3', 6) for k in (0, 1)]; [t.box(x, y, .07, .045, .012, .03, 'steel', .004, .008) for x in (.02, .81) for y in (.1, .455)]; label(t, .36, .5, .18, '17КС', .0205, edge='#2f4f7c')
@T('bluegrid', .8, .8, 270)
def _(t): t.base('#101318'); [t.box(-.1, i * .2 - .018, 1, .036, .02, .05, '#2f4c7a', .006) for i in range(5)]; [t.box(i * .2 - .018, -.1, .036, 1, .02, .046, '#2f4c7a', .006) for i in range(5)]; [t.box(i * .2 + .04, j * .2 + .04, .12, .1, 0, .02, t.r.choice(('#c9cccb', '#8d9396', '#23282d', '#c9cccb')), .004) for i in range(4) for j in range(4)]; [t.disc(i * .2, j * .2, .011, .05, .056, 'steel', .002, 10) for i in range(5) for j in range(5)]
@T('drum', .8, .8, 330)
def _(t):  # the round end of a big black instrument
    t.base('#1b1d20'); t.disc(.4, .4, .39, 0, .03, '#24272b', .01, 48); t.ring(.4, .4, .3, .345, .03, .05, '#31353a', 48); t.disc(.4, .4, .12, .03, .07, '#2b2f34', .015)
    for i in range(8): a = i * math.pi / 4; t.wire([(.4 + .12 * math.cos(a), .4 + .12 * math.sin(a), .04), (.4 + .37 * math.cos(a), .4 + .37 * math.sin(a), .036)], .014, '#3a3f45', 6); t.disc(.4 + .34 * math.cos(a + .39), .4 + .34 * math.sin(a + .39), .02, .05, .06, 'steel', .003, 12)
    t.box(.3, .6, .1, .05, .05, .052, '#e8d25a', .0005); t.box(.52, .2, .12, .06, .05, .052, '#f1f0ea', .0005)
@T('redband', .8, .3, 270)
def _(t): panel(t, '#ebeae4'); [t.poly([(x, .05), (x + .06, .05), (x + .14, .25), (x + .08, .25)], .012, .0128, '#b3332b', .0002) for x in (i * .13 - .02 for i in range(6))]
@T('plants', .7, .5, 380)
def _(t):  # the greenhouse: wheat in trays under bright lamps
    t.base('#3a3128'); r = t.r; t.box(-.1, -.1, .9, .17, 0, .06, '#dfe1de', .005)
    for i in range(230):
        x, h = r.uniform(.02, .68), r.uniform(.16, .4); e = r.uniform(-.07, .07); t.wire([(x, .06, .02), (x + e * .3, .06 + h * .5, .05 + r.random() * .03), (x + e, .06 + h, .05)], r.uniform(.002, .0036), r.choice(('#4f8a3a', '#6aa548', '#3d7432', '#8ab653')), 4)
        if i % 5 == 0: t.box(x + e - .004, .05 + h, .009, .045, .05, .058, '#c8b45c', .002)
def flag(f): T(f.__name__, .5, .3, 240)(f)
@flag
def flagru(t): t.base('#f2f2ef|cloth'); t.box(-.1, .1, .7, .1, 0, .001, '#2f55a4|cloth', .0002); t.box(-.1, -.1, .7, .2, 0, .001, '#c5352c|cloth', .0002)
@flag
def flagca(t): t.base('#d0302b|cloth'); t.box(.125, -.1, .25, .5, 0, .001, '#f4f4f1|cloth', .0002); L = [(0, 100), (15, 72), (32, 82), (24, 34), (47, 57), (51, 44), (77, 48), (68, 24), (78, 16), (36, -18), (40, -32), (3, -28), (4, -70)]; t.poly([(.25 + x * .0011, .135 + y * .0011) for x, y in L + [(-x, y) for x, y in L[:0:-1]]], .001, .002, '#d0302b|cloth', .0001)
@flag
def flagus(t):
    t.base('#c1343a|cloth'); [t.box(-.1, i * .3 / 13, .7, .3 / 13, 0, .0008, '#f3f3f0|cloth', .0001) for i in range(1, 13, 2)]; t.box(-.1, .3 * 6 / 13, .3, .3, .0008, .0014, '#2d3f73|cloth', .0001); [t.disc(.018 + i * .033 + (j % 2) * .0165, .155 + j * .018, .005, .0014, .0018, '#ffffff', .0001, 6) for i in range(6 - 0) for j in range(8) if .018 + i * .033 + (j % 2) * .0165 < .19]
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

def core():
    r = Boxy('core', S, lambda x: 1.36 if x < 2.6 else np.interp(x, (2.6, 2.9, 6.3, 7.4, 12.4, 12.6, 13.1), (1.2, 1.46, 1.46, 2.07, 2.07, 2, .95)) - .03, 3); q = r.rnd
    # the ball where the modules meet: pale green, hoses through every hatch
    r.ballroom((1.3, 0, 0), 1.15, [(1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, -1)], 'wall', X('#b9d3a6')); k = math.sqrt(1.15 ** 2 - .16); c0 = W3((1.3, 0, 0))
    for d in ((0, 1, 0), (0, 0, 1), (0, 0, -1)): d = W3(d, float); r.cyl(c0 + d * 1.26, c0 + d * (k - .01), .4, 'metal', seg=28, caps=False, lm=20); G = r.F
    for d, t in (((-1, 0, 0), 0), ((0, -1, 0), 1)): d = W3(d, float); r.lid(c0 + d * (k + .02), -d, .42, 'hatch', X('#cfe0bf'), up=(0, 1, 0) if not t else (1, 0, 0))
    r.lid((1.95, -.42, .66), (-.4, .5, -.55), .4, 'hatch', X('#cfe0bf')); r.lid((.62, .5, -.72), (.5, -.35, .6), .4, 'hatch', X('#cfe0bf'))  # two hatches left swung open
    r.hose([(2.75, .22, .2), (2.2, .24, .22), (1.75, .45, .15), (1.42, .75, .12), (1.36, 1.24, .14)], .075); r.hose([(2.7, .2, .24), (2.15, .1, .3), (1.6, .0, .7), (1.35, .1, 1.24)], .07); r.hose([(2.7, -.24, -.18), (2.1, -.2, -.3), (1.6, -.1, -.75), (1.35, -.12, -1.24)], .07)
    for i in range(9): a = i * .7; r.cable([(2.6, .3 * math.cos(a), .3 * math.sin(a)), (2.05, .5 * math.cos(a), .5 * math.sin(a)), (1.5, .8 * math.cos(a + .3), .8 * math.sin(a + .3)), (1.2, *(W3((math.cos(a + .5), math.sin(a + .5))) * 1.0)), (.75, *(W3((math.cos(a + .6), math.sin(a + .6))) * .92))], q.uniform(.007, .014), WIRES[i % 7])
    for a in (45, 135, 225, 315): p = c0 + W3((.1, math.cos(math.radians(a)), math.sin(math.radians(a)))) * 1.06; n = unit(c0 - p); r.tube_lamp('c', 1.3, 0, .34, n=n, c=p, across=False)
    r.neck(2.3, 2.92, .42, 'metal', hoops=1)
    # the control post: a narrow room with the desk under the hatch, two seats, screens on both sides
    r.section(2.9, 6.3, (1.1, 1.08, .32)); r.section(6.3, 7.4, (1.1, 1.08, .32), (1.45, 1.25, .4)); r.section(7.4, 12.4, (1.45, 1.25, .4)); r.end(2.9, 1, .42, 'bulk', CREAM)
    r.window('l', 4.75, .22, .13, (.66, .5), .28); r.window('r', 4.75, .22, .13, (.66, .5), .28); r.window('f', 5.75, .0, .14, (.68, .52), .3, tint=X('#9fb096'))
    r.skin(2.9, 6.3, corners(), lambda k: WHITE if k in (3, 4, 5) else GREEN); r.skin(6.3, 7.4, corners('wall', 'wall'), CREAM)
    dress(r, 2.95, 6.3, {'f': (('carpet', 'carpet', 'wallC'), DGREEN, .68, 3), 'c': (('ceil', 'ceil', 'wallB'), WHITE, .67, 3), 'l': (('wall', 'wallB', 'unit', 'plugs', 'wallC', 'black'), GREEN, .67, 3), 'r': (('wall', 'wallB', 'unit', 'books', 'wallC', 'plugs'), GREEN, .67, 3)})
    r.box((3.42, -.62, 0), (1.5, .72, .3), 'deskA', 'metal', n=unit((.55, .8, 0)), up=(-.8, .55, 0), lm=26)
    for z in (-.36, .36): r.box((3.1, -.02 + (z > 0) * .0, z * 2.05), (.5, .55, .22), ('deskC', 'deskB')[z > 0], 'metal', n=unit((1, 0, -z * 1.4)), lm=26); r.box((3.1, .62, z * 1.3), (.62, .42, .24), ('laptop', 'deskC')[z > 0], 'black', n=unit((1, -.35, -z * .6)), lm=26)
    for z in (-.34, .34): r.box((4.35, -.72, z), (.36, .1, .4), 'cloth', 'cloth', X('#6b7f94'), back=True, n=(1, 0, 0)); r.box((4.6, -.48, z), (.36, .5, .08), 'cloth', 'cloth', X('#6b7f94'), back=True, n=(-1, .2, 0)); r.tube([(4.4, -.76, z), (4.4, -1.02, z)], .03, 'metal', seg=8)
    r.laptop((3.95, -.12, -.45), (.7, .5, .3), (-.5, .8, 0)); r.on('l', 3.75, .3, (.6, .5, .2), 'deskA', 'black'); r.on('l', 5.65, .3, (.7, .42, .22), 'deskB', 'metal'); r.on('r', 3.75, .3, (.6, .5, .2), 'unit', 'black'); r.on('r', 5.6, .34, (.6, .5, .24), 'black', 'black')
    litter(r, 3.2, 6.2, 9, 5, seed=1); loops(r, 12, 3.3, 5.9)
    for x in (3.5, 4.7, 5.9): r.tube_lamp('c', x, .2, .6, across=True)
    # the living room: brown floor, table, two cabins, treadmill, bicycle
    r.window('f', 10.35, 0, .2, (.9, .56), .5, tint=SAND); C0, C1 = 10.95, 12.05
    r.skin(7.4, C0, corners('frame', 'strapped', 'wallB'), CREAM); r.skin(C1, 12.4, corners('frame', 'strapped', 'wallB'), CREAM); r.skin(C0, C1, corners('frame', 'strapped', 'wallB'), CREAM, sides=(0, 1, 3, 4, 5, 7)); r.end(12.4, -1, .42, 'bulk', CREAM); r.neck(12.38, 13.1, .42, 'metal', hoops=2)
    dress(r, 7.4, 12.4, {'f': (('wood', 'wood', 'carpet'), (1, 1, 1), .83, 3), 'c': (('ceil', 'wallB', 'ceil', 'xbrace'), WHITE, .7, 4)}); [dress(r, 7.42, C0 - .02, {w: (('wall', 'xbrace', 'net', 'unit', 'wallB', 'plugs', 'wallC', 'black', 'wall', 'net', 'books' if w == 'l' else 'photo'), CREAM, .58, 4)}) for w in 'lr']; [dress(r, C1 + .02, 12.4, {w: (('wall', 'net'), CREAM, .4, 3)}) for w in 'lr']
    for w, s, col in (('l', -1, X('#8fa9cc')), ('r', 1, X('#9db6a0'))):
        r.niche(w, C0, C1, -.85, .85, .36, 'cloth', col, faces='flr'); r.window(w, 11.62, .28, .12, (.86, 1.14), .1, tile='rim', lift=-.355, tint=X('#e8e6da')); r.on(w, 11.62, -.57, (.86, .57, .012), 'cloth', tint=col, lift=-.36); r.on(w, 11.07, 0, (.24, 1.7, .012), 'cloth', tint=col, lift=-.36)
        r.bag(w, 11.12, -.02, (.42, 1.5, .24), 'strapped', X('#7f93ad') if s < 0 else X('#8d9b7c'), lift=-.32, seed=s + 3); r.bag(w, 11.12, .56, (.34, .28, .14), 'cloth', WHITE, lift=-.08, seed=9); r.on(w, 11.72, -.4, (.5, .26, .03), 'wood', lift=-.12); r.on(w, 11.72, .7, (.4, .22, .02), 'photo', lift=-.34); r.laptop(r.pt(w, 11.72, -.18, -.16), -WALL[w][0] + W3((-.4, .3, 0)), (0, 1, 0), .26); r.tube_lamp(w, 11.35, .78, .4, lift=-.33)
        r.soft(r.pt(w, C1 + .02, 0, .1), (.22, 1.6, .13), 'cloth', col, n=-WALL[w][0], up=(0, 1, 0), seed=5, seg=10); [r.on(w, x, 0, (.05, 1.8, .06), 'plain', tint=SAND) for x in (C0 - .02, C1 + .02)]
    r.box((8.75, -.5, 0), (.95, .72, .07), 'table', 'wood', n=(0, 1, 0), up=(1, 0, 0), back=True, lm=30); [r.tube([(8.75 + a, -.53, b), (8.75 + a * .8, -1.22, b * .8)], .022, 'metal', seg=8) for a in (-.32, .32) for b in (-.25, .25)]
    [r.tube([(8.75 + a * .36, -.95, z) for a in (-1, 1)], .03, 'plain', BLUE, seg=8) for z in (-.62, .62)]; r.on('r', 8.75, .1, (.62, .5, .24), 'unit', 'metal'); r.on('l', 8.2, .2, (.62, .55, .26), 'deskC', 'metal')
    r.on('f', 7.72, .0, (.85, .46, .06), 'tread', 'metal', lift=.03); [r.tube([(7.4, -1.14, z), (7.32, -.4, z), (7.45, -.3, z * .6), (7.45, -.3, 0)], .02, 'metal', seg=8, smooth=3) for z in (-.28, .28)]  # treadmill
    b = W3((9.75, -.75, .92)); r.box(b, (.36, .4, .26), 'unit', 'black', n=(0, 0, -1), back=True); r.soft(b + (0, .42, 0), (.26, .1, .22), 'rubber', wob=0); r.tube([b, b + (0, .4, 0)], .03, 'metal', seg=8); r.tube([b + (-.2, 0, 0), b + (-.42, .55, 0), b + (-.36, .62, 0)], .022, 'metal', seg=8); r.tube([b + (-.36, .62, -.2), b + (-.36, .62, .2)], .018, 'rubber', seg=6); [r.box(b + (.1 * z, -.08 * z, .19 * z), (.12, .04, .1), 'rubber', back=True) for z in (-1, 1)]
    r.on('c', 10.2, .55, (.9, .5, .02), 'photo'); r.on('l', 9.9, .3, (.75, .5, .05), 'books', 'wood', lift=.08); r.on('r', 7.75, .35, (.52, .32, .012), 'flagru', lift=.12); r.on('l', 7.75, .36, (.52, .32, .012), 'flagca', lift=.12, turn=.05); r.on('r', 10.35, .5, (.5, .3, .012), 'flagus', lift=.1, turn=-.06)
    for z in (-.95, .95): r.on('c', 12.05, z * .4, (.4, .4, .2), 'fan', 'metal')
    litter(r, 7.6, 10.7, 13, 3, seed=5); litter(r, 10.8, 12.3, 0, 0, seed=5); loops(r, 12, 7.8, 10.6); r.hose([(6.2, .82, .4), (6.8, .9, .5), (7.5, 1.05, .62), (8.6, 1.02, .75), (9.8, 1.05, .7), (11.2, 1.0, .6), (12.2, .5, .32), (12.7, .3, .2), (13.1, .3, .16)], .095)
    for x in (7.9, 9.0, 10.1, 11.4): [r.tube_lamp('c', x, z, .62) for z in (-.28, .3)]
    for w, v in (('l', -.12), ('r', -.2)): r.rail(w, 7.7, 9.4, v, BLUE, base=.1)
    r.eyes = (.9, 12.5); return r

def side(id, L, seed, hull, xs, need):
    """The start of the three long modules: a neck, a narrow half, a step, then a wide half"""
    a, b, c, d = xs; r = Boxy(id, S, lambda x: np.interp(x, *zip(*hull)) - .03, seed); r.neck(-.02, .5, .4, 'metal', hoops=1); r.section(.5, 1.6, (.76, .76, .26), (1.08, 1.05, .32)); r.section(1.6, a, (1.08, 1.05, .32)); r.section(a, b, (1.08, 1.05, .32), (1.45, 1.25, .4)); r.section(b, c, (1.45, 1.25, .4)); r.end(.5, 1, .4, 'bulk', CREAM); r.end(c, -1, .4, 'bulk', CREAM); r.neck(c - .02, d, .4, 'metal', hoops=1); r.eyes = (.6, c); r.lid((d - .02, 0, 0), (-1, 0, 0), .42, 'hatch', X('#d8e2cf')); return r
def fgb(L): return [(0, .75), (.4, 1.2), (1.6, 1.45), (L * .46, 1.45), (L * .54, 2.1), (L * .84, 2.1), (L * .92, 1.5), (L, .9)]
def lamps(r, xs, z=(0,), across=False): [r.tube_lamp('c', x, v, .6, across=across) for x in xs for v in z]

def kvant1():
    r = Boxy('kvant1', S, lambda x: np.interp(x, (0, .4, .9, 4.6, 5, 5.8), (.8, 1.4, 2.07, 2.07, 1.4, .85)) - .03, 11); q = r.rnd; r.section(.95, 4.5, (1.3, 1.2, .4)); r.neck(-.02, .97, .42, 'metal'); r.neck(4.48, 5.7, .42, 'metal'); r.end(.95, 1, .42, 'bulk', CREAM); r.end(4.5, -1, .42, 'bulk', CREAM); r.lid((5.68, 0, 0), (-1, 0, 0), .43, 'hatch', X('#d8e2cf')); r.eyes = (.6, 5)
    [r.window(w, 3.4, .25, .12, (.7, .53), .4) for w in 'lr']; r.skin(.95, 4.5, corners('frame', 'strapped', 'wallC'), CREAM)
    dress(r, .95, 4.5, {'f': (('wallB', 'wallC', 'net', 'redband'), SAND, .6, 3), 'c': (('ceil', 'bluegrid', 'wallB'), WHITE, .7, 3), 'l': (('net', 'wall', 'plugs', 'black', 'unit'), CREAM, .7, 3), 'r': (('net', 'wall', 'plugs', 'unit', 'xbrace'), CREAM, .7, 3)})
    for w, x, v in (('l', 1.5, .3), ('l', 1.5, -.45), ('l', 2.35, -.1), ('r', 1.6, .2), ('r', 2.5, -.4), ('r', 2.5, .4)): n = WALL[w][0]; c = r.pt(w, x, v, .05); r.cyl(c, c - n * .26, .33, 'metal', 'drum' if v < 0 else 'fan', seg=26, tint=X('#dcdcd6')); r.tube([c - n * .27 + W3((.29 * math.cos(t), .29 * math.sin(t), 0)) for t in np.linspace(0, 6.283, 25)], .025, 'metal', seg=6, reps=4)  # the spinning wheels that turned the station
    r.on('f', 3.9, 0, (.7, .7, .3), 'deskB', 'metal'); litter(r, 1.1, 4.4, 10, 5, seed=2); loops(r, 12, 1.3, 4.1); r.hose([(0, .3, .16), (.6, .3, .16), (1.3, .75, .5), (2.4, .9, .55), (3.6, .85, .5), (4.4, .5, .35), (5.6, .25, .2)], .09); lamps(r, (1.5, 2.7, 3.9), (.1,), True); return r

def kvant2():
    L = 12.2; r = side('kvant2', L, 21, fgb(L), (5.5, 6.7, 10.2, 11.6), 0); q = r.rnd
    r.window('l', 3.9, .1, .13, (.66, .5), .28); r.window('r', 3.9, .1, .13, (.66, .5), .28); r.window('r', 7.75, .2, .15, (.7, .42), .4); r.skin(.5, 1.6, corners('wall'), CREAM); r.skin(1.6, 5.5, corners(), CREAM); r.skin(5.5, 6.7, corners('wallB', 'wall'), CREAM); r.skin(6.7, 10.2, corners(c='ceil'), WHITE)
    dress(r, 1.6, 5.5, {'f': (('redband', 'carpet', 'wallC'), WHITE, .65, 3), 'c': (('ceil', 'wallB'), WHITE, .65, 3), 'l': (('wall', 'net', 'unit', 'xbrace', 'plugs'), CREAM, .65, 3), 'r': (('wallB', 'net', 'unit', 'xbrace', 'black'), CREAM, .65, 3)}); dress(r, 6.7, 10.2, {'f': (('redband', 'wallC', 'carpet'), WHITE, .7, 3), 'c': (('ceil', 'ceil', 'bluegrid'), WHITE, .7, 4), 'l': (('xbrace', 'wallC', 'net', 'unit'), WHITE, .7, 4), 'r': (('xbrace', 'wall', 'net', 'plugs'), WHITE, .7, 4)})
    # washing: the round shower tent, water tanks and pumps, then the airlock with its big hatch and jetpack
    r.cyl((2.55, -1.0, .6), (2.55, .95, .6), .39, 'cloth', 'metal', seg=24, tint=X('#dfe8ee'), reps=3); [r.tube([(2.55 + .4 * math.cos(t), y, .6 + .39 * math.sin(t)) for t in np.linspace(0, 6.283, 25)], .022, 'metal', seg=6, reps=4) for y in (-.95, -.3, .35, .92)]
    for i in range(3): c = r.pt('l', 5.0 - i * .5, -.42, .2); r.cyl(c - (0, .28, 0), c + (0, .28, 0), .2, 'metal', 'hatch', seg=18, tint=X('#d9e2e6')); r.cable([c + (0, .28, 0), c + (.1, .45, .05), c + (.25, .5, -.1)], .02, X('#4f78ac'))
    r.on('l', 2.3, .3, (.7, .6, .3), 'deskB', 'metal'); r.lid(r.pt('l', 8.34, .1, .13), (.12, 0, 1), .5, 'hatch', X('#d8e2cf')); r.on('l', 9.3, -.15, (.8, .95, .42), 'xbrace', 'metal', tint=WHITE); [r.tube([r.pt('l', 9.3 + s * .38, .1, .4), r.pt('l', 9.3 + s * .42, -.08, .75), r.pt('l', 9.3 + s * .4, -.1, .98)], .04, 'plain', WHITE, seg=8, smooth=3) for s in (-1, 1)]; [r.box(r.pt('l', 9.3 + s * .4, -.06, 1.0), (.1, .1, .12), 'black', back=True, n=(0, 1, 0), up=(1, 0, 0)) for s in (-1, 1)]
    suit(r, r.pt('r', 9.3, .06, .34), (0, 0, -1)); suit(r, r.pt('l', 7.2, .06, .34), (0, 0, 1), X('#3f68a8'))  # two spacewalk suits on their stands
    litter(r, 1.8, 5.4, 9, 4, seed=2); litter(r, 6.9, 10.0, 6, 3, seed=8); loops(r, 10, 2, 5.2); loops(r, 6, 7, 9.9); lamps(r, (1.9, 3.1, 4.4), (.25,), True); lamps(r, (7.2, 8.4, 9.6), (-.3, .3)); r.hose([(0, .28, .14), (.6, .3, .2), (1.5, .75, .4), (3, .85, .45), (5.2, .82, .4), (6.6, 1.05, .6), (8.4, 1.05, .7), (10, .95, .6)], .09); return r

def kristall():
    L = 11.9; r = side('kristall', L, 31, fgb(L), (5.35, 6.55, 9.95, 11.3), 0); q = r.rnd
    r.window('c', 4.0, .0, .13, (.65, .48), .28); r.window('f', 4.0, 0, .13, (.65, .48), .28); r.window('f', 8.2, 0, .16, (.68, .55), .5); r.skin(.5, 1.6, corners('wall'), CREAM); r.skin(1.6, 5.35, corners(), CREAM); r.skin(5.35, 6.55, corners('wall', 'wallB'), CREAM); r.skin(6.55, 9.95, corners(), CREAM)
    dress(r, 1.6, 5.35, {'f': (('carpet', 'wood', 'wallC'), X('#c9cfae'), .62, 3), 'c': (('ceil', 'wallB'), WHITE, .62, 3), 'l': (('wall', 'black', 'unit', 'plugs', 'net'), CREAM, .62, 3), 'r': (('wall', 'unit', 'xbrace', 'plugs', 'net'), CREAM, .62, 3)}); dress(r, 6.55, 9.95, {'f': (('carpet', 'wallC', 'redband'), X('#c9cfae'), .68, 3), 'c': (('ceil', 'wallB'), WHITE, .68, 4), 'l': (('wall', 'net', 'unit', 'black'), CREAM, .68, 4), 'r': (('wall', 'net', 'xbrace', 'plugs'), CREAM, .68, 4)})
    # crystal furnaces on one side, the greenhouse on the other
    for i, (x, v, f) in enumerate(((2.4, .15, 'drum'), (3.3, -.25, 'fan'), (4.6, .2, 'drum'))): c = r.pt('l', x, v, .22); r.cyl(c - (.36, 0, 0), c + (.36, 0, 0), .2, 'metal', f, seg=20, tint=X('#cfd2d0')); [r.cyl(c + (s, 0, 0), c + (s + .05, 0, 0), .225, 'dark', 'dark', seg=20) for s in (-.3, .24)]; r.cable([c + (0, .2, 0), c + (.1, .4, .05), c + (.4, .45, -.05)], .016, X('#d2783a')); r.on('l', x, v + (.42 if v < .1 else -.45), (.6, .3, .2), 'deskC', 'metal')
    r.on('r', 7.6, .05, (1.0, .72, .4), 'plants', 'metal', tint=(1, 1, 1)); r.box(r.pt('r', 7.6, .5, .28), (1.04, .1, .5), 'unit', 'metal', n=(0, 0, -1), back=True); r.tube_lamp('r', 7.6, .43, .9, c=r.pt('r', 7.6, .435, .52), n=(0, -1, .5), tint=X('#ffe6f2')); r.on('r', 7.6, -.5, (1.0, .3, .3), 'deskB', 'metal')
    r.on('l', 7.6, .1, (.9, .8, .3), 'deskA', 'black'); r.on('l', 8.9, 0, (.8, 1.1, .4), 'xbrace', 'metal', tint=CREAM); r.on('r', 9.2, .0, (.8, .9, .34), 'unit', 'metal'); r.on('l', 6.9, .5, (.5, .3, .012), 'flagru', lift=.13)
    litter(r, 1.8, 5.2, 8, 4, seed=3); litter(r, 6.7, 9.8, 9, 3, seed=9); loops(r, 10, 2, 5); loops(r, 8, 6.8, 9.6); lamps(r, (2.2, 3.3, 4.8), (-.3,), False); lamps(r, (7.0, 8.2, 9.4), (-.3, .3)); r.hose([(0, .28, .14), (.6, .3, .2), (1.5, .72, .45), (3, .82, .5), (5.2, .82, .5), (6.5, 1.02, .65), (8.4, 1.0, .75), (9.8, .7, .5), (10.4, .28, .2), (11.2, .25, .18)], .09); return r

def priroda():
    L = 9.7; r = side('priroda', L, 41, fgb(L), (4.35, 5.35, 8.1, 9.2), 0); q = r.rnd
    r.window('f', 3.6, 0, .13, (.62, .48), .28); r.window('f', 6.7, 0, .2, (.69, .56), .5); r.skin(.5, 1.6, corners('wall'), WHITE); r.skin(1.6, 4.35, corners('frame', 'xbrace', 'wallB'), WHITE); r.skin(4.35, 5.35, corners('xbrace', 'wall'), WHITE); r.skin(5.35, 8.1, corners('frame', 'xbrace', 'wallB'), WHITE)
    dress(r, 1.6, 4.35, {'f': (('wallC', 'redband', 'wall'), WHITE, .62, 3), 'c': (('bluegrid', 'bluegrid', 'ceil'), WHITE, .6, 3), 'l': (('xbrace', 'xbrace', 'wallC'), WHITE, .69, 3), 'r': (('xbrace', 'unit', 'plugs', 'wallC'), WHITE, .69, 3)}); dress(r, 5.35, 8.1, {'f': (('wallC', 'wall', 'carpet'), WHITE, .69, 3), 'c': (('bluegrid',), WHITE, .69, 4), 'l': (('xbrace', 'unit', 'plugs'), WHITE, .69, 4), 'r': (('xbrace', 'black', 'unit', 'net'), WHITE, .69, 4)})
    c = r.pt('l', 6.3, .1, .06); n = -WALL['l'][0]; r.cyl(c, c + n * .5, .46, 'dark', 'drum', seg=32); r.cyl(c + n * .18, c + n * .3, .49, 'metal', 'dark', seg=32, tint=X('#5a6066')); r.cable([c + n * .5 + (.2, .2, 0), c + n * .7 + (.5, .1, 0), c + n * .5 + (.8, -.3, 0), c + n * .1 + (.85, -.5, 0)], .02, X('#2b2e31'))  # the big black instrument
    r.on('r', 2.4, .05, (.85, .8, .28), 'deskC', 'metal'); r.on('l', 2.3, .1, (.8, .9, .3), 'wallC', 'metal', tint=X('#cdd8e2')); r.on('r', 6.0, .1, (.9, .8, .3), 'deskA', 'black'); r.on('r', 7.2, -.1, (.8, .9, .34), 'deskB', 'metal'); r.on('l', 7.5, .0, (.7, .8, .3), 'unit', 'black'); r.laptop(r.pt('r', 5.95, -.45, .42), (0, .5, -1), (0, 1, .5)); r.on('r', 3.4, .3, (.5, .3, .012), 'flagus', lift=.12); r.on('l', 3.4, .32, (.5, .3, .012), 'flagru', lift=.12)
    litter(r, 1.8, 4.2, 4, 3, seed=1); litter(r, 5.5, 8.0, 5, 3, seed=4); loops(r, 6, 2, 4); loops(r, 8, 5.6, 7.8); lamps(r, (1.95, 3.0, 4.1), (.28,), False); lamps(r, (5.8, 6.7, 7.7), (.32, -.32)); [r.rail(w, 1.9, 3.1, -.45, YEL, base=.1) for w in 'lr']; r.hose([(0, .28, .14), (.6, .3, .2), (1.5, .75, .4), (3, .85, .45), (4.3, .84, .4), (5.4, 1.05, .6), (7.8, 1.0, .7)], .08); return r

ROOMS = core, kvant1, kvant2, kristall, priroda
if __name__ == '__main__': run('mir', S, lambda: [f() for f in ROOMS], lamp=60, ambient=.03, fine=2)
