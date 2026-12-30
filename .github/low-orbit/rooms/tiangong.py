"""Tiangong inside: white cabinets, blue rails and long strips of light. Tianhe has the round lobby, three bunks and the living room; Wentian and Mengtian are labs with an airlock at the far end.
python tiangong.py; see kit.py for the rest."""
from boxy import *
S = Sheet(2048, zoom=1.03); T = S.tile; ID = 'tiangong'
tiles(S, ('电源 2', '储物 7', '仪器', '空气', '接口 5', '照明', '衣物', '茶'))
INK, SEA, LINE = '#22405f', '#2f6fb0', '#b9c0c6'
def cabinet(t, z=.014, col='#f1f3f4'):
    """A white cabinet front in a grey frame"""
    t.base('#8b949b'); t.box(.008, .008, t.w - .016, t.h - .016, 0, z, col, .005, .02)
def tag(t, x, y, words, z=.0145, w=.2, size=.026): t.box(x, y, w, size * 1.9, z, z + .001, SEA, .0003); t.text(x + .014, y + size * .5, size, words, '#ffffff', z=z + .0014)
def lights(t, x, y, z, n=4): [t.disc(x + i * .03, y, .008, z, z + .004, ('#5fe08a|lit', '#5fe08a|lit', '#6db8ff|lit', '#ffc14d|lit')[(i + int(x * 9)) % 4], .001, 10) for i in range(n)]

@T('cab', .9, .6, 330)
def _(t): cabinet(t); t.box(.06, .06, .37, .48, .014, .024, '#fafbfb', .005, .015); t.box(.47, .06, .37, .48, .014, .024, '#fafbfb', .005, .015); [t.box(x, .24, .025, .12, .024, .036, '#4a535b', .004) for x in (.39, .485)]; tag(t, .1, .45, '储物柜 07', .0245); tag(t, .51, .45, '工具', .0245, .12)
@T('cabB', .9, .6, 330)
def _(t): cabinet(t, col='#e4e8ea'); [(t.box(.05, .045 + j * .18, .8, .155, .014, .026, '#f5f7f7', .004, .01), t.box(.36, .105 + j * .18, .18, .024, .026, .04, '#59626a', .004, .008), tag(t, .08, .1 + j * .18, ('食品 A', '食品 B', '衣物')[j], .0265, .15, .022)) for j in range(3)]
@T('cabC', .9, .6, 330)
def _(t): cabinet(t); t.vent(.08, .1, .34, .4, .015, '#39424a'); t.box(.5, .1, .33, .4, .014, .022, '#dfe4e7', .004, .01); t.screen(.53, .3, .27, .17, .022, glow='#1e5f8a', lines=5); t.switches(.53, .13, .27, .13, .022); lights(t, .1, .55, .014)
@T('floorB', .9, .9, 280)
def _(t):  # blue-grey floor covers with loops to put your feet in
    t.base('#59636c'); [t.box(.01 + i * .447, .01 + j * .447, .433, .433, 0, .012, ('#93a3b1', '#8a9baa')[(i + j) % 2], .004, .012) for i in range(2) for j in range(2)]; [t.disc(.05 + i * .8, .05 + j * .8, .014, .012, .016, '#cdd3d7', .002, 14) for i in range(2) for j in range(2)]
    [t.wire([(.55, y, .012), (.6, y + .02, .035), (.72, y + .02, .035), (.77, y, .012)], .013, '#2c4a78|cloth', 8) for y in (.2, .28)]
@T('roof', .9, .9, 260)
def _(t): cabinet(t, col='#f6f8f8'); [t.box(.12 + i * .05, .16, .022, .58, .013, .0142, '#aab3b9', .0002, .01) for i in range(6)]; t.box(.5, .12, .3, .3, .014, .02, '#e8ecee', .004, .01); tag(t, .53, .16, '回风口', .0205); t.disc(.65, .64, .1, .014, .03, '#dde2e5', .008); t.disc(.65, .64, .07, .03, .034, '#59626a', .003)
def rack(name, look):
    @T(name, .96, 1.76, 300)
    def _(t):
        cabinet(t, .012, '#dde2e5'); [t.box(x, .03, .035, 1.7, .012, .022, '#c3cad0', .003) for x in (.02, .905)]; [t.disc(x, .08 + i * .2, .008, .022, .026, '#7c868e', .001, 10) for x in (.0375, .9225) for i in range(9)]; look(t)
