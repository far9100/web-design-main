"""找出影片「原神 2026-10-25 01-00-10.mp4」每一格滑鼠游標的位置（舞台座標 1920×1080），比對牌組畫面的操作時間用。
游標的樣子從 41.31 秒那一格裁下來當樣板，每一格用樣板比對找最像的位置；比不上（分數太低）就當作看不到。
結果存成 reference/frames-deck/cursor.json：[[秒數, x, y, 分數], …]，並印出游標停住、移動的時間段。

  python reference/deck-cursor.py [開始秒數 結束秒數]
"""
import json
import os
import sys

import cv2
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, '..', '原神 2026-10-25 01-00-10.mp4')
OUT = os.path.join(HERE, 'frames-deck', 'cursor.json')
t0, t1 = (float(sys.argv[1]), float(sys.argv[2])) if len(sys.argv) > 2 else (0, 1e9)

cap = cv2.VideoCapture(VIDEO)
fps = cap.get(cv2.CAP_PROP_FPS)
cap.set(cv2.CAP_PROP_POS_MSEC, 41310)
ok, f = cap.read()
tip = (1211, 160)                                  # 游標尖端（影片座標）
tpl = f[156:188, 1207:1241]                        # 樣板：34×32，尖端在 (4, 4)
tpl = cv2.resize(tpl, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)

cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, int(t0 * fps)))
i = max(0, int(t0 * fps))
rows = []
while True:
  ok, f = cap.read()
  if not ok:
    break
  t = i / fps
  i += 1
  if t > t1:
    break
  small = cv2.resize(f, None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)
  res = cv2.matchTemplate(small, tpl, cv2.TM_CCOEFF_NORMED)
  _, score, _, (x, y) = cv2.minMaxLoc(res)
  vx, vy = x * 2 + 4, y * 2 + 4                     # 尖端的影片座標
  sx, sy = vx / 1.2, (vy - 72) / 1.2                # 舞台座標
  rows.append([round(t, 3), round(sx), round(sy), round(score, 3)])

json.dump(rows, open(OUT, 'w'), separators=(',', ':'))
print('寫入', OUT, len(rows), '格')
# 印出游標的時間段：停住（移動 < 6px）的段落和位置
seg = None
for t, x, y, s in rows:
  vis = s > .62
  if seg and vis and seg['vis'] and abs(x - seg['x']) < 6 and abs(y - seg['y']) < 6:
    seg['end'] = t
    continue
  if seg and seg['end'] - seg['start'] >= .2:
    print(f"{seg['start']:6.2f}–{seg['end']:6.2f}  " + (f"停在 ({seg['x']:4d},{seg['y']:4d})" if seg['vis'] else '看不到'))
  seg = {'start': t, 'end': t, 'x': x, 'y': y, 'vis': vis}
