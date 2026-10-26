"""角色牌本地拆層（不用 ChatGPT）：擴大底圖 → 切角色 → 切物件 → 補背景 → 補被擋住的地方 → 寫檔。
在 conda 環境 cardgen 裡跑（建法見 reference/local/setup.md）：

  C:\\Users\\fartw\\miniconda3\\envs\\cardgen\\python.exe reference/local/card_local.py <卡> [<卡> …]
      [--stage expand|layers|all] [--engine sdxl|flux] [--check 檢查圖資料夾] [--force]

<卡> 是 card-layer-jobs*.py 的 BATCHES 裡的卡名（對局的卡用 id，如 furina）。
輸出和 ChatGPT 做法一樣（images/cards/<卡>/ 的 base.png、background.png、role.png、各物件 .png、layers.json），
所以 make-card-manifest.py、copy-to-card-main.py 照用。

各步驟用的模型：
  擴大底圖  SDXL（Animagine XL 4.0 的 inpaint，先用 LaMa 鋪色），或 Flux.1 Fill（--engine flux）
            擴好的圖存成 src/expand_gen.png，再交給 reference/make-card-base.py build（中間貼回原卡圖的像素）
  切角色    BiRefNet（主體摳圖）；有物件的話把物件那塊扣掉
  切物件    Florence-2（英文描述 → 位置框，描述在 reference/local/en_plans.json）→ SAM 2.1（框 → 精確遮罩）
  補背景    所有層的遮罩稍微擴大，大洞用 SDXL／Flux 重畫、小洞用 LaMa；遮罩外保留底圖原本的像素
  補遮擋    每層被更近的層擋住的地方用 LaMa 補，傾斜時才不會露出缺口
各層的像素都取自底圖（不會被重畫），只有補出來的地方是模型畫的。找不到的物件會印出來（之後排給 ChatGPT 修圖）。
"""
import argparse
import importlib.util
import json
import os
import subprocess
import sys
import time

import numpy as np
import torch
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
REF = os.path.join(ROOT, 'reference')
CARDS = os.path.join(ROOT, 'images', 'cards')
EN = json.load(open(os.path.join(REF, 'local', 'en_plans.json'), encoding='utf8'))
LISTING = {e['name']: e for e in json.load(open(os.path.join(CARDS, 'characters', '清單.json'), encoding='utf8'))}
MATCH_EN = {'furina': 'Furina', 'columbina': 'Columbina', 'lauma': 'Lauma', 'chasca': 'Chasca', 'iansan': 'Iansan', 'kokomi': 'Sangonomiya Kokomi'}
DEV = 'cuda'
BG_STRENGTH = .6              # 補背景：高了會在角色原本的位置畫出奇怪的東西
EXPAND_STRENGTH = .8          # 擴大時 SDXL 重畫的程度：1 會畫得比原卡背景花很多，太低會留下 LaMa 糊糊的顏色
MODELS = os.path.join(os.path.expanduser('~'), 'models')      # reference/local/download_models.py 下載到這裡
M = lambda repo: os.path.join(MODELS, repo.replace('/', '--'))
STYLE = 'anime illustration, masterpiece, best quality'      # 寫 card art 會畫出邊框，寫 genshin impact／official art 會畫出遊戲標誌
NEG = ('lowres, blurry, text, logo, watermark, signature, frame, border, card frame, letterbox, black bars, split screen, '
       'multiple views, extra legs, extra feet, extra shoes, game logo, title, english text, copyright notice, jpeg artifacts, worst quality, bad anatomy')


def load_plans():
    plans = {}
    for name in ['card-layer-jobs', 'card-layer-jobs-b', 'card-layer-jobs-m']:
        spec = importlib.util.spec_from_file_location(name.replace('-', '_'), os.path.join(REF, name + '.py'))
        m = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(m)
        for batch in m.BATCHES.values():
            plans.update(batch)
        if name == 'card-layer-jobs':
            A = m
    return plans, A


# ------------------------------------------------------------------ 模型（用到才載入，用完放掉，8GB 顯卡放不下全部）
_models = {}


def free(*names):
    for n in names:
        _models.pop(n, None)
    torch.cuda.empty_cache()


def birefnet():
    if 'biref' not in _models:
        from transformers import AutoModelForImageSegmentation
        m = AutoModelForImageSegmentation.from_pretrained(M('ZhengPeng7/BiRefNet'), trust_remote_code=True)
        _models['biref'] = m.to(DEV).eval().half()
    return _models['biref']


