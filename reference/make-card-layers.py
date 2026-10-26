"""角色牌拆層：把 ChatGPT 改好的圖對齊回原圖，做出分層卡用的各層（由遠到近：背景、中景、角色、前景）。

  python reference/make-card-layers.py <id> [--key green|magenta|blue] [--pixels auto|orig|gen] [--check 檢查圖.png]

讀：
  images/cards/<id>.png                     原圖（HoYoLAB 420×720）
  images/cards/<id>/base.png                （有的話代替原圖）擴大底圖，reference/make-card-base.py 做的；各層和它一樣大
  images/cards/<id>/layers.json             （可省略）有哪些層、各用什麼顏色的幕、像素用哪一份，例如
      { "layers": [ { "name": "middle", "key": "green" },
                    { "name": "role",   "key": "green", "pixels": "gen" },
                    { "name": "front",  "key": "green", "pixels": "gen" } ] }
      由遠到近排；省略時只有 role 一層（顏色、像素用指令的 --key、--pixels）
  images/cards/<id>/src/<name>_key.png      ChatGPT：只留下這一層的東西，其他換成純色幕（綠／洋紅／藍）
  images/cards/<id>/src/background_gen.png  ChatGPT：拿掉所有其他層的東西、補滿背景
寫：
  images/cards/<id>/<name>.png              每一層（透明背景）
  images/cards/<id>/background.png          背景（ChatGPT 的圖，對齊、縮成原圖大小）

ChatGPT 改圖會重畫、尺寸也會變（常見 1024×1536），所以每張圖先各自找出「原圖座標 → ChatGPT 圖座標」的縮放與位移：
在縮小的灰階圖上，讓兩張圖的差異最小（各層比自己留下來的東西，背景比所有層以外的地方）。
每一層的像素（pixels）：
  orig  原圖的像素，ChatGPT 的圖只當遮罩（最清楚）；被更近的層擋住的地方原圖看不到，改用 ChatGPT 補畫的像素
  mix   大部分用原圖的像素，但原圖和 ChatGPT 差很多的地方改用 ChatGPT 的：那裡原圖疊著別層的東西
        （伊安珊半透明的髮帶後面透出來的三角形），用原圖的話那塊東西會被帶進這一層，傾斜時裂成兩塊
  gen   ChatGPT 的像素（依不透明度把幕的顏色扣掉）；半透明的東西（水母、光芒）、原圖有東西從前面劃過時用
  auto  對得準（差異 ≤ 25）用 mix，否則用 gen
每一層可以再加 "matte": "glow"：這層有發光的東西（菈烏瑪的月亮符號），用 glow_alpha 算不透明度，光暈才不會多一圈暗邊
半透明的特效（光帶、髮帶後的東西）要整條放在同一層，不然傾斜時各層位移不同，會從層和層的交界斷開。
"""
import argparse
import json
import os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage, optimize

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
KEYS = ('green', 'magenta', 'blue')

p = argparse.ArgumentParser()
p.add_argument('id')
p.add_argument('--key', choices=KEYS, default='green', help='沒有 layers.json 時角色層的幕')
p.add_argument('--pixels', choices=['auto', 'orig', 'mix', 'gen'], default='auto', help='沒有 layers.json 時角色層的像素')
p.add_argument('--check', help='另存一張檢查圖：原圖｜各層（棋盤格上）｜背景｜全部疊回')
a = p.parse_args()

cards = os.path.join(ROOT, 'images', 'cards')
folder = os.path.join(cards, a.id)


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.float32)


# 有 <id>/base.png（reference/make-card-base.py 做的擴大底圖：原圖四邊各擴 PAD）就拿它當原圖，各層都和底圖一樣大
BASE = os.path.join(folder, 'base.png')
PAD = .2 if os.path.exists(BASE) else 0
orig = load(BASE if PAD else os.path.join(cards, a.id + '.png'))
H, W = orig.shape[:2]
if PAD:
    print(f'用擴大底圖 base.png（{W}×{H}，卡片只顯示中間）')
config = os.path.join(folder, 'layers.json')
if os.path.exists(config):
    with open(config, encoding='utf8') as f:
        specs = json.load(f)['layers']
else:
    specs = [{'name': 'role', 'key': a.key, 'pixels': a.pixels}]


def key_alpha(rgb, key):
    """純色幕 → 留下來的東西的不透明度 0..1：幕的主色超出另外兩色越多越透明"""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    spill = {'green': g - np.maximum(r, b), 'magenta': np.minimum(r, b) - g, 'blue': b - np.maximum(r, g)}[key]
    return 1 - np.clip((spill - 40) / 80, 0, 1)


