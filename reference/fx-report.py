"""特效對照的成品：reference/fx-probe.mjs 錄的影格 ＋ 錄影的逐格畫面 → docs/full-match-compare/fx/
  python reference/fx-report.py 本專案影格資料夾 錄影畫面根資料夾
錄影畫面根資料夾底下要有各情境的 v-秒數.png（reference/video-frames.mjs … 2304x1440 抽的），子資料夾名寫在 SCENES。
每個情境輸出 <情境>.png（上排錄影、下排本專案，同一個起點）和 <情境>.webp（本專案正常速度的短片，15 fps）；
另外 elements.png（八種元素的投射物和命中）、borders.png（八種元素的邊框特效）。
對齊：攻擊類用「技能橫幅第一次亮起」那一格當 0（錄影的 t0 也是橫幅出現），其他用動作開始。
攻擊類（第五輪）改用「特效本身最亮的那一刻」對齊：('peak', 方框) 在錄影和本專案的同一個方框（960×540 影格的座標）裡，
找第一張比開頭亮很多的影格（命中的白光、爆發的閃光、卡牌變白），兩邊的這一刻對在一起。
原因：機器忙的時候，技能開始後的頭幾格會晚幾百毫秒才畫出來（橫幅亮起的時間每次差 0.2–0.6 秒），用橫幅對齊不準。
爆發卡面裡的動畫照指示不做，所以爆發本來就不能用橫幅對齊。
第五輪另外有 throws.png／bursts.png（八種元素的戰技丟牌、爆發）。
同一個情境可以錄好幾次（資料夾 <情境>、<情境>~2、<情境>~3…）：機器忙的時候 screencast 一秒只有幾格，
每一次各自對齊之後合在一起：影格最多的那一次是主要的（短片也用它），對照圖每一格先用它的、附近沒有才用其他次最接近的那一張。
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

ours, vroot = sys.argv[1], sys.argv[2]
out = 'docs/full-match-compare/fx'
os.makedirs(out, exist_ok=True)
font = lambda n: ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', n)

# 情境：錄影子資料夾、錄影起點、間隔、格數、裁切（舞台座標）、本專案的對齊方式（banner-own／banner-opp／秒數）、說明
SCENES = {
    'normal': ('na', 78.2, 1 / 15, 24, (560, 60, 1560, 980), ('peak', (544, 296, 626, 436)), '普通攻擊：雅珂達「見機行矢」（物理）打菈烏瑪（01:18；對齊命中的白光）'),
    'skill': ('dense-laumaE', 63.2, 1 / 15, 24, (560, 60, 1560, 980), ('peak', (334, 102, 416, 243)), '元素戰技：菈烏瑪「聖言述詠・終宵永眠」（草）打雅珂達（01:03.2 起；對齊命中的白光）'),
    'burst': ('dense-furQ2', 193.6, 1 / 15, 12, (300, 100, 1400, 925), ('peak', (439, 102, 521, 243)), '元素爆發：芙寧娜「萬眾狂歡」（水）（03:13.6 起；對齊目標上的白光；卡面裡的動畫照指示不做）'),
    'skill2': ('dense-colS', 406.233, 1 / 15, 24, (300, 60, 1500, 1000), ('peak', (334, 102, 416, 243)), '元素戰技：哥倫比婭「萬古潮汐」（水）打雅珂達（06:46.2 起；對齊命中的白光）'),
    'jburst': ('dense-jahQ2', 217.6, 1 / 15, 20, (450, 120, 1450, 870), ('peak', (334, 102, 416, 243)), '元素爆發：雅珂達「秘器・獵人的七道具」（風）打菈烏瑪（03:37.6 起；對齊攻擊者的白金閃光）'),
    'lburst': ('dense-laumaQ', 334.4, .1, 24, (600, 60, 1700, 1000), ('peak', (544, 296, 626, 436), 20), '沒有傷害的元素爆發：菈烏瑪（05:34.4 起；對齊卡牌變白）'),
    'moonfx': ('dense-colP', 409.567, 1 / 15, 14, (300, 60, 1400, 885), 0, '哥倫比婭被動「借汝月光」的追加傷害：月環、上方的青白閃光（06:49.6）'),
    'golden': ('dense-passiveD', 48.9, 1 / 15, 16, (500, 380, 1400, 980), 0, '角色效果發動的金光：哥倫比婭的被動（00:48）'),
    'play': ('dense-play1', 104.6, .1, 16, (0, 0, 1920, 1080), 'play-own', '我方打出的牌：繽紛馬卡龍（01:44）'),
    'oppplay': ('dense-play2', 110.7, .1, 16, (0, 0, 1920, 1080), 'play-opp', '對方打出的牌：涅朵奇卡（01:50）'),
    'summon': ('dense-summon2', 245.8, .1, 16, (400, 60, 1700, 1000), 0, '召喚物：沙龍成員的結束階段（水、穿透自傷）（04:05）'),
    'status': ('dense-statusTrig', 234.8, 1 / 15, 16, (400, 60, 1700, 1000), 0, '出戰狀態：霜林聖域的結束階段（草）（03:54）'),
}


def lum(d, i, box):
    im = Image.open(os.path.join(d, f'{i + 1:04d}.jpg')).convert('L').crop(box).resize((40, 20))
    return sum(im.getdata()) / 800


def bright_at(paths, times, box, rise=40):
    """第一張比開頭亮 rise 以上的影格的時間（paths 是 960×540 的影格）"""
    lv = [sum(Image.open(p).convert('L').resize((960, 540)).crop(box).resize((40, 20)).getdata()) / 800 for p in paths]
    for t, v in zip(times, lv):
        if v - lv[0] > rise:
            return t
    return None


def video_peak(vf, v0, span, box, rise=40):
    """錄影這一段（v0 起 span 秒）在 box 裡最亮的那一刻：先把錄影畫面縮成 960×540（去掉上下黑邊）再量"""
    sel = [(t, p) for t, p in vf if v0 - .01 <= t <= v0 + span + .01]
    tmp = []
    for t, p in sel:
        im = Image.open(p).convert('RGB')
        if im.size == (2304, 1440):
            im = im.crop((0, 72, 2304, 1368))
        q = os.path.join(os.path.dirname(p), 'half', os.path.basename(p))   # 縮小的暫存（另一個資料夾，不會被當成錄影畫面）
        if not os.path.exists(q):
            os.makedirs(os.path.dirname(q), exist_ok=True)
            im.resize((960, 540)).save(q)
        tmp.append(q)
    t = bright_at(tmp, [x[0] for x in sel], box, rise)
    return None if t is None else t - v0


def align(d, times, how, vpeak=None):
    if isinstance(how, tuple) and how[0] == 'peak':  # 特效最亮的那一刻對到錄影的那一刻
        t = bright_at([os.path.join(d, f'{i + 1:04d}.jpg') for i in range(len(times))], times, how[1], *how[2:])
        return 0 if t is None or vpeak is None else t - times[0] - vpeak
    if isinstance(how, tuple):                      # （橫幅, 秒數）：橫幅亮起後再過幾秒
        return align(d, times, how[0]) + how[1]
    if not isinstance(how, str):
        return how
    box = {'banner-own': (60, 95, 320, 156), 'banner-opp': (635, 95, 913, 156), 'play-own': (118, 95, 250, 323), 'play-opp': (709, 96, 841, 324)}[how]
    base = lum(d, 0, box)
    for i in range(len(times)):
        if lum(d, i, box) - base > 18:
            return times[i] - times[0]
    # 看不出橫幅亮起時才用網頁記下的時刻（marks.json）：screencast 的時間戳和網頁的時鐘差了約 0.3 秒，所以只當備用
    mk = os.path.join(d, 'marks.json')
    if how.startswith('banner') and os.path.exists(mk):
        marks = [m for m in json.load(open(mk)) if m.get('k') == 'banner']
        if marks:
            return marks[0]['t'] - times[0] + .3
    return 0


def video_frames(vdir):
    return sorted((float(f[2:-4]), os.path.join(vdir, f)) for f in os.listdir(vdir) if f.startswith('v-') and f.endswith('.png'))


summary = []
for name, (vsub, v0, step, count, crop, how, title) in SCENES.items():
    if not os.path.exists(os.path.join(ours, name, 'frames.json')):
        continue
    vf = video_frames(os.path.join(vroot, vsub))
    vpeak = video_peak(vf, v0, count * step, *how[1:]) if isinstance(how, tuple) and how[0] == 'peak' else None
    if vpeak is not None:
        print('  ', name, 'video peak +%.3f' % vpeak)
    pool, runs = [], []                             # 所有錄的那幾次：（對齊後的秒數, 影格路徑, 第幾次）
    for k in range(1, 10):
        dk = os.path.join(ours, name) if k == 1 else os.path.join(ours, f'{name}~{k}')
        if not os.path.exists(os.path.join(dk, 'frames.json')):
            continue
        tk = json.load(open(os.path.join(dk, 'frames.json')))
        sk = align(dk, tk, how, vpeak)
        print('  ', name, 'run', k, 'shift', round(sk, 3), 'frames', len(tk))
        runs.append((len(tk), k, dk, tk, sk))
        pool += [(t - tk[0] - sk, os.path.join(dk, f'{i + 1:04d}.jpg'), k) for i, t in enumerate(tk)]
    _, best, d, times, shift = max(runs)            # 影格最多的那一次
    W = 260
    H = int(W * (crop[3] - crop[1]) / (crop[2] - crop[0]))
    cols = 8
    rows = (count + cols - 1) // cols
    sheet = Image.new('RGB', (cols * W + 70, rows * (2 * H + 24) + 44), '#0d1014')
    dr = ImageDraw.Draw(sheet)
    dr.text((8, 8), title, fill='#fff', font=font(22))
    for k in range(count):
        cx, cy = 70 + (k % cols) * W, 44 + (k // cols) * (2 * H + 24)
        if k % cols == 0:
            dr.text((6, cy + H // 2 - 12), '錄影', fill='#f3dfb0', font=font(18))
            dr.text((6, cy + H + H // 2 - 12), '本專案', fill='#f3dfb0', font=font(18))
        t = v0 + k * step
        near = min(vf, key=lambda x: abs(x[0] - t)) if vf else None
        if near and abs(near[0] - t) < .035:
            v = Image.open(near[1]).convert('RGB')
            if v.size == (2304, 1440):
                v = v.crop((0, 72, 2304, 1368))
            sheet.paste(v.resize((1920, 1080)).crop(crop).resize((W, H)), (cx, cy))
        first = [x for x in pool if x[2] == best and abs(x[0] - k * step) <= step * .75]   # 先用主要的那一次（各次之間會差一兩格）
        near = min(first or pool, key=lambda x: abs(x[0] - k * step))
        o = Image.open(near[1]).convert('RGB').resize((1920, 1080)).crop(crop).resize((W, H))
        sheet.paste(o, (cx, cy + H))
        dr.text((cx + 3, cy + 2 * H + 3), f'+{k * step:.2f}s', fill='#ff0', font=font(14))
        if abs(near[0] - k * step) > step * .75:      # 那個時間附近沒有錄到：標出實際用的是哪一刻
            dr.text((cx + 3, cy + H + 3), f'約{near[0]:+.2f}s', fill='#f88', font=font(13))
    sheet.save(os.path.join(out, f'{name}.png'), optimize=True)
    # 短片：本專案正常速度，15 fps
    frames, durs, last = [], [], None
    for i, t0 in enumerate(times):
        if last is not None and t0 - last < 1 / 15 and i != len(times) - 1:
            continue
        frames.append(Image.open(os.path.join(d, f'{i + 1:04d}.jpg')).convert('RGB').resize((1920, 1080)).crop(crop).resize((640, int(640 * (crop[3] - crop[1]) / (crop[2] - crop[0])))))
        durs.append(67 if last is None else max(30, int((t0 - last) * 1000)))
        last = t0
    if frames:
        durs = durs[1:] + [900]
        frames[0].save(os.path.join(out, f'{name}.webp'), save_all=True, append_images=frames[1:], duration=durs, loop=0, quality=62, method=4)
    summary.append({'scene': name, 'title': title, 'video_t0': v0, 'step': step, 'align_shift': round(shift, 3), 'frames': len(frames), 'main_run': best, 'pooled_frames': len(pool)})
    print(name, 'shift', round(shift, 3), 'frames', len(frames))

# 八種元素：飛行中、命中、命中後、數字
els = ['physical', 'pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro']
names = {'physical': '物理', 'pyro': '火', 'hydro': '水', 'electro': '雷', 'cryo': '冰', 'anemo': '風', 'geo': '岩', 'dendro': '草'}
W, H = 300, 200
marks = [.16, .24, .3, .36, .5, .9]
sheet = Image.new('RGB', (len(marks) * W + 70, len(els) * H), '#0d1014')
dr = ImageDraw.Draw(sheet)
for r, el in enumerate(els):
    d = os.path.join(ours, f'el-{el}')
    if not os.path.exists(os.path.join(d, 'frames.json')):
        continue
    t = json.load(open(os.path.join(d, 'frames.json')))
    dr.text((8, r * H + H // 2 - 14), names[el], fill='#f3dfb0', font=font(24))
    for c, m in enumerate(marks):
        i = min(range(len(t)), key=lambda j: abs(t[j] - t[0] - m))
        im = Image.open(os.path.join(d, f'{i + 1:04d}.jpg')).convert('RGB').resize((1920, 1080)).crop((690, 110, 1290, 510)).resize((W, H))
        sheet.paste(im, (70 + c * W, r * H))
        dr.text((70 + c * W + 4, r * H + 4), f'+{t[i] - t[0]:.2f}s', fill='#ff0', font=font(14))
sheet.save(os.path.join(out, 'elements.png'), optimize=True)
b = Image.new('RGB', (4 * 420, 2 * 330), '#0d1014')
dr = ImageDraw.Draw(b)
for k, el in enumerate(els):
    p = os.path.join(ours, f'border-{el}.png')
    if not os.path.exists(p):
        continue
    im = Image.open(p).convert('RGB').crop((640, 520, 1320, 1054)).resize((420, 330))
    b.paste(im, ((k % 4) * 420, (k // 4) * 330))
    dr.text(((k % 4) * 420 + 8, (k // 4) * 330 + 6), names[el], fill='#ff0', font=font(24))
b.save(os.path.join(out, 'borders.png'), optimize=True)

# 第五輪：八種元素的戰技（丟牌）和爆發，每種取幾個時間點（從那段的開始算）
for kind, marks, crop in (('skill', [.72, .87, .95, 1.02, 1.12, 1.3], (560, 60, 1560, 1000)), ('burst', [1.2, 1.36, 1.5, 1.66, 1.8, 2.05], (560, 60, 1560, 1000))):
    W, H = 300, 282
    sheet = Image.new('RGB', (len(marks) * W + 70, len(els) * H), '#0d1014')
    dr = ImageDraw.Draw(sheet)
    found = False
    for r, el in enumerate(els):
        d = os.path.join(ours, f'{kind}-{el}')
        if not os.path.exists(os.path.join(d, 'frames.json')):
            continue
        found = True
        t = json.load(open(os.path.join(d, 'frames.json')))
        dr.text((8, r * H + H // 2 - 14), names[el], fill='#f3dfb0', font=font(24))
        for c, m in enumerate(marks):
            i = min(range(len(t)), key=lambda j: abs(t[j] - t[0] - m))
            im = Image.open(os.path.join(d, f'{i + 1:04d}.jpg')).convert('RGB').resize((1920, 1080)).crop(crop).resize((W, H))
            sheet.paste(im, (70 + c * W, r * H))
            dr.text((70 + c * W + 4, r * H + 4), f'+{t[i] - t[0]:.2f}s', fill='#ff0', font=font(14))
    if found:
        sheet.save(os.path.join(out, 'throws.png' if kind == 'skill' else 'bursts.png'), optimize=True)
json.dump(summary, open(os.path.join(out, 'fx.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('done')
