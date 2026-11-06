// 牌盒（牌桌）清單：牌組外觀設置用（js/tcg/decks.js）。由 tools/fetch-card-boxes.py 從 HoYoLAB wiki 產生，不要手改
//   name 名稱、file images/boards/ 裡的圖、desc 牌盒描述（\n 是換行）、shop 卡牌商店才買得到（畫面上鎖住）
window.CARD_BOXES = [
  {"name": "蒙德", "file": "mondstadt.png", "desc": "不止的青風吹息，撥弄弦琴奏響幽音，\n風花多情的絮談也被吹散，翩然跌落清泉的心底。", "shop": false},
  {"name": "璃月", "file": "liyue.png", "desc": "如月之恆，如日之升。\n地山磐石，品物咸亨。", "shop": false},
  {"name": "稻妻", "file": "inazuma.png", "desc": "紫電須臾逝，鳴神獨彷徨。\n癡夢逢又別，世事皆無常。", "shop": false},
  {"name": "須彌", "file": "sumeru.png", "desc": "慧草啊，不要悲傷！\n熾風的苦旅也有盡頭。\n慈雨會降下，百花會綻放…\n聽啊，聽那染綠鄉園的曲調又被唱響。", "shop": false},
  {"name": "楓丹", "file": "fontaine.png", "desc": "明澈之水彌永流淌，隨著細雨飄落至大陸的每個角落。有限的罪惡終會消逝，而世界的戲劇永無落幕之刻。", "shop": true},
  {"name": "納塔", "file": "natlan.png", "desc": "正如永恆的活火流轉不息，鬥爭與變化才是萬有之王。", "shop": true},
  {"name": "挪德卡萊", "file": "nod-krai.png", "desc": "新月撫過植被的嫩芽，將潮汐般的行跡紋上它們的枝杈。", "shop": true},
];
