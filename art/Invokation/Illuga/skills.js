// Illuga 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// wiki 的繁中頁面還沒有內容，這是英文頁面的（之後執行 --force 可以換成中文）
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "Oathkeeper's Spear",
  "kind": "normal",
  "label": "Normal Attack",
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
  "text": "Deals 2 Physical DMG."
 },
 {
  "title": "Dawnbearing Songbird",
  "kind": "skill",
  "label": "Elemental Skill",
  "icon": "skills/1.png",
  "cost": [
   [
    "geo",
    3
   ]
  ],
  "text": "Deals 3 Geo DMG, creates 1 Aedon to your Hand."
 },
 {
  "title": "Aedon",
  "kind": "summon",
  "label": "Summon",
  "icon": "skills/2.png",
  "imgs": [
   {
    "src": "skills/2_1.png",
    "desc": ""
   }
  ],
  "cost": [
   [
    "any",
    2
   ]
  ],
  "text": "Combat Action: Select 1 opposing character and deal 1 Geo DMG to them."
 },
 {
  "title": "Shadowless Reflection",
  "kind": "burst",
  "label": "Elemental Burst",
  "icon": "skills/3.png",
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
  "text": "Deals 3 Geo DMG and creates Nightingale's Song with 3 Usage(s).\n\nNightingale's Song\nCombat Status\nEnemy target takes +1 Geo DMG.\nUsage(s): 1 (Can stack, no stack limit)\nAfter you bring forth a Summon, this card gains 1 Usage."
 },
 {
  "title": "Moonsign Benediction: Unwithering in Winter",
  "kind": "passive",
  "label": "Passive Skill",
  "icon": "skills/4.png",
  "text": "(Passive) When a card whose name was not in your initial deck is added to your Hand, apply Cost Reduction to it. (Once per Round)"
 },
 {
  "title": "Geo DMG",
  "kind": "",
  "label": "Reacts with Elements if they are already applied:",
  "icon": "skills/5.png",
  "text": "Reacts with Elements if they are already applied:\n[Geo + Cryo] Cryo Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)\n[Geo + Hydro] Hydro Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)\n[Geo + Pyro] Pyro Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)\n[Geo + Electro] Electro Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)"
 },
 {
  "title": "Character Details",
  "kind": "",
  "label": "Physical DMG",
  "icon": "skills/6.png",
  "text": "Physical DMG\nPhysical DMG will not apply any Elements, nor can it engage in Elemental Reactions.\n\nCombat Action\nAfter you finish 1 Combat Action, it will be your opponent's turn.\nPlaying a card from your Hand with this rule is also a Combat Action rather than a Fast Action.\n\nUsage(s)\nAfter this card's effect is triggered, 1 Usage of it will be consumed.\nThis card will be discarded immediately once it has 0 Usages remaining.\n\nCost Reduction\nEvery stack makes playing this card cost 1 fewer Elemental Die. (Can stack, no stack limit)"
 }
]);
