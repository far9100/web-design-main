"""角色牌的「底圖」：把原卡圖四邊各擴大 PAD（卡寬、卡高的比例），讓 ChatGPT 把擴出來的地方補畫成延伸的背景、
角色被畫框切掉的手腳和衣擺也畫完整，再把原圖的像素貼回正中央。之後拆層都用這張底圖，卡片平常只顯示中間原圖那塊，
外圍是傾斜時位移、以後出畫框用的美術。

  python reference/make-card-base.py pad   <id> …   原圖 → <id>/src/padded.png（四邊灰色，上傳給 ChatGPT 補畫）
  python reference/make-card-base.py build <id> [--check 檢查圖.png]
                                                    <id>/src/expand_gen.png（ChatGPT 補好的圖）→ <id>/base.png

<id> 是 images/cards/ 底下的路徑：對局的卡是 furina，其他角色牌是 characters/甘雨。
底圖大小是原圖的 (1 + 2×PAD) 倍（420×720 → 588×1008），原圖在正中央、像素完全不變；
交界往內 FEATHER 像素慢慢換成 ChatGPT 的圖，接縫才不會是一條線。
"""
import argparse
import os
import numpy as np
from PIL import Image
from scipy import ndimage, optimize

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')
PAD = .2
FEATHER = 10
GRAY = 128

p = argparse.ArgumentParser()
p.add_argument('mode', choices=['pad', 'build'])
p.add_argument('ids', nargs='+')
p.add_argument('--check')
a = p.parse_args()


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(np.float32)


def geometry(orig):
    H, W = orig.shape[:2]
    px, py = round(W * PAD), round(H * PAD)
    return W, H, px, py, W + 2 * px, H + 2 * py


def gray(rgb):
    return rgb @ np.array([.299, .587, .114], np.float32)


def sample(img, params, h, w, scale=1., mode='nearest'):
    """底圖座標 (x, y) 對到 img 的 (x*sx+tx, y*sy+ty)；輸出 h×w（底圖座標縮小 scale 倍）。
    mode='mirror'：超出 img 的地方用鏡射補（ChatGPT 有時沒補滿四邊，用 nearest 會拉出一條條直紋）"""
    sx, sy, tx, ty = params
    ys, xs = np.mgrid[0:h, 0:w].astype(np.float32)
    ys, xs = (ys + .5) / scale - .5, (xs + .5) / scale - .5
    cy, cx = ys * sy + ty, xs * sx + tx
    if img.ndim == 2:
        return ndimage.map_coordinates(img, [cy, cx], order=1, mode=mode)
    return np.stack([ndimage.map_coordinates(img[..., c], [cy, cx], order=1, mode=mode) for c in range(3)], -1)


for card in a.ids:
    folder = os.path.join(CARDS, card)
    orig = load(os.path.join(CARDS, card + '.png'))
    W, H, px, py, BW, BH = geometry(orig)
    os.makedirs(os.path.join(folder, 'src'), exist_ok=True)

    if a.mode == 'pad':
        canvas = np.full((BH, BW, 3), GRAY, np.uint8)
        canvas[py:py + H, px:px + W] = orig.astype(np.uint8)
        Image.fromarray(canvas).save(os.path.join(folder, 'src', 'padded.png'))
        print('padded', card, f'{BW}×{BH}')
        continue

    gen = load(os.path.join(folder, 'src', 'expand_gen.png'))
    gh, gw = gen.shape[:2]
    # 對齊：只比中間原圖那塊（ChatGPT 應該沒怎麼改），縮小 4 倍比
    q = .25
    sh, sw = round(BH * q), round(BW * q)
    target = np.zeros((BH, BW), np.float32)
    target[py:py + H, px:px + W] = gray(orig)
    target = ndimage.gaussian_filter(np.asarray(Image.fromarray(target.astype(np.uint8)).resize((sw, sh), Image.LANCZOS), np.float32), 1)
    wgt = np.zeros((sh, sw), np.float32)
    wgt[round(py * q) + 2:round((py + H) * q) - 2, round(px * q) + 2:round((px + W) * q) - 2] = 1
    g_gray = gray(gen)

    def cost(params):
        s = ndimage.gaussian_filter(sample(g_gray, params, sh, sw, q), 1)
        return float((np.abs(s - target) * wgt).sum() / wgt.sum())

    s0 = min(gw / BW, gh / BH)
    best = None
    for g0 in [(gw / BW, gh / BH, 0, 0), (s0, s0, (gw - BW * s0) / 2, (gh - BH * s0) / 2)]:
        g0 = np.asarray(g0, np.float64)
        r = optimize.minimize(cost, g0, method='Nelder-Mead', options={
            'xatol': .02, 'fatol': .01, 'maxiter': 800,
            'initial_simplex': np.vstack([g0, g0 + np.diag([g0[0] * .03, g0[1] * .03, 15, 15])])})
        if best is None or r.fun < best.fun:
            best = r
    print(f'{card}：中間對齊差異 {best.fun:.1f}，縮放 {best.x[0]:.3f}×{best.x[1]:.3f}，位移 {best.x[2]:.1f}, {best.x[3]:.1f}')
    if best.fun > 25:
        print(f'  警告：{card} 中間和原圖差很多，ChatGPT 可能改了構圖，看檢查圖')
    ext = sample(gen, best.x, BH, BW, mode='mirror')
    sx, sy, tx, ty = best.x
    over = {'上': -ty / sy, '下': (ty + BH * sy - gh) / sy, '左': -tx / sx, '右': (tx + BW * sx - gw) / sx}
    over = {k: round(v) for k, v in over.items() if v > 1}
    if over:
        print('  ChatGPT 沒補滿，鏡射補上（底圖像素）：' + '、'.join(f'{k} {v}' for k, v in over.items()))
    # 原圖貼回中間，邊緣 FEATHER 像素內漸變
    inside = np.zeros((BH, BW), bool)
    inside[py:py + H, px:px + W] = True
    dist = ndimage.distance_transform_edt(inside)
    t = np.clip(dist / FEATHER, 0, 1)[..., None]
    big = np.zeros_like(ext)
    big[py:py + H, px:px + W] = orig
    base = big * t + ext * (1 - t)
    out = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    out.save(os.path.join(folder, 'base.png'), optimize=True)
    print('saved', os.path.join(folder, 'base.png'), out.size)
    if a.check:
        sheet = Image.new('RGB', (BW * 2, BH), (40, 40, 40))
        sheet.paste(Image.fromarray(np.clip(ext, 0, 255).astype(np.uint8)), (0, 0))
        boxed = out.copy()
        from PIL import ImageDraw
        ImageDraw.Draw(boxed).rectangle([px, py, px + W - 1, py + H - 1], outline=(255, 0, 0))
        sheet.paste(boxed, (BW, 0))
        sheet.save(a.check)
