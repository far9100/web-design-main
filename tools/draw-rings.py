"""編輯牌組上面三個頭像的圓框：icons/tcg/deck-slot-ring-{bronze,silver,gold,shiny}.svg
和那張角色牌的卡框同一套畫法（tools/draw-frames.py 的顏色、飾物），只是彎成一圈；頭像不會傾斜，所以不做卡框的光影變化。
  銅、銀：外圈亮邊 + 框面，亮邊上一道高光、亮邊和框面的分界、內緣（插圖窗邊）；斜角四個方向是卡框內角的小耳朵
  金：金色框條、外緣深色描邊和高光、內側的溝槽；斜角四個方向是卡框左上角的方形飾釘（凹槽、斜放的四芒星）
  閃耀：水晶帶（一圈半透明的刻面）、內側的淡紫飾條；斜角四個方向是方形寶石，兩旁各一根往內的水晶尖刺
圖 180×180（頭像的框，.deck-slot），框寬 9：外半徑 90、內半徑 81（頭像裁出來的臉在裡面，css/tcg/decks.css）。

  python tools/draw-rings.py
"""
import math
import os

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'icons', 'tcg')
S, C0 = 180, 90                       # 圖的大小、圓心
R, RI = 90, 81                        # 框的外半徑、內半徑
DIAG = [45, 135, 225, 315]            # 斜角四個方向（從正上方順時針，度）

# 卡框的顏色（和 tools/draw-frames.py 一樣）
BRONZE = dict(outline='#4a2610', line='#6a3a1a', hi='#ffe2c2', rim_hi='#f8c89a', rim='#e2a06a', rim_lo='#c47e48', plate_hi='#c88a54', plate='#a86a38')
SILVER = dict(outline='#3c404e', line='#5a5f70', hi='#ffffff', rim_hi='#f8f9fc', rim='#dfe2ea', rim_lo='#bfc3cf', plate_hi='#c6cad6', plate='#a4a9b8')
G = dict(outline='#5e3f10', deep='#8a6224', dark='#b08236', mid='#d8b05a', light='#f0d488', hi='#fff3c6')
CR = dict(outline='#59618f', deep='#5f6898', dark='#8a93c2', lav='#c4c4ee', mid='#d6def6', light='#eef3ff', hi='#ffffff', blue='#b4d2f6')


def f(v):
  return f'{v:.2f}'.rstrip('0').rstrip('.')


def ring(r_out, r_in):
  """圓環（evenodd）"""
  return (f'M{f(C0 - r_out)},{f(C0)} a{f(r_out)},{f(r_out)} 0 1,0 {f(2 * r_out)},0 a{f(r_out)},{f(r_out)} 0 1,0 {f(-2 * r_out)},0 Z '
          f'M{f(C0 - r_in)},{f(C0)} a{f(r_in)},{f(r_in)} 0 1,0 {f(2 * r_in)},0 a{f(r_in)},{f(r_in)} 0 1,0 {f(-2 * r_in)},0 Z')


def circle(r, stroke, width, opacity=1):
  return f'<circle cx="{C0}" cy="{C0}" r="{f(r)}" fill="none" stroke="{stroke}" stroke-width="{width}" stroke-opacity="{opacity}"/>'


def lin(id, stops, x1=0, y1=0, x2=1, y2=1):
  s = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
  return f'<linearGradient id="{id}" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{s}</linearGradient>'


def at(angle, r, body):
  """把一組飾物（自己的座標：原點在半徑 r 的那一圈上，+y 朝圓心）放到 angle 度的方向"""
  return f'<g transform="translate({C0},{C0}) rotate({f(angle)}) translate(0,{f(-r)})">{body}</g>'


def poly(p, fill, **kw):
  extra = ''.join(f' {k.replace("_", "-")}="{v}"' for k, v in kw.items())
  return f'<polygon points="{" ".join(f"{f(x)},{f(y)}" for x, y in p)}" fill="{fill}"{extra}/>'


def svg(name, defs, body):
  return (f'<!-- 編輯牌組頭像的圓框（{name}）：和角色牌的卡框同一套畫法，由 tools/draw-rings.py 產生，不要手改 -->\n'
          f'<svg xmlns="http://www.w3.org/2000/svg" width="{S}" height="{S}" viewBox="0 0 {S} {S}">\n<defs>{"".join(defs)}</defs>\n'
          + '\n'.join(body) + '\n</svg>\n')


