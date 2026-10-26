"""產生 docs/full-match-compare/README.md：節點對照（states.json）＋技能時間對照（skills.json）。
評定照 Codex 審查（docs/codex-video-audit-2026-10-25 第 28 項）分三級：
  有功能＝功能做出來了，畫面沒有和錄影比；外觀近似＝和錄影的版位、樣式逐項比過，差異寫在旁邊；
  同局面已對照＝前置條件照錄影設定（HP、附著、狀態…），數值和畫面一起比過。
  python reference/full-match-readme.py
"""
import json, os
D = 'docs/full-match-compare'
S = json.load(open(os.path.join(D, 'states.json'), encoding='utf8'))
K = json.load(open(os.path.join(D, 'skills.json'), encoding='utf8')) if os.path.exists(os.path.join(D, 'skills.json')) else []

V = {
  'n1': ('✅ 切換付 1 顆、出戰角色改變、換對方行動', '外觀近似', '金色骰子抽屜、右下圓鈕、目標牌大金勾、中間「將所選角色切換為出戰角色」都有；局面不是錄影那一刻（站位、HP 不同）'),
  'n2': ('✅ 付 3 顆；預覽與實際一致', '外觀近似', '左側固定技能說明＋陣營出戰狀態；牌桌上照錄影 293.4：生命值水滴右邊的紅色票券形預計損血（血滴＋×）、目標上方的元素預覽（新附著的草閃著）、金框和大金勾；局面是注入的簡化版，數值請看 m1'),
  'n3': ('✅ 月綻放後棄置、挑選期間結算停住、選後加入手牌', '外觀近似', '總覽兩張→點一張聚焦→左側說明＋規則解釋、底部確定；牌桌角色先退場'),
  'n4': ('✅ 手牌 −1，骰子數量、點數不變，仍輪到我方', '外觀近似', '拖到右側骰子區或按鈕都會開調和；中間說明條「元素調和：萬能元素」（錄影是「水元素」，因為本專案是萬能骰）'),
  'n5': ('✅ 結束階段依序結算、挑選時暫停、選後續行', '外觀近似', '米白圓盤＋金尖框、元素色數字（實測 computed color 為元素色）；召喚物、狀態的攻擊先在來源亮一團元素光再射出（逐格對照見 fx/summon.png、fx/status.png）'),
  'n6': ('✅ 擊倒後等待對方選人', '外觀近似', '紅色半透明尖角圓章、卡面保留顏色、生命值收起；局面不是錄影那一刻（同局面見 m1）'),
  'n7': ('✅ 局面不變（純檢視）', '有功能', '角色詳情的狀態折疊區；錄影 05:34 的版位其實是技能確認時的左欄（見 m2）'),
  'n8': ('✅ 目標照實際結果；兩種獎勵各自的解鎖條件', '外觀近似', '白色標題、目標列、獎勵、按鈕；左下貓剪影和右下牌的裝飾是照錄影重建的 SVG，線條比例不完全相同'),
  'm1': ('✅ 和錄影同結果：伊涅芙 4→0、雅珂達 9、愛諾 2 不變，接著等待對方選人', '同局面已對照', '預計損血 -4（錄影 -4）的牌子位置、形狀、圖示和錄影 265.8 一樣；元素預覽的膠囊（水＋草）一樣；錄影膠囊後面還多一個草，推測是哥倫比婭被動追加的草傷害留下的附著（本專案這個局面的 -4 是一段傷害，目標被擊倒後就不再追加，所以沒有），沒有確認；大金勾、金框、左欄說明；對白「哦？很厲害嘛。」改為錄影原文氣泡；錄影右側是元素骰抽屜，本專案是數字骰'),
  'm2': ('✅ 爆發確認畫面；狀態值和錄影一致（另一側的霜月、普世歡騰1、霜林聖域2、狂歡值1）', '同局面已對照', '左欄技能說明＋陣營出戰狀態、「對我方出戰角色生效」、我方出戰角色大金勾；錄影這一刻右側沒有骰子抽屜（本專案仍顯示）'),
}
L = ['# 錄影對照節點與技能時間', '',
     '產生方式（正常速度，不加速）：', '```',
     'node --experimental-websocket reference/full-match-nodes.mjs docs/full-match-compare/raw',
     'python reference/full-match-compare.py <錄影畫面資料夾>',
     'node --experimental-websocket reference/full-match-skills.mjs <錄影畫面資料夾>',
     'python reference/full-match-readme.py', '```', '',
     '評定（照審查第 28 項）：**有功能**＝功能做出來、畫面沒比；**外觀近似**＝和錄影逐項比過，差異寫明；**同局面已對照**＝前置條件照錄影設定，數值和畫面一起比過。',
     'n1–n8 是功能節點（局面是注入的簡化版，不能拿數值和錄影相減）；m1、m2 是照錄影畫面設定前置條件的同局面節點，看不到的資料寫在「假設」。', '',
     '| 節點 | 規則 | 視覺 |', '|---|---|---|']
