"""Mir from outside, about 1996 to 1999: sewn white blankets gone cream in the sun, tired solar wings, masts and boxes everywhere. Laid out from NASA's photographs from the Shuttle. See kit.py for how to run it."""
from russian import *
import re, json
S = Sheet(2048); tiles(S); ORG = X('#ef8a2e')
SITE_JS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../low-orbit/js/ancestors.js')
def panes(station, id):
    """The windows of a room, as the page lists them, so the rims outside sit right over them"""
    t = open(SITE_JS).read(); t = t[t.index(f"id: '{station}', "):]; t = t[t.index(f"{{ id: '{id}',"):]; t = t[:t.index('] },')] if '] },' in t else t; m = re.search(r'panes: \[(.*?\})\]', t); return [json.loads(re.sub(r'(\w+):', r'"\1":', q)) for q in re.findall(r'\{[^}]*\}', m[1])]
def windows(r, R, station='mir'):
    P = panes(station, r.id); [porthole(r, R, p['at'], p['dir'], p['r']) for p in P]; return [(p['at'][0], math.degrees(math.atan2(p['at'][2], p['at'][1]))) for p in P]

def core():
    r = Room('core', S); prof = [(2.3, 1.05), (2.9, 1.46), (6.3, 1.46), (7.4, 2.07), (12.4, 2.07), (12.6, 2), (13.1, .95)]; R = across(prof); w = windows(r, R)
    hull(r, [(1.3 + 1.3 * math.cos(t), 1.3 * math.sin(t)) for t in np.linspace(math.pi - .6, .55, 9)], CREAM, step=1.1, seams=False, seed=2); r.cyl((0, 0, 0), (.32, 0, 0), .72, 'ringbolts', 'dock', seg=24, r1=.8)
    for d in ((0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)): c = W3((1.3, 0, 0)); d = W3(d); r.cyl(c + d * 1.1, c + d * 1.3, .82, 'ringbolts', seg=24, caps=False)
    hull(r, prof[:3], CREAM, seed=3); hull(r, prof[2:4], X('#e9e2cc'), seed=4); hull(r, prof[3:], CREAM, seed=5); [band(r, x, 1.46, SILV) for x in (4.1, 5.3)]; [band(r, x, 2.07, SILV) for x in (9.0, 10.7)]
    for k in range(8): a = 22 + k * 45; abs((a % 180) - 90) > 12 and r.shell([(3.1, 1.5), (4.0, 1.5)], a - 15, a + 15, 'radiator', X('#efece0'), 4, False)
    for s in (-1, 1): wing(r, (5, 0, 0), (0, 0, s), 2.4, 12.45, 3.0, n=10); r.tube([(5, 0, s * 1.4), (5, 0, s * 2.0)], .12, 'metal', seg=10)
    wing(r, (5.8, 0, 0), (0, 1, 0), 2.3, 7.7, 2.2, face=(-1, 0, 0), n=7); r.tube([(5.8, 1.4, 0), (5.8, 1.8, 0)], .1, 'metal', seg=10)
    p = (9.4, 4.5, 1); r.tube([(9, 2, .5), p], .05, 'plain', SILV, seg=6); r.tube([(9.8, 2.05, .2), (9.3, 3.6, .8)], .03, 'plain', SILV, seg=5); dish(r, p, (.2, 1, .2), .7, X('#f2f0e6')); r.box((9.35, 4.2, .92), (.4, .4, .3), 'box', 'plain')
    bits(r, 3, 6.2, R, 46, 5, w + [(5, 90), (5, 270), (5.8, 0)]); bits(r, 7.6, 12.3, R, 110, 6, w); rails(r, 7.6, 12.2, 2.07, (25, 65, 115, 155, 205, 245, 295, 335)); rails(r, 3.0, 4.6, 1.46, (45, 135, 225, 315)); [thrusters(r, 11.9, a, 2.07, 1.2) for a in (45, 135, 225, 315)]
    q = pol(7.7, 330, 2.1); r.box(q, (.5, .5, .4), 'box', 'plain', X('#d8c27a'), n=rad(330), up=tan(330)); r.tube([q + (0, .25, 0), (10.2, 2.9, -1.9), (12.9, 2.75, -1.75)], .055, 'plain', X('#e3d9a8'), seg=6); [r.tube([(x, 2.55 + .06 * (x - 7), -1.6 - .05 * (x - 8)), (x, 2.0, -1.1)], .02, 'plain', SILV, seg=4) for x in (9, 11.6)]  # the cargo boom, folded along the hull
    for a in (90, 270): r.tube([pol(12.0, a, 2.1), pol(12.8, a, 2.9)], .025, 'plain', SILV, seg=4); r.box(pol(12.85, a, 2.95), (.36, .36, .08), 'box', 'plain', n=unit(AX + rad(a) * .3), up=tan(a))
    return r