def florence():
    if 'flo' not in _models:
        from unittest.mock import patch
        from transformers import AutoModelForCausalLM, AutoProcessor
        from transformers.dynamic_module_utils import get_imports

        def no_flash(path):                              # Windows 沒有 flash_attn，Florence-2 的程式會 import 它
            return [i for i in get_imports(path) if i != 'flash_attn']
        with patch('transformers.dynamic_module_utils.get_imports', no_flash):
            model = AutoModelForCausalLM.from_pretrained(M('microsoft/Florence-2-large'), trust_remote_code=True,
                                                         torch_dtype=torch.float16, attn_implementation='eager').to(DEV).eval()
            proc = AutoProcessor.from_pretrained(M('microsoft/Florence-2-large'), trust_remote_code=True)
        _models['flo'] = (model, proc)
    return _models['flo']


def sam():
    if 'sam' not in _models:
        from sam2.build_sam import build_sam2
        from sam2.sam2_image_predictor import SAM2ImagePredictor
        model = build_sam2('configs/sam2.1/sam2.1_hiera_l.yaml', os.path.join(M('facebook/sam2.1-hiera-large'), 'sam2.1_hiera_large.pt'), device=DEV)
        _models['sam'] = SAM2ImagePredictor(model)
    return _models['sam']


def lama():
    if 'lama' not in _models:
        path = os.path.join(M('fashn-ai/LaMa'), 'big-lama.pt')
        _models['lama'] = torch.jit.load(path, map_location=DEV).eval()
    return _models['lama']


def sdxl():
    """Animagine XL 4.0（動漫風 SDXL）的 inpaint，只放 UNet＋VAE 在顯卡上（約 5.5GB）；文字編碼器每次用完就放掉（sdxl_embed）。
    不用 ControlNet、不用 CPU offload：offload 會把全部權重（約 9GB）放在記憶體，和瀏覽器一起開時記憶體不夠"""
    if 'sdxl' not in _models:
        from diffusers import AutoencoderKL, EulerAncestralDiscreteScheduler, StableDiffusionXLInpaintPipeline
        d = M('cagliostrolab/animagine-xl-4.0')
        pipe = StableDiffusionXLInpaintPipeline.from_pretrained(
            d, text_encoder=None, text_encoder_2=None, tokenizer=None, tokenizer_2=None,
            vae=AutoencoderKL.from_pretrained(M('madebyollin/sdxl-vae-fp16-fix'), torch_dtype=torch.float16),
            torch_dtype=torch.float16).to(DEV)
        pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(pipe.scheduler.config)
        pipe.enable_vae_tiling()
        _models['sdxl'] = pipe
    return _models['sdxl']


def sdxl_embed(prompt, neg):
    """SDXL 的兩個文字編碼器（和 diffusers 的 encode_prompt 一樣：倒數第二層接起來＋第二個的 pooled）：算好就放掉"""
    from transformers import CLIPTextModel, CLIPTextModelWithProjection, CLIPTokenizer
    d = M('cagliostrolab/animagine-xl-4.0')
    outs = []
    for tok_dir, cls, sub in (('tokenizer', CLIPTextModel, 'text_encoder'), ('tokenizer_2', CLIPTextModelWithProjection, 'text_encoder_2')):
        tok = CLIPTokenizer.from_pretrained(d, subfolder=tok_dir)
        enc = cls.from_pretrained(d, subfolder=sub, torch_dtype=torch.float16).to(DEV)
        res = []
        for t in (prompt, neg):
            ids = tok(t, padding='max_length', max_length=tok.model_max_length, truncation=True, return_tensors='pt').input_ids.to(DEV)
            with torch.no_grad():
                o = enc(ids, output_hidden_states=True)
            res.append((o.hidden_states[-2], o[0]))
        outs.append(res)
        del enc
        torch.cuda.empty_cache()
    (h1, _), (n1, _) = outs[0]
    (h2, pooled), (n2, npooled) = outs[1]
    return torch.cat([h1, h2], -1), torch.cat([n1, n2], -1), pooled, npooled


# ------------------------------------------------------------------ 基本工具
def to_np(im):
    return np.asarray(im.convert('RGB')).astype(np.float32)


def round8(x):
    return int(round(x / 8) * 8)