KEY_RGB = {'green': (0, 255, 0), 'magenta': (255, 0, 255), 'blue': (0, 0, 255)}


def glow_alpha(rgb, key):
    """發光、半透明的東西的不透明度：要讓扣掉幕之後的顏色還在 0..255 之內，α 至少要多大（幕是 255 的色版看多暗、是 0 的看多亮）。
    發光的東西疊在幕上時這就是它真正的 α；key_alpha 在這種地方會把 α 算得太大，扣不乾淨，邊緣變灰"""
    k = np.asarray(KEY_RGB[key], np.float32)
    need = np.where(k == 255, 1 - rgb / 255, rgb / 255)
    return np.clip(need.max(-1) * 1.15, 0, 1)        # 實心的淺色東西（葉子）稍微放大一點才會全不透明


def unmix(px, alpha, key, exact):
    """ChatGPT 的像素去幕色。exact（α 是 glow_alpha 算的真正不透明度）：半透明的地方 = 東西的顏色 × α + 幕的顏色 × (1 − α)，
    反過來把幕的顏色扣掉；key_alpha 的 α 不準，這樣扣會扣出怪顏色，所以只去幕色。
    綠、藍幕整張去幕色（ChatGPT 畫的透明泡泡、光圈雖然不透明，顏色也會染上幕色）；
    洋紅幕只在半透明的邊緣去（實心的地方去洋紅會把藍、紫色的東西變灰，例如菈烏瑪腿上的綁帶）"""
    a = np.clip(alpha, .15, 1)[..., None]
    if exact:
        k = np.asarray(KEY_RGB[key], np.float32)
        px = np.clip((px - (1 - a) * k) / a, 0, 255)
    if key != 'magenta':
        return despill(px, key)
    return px * a + despill(px, key) * (1 - a)


def despill(px, key):
    """去掉邊緣滲進來的幕的顏色"""
    px = px.copy()
    if key == 'green':
        px[..., 1] = np.minimum(px[..., 1], np.maximum(px[..., 0], px[..., 2]))
    elif key == 'blue':
        px[..., 2] = np.minimum(px[..., 2], np.maximum(px[..., 0], px[..., 1]))
    else:
        px[..., 0] = np.minimum(px[..., 0], px[..., 1])
        px[..., 2] = np.minimum(px[..., 2], px[..., 1])
    return px


def gray(rgb):
    return rgb @ np.array([.299, .587, .114], np.float32)


def sample(img, params, h, w):
    """依 params = (sx, sy, tx, ty) 取樣：原圖座標 (x, y) 對到 img 的 (x*sx+tx, y*sy+ty)；輸出 h×w（原圖座標，可縮小）"""
    sx, sy, tx, ty = params
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    ys = (ys + .5) * (H / h) - .5
    xs = (xs + .5) * (W / w) - .5
    cy, cx = ys * sy + ty, xs * sx + tx
    if img.ndim == 2:
        return ndimage.map_coordinates(img, [cy, cx], order=1, mode='nearest')
    return np.stack([ndimage.map_coordinates(img[..., c], [cy, cx], order=1, mode='nearest') for c in range(img.shape[2])], -1)


