"""重新繪製四種卡框（向量圖）：images/frames/frame-{bronze,silver,gold,shiny}.svg
以及同一套框的骰子版：images/dice/frames/frame-{bronze,silver,gold,shiny}.svg（正方形 DIE×DIE，骰面 = 這張框 + 骰面的圖）
外觀照 HoYoLAB wiki 七聖召喚角色牌的框（https://wiki.hoyolab.com/pc/genshin/aggregate/17）重畫，不再是從截圖摳出來的圖：
  銅、銀：原作的基礎邊框（細框、四角內側是大圓角加兩個小耳朵），換成銅色、銀色
  金：動態卡面的金框（上方兩角是方形飾釘＋四芒星，下方兩角是大四芒星＋波浪托架）
  閃耀：流光卡面的水晶框（刻面水晶帶、上方兩角方形寶石、下方兩角內凹方形寶石＋深色橢圓、旁邊的水晶尖刺）
四種框的外形完全一樣：外緣都是同一個 420×720、圓角 OUTER_R 的圓角矩形（卡片座標；輸出成 840×1440）。
骰子版：同樣的畫法、同樣大小的飾物，外形換成 DIE×DIE 的正方形，而且完全對稱（卡片有上下，骰子沒有）：
  四邊的框條一樣寬（SQUARE_BAND），四個角都是卡片「左上角」的飾物；實際上只畫八分之一（上框條的左半、對角線以上），
  再沿對角線、左右、上下鏡像拼成整張，所以上下、左右、對角線都完全對稱。
DIE（200）比卡寬（420）小得多，所以框條和飾物在骰面上相對粗（整圈大約是卡片的兩倍），立體骰子轉動時邊框的光影才看得清楚，
小骰子（骰子欄 38px）也看得出是哪一種框。外緣的圓角另外縮成 DIE_R，維持邊長的 7.3%（骰子的外形不變）。

  python tools/draw-frames.py

座標都是卡片座標（420×720）；每種框只畫左邊兩個角，右邊用鏡像（<use> 左右翻轉）。
想改形狀就改下面各個 frame 函式裡的數字，重新執行。
"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'images', 'frames')
DICE_OUT = os.path.join(ROOT, 'images', 'dice', 'frames')
CW, CH = 420, 720                                                    # 卡片的大小：下面兩個角的飾物都照這個座標畫
CARD_R = 22                                                          # 卡片外緣的圓角
DIE = 200                                                            # 骰子版的邊長（同一個座標系）：飾物、框條、線條都照卡片的數字畫，
                                                                     # 所以 DIE 越小，框在骰面上越粗。原本 300，改成 200：整圈放大 1.5 倍
DIE_R = CARD_R * DIE / 300                                           # 骰子外緣的圓角：維持邊長的 7.3%（css/tcg/fx.css 的 --round、擲骰的物理都照這個）
W, H, OUTER_R = CW, CH, CARD_R
MIRROR = f'matrix(-1 0 0 1 {W} 0)'                                  # 左右翻轉


SQUARE_BAND = {'basic': 9.5, 'gold': 9, 'crystal': 12}             # 骰子版四邊框條的寬（卡片的上、下、左右各不一樣，取中間）
SQ = None                                                            # 骰子版：這次畫的框條寬；卡片是 None


def size(w, h):
  """換成 w×h 的外形（卡片 420×720、骰子 DIE×DIE）；外緣的圓角跟著換"""
  global W, H, MIRROR, OUTER_R
  W, H, MIRROR = w, h, f'matrix(-1 0 0 1 {w} 0)'
  OUTER_R = DIE_R if w == h else CARD_R


def bottom(parts):
  """下面那個角的飾物（照卡片座標 CH 畫）整組移到現在外形的底"""
  return parts if H == CH else [f'<g transform="translate(0,{f(H - CH)})">', *parts, '</g>']


def f(v):
  return f'{v:.2f}'.rstrip('0').rstrip('.')


def pts(*p):
  return ' '.join(f'{f(x)},{f(y)}' for x, y in p)


def poly(p, fill, **kw):
  extra = ''.join(f' {k.replace("_", "-")}="{v}"' for k, v in kw.items())
  return f'<polygon points="{pts(*p)}" fill="{fill}"{extra}/>'


def path(d, fill='none', **kw):
  extra = ''.join(f' {k.replace("_", "-")}="{v}"' for k, v in kw.items())
  return f'<path d="{d}" fill="{fill}"{extra}/>'


def rrect(x, y, w, h, r):
  """圓角矩形的 path（順時針）"""
  return (f'M{f(x + r)},{f(y)} H{f(x + w - r)} A{f(r)},{f(r)} 0 0 1 {f(x + w)},{f(y + r)} V{f(y + h - r)} '
          f'A{f(r)},{f(r)} 0 0 1 {f(x + w - r)},{f(y + h)} H{f(x + r)} A{f(r)},{f(r)} 0 0 1 {f(x)},{f(y + h - r)} '
          f'V{f(y + r)} A{f(r)},{f(r)} 0 0 1 {f(x + r)},{f(y)} Z')


def band(t, b, lr, r_in):
  """框條：外緣圓角矩形減掉插圖窗（evenodd）"""
  return rrect(0, 0, W, H, OUTER_R) + ' ' + rrect(lr, t, W - 2 * lr, H - t - b, r_in)


def lin(id, x1, y1, x2, y2, stops):
  s = ''.join(f'<stop offset="{o}" stop-color="{c}"/>' for o, c in stops)
  return f'<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="{f(x1)}" y1="{f(y1)}" x2="{f(x2)}" y2="{f(y2)}">{s}</linearGradient>'


def svg(defs, body, left_corners):
  """組成整張 SVG：body 畫整圈；left_corners 是左上、左下兩個角的飾物，右邊鏡像一份。
  骰子版（SQ）：left_corners 只有左上角；整張只取八分之一（上框條左半、對角線以上），沿對角線、左右、上下鏡像"""
  if SQ:
    e = .6                                                           # 拼接處多蓋一點，反鋸齒才不會留下細縫
    return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W * 2}" height="{H * 2}" viewBox="0 0 {W} {H}">\n'
            f'<defs>{"".join(defs)}<clipPath id="outer"><path d="{rrect(0, 0, W, H, OUTER_R)}"/></clipPath>'
            f'<clipPath id="eighth"><polygon points="{pts((-e, -e), (W / 2 + e, -e), (W / 2 + e, W / 2 + e + e))}"/></clipPath>'
            f'<g id="corners">{"".join(left_corners)}</g>\n'
            f'<g id="part" clip-path="url(#eighth)"><g clip-path="url(#outer)">\n{"".join(body)}\n<use href="#corners" xlink:href="#corners"/>\n</g></g>\n'
            f'<g id="quarter"><use href="#part" xlink:href="#part"/><use href="#part" xlink:href="#part" transform="matrix(0 1 1 0 0 0)"/></g></defs>\n'
            f'<use href="#quarter" xlink:href="#quarter"/>\n'
            f'<use href="#quarter" xlink:href="#quarter" transform="matrix(-1 0 0 1 {W} 0)"/>\n'
            f'<use href="#quarter" xlink:href="#quarter" transform="matrix(1 0 0 -1 0 {H})"/>\n'
            f'<use href="#quarter" xlink:href="#quarter" transform="matrix(-1 0 0 -1 {W} {H})"/>\n</svg>\n')
  return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{W * 2}" height="{H * 2}" viewBox="0 0 {W} {H}">\n'
          f'<defs>{"".join(defs)}<clipPath id="outer"><path d="{rrect(0, 0, W, H, OUTER_R)}"/></clipPath>'
          f'<g id="corners">{"".join(left_corners)}</g></defs>\n'
          f'<g clip-path="url(#outer)">\n{"".join(body)}\n<use href="#corners" xlink:href="#corners"/>\n'
          f'<use href="#corners" xlink:href="#corners" transform="{MIRROR}"/>\n</g>\n</svg>\n')


def star4(cx, cy, R, r, rot=0):
  """四芒星：4 個尖端（半徑 R）、4 個內凹點（半徑 r）；回傳 8 個點（尖、凹、尖、凹⋯⋯）"""
  import math
  out = []
  for k in range(8):
    a = math.radians(rot + k * 45)
    rr = R if k % 2 == 0 else r
    out.append((cx + rr * math.sin(a), cy - rr * math.cos(a)))
  return out


def star_facets(p, c, light, dark):
  """四芒星的刻面：每個尖端兩側各一片三角形，一亮一暗，看起來有稜線"""
  out = []
  for k in range(0, 8, 2):
    tip, l, r = p[k], p[k - 1], p[(k + 1) % 8]
    out.append(poly([c, l, tip], light))
    out.append(poly([c, tip, r], dark))
  return out


# ===== 銅、銀：原作的基礎邊框 =====
def basic(P):
  T, B, LR = (SQ, SQ, SQ) if SQ else (9.5, 9.5, 10)
  defs = [lin('rim', 0, 0, W, H, [(0, P['rim_hi']), (.5, P['rim']), (1, P['rim_lo'])]),
          lin('plate', 0, 0, W, H, [(0, P['plate_hi']), (1, P['plate'])])]
  body = [
    path(band(T, B, LR, 3), 'url(#plate)', fill_rule='evenodd'),                          # 框面（內側較深的一層）
    path(rrect(0, 0, W, H, OUTER_R) + ' ' + rrect(5.5, 5.5, W - 11, H - 11, OUTER_R - 5.5), 'url(#rim)', fill_rule='evenodd'),   # 外圈亮邊
    path(rrect(2, 2, W - 4, H - 4, OUTER_R - 2), stroke=P['hi'], stroke_width='.8', stroke_opacity='.8'),                    # 外圈上的高光線
    path(rrect(5.5, 5.5, W - 11, H - 11, OUTER_R - 5.5), stroke=P['line'], stroke_width='.6', stroke_opacity='.55'),        # 亮邊和框面的分界
    path(rrect(LR, T, W - 2 * LR, H - T - B, 3), stroke=P['line'], stroke_width='.7', stroke_opacity='.7'),               # 插圖窗邊
  ]
  # 四角內側：大圓角（半徑 29.5）把插圖窗的角吃掉一塊，兩端各有一個小耳朵
  def corner(flip_y):
    y = (lambda v: H - v) if flip_y else (lambda v: v)
    sweep = 0 if not flip_y else 1
    d = (f'M{f(LR - .5)},{f(y(T - .5))} H46 C44.5,{f(y(T - .5))} 44,{f(y(12))} 42.5,{f(y(13))} '
         f'A29.5,29.5 0 0 {sweep} 13,{f(y(42.5))} C12,{f(y(44))} {f(LR - .5)},{f(y(44.5))} {f(LR - .5)},{f(y(46))} Z')
    edge = (f'M46,{f(y(T))} C44.5,{f(y(T))} 44,{f(y(12))} 42.5,{f(y(13))} A29.5,29.5 0 0 {sweep} 13,{f(y(42.5))} '
            f'C12,{f(y(44))} {f(LR)},{f(y(44.5))} {f(LR)},{f(y(46))}')
    return [path(d, 'url(#plate)'), path(edge, stroke=P['line'], stroke_width='.7', stroke_opacity='.7')]
  return svg(defs, body, corner(False) + ([] if SQ else corner(True)))


# ===== 金：動態卡面的金框 =====
def gold():
  T, B, LR = (SQ, SQ, SQ) if SQ else (10, 11.5, 7)
  G = dict(outline='#5e3f10', deep='#8a6224', dark='#b08236', mid='#d8b05a', light='#f0d488', hi='#fff3c6')
  defs = [lin('g_band', 0, 0, W, H, [(0, G['light']), (.35, G['mid']), (.7, G['light']), (1, G['dark'])]),
          lin('g_stud', 0, 0, 36, 36, [(0, G['hi']), (.5, G['mid']), (1, G['dark'])]),
          lin('g_star', 0, 660, 40, 715, [(0, G['hi']), (1, G['mid'])])]
  body = [
    path(band(T, B, LR, 4), 'url(#g_band)', fill_rule='evenodd'),
    path(rrect(1.8, 1.8, W - 3.6, H - 3.6, OUTER_R - 1.8), stroke=G['hi'], stroke_width='1.2', stroke_opacity='.75'),       # 外緣高光
    path(rrect(LR - 2.2, T - 2.6, W - 2 * LR + 4.4, H - T - B + 5.2, 6), stroke=G['deep'], stroke_width='.7', stroke_opacity='.6'),   # 框條上的溝槽
    path(rrect(LR - 1.6, T - 2, W - 2 * LR + 3.2, H - T - B + 4, 5.5), stroke=G['hi'], stroke_width='.5', stroke_opacity='.6'),
    path(rrect(.6, .6, W - 1.2, H - 1.2, OUTER_R - .6), stroke=G['outline'], stroke_width='1.2'),
    path(rrect(LR, T, W - 2 * LR, H - T - B, 4), stroke=G['outline'], stroke_width='.9', stroke_opacity='.8'),
  ]
  # 左上：方形飾釘（圓角方塊 2..34）和框條連成一片（不另外描邊），中間凹下去一塊，凹槽裡一顆斜放的大四芒星；飾釘和插圖窗之間用圓弧接起來
  tl = [
    path(f'M{LR - .5},{T - .5} H46 C38,{T - .5} 34,14 34,21 V27 Q34,34.5 26.5,34.5 H21 C14,34.5 {LR - .5},38 {LR - .5},46 Z', 'url(#g_band)'),
    path(f'M46,{T} C38,{T} 34,14 34,21 V27 Q34,34.5 26.5,34.5 H21 C14,34.5 {LR},38 {LR},46', stroke=G['outline'], stroke_width='.9', stroke_opacity='.8'),
    path(rrect(5.5, 5.5, 25, 25, 5), 'url(#g_stud)', fill_opacity='.55'),                                        # 飾釘周圍微微隆起（不描邊，和框條連成一片）
    path(rrect(8, 8, 20, 20, 3.5), G['dark']),                                                                  # 凹槽：四面斜坡
    poly([(8, 8), (28, 8), (25, 11), (11, 11)], G['deep']), poly([(8, 8), (11, 11), (11, 25), (8, 28)], G['dark']),
    poly([(28, 28), (8, 28), (11, 25), (25, 25)], G['light']), poly([(28, 28), (25, 25), (25, 11), (28, 8)], G['mid']),
  ]
  s = star4(18, 18, 13, 2.8, rot=45)
  tl += star_facets(s, (18, 18), G['hi'], G['light']) + [poly(s, 'none', stroke=G['dark'], stroke_width='.5', stroke_opacity='.6'),
         f'<circle cx="18" cy="18" r="1.8" fill="{G["hi"]}"/>']

  # 左下：左緣從 y≈600 慢慢變寬、繞過大四芒星，接一段波浪往右，最後一個小尖角收進下緣（到 x≈116）
  yb = CH - B
  wave = (f'C{LR},628 11,646 14,656 C17,664 23,667 30,669 C38,682 42,694 52,697 C63,700 70,692.5 82,694.5 '
          f'C93,696.5 98,{yb - 1} 104,{yb - 2} L108.5,{yb - 5} L112,{yb - .5} C113,{yb} 114,{yb} 116,{yb}')
  bl_fill = f'M{LR - .5},600 L{LR},600 {wave} V{CH} H0 V600 Z'
  bl_edge = f'M{LR},600 {wave}'
  bl_groove = 'M11,640 C13,652 17,662 25,668 C33,674 39,688 47,698 C55,705 66,702 78,700 C88,698.5 96,702 102,705'
  s = star4(20, 690, 19.5, 6.8, rot=18)
  bl = [
    path(bl_fill, 'url(#g_band)'),
    path(bl_groove, stroke=G['deep'], stroke_width='.8', stroke_opacity='.55'),
    path(bl_groove, stroke=G['hi'], stroke_width='.5', stroke_opacity='.6', transform='translate(.6,.8)'),
    path(bl_edge, stroke=G['outline'], stroke_width='.9', stroke_opacity='.8'),
    poly(s, 'url(#g_star)'),
  ]
  bl += star_facets(s, (20, 690), G['hi'], G['mid']) + [poly(s, 'none', stroke=G['outline'], stroke_width='.7', stroke_opacity='.8'),
         f'<circle cx="20" cy="690" r="2.2" fill="{G["hi"]}"/>']
  return svg(defs, body, tl + ([] if SQ else bottom(bl)))


# ===== 閃耀：流光卡面的水晶框 =====
def crystal():
  T, B, LR = (SQ, SQ, SQ) if SQ else (14, 16.5, 9.5)
  C = dict(outline='#59618f', deep='#5f6898', dark='#8a93c2', lav='#c4c4ee', mid='#d6def6', light='#eef3ff', hi='#ffffff', blue='#b4d2f6')
  shades = [C['light'], C['mid'], C['hi'], C['blue'], C['lav'], C['light'], C['mid'], C['hi']]
  defs = [lin('c_band', 0, 0, W, H, [(0, C['hi']), (.5, C['mid']), (1, C['lav'])]),
          lin('c_corner', 0, 0, 0, 60, [(0, C['hi']), (1, C['mid'])]),                                            # 四角的水晶底座：亮白
          lin('c_corner_b', 0, 620, 0, CH, [(0, C['mid']), (.5, C['hi']), (1, C['light'])])]
  body = [path(band(T, B, LR, 5), 'url(#c_band)', fill_rule='evenodd')]

  # 水晶帶的刻面：外緣與內緣之間一排鋸齒三角形，顏色輪流
  def facets(edge_len, depth, along, k0):
    out, n, step = [], 0, 13
    x = 0
    while x < edge_len:
      a, b, m = along(x, 0), along(x + step, 0), along(x + step / 2, depth)
      a2, b2 = along(x + step / 2, depth), along(x + step * 1.5, depth)
      out.append(poly([a, b, m], shades[(k0 + n) % len(shades)], fill_opacity='.55'))         # 原作的刻面很淡：半透明疊在水晶帶上
      out.append(poly([m, b, b2], shades[(k0 + n + 3) % len(shades)], fill_opacity='.55'))
      x += step; n += 1
    return out
  d_t, d_s = T - 4.5, LR - 3
  body += facets(W, d_t, lambda u, v: (u, 1 + v), 0)
  body += facets(W, B - 4.5, lambda u, v: (W - u, H - 1 - v), 2)
  body += facets(H, d_s, lambda u, v: (1 + v, H - u), 4)
  body += facets(H, d_s, lambda u, v: (W - 1 - v, u), 6)
  body += [
    path(rrect(LR - 3, T - 3.2, W - 2 * LR + 6, H - T - B + 6.4, 7), stroke=C['lav'], stroke_width='2'),          # 內側的淡紫飾條
    path(rrect(LR - 3, T - 3.2, W - 2 * LR + 6, H - T - B + 6.4, 7), stroke=C['hi'], stroke_width='.8', stroke_opacity='.9'),
    path(rrect(1.4, 1.4, W - 2.8, H - 2.8, OUTER_R - 1.4), stroke=C['hi'], stroke_width='1.4', stroke_opacity='.9'),
    path(rrect(.6, .6, W - 1.2, H - 1.2, OUTER_R - .6), stroke=C['outline'], stroke_width='1.2', stroke_opacity='.8'),
    path(rrect(LR, T, W - 2 * LR, H - T - B, 5), stroke=C['outline'], stroke_width='.8', stroke_opacity='.7'),
  ]

  def gem_square(x0, y0, s, inner):
    """方形寶石：外框四片梯形（上亮、左次亮、右暗、下最暗），中間金字塔四片三角形"""
    x1, y1, a, b = x0 + s, y0 + s, x0 + inner, y0 + s - inner
    c0, c1 = (x0 + inner, y0 + inner), (x1 - inner, y1 - inner)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    ia, ib, ic, id_ = (c0[0], c0[1]), (c1[0], c0[1]), (c1[0], c1[1]), (c0[0], c1[1])
    o = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    return [
      poly([o[0], o[1], ib, ia], C['hi']), poly([o[0], ia, id_, o[3]], C['mid']),
      poly([o[1], o[2], ic, ib], C['dark']), poly([o[3], id_, ic, o[2]], C['lav']),
      poly([ia, ib, (cx, cy)], C['light']), poly([ia, (cx, cy), id_], C['blue']),
      poly([ib, ic, (cx, cy)], C['deep']), poly([id_, (cx, cy), ic], C['dark']),
      poly(o, 'none', stroke=C['outline'], stroke_width='.6', stroke_opacity='.6'), poly([ia, ib, ic, id_], 'none', stroke=C['outline'], stroke_width='.4', stroke_opacity='.6'),
    ]

  def spike(a, tip, b):
    """水晶尖刺：往插圖窗突出的三角形，分亮暗兩片"""
    m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    return [poly([a, tip, m], C['hi']), poly([m, tip, b], C['dark']), poly([a, tip, b], 'none', stroke=C['outline'], stroke_width='.6', stroke_opacity='.7')]

  # 左上：亮白的水晶底座裡一顆方形寶石（5..31）、上緣和左緣各一根尖刺
  tl = [path(f'M{LR - .5},{T - .5} H46 C40,{T - .5} 37,18 37,24 V31 Q37,37 31,37 H24 C18,37 {LR - .5},40 {LR - .5},46 Z', 'url(#c_corner)'),
        poly([(31, 4), (46, 4), (37, 14)], C['light']), poly([(4, 31), (14, 37), (4, 46)], C['mid']),             # 底座上的小刻面
        poly([(31, 31), (37, 24), (37, 31)], C['lav'], fill_opacity='.7'), poly([(31, 31), (24, 37), (31, 37)], C['mid']),
        path(f'M46,{T} C40,{T} 37,18 37,24 V31 Q37,37 31,37 H24 C18,37 {LR},40 {LR},46', stroke=C['outline'], stroke_width='.8', stroke_opacity='.7')]
  tl += spike((46, T - .5), (53, T + 8), (61, T - .5)) + spike((LR - .5, 48), (LR + 8, 55), (LR - .5, 63))
  tl += gem_square(5, 5, 26, 7)

  # 左下：深色橢圓墊底、內凹方形寶石（四邊往內彎）、左緣和下緣的尖刺
  yb = CH - B
  bl = [path(f'M{LR - .5},648 C{LR - .5},657 15,660 24,660 L48,662 C49,676 49,690 52,{yb + .5} V{CH} H0 V648 Z', 'url(#c_corner_b)'),
        path(f'M{LR},648 C{LR},657 15,660 24,660 L48,662 C49,676 49,690 52,{yb}', stroke=C['outline'], stroke_width='.8', stroke_opacity='.7'),
        f'<ellipse cx="26" cy="704" rx="22" ry="8.5" fill="{C["deep"]}" stroke="{C["outline"]}" stroke-width=".6"/>',
        f'<ellipse cx="26" cy="702.5" rx="18" ry="5.5" fill="{C["dark"]}" fill-opacity=".6"/>']
  bl += spike((LR - .5, 626), (LR + 8, 634), (LR - .5, 644)) + spike((56, yb + .5), (66, yb - 8), (78, yb + .5)) + spike((100, yb + .5), (106, yb - 5), (113, yb + .5))
  x0, y0, x1, y1, k = 5, 663, 47, 705, 6                              # 內凹方形：四邊各往內彎 k
  cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
  pillow = f'M{x0},{y0} Q{cx},{y0 + k} {x1},{y0} Q{x1 - k},{cy} {x1},{y1} Q{cx},{y1 - k} {x0},{y1} Q{x0 + k},{cy} {x0},{y0} Z'
  i0, i1 = (cx - 8, cy - 8), (cx + 8, cy + 8)
  ia, ib, ic, id_ = i0, (i1[0], i0[1]), i1, (i0[0], i1[1])
  # 外圈四片梯形照直線畫，再用內凹的寶石形狀裁切（四邊是曲線）
  defs.append(f'<clipPath id="pillow"><path d="{pillow}"/></clipPath>')
  bl += ['<g clip-path="url(#pillow)">',
         poly([(x0, y0), (x1, y0), ib, ia], C['hi']), poly([(x1, y0), (x1, y1), ic, ib], C['dark']),
         poly([(x1, y1), (x0, y1), id_, ic], C['lav']), poly([(x0, y1), (x0, y0), ia, id_], C['light']),
         poly([ia, ib, (cx, cy)], C['light']), poly([ia, (cx, cy), id_], C['blue']),
         poly([ib, ic, (cx, cy)], C['deep']), poly([id_, (cx, cy), ic], C['dark']),
         '</g>',
         path(pillow, 'none', stroke=C['outline'], stroke_width='.8'),
         poly([ia, ib, ic, id_], 'none', stroke=C['outline'], stroke_width='.5', stroke_opacity='.7')]
  return svg(defs, body, tl + ([] if SQ else bottom(bl)))


BRONZE = dict(outline='#4a2610', line='#6a3a1a', hi='#ffe2c2', rim_hi='#f8c89a', rim='#e2a06a', rim_lo='#c47e48',
              plate_hi='#c88a54', plate='#a86a38')
SILVER = dict(outline='#3c404e', line='#5a5f70', hi='#ffffff', rim_hi='#f8f9fc', rim='#dfe2ea', rim_lo='#bfc3cf',
              plate_hi='#c6cad6', plate='#a4a9b8')
def draw(kind, fn):
  """畫一種框；骰子版先設好那種框四邊的寬"""
  global SQ
  SQ = SQUARE_BAND[kind] if W == H else None
  return fn()


for out, (w, h) in [(OUT, (CW, CH)), (DICE_OUT, (DIE, DIE))]:
  size(w, h)
  os.makedirs(out, exist_ok=True)
  for name, text in [('bronze', draw('basic', lambda: basic(BRONZE))), ('silver', draw('basic', lambda: basic(SILVER))),
                     ('gold', draw('gold', gold)), ('shiny', draw('crystal', crystal))]:
    with open(os.path.join(out, f'frame-{name}.svg'), 'w', encoding='utf8') as fp:
      fp.write(text)
    print(os.path.relpath(os.path.join(out, f'frame-{name}.svg'), ROOT))