def drawer(t, y, h, words, x=.07, w=.82, col='#f7f8f8'): t.box(x, y, w, h, .012, .03, col, .005, .012); tag(t, x + .03, y + h - .075, words, .0305, min(.34, w - .06)); t.box(x + w / 2 - .1, y + .025, .2, .025, .03, .046, '#4a535b', .004, .008)
def glove(t):
    t.box(.07, .95, .82, .72, .012, .05, '#eef1f2', .012, .03); t.box(.14, 1.2, .68, .4, .05, .056, '#39424a', .003, .02); t.box(.16, 1.22, .64, .36, .056, .058, '#bfe6ff|lit', .001, .015); t.box(.3, 1.24, .14, .2, .058, .064, '#4f7f5a', .003); t.box(.52, 1.24, .1, .13, .058, .064, '#c9d2d8', .003); [(t.disc(x, 1.07, .095, .05, .072, '#c3cad0', .01, 32), t.disc(x, 1.07, .074, .072, .074, '#1f262c', .001, 32), t.disc(x, 1.07, .05, .074, .1, '#31404d|cloth', .02, 20)) for x in (.29, .67)]
    drawer(t, .08, .26, '生物样品'); drawer(t, .37, .26, '手套箱 控制'); t.box(.07, .66, .82, .26, .012, .03, '#e9edef', .005, .01); t.screen(.11, .69, .3, .2, .03, glow='#17607c', lines=6); t.switches(.46, .7, .38, .17, .03)
def grow(t):
    drawer(t, .08, .25, '营养液'); drawer(t, .36, .25, '种子')
    for j in range(2):  # lettuce under pink light
        y = .68 + j * .5; t.box(.07, y, .82, .45, .012, .03, '#eef1f2', .006, .02); t.box(.13, y + .06, .7, .33, .03, .032, '#e9a8dc|lit', .001, .015); t.box(.13, y + .06, .7, .06, .032, .05, '#5a4a3e', .004); [t.disc(.19 + i * .083, y + .17 + t.r.uniform(-.03, .04), t.r.uniform(.03, .055), .034 + i * .0006, .05 + i * .002, t.r.choice(('#4f9a3c', '#6bb44b', '#3f8437')), .012, 9) for i in range(8)]
    tag(t, .1, 1.67, '植物栽培', .0125, .3, .024)
def fluid(t):
    t.box(.07, 1.02, .82, .65, .012, .034, '#f3f5f6', .006, .02); t.disc(.33, 1.36, .19, .034, .06, 'steel', .008, 40); t.disc(.33, 1.36, .14, .06, .062, '#0f2438', .001, 40); t.disc(.33, 1.36, .07, .062, .066, '#6cc7ff|lit', .003, 24); [t.disc(.33 + .165 * math.cos(i * .785), 1.36 + .165 * math.sin(i * .785), .012, .06, .068, '#6c757c', .002, 8) for i in range(8)]; t.screen(.58, 1.3, .27, .27, .034, glow='#1b4f86', lines=7); t.switches(.58, 1.08, .27, .18, .034); tag(t, .1, 1.08, '流体物理', .0345, .26)
    drawer(t, .08, .28, '两相系统'); t.box(.07, .39, .82, .6, .012, .03, '#e6eaec', .005, .01); [t.wire([(.14 + i * .1, .48, .03), (.14 + i * .1, .56, .07), (.2 + i * .1, .74, .08), (.2 + i * .09, .9, .03)], .012, ('#2f6fb0', '#e8ebec', '#c94a3a', '#e8ebec', '#e0b23c', '#2f6fb0', '#39424a')[i], 8) for i in range(7)]; [t.disc(.14 + i * .1, .48, .022, .03, .045, 'steel', .003, 14) for i in range(7)]
def furnace(t):
    t.box(.07, .98, .82, .69, .012, .034, '#e9edef', .006, .02); t.disc(.48, 1.33, .27, .034, .07, '#aab3b9', .012, 44); t.disc(.48, 1.33, .19, .07, .09, 'steel', .008, 40); t.disc(.48, 1.33, .07, .09, .092, '#ffb35c|lit', .001, 24); [t.latch(.48 + .23 * math.cos(a), 1.33 + .23 * math.sin(a), .07, .07, .05) for a in (.5, 2.6, 3.8, 5.6)]; tag(t, .1, 1.03, '高温材料炉', .0345, .28)
    drawer(t, .08, .26, '样品盒 3'); drawer(t, .37, .26, '样品盒 4'); t.vent(.12, .69, .36, .24, .013, '#39424a'); t.switches(.54, .7, .32, .22, .013)
