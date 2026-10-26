// 砂糖 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "簡式風靈作成",
  "kind": "normal",
  "label": "普通攻擊",
  "icon": "skills/0.png",
  "cost": [
   [
    "anemo",
    1
   ],
   [
    "same",
    2
   ]
  ],
  "text": "造成1點風元素傷害。"
 },
 {
  "title": "風靈作成 · 陸參零捌",
  "kind": "skill",
  "label": "元素戰技",
  "icon": "skills/1.png",
  "cost": [
   [
    "anemo",
    3
   ]
  ],
  "text": "造成3點風元素傷害，使對方強制切換到前一個角色。"
 },
 {
  "title": "禁 · 風靈作成 · 柒伍同構貳型",
  "kind": "burst",
  "label": "元素爆發",
  "icon": "skills/2.png",
  "imgs": [
   {
    "src": "skills/2_1.png",
    "desc": "大型風靈"
   }
  ],
  "cost": [
   [
    "anemo",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "造成1點風元素傷害，召喚大型風靈。\n\n大型風靈\n召喚物\n結束階段：造成2點風元素傷害。\n可用次數：3\n我方角色或召喚物引發擴散反應後：轉換此牌的元素類型，改爲造成被擴散的元素類型的傷害。（離場前僅限一次）"
 },
 {
  "title": "風元素傷害",
  "kind": "",
  "label": "和已附著的元素發生元素反應：",
  "icon": "skills/3.png",
  "text": "和已附著的元素發生元素反應：\n【風元素+冰元素】擴散（冰）：對目標以外的所有敵方角色造成1點冰元素傷害\n【風元素+水元素】擴散（水）：對目標以外的所有敵方角色造成1點水元素傷害\n【風元素+火元素】擴散（火）：對目標以外的所有敵方角色造成1點火元素傷害\n【風元素+雷元素】擴散（雷）：對目標以外的所有敵方角色造成1點雷元素傷害"
 },
 {
  "title": "規則解釋",
  "kind": "",
  "label": "可用次數",
  "icon": "skills/4.png",
  "text": "可用次數\n此牌效果觸發後，會消耗1層可用次數；\n可用次數耗盡後，立刻棄置此牌。"
 }
]);
