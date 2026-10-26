"""角色牌拆層的 ChatGPT 工作清單：依每張卡的拆法（下面的 BATCHES）產生要送給 ChatGPT 的工作，寫好每張卡的 layers.json。
流程（做法和注意事項見 docs/card-layers-workflow.txt）：
  1. 擴大底圖：python reference/make-card-base.py pad <卡>…，再送 expand 工作（上傳 src/padded.png，請 ChatGPT 補畫四周），
     下載的圖存成 src/expand_gen.png，python reference/make-card-base.py build <卡> → base.png
  2. 拆層：送 layers 工作（上傳 base.png），下載的圖存成 src/<層>_key.png、src/background_gen.png，
     python reference/make-card-layers.py <卡> --check 檢查圖.png
  3. 修圖：效果不好的層用 repair 工作（上傳「這次的結果＋base.png」請 ChatGPT 照底圖重畫），再跑一次 make-card-layers.py

  python reference/card-layer-jobs.py <批次> expand|layers [輸出.json]   這一批的工作（JSON），layers 時順便寫 layers.json
  python reference/card-layer-jobs.py <批次> collect                     把「下載」裡這一批的圖搬進各卡 src/，列出還缺什麼
  python reference/card-layer-jobs.py repair <卡> <層> "哪裡不對" [輸出.json]   一則修圖工作（另存 src/<層>_repair_in.png）

工作 JSON：[{card, layer, images: [要上傳的圖], d: 下載檔名, file: 搬到 src/ 的檔名, p: 提示詞}]
<卡> 是 images/cards/ 底下的路徑：對局的卡是 furina，其他角色牌是 characters/甘雨；BATCHES 裡寫卡名，對局的卡用 id。

拆法：who = 主角（含身上的東西）；key = 幕的顏色（角色身上有綠色用 magenta，有綠又有粉紅用 blue）；
middle / front = 一組中景、前景物件；objects = 多個各自一層的物件 [dict(name, what, depth[, pixels, matte])]。
分開的大物件（好幾塊蛋糕、三隻沙龍成員）各自一層；小星光、泡泡跟著它旁邊的物件；半透明、從角色前面劃過的特效整條放同一層。
depth：背景 1、角色 -0.75；正的在角色後面（越大越遠），比 -0.75 小的在角色前面。
"""
import json
import os
import sys

from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')
CHARS = os.path.join(CARDS, 'characters')
HEX = {'green': '#00FF00 綠色', 'magenta': '#FF00FF 洋紅色', 'blue': '#0000FF 藍色'}
KEY_RGB = {'green': (0, 255, 0), 'magenta': (255, 0, 255), 'blue': (0, 0, 255)}

