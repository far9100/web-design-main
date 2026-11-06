"""產生 data/card-index.js：所有角色牌的清單（牌組編輯下方那一排、圓形頭像用，js/tcg/decks.js）。
資料來自 art/<系列>/list.json（名稱、生命值、元素、陣營）和卡圖本身（臉的位置）。
直接雙擊打開網頁時讀不到 .json，所以整理成一般的 <script>。

  C:\\Users\\fartw\\miniconda3\\envs\\cardgen\\python.exe tools/make-card-index.py [--faces 資料夾名…] [--sheet 檢查圖.jpg]

順序照遊戲裡牌組編輯的排法：元素（冰、水、火、雷、風、岩、草）→ 一般角色在前、愚人眾和魔物在後 → 上架順序。
臉的位置以官方頭像為準：tools/match-wiki-faces.py 把 wiki 的 Avatar Icon 對回卡圖，寫進 data/card-index.js，這裡會沿用。
新卡（還沒對過）才用本地的 Florence-2 找（reference/local/setup.md 的 conda 環境 cardgen，不用網路），之後再跑一次 match-wiki-faces.py；
--faces：重新找那幾張的臉（例如 --faces Shenhe Klee；寫 --faces all 全部重找）。
FACE_FIX 是手動指定的臉（自動找錯的卡），永遠優先。
--sheet：把每張卡裁出來的圓形頭像拼成一張總覽，方便一眼看出哪張裁歪了。
"""
import json
import os
import re
import sys
from unittest.mock import patch

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ART = os.path.join(ROOT, 'art')
OUT = os.path.join(ROOT, 'data/card-index.js')
MODEL = os.path.join(os.path.expanduser('~'), 'models', 'microsoft--Florence-2-large')
ELEMENTS = {'冰元素': 'cryo', '水元素': 'hydro', '火元素': 'pyro', '雷元素': 'electro', '風元素': 'anemo', '岩元素': 'geo', '草元素': 'dendro'}
ORDER = list(ELEMENTS.values())
ZOOM = 2.2                                         # 頭像的直徑 = 臉寬 × ZOOM（和 js/tcg/decks.js 的 FACE_ZOOM 一樣）

# 手動指定臉的卡：[中心 x, 中心 y, 臉寬]（卡圖寬、高的比例）。官方頭像對得上的不用寫（見 tools/match-wiki-faces.py）
FACE_FIX = {
}


# ------------------------------------------------------------------ 找臉（Florence-2）
_flo = None


def florence():
  global _flo
  if _flo is None:
    import torch
    from transformers import AutoModelForCausalLM, AutoProcessor
    from transformers.dynamic_module_utils import get_imports

    def no_flash(path):                            # Windows 沒有 flash_attn，Florence-2 的程式會 import 它
      return [i for i in get_imports(path) if i != 'flash_attn']
    dev = 'cuda' if torch.cuda.is_available() else 'cpu'
    dtype = torch.float16 if dev == 'cuda' else torch.float32
    with patch('transformers.dynamic_module_utils.get_imports', no_flash):
      model = AutoModelForCausalLM.from_pretrained(MODEL, trust_remote_code=True, torch_dtype=dtype,
                                                   attn_implementation='eager').to(dev).eval()
      proc = AutoProcessor.from_pretrained(MODEL, trust_remote_code=True)
    _flo = (model, proc, dev, dtype)
  return _flo


def ground(image, phrase):
  import torch
  model, proc, dev, dtype = florence()
  task = '<CAPTION_TO_PHRASE_GROUNDING>'
  inputs = proc(text=task + phrase, images=image, return_tensors='pt').to(dev, dtype)
  with torch.no_grad():
    ids = model.generate(input_ids=inputs['input_ids'], pixel_values=inputs['pixel_values'],
                         max_new_tokens=256, num_beams=3, do_sample=False)
  text = proc.batch_decode(ids, skip_special_tokens=False)[0]
  return proc.post_process_generation(text, task=task, image_size=image.size)[task].get('bboxes', [])


def find_face(path):
  """「臉」的框取最大的；找不到（魔物、機關）退回「頭」，再找不到就用卡圖上半部的中間"""
  from PIL import Image
  img = Image.open(path).convert('RGB')
  W, H = img.size
  for phrase, lo, hi, k in (('face', .08, .6, 1), ('head', .1, .8, .7)):    # 頭的框比臉大，換算成臉寬
    ok = [((x1 - x0) / W, x0, y0, x1, y1) for x0, y0, x1, y1 in ground(img, phrase)
          if lo <= (x1 - x0) / W <= hi and (y0 + y1) / 2 < H * .8]
    if ok:
      w, x0, y0, x1, y1 = max(ok)
      cy = (y0 + y1) / 2 if phrase == 'face' else y0 + (y1 - y0) * .55
      return [round((x0 + x1) / 2 / W, 4), round(cy / H, 4), round(w * k, 4)], phrase
  return [.5, .3, .3], 'none'