def store(t): [drawer(t, .07 + j * .335, .31, ('服装 1', '食品 12', '饮用水', '维修工具', '医疗用品')[j]) for j in range(5)]
def power(t):
    for j in range(4): t.box(.07, .07 + j * .42, .82, .39, .012, .03, ('#f5f7f7', '#d5dbdf')[j % 2], .005, .01); tag(t, .1, .39 + j * .42, ('配电', '热控', '通信', '数据处理')[j], .0305, .2); lights(t, .72, .42 + j * .42, .03, 5); (t.vent(.12, .11 + j * .42, .5, .23, .031, '#39424a'), t.switches(.67, .12 + j * .42, .18, .2, .03)) if j % 2 else (t.screen(.12, .11 + j * .42, .34, .24, .03, glow='#1e6a5a', lines=6), [t.disc(.55 + i * .1, .2 + j * .42, .032, .03, .05, 'steel', .004, 18) for i in range(3)])
for n, f in (('glove', glove), ('grow', grow), ('fluid', fluid), ('furnace', furnace), ('store', store), ('power', power)): rack(n, f)
@T('bunk', .8, 1.6, 270)
def _(t):  # a bunk's folding door, with a paper blessing on it
    t.base('#7d868d'); [t.box(.01 + i * .197, .01, .189, 1.58, 0, .012 + .006 * (i % 2), '#e9e2d2', .006, .01) for i in range(4)]; t.poly([(.4, 1.0), (.55, 1.15), (.4, 1.3), (.25, 1.15)], .02, .0215, '#c8261d', .0005); t.text(.325, 1.105, .11, '福', '#f0c04a', z=.022); t.box(.7, .7, .03, .16, .018, .035, '#59626a', .004)
@T('flag', .9, .6, 300)
def _(t):
    t.field(lambda x, y: .006 * math.sin(x * 9 + y * 3) + .003 * noise(x * 7, y * 7), '#de2910|cloth', 40, 30); star = lambda x, y, q, a: t.poly([(x + (q if i % 2 == 0 else q * .382) * math.cos(a + i * math.pi / 5), y + (q if i % 2 == 0 else q * .382) * math.sin(a + i * math.pi / 5)) for i in range(10)], .012, .0135, '#ffde00|cloth', .0002)
    star(.15, .45, .09, math.pi / 2); [star(.03 * i, .03 * j, .03, math.atan2(15 - j, 5 - i)) for i, j in ((10, 18), (12, 16), (12, 13), (10, 11))]
@T('banner', 1.8, .3, 300)
def _(t): t.field(lambda x, y: .003 * math.sin(x * 11) + .002 * noise(x * 8, y * 8), '#c8261d|cloth', 60, 12); t.text(.12, .08, .16, '中国空间站', '#ffe08a', z=.008); t.text(1.12, .1, .09, 'TIANGONG', '#ffe08a', z=.008)
@T('kitchen', 1.2, .7, 330)
def _(t):  # oven, fridge and water
    cabinet(t); t.box(.05, .08, .46, .5, .014, .04, '#c9d0d4', .008, .02); t.box(.08, .12, .3, .4, .04, .044, '#20272d', .003, .02); t.box(.1, .15, .26, .33, .044, .0445, '#e0a45a|lit', .0002, .01); t.switches(.4, .14, .09, .3, .04); t.box(.56, .08, .3, .54, .014, .035, '#f7f8f8', .008, .02); t.box(.82, .25, .02, .2, .035, .055, '#59626a', .004); tag(t, .59, .52, '冰箱', .0355, .11); t.box(.9, .08, .25, .54, .014, .03, '#dfe5e8', .006, .02); [t.disc(.97 + i * .11, .42, .028, .03, .07, c, .006, 18) for i, c in enumerate(('#c8453a', '#2f6fb0'))]; tag(t, .93, .52, '热水 冷水', .0305, .18, .02); t.box(.95, .12, .15, .16, .03, .032, '#39424a', .001, .01)