def lama_fill(img, mask):
    """LaMa：img（H×W×3, 0..255）、mask（H×W bool，True = 要補）→ 補好的圖"""
    h, w = mask.shape
    H, W = (h + 7) // 8 * 8, (w + 7) // 8 * 8
    x = np.pad(img, ((0, H - h), (0, W - w), (0, 0)), mode='edge')
    mk = np.ones((H, W), np.float32); mk[:h, :w] = mask         # 補到 8 的倍數的那幾行也算要補（補黑色的話 LaMa 會把黑色往裡面延伸）
    with torch.no_grad():
        t = torch.from_numpy(x / 255).permute(2, 0, 1)[None].to(DEV)
        m = torch.from_numpy(mk)[None, None].to(DEV)
        out = lama()(t, m)[0].permute(1, 2, 0).float().cpu().numpy()
    out = np.clip(out * 255, 0, 255)[:h, :w]
    return np.where(mask[..., None], out, img)


def sdxl_inpaint(img, mask, prompt, neg=NEG, steps=30, strength=.95):
    """SDXL inpaint：只重畫 mask 的地方（每一步都把 mask 外換回原圖），最後 mask 外貼回原圖的像素。
    img 先用 LaMa 鋪過顏色比較好（strength 小於 1 時 SDXL 會沿用那些顏色）"""
    pe, npe, pp, npp = sdxl_embed(prompt, neg)
    pipe = sdxl()
    h, w = mask.shape
    s = (1100000 / (h * w)) ** .5                          # 大約 1MP 算最好
    W, H = round8(w * s), round8(h * s)
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)
    mk = Image.fromarray((mask * 255).astype(np.uint8)).resize((W, H), Image.NEAREST)
    with torch.no_grad():
        out = pipe(prompt_embeds=pe, negative_prompt_embeds=npe, pooled_prompt_embeds=pp, negative_pooled_prompt_embeds=npp,
                   image=im, mask_image=mk, width=W, height=H, num_inference_steps=steps, guidance_scale=5.0,
                   strength=strength).images[0]
    out = to_np(out.resize((w, h), Image.LANCZOS))
    soft = ndimage.gaussian_filter(mask.astype(np.float32), 2)[..., None]
    return img * (1 - soft) + out * soft


# ------------------------------------------------------------------ 步驟
def char_prompt(name):
    en = MATCH_EN.get(name) or LISTING.get(name, {}).get('name_en', '')
    return f'{en.lower()} (genshin impact), {STYLE}' if en else STYLE


def expand(card, name, engine):
    """擴大：src/padded.png（四邊灰色）的灰色地方補畫 → src/expand_gen.png；再 make-card-base.py build"""
    folder = os.path.join(CARDS, card)
    padded = os.path.join(folder, 'src', 'padded.png')
    if not os.path.exists(padded):
        subprocess.run([sys.executable, os.path.join(REF, 'make-card-base.py'), 'pad', card], check=True)
    img = to_np(Image.open(padded))
    gray = np.all(np.abs(img - 128) < 1, -1)
    # 灰色的邊（四邊連通的那一大塊），往內多吃 6 像素讓接縫重畫
    lab, _ = ndimage.label(gray)
    border = np.isin(lab, np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    mask = ndimage.binary_dilation(border & gray, iterations=6)
    prompt = ', '.join(x for x in [char_prompt(name), EN.get(name, {}).get('_bg'), 'simple background'] if x)   # 寫 full body 會在腳下多畫一雙鞋
    if engine == 'flux':
        out = flux_fill(img, mask, prompt)
    else:
        # 先用 LaMa 鋪一層顏色（SDXL 看得到大致的色調），再整塊重畫
        out = sdxl_inpaint(lama_fill(img, mask), mask, prompt, strength=EXPAND_STRENGTH)
    Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(folder, 'src', 'expand_gen.png'))
    r = subprocess.run([sys.executable, os.path.join(REF, 'make-card-base.py'), 'build', card], capture_output=True, text=True,
                       encoding='utf8', env=dict(os.environ, PYTHONIOENCODING='utf-8'))
    print('  ' + ' '.join(l.strip() for l in r.stdout.splitlines() if '對齊' in l or '警告' in l))


def flux_fill(img, mask, prompt):
    raise SystemExit('Flux 還沒設定：要先在 Hugging Face 同意 FLUX.1-Fill-dev 的條款並登入（見 reference/local/setup.md）')


