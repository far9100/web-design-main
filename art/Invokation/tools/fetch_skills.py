"""從 HoYoLAB wiki 每張角色牌的詳細頁（「技能」那一欄）下載技能圖示和相關的美術圖：
普通攻擊、元素戰技、元素爆發、被動技能的圖示，以及技能生成的卡牌、召喚物、狀態、元素傷害、規則解釋的圖示和卡圖。

  python art/Invokation/tools/fetch_skills.py            只做還沒有 skills.js 的卡
  python art/Invokation/tools/fetch_skills.py --force    全部重新下載

每張卡（art/Invokation/<英文名>/，wiki 的 entry id 讀 card.js 第一行）：
  skills/<序號>.png         圖示（序號 = wiki 上的順序，從 0 開始）
  skills/<序號>_<k>.png     這一項的卡圖（召喚物、事件牌等的牌面，420×720；k 從 1 開始，第二張通常是另一種形態或金框牌面；
                            .gif 的動態牌面不下載）
  skills.js                 SKILLS([...])：每一項的名稱、種類、圖示、卡圖、費用、說明（網頁的 js/tcg/card-art.js 會載入）
元素傷害的圖示（水元素傷害⋯）同時存一份到 icons/tcg/el-<元素>.png，給整個介面用。
"""
import concurrent.futures as cf
import html
import json
import os
import re
import sys
import urllib.request

API = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/'
HEADERS = {'Content-Type': 'application/json', 'x-rpc-wiki_app': 'genshin', 'x-rpc-language': 'zh-tw',
           'Referer': 'https://wiki.hoyolab.com/', 'User-Agent': 'Mozilla/5.0'}
SERIES = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # art/Invokation
ROOT = os.path.dirname(os.path.dirname(SERIES))                        # 專案根目錄
ICONS = os.path.join(ROOT, 'icons', 'tcg')
FORCE = '--force' in sys.argv

# 說明第一行的類別 → 種類（網頁依種類找技能圖示）；沒列在這裡的照原樣記在 label
KINDS = {'普通攻擊': 'normal', '元素戰技': 'skill', '元素爆發': 'burst', '被動技能': 'passive',
         '召喚物': 'summon', '事件牌': 'event', '出戰狀態': 'combat-status', '角色狀態': 'status', '狀態': 'status',
         'Normal Attack': 'normal', 'Elemental Skill': 'skill', 'Elemental Burst': 'burst', 'Passive Skill': 'passive',
         'Summon': 'summon', 'Event Card': 'event', 'Combat Status': 'combat-status', 'Character Status': 'status', 'Status': 'status'}
ELEMENTS = {'冰': 'cryo', '水': 'hydro', '火': 'pyro', '雷': 'electro', '風': 'anemo', '岩': 'geo', '草': 'dendro'}
COSTS = {'black': 'same', 'recharge': 'energy', 'white': 'any'}   # 費用的寫法換成 tcg-data.js 的


def page(eid, lang='zh-tw'):
  req = urllib.request.Request(API + 'entry_page?entry_page_id=' + eid, headers={**HEADERS, 'x-rpc-language': lang})
  with urllib.request.urlopen(req, timeout=30) as r:
    return json.load(r)['data']['page']


def download(url, path):
  with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
    data = r.read()
  with open(path + '.part', 'wb') as f:
    f.write(data)
  os.replace(path + '.part', path)


def text(desc):
  """wiki 的說明（HTML）→ 純文字，段落換成 \\n"""
  s = re.sub(r'</p>\s*<p[^>]*>', '\n', desc or '')
  s = re.sub(r'<br\s*/?>', '\n', s)
  return html.unescape(re.sub(r'<[^>]+>', '', s)).strip()


def ext(url):
  e = os.path.splitext(url.split('?')[0])[1].lower()
  return e if e in ('.png', '.jpg', '.jpeg', '.webp', '.gif') else '.png'


