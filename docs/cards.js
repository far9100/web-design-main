// 卡片的作法照 card-main（C:\Users\fartw\Desktop\card-main，規範見那邊的 README「卡框等級」）：
// 每張卡一個資料夾 art/<系列資料夾>/<角色資料夾>/，放素材和 card.js：CARD({ name: '甘雨', ...設定 })。
// 對局用哪張卡寫在 data/tcg-data.js 的 card（例如 card: 'invokation/furina'），網頁只載入用到的卡（js/tcg/card-art.js）。
// SERIES 是 art/ 裡有哪些卡的總表（網頁不讀它），tools/fetch-cards.py 補新卡時會加進 dirs
//   name    系列名稱
//   source  原圖來源
//   dir     系列資料夾（art/ 底下）
//   dirs    這個系列的卡（系列資料夾底下的角色資料夾，英文角色名）
//           同一系列有同一個角色兩張以上時，資料夾加 _2、_3⋯⋯
//
// card.js 的設定
// 必填
//   name        角色名（沒有卡圖時顯示在色塊上）
// 卡框等級
//   frame       這張卡做到哪一級：'bronze' 銅 / 'silver' 銀 / 'gold' 金 / 'shiny' 閃耀。預設 'bronze'
//               銅：一張圖、框不變；銀：框隨角度打光、可有 gen 粒子；金：背景分層＋去背角色，傾斜時錯開；閃耀：再加彩虹
// 檔名（可省略，省略時自動依序尋找；都相對於該卡資料夾）
//   bg          背景檔名；預設找 background.png / background.jpg / background.webp / bg.png / bg.jpg
//               也可以給分層陣列（由後到前），每層 { src: '圖片', depth } 或 { gen: '特效名稱', depth, ...選項 }
//               depth 0..1：越大越遠、傾斜時位移越多；負值（-1..0）= 比角色更近，要配 front: true。圖片層要同尺寸、彼此對齊；src 含 '/' 時相對於 index.html
//               x / y：這一層個別位移（背景圖寬高的比例，正值往右／往下），用來微調拆開的前景物件位置
//               front: true：這一層疊在角色前面（照樣依 depth 位移），用來擋住角色圖的下緣切口
//   chara       角色檔名；預設找 role.png / role.jpg / role.webp / chara.png / chara.jpg / character.png（角色圖需要透明背景）
//               銅、銀的卡可以沒有角色圖（角色直接畫在背景那一張圖裡）；金、閃耀一定要有
// 程式繪製的特效（gen）
//               先找這張卡自己的 effects，再找 js/card/ 底下的共用特效（目前有 sparkles，選項見 js/card/sparkles.js）
//   effects     這張卡專屬的特效：{ 名稱: { init(l, view), draw(l, t) } }，寫法見 js/card/effects.js 與 README
// 背景定位
//   bgFocus     要放在卡片正中央的點，圖的相對座標 [x, y]（0..1）。預設 [.5, .5]
//   bgScale     蓋滿卡片後再放大的倍率。1 = 剛好蓋滿；焦點不在圖中央時要放大一些才能真的置中
// 角色定位
//   charaScale  角色圖高度 ÷ 插圖高度。1 = 整身剛好；大於 1 會站滿卡片、腳被下框遮掉
//   charaAnchor 'top'（頭頂貼齊插圖上緣）或 'bottom'（腳底貼齊插圖下緣）。預設 'top'
//   charaY      垂直偏移（插圖高度的比例）。負值往上，頭頂會超出卡框（破框效果）
//   charaX      水平偏移（插圖寬度的比例）。預設 0 = 置中
//   charaRot    角色旋轉角度（度）。正值順時針、負值逆時針，以角色圖中心為軸。預設 0
//   depthScale  背景分層每單位深度放大多少（預設 .1）；用擴大底圖、各層彼此對齊的卡設 0
//   breakOut    false = 不破框（超出插圖窗上緣的部分不顯示）；角色圖的上緣本來就是裁切邊時用。預設 true
window.SERIES = [
  { name: '七聖召喚', source: '原神 · 七聖召喚 Genius Invokation TCG', dir: 'invokation',
    dirs: [
      'ganyu',
      'diona',
      'kaeya',
      'chongyun',
      'kamisato-ayaka',
      'mona',
      'xingqiu',
      'barbara',
      'diluc',
      'xiangling',
      'yoimiya',
      'bennett',
      'cyno',
      'keqing',
      'razor',
      'fischl',
      'collei',
      'noelle',
      'ningguang',
      'jean',
      'sucrose',
      'rhodeia-of-loch',
      'mirror-maiden',
      'fatui-pyro-agent',
      'maguu-kenki',
      'stonehide-lawachurl',
      'jadeplume-terrorshroom',
      'klee',
      'beidou',
      'kujou-sara',
      'sangonomiya-kokomi',
      'eula',
      'kamisato-ayato',
      'tighnari',
      'arataki-itto',
      'shenhe',
      'tartaglia',
      'hu-tao',
      'amber',
      'raiden-shogun',
      'yae-miko',
      'venti',
      'xiao',
      'zhongli',
      'nahida',
      'fatui-cryo-cicin-mage',
      'abyss-lector-fathomless-flames',
      'electro-hypostasis',
      'candace',
      'yanfei',
      'kaedehara-kazuha',
      'lisa',
      'albedo',
      'qiqi',
      'dehya',
      'wanderer',
      'yaoyao',
      'baizhu',
      'dori',
      'nilou',
      'layla',
      'yelan',
      'lyney',
      'lynette',
      'gorou',
      'alhaitham',
      'la-signora',
      'eremite-scorching-loremaster',
      'thunder-manifestation',
      'dvalin',
      'azhdaha',
      'thoma',
      'sayu',
      'cryo-hypostasis',
      'millennial-pearl-seahorse',
      'fatui-electro-cicin-mage',
      'charlotte',
      'neuvillette',
      'kirara',
      'emperor-of-fire-and-iron',
      'abyss-herald-wicked-torrents',
      'faruzan',
      'kuki-shinobu',
      'wriothesley',
      'furina',
      'xinyan',
      'yun-jin',
      'kaveh',
      'all-devouring-narwhal',
      'consecrated-scorpion',
      'consecrated-flying-serpent',
      'guardian-of-apep-s-oasis',
      'chevreuse',
      'navia',
      'frost-operative',
      'freminet',
      'xianyun',
      'hydro-hilichurl-rogue',
      'chiori',
      'abyss-lector-violet-lightning',
      'eremite-floral-ring-dancer',
      'rosaria',
      'sigewinne',
      'golden-wolflord',
      'mualani',
      'clorinde',
      'arlecchino',
      'kinich',
      'kachina',
      'emilie',
      'sethos',
      'xilonen',
      'citlali',
      'mavuika',
      'chasca',
      'lan-yan',
      'shikanoin-heizou',
      'gluttonous-yumkasaur-mountain-king',
      'iansan',
      'yumemizuki-mizuki',
      'lord-of-eroded-primal-fire',
      'varesa',
      'ifa',
      'hydro-tulpa',
      'escoffier',
      'gaming',
      'black-serpent-knight-rockbreaker-ax',
      'skirk',
      'ororon',
      'consecrated-horned-crocodile',
      'mika',
      'ineffa',
      'goldflame-qucusaur-tyrant',
      'dahlia',
      'aino',
      'consecrated-fanged-beast',
      'flins',
      'lauma',
      'experimental-field-generator',
      'nefer',
      'wayward-hermetic-spiritspeaker',
      'black-serpent-knight-windcutter',
      'durin',
      'jahoda',
      'hydro-hypostasis',
      'columbina',
      'illuga',
    ] },
];
