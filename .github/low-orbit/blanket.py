# Makes low-orbit/tex/blanket.jpg, the creased and quilted surface of every thermal blanket on the hand-built parts.
# The creases are a real scan, ambientCG's Foil001 (CC0 1.0, https://ambientcg.com/view?id=Foil001). The stitching is added here.
#   python -I blanket.py Foil001_1K-JPG_NormalGL.jpg out.jpg      needs numpy and pillow
import sys
import numpy as np
from PIL import Image
n = np.asarray(Image.open(sys.argv[1]).convert('RGB').resize((1024, 1024), Image.LANCZOS), float) / 127.5 - 1
slope = n[..., :2] / np.maximum(n[..., 2:], .2)
cells, size = 6, 1024  # six cushions across a tile, the same as quilt() in textures.js
u = (np.arange(size) + .5) / size * cells % 1 * 2 - 1
puff = np.sign(u) * np.abs(u) ** 5 * .8      # flat in the middle of a cushion, steep at the stitching
wide = 1 - np.abs(u) ** 6 * .6
x, y = np.meshgrid(puff, puff); wx, wy = np.meshgrid(wide, wide)
sx, sy = slope[..., 0] * wx * wy * .8 + x * wy, slope[..., 1] * wx * wy * .8 - y * wx   # green points up the picture
out = np.stack([sx, sy, np.ones_like(sx)], -1); out /= np.linalg.norm(out, axis=-1, keepdims=True)
Image.fromarray(((out + 1) * 127.5).round().astype('uint8')).save(sys.argv[2], quality=84, subsampling=0, optimize=True)