def ground(image, phrase):
    """Florence-2：英文描述 → 位置框（可能好幾個）"""
    model, proc = florence()
    task = '<CAPTION_TO_PHRASE_GROUNDING>'
    inputs = proc(text=task + phrase, images=image, return_tensors='pt').to(DEV, torch.float16)
    with torch.no_grad():
        ids = model.generate(input_ids=inputs['input_ids'], pixel_values=inputs['pixel_values'], max_new_tokens=512, num_beams=3, do_sample=False)
    text = proc.batch_decode(ids, skip_special_tokens=False)[0]
    return proc.post_process_generation(text, task=task, image_size=image.size)[task].get('bboxes', [])


def find_boxes(image, phrase, max_area=.5):
    """整張圖找一次，再切成 2×3 塊（互相重疊）各找一次：小東西（花瓣、四葉草）整張圖只找得到幾個。
    比 max_area 大的框不要：光帶、煙、閃電這類效果 Florence-2 都框整張圖，用框切不出來"""
    W, H = image.size
    boxes = list(ground(image, phrase))
    tw, th = W * .6, H * .42
    for i in range(2):
        for j in range(3):
            x0, y0 = round(i * (W - tw)), round(j * (H - th) / 2)
            crop = image.crop((x0, y0, round(x0 + tw), round(y0 + th)))
            boxes += [[b[0] + x0, b[1] + y0, b[2] + x0, b[3] + y0] for b in ground(crop, phrase)
                      if (b[2] - b[0]) * (b[3] - b[1]) < .5 * crop.width * crop.height]
    boxes = [b for b in boxes if (b[2] - b[0]) * (b[3] - b[1]) < max_area * W * H]
    keep = []                                              # 重複的框（重疊超過一半）只留一個
    for b in sorted(boxes, key=lambda b: (b[2] - b[0]) * (b[3] - b[1])):
        if all(iou(b, k) < .5 for k in keep):
            keep.append(b)
    return keep


# 確認框裡的東西時，算同一類的字（Florence-2 把四葉草叫 flower、把水母叫 jellyfish 或 animal…）
SYN = [{'flower', 'petal', 'clover', 'leaf', 'leaves', 'blossom', 'plant', 'lotus', 'rose', 'maple'},
       {'bird', 'dove', 'pigeon', 'chicken', 'animal', 'feather', 'owl', 'crow'},
       {'fish', 'jellyfish', 'seahorse', 'octopus', 'crab', 'animal', 'sea'},
       {'star', 'sparkle', 'light', 'snowflake', 'crystal', 'shard', 'diamond', 'gem'},
       {'bubble', 'ball', 'sphere', 'orb', 'water', 'drop'},
       {'book', 'paper', 'card', 'books'},
       {'cake', 'food', 'dessert', 'cherry', 'jelly', 'pastry', 'fruit'},
       {'lantern', 'lamp', 'light'},
       {'cat', 'dog', 'animal', 'fox', 'panda', 'creature', 'toy', 'plush'}]


def same_kind(phrase, label):
    words = set(phrase.lower().replace('-', ' ').split())
    got = set(label.lower().replace('-', ' ').split())
    if words & got:
        return True
    return any(words & g and got & g for g in SYN)


def region_label(image, b):
    """Florence-2：框裡是什麼（一兩個字）"""
    model, proc = florence()
    W, H = image.size
    q = lambda v, s: min(999, max(0, int(v / s * 1000)))
    t = f'<REGION_TO_CATEGORY><loc_{q(b[0], W)}><loc_{q(b[1], H)}><loc_{q(b[2], W)}><loc_{q(b[3], H)}>'
    inputs = proc(text=t, images=image, return_tensors='pt').to(DEV, torch.float16)
    with torch.no_grad():
        ids = model.generate(input_ids=inputs['input_ids'], pixel_values=inputs['pixel_values'], max_new_tokens=20, num_beams=3, do_sample=False)
    return proc.batch_decode(ids, skip_special_tokens=True)[0].strip()


def iou(a, b):
    w = max(0, min(a[2], b[2]) - max(a[0], b[0])); h = max(0, min(a[3], b[3]) - max(a[1], b[1]))
    inter = w * h
    return inter / ((a[2] - a[0]) * (a[3] - a[1]) + (b[2] - b[0]) * (b[3] - b[1]) - inter + 1e-6)


def segment(image, boxes):
    """SAM 2.1：每個框各一個遮罩"""
    pred = sam()
    pred.set_image(np.asarray(image.convert('RGB')))
    out = []
    for b in boxes:
        with torch.autocast('cuda', dtype=torch.bfloat16):
            masks, scores, _ = pred.predict(box=np.asarray(b, np.float32), multimask_output=False)
        out.append(masks[0] > 0)
    return out