@T('hatchW', .9, .9, 280)
def _(t): t.base('#d3d9dc'); t.disc(.45, .45, .44, 0, .02, '#eceff0', .008, 48); t.ring(.45, .45, .36, .4, .02, .034, '#b9c1c7', 48); t.disc(.45, .45, .13, .02, .05, '#c3cad0', .01, 32); t.wire([(.45 + .1 * math.cos(a), .45 + .1 * math.sin(a), .06) for a in np.linspace(0, 6.283, 25)], .012, SEA, 8); [t.box(.45 + .25 * math.cos(a) - .04, .45 + .25 * math.sin(a) - .02, .08, .04, .02, .04, '#7c868e', .004) for a in np.linspace(0, 5.2, 6)]; t.text(.3, .74, .05, '舱门', INK, z=.021)
@T('endW', 1.6, 1.6, 210)
def _(t): cabinet(t, col='#eaedef'); [t.box(x, y, .3, .36, .014, .026, '#f7f8f8', .005, .015) for x in (.05, 1.25) for y in (.08, .6, 1.12)]; [tag(t, x + .03, y + .27, w, .0265, .2) for (x, y), w in zip([(a, b) for a in (.05, 1.25) for b in (.08, .6, 1.12)], ('电缆 1', '灭火器', '氧气', '电缆 2', '应急', '扩音器'))]; t.screen(.62, 1.3, .36, .2, .014, glow='#1e5f8a'); t.switches(.62, .08, .36, .14, .014)
@T('padW', .6, .6, 260)
def _(t): t.field(lambda x, y: .02 * (abs(math.sin(x * math.pi / .15) * math.sin(y * math.pi / .15)) ** .5) + .002 * noise(x * 30, y * 30), '#eceff0|cloth', 80, 80)
S.tiles = [t for t in S.tiles if t[0] not in ('wallB', 'wallC', 'plugs', 'unit', 'net', 'books', 'bulk', 'carpet', 'wood', 'ceil', 'hatch', 'fan')]  # only the other stations use these

BLU, SNOW, GREY, RED2, NAVY, LAMP = X('#3f7fc4'), X('#ffffff'), X('#cfd6da'), X('#c8352a'), X('#2c4a78'), X('#f4f8ff')
def strips(r, x0, x1, step=1.15):
    """The long strips of light where the ceiling meets the walls"""
    n = max(1, round((x1 - x0) / step)); L = (x1 - x0) / n
    for i in range(n):
        x = x0 + L * (i + .5); hw, hh, ch = r.at(x)
        for s in (-1, 1): m = unit((0, -1, -s)); r.tube_lamp('c', x, 0, L * .93, c=W3((x, hh - ch / 2, s * (hw - ch / 2))) + m * .04, n=m, tint=LAMP)
def shell(r, x0, x1, back='frame'): r.skin(x0, x1, lambda k: 'padW' if k % 2 else back, lambda k: GREY if k in (1, 7) else SNOW)
def floors(r, x0, x1): e = lambda i: r.at(x0)[i] - r.at(x0)[2]; r.panels('f', x0, x1, np.linspace(-e(0), e(0), 4), .72, lambda i, j: ('floorB', SNOW), deep=.02); r.panels('c', x0, x1, np.linspace(-e(0), e(0), 3), .85, lambda i, j: (('roof', 'roof', 'cabC')[(i * 2 + j) % 3], SNOW), deep=.03)
def racks(r, w, x0, x1, kinds):
    """Cabinets as tall as the wall, side by side, with a blue rail between"""
    hh, ch = r.at(x0)[1:]; e = hh - ch; n = len(kinds); d = (x1 - x0) / n
    for i, k in enumerate(kinds):
        x = x0 + d * (i + .5)
        if k and not r.near(w, x, 0, d / 2 - .02): r.on(w, x, 0, (d - .015, e * 2, .08), k, 'edge')
        elif k: r.panels(w, x - d / 2, x + d / 2, np.linspace(-e, e, 4), d, lambda a, b: (('cab', 'cabB', 'cabC')[(b + i) % 3], SNOW), deep=.08)
        if i: r.tube([r.pt(w, x - d / 2, v, q) for v, q in ((-e * .7, .08), (-e * .66, .15), (e * .66, .15), (e * .7, .08))], .015, 'plain', BLU, seg=6)
def small(r, w, x0, x1, n=3, cell=.6):
    e = r.at(x0)[1] - r.at(x0)[2]; r.panels(w, x0, x1, np.linspace(-e, e, n + 1), cell, lambda i, j: (r.rnd.choice(('cab', 'cabB', 'cab', 'cabC')), SNOW), deep=.05)
