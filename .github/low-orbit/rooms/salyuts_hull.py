"""Salyut 1 (1971) and Salyut 7 (1986) from outside, with the ships that called on them. Salyut 7 follows the pictures the crews took as they flew around it: a pale front, and brown and white stripes round the wide part.
python salyuts_hull.py salyut1 (or salyut7) runs one of them; see kit.py for the rest."""
from russian import *
OLD = 'salyut7' not in sys.argv; ID = 'salyut1' if OLD else 'salyut7'
S = Sheet(2048); tiles(S); GRN, PALE, SAND, RUST, IVORY = map(X, ('#b7c0a4', '#e4e6da', '#d9d0b4', '#9a5a3c', '#f2ede0'))

def engine(r, x, R, bell=.5):
    """The engine at the back: two small ones beside it, and the bell"""
    r.shell([(x - .1, bell * .55), (x + .2, bell * .62), (x + .55, bell)], 0, 360, 'bell', X('#b8b2ac'), 20, False); r.disc((x + .02, 0, 0), (1, 0, 0), bell * .56, 'plain', SOOT, 16)
    for a in (0, 180): c = pol(x, a, R * .72); r.cyl(c, c + AX * .24, .06, 'bell', seg=10, r1=.13)
def whip(r, x, a, R, L, lean=.4): p = pol(x, a, R); r.tube([p, p + rad(a) * L * .5 + AX * lean * .3, p + rad(a) * L + AX * lean], .013, 'plain', SILV, seg=4)
def salyut1():
    r = Room('core', S); prof = [(0, .74), (.3, 1), (2.9, 1), (3.4, 1.45), (7, 1.45), (8.2, 2.07), (12.2, 2.07), (12.5, 1.12), (15.8, 1.12)]; R = across(prof); w = windows(r, R, ID); lid(r, 0, .42, .74, -1, 'dock', GREY, 8)
    hull(r, prof[:3], GRN, step=1.1, seed=1); hull(r, prof[2:4], GREY, 'rib', seed=2); hull(r, prof[3:5], PALE, seed=3); hull(r, prof[4:6], GRN, seed=4); hull(r, prof[5:7], PALE, step=1.1, seed=5); hull(r, prof[6:8], GREY, 'plate', seed=6); hull(r, prof[7:], IVORY, 'radiator', step=.9, seed=7); band(r, 5.2, 1.46, SILV); band(r, 10.2, 2.07, SILV); lid(r, 15.8, .1, 1.12, 1, 'foil', X('#b9b6aa'), 8, 3); engine(r, 15.8, 1.12)
    for x, q in ((1.7, 1), (14, 1.12)): [wing(r, (x, 0, 0), (0, 0, s), 1.5 + q * .1, 3.5, 1.9, n=4, nv=2, skin=q - .03) for s in (-1, 1)]; [r.tube([(x, 0, s * q * .9), (x, 0, s * (q + .3))], .12, 'metal', seg=10) for s in (-1, 1)]
    r.cyl((5.4, 1.75, 0), (7.1, 1.75, 0), .45, 'foil', 'plate', seg=20, tint=X('#dcd6bf')); r.disc((5.38, 1.75, 0), (-1, 0, 0), .4, 'port', seg=20); r.tube([(5.36, 1.75 + .42 * math.cos(t), .42 * math.sin(t)) for t in np.linspace(0, 6.2832, 21)], .035, 'metal', seg=6)  # the star telescope, Orion
    q = W3((7.6, 3.2, .6)); r.tube([(8.4, 2, .2), q], .035, 'plain', SILV, seg=6); r.tube([(8.9, 2.05, .4), (8, 2.75, .45)], .022, 'plain', SILV, seg=5); dish(r, q, (-.6, 1, .2), .42, X('#ecebe2'))
    r.cyl((10.1, -2.0, 0), (10.1, -2.42, 0), .72, 'ringbolts', 'plate', seg=24, tint=X('#d9d8cc')); r.box((10.1, -2.47, .0), (1.0, 1.0, .08), 'plate', 'plain', X('#c9c6b4'), n=(0, -1, 0), up=AX)  # the cover over the big telescope, which never came off
    bits(r, 3.5, 6.9, R, 34, 5, w + [(6.2, 0), (5.4, 0)]); bits(r, 8.3, 12.1, R, 64, 6, w + [(10.1, 180), (10.1, 170)]); bits(r, .5, 2.8, R, 12, 9, w + [(1.7, 90), (1.7, 270)], .7); bits(r, 12.8, 15.6, R, 14, 10, [(14, 90), (14, 270)], .7); rails(r, 3.6, 6.9, 1.45, (40, 75, 135, 225, 285, 320)); rails(r, 8.4, 12, 2.07, (25, 65, 115, 155, 205, 245, 295, 335)); rails(r, .5, 1.3, 1, (0, 45, 315)); [thrusters(r, 15.1, a, 1.12) for a in (45, 135, 225, 315)]; [whip(r, x, a, R(x), L) for x, a, L in ((.7, 40, 1.3), (.7, 320, 1.3), (12.0, 30, 1.6), (12.0, 210, 1.6), (15.5, 0, 1.1))]
    for a in (60, 120, 240, 300): r.box(pol(2.0, a, 1.06), (.8, .36, .14), 'box', 'plain', IVORY, n=rad(a), up=tan(a))
    return r
