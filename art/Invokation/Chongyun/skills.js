// 重雲 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "滅邪四式",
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
  "title": "重華疊霜",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "cryo",
    3
   ]
  ],
  "text": "造成3點冰元素傷害，生成重華疊霜領域。\n\n重華疊霜領域\n出戰狀態\n我方單手劍、雙手劍或長柄武器角色造成的物理傷害變為冰元素傷害。\n持續回合：2"
 },
 {
  "title": "雲開星落",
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
  "text": "造成7點冰元素傷害。"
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
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n持續回合\n每回合結束階段，持續回合-1；\n持續回合耗盡後，立刻棄置此牌。"
 }
]);