BATCHES = {
    # 對局的 6 張（images/cards/<id>）
    'match': {
        'furina': dict(key='green', who='芙寧娜本人，包括帽子、頭髮、衣服、手套和鞋子',
                       objects=[dict(name='seahorse', what='左上的水做的海馬（連同牠旁邊的泡泡和星光）', depth=.5),
                                dict(name='octopus', what='右邊的水做的章魚（連同牠旁邊的泡泡和星光）', depth=.3),
                                dict(name='crab', what='左下的水做的螃蟹（連同牠旁邊的泡泡和星光）', depth=-1.05)],
                       front='黃色的十字星星和白色閃光'),
        'columbina': dict(key='green', who='哥倫比婭本人，包括頭飾、頭髮、衣服和身上的披紗',
                          middle='下方的水面波紋',
                          front='她身前和周圍飄動的半透明水流絲帶、飄落的羽毛，以及雙手之間的金色光芒'),
        'lauma': dict(key='magenta', who='菈烏瑪本人，包括角狀頭飾、頭髮、衣服和飾品',
                      middle='綠色的月牙形藤蔓和下方的綠色水流',
                      objects=[dict(name='front', what='飄落的葉子、白色閃光、她手邊發光的月亮符號（連同外圍的弧線和光點），以及劃過她腿上的白綠色光帶', depth=-1.4, pixels='gen', matte='glow')]),
        'chasca': dict(key='green', who='恰斯卡本人，包括帽子、頭髮、衣服、手套、靴子和她拿著的道具',
                       middle='天空中的熱氣球和雲朵',
                       objects=[dict(name='front', what='畫面中劃過的青藍色發光光帶和光線', depth=-1.4, pixels='gen', key='magenta')]),
        'iansan': dict(key='blue', who='伊安珊本人，包括骨頭髮飾、頭髮、衣服、鞋子和手上的啞鈴',
                       middle='飄浮的三角形、星星和光點'),
        'kokomi': dict(key='green', who='珊瑚宮心海本人，包括蝴蝶結、頭髮、衣服和身上的飄帶',
                       middle='游動的魚群、下方的珊瑚和泡泡',
                       objects=[dict(name='jellyfish', what='她手上那隻半透明的水母', depth=-1.2, pixels='gen')],
                       front='左邊到左下角那道藍色的水流'),
    },
    1: {
        '奈芙爾': dict(key='magenta', who='奈芙爾本人，包括頭飾、頭髮、衣服、披風和飾品',
                    middle='飄浮的綠色碎片和菱形裝飾'),
        '菲林斯': dict(key='green', who='菲林斯本人，包括頭髮、衣服、鎖鏈和手上的提燈',
                    objects=[dict(name='flames_back', what='他身後左邊的藍紫色火焰', depth=.3)],
                    front='下方和身前的藍色火焰、星芒'),
        # 第一次 ChatGPT 把音箱機器重畫成有貓耳、手上的金色道具和藍色水流不見了，這次寫清楚
        '愛諾': dict(key='blue', who='愛諾本人，包括頭髮、衣服、鞋子、頭飾和手上的金色道具',
                   objects=[dict(name='speaker', what='她坐著的方形音箱機器（正面有黃色像素字）', depth=-.5),
                            dict(name='icons', what='齒輪圖示和彩色光條', depth=.4)],
                   front='環繞她的藍色水流、泡泡和星芒'),
        '塔利雅': dict(key='green', who='塔利雅本人，包括帽子、頭髮、衣服、披肩和飾品',
                    middle='飄浮的書本和水球', front='下方的藍色水流和黃色星星'),
        '伊涅芙': dict(key='green', who='伊涅芙本人，包括帽子、頭髮、衣服、機械手臂和披風',
                    middle='背景的齒輪和像素方塊',
                    objects=[dict(name='robot', what='左下角的電視機器人', depth=-1.1)]),
        '米卡': dict(key='green', who='米卡本人，包括頭髮、衣服、鞋子、手上的書和肩上的小鳥',
                   middle='飄浮的光點',
                   objects=[dict(name='lantern', what='右下的提燈和書堆', depth=-1.05)],
                   front='下方的金色光流'),
        '歐洛倫': dict(key='green', who='歐洛倫本人，包括兜帽、頭髮、衣服和手上的光球',
                    middle='飄浮的碎石塊', front='紫色的閃電'),
        '絲柯克': dict(key='green', who='絲柯克本人，包括頭飾、頭髮、衣服和手套',
                    middle='飄浮的冰晶碎片和星芒'),
        '嘉明': dict(key='blue', who='嘉明本人，包括頭髮、衣服、鞋子和肩上的舞獅頭',
                   objects=[dict(name='lantern', what='下方的大燈籠', depth=-1.1)],
                   front='金色雲紋和飄落的葉子'),
        '愛可菲': dict(key='green', who='愛可菲本人，包括廚師帽、頭髮、衣服、鞋子和手上的道具（金色餐具、餐盤）',
                    objects=[dict(name='cake_top', what='右上的蛋糕', depth=.45),
                             dict(name='water', what='藍色水流', depth=.2, pixels='gen'),
                             dict(name='jelly', what='左邊的綠色果凍', depth=-1.1),
                             dict(name='cake_bottom', what='下方的蛋糕和櫻桃', depth=-1.3)]),
    },
    2: {
        '伊法': dict(key='green', who='伊法本人，包括帽子、頭髮、衣服、肩上的粉紅色小生物和腰包',
                    front='身前劃過的青色和橘色光線'),
        '瓦雷莎': dict(key='blue', who='瓦雷莎本人，包括頭飾、頭髮、衣服、鞋子和手上的漢堡',
                    middle='背後的愛心標誌和彩色圖形',
                    front='身前的青色光線和閃電'),
        '夢見月瑞希': dict(key='green', who='夢見月瑞希本人，包括頭飾、頭髮、衣服和手上的托盤',
                    middle='背後的紫色雲朵',
                    front='左上和右下的紫色小生物'),
        '鹿野院平藏': dict(key='green', who='鹿野院平藏本人，包括頭髮、衣服和手上的道具',
                    front='身前的青色風刃和白色花朵'),
        '藍硯': dict(key='magenta', who='藍硯本人，包括頭飾、頭髮、衣服和鞋子',
                    middle='飛翔的綠色小鳥'),
        '瑪薇卡': dict(key='green', who='瑪薇卡本人，包括頭髮、衣服、手套和手上的道具',
                    front='身前和下方的火焰'),
        '茜特菈莉': dict(key='green', who='茜特菈莉本人，包括頭飾、頭髮、衣服和抱著的藍色布偶',
                    middle='背後的藍色漩渦和星芒'),
        '希諾寧': dict(key='magenta', who='希諾寧本人，包括頭飾、頭髮、衣服和尾巴',
                    front='藍色的蝴蝶'),
        '賽索斯': dict(key='green', who='賽索斯本人，包括頭髮、衣服、鞋子和手上的金色弓',
                    front='腳邊的紫色雷電符文'),
        '艾梅莉埃': dict(key='blue', who='艾梅莉埃本人，包括帽子、頭髮、衣服和手上的香水瓶',
                    front='右下的花朵、粉紅色花穗和身前的綠色煙霧'),
    },
    3: {
        '卡齊娜': dict(key='magenta', who='卡齊娜本人，包括帽子、頭髮、衣服和鞋子',
                    middle='她坐著的機器',
                    front='黃色星星'),
        '基尼奇': dict(key='magenta', who='基尼奇本人，包括頭髮、衣服和右上的綠色小龍',
                    front='下方飛散的綠色像素方塊'),
        '阿蕾奇諾': dict(key='green', who='阿蕾奇諾本人，包括頭髮、衣服和手套',
                    middle='背後的紅色月亮和紅色火焰'),
        '克洛琳德': dict(key='green', who='克洛琳德本人，包括帽子、頭髮、衣服和手上的道具',
                    front='左下的紫色小鳥和紫色閃電星芒'),
        '瑪拉妮': dict(key='green', who='瑪拉妮本人，包括頭飾、頭髮、衣服和她踩著的衝浪板',
                    front='下方的浪花和水流'),
        '希格雯': dict(key='green', who='希格雯本人，包括頭飾、頭髮、衣服和手上的大針筒',
                    middle='背後的愛心',
                    front='泡泡和下方的粉紅色水母'),
        '蘿莎莉亞': dict(key='green', who='蘿莎莉亞本人，包括頭巾、頭髮、衣服和手上的長槍',
                    front='雪花和下方的冰藍色風'),
        '鍍金旅團·葉輪舞者': dict(key='magenta', who='葉輪舞者本人，包括頭飾、面紗、頭髮和衣服',
                    middle='背後的金色圓環',
                    front='綠色碎片'),
        '千織': dict(key='green', who='千織本人，包括頭飾、頭髮、衣服和手上的道具',
                    middle='背後的黃色布匹',
                    front='黃色和白色的花朵'),
        '閒雲': dict(key='magenta', who='閒雲本人，包括眼鏡、頭髮、衣服和羽毛',
                    front='身前的青色雲紋'),
    },
    4: {
        '菲米尼': dict(key='green', who='菲米尼本人，包括帽子、頭髮、衣服和抱著的企鵝機器',
                    middle='魚群和泡泡',
                    front='下方的水草'),
        '愚人眾·霜役人': dict(key='green', who='霜役人本人，包括面具、頭髮、衣服和手上的長劍',
                    front='雪花和冰藍色光帶'),
        '娜維婭': dict(key='green', who='娜維婭本人，包括帽子、頭髮、衣服和手上的傘',
                    middle='白色的鴿子',
                    front='飄落的黃色花瓣'),
        '夏沃蕾': dict(key='green', who='夏沃蕾本人，包括帽子、頭髮、衣服和手上的道具',
                    front='身前的火焰和星芒'),
        '卡維': dict(key='magenta', who='卡維本人，包括頭髮、衣服和手上的道具',
                    middle='背後的綠色建築模型和方塊'),
        '雲堇': dict(key='green', who='雲堇本人，包括頭飾、頭髮和衣服',
                    front='飄落的粉紅花瓣'),
        '辛焱': dict(key='green', who='辛焱本人，包括頭髮、衣服和手上的琵琶',
                    front='身前的火焰和音符'),
        '萊歐斯利': dict(key='green', who='萊歐斯利本人，包括頭髮、衣服和手套',
                    front='冰藍色光弧和雪花'),
        '久岐忍': dict(key='magenta', who='久岐忍本人，包括面罩、頭髮、衣服和手上的刀',
                    front='紫色閃電光帶和花瓣'),
        '琺露珊': dict(key='magenta', who='琺露珊本人，包括頭髮和衣服',
                    middle='背後的青色幾何線條和三角形'),
    },
    5: {
        '綺良良': dict(key='magenta', who='綺良良本人，包括耳朵、尾巴、頭髮、衣服和手上的箱子',
                    middle='飄浮的紙箱和綠色葉子'),
        '那維萊特': dict(key='green', who='那維萊特本人，包括頭髮、衣服和手杖',
                    front='水球和泡泡'),
        '夏洛蒂': dict(key='green', who='夏洛蒂本人，包括帽子、頭髮、衣服和相機',
                    front='飄散的紙張和星星'),
        '愚人眾·雷螢術士': dict(key='magenta', who='雷螢術士本人，包括兜帽、面具、頭髮、衣服和手上的燈籠',
                    front='紫色閃電'),
        '早柚': dict(key='magenta', who='早柚本人，包括頭上的帽子和葉子、頭髮和衣服',
                    middle='背後的粉紅色雲朵',
                    front='飄落的花瓣'),
        '托馬': dict(key='green', who='托馬本人，包括頭髮、衣服和手上的長槍',
                    front='下方的火焰'),
        '鍍金旅團·熾沙敘事人': dict(key='green', who='熾沙敘事人本人，包括兜帽、面紗、頭髮和衣服',
                    middle='背後的金色三角形紋章',
                    front='火焰'),
        '「女士」': dict(key='green', who='「女士」本人，包括面具、頭髮和衣服',
                    front='冰晶和雪花'),
        '艾爾海森': dict(key='magenta', who='艾爾海森本人，包括頭髮、衣服和手上的書',
                    middle='背後的綠色葉子圖案和紙張'),
        '五郎': dict(key='green', who='五郎本人，包括耳朵、頭髮、衣服、尾巴和手上的弓',
                    middle='右上的狗狗旗子和光點'),
    },
    6: {
        '琳妮特': dict(key='magenta', who='琳妮特本人，包括耳朵、頭髮、衣服和帽子',
                    front='青色的風、彩帶和星芒'),
        '林尼': dict(key='green', who='林尼本人，包括帽子、頭髮和衣服',
                    front='撲克牌、彩帶和火焰'),
        '夜蘭': dict(key='green', who='夜蘭本人，包括頭髮、衣服和毛皮披肩'),
        '萊依拉': dict(key='green', who='萊依拉本人，包括兜帽、頭髮和衣服',
                    front='星星和星座光點'),
        '妮露': dict(key='green', who='妮露本人，包括頭飾、頭紗、頭髮和衣服',
                    front='身前的水流和泡泡'),
        '多莉': dict(key='green', who='多莉本人，包括帽子、頭髮、衣服和手上的神燈',
                    middle='她坐著的紫色神燈精靈',
                    front='金幣'),
        '白朮': dict(key='magenta', who='白朮本人，包括頭髮、衣服和肩上的白蛇',
                    front='綠色光帶'),
        '瑤瑤': dict(key='magenta', who='瑤瑤本人，包括頭飾、頭髮、衣服、背簍和抱著的黃色玩偶',
                    front='綠色四葉草'),
        '流浪者': dict(key='green', who='流浪者本人，包括斗笠、頭髮和衣服',
                    front='身前的青色風和星星'),
        '迪希雅': dict(key='green', who='迪希雅本人，包括頭髮、衣服和大劍',
                    front='下方的火焰'),
    },
    7: {
        '七七': dict(key='green', who='七七本人，包括帽子、符咒、頭髮和衣服',
                    middle='飛翔的小鳥',
                    front='下方的綠色風'),
    },
}