# ===== 銅、銀：外圈亮邊 + 框面，斜角是卡框內角的小耳朵 =====
def basic(P, name):
  defs = [lin('rim', [(0, P['rim_hi']), (.5, P['rim']), (1, P['rim_lo'])]), lin('plate', [(0, P['plate_hi']), (1, P['plate'])])]
  ear = (f'<path d="M-14,0 C-12,0 -11.4,1.3 -10.4,2 Q0,7.2 10.4,2 C11.4,1.3 12,0 14,0 Z" fill="url(#plate)"/>'
         f'<path d="M-14,.3 C-12,.3 -11.4,1.5 -10.4,2.2 Q0,7.4 10.4,2.2 C11.4,1.5 12,.3 14,.3" fill="none" stroke="{P["line"]}" stroke-width=".7" stroke-opacity=".7"/>')
  body = [
    f'<path d="{ring(R, RI)}" fill="url(#plate)" fill-rule="evenodd"/>',                       # 框面
    f'<path d="{ring(R, R - 5)}" fill="url(#rim)" fill-rule="evenodd"/>',                      # 外圈亮邊
    circle(R - 1.6, P['hi'], .9, .8),                                                       # 亮邊上的高光
    circle(R - 5, P['line'], .6, .55),                                                      # 亮邊和框面的分界
    circle(RI + .3, P['line'], .7, .7),                                                     # 內緣
    circle(R - .5, P['outline'], 1, .55),                                                   # 最外面的細邊
  ] + [at(a, RI + .2, ear) for a in DIAG]
  return svg(name, defs, body)


# ===== 金：金色框條、溝槽，斜角是方形飾釘 =====
def gold():
  defs = [lin('band', [(0, G['light']), (.35, G['mid']), (.7, G['light']), (1, G['dark'])]),
          lin('stud', [(0, G['hi']), (.5, G['mid']), (1, G['dark'])]),
          lin('starg', [(0, G['hi']), (1, G['mid'])])]
  k = .8                                                   # 飾釘照卡框左上角的大小縮一點（卡框上是 25 × 25）
  def star(cx, cy, r_out, r_in, rot):
    pts = []
    for i in range(8):
      a = math.radians(rot + i * 45)
      rr = r_out if i % 2 == 0 else r_in
      pts.append((cx + rr * math.sin(a), cy - rr * math.cos(a)))
    return pts
  s = star(0, 0, 13 * k, 2.8 * k, 45)
  facets = ''.join(poly([(0, 0), s[i - 1], s[i]], G['hi']) + poly([(0, 0), s[i], s[(i + 1) % 8]], G['light']) for i in range(0, 8, 2))
  o, n, b = 12.5 * k, 10 * k, 7 * k                         # 外框、凹槽、凹槽裡的平面（半邊長）
  stud = (f'<rect x="{f(-o)}" y="{f(-o)}" width="{f(2 * o)}" height="{f(2 * o)}" rx="{f(4 * k)}" fill="url(#band)" stroke="{G["outline"]}" stroke-width=".9"/>'
          f'<rect x="{f(-o + 1)}" y="{f(-o + 1)}" width="{f(2 * o - 2)}" height="{f(2 * o - 2)}" rx="{f(3.4 * k)}" fill="url(#stud)" fill-opacity=".55"/>'
          + poly([(-n, -n), (n, -n), (b, -b), (-b, -b)], G['deep']) + poly([(-n, -n), (-b, -b), (-b, b), (-n, n)], G['dark'])
          + poly([(n, n), (-n, n), (-b, b), (b, b)], G['light']) + poly([(n, n), (b, b), (b, -b), (n, -n)], G['mid'])
          + f'<rect x="{f(-b)}" y="{f(-b)}" width="{f(2 * b)}" height="{f(2 * b)}" fill="{G["dark"]}"/>'
          + facets + poly(s, 'none', stroke=G['dark'], stroke_width='.5', stroke_opacity='.6')
          + f'<circle r="{f(1.6 * k)}" fill="{G["hi"]}"/>')
  body = [
    f'<path d="{ring(R, RI)}" fill="url(#band)" fill-rule="evenodd"/>',
    circle(R - 1.8, G['hi'], 1.2, .75),                                                     # 外緣高光
    circle(RI + 2.4, G['deep'], .7, .6), circle(RI + 3, G['hi'], .5, .6),                    # 溝槽
    circle(R - .6, G['outline'], 1.2),                                                      # 外緣描邊
    circle(RI + .4, G['outline'], .9, .8),                                                  # 內緣
  ] + [at(a, (R + RI) / 2, f'<g transform="rotate({-a})">{stud}</g>') for a in DIAG]   # 轉回來：每一顆都和卡框上一樣正放、上面受光
  return svg('金框', defs, body)


