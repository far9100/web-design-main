// 卡片的作法照 card-main（C:\Users\fartw\Desktop\card-main，規範見那邊的 README「卡框等級」）：
// 每張卡一個資料夾 art/<系列資料夾>/<角色資料夾>/，放素材和 card.js：CARD({ name: '甘雨', ...設定 })。
// 對局用哪張卡寫在 tcg-data.js 的 card（例如 card: 'Invokation/Furina'），網頁只載入用到的卡（js/tcg/card-art.js）。
// SERIES 是 art/ 裡有哪些卡的總表（網頁不讀它），art/Invokation/tools/fetch_cards.py 補新卡時會加進 dirs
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
//               先找這張卡自己的 effects，再找 effects/ 底下的共用特效（目前有 sparkles，選項見 effects/sparkles.js）
//   effects     這張卡專屬的特效：{ 名稱: { init(l, view), draw(l, t) } }，寫法見 effects/effects.js 與 README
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
  { name: '七聖召喚', source: '原神 · 七聖召喚 Genius Invokation TCG', dir: 'Invokation',
    dirs: [
      'Ganyu',
      'Diona',
      'Kaeya',
      'Chongyun',
      'Kamisato_Ayaka',
      'Mona',
      'Xingqiu',
      'Barbara',
      'Diluc',
      'Xiangling',
      'Yoimiya',
      'Bennett',
      'Cyno',
      'Keqing',
      'Razor',
      'Fischl',
      'Collei',
      'Noelle',
      'Ningguang',
      'Jean',
      'Sucrose',
      'Rhodeia_of_Loch',
      'Mirror_Maiden',
      'Fatui_Pyro_Agent',
      'Maguu_Kenki',
      'Stonehide_Lawachurl',
      'Jadeplume_Terrorshroom',
      'Klee',
      'Beidou',
      'Kujou_Sara',
      'Sangonomiya_Kokomi',
      'Eula',
      'Kamisato_Ayato',
      'Tighnari',
      'Arataki_Itto',
      'Shenhe',
      'Tartaglia',
      'Hu_Tao',
      'Amber',
      'Raiden_Shogun',
      'Yae_Miko',
      'Venti',
      'Xiao',
      'Zhongli',
      'Nahida',
      'Fatui_Cryo_Cicin_Mage',
      'Abyss_Lector_Fathomless_Flames',
      'Electro_Hypostasis',
      'Candace',
      'Yanfei',
      'Kaedehara_Kazuha',
      'Lisa',
      'Albedo',
      'Qiqi',
      'Dehya',
      'Wanderer',
      'Yaoyao',
      'Baizhu',
      'Dori',
      'Nilou',
      'Layla',
      'Yelan',
      'Lyney',
      'Lynette',
      'Gorou',
      'Alhaitham',
      'La_Signora',
      'Eremite_Scorching_Loremaster',
      'Thunder_Manifestation',
      'Dvalin',
      'Azhdaha',
      'Thoma',
      'Sayu',
      'Cryo_Hypostasis',
      'Millennial_Pearl_Seahorse',
      'Fatui_Electro_Cicin_Mage',
      'Charlotte',
      'Neuvillette',
      'Kirara',
      'Emperor_of_Fire_and_Iron',
      'Abyss_Herald_Wicked_Torrents',
      'Faruzan',
      'Kuki_Shinobu',
      'Wriothesley',
      'Furina',
      'Xinyan',
      'Yun_Jin',
      'Kaveh',
      'All_Devouring_Narwhal',
      'Consecrated_Scorpion',
      'Consecrated_Flying_Serpent',
      'Guardian_of_Apep_s_Oasis',
      'Chevreuse',
      'Navia',
      'Frost_Operative',
      'Freminet',
      'Xianyun',
      'Hydro_Hilichurl_Rogue',
      'Chiori',
      'Abyss_Lector_Violet_Lightning',
      'Eremite_Floral_Ring_Dancer',
      'Rosaria',
      'Sigewinne',
      'Golden_Wolflord',
      'Mualani',
      'Clorinde',
      'Arlecchino',
      'Kinich',
      'Kachina',
      'Emilie',
      'Sethos',
      'Xilonen',
      'Citlali',
      'Mavuika',
      'Chasca',
      'Lan_Yan',
      'Shikanoin_Heizou',
      'Gluttonous_Yumkasaur_Mountain_King',
      'Iansan',
      'Yumemizuki_Mizuki',
      'Lord_of_Eroded_Primal_Fire',
      'Varesa',
      'Ifa',
      'Hydro_Tulpa',
      'Escoffier',
      'Gaming',
      'Black_Serpent_Knight_Rockbreaker_Ax',
      'Skirk',
      'Ororon',
      'Consecrated_Horned_Crocodile',
      'Mika',
      'Ineffa',
      'Goldflame_Qucusaur_Tyrant',
      'Dahlia',
      'Aino',
      'Consecrated_Fanged_Beast',
      'Flins',
      'Lauma',
      'Experimental_Field_Generator',
      'Nefer',
      'Wayward_Hermetic_Spiritspeaker',
      'Black_Serpent_Knight_Windcutter',
      'Durin',
      'Jahoda',
      'Hydro_Hypostasis',
      'Columbina',
      'Illuga',
    ] },
];
