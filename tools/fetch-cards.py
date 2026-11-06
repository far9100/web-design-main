"""從 HoYoLAB wiki 的七聖召喚・角色牌（https://wiki.hoyolab.com/pc/genshin/aggregate/17）抓卡圖，做成銅框的卡。
每張角色牌取詳細頁卡圖的第一張（Normal Skin，靜態 png；第二、三張 Dynamic / Lustrous Skin 是動圖，不用）。
這張圖本身沒有卡框，只有四個角是透明的圓角（420×720 上半徑約 34）；網頁的背景層會再放大 1.1 倍（depth 1 的 --sc），
圓角整個落在插圖窗外面、又被卡框蓋住，所以直接用、不用另外處理。

  python tools/fetch-cards.py

每張卡：art/invokation/<英文名>/background.png + card.js（只有角色名，銅框），並把資料夾加進 docs/cards.js 七聖召喚系列的 dirs。
重新執行只會補上 wiki 新增的卡：已經有的資料夾不會重新下載、也不會蓋掉 card.js（升級過的卡不會被改回銅框），
docs/cards.js 裡已有的順序也不動，新卡接在最後面（預設依 wiki 上架順序，舊的在前）。
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import urllib.request

API = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/'
HEADERS = {'Content-Type': 'application/json', 'x-rpc-wiki_app': 'genshin',
           'Referer': 'https://wiki.hoyolab.com/', 'User-Agent': 'Mozilla/5.0'}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))     # 專案根目錄
SERIES = os.path.join(ROOT, 'art', 'invokation')
CARDS_JS = os.path.join(ROOT, 'docs', 'cards.js')


def call(path, lang, body=None):
  req = urllib.request.Request(API + path, data=body and json.dumps(body).encode(), headers={**HEADERS, 'x-rpc-language': lang})
  with urllib.request.urlopen(req, timeout=30) as r:
    return json.load(r)['data']


def listing():
  # 英文列表最先更新（繁中的列表會少最新的幾張），逐頁抓到空為止
  entries, n = [], 1
  while True:
    page = call('get_entry_page_list', 'en-us', {'filters': [], 'menu_id': '17', 'page_num': n, 'page_size': 50, 'use_es': True})['list']
    if not page:
      return entries
    entries += page
    n += 1


def detail(e):
  # 繁中的詳細頁：角色名 + 卡圖（tcg 模組的 header_imgs，第一張是靜態卡圖）
  page = call('entry_page?entry_page_id=' + e['entry_page_id'], 'zh-tw')['page']
  # 有的卡 tcg 模組是空的：改用列表的縮圖（和第一張是同一張圖）
  imgs = [json.loads(c['data'] or '{}').get('header_imgs') or [] for m in page['modules'] for c in m['components'] if c['component_id'] == 'tcg']
  url = next((i[0]['img_url'] for i in imgs if i), None)
  if not url:
    print('  沒有 header_imgs，用列表縮圖：', page['name'])
    url = e['icon_url']
  return {'id': e['entry_page_id'], 'name': page['name'].strip(), 'name_en': e['name'].strip(), 'url': url}


def download(url, path):
  with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
    data = r.read()
  with open(path + '.part', 'wb') as f:
    f.write(data)
  os.replace(path + '.part', path)


entries = sorted(listing(), key=lambda e: int(e['entry_page_id']))
print(f'wiki 上有 {len(entries)} 張角色牌')

# 已經做過的卡：card.js 第一行記著 wiki 的 entry id
made = {}
for d in os.listdir(SERIES):
  js = os.path.join(SERIES, d, 'card.js')
  if os.path.isfile(js):
    m = re.search(r'entry_page_id=(\d+)', open(js, encoding='utf8').readline())
    if m:
      made[m.group(1)] = d
todo = [e for e in entries if e['entry_page_id'] not in made]
print(f'已經有 {len(made)} 張，要新增 {len(todo)} 張')

with cf.ThreadPoolExecutor(8) as pool:
  cards = list(pool.map(detail, todo))

# 已經用掉的資料夾名稱；下載失敗留下的資料夾沒有 card.js，不算（下次執行會用同一個名稱重抓）
used = {d for d in os.listdir(SERIES) if os.path.isfile(os.path.join(SERIES, d, 'card.js'))}
failed, added = [], []
for c in cards:
  # 資料夾：英文名轉小寫，非英數字元換成「-」；同名加 -2、-3⋯⋯
  base = re.sub(r'[^a-z0-9]+', '-', c['name_en'].lower()).strip('-') or 'card-' + c['id']
  folder, n = base, 1
  while folder in used:
    n += 1
    folder = f'{base}-{n}'
  used.add(folder)
  c['folder'] = folder
  added.append(c)


def make(c):
  dst = os.path.join(SERIES, c['folder'])
  os.makedirs(dst, exist_ok=True)
  ext = os.path.splitext(c['url'].split('?')[0])[1].lower() or '.png'
  download(c['url'], os.path.join(dst, 'background' + ext))
  with open(os.path.join(dst, 'card.js'), 'w', encoding='utf8') as f:
    f.write(f"// {c['name']} · 七聖召喚（{c['name_en']}）：https://wiki.hoyolab.com/pc/genshin/entry/{c['id']}  entry_page_id={c['id']}\n"
            f"// 卡圖 = wiki 詳細頁的第一張（Normal Skin），由 tools/fetch-cards.py 下載；銅框：只有一張圖\n"
            f"CARD({{ name: {json.dumps(c['name'], ensure_ascii=False)} }});\n")


ok = []
with cf.ThreadPoolExecutor(8) as pool:
  futures = {pool.submit(make, c): c for c in added}
  for f in cf.as_completed(futures):
    try:
      f.result()
      ok.append(futures[f])
    except Exception as ex:
      failed.append(futures[f])
      print('  失敗', futures[f]['name'], ex)
ok.sort(key=lambda c: int(c['id']))

# docs/cards.js：七聖召喚系列的 dirs 保留原本的順序，新卡接在後面
text = open(CARDS_JS, encoding='utf8').read()
m = re.search(r"(dir: 'Invokation',\s*dirs: \[)([^\]]*)(\])", text)
if not m:
  sys.exit("docs/cards.js 裡找不到 dir: 'Invokation' 的 dirs: [...]")
old = re.findall(r"'([^']+)'", m.group(2))
dirs = old + [c['folder'] for c in ok if c['folder'] not in old]
body = ''.join(f"\n      '{d}'," for d in dirs) + '\n    ' if dirs else ''
text = text[:m.start()] + m.group(1) + body + m.group(3) + re.sub(r'^( *\},) *//[^\n]*', r'\1', text[m.end():], count=1)   # 拿掉「目前沒有卡」的註解
with open(CARDS_JS, 'w', encoding='utf8') as f:
  f.write(text)

print(f'新增 {len(ok)} 張，失敗 {len(failed)} 張；七聖召喚系列共 {len(dirs)} 張')
sys.exit(1 if failed else 0)
