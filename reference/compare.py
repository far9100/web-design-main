"""把影片的影格和網頁的錄影（reference/drive.mjs 的 record）依時間對齊排在一起：每一欄上面是影片、下面是網頁。

  python reference/compare.py 輸出.png 錄影前綴 錄影開始秒數 影片開始秒數 張數 [間隔秒數=0.2] [每列欄數=4]

例如影片 28.6 秒按下確定、錄影在按下確定的 0.0 秒開始錄：
  python reference/compare.py out.png rec/mull 0 28.6 12
"""
import sys
from PIL import Image, ImageDraw

out, prefix = sys.argv[1], sys.argv[2]
mine0, video0, count = float(sys.argv[3]), float(sys.argv[4]), int(sys.argv[5])
step = float(sys.argv[6]) if len(sys.argv) > 6 else .2
cols = int(sys.argv[7]) if len(sys.argv) > 7 else 4
W, H = 480, 270
rows = (count + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, H * 2 * rows + 6 * rows), (255, 0, 255))


def label(im, text):
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 9 * len(text) + 6, 14), fill=(0, 0, 0))
    d.text((3, 1), text, fill=(255, 255, 0))
    return im


for i in range(count):
    tv = round((video0 + i * step) / .2) * .2
    tm = mine0 + i * step
    x, y = (i % cols) * W, (i // cols) * (H * 2 + 6)
    try:
        v = Image.open(f'reference/frames/dense/f_{tv:05.1f}.jpg').convert('RGB').crop((48, 27, 912, 513)).resize((W, H))
        sheet.paste(label(v, f'video {tv:.1f}'), (x, y))
    except FileNotFoundError:
        pass
    try:
        m = Image.open(f'{prefix}-{tm:.1f}.jpg').convert('RGB').resize((W, H))
        sheet.paste(label(m, f'mine {tm:.1f}'), (x, y + H))
    except FileNotFoundError:
        pass
sheet.save(out)
