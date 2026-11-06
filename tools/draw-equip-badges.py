"""裝備格的徽章（天賦、武器、聖遺物）：米白圓底＋淺棕一圈＋深棕外框，右邊一個小尖角（指向卡牌）；中間是深色的符號。
座標：圓心 (45,45)，外框外緣半徑 43；照使用者截圖量的（截圖的外緣半徑約 46.5px，比例 0.925）。"""
import math, sys, io, os, re

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons", "tcg")
C = 45.0
R_OUT = 43.0
RIM_W = 2.8            # 深棕外框
BAND_W = 4.6           # 淺棕那一圈
DISC_R = R_OUT - RIM_W - BAND_W   # 35.6


def f(v):
    s = ('%.2f' % v).rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def pt(x, y):
    return f'{f(x)},{f(y)}'


def outline_path(r):
    """圓（半徑 r）＋右邊的尖角：尖角從 −27° 到 +22°，尖端在 1.13r、−1° 的地方，兩邊微微內凹"""
    a1, a2 = math.radians(-27), math.radians(22)
    p1 = (C + r * math.cos(a1), C + r * math.sin(a1))
    p2 = (C + r * math.cos(a2), C + r * math.sin(a2))
    tip = (C + r * 1.165, C - r * 0.02)
    # 控制點：從圓上順著切線出去一點，再往尖端收
    t1 = (-math.sin(a1), math.cos(a1))        # 順時針的切線
    t2 = (-math.sin(a2), math.cos(a2))
    k = r * 0.16
    c1 = (p1[0] + t1[0] * k, p1[1] + t1[1] * k)
    c2 = (tip[0] - r * 0.12, tip[1] - r * 0.06)
    c3 = (tip[0] - r * 0.12, tip[1] + r * 0.07)
    c4 = (p2[0] - t2[0] * k, p2[1] - t2[1] * k)
    return (f'M{pt(*p1)}C{pt(*c1)} {pt(*c2)} {pt(*tip)}C{pt(*c3)} {pt(*c4)} {pt(*p2)}'
            f'A{f(r)},{f(r)} 0 1 1 {pt(*p1)}Z')


def badge(symbol, ink_id, ink, comment):
    mid = R_OUT - RIM_W / 2
    return f'''<!-- {comment}
     座標：圓心 (45,45)、外框外緣半徑 43；右邊的尖角指向卡牌（css/tcg/full-match.css 的 .equip-badge）。由 tools/draw-equip-badges.py 產生 -->
<svg xmlns="http://www.w3.org/2000/svg" width="98" height="90" viewBox="0 0 98 90">
  <defs>
    <linearGradient id="band" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9c9ad"/>
      <stop offset="1" stop-color="#c7b393"/>
    </linearGradient>
    <radialGradient id="disc" gradientUnits="userSpaceOnUse" cx="43" cy="40" r="{f(DISC_R + 2)}">
      <stop offset="0" stop-color="#f4eee3"/>
      <stop offset=".72" stop-color="#efe6d5"/>
      <stop offset="1" stop-color="#e2d5bd"/>
    </radialGradient>
    <linearGradient id="{ink_id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="{ink[0]}"/>
      <stop offset="1" stop-color="{ink[1]}"/>
    </linearGradient>
  </defs>
  <!-- 外框（深棕）和淺棕那一圈，連同右邊的尖角 -->
  <path d="{outline_path(mid)}" fill="url(#band)" stroke="#94806a" stroke-width="{f(RIM_W)}" stroke-linejoin="miter" stroke-miterlimit="12"/>
  <!-- 米白的圓底，內緣一圈淡淡的陰影 -->
  <circle cx="45" cy="45" r="{f(DISC_R)}" fill="url(#disc)"/>
  <circle cx="45" cy="45" r="{f(DISC_R - .6)}" fill="none" stroke="#b9a483" stroke-opacity=".35" stroke-width="1.2"/>
{symbol}
</svg>
'''


def star_path(cx, cy, a, b, c=0.32):
    """四角星：左右半寬 a、上下半高 b，四邊往內凹（二次曲線的控制點在 (±c·a, ±c·b)）"""
    pts = [(0, -b), (a, 0), (0, b), (-a, 0)]
    ctl = [(c * a, -c * b), (c * a, c * b), (-c * a, c * b), (-c * a, -c * b)]
    d = f'M{pt(cx + pts[0][0], cy + pts[0][1])}'
    for i in range(4):
        q = ctl[i]
        p = pts[(i + 1) % 4]
        d += f'Q{pt(cx + q[0], cy + q[1])} {pt(cx + p[0], cy + p[1])}'
    return d + 'Z'


