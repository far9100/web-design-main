"""比對工具：裁切舞台座標（1920×1080）的影格或截圖，可加格線、可和另一張圖半透明疊圖或並排。

  python reference/crop.py 影格.jpg x y w h 輸出.png [--grid 50] [--zoom 2] [--over 截圖.png] [--side 截圖.png]
"""
import argparse
from PIL import Image, ImageDraw

p = argparse.ArgumentParser()
p.add_argument('src'); p.add_argument('x', type=int); p.add_argument('y', type=int)
p.add_argument('w', type=int); p.add_argument('h', type=int); p.add_argument('out')
p.add_argument('--grid', type=int, default=0); p.add_argument('--zoom', type=float, default=1)
p.add_argument('--over'); p.add_argument('--side'); p.add_argument('--alpha', type=float, default=.5)
a = p.parse_args()

box = (a.x, a.y, a.x + a.w, a.y + a.h)
img = Image.open(a.src).convert('RGB').crop(box)
if a.over:
    img = Image.blend(img, Image.open(a.over).convert('RGB').crop(box), a.alpha)
if a.side:
    other = Image.open(a.side).convert('RGB').crop(box)
    both = Image.new('RGB', (a.w, a.h * 2) if a.w > a.h else (a.w * 2, a.h))
    both.paste(img, (0, 0)); both.paste(other, (0, a.h) if a.w > a.h else (a.w, 0))
    img = both
if a.zoom != 1:
    img = img.resize((int(img.width * a.zoom), int(img.height * a.zoom)), Image.LANCZOS)
if a.grid:
    d = ImageDraw.Draw(img)
    z = a.zoom
    for gx in range((a.x // a.grid + 1) * a.grid, a.x + a.w, a.grid):
        X = (gx - a.x) * z
        d.line([(X, 0), (X, img.height)], fill=(255, 0, 255), width=1)
        d.text((X + 2, 2), str(gx), fill=(255, 0, 255))
    for gy in range((a.y // a.grid + 1) * a.grid, a.y + a.h, a.grid):
        Y = (gy - a.y) * z
        d.line([(0, Y), (img.width, Y)], fill=(255, 0, 255), width=1)
        d.text((2, Y + 2), str(gy), fill=(255, 0, 255))
img.save(a.out)
