"""從 HoYoLAB wiki 的七聖召喚・行動牌（https://wiki.hoyolab.com/pc/genshin/aggregate/18）抓裝備牌：武器、聖遺物、天賦。
事件骰子上的裝備貼紙（js/tcg/equip/*.js 的 defineEquip）用這裡的名稱、圖；效果文字是照這裡的原文改寫的（規則見 docs/tcg-rules.md）。

  python tools/fetch-equipment.py            武器、聖遺物（資料＋圖），天賦只寫資料
  python tools/fetch-equipment.py --talents  天賦也做圖

輸出：
  data/equipment-cards.js           網頁、測試載入的清單（id、種類、名稱、武器種類、天賦是誰的、原文）：效果還沒寫的卡也先登記（js/tcg/equip/catalog.js）
  docs/equipment-wiki.json          每張的 id、種類、名稱（繁中／英文）、武器種類、天賦的角色、原文（繁中／英文）、圖的網址。
                                    給寫效果、翻譯時參考，網頁不載入。新卡的繁中頁常常只有卡名、沒有說明，所以英文也存著
  images/equip/<id>.webp            卡圖（wiki 詳細頁的第一張，縮成寬 300）：編輯牌組下面那一排、貼紙詳情、骰面（js/tcg/dice.js 斜著貼上去）、
                                    裝備的小圖示都用這一張，不另外裁、不另外畫
id 是英文名的小寫連字號（例如 Skyward Harp → skyward-harp）。重新執行只補還沒有的圖；--force 全部重做。
"""
import concurrent.futures as cf
import html
import io
import json
import os
import re
import sys
import urllib.parse
import urllib.request

from PIL import Image

API = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/'
HEADERS = {'Content-Type': 'application/json', 'x-rpc-wiki_app': 'genshin',
           'Referer': 'https://wiki.hoyolab.com/', 'User-Agent': 'Mozilla/5.0'}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))     # 專案根目錄
OUT_JSON = os.path.join(ROOT, 'docs', 'equipment-wiki.json')
OUT_IMG = os.path.join(ROOT, 'images', 'equip')
OUT_CATALOG = os.path.join(ROOT, 'data', 'equipment-cards.js')
KINDS = {'Weapon': 'weapon', 'Artifact': 'artifact', 'Talent': 'talent'}
WEAPONS = {'Bow': '弓', 'Sword': '單手劍', 'Claymore': '雙手劍', 'Polearm': '長柄武器', 'Catalyst': '法器'}
FORCE = '--force' in sys.argv
TALENT_ART = '--talents' in sys.argv


def call(path, lang, body=None):
  req = urllib.request.Request(API + path, data=body and json.dumps(body).encode(), headers={**HEADERS, 'x-rpc-language': lang})
  with urllib.request.urlopen(req, timeout=30) as r:
    return json.load(r)['data']


def listing():
  entries, n = [], 1
  while True:
    page = call('get_entry_page_list', 'en-us', {'filters': [], 'menu_id': '18', 'page_num': n, 'page_size': 50, 'use_es': True})['list']
    if not page:
      return entries
    entries += page
    n += 1


def slug(name):
  name = re.sub(r"['’`「」\"]", '', name).lower()
  return re.sub(r'[^a-z0-9]+', '-', name).strip('-')


def text_of(desc):
  """說明的 HTML → 純文字（段落換行、去掉標籤和多餘的空白）"""
  desc = re.sub(r'</p>\s*<p[^>]*>', '\n', desc or '')
  desc = re.sub(r'<br\s*/?>', '\n', desc)
  desc = html.unescape(re.sub(r'<[^>]+>', '', desc))
  lines = [re.sub(r'[ \t ]+', ' ', line).strip() for line in desc.split('\n')]
  # 來源資料偶爾在全形括號、引號旁多一個半形空格（「 天賦」），去掉
  lines = [re.sub(r'(?<=[「『（【〔]) | (?=[」』）】〕。，、：；！？])', '', line) for line in lines]
  return '\n'.join(line for line in lines if line)


def page_info(eid, lang):
  page = call('entry_page?entry_page_id=' + eid, lang)['page']
  info = {'name': page['name'].strip(), 'text': '', 'weapon': '', 'chars': [], 'icon': '', 'art': ''}
  for module in page['modules']:
    for comp in module['components']:
      data = json.loads(comp['data'] or '{}') if comp['data'] else {}
      if comp['component_id'] == 'talent':
        items = data.get('list', [])
        if items:
          info['text'] = text_of(items[0].get('desc', ''))
      elif comp['component_id'] == 'tcg':
        imgs = data.get('header_imgs') or []
        if imgs:
          info['art'] = imgs[0]['img_url']
      elif comp['component_id'] == 'baseInfo':
        for item in data.get('list', []):
          for value in item.get('value', []):
            plain = re.sub('<[^>]+>', '', value).strip()
            if plain in WEAPONS:
              info['weapon'] = WEAPONS[plain]
            elif plain in WEAPONS.values():
              info['weapon'] = plain
            info['chars'] += [int(x) for x in re.findall(r'"ep_id":(\d+)[^}]*"menuId":"17"', value)]
            icon = re.search(r'"icon":"(https?://[^"]+)"[^}]*"menuId":""', value)
            if icon and not info['icon']:
              info['icon'] = icon.group(1)
  return info