# ===== 閃耀：水晶帶、淡紫飾條，斜角是方形寶石和兩旁的水晶尖刺 =====
def crystal():
  defs = [lin('band', [(0, CR['hi']), (.5, CR['mid']), (1, CR['lav'])])]
  shades = [CR['light'], CR['mid'], CR['hi'], CR['blue'], CR['lav'], CR['light'], CR['mid'], CR['hi']]
  body = [f'<path d="{ring(R, RI)}" fill="url(#band)" fill-rule="evenodd"/>']
  # 刻面：外緣和裡面一圈之間的鋸齒三角形，顏色輪流（和卡框一樣半透明）
  n, r1, r2 = 44, R - .6, R - 5.2
  pt = lambda r, i: (C0 + r * math.sin(2 * math.pi * i / n), C0 - r * math.cos(2 * math.pi * i / n))
  for i in range(n):
    body.append(poly([pt(r1, i), pt(r1, i + 1), pt(r2, i + .5)], shades[i % 8], fill_opacity='.55'))
    body.append(poly([pt(r2, i + .5), pt(r1, i + 1), pt(r2, i + 1.5)], shades[(i + 3) % 8], fill_opacity='.55'))
  body += [circle(RI + 2.2, CR['lav'], 2), circle(RI + 2.2, CR['hi'], .8, .9),              # 內側的淡紫飾條
           circle(R - 1.4, CR['hi'], 1.4, .9), circle(R - .6, CR['outline'], 1.2, .8), circle(RI + .4, CR['outline'], .8, .7)]
  # 方形寶石：外框四片梯形（上亮、左次亮、右暗、下最暗），中間金字塔四片三角形（卡框左上角那顆，縮小一點）
  o, i_ = 10, 3.6
  oo = [(-o, -o), (o, -o), (o, o), (-o, o)]
  ii = [(-o + i_, -o + i_), (o - i_, -o + i_), (o - i_, o - i_), (-o + i_, o - i_)]
  gem = (poly([oo[0], oo[1], ii[1], ii[0]], CR['hi']) + poly([oo[0], ii[0], ii[3], oo[3]], CR['mid'])
         + poly([oo[1], oo[2], ii[2], ii[1]], CR['dark']) + poly([oo[3], ii[3], ii[2], oo[2]], CR['lav'])
         + poly([ii[0], ii[1], (0, 0)], CR['light']) + poly([ii[0], (0, 0), ii[3]], CR['blue'])
         + poly([ii[1], ii[2], (0, 0)], CR['deep']) + poly([ii[3], (0, 0), ii[2]], CR['dark'])
         + poly(oo, 'none', stroke=CR['outline'], stroke_width='.6', stroke_opacity='.6')
         + poly(ii, 'none', stroke=CR['outline'], stroke_width='.4', stroke_opacity='.6'))
  spike = (poly([(-4.5, 0), (0, 7), (0, 0)], CR['hi']) + poly([(0, 0), (0, 7), (4.5, 0)], CR['dark'])
           + poly([(-4.5, 0), (0, 7), (4.5, 0)], 'none', stroke=CR['outline'], stroke_width='.6', stroke_opacity='.7'))
  for a in DIAG:
    body += [at(a - 15, RI + .3, spike), at(a + 15, RI + .3, spike), at(a, (R + RI) / 2, f'<g transform="rotate({-a})">{gem}</g>')]
  return svg('閃耀', defs, body)


for name, text in [('bronze', basic(BRONZE, '銅框')), ('silver', basic(SILVER, '銀框')), ('gold', gold()), ('shiny', crystal())]:
  with open(os.path.join(OUT, f'deck-slot-ring-{name}.svg'), 'w', encoding='utf8') as fp:
    fp.write(text)
  print(f'icons/tcg/deck-slot-ring-{name}.svg')
