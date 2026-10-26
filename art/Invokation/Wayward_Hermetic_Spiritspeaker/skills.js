// 靈覺隱修的迷者 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "靈覺 · 寒星",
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
  "text": "造成1點冰元素傷害。"
 },
 {
  "title": "千變的浮彩",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "cryo",
    3
   ]
  ],
  "text": "造成1點冰元素傷害，將1張浮彩加入牌庫中第3張的位置，並從3個隨機的浮彩強化效果中挑選1個。"
 },
 {
  "title": "浮彩",
  "kind": "event",
  "label": "事件牌",
  "icon": "skills/2.png",
  "imgs": [
   {
    "src": "skills/2_1.png",
    "desc": "普通牌面"
   }
  ],
  "cost": [
   [
    "cryo",
    2
   ]
  ],
  "text": "戰鬥行動：生成2層護盾。"
 },
 {
  "title": "沍寒的圖繪",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/3.png",
  "cost": [
   [
    "cryo",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "造成4點冰元素傷害，將1張浮彩加入手牌。"
 },
 {
  "title": "斑斕的絢影",
  "kind": "passive",
  "label": "被動技能",
  "icon": "skills/4.png",
  "text": "【被動】戰鬥開始時，生成3張浮彩，均匀放入牌庫。"
 },
 {
  "title": "冰元素傷害",
  "kind": "",
  "label": "附著冰元素，可發生元素反應：",
  "icon": "skills/5.png",
  "text": "附著冰元素，可發生元素反應：\n【冰元素+火元素】融化：本傷害+2\n【冰元素+雷元素】超導：本傷害+1，對目標以外的所有敵方角色造成1點穿透傷害\n【冰元素+水元素】凍結：本傷害+1，使目標本回合無法行動（受到物理或火元素傷害後提前解除，但是傷害+2）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "挑選",
  "icon": "skills/6.png",
  "text": "挑選\n從特定的多張牌中選擇1張執行效果。\n\n戰鬥行動\n我方執行了一次戰鬥行動後，會輪到對方行動。\n打出具有此規則的手牌是一個戰鬥行動，而非快速行動。\n\n護盾\n出戰狀態\n為我方出戰角色提供1點護盾。（可疊加）\n\n護盾\n此護盾所保護的角色受到傷害時，將會消耗護盾來抵消傷害。"
 }
]);