def salyut7():
    r = Room('core', S); prof = [(0, .74), (.3, 1), (2.9, 1), (3.4, 1.45), (7, 1.45), (8.2, 2.07), (13, 2.07), (14.4, 2.07), (16, .9)]; R = across(prof); w = windows(r, R, ID); lid(r, 0, .42, .74, -1, 'dock', GREY, 8)
    hull(r, prof[:3], PALE, step=1.1, seed=1); hull(r, prof[2:4], GREY, 'rib', seed=2); hull(r, prof[3:5], IVORY, seed=3); hull(r, prof[4:6], SAND, seed=4); band(r, 5.2, 1.46, SILV)
    q = random.Random(5); two = [(IVORY, RUST), (X('#e9e1cf'), X('#8d5238'))]
    for i, (a, b) in enumerate(((8.2, 9.7), (9.7, 11.3), (11.3, 13), (13, 14.4))): sector(r, [(a, 2.07), (b, 2.07)], 24, 'blanket', lambda k: tuple(c * q.uniform(.9, 1) for c in two[i % 2][k % 2]), 2); band(r, a, 2.07, SILV, .05, .02)
    hull(r, prof[7:], IVORY, 'rib', seed=8); band(r, 14.4, 2.07, SILV); lid(r, 16, .42, .9, 1, 'dock', GREY, 8); r.cyl((15.9, 0, 0), (16.0, 0, 0), .88, 'ringbolts', seg=24, caps=False)
    for a in (60, 240): c = pol(15.3, a, 1.45); r.cyl(c, c + AX * .5, .12, 'bell', seg=14, r1=.34, tint=X('#b8b2ac')); r.disc(c + AX * .04, AX, .11, 'plain', SOOT, 12)
    for s in (-1, 1): wing(r, (5.2, 0, 0), (0, 0, s), 2, 6.3, 2.5, n=6, nv=2, skin=1.42); r.tube([(5.2, 0, s * 1.4), (5.2, 0, s * 1.75)], .13, 'metal', seg=10); [r.box((5.2 + e * 1.62, 0, s * 4.9), (.62, 4.6, .02), 'cells', 'cellback', CELL, n=(0, 1, 0), up=(0, 0, 1), back=True) for e in (-1, 1)]  # with the strips that spacewalkers added in 1983 and 1984
    wing(r, (5.2, 0, 0), (0, 1, 0), 2, 6.3, 2.5, face=(-1, 0, 0), n=6, nv=2, skin=1.42); r.tube([(5.2, 1.4, 0), (5.2, 1.75, 0)], .13, 'metal', seg=10); [r.box((5.2, 4.9, e * 1.62), (.62, 4.6, .02), 'cells', 'cellback', CELL, n=(-1, 0, 0), up=(0, 1, 0), back=True) for e in (-1, 1)]
    r.cyl((10.6, -2.0, 0), (10.6, -2.4, 0), .8, 'ringbolts', 'plate', seg=24, tint=X('#dcdccf')); r.box((10.6, -2.45, 0), (1.3, 1.3, .08), 'foil', 'plain', X('#d9c58a'), n=(0, -1, 0), up=AX); [r.cyl(pol(11.9, a, 2.05), pol(11.9, a, 2.3), .24, 'metal', 'port', seg=16) for a in (150, 210)]
    p = W3((14.9, 3.3, .5)); r.tube([(14, 2, .3), p], .035, 'plain', SILV, seg=6); dish(r, p, (.5, 1, .2), .45, X('#ecebe2'))
    bits(r, 3.5, 6.9, R, 44, 5, w + [(5.2, 0), (5.2, 90), (5.2, 270)]); bits(r, 8.3, 14.2, R, 90, 6, w + [(10.6, 180), (11.9, 150), (11.9, 210)]); bits(r, .5, 2.8, R, 16, 9, w, .7); rails(r, 3.6, 6.9, 1.45, (35, 65, 130, 225, 295, 325)); rails(r, 8.4, 14.2, 2.07, (22.5, 67.5, 112.5, 157.5, 202.5, 247.5, 292.5, 337.5)); rails(r, .5, 2.7, 1, (30, 330, 150)); [thrusters(r, 13.8, a, 2.07, 1.2) for a in (45, 135, 225, 315)]; [whip(r, x, a, R(x), L) for x, a, L in ((.6, 40, 1.2), (.6, 320, 1.2), (14.3, 100, 1.6), (14.3, 260, 1.6))]
    r.tube([pol(2.0, 0, 1.03) + W3((.42 * math.cos(t), 0, .42 * math.sin(t))) for t in np.linspace(0, 6.2832, 21)], .035, 'metal', seg=6); r.disc(pol(2.0, 0, 1.035), (0, 1, 0), .4, 'plate', X('#cfd2c4'), 20); return r  # the spacewalk hatch
