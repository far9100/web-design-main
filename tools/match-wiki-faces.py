"""頭像的裁切位置對齊官方：HoYoLAB wiki 七聖召喚・角色牌（https://wiki.hoyolab.com/pc/genshin/aggregate/17）每張卡的
詳細頁圖庫裡有「Avatar Icon」（少數叫「Avatar」），是官方從同一張卡圖裁出來的圓形頭像。
這支程式把它下載到暫存資料夾（用完就刪，不放進專案），在 art/invokation/<卡>/background.png 裡找出它是哪一塊
（OpenCV 多尺度樣板比對，只比圓形裡面），換算成 data/card-index.js 的 face：[圓心 x, 圓心 y, 臉寬]（卡圖寬、高的比例，
圓的直徑 = 臉寬 × 2.2，和 js/tcg/render.js 的 FACE_ZOOM 一樣）。所以頭像不用另外存圖，直接從卡圖裁，畫面和官方一致。

  python tools/match-wiki-faces.py [資料夾名…]      # 不寫就全部重比；例如 python tools/match-wiki-faces.py illuga

卡和 wiki 頁面的對應：art/invokation/<卡>/card.js 第一行的 entry_page_id（tools/fetch-cards.py 寫的）。
需要 opencv-python、numpy、Pillow。分數（相關係數）低於 0.8 的會列出來，請人工看一下。
"""
import concurrent.futures as cf
import json
import os
import re
import sys
import tempfile
import urllib.request

import cv2
import numpy as np

API = 'https://sg-wiki-api-static.hoyolab.com/hoyowiki/genshin/wapi/'
HEADERS = {'x-rpc-wiki_app': 'genshin', 'x-rpc-language': 'en-us',
           'Referer': 'https://wiki.hoyolab.com/', 'User-Agent': 'Mozilla/5.0'}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'art')
INDEX = os.path.join(ROOT, 'data', 'card-index.js')
ZOOM = 2.2
MIN_SIZE = 80          # 官方頭像在 420 寬的卡圖上最小約 103px；太小的位置是誤判（例如冰之純水精靈）


def entry_id(card):
  head = open(os.path.join(ART, card, 'card.js'), encoding='utf8').read(400)
  m = re.search(r'entry_page_id=(\d+)', head)
  return m and m.group(1)


def avatar_url(pid):
  req = urllib.request.Request(API + 'entry_page?entry_page_id=' + pid, headers=HEADERS)
  with urllib.request.urlopen(req, timeout=30) as r:
    page = json.load(r)['data']['page']
  found = []
  for m in page['modules']:
    for c in m['components']:
      if c['component_id'] == 'gallery_character':
        found += [(it['key'], it['img']) for it in json.loads(c['data'] or '{}').get('list', [])
                  if (it.get('key') or '').startswith('Avatar') and it.get('img')]
  found.sort(key=lambda x: (x[0] not in ('Avatar Icon', 'Avatar'), x[0]))   # 有多種型態的（芙寧娜、瑪薇卡…）取第一個
  return found[0][1] if found else None


def download(url, path):
  with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60) as r:
    open(path, 'wb').write(r.read())


def load_avatar(path):
  """官方頭像是透明底上的一個圓：裁到圓的範圍"""
  a = cv2.imread(path, cv2.IMREAD_UNCHANGED)
  if a.shape[2] == 3:
    a = cv2.cvtColor(a, cv2.COLOR_BGR2BGRA)
  ys, xs = np.nonzero(a[:, :, 3] > 0)
  return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def search(img, av, sizes, region=None):
  best = (-2.0, 0, 0, 0)
  for d in sizes:
    if d > min(img.shape[:2]):
      continue
    t = cv2.resize(av, (d, d), interpolation=cv2.INTER_AREA)
    mask = np.zeros((d, d), np.uint8)
    cv2.circle(mask, (d // 2, d // 2), int(d * .46), 255, -1)          # 只比圓裡面，邊緣的反鋸齒不算
    mask = cv2.min(mask, t[:, :, 3])
    x0 = y0 = 0
    sub = img
    if region:
      x0, y0 = max(0, region[0]), max(0, region[1])
      sub = img[y0:region[1] + region[2] + d, x0:region[0] + region[2] + d]
      if sub.shape[0] < d or sub.shape[1] < d:
        continue
    r = np.nan_to_num(cv2.matchTemplate(sub, t[:, :, :3], cv2.TM_CCOEFF_NORMED, mask=mask), nan=-2, posinf=-2, neginf=-2)
    _, v, _, loc = cv2.minMaxLoc(r)
    if v > best[0]:
      best = (float(v), d, loc[0] + x0, loc[1] + y0)
  return best


def match(card, avatar_path):
  img = cv2.imread(os.path.join(ART, card, 'background.png'), cv2.IMREAD_COLOR)
  av = load_avatar(avatar_path)
  H, W = img.shape[:2]
  small = cv2.resize(img, (W // 2, H // 2), interpolation=cv2.INTER_AREA)       # 先在一半大小粗找，再回原圖細找
  _, d, x, y = search(small, av, range(MIN_SIZE // 2, W // 2 + 1, 3))
  v, d, x, y = search(img, av, range(max(MIN_SIZE, 2 * d - 8), 2 * d + 9), region=(2 * x - 10, 2 * y - 10, 20))
  return card, round(v, 3), [round((x + d / 2) / W, 4), round((y + d / 2) / H, 4), round(d / (W * ZOOM), 4)]


def main():
  text = open(INDEX, encoding='utf8').read()
  cards = re.findall(r'"card": "(invokation/[^"]+)"', text)
  only = sys.argv[1:]
  if only:
    cards = [c for c in cards if c.split('/')[-1] in only]
  with tempfile.TemporaryDirectory() as tmp:
    def fetch(card):
      pid = entry_id(card)
      url = pid and avatar_url(pid)
      if not url:
        return card, None
      path = os.path.join(tmp, pid + '.png')
      download(url, path)
      return card, path
    with cf.ThreadPoolExecutor(8) as ex:
      got = list(ex.map(fetch, cards))
    for card, path in got:
      if not path:
        print('wiki 沒有頭像，沿用原本的位置：', card)
    todo = [(c, p) for c, p in got if p]
    with cf.ProcessPoolExecutor() as ex:
      results = list(ex.map(match, *zip(*todo))) if todo else []
  for card, score, face in results:
    text, n = re.subn(r'("card": "%s",.*?"face": )\[[^\]]*\]' % re.escape(card), lambda m: m.group(1) + json.dumps(face), text)
    if score < .8:
      print(f'分數偏低，請確認：{card} {score} {face}')
  open(INDEX, 'w', encoding='utf8', newline='').write(text)
  print('更新', len(results), '張的 face →', os.path.relpath(INDEX, ROOT))


if __name__ == '__main__':
  main()
