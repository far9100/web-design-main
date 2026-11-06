// 七七 的技能和相關卡牌：tools/fetch-skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "雲來古劍法",
  "kind": "normal",
  "label": "普通攻擊",
  "icon": "skills/0.png",
  "cost": [
   [
    "cryo",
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
  "title": "仙法 · 寒病鬼差",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "imgs": [
   {
    "src": "skills/1-1.png",
    "desc": "寒病鬼差"
   }
  ],
  "cost": [
   [
    "cryo",
    3
   ]
  ],
  "text": "召喚寒病鬼差。\n\n寒病鬼差\n召喚物\n結束階段：造成1點冰元素傷害。\n可用次數：3\n此召喚物在場時，七七使用「普通攻擊」後：治療受傷最多的我方角色1點；每回合1次：再治療我方出戰角色1點。"
 },
 {
  "title": "仙法 · 救苦度厄",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/2.png",
  "cost": [
   [
    "cryo",
    3
   ],
   [
    "energy",
    3
   ]
  ],
  "text": "造成3點冰元素傷害，生成度厄真符。\n\n度厄真符\n出戰狀態\n我方角色使用技能後：如果該角色生命值未滿，則治療該角色2點。\n可用次數：3"
 },
 {
  "title": "冰元素傷害",
  "kind": "",
  "label": "附著冰元素，可發生元素反應：",
  "icon": "skills/3.png",
  "text": "附著冰元素，可發生元素反應：\n【冰元素+火元素】融化：本傷害+2\n【冰元素+雷元素】超導：本傷害+1，對目標以外的所有敵方角色造成1點穿透傷害\n【冰元素+水元素】凍結：本傷害+1，使目標本回合無法行動（受到物理或火元素傷害後提前解除，但是傷害+2）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/4.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n可用次數\n此牌效果觸發後，會消耗1次可用次數；\n可用次數耗盡後，立刻棄置此牌。"
 }
]);