TAIL = '不要陰影、不要棋盤格、不要邊框、不要裁切，輸出直式圖片。'
EXPAND = ('這張圖中間是一張完整的插畫，四周的灰色是空白。請把畫面往四周延伸、補滿所有灰色的地方：背景自然延伸；'
          '角色和其他物件被插畫邊緣切掉的部分（手、腳、頭髮、衣擺、道具、尾巴）請畫出完整的樣子。'
          '中間原本的插畫完全不要改（位置、大小、細節都一樣），延伸的部分畫風、顏色、光線都要和原圖一致、看不出接縫。'
          '不要留下任何灰色，不要加邊框、不要裁切，輸出直式圖片。')


def card_path(name):
    """BATCHES 的卡名 → images/cards/ 底下的路徑"""
    return name if os.path.exists(os.path.join(CARDS, name + '.png')) else 'characters/' + name


def extras(plan):
    """中景、前景、objects 整理成一串 (層名, 內容, 深度, 其他設定)，由遠到近"""
    out = []
    if plan.get('middle'):
        out.append(('middle', plan['middle'], .35, {}))
    for o in plan.get('objects', []):
        out.append((o['name'], o['what'], o['depth'], {k: v for k, v in o.items() if k in ('pixels', 'matte', 'key')}))
    if plan.get('front'):
        out.append(('front', plan['front'], -1.4, {'pixels': 'gen'}))   # 前景多半是光效、水流（半透明）
    return sorted(out, key=lambda x: -x[2])


