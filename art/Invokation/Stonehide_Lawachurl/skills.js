// 丘丘岩盔王 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "Plama Lawa",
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
  "title": "Movo Lawa",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "geo",
    3
   ]
  ],
  "text": "造成3點物理傷害。"
 },
 {
  "title": "Upa Shato",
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
  "text": "造成5點物理傷害。"
 },
 {
  "title": "魔化：岩盔",
  "kind": "passive",
  "label": "被動技能",
  "icon": "skills/3.png",
  "text": "【被動】戰鬥開始時，初始附屬岩盔和堅岩之力。\n\n岩盔\n狀態\n所附屬角色受到傷害時：抵消1點傷害。抵消岩元素傷害時，需額外消耗一次可用次數。\n可用次數：3\n\n堅岩之力\n狀態\n角色造成的物理傷害變為岩元素傷害。\n每回合一次：角色造成的傷害+1。\n角色所附屬的「岩盔」被移除後：也移除此狀態。"
 },
 {
  "title": "岩元素傷害",
  "kind": "",
  "label": "和已附著的元素發生元素反應：",
  "icon": "skills/4.png",
  "text": "和已附著的元素發生元素反應：\n【岩元素+冰元素】結晶（冰）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）\n【岩元素+水元素】結晶（水）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）\n【岩元素+火元素】結晶（火）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）\n【岩元素+雷元素】結晶（雷）：本傷害+1，我方出戰角色獲得1點護盾（可疉加，最多2點）"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "物理傷害",
  "icon": "skills/5.png",
  "text": "物理傷害\n物理傷害不會附著元素，也不會發生元素反應。\n\n可用次數\n此牌效果觸發後，會消耗1次可用次數；\n可用次數耗盡後，立刻棄置此牌。"
 }
]);