def kvant1():
    r = Room('kvant1', S); prof = [(0, .8), (.4, 1.4), (.9, 2.07), (4.6, 2.07), (5, 1.4), (5.8, .85)]; R = across(prof); w = windows(r, R); hull(r, prof, CREAM, seed=11); band(r, 2.7, 2.07, SILV); r.cyl((5.78, 0, 0), (5.86, 0, 0), .7, 'ringbolts', 'dock', seg=24)
    for k in range(5): a = 40 + k * 62; c = pol(4.75, a, 1.45); r.cyl(c, c + AX * .62, .3, 'foil', seg=18, caps=False, tint=X('#e9e0c0')); r.disc(c + AX * .6, AX, .29, 'port', seg=18); r.tube([c + AX * .62 + rad(a) * .3, c + AX * .9 + rad(a) * .5], .02, 'plain', SILV, seg=4)  # X-ray telescopes looking past the end
    lattice(r, (3, 2, 0), (3, 7.5, 0), .5, 11); r.box((3, 7.8, 0), (.9, .6, .8), 'box', 'plate', X('#e3dcc4'), back=True); [r.cyl(W3((3, 7.8, 0)) + d * .42, W3((3, 7.8, 0)) + d * .7, .05, 'bell', seg=8, r1=.12) for d in (W3((0, 0, 1)), W3((0, 0, -1)), W3((1, 0, 0)))]; r.box((3, 2.1, 0), (.8, .8, .3), 'plate', 'plain', n=(0, 1, 0), up=AX)  # the girder with a thruster at its tip
    wing(r, (1.6, 0, 0), (0, 1, 0), 2.6, 6.4, 2, face=(-1, 0, 0), n=6); wing(r, (1.6, 0, 0), (0, -1, 0), 2.6, 6.4, 2, face=(-1, 0, 0), n=6)
    bits(r, 1, 4.5, R, 90, 12, w + [(3, 0), (1.6, 0), (1.6, 180)]); rails(r, 1.0, 4.5, 2.07, (30, 70, 110, 150, 210, 250, 290, 330)); return r
