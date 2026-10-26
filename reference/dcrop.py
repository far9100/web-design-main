"""從 reference/frames/dense 的影格裁出舞台座標的一塊，排成一張，每張左上角標秒數。

  python reference/dcrop.py 輸出.png x0 y0 x1 y1 開始秒數 張數 [間隔秒數=0.2] [每列張數=8] [縮放=1]
"""
import sys
from PIL import Image, ImageDraw

out = sys.argv[1]
x0, y0, x1, y1 = map(float, sys.argv[2:6])
start, count = float(sys.argv[6]), int(sys.argv[7])
step = float(sys.argv[8]) if len(sys.argv) > 8 else .2
cols = int(sys.argv[9]) if len(sys.argv) > 9 else 8
zoom = float(sys.argv[10]) if len(sys.argv) > 10 else 1
W, H = int((x1 - x0) / 2 * .9 * zoom), int((y1 - y0) / 2 * .9 * zoom)   # dense 影格是 960×540，舞台的 0.45 倍
rows = (count + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * rows))
for i in range(count):
    t = round((start + i * step) / .2) * .2
    try:
        im = Image.open(f'reference/frames/dense/f_{t:05.1f}.jpg').convert('RGB')
    except FileNotFoundError:
        continue
    box = (int((x0 * .9 + 96) / 2), int((y0 * .9 + 54) / 2), int((x1 * .9 + 96) / 2), int((y1 * .9 + 54) / 2))
    c = im.crop(box).resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(c)
    d.rectangle((0, 0, 30, 11), fill=(0, 0, 0))
    d.text((2, 0), f'{t:.1f}', fill=(255, 255, 0))
    sheet.paste(c, ((i % cols) * W, (i // cols) * H))
sheet.save(out)