def our_characters():
  """wiki 角色牌的 entry id → 角色路徑（art/invokation/<資料夾>/card.js 第一行記著 entry_page_id；只看小寫連字號的資料夾）"""
  found = {}
  base = os.path.join(ROOT, 'art', 'invokation')
  for folder in os.listdir(base):
    if folder != folder.lower() or '_' in folder:
      continue
    js = os.path.join(base, folder, 'card.js')
    if os.path.isfile(js):
      m = re.search(r'entry_page_id=(\d+)', open(js, encoding='utf8').readline())
      if m:
        found[int(m.group(1))] = 'invokation/' + folder
  return found


def detail(e):
  kind = next(KINDS[t] for t in e['filter_values']['card_action_tag']['values'] if t in KINDS)
  zh = page_info(e['entry_page_id'], 'zh-tw')
  en = page_info(e['entry_page_id'], 'en-us')
  return {
    'id': slug(e['name']), 'kind': kind, 'entry': int(e['entry_page_id']),
    'name': zh['name'], 'name_en': en['name'] or e['name'],
    'weapon': zh['weapon'] or en['weapon'], 'char_entries': sorted(set(zh['chars'] + en['chars'])),
    'text': zh['text'], 'text_en': en['text'],
    'art': zh['art'] or en['art'], 'icon': en['icon'] or zh['icon'],
  }


def fetch(url):
  parts = urllib.parse.urlsplit(url)
  url = urllib.parse.urlunsplit(parts._replace(path=urllib.parse.quote(parts.path)))
  with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
    return Image.open(io.BytesIO(r.read())).convert('RGBA')


def make_images(card):
  if card['kind'] == 'talent' and not TALENT_ART:
    return None
  out = os.path.join(OUT_IMG, card['id'] + '.webp')
  try:
    if not card['art']:
      return f'{card["id"]}: 沒有卡圖'
    if FORCE or not os.path.exists(out):
      art = fetch(card['art'])
      art.thumbnail((300, 600), Image.LANCZOS)
      art.save(out, 'WEBP', quality=85, method=6)
  except Exception as error:                             # 一張失敗不影響其他張
    return f'{card["id"]}: {error}'
  return None


def write_catalog(cards):
  """data/equipment-cards.js：網頁、測試載入的卡牌清單（js/tcg/equip/catalog.js 照這個把還沒寫效果的卡也登記上去，編輯牌組先看得到）"""
  rows = [{'id': c['id'], 'kind': c['kind'], 'name': c['name'], 'weapon': c['weapon'], 'character': (c['characters'] or [None])[0],
           'text': c['text'], 'text_en': c['text_en']} for c in cards if c['kind'] != 'talent' or c['characters']]
  with open(OUT_CATALOG, 'w', encoding='utf-8') as f:
    f.write('// 七聖召喚的裝備牌（武器、聖遺物、天賦）：tools/fetch-equipment.py 從 HoYoLAB wiki 產生，不要手改（重新執行會蓋掉）。\n')
    f.write('// 名稱、種類、武器種類、天賦是誰的、原文（繁中，新卡只有英文）；效果寫在 js/tcg/equip/*.js，還沒寫的由 js/tcg/equip/catalog.js 先登記\n')
    f.write('window.EQUIPMENT_CARDS = [\n')
    for row in rows:
      f.write('  ' + json.dumps(row, ensure_ascii=False) + ',\n')
    f.write('];\n')


def main():
  sys.stdout.reconfigure(encoding='utf-8')
  entries = [e for e in listing() if set(e['filter_values'].get('card_action_tag', {}).get('values', [])) & set(KINDS)]
  print(f'wiki 上的裝備牌：{len(entries)} 張')
  with cf.ThreadPoolExecutor(8) as pool:
    cards = list(pool.map(detail, entries))
  chars = our_characters()
  for card in cards:
    card['characters'] = [chars[i] for i in card.pop('char_entries') if i in chars]
    if card['kind'] == 'talent' and not card['characters']:          # 新卡沒有「相關卡牌」：看英文說明的 (You must have X in your deck…)
      m = re.search(r'[Mm]ust have ([^)]+?) in your deck', card['text_en'] or '')
      path = m and 'invokation/' + slug(m.group(1))
      if path and os.path.isdir(os.path.join(ROOT, 'art', path)):
        card['characters'] = [path]
  ids = [c['id'] for c in cards]
  dup = sorted({i for i in ids if ids.count(i) > 1})
  if dup:
    print('id 重複：', dup)
  cards.sort(key=lambda c: (['weapon', 'artifact', 'talent'].index(c['kind']), c['entry']))
  os.makedirs(OUT_IMG, exist_ok=True)
  with cf.ThreadPoolExecutor(8) as pool:
    errors = [e for e in pool.map(make_images, cards) if e]
  with open(OUT_JSON, 'w', encoding='utf-8') as f:
    json.dump(cards, f, ensure_ascii=False, indent=1)
  write_catalog(cards)
  count = {k: sum(c['kind'] == k for c in cards) for k in ('weapon', 'artifact', 'talent')}
  print('武器 {weapon}、聖遺物 {artifact}、天賦 {talent}'.format(**count), '；沒有繁中說明：',
        sum(not c['text'] for c in cards), '；沒有道具圖示：', sum(not c['icon'] for c in cards if c['kind'] != 'talent'))
  for e in errors:
    print('圖片失敗：', e)


if __name__ == '__main__':
  main()
