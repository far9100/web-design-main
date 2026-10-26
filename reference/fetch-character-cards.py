"""從 HoYoLAB wiki（七聖召喚・角色牌，menu 17）下載所有角色牌的卡圖。
存到 images/cards/characters/<角色牌名稱>.png，清單（名稱、英文名稱、元素、武器、陣營、生命值、來源網址）存在同資料夾的 清單.json。
已經下載過的檔案會跳過；重新執行就能補上 wiki 新增的角色牌。
  python reference/fetch-character-cards.py
"""
import json, os, re, sys, urllib.request, concurrent.futures as cf

API = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/get_entry_page_list'
HEADERS = {'Content-Type': 'application/json', 'x-rpc-language': 'zh-tw', 'x-rpc-wiki_app': 'genshin',
           'Referer': 'https://wiki.hoyolab.com/', 'User-Agent': 'Mozilla/5.0'}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'images', 'cards', 'characters')


def page(n, lang):
  body = json.dumps({'filters': [], 'menu_id': '17', 'page_num': n, 'page_size': 50, 'use_es': True}).encode()
  req = urllib.request.Request(API, data=body, headers={**HEADERS, 'x-rpc-language': lang})
  with urllib.request.urlopen(req, timeout=30) as r:
    return json.load(r)['data']


def listing(lang):
  # 逐頁抓到空為止
  entries, n = [], 1
  while True:
    data = page(n, lang)
    if not data['list']:
      return entries
    entries += data['list']
    n += 1


def zh_name(entry_id):
  url = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/entry_page?entry_page_id=' + entry_id
  with urllib.request.urlopen(urllib.request.Request(url, headers=HEADERS), timeout=30) as r:
    return json.load(r)['data']['page']['name']


def values(item, key):
  return (item.get('filter_values', {}).get(key) or {}).get('values', [])


# 繁中的列表比英文的晚更新，少了最新的幾張：英文列表多出來的卡，名稱改查繁中的詳細頁（篩選欄位會是英文）
entries = listing('zh-tw')
known = {e['entry_page_id'] for e in entries}
english = listing('en-us')
name_en = {e['entry_page_id']: e['name'] for e in english}   # card-main 的資料夾用英文名稱
for e in english:
  if e['entry_page_id'] not in known:
    e['name'] = zh_name(e['entry_page_id'])
    entries.append(e)
    print('繁中列表還沒有：', e['name'])
print(f'wiki 上有 {len(entries)} 張角色牌')

os.makedirs(OUT, exist_ok=True)
cards, used = [], set()
for e in entries:
  # 檔名不能有的字元換成「_」；同名的卡在後面加上 entry id
  name = re.sub(r'[\\/:*?"<>|]', '_', e['name']).strip()
  if name in used:
    name = f'{name}-{e["entry_page_id"]}'
  used.add(name)
  ext = os.path.splitext(e['icon_url'].split('?')[0])[1] or '.png'
  cards.append({
    'file': name + ext, 'name': e['name'], 'name_en': name_en.get(e['entry_page_id'], ''), 'entry_page_id': e['entry_page_id'],
    'hp': e.get('display_field', {}).get('tcg_hp'),
    'element': values(e, 'card_character_element'), 'weapon': values(e, 'card_character_weapon_type'),
    'camp': values(e, 'card_character_camp'), 'obtain': values(e, 'card_character_obtaining_method'),
    'url': e['icon_url'],
  })


def download(c):
  path = os.path.join(OUT, c['file'])
  if os.path.exists(path) and os.path.getsize(path) > 0:
    return 'skip'
  req = urllib.request.Request(c['url'], headers={'User-Agent': 'Mozilla/5.0'})
  with urllib.request.urlopen(req, timeout=60) as r:
    data = r.read()
  with open(path + '.part', 'wb') as f:
    f.write(data)
  os.replace(path + '.part', path)
  return 'ok'


failed = []
with cf.ThreadPoolExecutor(8) as pool:
  futures = {pool.submit(download, c): c for c in cards}
  for f in cf.as_completed(futures):
    try:
      f.result()
    except Exception as ex:
      failed.append((futures[f]['name'], str(ex)))

with open(os.path.join(OUT, '清單.json'), 'w', encoding='utf-8') as f:
  json.dump(cards, f, ensure_ascii=False, indent=1)
print(f'完成：{len(cards) - len(failed)} 張，失敗 {len(failed)} 張')
for name, err in failed:
  print('  失敗', name, err)
sys.exit(1 if failed else 0)