def jobs(name, plan):
    """拆層工作：[(層名, 提示詞)]，最後一則是背景"""
    hexc = HEX[plan['key']]
    ex = extras(plan)
    whats = [w for _, w, _, _ in ex]
    out = []
    excl = ('，不包括角色周圍的' + '、'.join(whats) + '；角色被這些東西擋住的部分請自然補完整') if whats else ''
    out.append(('role', f'請編輯這張圖：只保留畫面中的主角（{plan["who"]}），姿勢、五官、細節、位置、大小、構圖比例完全不要改{excl}；'
                        f'主角的全身要完整（畫面邊緣的手腳、頭髮、衣擺也畫出來）。把主角以外的所有東西全部換成純色 {hexc}。' + TAIL))
    for layer, what, _, opts in ex:
        others = '、'.join(['角色本人'] + [w for w in whats if w != what] + ['背景'])
        out.append((layer, f'請編輯這張圖：只保留畫面中的{what}，它們的形狀、顏色、透明感、位置、大小完全不要改，被角色或其他東西擋住的部分請自然補完整。'
                           f'其他所有東西（{others}）全部換成純色 {HEX[opts.get("key", plan["key"])]}。' + TAIL))
    gone = '、'.join(['角色本人'] + whats)
    out.append(('background', f'請編輯這張圖：把{gone}全部完整移除，被擋住的地方用周圍的背景自然補滿。'
                              '其他部分（背景的顏色、漸層、畫風）不要改，構圖比例不變，不要裁切、不要加邊框，輸出直式圖片。'))
    return out


