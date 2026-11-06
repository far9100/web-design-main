// 申鶴 · 喜茶：分層背景（沿用喜茶甘雨的壁紙 + 底部雲浪），角色由 tools/make_role.py 從 src/source.jpg 去白底、裁到小腿（腳不露出）
// 雲浪由 tools/make_clouds.py 從 src/clouds.jpg 去黑底、縮成壁紙尺寸（下緣已補白）
CARD({ name: '申鶴', frame: 'shiny', bgFocus: [.5, .5], bgScale: 1,
  bg: [
    { src: 'art/heytea/ganyu/bg-wallpaper.png', depth: 1 },   // 壁紙（與喜茶甘雨共用）
    { src: 'bg-clouds.png', depth: .2, y: .1 },               // 底部雲浪（往下移 0.1 倍圖高）
  ],
  charaScale: .92, charaAnchor: 'bottom', charaY: .04, charaX: 0 });   // 角色圖下緣（小腿裁切處）落在卡框下面
