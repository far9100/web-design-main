// 甘雨 · 招商銀行：分層背景（壁紙 + 菱形 + 雲紋 + 閃爍）。壁紙圓點與菱形由 tools/ 裡的腳本產生
CARD({ name: '甘雨', frame: 'shiny', bgFocus: [.556, .369], bgScale: 1,
  bg: [                                                     // 背景分層，由後到前；depth 1 = 最遠、0 = 貼著角色
    { src: 'bg-wallpaper.png', depth: 1 },                  // 壁紙 + 底部白色圓點（tools/make_dots.py 產生）
    { src: 'bg-diamond.png', depth: .6 },                   // 菱形（tools/make_diamond.py 產生，可自行修改）
    { src: 'bg-clouds.png', depth: .3 },                    // 雲紋
    { gen: 'sparkles', depth: .15 },                        // 一閃一閃的星芒與小點（js/card/sparkles.js）
  ],
  charaScale: 1.03, charaAnchor: 'top', charaY: .07, charaX: -.04 });
