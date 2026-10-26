// 甘雨 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "流天射術",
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
  "title": "山澤麟跡",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "cryo",
    3
   ]
  ],
  "text": "造成1點冰元素傷害，生成冰蓮。\n\n冰蓮\n出戰狀態\n我方出戰角色受到傷害時：抵消1點傷害。\n可用次數：2"
 },
 {
  "title": "霜華矢",
  "kind": "normal",
  "label": "普通攻擊",
  "icon": "skills/2.png",
  "cost": [
   [
    "cryo",
    5
   ]
  ],
  "text": "造成2點冰元素傷害，對所有敵方後臺角色造成2點穿透傷害。"
 },
 {
  "title": "降眾天華",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/3.png",
  "imgs": [
   {
    "src": "skills/3_1.png",
    "desc": "冰靈珠"
   }
  ],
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
  "text": "造成2點冰元素傷害，對所有敵方後臺角色造成1點穿透傷害，召喚冰靈珠。\n\n冰靈珠\n召喚物\n結束階段：造成1點冰元素傷害，對所有敵方後臺角色造成1點穿透傷害。\n可用次數：2"
 },
 {
  "title": "冰元素傷害",
  "kind": "",
  "label": "附著冰元素，可發生元素反應：",
  "icon": "skills/4.png",
  "text": "附著冰元素，可發生元素反應：\n【冰元素+火元素】融化：本傷害+2\n【冰元素+雷元素】超導：本傷害+1，對目標以外的所有敵方角色造成1點穿透傷害\n【冰元素+水元素】凍結：本傷害+1，使目標本回合無法行動（受到物理或火元素傷害後提前解除，但是傷害+2）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/5.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n可用次數\n此牌效果觸發後，會消耗1次可用次數；\n可用次數耗盡後，立刻棄置此牌。\n\n穿透傷害\n穿透傷害無法受到傷害加成，但是也無法被護盾、傷害免疫等效果抵消。"
 }
]);