# ---------------- 天賦：三顆四角星（大的在左下、中的在右上、小的在上面），中間兩道淡淡的連線 ----------------
def talent():
    s = 0.925
    def at(dx, dy):
        return C + dx * s, C + dy * s
    big = at(-5.5, 9.5)
    med = at(21, -11)
    small = at(-3, -27.5)
    lines = [
        (at(0.5, -22), at(10.5, -16)),
        (at(12.5, -7), at(5.5, -1)),
    ]
    line_svg = ''.join(f'<path d="M{pt(*p)}L{pt(*q)}"/>' for p, q in lines)
    stars = ''.join(f'<path d="{star_path(x, y, a * s, b * s)}"/>' for (x, y), a, b in [
        (big, 25, 26.5), (med, 13.3, 15.8), (small, 7.8, 8.4)])
    sym = (f'  <g stroke="#cfc6be" stroke-width="1.9" stroke-linecap="round">{line_svg}</g>\n'
           f'  <g fill="url(#ink)">{stars}</g>')
    return badge(sym, 'ink', ('#5d5482', '#544a74'), '裝備格：天賦（三顆四角星）')


# ---------------- 武器：盾牌（外框、往內一道淺一點的線）＋斜著蓋在上面的劍（劍尖朝左下，四周一圈米白的空隙） ----------------
def weapon():
    s = 0.925
    def at(x, y):          # 截圖的座標 → 這張圖的座標（截圖的圓心在 (58,66)）
        return C + (x - 58) * s, C + (y - 66) * s
    # 盾牌（截圖座標）：上緣 y=44.5、左緣 x=37、右緣 x=80，下面兩道弧收到 (58.5, 94)
    top, left, right, bottom = 44.5, 37.0, 80.0, 94.0
    knee = 64.0
    midx = (left + right) / 2
    def shield(inset):
        l, r_, t = left + inset, right - inset, top + inset
        k = knee
        b = bottom - inset * 1.9
        rr = 2.2
        return (f'M{pt(*at(l, t + rr))}Q{pt(*at(l, t))} {pt(*at(l + rr, t))}'
                f'L{pt(*at(r_ - rr, t))}Q{pt(*at(r_, t))} {pt(*at(r_, t + rr))}'
                f'L{pt(*at(r_, k))}C{pt(*at(r_, k + 12 - inset))} {pt(*at(midx + 13.5 - inset * .6, bottom - 8 - inset))} {pt(*at(midx, b))}'
                f'C{pt(*at(midx - 13.5 + inset * .6, bottom - 8 - inset))} {pt(*at(l, k + 12 - inset))} {pt(*at(l, k))}Z')
    # 劍：沿著 x+y=125.5 那條斜線（截圖座標），u 是從劍尖往劍柄的方向
    O = at(62.75, 62.75)
    blade_hw, guard = 4.9, (4.6, 9.6, 11.8)
    def frame(d):
        return f'<g transform="translate({pt(*O)}) rotate(-45) scale({f(s)})">{d}</g>'
    sword = (f'<path d="M5.2,{f(-blade_hw)}L-35.5,{f(-blade_hw)}Q-40,-2.2 -43.2,0.4Q-40,2.6 -35.5,{f(blade_hw)}L5.2,{f(blade_hw)}Z"/>'
             f'<rect x="{f(guard[0])}" y="{f(-guard[2])}" width="{f(guard[1] - guard[0])}" height="{f(guard[2] * 2)}" rx="1.6"/>'
             f'<rect x="9" y="-1.95" width="17.8" height="3.9" rx="1"/>'
             f'<circle cx="29.6" cy="-0.4" r="3.8"/>')
    sym = (f'  <path d="{shield(0)}" fill="url(#ink)"/>\n'
           f'  <path d="{shield(3.4)}" fill="none" stroke="#938c99" stroke-width="2.3" stroke-linejoin="round"/>\n'
           f'  <!-- 劍：先畫一圈米白（和圓底同色）當作和盾牌之間的空隙，再填深色 -->\n'
           f'  {frame(f"<g fill=\"#efe6d5\" stroke=\"#efe6d5\" stroke-width=\"4.6\" stroke-linejoin=\"round\">{sword}</g>")}\n'
           f'  {frame(f"<g fill=\"url(#ink)\">{sword}</g>")}')
    return badge(sym, 'ink', ('#625c6c', '#58525f'), '裝備格：武器（盾牌和劍）')


# ---------------- 聖遺物：上面兩瓣連成一塊、下面兩片圓瓣，中間鏤空一顆四角星（往下接一道縫）；
#                   左右兩個尖角，上面一個尖頂、下面一個尖墜；上面兩瓣裡各一道淺一點的線 ----------------
def _A(dx, dy, flip=False):
    s = 0.925
    return pt(C + (-dx if flip else dx) * s, C + dy * s)


