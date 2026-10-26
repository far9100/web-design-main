"""把拆好層的角色牌複製到 card-main（C:\\Users\\fartw\\Desktop\\card-main）：
art/<資料夾>/ 放各層 png、src/（ChatGPT 原圖、原卡圖、底圖）和 card.js，並把資料夾名稱加到 cards.js 的 CARD_DIRS 最後面。

  python reference/copy-to-card-main.py 卡 [卡 …]     （卡 = 對局的 id 如 furina，或 images/cards/characters/ 底下的卡名）

資料夾：對局的卡用 MATCH 裡原本的名稱；其他角色牌是 <英文名稱>_01（images/cards/characters/清單.json 的 name_en，
非英數字元換成「_」）。cards.js 只在最後的 `];` 前面插入還沒有的名稱（別的 session 也會加，不要整份改寫）。

各層是擴大底圖（四邊各多 PAD，reference/make-card-base.py），和角色圖一樣大、彼此對齊：
  bgScale = 1 + 2×PAD   背景蓋滿插圖窗後再放大，讓插圖窗只露出中間原卡圖那塊
  depthScale: 0         各層不再依深度放大（四邊已經有多的畫面），才會和角色完全對齊
  charaScale、charaY    角色圖放到和背景一樣大、上下置中（依插圖窗 484×822 算）
深度照 layers.json（背景 1、角色 -0.75），比角色近的層加 front: true 疊在角色前面。
"""
import glob
import json
import os
import re
import shutil
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')
CHARS = os.path.join(CARDS, 'characters')
CARD_MAIN = os.path.join(ROOT, '..', 'card-main')
PAD = .2
WIN = (484, 822)                                     # card-main 的插圖窗
MATCH = {'furina': 'Furina_04', 'columbina': 'Columbina_01', 'lauma': 'Lauma_01',
         'iansan': 'Iansan_01', 'kokomi': 'Kokomi_01', 'chasca': 'Chasca_01'}
NAMES = {'furina': '芙寧娜', 'columbina': '哥倫比婭', 'lauma': '菈烏瑪', 'iansan': '伊安珊', 'kokomi': '珊瑚宮心海', 'chasca': '恰斯卡'}

listing = {e['name']: e for e in json.load(open(os.path.join(CHARS, '清單.json'), encoding='utf8'))}
added = []
for card in sys.argv[1:]:
    if card in MATCH:
        src, folder, title = os.path.join(CARDS, card), MATCH[card], NAMES[card] + ' ' + MATCH[card][-2:]
        orig = os.path.join(CARDS, card + '.png')
    else:
        src, title = os.path.join(CHARS, card), card + ' 01'
        folder = re.sub(r'[^A-Za-z0-9]+', '_', listing[card]['name_en']).strip('_') + '_01'
        orig = os.path.join(CHARS, card + '.png')
    dst = os.path.join(CARD_MAIN, 'art', folder)
    if os.path.isdir(dst):                             # 舊的拆法留下的圖不要混進來
        for f in glob.glob(os.path.join(dst, '*.png')):
            os.remove(f)
    os.makedirs(os.path.join(dst, 'src'), exist_ok=True)
    for f in glob.glob(os.path.join(src, '*.png')):
        shutil.copy(f, dst)
    for f in glob.glob(os.path.join(src, 'src', '*.png')):
        shutil.copy(f, os.path.join(dst, 'src'))
    shutil.copy(orig, os.path.join(dst, 'src', 'original.png'))
    os.replace(os.path.join(dst, 'base.png'), os.path.join(dst, 'src', 'base.png'))

    bw, bh = Image.open(os.path.join(dst, 'src', 'base.png')).size
    s = max(WIN[0] / bw, WIN[1] / bh) * (1 + 2 * PAD)
    chara_scale = bh * s / WIN[1]
    chara_y = (1 - chara_scale) / 2
    specs = json.load(open(os.path.join(src, 'layers.json'), encoding='utf8'))['layers']
    layers = ["    { src: 'background.png', depth: 1 },"]
    for l in specs:
        if l['name'] == 'role':
            continue
        d = l.get('depth', 0)
        layers.append(f"    {{ src: '{l['name']}.png', depth: {d:g}{', front: true' if d < -.75 else ''} }},")
    rel = 'images/cards/' + (card if card in MATCH else 'characters/' + card)
    local = json.load(open(os.path.join(src, 'layers.json'), encoding='utf8')).get('made_by') == 'local'
    how = 'reference/local/card_local.py（本地模型）' if local else 'reference/card-layer-jobs.py（流程寫在檔案開頭）'
    js = (f"// {title}：七聖召喚角色牌（HoYoLAB 420×720，src/original.png）擴大成底圖 src/base.png（四邊各多 {PAD:.0%}）再拆層\n"
          f"// 做法：web-design-main 的 {how}，設定在 web-design-main/"
          f"{rel}/layers.json\n"
          "// 各層和角色圖一樣大、彼此對齊：bgScale 讓插圖窗只露出中間原卡圖那塊，depthScale 0 各層不另外放大，\n"
          "// charaScale、charaY 把角色放到和背景一樣大、上下置中（reference/copy-to-card-main.py 算的）\n"
          f"CARD({{ name: '{title}',\n  bg: [\n" + '\n'.join(layers) + "\n  ],\n"
          f"  bgScale: {1 + 2 * PAD:g}, depthScale: 0,\n"
          f"  charaScale: {chara_scale:.4f}, charaAnchor: 'top', charaY: {chara_y:.4f}, breakOut: false }});\n")
    with open(os.path.join(dst, 'card.js'), 'w', encoding='utf8') as f:
        f.write(js)
    added.append(folder)

path = os.path.join(CARD_MAIN, 'cards.js')
text = open(path, encoding='utf8').read()
new = ''.join(f"  '{f}',\n" for f in added if f"'{f}'" not in text)
end = text.rindex('];')
with open(path, 'w', encoding='utf8') as f:
    f.write(text[:end] + new + text[end:])
print('card-main：', '、'.join(added))