def ferry():
    """Kosmos 1686, a heavy ferry with telescopes where its return capsule had been"""
    r = Room('k1686', S); prof = [(0, .74), (.5, 1.2), (1.6, 1.45), (6, 1.45), (7, 2.05), (10.4, 2.05), (11, 1.4), (13, 1.2)]; R = across(prof); lid(r, 0, .2, .74, -1, 'dock', GREY, 8); hull(r, prof[:4], X('#dfe2d0'), seed=21); hull(r, prof[3:6], X('#cdd2bb'), seed=22); hull(r, prof[5:], IVORY, 'rib', seed=23); lid(r, 13, .1, 1.2, 1, 'foil', X('#b9b6aa'), 8, 3)
    for a in (45, 135, 225, 315): [r.cyl(pol(x, a, 1.68), pol(x + 1.9, a, 1.68), .22, 'metal', 'metal', seg=12, tint=X('#d9d4c0')) for x in (1.8, 3.9)]
    for s in (-1, 1): wing(r, (7.6, 0, 0), (0, 0, s), 2.6, 5.9, 2.8, n=5, nv=2)
    for y, z, L, q in ((.5, 0, 1.3, .34), (-.35, .45, .9, .24), (-.35, -.45, 1.1, .26)): r.cyl((13, y, z), (13 + L, y, z), q, 'foil', seg=18, caps=False, tint=X('#e9e0c0')); r.disc((13 + L - .02, y, z), (1, 0, 0), q * .97, 'port', seg=18)
    bits(r, 1.7, 5.9, R, 44, 24, [(x, a) for x in (2.6, 4.8) for a in (45, 135, 225, 315)]); bits(r, 7.1, 10.3, R, 50, 25, [(7.6, 90), (7.6, 270)]); rails(r, 7.1, 10.3, 2.05, (20, 60, 120, 160, 200, 240, 300, 340)); [thrusters(r, 10.0, a, 2.05, 1.1) for a in (45, 135, 225, 315)]; dish(r, pol(9.4, 10, 3.0), rad(10), .4, mast=pol(9.4, 10, 2.0)); return r

if __name__ == '__main__': run_hull(ID, S, lambda: [(salyut1(), (7.9, 0, 0), 'aft'), (soyuz(S, 'soyuz11', tint=X('#b3bfa0'), old=True), (7.9, 0, 0), 'fwd')] if OLD else [(salyut7(), (8, 0, 0), 'aft'), (soyuz(S, 't13'), (8, 0, 0), 'fwd'), (ferry(), (8, 0, 0), 'fwd'), (soyuz(S, 't14'), (-8, 0, 0), 'aft')])
