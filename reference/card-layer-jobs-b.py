"""角色牌拆層的 ChatGPT 工作清單（後半：阿貝多 … 杜林）。用法和 card-layer-jobs.py 一樣，
提示詞、layers.json、collect 都直接用那邊的函式，這裡只放每張卡的拆法：

  python reference/card-layer-jobs-b.py <批次> expand|layers [輸出.json]
  python reference/card-layer-jobs-b.py <批次> collect
"""
import importlib.util
import json
import os
import sys

spec = importlib.util.spec_from_file_location('jobs_a', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'card-layer-jobs.py'))
A = importlib.util.module_from_spec(spec)
spec.loader.exec_module(A)

BATCHES = {
    1: {
        '阿貝多': dict(key='green', who='阿貝多本人，包括頭髮、衣服、手套、披風和手上發光的金色星芒',
                    middle='背後的金色圓形紋章和金色碎片', front='下方的金色弧形刀刃和金色花形紋章'),
        '麗莎': dict(key='green', who='麗莎本人，包括帽子、頭髮、衣服、絲襪和鞋子',
                   middle='背後的玫瑰藤蔓', front='右下的紫色提燈、書堆和飄落的紫色花瓣'),
        '楓原萬葉': dict(key='green', who='楓原萬葉本人，包括頭髮、衣服、鞋子和手上的刀',
                     middle='上方的楓樹枝和楓葉', front='飄落的紅色楓葉'),
        '煙緋': dict(key='green', who='煙緋本人，包括帽子、頭髮、衣服、靴子和手上的天秤與道具',
                   middle='背後的紅色印章和文字'),
        '坎蒂絲': dict(key='green', who='坎蒂絲本人，包括頭飾、頭髮、衣服、長槍和盾牌'),
        '納西妲': dict(key='magenta', who='納西妲本人，包括頭髮、頭飾、衣服、鞋子和手邊的神燈',
                    middle='背後的大葉子和綠色光帶', front='前方飄浮的綠色星形光點'),
        '鍾離': dict(key='green', who='鍾離本人，包括頭髮、衣服、手套和長辮子',
                   front='下方的金色煙霧'),
        '魈': dict(key='magenta', who='魈本人，包括頭髮、衣服、項鍊和手上的長槍',
                  middle='背後的黑色風刃', front='身前的黑色風刃和綠色蝴蝶光點'),
        '溫迪': dict(key='magenta', who='溫迪本人，包括帽子、頭髮、衣服、斗篷和手上的豎琴',
                   middle='上方的白鴿', front='下方的白鴿、青色緞帶和黃色花朵'),
        '八重神子': dict(key='green', who='八重神子本人，包括頭飾、頭髮和衣服',
                     middle='背後的紫色煙霧和紫色水晶狐狸'),
    },
    2: {
        '雷電將軍': dict(key='green', who='雷電將軍本人，包括頭飾、頭髮和衣服',
                     middle='背後的紫色雷電圓環和三個紫色圓球', front='前方的紫色閃電'),
        '安柏': dict(key='blue', who='安柏本人，包括蝴蝶結、護目鏡、頭髮、衣服、靴子和手上的弓',
                   middle='她坐著的倒下樹幹', front='下方的草叢'),
        '胡桃': dict(key='green', who='胡桃本人，包括帽子、頭髮、衣服、鞋襪和手上的長槍',
                   middle='背後的白色幽靈', front='藍色的鬼火'),
        '達達利亞': dict(key='green', who='達達利亞本人，包括面具、頭髮、衣服和手上的弓',
                     middle='背後的深藍色人影', front='身前的藍色水流'),
        '申鶴': dict(key='green', who='申鶴本人，包括頭髮、髮飾、衣服和緞帶',
                   front='身前的藍色符咒和冰晶光線'),
        '荒瀧一斗': dict(key='green', who='荒瀧一斗本人，包括角、頭髮、衣服和手上的大刀',
                     front='飛散的岩石碎塊和紅色火焰'),
        '提納里': dict(key='blue', who='提納里本人，包括耳朵、頭髮、衣服和手上的弓',
                    middle='背後的綠色光帶和藤蔓', front='飄浮的黃色星星光點'),
        '神里綾人': dict(key='green', who='神里綾人本人，包括頭髮、衣服和手套',
                     middle='背後的雲朵', front='身前的藍色水流和粉紅花瓣'),
        '優菈': dict(key='green', who='優菈本人，包括頭飾、頭髮、衣服、靴子和大劍',
                   front='雪花和身前的冰藍色光帶'),
        '九條裟羅': dict(key='green', who='九條裟羅本人，包括面具、頭髮、黑色翅膀、衣服和弓',
                     middle='背後的滿月', front='紫色閃電和飄落的黑色羽毛'),
    },
    3: {
        '北斗': dict(key='green', who='北斗本人，包括頭髮、衣服、靴子和大劍',
                   front='紫色閃電和下方的白色浪花'),
        '可莉': dict(key='green', who='可莉本人，包括帽子、頭髮、衣服、靴子、背包和書',
                   middle='背後的爆炸光芒和小炸彈', front='紅色四葉花'),
        '砂糖': dict(key='magenta', who='砂糖本人，包括頭飾、眼鏡、頭髮、衣服、靴子、手上的書和燒瓶',
                   middle='飄浮的藍綠色蝴蝶', front='右下的玻璃燒瓶'),
        '琴': dict(key='magenta', who='琴本人，包括頭髮、衣服、披風和手上的劍',
                  front='環繞的青綠色風和白色鳥'),
        '凝光': dict(key='green', who='凝光本人，包括頭飾、頭髮、衣服和菸斗',
                   front='飄落的金色銀杏葉'),
        '諾艾爾': dict(key='green', who='諾艾爾本人，包括頭飾、頭髮、盔甲、衣服和大劍',
                    front='金色光芒碎片和光點'),
        '柯萊': dict(key='magenta', who='柯萊本人，包括頭髮、衣服、手上的綠色布偶和弓',
                   middle='背後的植物藤蔓', front='下方的綠色藤蔓和光點'),
        '菲謝爾': dict(key='green', who='菲謝爾本人，包括頭飾、頭髮和衣服',
                    front='紫色閃電和羽毛'),
        '雷澤': dict(key='blue', who='雷澤本人，包括頭髮、兜帽和衣服',
                   middle='背後的樹枝和綠葉', front='紫色閃電'),
        '刻晴': dict(key='green', who='刻晴本人，包括頭髮、頭飾和衣服',
                   front='環繞的紫色閃電光帶'),
    },
    4: {
        '賽諾': dict(key='green', who='賽諾本人，包括頭冠、頭髮、衣服和長杖',
                   front='下方的金色沙流'),
        '班尼特': dict(key='magenta', who='班尼特本人，包括護目鏡、頭髮、衣服和靴子',
                    middle='背後的金色光弧和星星', front='前方的火焰'),
        '宵宮': dict(key='green', who='宵宮本人，包括頭髮、衣服和手上的仙女棒',
                   middle='背後的煙花'),
        '香菱': dict(key='magenta', who='香菱本人，包括頭髮、衣服和長槍',
                   front='黃色熊貓鍋巴和紅色雲紋'),
        '迪盧克': dict(key='green', who='迪盧克本人，包括頭髮、衣服和手上停著的老鷹',
                    front='下方的紅色火焰'),
        '芭芭拉': dict(key='magenta', who='芭芭拉本人，包括頭飾、頭髮、衣服、鞋子和手上的書',
                    middle='背後的星星', front='前方的彩色五線譜、音符和光點'),
        '行秋': dict(key='magenta', who='行秋本人，包括頭髮、衣服和手上的書',
                   middle='背後的綠色長劍', front='下方飛翔的藍色鳥'),
        '莫娜': dict(key='green', who='莫娜本人，包括帽子、頭髮和衣服',
                   middle='背後的打開的書本', front='身前的水流和星星'),
        '神里綾華': dict(key='green', who='神里綾華本人，包括頭飾、頭髮、衣服和手上的扇子',
                     front='飄落的粉紅花瓣'),
        '重雲': dict(key='green', who='重雲本人，包括頭髮、衣服和手上的符咒',
                   front='前方的冰晶和雪花'),
    },
    5: {
        '凱亞': dict(key='green', who='凱亞本人，包括頭髮、衣服和披風',
                   front='金色閃光'),
        '迪奧娜': dict(key='green', who='迪奧娜本人，包括帽子、耳朵、尾巴、頭髮、衣服和手上的弓',
                    front='前景的兩隻貓'),
        '甘雨': dict(key='magenta', who='甘雨本人，包括角、頭髮、衣服和手上的弓',
                   middle='下方的荷葉和蓮花', front='雪花和水球'),
        '葉洛亞': dict(key='green', who='葉洛亞本人，包括頭髮、衣服和手上的燈籠武器',
                    front='前方的金色光流和星芒'),
        '雅珂達': dict(key='magenta', who='雅珂達本人，包括帽子、護目鏡、頭髮、衣服和手套',
                    middle='背後的粉色和青色塗鴉符號', front='下方的貓頭布偶和青色風'),
        '杜林': dict(key='green', who='杜林本人，包括角、頭髮、衣服、靴子、翅膀和尾巴',
                   front='環繞的金色光帶和星芒'),
    },
}

if __name__ == '__main__':
    A.main(BATCHES, sys.argv[1:])