for n in S:
  if n.get('failed'): L.append(f"| {n['id']} | 失敗：{n['failed']} | |"); continue
  r, lvl, _ = V.get(n['id'], ('', '有功能', ''))
  L.append(f"| [{n['id']}](#{n['id']}) {n['title']} | {r[:1]} | {lvl} |")
L.append('')
for n in S:
  if n.get('failed'): continue
  t = n['video']; r, lvl, note = V.get(n['id'], ('', '有功能', ''))
  L += [f"## {n['id']}", '', f"**{n['title']}**", '',
        f"- 錄影：{int(t // 60):02d}:{t % 60:04.1f}　｜　對照圖 [{n['id']}.png]({n['id']}.png)　｜　短錄影 [{n['id']}.webp]({n['id']}.webp)（{n['frames']} 格）" + (f"　｜　第二張 [{n['id']}-2.png]({n['id']}-2.png)" if os.path.exists(os.path.join(D, n['id'] + '-2.png')) else ''),
        f"- 情境注入：{'是' if n.get('injected') else '否'}　主控台錯誤：{len(n['errors'])}"]
  if n.get('assume'): L.append(f"- 假設：{n['assume']}")
  L += [f"- 操作前：第 {n['before']['round']} 回合 {n['before']['phase']}；我方生命 {'/'.join(str(c['hp']) for c in n['before']['players'][0]['chars'])}、骰子 {n['before']['players'][0]['dice']}；對方生命 {'/'.join(str(c['hp']) for c in n['before']['players'][1]['chars'])}",
        '- 操作後（引擎）：' + ('；'.join(n['diff']) if n['diff'] else '局面沒有改變'),
        f"- 規則：{r}", f"- 視覺（{lvl}）：{note}", '']
if K:
  L += ['## 技能演出的時間（14、15）', '',
        '每張圖上排是錄影、下排是本專案，從「技能橫幅第一次出現」起算，每格 0.25 秒、共 3 秒。本專案的 0 點是畫面上橫幅第一次亮起的那一格（不是網頁時鐘，見 full-match-skills.py）。',
        '錄影的 0 點第五輪用 0.1 秒逐格重找（橫幅亮起的那一團光）：菈烏瑪戰技 01:03.2、芙寧娜爆發 03:12.0、雅珂達爆發 03:35.75、哥倫比婭戰技 06:46.2。錄影的戰技 +0.87 秒化成元素板、+1.13 秒命中；本專案（js/tcg/attack-fx.js）戰技 +0.38 秒開始蓄力、+0.75 秒蓄力完成，接著化成元素板 0.07 秒、丟 0.21 秒，約 +1.05 秒命中。爆發在錄影裡是卡面的動畫（芙寧娜 1.67 秒、雅珂達 1.98 秒，照指示不做），本專案 +1.18 秒蓄力完成、閃光、化成元素板，之後水 0.18 秒、風 0.64 秒命中（數字再 0.1 秒放大出來）。更細的逐格對照（1/15 秒）見 [fx/README.md](fx/README.md)。', '',
        '| 技能 | 錄影 t0 | 對照圖 | 本專案 damage 事件開始（秒；戰技之後再 0.28 秒命中，爆發水 0.18 秒、風 0.64 秒；後面的數字是錄影時間內之後錄到的 damage 事件，可能是別的行動） |', '|---|---|---|---|']
  for k in K:
    if k.get('failed'): L.append(f"| {k['id']} | | | 失敗：{k['failed']} |"); continue
    t = k['video_t0']
    L.append(f"| {k['title']} | {int(t // 60):02d}:{t % 60:04.1f} | [skill-{k['id']}.png](skill-{k['id']}.png) | {', '.join(map(str, k['hits_after_banner']))} |")
  L += ['', '仍不同：特效是 canvas 程式畫的近似，粒子、筆觸沒有錄影的貼圖質感；爆發卡牌裡面的動畫照使用者的指示不做，所以爆發比錄影早 0.5–0.8 秒跳數字。', '']
L += ['## 其他對照', '', '- 攻擊、金光特效的逐格對照：[fx/README.md](fx/README.md)', '- 狀態圖示來源表：[status-icons.md](status-icons.md)', '']
open(os.path.join(D, 'README.md'), 'w', encoding='utf8').write('\n'.join(L))
print('README lines', len(L))
