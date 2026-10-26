"""從 HoYoLAB wiki（七聖召喚・牌桌，menu 46）下載所有牌桌（Card Box）對局時的背景圖。
存到 images/boards/<牌桌名稱>.png（1920×1080），清單（名稱、英文名稱、來源網址）存在同資料夾的 清單.json。
列表上的 icon_url 只是 256×256 的小圖，大圖在每一頁的「Gallery」裡。
已經下載過的檔案會跳過；重新執行就能補上 wiki 新增的牌桌。
  python reference/fetch-card-boxes.py
"""
import json, os, re, urllib.request

API = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/'
HEADERS = {'Content-Type': 'application/json', 'x-rpc-language': 'zh-tw', 'x-rpc-wiki_app': 'genshin',
           'Referer': 'https://wiki.hoyolab.com/', 'User-Agent': 'Mozilla/5.0'}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'images', 'boards')


def fetch(path, body=None, lang='zh-tw'):
  data = json.dumps(body).encode() if body else None
  req = urllib.request.Request(API + path, data=data, headers={**HEADERS, 'x-rpc-language': lang})
  with urllib.request.urlopen(req, timeout=30) as r:
    return json.load(r)['data']


def listing(lang):
  # 逐頁抓到空為止
  entries, n = [], 1
  while True:
    data = fetch('get_entry_page_list', {'filters': [], 'menu_id': '46', 'page_num': n, 'page_size': 50, 'use_es': True}, lang)
    if not data['list']:
      return entries
    entries += data['list']
    n += 1


def gallery(entry_id):
  # 詳細頁裡 Gallery 模組的圖（目前每個牌桌只有一張）
  page = fetch('entry_page?entry_page_id=' + entry_id)['page']
  urls = []
  for m in page['modules']:
    for c in m['components']:
      if c['component_id'].startswith('gallery'):
        urls += [i['img'] for i in json.loads(c['data']).get('list', []) if i.get('img')]
  return urls


entries = listing('zh-tw')
name_en = {e['entry_page_id']: e['name'] for e in listing('en-us')}
print(f'wiki 上有 {len(entries)} 個牌桌')

os.makedirs(OUT, exist_ok=True)
boards = []
for e in sorted(entries, key=lambda e: int(e['entry_page_id'])):
  name = re.sub(r'[\\/:*?"<>|]', '_', e['name']).strip()
  for i, url in enumerate(gallery(e['entry_page_id'])):
    ext = os.path.splitext(url.split('?')[0])[1] or '.png'
    boards.append({'file': name + (f'-{i + 1}' if i else '') + ext, 'name': e['name'],
                   'name_en': name_en.get(e['entry_page_id'], ''), 'entry_page_id': e['entry_page_id'], 'url': url})

for b in boards:
  path = os.path.join(OUT, b['file'])
  if os.path.exists(path) and os.path.getsize(path) > 0:
    print('已有', b['file'])
    continue
  with urllib.request.urlopen(urllib.request.Request(b['url'], headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
    data = r.read()
  with open(path + '.part', 'wb') as f:
    f.write(data)
  os.replace(path + '.part', path)
  print('下載', b['file'], len(data) // 1024, 'KB')

with open(os.path.join(OUT, '清單.json'), 'w', encoding='utf-8') as f:
  json.dump(boards, f, ensure_ascii=False, indent=2)
