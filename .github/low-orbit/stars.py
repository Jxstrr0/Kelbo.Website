#!/usr/bin/env python3
"""Makes low-orbit/tex/stars.bin, the real stars you can see without a telescope.

    curl -O http://tdc-www.harvard.edu/catalogs/bsc5.dat.gz
    python3 .github/low-orbit/stars.py bsc5.dat.gz low-orbit/tex/stars.bin

The Yale Bright Star Catalogue (5th edition, Hoffleit and Warren, 1991) is a table with one star a line.
Eight bytes a star come out, brightest first: x, y, z as 16-bit numbers (x to the March equinox, z to the
north pole), then the magnitude (0 is -1.5, 255 is 6.5) and the B-V colour (0 is -0.4, 255 is 2.0).
"""
import gzip, math, struct, sys

FAINTEST = 6.5
stars = []
for line in gzip.open(sys.argv[1], 'rt', encoding='latin-1'):
    try:
        h, m, s = int(line[75:77]), int(line[77:79]), float(line[79:83])
        d, dm, ds = int(line[84:86]), int(line[86:88]), int(line[88:90])
        mag = float(line[102:107])
    except ValueError:
        continue  # a few entries are novae and the like, with no position
    if mag > FAINTEST:
        continue
    colour = float(line[109:114]) if line[109:114].strip() else 0.5
    ra = math.radians((h + m / 60 + s / 3600) * 15)
    dec = math.radians(d + dm / 60 + ds / 3600) * (-1 if line[83] == '-' else 1)
    stars.append((mag, math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec), colour))
stars.sort()
byte = lambda v, lo, hi: max(0, min(255, round((v - lo) / (hi - lo) * 255)))
with open(sys.argv[2], 'wb') as out:
    for mag, x, y, z, colour in stars:
        out.write(struct.pack('<hhhBB', round(x * 32767), round(y * 32767), round(z * 32767), byte(mag, -1.5, 6.5), byte(colour, -.4, 2)))
print(len(stars), 'stars; the brightest:', [round(v, 2) for v in stars[0]])