def layers_json(plan):
    ex = extras(plan)
    specs = [{'name': n, 'key': plan['key'], 'depth': d, **o} for n, _, d, o in ex if d > -.75]
    specs.append({'name': 'role', 'key': plan['key'], 'depth': -.75})
    specs += [{'name': n, 'key': plan['key'], 'depth': d, **o} for n, _, d, o in ex if d <= -.75]
    return {'layers': specs}


def prefix(name, listing):
    """下載檔名的開頭：角色牌用 wiki 的 entry id，對局的卡用 id"""
    return listing[name]['entry_page_id'] if name in listing else name


def build(batch, stage, listing, write=True):
    out = []
    for name, plan in batch.items():
        path = card_path(name)
        folder = os.path.join(CARDS, path)
        os.makedirs(os.path.join(folder, 'src'), exist_ok=True)
        pfx = prefix(name, listing)
        if stage == 'expand':
            out.append({'card': path, 'layer': 'expand', 'images': [os.path.join(folder, 'src', 'padded.png')],
                        'd': f'{pfx}_expand.png', 'file': 'expand_gen.png', 'p': EXPAND})
            continue
        if write:
            with open(os.path.join(folder, 'layers.json'), 'w', encoding='utf8') as f:
                json.dump(layers_json(plan), f, ensure_ascii=False, indent=2)
        for layer, prompt in jobs(name, plan):
            out.append({'card': path, 'layer': layer, 'images': [os.path.join(folder, 'base.png')], 'd': f'{pfx}_{layer}.png',
                        'file': 'background_gen.png' if layer == 'background' else f'{layer}_key.png', 'p': prompt})
    return out