# ------------------------------------------------------------------ 清單
def read_cards():
  cards = []
  for series in sorted(os.listdir(ART)):
    listing = os.path.join(ART, series, 'list.json')
    if not os.path.exists(listing):
      continue
    for e in json.load(open(listing, encoding='utf8')):
      folder = e['folder']
      if not os.path.exists(os.path.join(ART, folder, 'background.png')):
        print('沒有卡圖，略過：', folder)
        continue
      element = next((ELEMENTS[v] for v in e.get('element', []) if v in ELEMENTS), None)
      camp = e.get('camp', [])
      cards.append({
        'card': folder, 'name': e['name'], 'hp': int(e.get('hp') or 0), 'element': element, 'camp': camp,
        'weapon': e.get('weapon', []),
        '_monster': all(c in ('愚人眾', '魔物') for c in camp) if camp else False,
        '_id': int(e.get('entry_page_id') or 0),
      })
  cards.sort(key=lambda c: (ORDER.index(c['element']) if c['element'] in ORDER else len(ORDER), c['_monster'], c['_id']))
  return cards


def load_faces():
  if not os.path.exists(OUT):
    return {}
  m = re.search(r'window\.CARD_INDEX = (\[.*\]);', open(OUT, encoding='utf8').read(), re.S)
  return {c['card']: c['face'] for c in json.loads(m.group(1))} if m else {}


def write(cards):
  rows = [json.dumps({k: v for k, v in c.items() if not k.startswith('_')}, ensure_ascii=False) for c in cards]
  with open(OUT, 'w', encoding='utf8') as f:
    f.write('// 所有角色牌的清單（牌組編輯下方那一排、圓形頭像，js/tcg/decks.js 用），排列順序就是畫面上的順序。\n')
    f.write('// 由 tools/make-card-index.py 從 art/*/list.json 產生，不要手改（重新執行會蓋掉）：\n')
    f.write('//   card 卡片資料夾（art/ 底下）、name 名稱、hp 生命值、element 元素、camp 陣營、weapon 武器、\n')
    f.write('//   face 卡圖裡臉的位置 [中心 x, 中心 y, 臉寬]（卡圖寬、高的比例；和官方 wiki 的頭像同一塊，tools/match-wiki-faces.py 對出來的）\n')
    f.write('window.CARD_INDEX = [\n  ' + ',\n  '.join(rows) + '\n];\n')


def sheet(cards, out):
  """每張卡照 decks.js 的算法裁成圓形頭像，排成 12 欄的總覽"""
  from PIL import Image, ImageDraw
  size, cols = 120, 12
  rows = (len(cards) + cols - 1) // cols
  board = Image.new('RGB', (cols * size, rows * (size + 18)), (40, 46, 58))
  mask = Image.new('L', (size, size), 0)
  ImageDraw.Draw(mask).ellipse((2, 2, size - 3, size - 3), fill=255)
  for i, c in enumerate(cards):
    img = Image.open(os.path.join(ART, c['card'], 'background.png')).convert('RGB')
    W, H = img.size
    cx, cy, fw = c['face']
    d = fw * W * ZOOM
    tile = img.crop((int(cx * W - d / 2), int(cy * H - d / 2), int(cx * W + d / 2), int(cy * H + d / 2))).resize((size, size))
    x, y = (i % cols) * size, (i // cols) * (size + 18)
    board.paste(tile, (x, y), mask)
    ImageDraw.Draw(board).text((x + 4, y + size + 2), c['card'].split('/')[-1][:18], fill=(230, 220, 200))
  board.save(out, quality=90)
  print('檢查圖', out)


args = sys.argv[1:]
sheet_out = None
if '--sheet' in args:
  i = args.index('--sheet')
  sheet_out = args[i + 1]
  del args[i:i + 2]
redo = set()
if '--faces' in args:
  i = args.index('--faces')
  redo = set(args[i + 1:])
cards = read_cards()
faces = load_faces()
for c in cards:
  key, short = c['card'], c['card'].split('/')[-1]
  if key in FACE_FIX:
    c['face'] = FACE_FIX[key]
  elif key in faces and short not in redo and 'all' not in redo:
    c['face'] = faces[key]
  else:
    c['face'], how = find_face(os.path.join(ART, key, 'background.png'))
    print(f'找臉 {key:45s} {how:5s} {c["face"]}', flush=True)
write(cards)
print('寫入', os.path.normpath(OUT), len(cards), '張')
if sheet_out:
  sheet(cards, sheet_out)