def screen(r, w, x, v, size=(.5, .34), tile='laptop', turn=0): r.on(w, x, v, (*size, .03), tile, 'dark', lift=.2, turn=turn); r.tube([r.pt(w, x, v, .2), r.pt(w, x + .06, v - .1, .12), r.pt(w, x, v - .22, .05)], .014, 'metal', seg=6, smooth=3)
def feet(r, *P): [r.rail('f', x - .28, x + .28, z, BLU, h=.05, base=.02) for x, z in P]
def tidy(r, x0, x1, n=4, seed=0):
    """Bags strapped in neat rows, and a few cables: this station is still tidy"""
    q = r.rnd; e = r.at(x0)[1] - r.at(x0)[2]
    for k in range(n):
        for _ in range(30):
            w = q.choice('lr'); x, v = q.uniform(x0 + .3, x1 - .3), q.choice((-.72, .74)) * e
            if not r.near(w, x, v, .15): break
        else: continue
        r.bag(w, x, v, (q.uniform(.32, .48), .3, q.uniform(.14, .2)), 'cloth', q.choice((SNOW, SNOW, X('#8fb2d6'), X('#dfe5e8'))), lift=.09, seed=seed + k)
    for w, v in (('l', .55), ('r', -.5)): r.mess(w, x0 + .1, x1 - .1, e * v, 3, [X('#f2f4f5'), X('#4f86c0'), X('#dfe4e7')], .06, lift=.12) if not any(o[0] == w and o[1] < x1 and o[2] > x0 for o in r.panes) else None

