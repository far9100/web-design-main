# 專案架構與命名規範

## 目錄
| 目錄 | 放什麼 |
| --- | --- |
| `index.html` | 唯一的網頁；直接雙擊打開，所以程式都是一般的 `<script>`，載入順序寫在裡面 |
| `data/` | 內容資料（要改台詞、時間、對局、牌組就改這裡）和工具產生的清單（`card-index.js`、`card-boxes.js`，不要手改） |
| `js/` | 對話介面的程式；`js/card/` 卡片的特效和卡框；`js/tcg/` 七聖召喚（`chars/` 一位角色一個規則檔） |
| `css/` | 對話介面的樣式；`css/tcg/` 七聖召喚 |
| `art/<系列>/<角色>/` | 卡圖：`card.js`、`skills.js`、`background.png`、`skills/` 技能圖示和相關牌面 |
| `icons/` | 介面的向量圖示（`icons/tcg/` 七聖召喚） |
| `images/` | 點陣圖、頭像（`avatars/`）、牌桌（`boards/`）、骰面（`dice/`）、卡框（`frames/`） |
| `fonts/` | 字型和授權 |
| `tests/` | Node 測試：`node tests/rules-test.mjs` 等 |
| `tools/` | 開發工具：截圖、預覽、錄影對照、從 wiki 抓資料、產生清單 |
| `docs/` | 說明文件；`docs/cards.js` 是 `card.js` 的設定說明和 art/ 的總表（網頁不讀它） |

## 命名
- 檔名、資料夾一律英文小寫加連字號（kebab-case）：`card-art.js`、`deck-hint-up.svg`、`noto-sans-tc.ttf`。
  例外：`README.md`、`README.txt`、`OFL.txt` 照慣例大寫。
- 不用中文、空白、底線，也不加 `-v2` 之類的版本後綴（舊版直接覆蓋，歷史看 git）。
- 角色 ID ＝ `<系列>/<角色>`，兩段都是 wiki 英文名轉 kebab-case：`invokation/furina`、`invokation/arataki-itto`、`galaxy-store/hutao`。
  同一個 ID 用在 `art/<ID>/`、`js/tcg/chars/<角色>.js`、`data/` 的牌組和對局資料；同系列同角色有兩張以上時加 `-2`、`-3`。
- 牌桌圖用英文名（`images/boards/mondstadt.png`），畫面上顯示的中文名稱寫在 `data/card-boxes.js` 的 `name`。
- 技能圖示 `skills/<序號>.png`，相關牌面 `skills/<序號>-<k>.png`（`tools/fetch-skills.py` 產生）。
- 同一組圖示的狀態用後綴：`-on`／`-off`、`-down`（按下）、`-lit`（亮起）；同類圖示用前綴：`el-` 元素、`sk-` 技能種類、`tag-` 標籤、`deck-` 牌組畫面。