def _half(flip):
    """右半邊（flip 時是左半邊）的外框：從尖頂往下繞到下瓣底、沿著縫往上、沿著星的邊回到星的上尖"""
    P = lambda dx, dy: _A(dx, dy, flip)
    return [
        f'C{P(0.8, -32.2)} {P(3.6, -31.4)} {P(4.6, -29.6)}',          # 尖頂的圓頂
        f'C{P(5.4, -28.2)} {P(6.9, -27.2)} {P(8.5, -26.3)}',          # 帽簷往外翹
        f'C{P(6.4, -25.5)} {P(4.2, -24.8)} {P(3, -23.3)}',            # 帽簷下緣收回脖子
        f'L{P(2.9, -21.6)}',
        f'C{P(7.5, -21.4)} {P(13.2, -19.6)} {P(16.6, -15.6)}',        # 上瓣的頂
        f'C{P(19.8, -11.8)} {P(21.8, -6.5)} {P(23.6, -1.6)}',         # 上瓣的外緣
        f'C{P(24.6, 0.2)} {P(26.6, 1.2)} {P(29, 1.7)}',               # 尖角
        f'C{P(26.4, 2.6)} {P(23.6, 3)} {P(21.8, 4.2)}',
        f'C{P(21.4, 9)} {P(20.4, 13)} {P(16.4, 16.4)}',               # 下瓣的外緣
        f'C{P(13.6, 19)} {P(10.4, 21.2)} {P(7.6, 20.9)}',             # 下瓣底
        f'C{P(5.8, 20.6)} {P(5.2, 18.4)} {P(4.6, 15.6)}',             # 縫的牆
        f'C{P(3.9, 12.6)} {P(2.6, 10.6)} {P(2.9, 8.6)}',
        f'C{P(4.6, 4.6)} {P(9, 2.4)} {P(14.6, 0.5)}',                 # 星的右下邊 → 右尖
        f'C{P(9.5, -1.6)} {P(5.2, -4.4)} {P(3.6, -8)}',               # 星的右上邊
        f'C{P(2.4, -10.4)} {P(1.2, -12)} {P(0.25, -13.4)}',           # 星的上尖
    ]


def _reverse(segs, start, flip):
    """把一串 C/L 指令倒過來走（給左半邊用）：回傳從最後一點走回 start 的指令"""
    pts = [tuple(float(v) for v in start.split(','))]
    cmds = []
    for sgm in segs:
        nums = [float(v) for v in re.findall(r'-?\d+(?:\.\d+)?', sgm)]
        xy = [(nums[i], nums[i + 1]) for i in range(0, len(nums), 2)]
        cmds.append((sgm[0], xy))
        pts.append(xy[-1])
    out = []
    for i in range(len(cmds) - 1, -1, -1):
        kind, xy = cmds[i]
        prev = pts[i]
        if kind == 'C':
            out.append(f'C{pt(*xy[1])} {pt(*xy[0])} {pt(*prev)}')
        else:
            out.append(f'L{pt(*prev)}')
    return out


def artifact():
    top = _A(0, -34)
    right = _half(False)
    left = _half(True)
    left_start = top
    # 左半邊：同樣的形狀鏡像，倒過來從星的上尖走回尖頂
    left_rev = _reverse(left, left_start, True)
    body = f'M{top}' + ''.join(right) + f'L{_A(-0.25, -13.4)}' + ''.join(left_rev) + 'Z'
    P = _A
    bot = (f'M{P(-2.1, 16.4)}Q{P(0, 15)} {P(2.1, 16.4)}L{P(2.3, 21.4)}'
           f'C{P(4.6, 21.5)} {P(7.4, 21.6)} {P(9.4, 22.3)}'
           f'C{P(8.2, 23.4)} {P(7.4, 24)} {P(6.8, 24.9)}'
           f'C{P(4.4, 27)} {P(1.6, 30.2)} {P(0, 33.6)}'
           f'C{P(-1.6, 30.2)} {P(-4.4, 27)} {P(-6.8, 24.9)}'
           f'C{P(-7.4, 24)} {P(-8.2, 23.4)} {P(-9.4, 22.3)}'
           f'C{P(-7.4, 21.6)} {P(-4.6, 21.5)} {P(-2.3, 21.4)}Z')
    lines = []
    for flip in (False, True):
        Q = lambda dx, dy: _A(dx, dy, flip)
        lines.append(f'M{Q(4.6, -17.8)}C{Q(9.5, -17.4)} {Q(13.6, -14.6)} {Q(15.6, -10.5)}C{Q(17.2, -7.2)} {Q(18.2, -4)} {Q(18.8, -1.4)}')
        lines.append(f'M{Q(18, 7.6)}C{Q(17.6, 11.6)} {Q(15, 15.4)} {Q(11, 17.6)}')
    sym = (f'  <g fill="url(#ink)"><path d="{body}"/><path d="{bot}"/></g>\n'
           f'  <g fill="none" stroke="#8f7c88" stroke-width="1.3" stroke-linecap="round">'
           + ''.join(f'<path d="{d}"/>' for d in lines) + '</g>')
    return badge(sym, 'ink', ('#6c5764', '#604d59'), '裝備格：聖遺物（四瓣圍著鏤空的四角星）')


if __name__ == '__main__':
    for name, fn in [('talent', talent), ('weapon', weapon), ('artifact', artifact)]:
        io.open(os.path.join(OUT, f'equip-{name}.svg'), 'w', encoding='utf-8', newline='\n').write(fn())
    print('ok')
