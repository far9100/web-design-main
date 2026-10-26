"""角色牌拆層的 ChatGPT 工作清單（魔物牌，清單.json 陣營是「魔物」或 Monster 的 31 張）。用法和 card-layer-jobs.py 一樣，
提示詞、layers.json、collect 都用那邊的函式，這裡只放每張卡的拆法：

  python reference/card-layer-jobs-m.py <批次> expand|layers [輸出.json]
  python reference/card-layer-jobs-m.py <批次> collect
"""
import importlib.util
import os
import sys

spec = importlib.util.spec_from_file_location('jobs_a', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'card-layer-jobs.py'))
A = importlib.util.module_from_spec(spec)
spec.loader.exec_module(A)
G, M, B = 'green', 'magenta', 'blue'

BATCHES = {
    1: {
        '黑蛇騎士·斬風之劍': dict(key=M, who='黑蛇騎士本人，包括盔甲、披風和手上的大劍', front='身前的青綠色風刃'),
        '靈覺隱修的迷者': dict(key=G, who='迷者本人，包括頭飾、面具、頭髮、衣服和手上的冰晶', front='雪花和冰藍色光帶'),
        '實驗性場力發生裝置': dict(key=B, who='場力發生裝置本體（金色的圓形機械和中間的眼睛）', middle='上方的金色光環',
                             front='飛散的碎石和下方的金色光'),
        '聖骸牙獸': dict(key=M, who='聖骸牙獸本體，包括頭骨、身體、爪子和尾巴', front='身前的綠色光帶'),
        '金焰絨翼龍暴君': dict(key=G, who='絨翼龍暴君本體，包括頭、翅膀、身體、爪子和尾巴', front='粉紅色和紅色的火焰羽毛'),
        '聖骸角鱷': dict(key=G, who='聖骸角鱷本體，包括頭骨、身體和爪子', middle='背後的冰藍色水流', front='泡泡'),
        '黑蛇騎士·摧岩之鉞': dict(key=G, who='黑蛇騎士本人，包括盔甲、披風和手上的大斧', front='下方的金色光芒和碎石'),
        '水形幻人': dict(key=G, who='水形幻人本體（白色的盔甲面具和身體）', front='身前的藍色水流和水花'),
        '蝕滅的源焰之主': dict(key=G, who='源焰之主本體，包括頭、翅膀、身體和尾巴', front='身前的橘色和紫色火焰'),
        '貪吃匿葉龍山王': dict(key=M, who='匿葉龍山王本體，包括頭、葉子、身體和腳', front='環繞的金色光帶'),
    },
    2: {
        '黃金王獸': dict(key=G, who='黃金王獸本體，包括頭、鬃毛、身體和爪子', middle='背後飄浮的金色小王獸',
                     front='金色的光球和火焰'),
        '深淵詠者·紫電': dict(key=G, who='深淵詠者本人，包括頭冠、面具和長袍', front='紫色閃電'),
        '丘丘水行遊俠': dict(key=G, who='丘丘遊俠本人，包括面具、頭髮、衣服和手上的大鐮刀', front='下方的藍色史萊姆'),
        '阿佩普的綠洲守望者': dict(key=M, who='綠洲守望者本體（綠色的蛇形身體和頭部）', front='下方的水波和光點'),
        '聖骸飛蛇': dict(key=M, who='聖骸飛蛇本體，包括頭、角、身體和尾巴', middle='背後的沙塵'),
        '聖骸毒蠍': dict(key=G, who='聖骸毒蠍本體，包括頭骨、鉗子、身體和尾巴', front='紫色閃電'),
        '吞星之鯨': dict(key=G, who='吞星之鯨本體（冰藍色的鯨魚身體）', middle='背後的黑色碎片和黑洞',
                     front='星芒和光點'),
        '深淵使徒·激流': dict(key=G, who='深淵使徒本人，包括頭盔、盔甲、衣服和手上的長劍', front='藍色水流和水珠'),
        '鐵甲熔火帝皇': dict(key=G, who='熔火帝皇本體（白色的甲殼和中間的熔岩身體）',
                       objects=[dict(name='small', what='右下的小隻熔火蟹', depth=-1.1)], front='火焰'),
        '千年珍珠駿麟': dict(key=G, who='珍珠駿麟本體，包括頭、角、鰭和身體', front='身前飄散的紫色和藍色碎片'),
    },
    3: {
        '無相之冰': dict(key=M, who='無相之冰本體（所有冰藍色的方塊）', front='環繞的冰藍色風和雪花'),
        '若陀龍王': dict(key=G, who='若陀龍王本體，包括頭、角、身體和爪子', middle='背後的金色樹枝和葉子',
                     front='下方的金色光帶和岩石'),
        '特瓦林': dict(key=M, who='特瓦林本體，包括頭、翅膀、身體和尾巴', front='身前的青色風'),
        '雷音權現': dict(key=G, who='雷音權現本體（紫色的身體和翅膀）', front='紫色閃電和飛散的碎石'),
        '無相之雷': dict(key=G, who='無相之雷本體（所有紫色的方塊）', front='紫色閃電'),
        '深淵詠者·淵火': dict(key=G, who='深淵詠者本人，包括頭冠、面具和長袍', front='下方的火焰'),
        '翠翎恐蕈': dict(key=M, who='翠翎恐蕈本體，包括頭冠羽毛、身體和腳', front='環繞的綠色光帶'),
        '丘丘岩盔王': dict(key=G, who='丘丘岩盔王本人，包括岩石盔甲、面具和身體', middle='背後的金色光芒',
                      front='下方的金色光環'),
        '魔偶劍鬼': dict(key=G, who='魔偶劍鬼本體，包括面具、盔甲和手上的刀', front='身前的青色風刃'),
        '純水精靈·洛蒂婭': dict(key=G, who='洛蒂婭本體（中間發光的水精靈）', middle='飛翔的水鳥',
                         front='下方的水狐狸和水花'),
        '無相之水': dict(key=G, who='無相之水本體（所有藍色的方塊）', front='環繞的藍色水流和泡泡'),
    },
    # 愚人眾的三張（陣營是愚人眾，不是魔物；後半的拆法檔漏了，放在這裡）
    4: {
        '愚人眾·冰螢術士': dict(key=M, who='冰螢術士本人，包括兜帽、面具、頭髮、衣服和手上的冰晶燈籠', front='雪花和白色的冰霧'),
        '愚人眾·火之債務處理人': dict(key=G, who='債務處理人本人，包括兜帽、面具、衣服和手上的刀', front='身前的火焰和飛散的黑色羽毛'),
        '愚人眾·藏鏡仕女': dict(key=G, who='藏鏡仕女本人，包括頭冠、面紗、頭髮和衣服', middle='背後的冰晶碎片和光線',
                         front='星芒和光點'),
    },
}

if __name__ == '__main__':
    A.main(BATCHES, sys.argv[1:])