def core():
    r = Boxy('core', S, lambda x: 1.36 if x < 2.7 else np.interp(x, (2.7, 3, 8.6, 9.6, 15, 15.6, 16.6), (1.2, 1.4, 1.4, 2.1, 2.1, 1.6, .9)) - .03, 5); c0 = W3((1.4, 0, 0)); k = math.sqrt(1.15 ** 2 - .16)
    # the lobby: ways out to both labs, to the crew ship at the front, and up to space
    r.ballroom(c0, 1.15, [(1, 0, 0), (0, 0, 1), (0, 0, -1)], 'padW', SNOW)
    for d in ((0, 0, 1), (0, 0, -1)): d = W3(d, float); r.cyl(c0 + d * 1.27, c0 + d * (k - .01), .4, 'metal', seg=28, caps=False, lm=20)
    for d, u in (((-1, 0, 0), (0, 1, 0)), ((0, -1, 0), (1, 0, 0)), ((0, 1, 0), (1, 0, 0))): d = W3(d, float); r.lid(c0 + d * (k + .02), -d, .42, 'hatchW', SNOW, up=u)
    for a in (45, 135, 225, 315): p = c0 + W3((.1, math.cos(math.radians(a)), math.sin(math.radians(a)))) * 1.06; r.tube_lamp('c', 1.4, 0, .4, n=unit(c0 - p), c=p, tint=LAMP)
    for a in (45, 135, 225, 315): m = W3((-.45, math.cos(math.radians(a)) * .75, math.sin(math.radians(a)) * .75)); m = unit(m); u = unit(np.cross(m, AX)); p = c0 + m * 1.08; r.tube([p + m * .06 - u * .22, p - u * .2, p + u * .2, p + m * .06 + u * .22], .016, 'plain', BLU, seg=6)
    for s in (-1, 1): r.hose([(2.8, .2, s * .24), (2.2, .2, s * .32), (1.85, .15, s * .62), (1.55, .1, s * 1.25)], .06, SNOW)
    r.neck(2.4, 2.98, .42, 'metal', hoops=1)
    # the narrow part: three bunks, each with its own window, and the washroom
    na, wi = (.8, 1.04, .25), (1.48, 1.28, .4); r.section(2.95, 8.5, na); r.section(8.5, 9.65, na, wi); r.section(9.65, 14.95, wi); r.end(2.95, 1, .42, 'endW', SNOW); BK = (('l', 4.0, X('#dbe6f2')), ('r', 4.0, X('#eee4d2')), ('l', 6.3, X('#dfeadd')))
    for w, x, col in BK: r.window(w, x + .95, .26, .095, (.62, .5), .02, tile='rim', lift=-.26)
    cut = {w: sorted((x, x + 1.4) for o, x, _ in BK if o == w) for w in 'lr'}; r.skin(2.95, 8.5, lambda k: 'padW' if k % 2 else 'frame', lambda k: GREY if k in (1, 7) else SNOW, sides=(0, 1, 3, 4, 5, 7))
    for w in 'lr':
        x = 2.97
        for a, b in cut[w] + [(8.5, 8.5)]:
            if a - x > .1: r.panels(w, x, a - .01, np.linspace(-.79, .79, 4), .6, lambda i, j: (r.rnd.choice(('cab', 'cabB', 'cabC')), SNOW), deep=.04)
            x = b + .01
    for i, (w, x, col) in enumerate(BK):
        r.niche(w, x, x + 1.4, -.79, .79, .27, 'padW', col, faces='flr'); r.on(w, x + .32, 0, (.64, 1.58, .01), 'padW', tint=col, lift=-.27); r.on(w, x + .95, -.39, (.62, .8, .01), 'padW', tint=col, lift=-.27); r.on(w, x + .95, .65, (.62, .28, .01), 'padW', tint=col, lift=-.27); r.on(w, x + 1.33, 0, (.14, 1.58, .01), 'padW', tint=col, lift=-.27)
        r.bag(w, x + .35, -.08, (.5, 1.36, .2), 'strapped', (X('#7f9cc4'), X('#b98a86'), X('#8fae94'))[i], lift=-.25, seed=i + 2); r.bag(w, x + .35, .6, (.36, .24, .1), 'cloth', SNOW, lift=-.1, seed=i); r.on(w, x + .95, -.25, (.34, .24, .02), 'photo', 'dark', lift=-.25); r.on(w, x + .92, -.55, (.3, .2, .03), 'laptop', 'dark', lift=-.24); r.tube_lamp(w, x + .95, .68, .36, lift=-.24, tint=WARM)
        r.on(w, x + 1.32, 0, (.15, 1.56, .05), 'bunk', 'edge', lift=.0, sub=(0, 0, .22, 1))  # the door, folded back
        r.on(w, x + 1.26, 0, (.05, 1.58, .01), 'plain', tint=col, lift=-.283)  # behind the join in the back wall
        for at in (x - .005, x + 1.405): r.on(w, at, 0, (.06, 1.6, .055), 'plain', tint=SNOW)  # posts, over the joins beside the bunk
    r.on('r', 6.55, -.0, (.8, 1.58, .05), 'bunk', 'edge', lift=.05); r.on('r', 7.6, .35, (.7, .5, .12), 'cabC', 'edge', lift=.04); r.cyl(r.pt('r', 7.6, -.62, .2), r.pt('r', 7.6, -.3, .2), .17, 'metal', 'hatchW', seg=18, tint=SNOW); r.hose([r.pt('r', 7.75, -.35, .2), r.pt('r', 7.9, -.1, .22), r.pt('r', 7.7, .1, .16)], .035, X('#dfe5e8'))
    for w in 'lr': r.on(w, 8.47, 0, (.06, 1.6, .055), 'plain', tint=SNOW)
    shell(r, 8.5, 9.65); floors(r, 2.97, 8.48); strips(r, 3.0, 8.45); r.rail('c', 3.3, 8.2, 0, BLU); [r.rail(w, 8.55, 9.55, .2, BLU, base=.02) for w in 'lr']
    # the living room: the desk with the screens, the kitchen and its table, the bicycle and treadmill
    r.window('f', 11.2, 0, .18, (.86, .6), .52); r.window('l', 13.5, .25, .13, (.66, .54), .5); r.window('r', 13.5, .25, .13, (.66, .54), .5); shell(r, 9.65, 14.95); r.end(14.95, -1, .42, 'endW', SNOW); r.neck(14.93, 16.58, .42, 'metal', hoops=3)
    floors(r, 9.67, 14.93); strips(r, 9.7, 14.9); racks(r, 'l', 9.67, 14.93, ('power', 'store', None, 'store', 'power')); small(r, 'l', 11.79, 12.81); racks(r, 'r', 9.67, 14.93, ('store', 'power', None, 'store', 'store'))
    small(r, 'r', 11.79, 12.81, 1, 1.1); r.on('r', 12.3, .28, (1.0, .6, .2), 'kitchen', 'edge'); r.on('r', 12.3, -.35, (1.0, .56, .14), 'cabB', 'edge')
    r.box((12.35, -.42, .72), (.9, .62, .04), 'cloth', 'metal', X('#eef1f2'), n=(0, 1, 0), up=(1, 0, 0), back=True); [r.tube([(12.35 + s * .36, -.44, .6), (12.35 + s * .36, -1.22, .7)], .018, 'metal', seg=6) for s in (-1, 1)]; [r.cyl((12.1 + i * .22, -.4, .62 + .1 * (i % 2)), (12.1 + i * .22, -.29, .62 + .1 * (i % 2)), .035, 'plain', 'plain', seg=12, tint=t) for i, t in enumerate((RED2, SNOW, X('#4f9a5a')))]
    for i, x in enumerate((9.95, 10.5, 11.05)): screen(r, 'l', x, .28 if i != 1 else .34, (.48, .32), ('laptop', 'deskC', 'laptop')[i])
    r.box((10.5, -.28, -1.14), (1.5, .4, .05), 'deskC', 'metal', n=unit((0, .9, .45)), up=(0, .45, -.9), back=True); r.on('l', 12.3, .4, (.92, .62, .02), 'flag', 'cloth', lift=.08); r.on('l', 12.3, -.35, (.9, .5, .04), 'photo', 'edge', lift=.08); r.on('r', 10.75, .6, (1.5, .26, .02), 'banner', 'cloth', lift=.1)
    for s in (-1, 1): p = r.pt('l', 12.3 + s * .58, .52, .12); r.ball(p, .05, 'plain', RED2, 8); r.tube([p, p - (0, .3, 0)], .012, 'plain', RED2, seg=5); r.ball(p - (0, .12, 0), .03, 'plain', X('#e8b63c'), 6)  # knots for luck
    r.on('f', 14.2, .3, (1.1, .5, .07), 'tread', 'metal', lift=.03); [r.tube([(14.75, -1.2, .3 + s * .27), (14.75, -.35, .3 + s * .27), (14.62, -.28, .3 + s * .15), (14.62, -.28, .3)], .02, 'metal', seg=8, smooth=3) for s in (-1, 1)]
    b = W3((12.35, -.85, -.95)); r.box(b, (.4, .42, .28), 'black', 'black', n=(0, 0, 1), back=True); r.tube([b, b + (0, .42, 0)], .03, 'metal', seg=8); r.soft(b + (0, .45, 0), (.26, .1, .22), 'rubber', wob=0); r.tube([b + (.2, 0, 0), b + (.4, .5, 0), b + (.34, .58, 0)], .022, 'metal', seg=8); r.tube([b + (.34, .58, -.2), b + (.34, .58, .2)], .018, 'rubber', seg=6); [r.box(b + (.1 * z, -.08 * z, .2 * z), (.12, .04, .1), 'rubber', back=True) for z in (-1, 1)]
    feet(r, (10.4, -.55), (12.3, .3)); [r.rail('c', x, x + 1.4, z, BLU) for x in (9.9, 11.6, 13.3) for z in (-.45, .45)]; tidy(r, 13.9, 14.9, 3, 3); r.mess('l', 9.8, 11.7, -.62, 4, [X('#f2f4f5'), X('#4f86c0')], .06, lift=.12); return r

