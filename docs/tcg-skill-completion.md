# 七聖召喚角色技能接續實作報告

日期：2026-10-25（台灣時間）
專案：C:/Users/fartw/Desktop/web-design-main

## 查核結論

Claude 原本已建立 147 位角色的規則檔，不是缺少整批角色，而是部分效果仍是假設、缺少引擎支援，或有條件與時序錯誤。已直接修正在原專案。骰子維持 1～6 的數字，所有元素費用皆可由任意數字骰支付。

這次以 HoYoWiki 官方 API 重新取得中、英文角色資料；官方角色清單與專案都是 147 張，沒有缺漏角色。角色技能的原始下載檔保持不變。技能費用另外核對兩個已知 Wiki 缺漏：哥倫比婭的技能欄漏列 3 點充能，藍硯把 2 點充能標成無色骰；同頁的基本屬性欄可確認正確充能值。

## 已補完與修正

| 項目 | 原問題 | 現在行為 |
|---|---|---|
| 愛諾 | 有賦能判定卻沒有賦能入口，無法實際觸發 | 增加賦能 API、可在牌組編輯器加入的正式天賦牌、條件傷害、被動充能或召喚物加次數，手牌顯示賦能標記 |
| 丘丘水行遊俠 | 水泡史萊姆裝給其他角色會立刻生效 | 所有宿主都先準備 1 個行動輪；切到後臺會中斷 |
| 瑪薇卡 | 死生之爐未阻止夜魂消耗 | 取消夜魂消耗、扣除相應可用次數，普通攻擊增傷正常結算 |
| 瑪薇卡疾馳 | 回骰掛在角色被動，角色死亡就失效 | 準備完成後生成獨立的出戰效果，下次行動階段回 2 骰；角色死亡仍保留 |
| 希諾寧 | 易傷被寫成單次效果 | 對應元素易傷在該回合持續生效，回合結束移除 |
| 靈覺隱修的迷者 | 自訂五種強化，包含不正確的治療與生骰 | 六種強化：冰凌、多重、實像、支柱、堅冰、迅影；傷害、分身、抽牌、護盾、戰鬥計劃、最高費手牌減費分別實作。依官方 7.0 調整，只有本局前 4 次戰技提供挑選 |
| 哥倫比婭 | 本局持續的月反應轉化會隨角色死亡失效 | 以整局保留的效果處理，被擊倒後繼續轉化 |
| 實驗性場力發生裝置 | 剛使用爆發就立刻觸發自己生成的換人效果 | 該爆發不觸發低重力背景，後續技能才觸發；振盪衝擊先我方後敵方結算 |
| 刻晴、奈芙爾 | 角色檔自行複製技能執行流程 | 共用效果施放技能 API，保留免費施放、充能、重擊及技能觸發規則 |
| 敵方角色上的持續傷害 | 被當成受害方自己造成的傷害 | 保留施加方歸屬，可正確套用施加方增傷與判定 |
| 絲柯克 AI | 搭配回骰裝備可能無限使用無收益爆發 | AI 每回合同招的選擇有上限，轉選其他行動或結束；玩家的技能使用規則不受限制 |
| 行動驗證 | 可繞過正常切換、挑選可傳入越界值 | 只有等待選出戰角色時才能使用 active，挑選先驗證索引 |

## 驗證結果

- 147 位角色的技能種類、數量、名稱與規則檔對照通過。
- 全角色技能骰子與充能費用核對通過（上述兩個 Wiki 欄位錯誤有明確例外）。
- 382 個從技能原文開頭可直接核對的基礎傷害案例通過。
- 35 項效果回歸測試全部通過，包含原先 smoke 會跳過的四種若陀汲取、女士火形態、杜林另一爆發、瑪薇卡戰意爆發及絲柯克兩種爆發。
- 全 147 位角色 smoke 無執行錯誤。smoke 本身會跳過尚未滿足條件的技能，不能單獨作為完整效果驗證。
- 2,000 場隨機對局沒有執行錯誤或無限循環；其中 57 場到測試的 15 回合上限未分勝負。最後兩個時序修正後另重跑 300 場，沒有執行錯誤，9 場達回合上限。
- 原先會無限循環的種子 54604 已加入獨立回歸測試。
- 瀏覽器實際載入全部 147 位角色，點擊技能扣骰與生成狀態、賦能手牌標記、點擊浮彩挑選均通過，沒有 JavaScript page error。
- 398 個角色檔中的固定名稱實體引用可以解析，沒有不存在的 context API 呼叫。

基礎傷害檢查另有 75 個不適用直接比對的技能／形態，例如沒有直接傷害、需要特定資源或形態的技能，使用效果測試與對局測試補充。以上不是所有六角色組合、所有牌序與所有時序的窮舉證明。

## 重跑方式

在專案目錄執行：

```powershell
node reference/rules-test.mjs check
node reference/rules-base-values.mjs
node reference/rules-regression.mjs
node reference/rules-test.mjs smoke
node reference/rules-test.mjs fuzz 300 54321
```

現在測試發生失敗會回傳非 0 exit code。原本的測試工具會只印出錯誤，容易被當成成功。

## 資料來源與範圍

- [HoYoWiki 角色牌清單](https://wiki.hoyolab.com/pc/genshin/aggregate/17?lang=en-us)：主技能、費用與文字依此資料核對；逐角色連結保存在 docs/tcg-skill-audit.json。
- [官方 7.0 更新說明](https://genshin.hoyoverse.com/en/news/detail/165655)：官方原文連結；浮彩四次上限的文字透過公告轉載及公開規則實作交叉比對。
- Wiki 未展開的浮彩六種效果、希諾寧易傷持續時間、死生之爐與場力裝置的細節，交叉核對 [genius-invokation 公開規則實作](https://github.com/piovium/genius-invokation/tree/main/packages/data/src/characters)。這是補充比對來源，並非 HoYoVerse 官方規則引擎。

工作範圍是角色技能與所需的生成牌、狀態、召喚物及引擎支援。既有影片還原的美術、劇情和其他自訂行動牌不是本次的全面重製項目。愛諾天賦是讓本次賦能機制能從介面實際使用所需的補充。

## 修改清單

- css/tcg/battle.css
- docs/tcg-rules.md
- js/tcg/ai.js
- js/tcg/battle.js
- js/tcg/chars/Aino.js
- js/tcg/chars/Columbina.js
- js/tcg/chars/Experimental_Field_Generator.js
- js/tcg/chars/Hydro_Hilichurl_Rogue.js
- js/tcg/chars/Keqing.js
- js/tcg/chars/Mavuika.js
- js/tcg/chars/Nefer.js
- js/tcg/chars/Wayward_Hermetic_Spiritspeaker.js
- js/tcg/chars/Xilonen.js
- js/tcg/engine.js
- reference/rules-test.mjs
- tcg-decks.js
- reference/rules-regression.mjs
- reference/rules-base-values.mjs
- docs/tcg-skill-audit.json
- docs/tcg-skill-completion.md

原始檔備份保存在本次工作目錄的 work/before，另提供 ZIP 備份。專案內也有這份報告（docs/tcg-skill-completion.md）及來源清單（docs/tcg-skill-audit.json）。