def keep_object(m, img, role):
    """切出來的東西像不像真的物件：
    - 大塊、而且大部分在角色身上的不要（Florence-2 把「閃電」框在頭上、「小鳥」框到腳，切下來會是角色的頭、腳）；
      小的可以（手邊的小鳥、身前的四葉草），會從角色層挖掉
    - 和周圍顏色差不多的不要（背景裡淡淡的裝飾圖案，挖掉只會讓背景變糊）"""
    area = m.sum()
    if area < 30:
        return False
    if (role[m] > .5).mean() > .6 and area > .012 * m.size:
        return False
    ring = ndimage.binary_dilation(m, iterations=6) & ~ndimage.binary_dilation(m, iterations=2)
    if not ring.any():
        return True
    return np.abs(img[m].mean(0) - img[ring].mean(0)).sum() > 40


def role_matte(image):
    """BiRefNet：主體（角色）的不透明度 0..1"""
    from torchvision import transforms
    tf = transforms.Compose([transforms.Resize((1024, 1024)), transforms.ToTensor(),
                             transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])])
    x = tf(image.convert('RGB'))[None].to(DEV).half()
    with torch.no_grad():
        pred = birefnet()(x)[-1].sigmoid()[0, 0].float().cpu().numpy()
    return np.asarray(Image.fromarray((pred * 255).astype(np.uint8)).resize(image.size, Image.BILINEAR), np.float32) / 255


def layers(card, name, plan, A, engine):
    folder = os.path.join(CARDS, card)
    base_im = Image.open(os.path.join(folder, 'base.png')).convert('RGB')
    base = to_np(base_im)
    H, W = base.shape[:2]
    spec = A.layers_json(plan)['layers']                  # 由遠到近：物件、role、物件；每層有 depth
    en = EN.get(name, {})
    # 1. 角色：BiRefNet 的主體（之後扣掉物件）
    alpha_role = role_matte(base_im)
    free('biref')
    # 2. 物件的遮罩
    masks, missing = {}, []
    for l in spec:
        if l['name'] == 'role':
            continue
        boxes = []
        for phrase in [p.strip() for p in en.get(l['name'], '').split(';') if p.strip()]:
            for box in find_boxes(base_im, phrase):        # 分塊找的時候框一定會框到東西，所以每個框再問一次裡面是什麼
                label = region_label(base_im, box)
                if same_kind(phrase, label):
                    boxes.append(box)
        m = np.zeros((H, W), bool)
        for one in segment(base_im, boxes) if boxes else []:
            if keep_object(one, base, alpha_role):
                m |= one
        if m.sum() < 80:
            missing.append(l['name'])                     # 找不到（多半是光帶、煙這類效果）：不做這層，留在背景裡
        else:
            masks[l['name']] = m
    free('flo', 'sam')
    for l in spec:                                         # 不做的層：上一次留下的圖拿掉
        if l['name'] != 'role' and l['name'] not in masks and os.path.exists(os.path.join(folder, l['name'] + '.png')):
            os.remove(os.path.join(folder, l['name'] + '.png'))
    spec = [l for l in spec if l['name'] == 'role' or l['name'] in masks]
    objs = np.zeros((H, W), bool)
    for m in masks.values():
        objs |= m
    alpha = {}
    for l in spec:
        if l['name'] == 'role':
            a = alpha_role * (1 - ndimage.binary_dilation(objs, iterations=1))
        else:
            a = ndimage.gaussian_filter(masks[l['name']].astype(np.float32), .8)
        alpha[l['name']] = np.clip(a, 0, 1)
    # 3. 背景：所有層的範圍（擴大一點）補掉
    used = np.zeros((H, W), bool)
    for a in alpha.values():
        used |= a > .05
    hole = ndimage.binary_dilation(used, iterations=10)
    if engine == 'flux':
        bg = flux_fill(base, hole, 'scenery, background only, ' + STYLE)
    else:
        bg = sdxl_inpaint(lama_fill(base, hole), hole, ', '.join(x for x in ['no humans, scenery, background', en.get('_bg'), STYLE] if x),
                          neg=NEG + ', 1girl, 1boy, person, character, creature, monster, object', strength=BG_STRENGTH)
    # 4. 每層被更近的層擋住的地方：LaMa 補像素，不透明度用「這層的遮罩做閉運算」估出被擋住的形狀
    out = {}
    names = [l['name'] for l in spec]
    for i, n in enumerate(names):
        cover = np.zeros((H, W), bool)
        for m in names[i + 1:]:
            cover |= alpha[m] > .3
        a = alpha[n]
        hidden = cover & ndimage.binary_closing(a > .5, iterations=12) & ~(a > .5)
        px = base.copy()
        if hidden.any():
            px = lama_fill(base, ndimage.binary_dilation(hidden, iterations=2))
            a = np.maximum(a, ndimage.gaussian_filter(hidden.astype(np.float32), 1))
        out[n] = (px, a)
    # 寫檔
    for n, (px, a) in out.items():
        im = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8)).convert('RGBA')
        im.putalpha(Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)))
        im.save(os.path.join(folder, n + '.png'), optimize=True)
    Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8)).save(os.path.join(folder, 'background.png'), optimize=True)
    with open(os.path.join(folder, 'layers.json'), 'w', encoding='utf8') as f:
        json.dump({'layers': spec, 'made_by': 'local'}, f, ensure_ascii=False, indent=2)
    return missing, out, bg