def lab(id, seed, kinds, extra):
    r = Boxy(id, S, lambda x: np.interp(x, (0, .4, 3.2, 4, 12, 12.6, 15.4, 15.8, 17.9), (.8, 1.35, 1.35, 2.1, 2.1, 1.5, 1.5, 1.3, .7)) - .03, seed); na, wi, air = (1.02, 1.0, .3), (1.48, 1.28, .4), (1.12, 1.08, .32)
    r.neck(-.06, .5, .4, 'metal', hoops=1); r.section(.48, 3.15, na); r.section(3.15, 4.1, na, wi); r.section(4.1, 11.9, wi); r.section(12.6, 15.3, air); r.end(.48, 1, .4, 'endW', SNOW); r.end(11.9, -1, .5, 'endW', SNOW); r.neck(11.88, 12.62, .5, 'metal', hoops=1); r.end(12.6, 1, .5, 'endW', SNOW)
    extra(r); [shell(r, a, b) for a, b in ((.48, 3.15), (3.15, 4.1), (4.1, 11.9), (12.6, 15.3))]; floors(r, .5, 3.13); floors(r, 4.12, 11.88); floors(r, 12.62, 15.28); strips(r, .55, 3.1); strips(r, 4.15, 11.85); strips(r, 12.7, 15.2)
    small(r, 'l', .5, 3.13); small(r, 'r', .5, 3.13); [racks(r, w, 4.12, 11.88, kinds[w]) for w in 'lr']; r.rail('c', .7, 3, 0, BLU); [r.rail('c', x, x + 1.5, z, BLU) for x in (4.4, 6.4, 8.4, 10.2) for z in (-.45, .45)]; [r.rail(w, 3.2, 4.05, .1, BLU, base=.02) for w in 'lr']
    r.end(15.3, -1, .5 if id == 'wentian' else .7, 'endW', SNOW); r.lid((15.34, 0, 0), (-1, 0, 0), .52 if id == 'wentian' else .72, 'hatchW', SNOW); r.lid((12.75, .1, -.62), unit((.15, 0, 1)), .5, 'hatchW', SNOW)
    return r
