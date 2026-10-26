# 角色牌拆層進度（新做法：擴大底圖＋每個物件一層）

> 2026-10-25：對局的卡片已改成 card-main 的作法（見 docs/tcg-plan.md「卡片」），`images/cards/` 和 `card-layers.js` 已移到資源回收筒；
> 下面的拆層流程和 reference/ 裡的腳本都還寫著舊路徑，要再用的話得改成 `art/`。

做法、指令寫在 `docs/card-layers-workflow.txt`。147 張角色牌的拆法都寫好了：
`reference/card-layer-jobs.py`（對局 6 張＝批次 match、批次 1～7）、`card-layer-jobs-b.py`（阿貝多…杜林）、
`card-layer-jobs-m.py`（魔物 31 張＋漏掉的愚人眾 3 張）。

## 2026-10-25：全部拆層結果已移除
使用者看過效果覺得都有問題，所有拆層產生的圖（images/cards/ 下每張卡的資料夾、reference/.check、.check-local、
.results、.removed-card-main）都移到資源回收筒；只留原卡圖（images/cards/*.png、characters/*.png、清單.json）。
card-layers.js 已重新產生（0 張），對局改回平面卡圖。下面是移除前的紀錄。

## 目前狀態（2026-10-24 18:00）
- **ChatGPT 的圖像生成額度用完了**，2026-10-25 上午 11:54 才重置（Plus 方案的上限）。
- 拆好（新做法）：塔利雅（已放進 card-main 的 Dahlia_01）。愛諾的層都到了但不算好：背景變成單純的星空、
  音箱被重畫（對齊差異 47.8），要修圖，還沒放進 card-main。
- card-main 裡舊做法的 14 張（Furina_04、*_01）已經拿掉，備份在 `reference/.removed-card-main/`；
  card-main 現在是使用者原本的 8 張＋Dahlia_01。
- 有底圖、拆層做到一半：芙寧娜（role、seahorse 已到）、其他對局 5 張、批次 1 其餘 8 張。
- 其他 131 張還在等擴大圖。這些工作都已經排在瀏覽器裡（chatgpt.com 的 IndexedDB `lcct2`，197 則：
  擴大 131 則＋對局和批次 1 的拆層 66 則，其中 9 則已經做完），明天接著跑就好，不用重新上傳；
  擴大圖回來之後的拆層工作由 `card-cycle.py` 自動排。
- 對局畫面：6 張對局卡暫時用舊的 4 層圖（`src/v1/` 複製回來的，和卡片一樣大）；新的層到齊後
  `python reference/make-card-manifest.py` 會把它們列進 `card-layers.js`，改用新的。

## 本地模型（2026-10-24 晚上開始，見 reference/local/setup.md）
- 環境 conda `cardgen`、模型 12GB 在 `C:\Users\fartw\models\`；流程 `reference/local/card_local.py`，英文描述 `reference/local/en_plans.json`。
- 試做 5 張背景簡單的：鍾離、刻晴、瑤瑤、神里綾華、七七（擴大＋拆層都做了，檢查圖在 `reference/.check-local/`）。
  瑤瑤的前景還混了一塊背景圖案、補出來的背景有點糊；其他 4 張看起來可以。還沒放進 card-main。
- 記憶體：16GB 和瀏覽器一起用很緊，跑太久會被 Claude Code 停掉（停過兩次）。SDXL 不用 ControlNet、不用 CPU offload，
  只放 UNet＋VAE 在顯卡上。
- 光帶、煙、閃電這類效果 Florence-2 框不出來（都框整張圖），這些層先不做、留在背景。

## 明天接著做
1. 開一個 `https://chatgpt.com/robots.txt` 分頁，在 javascript 裡執行 `eval(localStorage.lcct_bridge)`（資料管理）；
   再開兩個同樣的分頁各執行 `eval(localStorage.lcct_worker); await lcctFrames(2)`（共 4 個 worker）。
   localStorage 沒了的話，用檔案欄位上傳 `reference/chatgpt-frame-worker.js`、`reference/chatgpt-bridge.js` 再存進去。
2. 每 20～30 分鐘：新開一個 robots.txt 分頁 `eval(localStorage.lcct_bridge); await lcctExport()`（下載結果 tar）→
   `python reference/card-cycle.py 打包資料夾` → 印出的 UPLOAD 檔案用 bridge 頁面的檔案欄位上傳（新排的拆層工作）。
3. 看 `reference/.check/<卡名>.png`（原圖｜各層｜背景｜疊回｜傾斜），不好的層用
   `python reference/card-layer-jobs.py repair <卡> <層> "哪裡不對" reference/.jobs-R<編號>.json`，下一輪會一起上傳。
4. 拆好的卡：`python reference/copy-to-card-main.py <卡>…`，`python reference/make-card-manifest.py`。

## 踩過的坑（都已經修好）
- 在 ChatGPT 頁面裡按「新對話」：背景分頁常常網址換了、畫面還停在上一個對話，會把上一張圖存成這一則的結果
  （19 張因此作廢重做）→ 改成在 robots.txt 頁面放 iframe，每則工作重新載入 iframe；`chatgpt-bundle.py unpack`
  也會擋下和以前收過的圖一模一樣的結果。
- 背景分頁的計時器五分鐘後一分鐘才醒一次 → 等待改用 Web Worker 計時。
- 生圖的回覆沒有 `data-message-author-role`，用圖的 alt「產生的圖片」找。
- 太密集送出 ChatGPT 會建不起對話（網址一直是 local-chatgpt:…）→ 4 個 worker、錯開、每則之間隔 15～30 秒。
- 擴大圖中間和原卡圖差很多（ChatGPT 改了構圖）時 `card-pipeline.py` 會丟掉、重排（最多 3 次）。
- 舊分頁裡還有失聯的舊 worker 在讀舊的 IndexedDB `lcct`，所以換成 `lcct2`（`lcct` 已經清空）。
