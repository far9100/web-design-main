// 刻晴 · Happy Lantern Rite 2021：背景（燈籠拱門 + 階梯）+ 去背角色；構圖參考 src/reference.png
// 背景由 tools/make_background.py 從 src/background_plain.png 上方補星空、下方補地板
// 角色由 tools/make_role.py 從 src/role_black.png 去黑底（含頭髮縫隙、邊緣黑邊），並在腳下補上地面陰影（陰影畫在 role.png 裡，傾斜時跟著腳動）
// 位置用開發者調整模式（dev.js）手動調過，以這裡的數字為準（不用再照 make_role.py 印出的換算值）
CARD({ name: '刻晴', frame: 'shiny', bgFree: true, bgFocus: [.497, .55], bgScale: 1.1,
  bg: [
    { src: 'background.png', depth: 1 },
  ],
  charaScale: .8, charaAnchor: 'top', charaY: .124, charaX: -.02 });
