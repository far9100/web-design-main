// 千織 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "心織刀流",
  "kind": "normal",
  "label": "普通攻擊",
  "icon": "skills/0.png",
  "cost": [
   [
    "geo",
    1
   ],
   [
    "same",
    2
   ]
  ],
  "text": "造成2點物理傷害。"
 },
 {
  "title": "羽袖一觸",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "geo",
    3
   ]
  ],
  "text": "從3個千織的自動制御人形中挑選1個召喚。\n\n千織的自動制御人形\n召喚物\n千織擁有多種自動制御人形，不但能自動發起攻擊，還會提供多種增益效果。"
 },
 {
  "title": "二刀之形 · 比翼",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/2.png",
  "cost": [
   [
    "geo",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "造成5點岩元素傷害。"
 },
 {
  "title": "岩元素傷害",
  "kind": "",
  "label": "和已附著的元素發生元素反應：",
  "icon": "skills/3.png",
  "text": "和已附著的元素發生元素反應：\n【岩元素+冰元素】結晶（冰）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）\n【岩元素+水元素】結晶（水）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）\n【岩元素+火元素】結晶（火）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）\n【岩元素+雷元素】結晶（雷）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）"
 },
 {
  "title": "閉目戰鬥之袖",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/4.png",
  "imgs": [
   {
    "src": "skills/4_1.png",
    "desc": ""
   }
  ],
  "text": "結束階段：造成1點岩元素傷害。\n可用次數：2\n此牌在場時：我方千織及千織的自動制御人形造成的岩元素傷害+ 1。（每回合2次）"
 },
 {
  "title": "不悅揮刀之袖",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/5.png",
  "imgs": [
   {
    "src": "skills/5_1.png",
    "desc": ""
   }
  ],
  "text": "結束階段：造成1點岩元素傷害。\n可用次數：2\n此牌在場時：我方千織造成的物理傷害變為岩元素傷害，且普通攻擊造成的岩元素傷害+1。"
 },
 {
  "title": "輕鬆迎敵之袖",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/6.png",
  "imgs": [
   {
    "src": "skills/6_1.png",
    "desc": ""
   }
  ],
  "text": "結束階段：造成1點岩元素傷害。\n可用次數：2\n此牌在場時，千織以外的我方角色使用技能後：造成1點岩元素傷害。（每回合1次）"
 },
 {
  "title": "平靜養神之袖",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/7.png",
  "imgs": [
   {
    "src": "skills/7_1.png",
    "desc": ""
   }
  ],
  "text": "結束階段：造成1點岩元素傷害。\n可用次數：2"
 },
 {
  "title": "側目睥睨之袖",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/8.png",
  "imgs": [
   {
    "src": "skills/8_1.png",
    "desc": ""
   }
  ],
  "text": "結束階段：造成1點岩元素傷害。\n可用次數：2\n千織進行普通攻擊時：少花費1個元素骰。（每回合1次）"
 },
 {
  "title": "無事發生之袖",
  "kind": "summon",
  "label": "召喚物",
  "icon": "skills/9.png",
  "imgs": [
   {
    "src": "skills/9_1.png",
    "desc": ""
   }
  ],
  "text": "結束階段：造成1點岩元素傷害。\n可用次數：2\n此牌在場時，我方使用技能後：切換至下一個我方角色。（每回合1次）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/10.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n挑選\n從特定的多張牌中選擇1張執行效果。\n\n可用次數\n此牌效果觸發後，會消耗1次可用次數；\n可用次數耗盡後，立刻棄置此牌。"
 }
]);