def check_sheet(card, out, bg, dest):
    """檢查圖：底圖｜各層（棋盤格上）｜背景｜疊回｜右下、左上傾斜（只看中間卡片那塊）"""
    folder = os.path.join(CARDS, card)
    base = Image.open(os.path.join(folder, 'base.png')).convert('RGB')
    W, H = base.size
    spec = json.load(open(os.path.join(folder, 'layers.json'), encoding='utf8'))['layers']
    checker = ((np.indices((H, W)).sum(0) // 12) % 2 * 60 + 150).astype(np.uint8)
    ims = {n: Image.open(os.path.join(folder, n + '.png')) for n in out}
    tiles = [base]
    for n, im in ims.items():
        b = Image.fromarray(np.stack([checker] * 3, -1)).convert('RGBA'); b.alpha_composite(im); tiles.append(b)
    bgi = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8)).convert('RGBA')
    tiles.append(bgi)
    stack = [(1, bgi)] + [(l.get('depth', 0), ims[l['name']]) for l in spec]
    cw, ch = round(W / 1.4), round(H / 1.4)
    x0, y0 = (W - cw) // 2, (H - ch) // 2
    for px_, py_ in ((0, 0), (1, 1), (-1, -1)):
        t = Image.new('RGBA', (W, H))
        for d, im in stack:
            tmp = Image.new('RGBA', (W, H)); tmp.paste(im, (round(px_ * -3.5 * d / 100 * cw), round(py_ * 2.6 * d / 100 * ch)), im)
            t.alpha_composite(tmp)
        tiles.append(t.crop((x0, y0, x0 + cw, y0 + ch)))
    sheet = Image.new('RGB', (W * len(tiles), H), (30, 30, 30))
    for i, im in enumerate(tiles):
        sheet.paste(im.convert('RGB'), (W * i, 0))
    sheet.save(dest)


def main():
    p = argparse.ArgumentParser()
    p.add_argument('cards', nargs='+')
    p.add_argument('--stage', default='all', choices=['expand', 'layers', 'all'])
    p.add_argument('--engine', default='sdxl', choices=['sdxl', 'flux'])
    p.add_argument('--check', default=os.path.join(REF, '.check-local'))
    p.add_argument('--force', action='store_true', help='已經有 base.png 也重新擴大')
    a = p.parse_args()
    os.makedirs(a.check, exist_ok=True)
    plans, A = load_plans()
    report = {}
    for name in a.cards:
        plan = plans[name]
        card = A.card_path(name)
        folder = os.path.join(CARDS, card)
        t0 = time.time()
        print(f'== {name}')
        if a.stage in ('expand', 'all') and (a.force or not os.path.exists(os.path.join(folder, 'base.png'))):
            expand(card, name, a.engine)
            free('sdxl')
        if a.stage in ('layers', 'all'):
            if not os.path.exists(os.path.join(folder, 'base.png')):
                print('  沒有 base.png（擴大失敗？）'); report[name] = 'no base'; continue
            missing, out, bg = layers(card, name, plan, A, a.engine)
            free('sdxl', 'lama')
            dest = os.path.join(a.check, name + '.png')
            check_sheet(card, out, bg, dest)
            report[name] = {'missing': missing, 'check': dest, 'sec': round(time.time() - t0)}
            print(f'  好了，{round(time.time() - t0)} 秒' + (f'；找不到、留在背景：{missing}' if missing else '') + f'；檢查圖 {dest}')
    json.dump(report, open(os.path.join(a.check, 'report-' + time.strftime('%H%M%S') + '.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()
