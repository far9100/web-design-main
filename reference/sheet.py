"""把好幾張影格拼成一張總覽（三欄，每張左上角標檔名）。

  python reference/sheet.py 輸出.png 影格1.jpg 影格2.jpg …
"""
import sys
from PIL import Image, ImageDraw

out, files = sys.argv[1], sys.argv[2:]
W, H = 640, 360
sheet = Image.new('RGB', (W * 3, H * ((len(files) + 2) // 3)))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGB').resize((W, H))
    ImageDraw.Draw(im).text((4, 4), f.rsplit('/', 1)[-1], fill=(255, 255, 0))
    sheet.paste(im, ((i % 3) * W, (i // 3) * H))
sheet.save(out)
