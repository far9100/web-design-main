"""牌組畫面的比對工具（影片「原神 2026-10-25 01-00-10.mp4」，2304×1440）。
影片的遊戲畫面在 y 72..1368（16:9），舞台座標 = (影片座標 − (0, 72)) ÷ 1.2，和 css 的 1920×1080 一樣。

  python reference/deck-crop.py stage 秒數…              存舞台大小的影格到 reference/frames-deck/stage/s_秒數.png
  python reference/deck-crop.py crop 秒數 x y w h [倍率] [--grid 間距] [--out 檔名]
                                                          從影片裁一塊舞台座標的區域（放大倍率預設 2），可加格線
  python reference/deck-crop.py side 截圖.png 秒數 x y w h [倍率]
                                                          網頁截圖（1920×1080）和影片同一塊區域上下並排
"""
import os, sys
import cv2, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, '..', '原神 2026-10-25 01-00-10.mp4')
OUT = os.path.join(HERE, 'frames-deck')


def frame_at(t):
  cap = cv2.VideoCapture(VIDEO)
  cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
  ok, f = cap.read()
  if not ok:
    sys.exit(f'讀不到 {t} 秒的影格')
  return cv2.resize(f[72:1368], (1920, 1080), interpolation=cv2.INTER_AREA)


def grid(img, step, scale, x0, y0):
  h, w = img.shape[:2]
  for gx in range((x0 // step + 1) * step, x0 + int(w / scale) + 1, step):
    X = int((gx - x0) * scale)
    cv2.line(img, (X, 0), (X, h), (0, 255, 255) if gx % (step * 5) == 0 else (0, 160, 255), 1)
    cv2.putText(img, str(gx), (X + 2, 12), 0, .4, (0, 255, 255), 1)
  for gy in range((y0 // step + 1) * step, y0 + int(h / scale) + 1, step):
    Y = int((gy - y0) * scale)
    cv2.line(img, (0, Y), (w, Y), (0, 255, 255) if gy % (step * 5) == 0 else (0, 160, 255), 1)
    cv2.putText(img, str(gy), (2, Y - 2), 0, .4, (0, 255, 255), 1)
  return img


def crop(img, x, y, w, h, scale):
  return cv2.resize(img[y:y + h, x:x + w], (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)


def opt(name, default):
  if name in sys.argv:
    i = sys.argv.index(name)
    v = sys.argv[i + 1]
    del sys.argv[i:i + 2]
    return v
  return default


cmd = sys.argv[1]
if cmd == 'stage':
  os.makedirs(os.path.join(OUT, 'stage'), exist_ok=True)
  for t in sys.argv[2:]:
    p = os.path.join(OUT, 'stage', f's_{float(t):05.2f}.png')
    cv2.imwrite(p, frame_at(float(t)))
    print(p)
elif cmd == 'crop':
  step = int(opt('--grid', 0))
  out = opt('--out', None)
  t, x, y, w, h = float(sys.argv[2]), *[int(v) for v in sys.argv[3:7]]
  scale = float(sys.argv[7]) if len(sys.argv) > 7 else 2
  img = crop(frame_at(t), x, y, w, h, scale)
  if step:
    img = grid(img, step, scale, x, y)
  out = out or os.path.join(OUT, f'crop_{t:05.2f}_{x}_{y}.png')
  cv2.imwrite(out, img)
  print(out)
elif cmd == 'side':
  shot, t, x, y, w, h = sys.argv[2], float(sys.argv[3]), *[int(v) for v in sys.argv[4:8]]
  scale = float(sys.argv[8]) if len(sys.argv) > 8 else 1
  web = cv2.imdecode(np.fromfile(shot, np.uint8), cv2.IMREAD_COLOR)
  a = crop(frame_at(t), x, y, w, h, scale)
  b = crop(web, x, y, w, h, scale)
  out = opt('--out', None) or os.path.splitext(shot)[0] + f'_side_{t:05.2f}.png'
  cv2.imwrite(out, np.vstack([a, np.full((4, a.shape[1], 3), 255, np.uint8), b]))
  print(out)
