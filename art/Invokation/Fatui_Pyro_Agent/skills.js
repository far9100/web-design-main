// 愚人眾·火之債務處理人 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "突刺",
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
  "title": "伺機而動",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "pyro",
    3
   ]
  ],
  "text": "造成1點火元素傷害，本角色附屬潛行。\n\n潛行\n狀態\n所附屬角色受到的傷害-1，造成的傷害+1。\n可用次數：2"
 },
 {
  "title": "焚毀之鋒",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/2.png",
  "cost": [
   [
    "pyro",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "造成5點火元素傷害。"
 },
 {
  "title": "潛行大師",
  "kind": "passive",
  "label": "被動技能",
  "icon": "skills/3.png",
  "text": "【被動】戰鬥開始時，初始附屬潛行。\n\n潛行\n狀態\n所附屬角色受到的傷害-1，造成的傷害+1。\n可用次數：2"
 },
 {
  "title": "火元素傷害",
  "kind": "",
  "label": "附著火元素，可發生元素反應：",
  "icon": "skills/4.png",
  "imgs": [
   {
    "src": "skills/4_1.png",
    "desc": "燃燒烈焰"
   }
  ],
  "text": "附著火元素，可發生元素反應：\n【火元素+冰元素】融化：本傷害+2\n【火元素+水元素】蒸發：本傷害+2\n【火元素+雷元素】超載：本傷害+2，目標強制切換到下一個角色\n【火元素+草元素】燃燒：本傷害+1，生成回合結束時造成1點火元素傷害的[燃燒烈焰]（可用次數1，最多疊加到2）\n\n燃燒烈焰\n召喚物\n結束階段：造成1點火元素傷害。\n可用次數：1（可疊加，最多疊加到2次）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/5.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n可用次數\n此牌效果觸發後，會消耗1次可用次數；\n可用次數耗盡後，立刻棄置此牌。"
 }
]);
