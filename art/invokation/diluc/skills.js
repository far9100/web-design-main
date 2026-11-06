// 迪盧克 的技能和相關卡牌：tools/fetch-skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "淬煉之劍",
  "kind": "normal",
  "label": "普通攻擊",
  "icon": "skills/0.png",
  "cost": [
   [
    "pyro",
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
  "title": "逆焰之刃",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "pyro",
    3
   ]
  ],
  "text": "造成3點火元素傷害。每回合第三次使用本技能時，傷害+2。"
 },
 {
  "title": "黎明",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/2.png",
  "cost": [
   [
    "pyro",
    4
   ],
   [
    "energy",
    3
   ]
  ],
  "text": "造成8點火元素傷害，本角色附屬火元素附魔。"
 },
 {
  "title": "火元素傷害",
  "kind": "",
  "label": "附著火元素，可發生元素反應：",
  "icon": "skills/3.png",
  "imgs": [
   {
    "src": "skills/3-1.png",
    "desc": "燃燒烈焰"
   }
  ],
  "text": "附著火元素，可發生元素反應：\n【火元素+冰元素】融化：本傷害+2\n【火元素+水元素】蒸發：本傷害+2\n【火元素+雷元素】超載：本傷害+2，目標強制切換到下一個角色\n【火元素+草元素】燃燒：本傷害+1，生成回合結束時造成1點火元素傷害的[燃燒烈焰]（可用次數1，最多疊加到2）\n\n燃燒烈焰\n召喚物\n結束階段：造成1點火元素傷害。\n可用次數：1（可疊加，最多疊加到2次）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/4.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n持續回合\n每回合結束階段，持續回合-1；\n持續回合耗盡後，立刻棄置此牌。\n\n火元素附魔\n狀態\n所附屬角色造成的物理傷害，變為火元素傷害。\n持續回合：2"
 }
]);