small = (H // 4, W // 4)
orig_small = ndimage.gaussian_filter(gray(np.asarray(Image.fromarray(orig.astype(np.uint8)).resize(small[::-1], Image.LANCZOS), np.float32)), 1)
found = []                                            # 已經對齊好的圖的參數：東西少的圖（星星）多試這幾個起點


def align(gen, weight_fn, label):
    """找 (sx, sy, tx, ty)，讓 gen 取樣回原圖座標後和原圖最像；weight_fn(取樣後的 gen) → 每個像素要不要算"""
    gh, gw = gen.shape[:2]
    g_full = gray(gen)

    def cost(params):
        s = ndimage.gaussian_filter(sample(g_full, params, *small), 1)
        wgt = weight_fn(sample(gen, params, *small))
        if wgt.sum() < 20:
            return 1e9
        return float((np.abs(s - orig_small) * wgt).sum() / wgt.sum())

    # 起點：拉伸、等比蓋滿、等比完整放入，再加上其他圖找到的參數（同尺寸時）
    guesses = []
    for kind in ('stretch', 'cover', 'contain'):
        sx, sy = gw / W, gh / H
        if kind != 'stretch':
            sx = sy = (max if kind == 'cover' else min)(sx, sy)
        guesses.append((sx, sy, (gw - W * sx) / 2, (gh - H * sy) / 2))
    guesses += [params for size, params in found if size == (gh, gw)]
    best = None
    for g0 in guesses:
        g0 = np.asarray(g0, np.float64)
        steps = np.diag([g0[0] * .03, g0[1] * .03, 15, 15])
        r = optimize.minimize(cost, g0, method='Nelder-Mead',
                              options={'xatol': .05, 'fatol': .01, 'maxiter': 600, 'initial_simplex': np.vstack([g0, g0 + steps])})
        if best is None or r.fun < best.fun:
            best = r
    found.append(((gh, gw), tuple(best.x)))
    print(f'{label}：差異 {best.fun:.1f}（0–255，越小越準），縮放 {best.x[0]:.3f}×{best.x[1]:.3f}，位移 {best.x[2]:.1f}, {best.x[3]:.1f}')
    return best.x, best.fun


# 各層的深度（傾斜時的位移 = 深度 × (-3.5%, 2.6%) 卡寬、卡高；正的往反方向、越大越遠）。layers.json 每層可寫 depth 覆蓋
DEPTH = {'background': 1, 'middle': .35, 'role': -.75, 'front': -1.4}

# ---- 各層：對齊、遮罩、ChatGPT 的像素 ----
layers = []
for spec in specs:
    name, key = spec['name'], spec.get('key', 'green')
    gen = load(os.path.join(folder, 'src', name + '_key.png'))
    params, err = align(gen, lambda s, key=key: (key_alpha(s, key) > .9).astype(np.float32), f'{name} 對齊')
    sampled = sample(gen, params, H, W)
    mode = spec.get('pixels', 'auto')
    if mode == 'auto':
        mode = 'mix' if err <= 25 else 'gen'
        if mode == 'gen':
            print(f'{name}：對不準，改用 ChatGPT 的像素')
    alpha = key_alpha(sampled, key)
    if spec.get('matte') == 'glow':
        alpha = np.minimum(alpha, glow_alpha(sampled, key))
    gen_px = unmix(sampled, alpha, key, spec.get('matte') == 'glow')
    if mode != 'gen':
        alpha = ndimage.grey_erosion(alpha, size=3)    # 往內吃一圈：原圖的邊緣混著後面的顏色
    alpha = ndimage.gaussian_filter(alpha, .7)
    layers.append({'name': name, 'mode': mode, 'alpha': alpha, 'gen': gen_px,
                   'depth': spec.get('depth', DEPTH.get(name, 0))})


def differs(a, b):
    """原圖和 ChatGPT 的圖差很多的地方（0..1）：稍微柔化再比（細的邊線也要抓到，例如三角形的洋紅邊），最後往外擴、柔化邊緣"""
    d = np.abs(ndimage.gaussian_filter(a, (.6, .6, 0)) - ndimage.gaussian_filter(b, (.6, .6, 0))).max(-1)
    m = np.clip((d - 35) / 30, 0, 1)
    return ndimage.gaussian_filter(ndimage.grey_dilation(m, size=5), 1.5)


# 每一層的像素：orig、mix 的層在被更近的層擋住的地方改用 ChatGPT 補畫的像素（原圖那裡畫的是前面的東西）
for i, layer in enumerate(layers):
    cover = np.zeros((H, W), np.float32)
    for nearer in layers[i + 1:]:
        cover = np.maximum(cover, nearer['alpha'])
    cover = ndimage.gaussian_filter(ndimage.grey_dilation(cover, size=3), 1)
    if layer['mode'] == 'mix':
        # 只看和更遠的層重疊的地方：別的地方差很多多半是 ChatGPT 改了顏色（心海的泡泡、哥倫比婭的光圈），不是透出別層的東西
        farther = np.zeros((H, W), np.float32)
        for other in layers[:i]:
            farther = np.maximum(farther, other['alpha'])
        farther = ndimage.grey_dilation(farther, size=11)          # 遠的層的遮罩往內吃過一圈，邊線落在外面
        diff = differs(orig, layer['gen']) * (layer['alpha'] > .05) * farther
        print(f"{layer['name']}：{(diff > .5).sum() / max((layer['alpha'] > .5).sum(), 1) * 100:.1f}% 改用 ChatGPT 的像素（原圖疊著別層的東西）")
        cover = np.maximum(cover, diff)
    cover = cover[..., None]
    px = layer['gen'] if layer['mode'] == 'gen' else orig * (1 - cover) + layer['gen'] * cover
    im = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8)).convert('RGBA')
    im.putalpha(Image.fromarray(np.clip(layer['alpha'] * 255, 0, 255).astype(np.uint8)))
    im.save(os.path.join(folder, layer['name'] + '.png'), optimize=True)
    layer['image'] = im
    print(f"{layer['name']}：{ {'orig': '原圖', 'mix': '原圖＋ChatGPT', 'gen': 'ChatGPT'}[layer['mode']] }的像素 → {layer['name']}.png")