def fetch(folder):
  dst = os.path.join(SERIES, folder)
  js = os.path.join(dst, 'card.js')
  m = re.search(r'entry_page_id=(\d+)', open(js, encoding='utf8').readline())
  if not m:
    return folder, None, 'card.js 第一行沒有 entry_page_id'
  if os.path.isfile(os.path.join(dst, 'skills.js')) and not FORCE:
    return folder, None, None
  # 最新的幾張卡繁中頁面還是空的（和 fetch_cards.py 一樣，英文最先更新）：改用英文頁面，名稱和說明就是英文
  for lang in ('zh-tw', 'en-us'):
    p = page(m.group(1), lang)
    talents = [json.loads(c['data'] or '{}') for mod in p['modules'] for c in mod['components'] if c['component_id'] == 'talent']
    items = talents[0].get('list', []) if talents else []
    if items:
      break
  os.makedirs(os.path.join(dst, 'skills'), exist_ok=True)
  out, elements = [], {}
  for i, it in enumerate(items):
    lines = text(it.get('desc')).split('\n')
    label = lines[0].strip() if lines else ''
    item = {'title': it.get('title', '').strip(), 'kind': KINDS.get(label, ''), 'label': label}
    if it.get('icon_url'):
      item['icon'] = f'skills/{i}{ext(it["icon_url"])}'
      download(it['icon_url'], os.path.join(dst, item['icon']))
    imgs = [t for t in it.get('talent_imgs') or [] if t.get('url') and ext(t['url']) != '.gif']   # 動圖（動態牌面）不用，和 fetch_cards.py 一樣只留靜態圖
    if imgs:
      item['imgs'] = []
      for k, t in enumerate(imgs, 1):
        name = f'skills/{i}_{k}{ext(t["url"])}'
        download(t['url'], os.path.join(dst, name))
        item['imgs'].append({'src': name, 'desc': text(t.get('description'))})
    cost = [[COSTS.get(q['point_type'], q['point_type']), q['point_count']] for q in it.get('points') or [] if q.get('point_type')]
    if cost:
      item['cost'] = cost
    item['text'] = '\n'.join(lines[1:]).strip() if item['kind'] else '\n'.join(lines).strip()
    el = re.fullmatch(r'(.)元素傷害', item['title'])
    if el and el.group(1) in ELEMENTS and it.get('icon_url') and lang == 'zh-tw':
      elements[ELEMENTS[el.group(1)]] = os.path.join(dst, item['icon'])
    out.append(item)
  with open(os.path.join(dst, 'skills.js'), 'w', encoding='utf8') as f:
    f.write(f"// {p['name'].strip()} 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改\n"
            + ("// wiki 的繁中頁面還沒有內容，這是英文頁面的（之後執行 --force 可以換成中文）\n" if lang != 'zh-tw' else '')
            + f"// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）\n"
            f"SKILLS({json.dumps(out, ensure_ascii=False, indent=1)});\n")
  return folder, elements, None


folders = sorted(d for d in os.listdir(SERIES) if os.path.isfile(os.path.join(SERIES, d, 'card.js')))
done, skipped, failed, elements = 0, 0, [], {}
with cf.ThreadPoolExecutor(8) as pool:
  for fut in cf.as_completed([pool.submit(fetch, d) for d in folders]):
    try:
      folder, els, err = fut.result()
    except Exception as ex:
      failed.append(str(ex))
      print('  失敗', ex)
      continue
    if err:
      failed.append(folder)
      print('  失敗', folder, err)
    elif els is None:
      skipped += 1
    else:
      done += 1
      for k, v in els.items():
        elements.setdefault(k, v)

# 元素圖示：每種元素取一張（各卡的是同一張圖）
import shutil
for k, src in elements.items():
  shutil.copyfile(src, os.path.join(ICONS, f'el-{k}.png'))
print(f'下載 {done} 張、略過 {skipped} 張（已經有 skills.js）、失敗 {len(failed)} 張；元素圖示：{", ".join(sorted(elements)) or "沒有新的"}')
sys.exit(1 if failed else 0)