def wentian():
    def extra(r): r.window('f', 6.05, 0, .16, (.8, .56), .5); r.window('f', 9.6, 0, .14, (.76, .54), .5); r.window('l', 1.8, .15, .1, (.6, .5), .2); r.window('r', 1.8, .15, .1, (.6, .5), .2)
    r = lab('wentian', 25, {'l': ('store', 'grow', 'glove', 'power', 'store', 'grow', 'power', 'store'), 'r': ('power', 'store', 'glove', 'fluid', 'power', 'store', 'glove', 'store')}, extra)
    screen(r, 'r', 6.55, .3); screen(r, 'l', 8.0, .2); screen(r, 'r', 9.2, .25); feet(r, (6.5, .5), (6.5, -.55), (9.3, .5)); tidy(r, 4.3, 11.8, 7, 4); r.on('l', 11.35, .3, (.8, .5, .02), 'flag', 'cloth', lift=.1)
    suit(r, r.pt('r', 13.55, .02, .3), (0, 0, -1), RED2); suit(r, r.pt('l', 14.3, .02, .3), (0, 0, 1), X('#2f6fb0'))  # the two spacewalk suits, one with red bands and one with blue
    small(r, 'l', 12.65, 13.7, 3, .5); small(r, 'r', 14.2, 15.25, 3, .5); [r.rail(w, 14.7 if w == 'l' else 12.7, 15.2 if w == 'l' else 13.1, 0, YEL) for w in 'lr']; r.on('l', 13.2, .1, (.5, .6, .12), 'cabC', 'edge', lift=.05); r.hose([r.pt('l', 13.4, -.1, .15), r.pt('l', 13.7, -.5, .3), r.pt('l', 14.1, -.2, .3)], .03, X('#dfe5e8')); return r
def mengtian():
    def extra(r): r.window('f', 6.5, 0, .16, (.8, .56), .5); r.window('c', 2.2, 0, .1, (.6, .5), .2)
    r = lab('mengtian', 28, {'l': ('power', 'fluid', 'furnace', 'power', 'fluid', 'store', 'furnace', 'power'), 'r': ('store', 'furnace', 'power', 'fluid', 'glove', 'power', 'fluid', 'store')}, extra)
    screen(r, 'l', 5.55, .28); screen(r, 'l', 6.95, .28); screen(r, 'r', 7.95, .25); screen(r, 'r', 9.0, .3); feet(r, (5.6, -.55), (8, .5), (10.3, -.5)); tidy(r, 4.3, 11.8, 5, 9); r.mess('r', 4.3, 11.7, .62, 5, [X('#f2f4f5'), X('#4f86c0'), X('#e0b23c')], .08, lift=.12); r.on('r', 4.6, .3, (.8, .5, .02), 'flag', 'cloth', lift=.1)
    # the cargo airlock, with a tray on rails that carries experiments out
    small(r, 'l', 12.65, 15.25, 3, .5); small(r, 'r', 12.65, 15.25, 3, .5); [r.box((14.0, -.72, z), (2.3, .07, .07), 'metal', 'metal', back=True) for z in (-.38, .38)]; r.box((14.2, -.62, 0), (1.1, .84, .07), 'table', 'metal', X('#dfe5e8'), n=(0, 1, 0), up=(0, 0, 1), back=True); r.box((14.2, -.34, 0), (.8, .46, .6), 'fluid', 'cab', n=(-1, 0, 0), back=True, top='cab'); r.box((13.9, .5, 0), (.5, .1, .2), 'cabC', 'edge', n=(0, -1, 0), up=AX, back=True); return r

if __name__ == '__main__': run(ID, S, lambda: [core(), wentian(), mengtian()], lamp=40, ambient=.05, fine=1)
