"""把 reference/fx-probe.mjs 錄的影格和錄影的畫面（reference/video-frames.mjs 抽的）照「從動作開始算的秒數」並排：
  python reference/fx-compare.py 錄影畫面資料夾 錄影起點秒數 本專案影格資料夾 輸出.png [間隔秒數] [格數] [裁切 x0,y0,x1,y1（舞台座標）] [本專案起點位移秒數]
上排錄影、下排本專案。錄影畫面若缺，用 reference/video-frames.mjs 先抽。
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

vdir, v0, odir, out = sys.argv[1], float(sys.argv[2]), sys.argv[3], sys.argv[4]
step = float(sys.argv[5]) if len(sys.argv) > 5 else 1 / 15
count = int(sys.argv[6]) if len(sys.argv) > 6 else 16
crop = tuple(map(int, sys.argv[7].split(','))) if len(sys.argv) > 7 else (0, 0, 1920, 1080)
shift = float(sys.argv[8]) if len(sys.argv) > 8 else 0
times = json.load(open(os.path.join(odir, 'frames.json')))
VIDEO = sorted((float(f[2:-4]), os.path.join(vdir, f)) for f in os.listdir(vdir) if f.startswith('v-') and f.endswith('.png'))
W = 280
COLS = int(os.environ.get('FX_COLS', 8))
H = int(W * (crop[3] - crop[1]) / (crop[2] - crop[0]))
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 13)
rows = (count + COLS - 1) // COLS
sheet = Image.new('RGB', (COLS * W, rows * (2 * H + 22)), '#111')
d = ImageDraw.Draw(sheet)
for k in range(count):
    cx, cy = (k % COLS) * W, (k // COLS) * (2 * H + 22)
    t = v0 + k * step
    near = min(VIDEO, key=lambda x: abs(x[0] - t)) if VIDEO else None   # 檔名的秒數有四捨五入，找最接近的那一張
    p = near[1] if near and abs(near[0] - t) < .035 else ''
    if p:
        v = Image.open(p).convert('RGB')
        if v.size == (2304, 1440):
            v = v.crop((0, 72, 2304, 1368))
        v = v.resize((1920, 1080)).crop(crop).resize((W, H))
        sheet.paste(v, (cx, cy))
    target = times[0] + shift + k * step
    i = min(range(len(times)), key=lambda j: abs(times[j] - target))
    o = Image.open(os.path.join(odir, f'{i + 1:04d}.jpg')).convert('RGB').resize((1920, 1080)).crop(crop).resize((W, H))
    sheet.paste(o, (cx, cy + H))
    d.text((cx + 3, cy + 2 * H + 3), f'+{k * step:.2f}s', fill='#ff0', font=font)
sheet.save(out)
print(out, sheet.size)
