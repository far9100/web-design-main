# 生成素材與提示詞

使用內建 imagegen，依錄影參考圖重建；原有正式角色卡與技能圖示沒有重新生成。選定結果已複製到專案，頁面不依賴 Codex 的生成暫存位置。

| 用途 | 專案內完整路徑 |
|---|---|
| VS背景 | C:/Users/fartw/Desktop/web-design-main/images/vs-background-v2.png |
| 牌組桌面 | C:/Users/fartw/Desktop/web-design-main/images/deck-table-v2.png |
| 恰斯卡場景 | C:/Users/fartw/Desktop/web-design-main/images/dialogue-chasca-v2.png |
| 雅珂達場景 | C:/Users/fartw/Desktop/web-design-main/images/dialogue-jahoda-v2.png |

生成後均已目視檢查：不含文字、HUD、游標或牌組按鈕。NPC為靜態場景，並非3D模型動畫。圖片是參考重建，與原版存在構圖、紋理及光線差異。框線、花紋、按鈕、旗標、圖示與拖尾使用既有SVG/CSS程式繪製。

## 牌組桌面提示詞

Create a clean 16:9 landscape game BACKGROUND ASSET matching the wooden tabletop visible behind the interface in the reference screenshot. The reference is composition and palette guidance only. Remove ALL cards, deck boxes, buttons, lettering, icons, HUD, cursors, watermarks and UI from the scene; reconstruct what the tabletop behind them would look like. Bird's-eye slightly oblique view, warmly lit beige wood desk, large open cream book across the lower middle, parchment scroll diagonally upper left, dark muted violet cloth upper area, two closed brown-purple books upper right, soft shadow of a feather quill lower right, two wood tokens lower left. Very soft deliberate depth of field blur throughout exactly like the reference backdrop; low contrast central area supports foreground interface. Painterly polished fantasy anime game environment texture, believable wood and paper, subdued warm brown beige and purple palette. Full bleed background only, no borders, no added subjects, no text or symbols. Output wide landscape 16:9.

參考：原錄影B 12.01秒。

## VS背景提示詞

Reconstruct the clean 16:9 ornamental loading screen background from this reference. Remove every character card, player nameplate, portrait, VS letters, text, symbols, HUD, cursor and watermark. Fill in the ornamental background seamlessly. Preserve huge mirrored curling engraved antique gold bronze art-nouveau ribbons at both edges converging into diamond bottom center, muted blue stained glass at top corners, large glowing gold-orange circular geometric doorway in center, tiny seated cat silhouette at center lower ledge. Flat richly textured fantasy trading-card-game decorative illustration. Warm gold center, subdued brown dark vignette. No text, no cards, no interface, no new subjects. Wide landscape 16:9.

參考：原錄影A 7.2秒。第一次請求連線失敗，重試後選用此結果。

## 恰斯卡場景提示詞

Edit this screenshot into a clean 16:9 landscape game dialogue SCENE BACKGROUND asset. Remove ALL overlaid UI: four top left buttons and labels, top right text, all right side dialogue choice buttons, cursor at center, all bottom dialogue subtitles and character name, UID watermark, and any HUD. Seamlessly reconstruct the underlying image at those locations. Preserve the exact character Chasca, her pose, face, eyes closed, costume, ornate hat, framing centered in medium close-up, and the exact wooden pavilion bookshelves bonsai pots sunset windows environment. Keep the game cel shaded anime 3D style. Do not add any new interface or text. Full-bleed 16:9 scene only.

參考：原錄影A開頭的場景影格。

## 雅珂達場景提示詞

Edit this screenshot into a clean 16:9 landscape game dialogue SCENE BACKGROUND asset. Crop off ONLY the black letterbox bars at top and bottom to fill 16:9. Remove ALL UI: four top left controls, top right deck text, the small cursor right of character head, all bottom dialogue subtitles and character name, UID watermark, any HUD. Seamlessly reconstruct underlying image there. Preserve exact character Jahoda, open eyes and face, yellow braids, hat, pink goggles and clothing and her centered medium close-up framing; preserve exact wooden pavilion bookshelves, bonsai pots, sunset sky windows and floor. Keep cel shaded anime 3D game style. Full bleed scene only with no text, watermark, icons or interface.

參考：原錄影B開頭的場景影格。

## 正式資源與字型

卡圖與頭像採本機檔案；每個URL與官方頁面見素材來源.json（專案內為docs/ui-assets.json）。

附帶字型：Noto Sans TC，可變字重，Google Fonts官方儲存庫：
https://github.com/google/fonts/tree/main/ofl/notosanstc

專案內 fonts/noto-sans-tc.ttf、fonts/OFL.txt。保留本機漢儀文黑優先順序；沒有該字型時使用開源替代字型。