def lab(id, L, seed, tint=CREAM, n=60, end=True):
    """The long pointed modules: Kvant-2, Kristall, Spektr and Priroda"""
    r = Room(id, S); prof = [(0, .75), (.4, 1.2), (1.6, 1.45), (L * .46, 1.45), (L * .54, 2.1), (L * .84, 2.1), (L * .92, 1.5), (L, .9)]; R = across(prof); w = windows(r, R) if id != 'spektr' else []; hull(r, prof, tint, seed=seed); band(r, L * .3, 1.45, SILV); band(r, L * .69, 2.1, SILV); w += [(L * .62, 90), (L * .62, 270)]
    bits(r, 1.8, L * .44, R, n // 2, seed + 1, w); bits(r, L * .56, L * .83, R, n, seed + 2, w); rails(r, L * .56, L * .83, 2.1, (20, 60, 120, 160, 200, 240, 300, 340)); rails(r, 1.8, L * .43, 1.45, (45, 135, 225, 315))
    for a in (30, 150, 210, 330): r.cyl(pol(L * .3 - .9, a, 1.62), pol(L * .3 + .9, a, 1.62), .2, 'metal', 'metal', seg=12, tint=X('#d9d4c0'))  # fuel tanks from its days as a tug
    if end: r.cyl((L, 0, 0), (L + .08, 0, 0), .75, 'ringbolts', 'dock', seg=24)
    return r, R
def kvant2():
    r, R = lab('kvant2', 12.2, 21, end=False); [wing(r, (12.2 * .62, 0, 0), (0, 0, s), 2.7, 9.3, 2.4, face=(1, 0, 0), n=8) for s in (-1, 1)]; r.cyl((12.1, 0, 0), (12.32, 0, 0), .85, 'ringbolts', 'plate', seg=28, tint=X('#e6e2d2')); [r.tube([(12.25, 1.02 * math.cos(t), 1.02 * math.sin(t)) for t in np.linspace(a, a + 1.2, 8)], .02, 'plain', YEL, seg=5) for a in (.2, 2.3, 4.4)]; r.tube([(12.34, -.3, 0), (12.42, -.3, 0), (12.42, .3, 0), (12.34, .3, 0)], .025, 'plain', YEL, seg=5)
    p = W3((10.6, 1.9, .9)); r.tube([pol(10.2, 25, 1.9), p + (.3, .6, 0)], .04, 'plain', SILV, seg=5); r.box(p + (.5, .8, 0), (.7, .5, .5), 'box', 'plain', X('#dccf9c')); r.cyl(p + (.6, .8, .25), p + (.6, .8, .5), .14, 'metal', 'port', seg=12); return r
def kristall():
    r, R = lab('kristall', 11.9, 31, X('#efe9d6')); r.cyl((11.7, 0, 0), (12.2, 0, 0), .9, 'ringbolts', 'dock', seg=28, r1=.8); [r.box(pol(12.2, a, .72) + AX * .08, (.3, .06, .34), 'plain', 'plain', SILV, back=True, n=unit(AX + rad(a) * .6), up=tan(a)) for a in (60, 180, 300)]; r.box(pol(7.4, 0, 2.2), (1.6, 1.0, .5), 'plate', 'plain', X('#e2d6a8'), n=rad(0), up=tan(0)); return r
def spektr():
    r, R = lab('spektr', 9.1, 41, X('#e6e3da'), 50, end=False); r.cyl((9.0, 0, 0), (9.3, 0, 0), .9, 'plate', 'plate', seg=24, tint=X('#d9d4c0'))
    for a in (.6, -.6):
        for s in (-1, 1): wing(r, (8.6, 0, 0), (0, -s * math.sin(a), s * math.cos(a)), 2.2, 8.8, 2.2, face=(-1, 0, 0), n=7, nv=2)
    return r
def priroda():
    r, R = lab('priroda', 9.7, 51, X('#f1ede0'), 100); c = W3((6.4, 0, 2.6)); r.box(c, (5.5, 2, .1), 'radiator', 'plain', X('#dcdcd6'), back=True); [r.box(c + (-2.2 + i * .88, 0, .08), (.8, 1.9, .06), 'rib', 'plain', X('#efece2')) for i in range(6)]; [r.tube([(6.4 + i * 1.6, j * .5, 1.9), c + (i * 1.9, j * .8, -.05)], .035, 'plain', SILV, seg=5) for i in (-1, 0, 1) for j in (-1, 1)]; dish(r, pol(3.4, 250, 2.3), rad(250), .45, mast=pol(3.4, 250, 1.4)); return r  # the big radar
def dock():
    r = Room('dock', S); hull(r, [(0, .8), (.4, 1.1), (4.2, 1.1), (4.7, .8)], ORG, step=.95, seed=61); r.cyl((4.66, 0, 0), (4.76, 0, 0), .74, 'ringbolts', 'dock', seg=28); [r.box((2.2, 1.35 * s, 0), (1.9, 1.0, .5), 'plate', 'plate', X('#eceade'), n=(0, s, 0), up=(0, 0, 1)) for s in (1, -1)]; R = across([(0, 1.1), (5, 1.1)]); bits(r, .5, 4, R, 26, 62, [(2.2, 0), (2.2, 180)]); rails(r, .6, 4.1, 1.1, (45, 90, 135, 225, 270, 315)); return r

if __name__ == '__main__': run_hull('mir', S, lambda: [(core(), (1.3, 0, 0), 'aft'), (kvant1(), (-11.8, 0, 0), 'aft'), (kvant2(), (0, 1.25, 0), 'zen'), (kristall(), (0, 0, -1.25), 'port'), (spektr(), (0, -1.25, 0), 'nad'), (priroda(), (0, 0, 1.25), 'stbd'), (dock(), (0, 0, -13.4), 'port'), (soyuz(S, 'soyuztm'), (1.3, 0, 0), 'fwd'), (soyuz(S, 'progm', True), (-17.6, 0, 0), 'aft')])
