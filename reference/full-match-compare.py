"""把 reference/full-match-nodes.mjs 的結果拼成對照圖和動圖：
  python reference/full-match-compare.py 錄影畫面資料夾 [raw 資料夾，預設 docs/full-match-compare/raw] [輸出，預設 docs/full-match-compare]
錄影畫面資料夾裡要有 v-秒數.png（reference/video-frames.mjs ... 2304x1440 產生的原尺寸畫面，會裁成 16:9 的牌桌）。
每個節點輸出：
  <id>.png   上排：錄影｜我們的畫面（操作中）；下排：我們的畫面（操作後）｜操作前後局面的差異（引擎的狀態，不是看圖猜的）
  <id>.webp  正常速度的錄影（screencast 影格，10 fps、640 寬）
  states.json 每個節點的前後局面與差異
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

video_dir = sys.argv[1]
raw = sys.argv[2] if len(sys.argv) > 2 else 'docs/full-match-compare/raw'
out = sys.argv[3] if len(sys.argv) > 3 else 'docs/full-match-compare'
font = lambda n: ImageFont.truetype('C:/Windows/Fonts/msjh.ttc', n)
nodes = json.load(open(os.path.join(raw, 'nodes.json'), encoding='utf8'))


def video_frame(t):
  im = Image.open(os.path.join(video_dir, f'v-{t:g}.png')).convert('RGB')
  if im.size == (2304, 1440):
    im = im.crop((0, 72, 2304, 1368))      # 錄影是 16:10，上下各 72px 黑邊
  return im.resize((960, 540), Image.LANCZOS)


def diff(a, b):
  """兩個 H.state() 的差異，一行一句"""
  lines = []
  for k in ('round', 'phase', 'turn', 'winner'):
    if a[k] != b[k]:
      lines.append(f'{k}：{a[k]} → {b[k]}')
  if a['pending'] != b['pending']:
    lines.append(f"待選：{a['pending'] or '無'} → {b['pending'] or '無'}")
  for who, (pa, pb) in enumerate(zip(a['players'], b['players'])):
    side = '我方' if who == 0 else '對方'
    if pa['active'] != pb['active']:
      lines.append(f"{side}出戰：{pa['chars'][pa['active']]['name']} → {pb['chars'][pb['active']]['name']}")
    if pa['dice'] != pb['dice']:
      lines.append(f"{side}骰子：{pa['dice']} → {pb['dice']}")
    if len(pa['hand']) != len(pb['hand']) or pa['hand'] != pb['hand']:
      gone = [x for x in pa['hand'] if x not in pb['hand']]
      new = [x for x in pb['hand'] if x not in pa['hand']]
      lines.append(f"{side}手牌：{len(pa['hand'])} → {len(pb['hand'])}" + (f"（少了 {'、'.join(gone)}）" if gone else '') + (f"（多了 {'、'.join(new)}）" if new else ''))
    for ca, cb in zip(pa['chars'], pb['chars']):
      parts = []
      if ca['hp'] != cb['hp']: parts.append(f"生命 {ca['hp']}→{cb['hp']}")
      if ca['energy'] != cb['energy']: parts.append(f"充能 {ca['energy']}→{cb['energy']}")
      if ca['alive'] != cb['alive']: parts.append('被擊倒')
      if ca['aura'] != cb['aura']: parts.append(f"附著 {ca['aura'] or '無'}→{cb['aura'] or '無'}")
      if ca['statuses'] != cb['statuses']: parts.append(f"狀態 {ca['statuses'] or '無'}→{cb['statuses'] or '無'}")
      if parts: lines.append(f"{side}{ca['name']}：" + '，'.join(parts))
    for zone, label in (('combat', '出戰狀態'), ('summons', '召喚物'), ('supports', '支援')):
      if pa[zone] != pb[zone]:
        lines.append(f"{side}{label}：{'、'.join(pa[zone]) or '無'} → {'、'.join(pb[zone]) or '無'}")
  return lines


def text_panel(lines, title):
  im = Image.new('RGB', (960, 540), '#1d2229')
  d = ImageDraw.Draw(im)
  d.text((24, 18), title, fill='#f3dfb0', font=font(26))
  y = 64
  for line in lines:
    while line and y < 520:
      cut = line[:44]
      d.text((24, y), cut, fill='#e8edf2', font=font(21))
      line = line[44:]
      y += 30
  return im


def label(im, text):
  d = ImageDraw.Draw(im)
  d.rectangle((0, 0, 960, 40), fill=(0, 0, 0))
  d.text((14, 6), text, fill='#ffffff', font=font(22))
  return im


summary = []
for n in nodes:
  if n.get('failed'):
    summary.append({'id': n['id'], 'failed': n['failed']})
    continue
  key = next((s for s in n['shots'] if s != 'after'), 'after')
  ours = Image.open(os.path.join(raw, f"{n['id']}-{key}.png")).convert('RGB').resize((960, 540), Image.LANCZOS)
  after = Image.open(os.path.join(raw, f"{n['id']}-after.png")).convert('RGB').resize((960, 540), Image.LANCZOS)
  lines = diff(n['before'], n['after'])
  canvas = Image.new('RGB', (1920, 1080 + 60), '#0d1014')
  d = ImageDraw.Draw(canvas)
  d.text((20, 12), f"{n['id']}　{n['title']}", fill='#ffffff', font=font(30))
  t = n['video']
  canvas.paste(label(video_frame(t), f'錄影 {int(t // 60):02d}:{t % 60:04.1f}'), (0, 60))
  canvas.paste(label(ours, f'本專案（{key}）' + ('　情境注入' if n.get('injected') else '')), (960, 60))
  canvas.paste(label(after, '本專案（操作後）'), (0, 600))
  canvas.paste(text_panel(lines or ['（局面沒有改變）'], '操作前 → 後（引擎狀態）'), (960, 600))
  canvas.save(os.path.join(out, f"{n['id']}.png"), optimize=True)
  if n.get('video2'):
    v2 = video_frame(n['video2'])
    second = n.get('second') or next((x for x in ('rewards', 'paused') if x in n['shots']), None)
    extra = Image.open(os.path.join(raw, f"{n['id']}-{second}.png")).convert('RGB').resize((960, 540), Image.LANCZOS) if second else after
    pair = Image.new('RGB', (1920, 540))
    pair.paste(label(v2, f"錄影 {int(n['video2'] // 60):02d}:{n['video2'] % 60:04.1f}"), (0, 0))
    pair.paste(label(extra, f'本專案（{second or "after"}）'), (960, 0))
    pair.save(os.path.join(out, f"{n['id']}-2.png"), optimize=True)
  # 動圖：正常速度的 screencast 影格，取 10 fps
  rec = os.path.join(raw, f"{n['id']}-rec")
  times = json.load(open(os.path.join(rec, 'frames.json')))
  frames, durations, last = [], [], None
  for i, t0 in enumerate(times):
    if last is not None and t0 - last < .1 and i != len(times) - 1:
      continue
    frames.append(Image.open(os.path.join(rec, f'{i + 1:04d}.jpg')).convert('RGB').resize((640, 360), Image.LANCZOS))
    durations.append(100 if last is None else max(40, int((t0 - last) * 1000)))
    last = t0
  if frames:
    durations = durations[1:] + [1200]
    frames[0].save(os.path.join(out, f"{n['id']}.webp"), save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=60, method=4)
  summary.append({'id': n['id'], 'title': n['title'], 'video': n['video'], 'injected': n.get('injected'), 'seconds': n.get('seconds'),
                  'frames': len(frames), 'diff': lines, 'errors': n.get('errors', []), 'before': n['before'], 'after': n['after']})
  print(n['id'], len(frames), 'frames', round(sum(durations) / 1000, 1), 's')
json.dump(summary, open(os.path.join(out, 'states.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