# ---- 背景層：比所有層以外的地方 ----
used = np.zeros((H, W), np.float32)
for layer in layers:
    used = np.maximum(used, layer['alpha'])
outside = np.asarray(Image.fromarray(((used < .04) * 255).astype(np.uint8)).resize(small[::-1]), np.float32) / 255
bg_gen = load(os.path.join(folder, 'src', 'background_gen.png'))
bg_params, _ = align(bg_gen, lambda s: outside, '背景對齊')
# 背景要蓋滿整張卡：找到的位置超出 ChatGPT 的圖（邊緣會被拉成一條條橫紋）或橫直縮放差太多（東西少、對歪了），
# 就改成等比放大蓋滿、置中（背景沒什麼對照物，差一點看不出來，橫紋很明顯）
gh, gw = bg_gen.shape[:2]
sx, sy, tx, ty = bg_params
if tx < -2 or ty < -2 or tx + W * sx > gw + 2 or ty + H * sy > gh + 2 or abs(sx / sy - 1) > .04:
    s = max(gw / W, gh / H)
    bg_params = (s, s, (gw - W * s) / 2, (gh - H * s) / 2)
    print('背景：對齊結果超出圖片或變形，改成等比蓋滿置中')
bg = Image.fromarray(np.clip(sample(bg_gen, bg_params, H, W), 0, 255).astype(np.uint8))
bg.save(os.path.join(folder, 'background.png'), optimize=True)
print('saved', folder)

if a.check:
    checker = ((np.indices((H, W)).sum(0) // 12) % 2 * 60 + 150).astype(np.uint8)
    tiles = [Image.fromarray(orig.astype(np.uint8))]
    for layer in layers:
        board = Image.fromarray(np.stack([checker] * 3, -1)).convert('RGBA')
        board.alpha_composite(layer['image'])
        tiles.append(board)
    tiles.append(bg)
    back = bg.convert('RGBA')
    for layer in layers:
        back.alpha_composite(layer['image'])
    tiles.append(back)
    # 傾斜到最大（滑鼠在卡片右下、左上）時各層的位移，和 css/tcg/card.css 的 .card__layer 一樣（改那邊要一起改）
    stack = [(DEPTH['background'], bg.convert('RGBA'))] + [(layer['depth'], layer['image']) for layer in layers]
    if PAD:
        # 擴大底圖：各層不用放大，照深度位移後只看中間卡片那塊
        cw, ch = round(W / (1 + 2 * PAD)), round(H / (1 + 2 * PAD))
        x0, y0 = (W - cw) // 2, (H - ch) // 2
        tiles.append(back.crop((x0, y0, x0 + cw, y0 + ch)))
        for px_, py_ in ((1, 1), (-1, -1)):
            tilted = Image.new('RGBA', (W, H))
            for d, im in stack:
                tmp = Image.new('RGBA', (W, H))
                tmp.paste(im, (round(px_ * -3.5 * d / 100 * cw), round(py_ * 2.6 * d / 100 * ch)), im)
                tilted.alpha_composite(tmp)
            tiles.append(tilted.crop((x0, y0, x0 + cw, y0 + ch)))
    else:
        for px_, py_ in ((1, 1), (-1, -1)):
            tilted = Image.new('RGBA', (W, H))
            for d, im in stack:
                big = im.resize((round(W * 1.1), round(H * 1.1)), Image.LANCZOS)
                pos = (round((W - big.width) / 2 + px_ * -3.5 * d / 100 * W), round((H - big.height) / 2 + py_ * 2.6 * d / 100 * H))
                tmp = Image.new('RGBA', (W, H))
                tmp.paste(big, pos, big)
                tilted.alpha_composite(tmp)
            tiles.append(tilted)
    sheet = Image.new('RGB', (W * len(tiles), H))
    for i, im in enumerate(tiles):
        sheet.paste(im.convert('RGB'), (W * i, 0))
    sheet.save(a.check)
    print('check', a.check)
