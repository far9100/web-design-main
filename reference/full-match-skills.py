"""reference/full-match-skills.mjs 的後半：把錄影和本專案的影格照「從技能橫幅出現起算的秒數」排成兩排，
並列出本專案的命中（damage 事件）時間，存成 skill-<id>.png 和 skills.json。
  python reference/full-match-skills.py 錄影畫面資料夾 輸出資料夾 間隔秒數 格數
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

video_dir, out, step, count = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4])
raw = json.load(open(os.path.join(out, 'raw', 'skills-raw.json'), encoding='utf8'))
font = lambda n: ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', n)
W, H = 320, 180
summary = []
for r in raw:
  if r.get('failed'):
    summary.append({'id': r['id'], 'failed': r['failed']})
    continue
  rec = os.path.join(out, 'raw', f"{r['id']}-rec")
  times = json.load(open(os.path.join(rec, 'frames.json')))
  start = next(m['at'] for m in r['marks'] if m['t'] == 'skill')
  hits = [round(m['at'] - start, 2) for m in r['marks'] if m['t'] == 'damage' and m['at'] >= start][:4]
  # screencast 的影格時間和網頁的時鐘有落差：改用「技能橫幅第一次出現在畫面上」的那一格當 0（和錄影的 t0 同一個定義）
  who = next(m['who'] for m in r['marks'] if m['t'] == 'skill')
  box = (121, 190, 641, 313) if who == 0 else (1270, 190, 1827, 313)
  box = tuple(int(v / 2) for v in box)                 # 影格是 960 寬
  def lum(i):
    im = Image.open(os.path.join(rec, f'{i + 1:04d}.jpg')).convert('L').crop(box).resize((40, 10))
    return sum(im.getdata()) / 400
  base = lum(0)
  first = next((i for i in range(len(times)) if times[i] >= start - .2 and lum(i) - base > 18), None)
  if first is not None:
    start = times[first]                               # hits 是網頁時鐘裡「skill 事件 → damage 事件開始」的秒數，不受這個位移影響
  sheet = Image.new('RGB', (count * W + 120, 2 * H + 70), '#0d1014')
  d = ImageDraw.Draw(sheet)
  d.text((10, 6), f"{r['id']}　{r['title']}　（每格 {step} 秒，0 = 技能橫幅出現；本專案 damage 事件開始：{', '.join(f'{h}s' for h in hits) or '無'}（之後還有投射物／特效，數字在命中時才跳出））", fill='#fff', font=font(20))
  d.text((10, 40 + H // 2), '錄影', fill='#f3dfb0', font=font(22))
  d.text((10, 40 + H + H // 2), '本專案', fill='#f3dfb0', font=font(22))
  for k in range(count):
    t = round(r['t0'] + k * step, 2)
    v = Image.open(os.path.join(video_dir, f'v-{t:g}.png')).convert('RGB')
    if v.size == (2304, 1440): v = v.crop((0, 72, 2304, 1368))
    sheet.paste(v.resize((W, H)), (120 + k * W, 40))
    target = start + k * step
    i = min(range(len(times)), key=lambda j: abs(times[j] - target))
    o = Image.open(os.path.join(rec, f'{i + 1:04d}.jpg')).convert('RGB').resize((W, H))
    sheet.paste(o, (120 + k * W, 40 + H))
    d.text((124 + k * W, 40 + 2 * H + 4), f'{k * step:.2f}s', fill='#9aa', font=font(16))
  sheet.save(os.path.join(out, f"skill-{r['id']}.png"), optimize=True)
  summary.append({'id': r['id'], 'title': r['title'], 'video_t0': r['t0'], 'hits_after_banner': hits, 'errors': r.get('errors', [])})
  print(r['id'], 'hits', hits)
json.dump(summary, open(os.path.join(out, 'skills.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
