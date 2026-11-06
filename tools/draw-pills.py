"""重新繪製膠囊鈕（確定、退出挑戰、再次挑戰、編輯牌組、選擇、篩選、保存…）的外框：icons/tcg/pill-frame{,-hover,-down}.svg
照原版兩張截圖（滑鼠沒放上去／放上去）的細節重畫：
  平常：霧面的棕褐色底板，上下是直的，兩端在一個小肩膀（凹口）之後收成尖角，尖角裡有深一點的捲葉飾紋；
        米白的膠囊兩端先往內退一小階再彎成圓頭，外圈一道細的淡米色描邊、內側再一道淡淡的細線；右端一顆淡淡的四芒星
  滑鼠放上去：外圈的描邊變成粗的亮白色，外面一圈暖金色的光暈（照到底板上）；按鈕大小不變
  按下去：和放上去一樣，米白的底變成淡黃色
圖是 200×76，css/tcg/refinements.css 用 border-image 切成左右各 60 的兩端和可拉長的中段，所以中段（60～140）只能有水平的直線。
輪廓只寫左上四分之一，其他三個角用鏡像接起來（左右、上下完全對稱，中段完全一樣）。

  python tools/draw-pills.py
"""
import os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'icons', 'tcg')
W, H = 200, 76


def f(v):
  return f'{v:.2f}'.rstrip('0').rstrip('.')


# 左上四分之一：從中段的上緣往左繞到左端的尖角（中線 y = 38）。每一段 ('L', p) 或 ('Q', c, p) 或 ('C', c1, c2, p)
PLATE = [(100, .8), ('L', (47, .8)), ('C', (44, .8), (42.5, 1.8), (41.5, 3.5)), ('Q', (39.6, 6.2), (35, 6.4)),
         ('C', (19, 8.6), (7, 24), (.8, 38))]
FACE = [(100, 7), ('L', (45.6, 7)), ('Q', (43.2, 7), (43, 9.4)), ('L', (42.8, 11.4)), ('C', (32, 11.4), (21.5, 23), (21.5, 38))]
INNER = [(100, 10.2), ('L', (46.4, 10.2)), ('Q', (45.6, 10.2), (45.5, 12.4)), ('L', (45.4, 14.4)),
         ('C', (35.4, 14.4), (24.8, 25), (24.8, 38))]


def segs(q):
  """四分之一 → [(起點, 段)…]"""
  out, p = [], q[0]
  for s in q[1:]:
    out.append((p, s))
    p = s[-1]
  return out


def reverse(q):
  """反過來走：終點變起點，控制點倒過來"""
  pieces = segs(q)
  start = pieces[-1][1][-1]
  res = [start]
  for p0, s in reversed(pieces):
    ctrl = list(s[1:-1])[::-1]
    res.append((s[0], *ctrl, p0))
  return res


def mapped(q, fx=False, fy=False):
  m = lambda p: (W - p[0] if fx else p[0], H - p[1] if fy else p[1])
  return [m(q[0])] + [(s[0], *[m(p) for p in s[1:]]) for s in q[1:]]


def closed(q):
  """左上 → 左下 → 右下 → 右上，接成一圈"""
  parts = [q, mapped(reverse(q), fy=True), mapped(q, fx=True, fy=True), mapped(reverse(q), fx=True)]
  d = f'M{f(q[0][0])},{f(q[0][1])}'
  for part in parts:
    for s in part[1:]:
      d += ' ' + s[0] + ' '.join(f'{f(x)},{f(y)}' for x, y in s[1:])
  return d + ' Z'


def star(cx, cy, r, fill):
  k = r * .28
  return (f'<path d="M{f(cx)},{f(cy - r)} Q{f(cx + k * .35)},{f(cy - k * .35)} {f(cx + r)},{f(cy)} Q{f(cx + k * .35)},{f(cy + k * .35)} {f(cx)},{f(cy + r)} '
          f'Q{f(cx - k * .35)},{f(cy + k * .35)} {f(cx - r)},{f(cy)} Q{f(cx - k * .35)},{f(cy - k * .35)} {f(cx)},{f(cy - r)} Z" fill="{fill}"/>')