def repair(path, layer, problem, plan_key):
    """修圖：把這次的結果（疊在幕的顏色上）和底圖一起交給 ChatGPT，請它照底圖重畫"""
    folder = os.path.join(CARDS, path)
    hexc = HEX[plan_key]
    if layer == 'background':
        src = os.path.join(folder, 'background.png')
        p = (f'第一張圖是把第二張圖的角色和物件拿掉之後的背景，但有地方畫得不好：{problem}。'
             '請以第二張圖為準重新繪製第一張的背景：背景的構圖、顏色、細節要和第二張圖一樣，只是沒有角色和那些物件，'
             '被擋住的地方自然補滿。不要加邊框、不要裁切，輸出直式圖片。')
        file = 'background_gen.png'
    else:
        im = Image.open(os.path.join(folder, layer + '.png')).convert('RGBA')
        bg = Image.new('RGBA', im.size, KEY_RGB[plan_key] + (255,))
        bg.alpha_composite(im)
        src = os.path.join(folder, 'src', f'{layer}_repair_in.png')
        bg.convert('RGB').save(src)
        p = (f'第一張圖是從第二張圖拆出來的一層（純色背景上的東西），但有地方和第二張圖不一樣：{problem}。'
             '請以第二張圖為準重新繪製第一張：第一張裡的東西的形狀、顏色、細節、位置、大小都要和第二張圖一樣，'
             f'其他地方維持純色 {hexc}。' + TAIL)
        file = f'{layer}_key.png'
    name = path.split('/')[-1]
    return {'card': path, 'layer': layer, 'images': [src, os.path.join(folder, 'base.png')],
            'd': f'{name}_{layer}_repair.png', 'file': file, 'p': p}


def collect(out):
    downloads = os.path.join(os.path.expanduser('~'), 'Downloads')
    missing = []
    for job in out:
        src = os.path.join(downloads, job['d'])
        dst = os.path.join(CARDS, job['card'], 'src', job['file'])
        if os.path.exists(src):
            if os.path.exists(dst):                       # 舊的留一份備查
                os.replace(dst, dst[:-4] + '_old.png')
            os.replace(src, dst)
        elif not os.path.exists(dst):
            missing.append(f"{job['card']} {job['layer']}")
    print('還缺：' + ('、'.join(missing) if missing else '沒有'))


def main(batches, argv):
    listing = {e['name']: e for e in json.load(open(os.path.join(CHARS, '清單.json'), encoding='utf8'))}
    if argv[0] == 'repair':
        path, layer, problem = argv[1], argv[2], argv[3]
        key = json.load(open(os.path.join(CARDS, path, 'layers.json'), encoding='utf8'))['layers'][0]['key']
        out = [repair(path, layer, problem, key)]
        dest = argv[4] if len(argv) > 4 else None
    else:
        batch = batches[argv[0] if argv[0] in batches else int(argv[0])]
        if argv[1] == 'collect':
            collect(build(batch, 'expand', listing, False) + build(batch, 'layers', listing, False))
            return
        out = build(batch, argv[1], listing)
        dest = argv[2] if len(argv) > 2 else None
    text = json.dumps(out, ensure_ascii=False, indent=1)
    if dest:
        open(dest, 'w', encoding='utf8').write(text)
        print(len(out), '則工作 →', dest)
    else:
        sys.stdout.reconfigure(encoding='utf-8')
        print(text)


if __name__ == '__main__':
    main(BATCHES, sys.argv[1:])
