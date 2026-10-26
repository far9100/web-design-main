"""把 reference/frames/dense 的影格（每 0.2 秒一張）拼成 4×4 的總覽，只留遊戲畫面、左上角標秒數。

  python reference/dsheet.py 輸出.png 開始秒數 [間隔秒數=0.2]
"""
import sys
from PIL import Image, ImageDraw

out, start = sys.argv[1], float(sys.argv[2])
step = float(sys.argv[3]) if len(sys.argv) > 3 else .2
W, H = 480, 270
sheet = Image.new('RGB', (W * 4, H * 4))
for i in range(16):
    t = round((start + i * step) / .2) * .2
    try:
        im = Image.open(f'reference/frames/dense/f_{t:05.1f}.jpg').convert('RGB')
    except FileNotFoundError:
        continue
    im = im.crop((48, 27, 912, 513)).resize((W, H), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 44, 14), fill=(0, 0, 0))
    d.text((3, 1), f'{t:.1f}', fill=(255, 255, 0))
    sheet.paste(im, ((i % 4) * W, (i // 4) * H))
sheet.save(out)