# 尖角裡的捲葉飾紋（左上這一片；左下鏡像，右邊整組再鏡像）
ORNAMENT = ('<path d="M3.5,38 C9,29 20,20.5 33.5,19.5 C25,24.5 15.5,30 3.5,38 Z" fill="#664a2f" fill-opacity=".55"/>'
            '<path d="M11.5,38 C15.5,32.5 22,28.6 29.5,28 C24.5,31 19.5,34 11.5,38 Z" fill="#664a2f" fill-opacity=".42"/>'
            '<path d="M5,36.5 C11,29 21,22.2 33,21" fill="none" stroke="#c7ad86" stroke-opacity=".35" stroke-width=".8"/>')


def svg(state):
  hover = state in ('hover', 'down')
  plate_top, plate_mid, plate_bot = ('#ad8f63', '#977850', '#816444') if hover else ('#a88c69', '#937654', '#7d6247')
  face_top, face_bot = ('#ffe9a8', '#f2d27a') if state == 'down' else ('#ece6da', '#e3dbcb')
  plate, face, inner = closed(PLATE), closed(FACE), closed(INNER)
  ring = (f'<path d="{face}" fill="none" stroke="#f7c873" stroke-opacity=".8" stroke-width="5" filter="url(#glow)" clip-path="url(#plate)"/>'
          f'<path d="{face}" fill="none" stroke="#ffffff" stroke-width="3.4"/>') if hover else \
         f'<path d="{face}" fill="none" stroke="#f3e9cd" stroke-width="2.2"/>'
  notes = {'normal': '平常的樣子', 'hover': '滑鼠放上去：外圈亮白的描邊和暖金色的光暈', 'down': '按下去：放上去的樣子，米白的底變成淡黃色'}
  return f'''<!-- 膠囊鈕的外框（{notes[state]}）。由 tools/draw-pills.py 產生，不要手改。
     200×76：css/tcg/refinements.css 用 border-image 切成左右各 60 的兩端（尖角、膠囊的圓頭、右端的星光）和可拉長的中段 -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
  <defs>
    <linearGradient id="plate-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{plate_top}"/><stop offset=".55" stop-color="{plate_mid}"/><stop offset="1" stop-color="{plate_bot}"/></linearGradient>
    <linearGradient id="face-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{face_top}"/><stop offset="1" stop-color="{face_bot}"/></linearGradient>
    <clipPath id="plate"><path d="{plate}"/></clipPath>
    <filter id="glow" x="-10%" y="-40%" width="120%" height="180%"><feGaussianBlur stdDeviation="1.7"/></filter>
    <g id="orn">{ORNAMENT}</g>
  </defs>
  <!-- 底板：霧面的棕褐色，外緣一道淡色的邊 -->
  <path d="{plate}" fill="url(#plate-bg)" stroke="#c6ab84" stroke-opacity=".75" stroke-width="1.2"/>
  <!-- 尖角裡的捲葉飾紋（左上、左下、右上、右下） -->
  <use href="#orn" xlink:href="#orn"/>
  <use href="#orn" xlink:href="#orn" transform="matrix(1 0 0 -1 0 {H})"/>
  <use href="#orn" xlink:href="#orn" transform="matrix(-1 0 0 1 {W} 0)"/>
  <use href="#orn" xlink:href="#orn" transform="matrix(-1 0 0 -1 {W} {H})"/>
  <!-- 膠囊外圍一圈深一點的影子（底板和膠囊的交界） -->
  <path d="{face}" fill="none" stroke="#6b5136" stroke-opacity=".45" stroke-width="4"/>
  <!-- 米白的膠囊、內側的細線 -->
  <path d="{face}" fill="url(#face-bg)"/>
  <path d="{inner}" fill="none" stroke="#cfc3ad" stroke-opacity=".8" stroke-width="1"/>
  <!-- 外圈的描邊（平常是細的淡米色；滑鼠放上去是亮白色加金色光暈） -->
  {ring}
  <!-- 右端淡淡的四芒星 -->
  {star(164.5, 38, 5.6, '#d6c9ad')}
</svg>
'''


for state, name in [('normal', 'pill-frame.svg'), ('hover', 'pill-frame-hover.svg'), ('down', 'pill-frame-down.svg')]:
  with open(os.path.join(OUT, name), 'w', encoding='utf8') as fp:
    fp.write(svg(state))
  print('icons/tcg/' + name)
