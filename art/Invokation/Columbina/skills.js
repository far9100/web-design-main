// Columbina 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// wiki 的繁中頁面還沒有內容，這是英文頁面的（之後執行 --force 可以換成中文）
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "Moondew Cascade",
  "kind": "normal",
  "label": "Normal Attack",
  "icon": "skills/0.png",
  "cost": [
   [
    "hydro",
    1
   ],
   [
    "same",
    2
   ]
  ],
  "text": "Deals 1 Hydro DMG.\nDuring this match, after opposing characters have been affected by a total of 3 instances of Lunar Reactions, if there is a card with Cost Reduction attached to it in your Hand, place 1 random card in your Hand with Cost Reduction attached to it on top of your deck, then deal 1 Dendro DMG. (Once per Round)"
 },
 {
  "title": "Eternal Tides",
  "kind": "skill",
  "label": "Elemental Skill",
  "icon": "skills/1.png",
  "cost": [
   [
    "hydro",
    3
   ]
  ],
  "text": "Deals 1 Hydro DMG and creates Gravity Ripple.\n\nGravity Ripple\nCombat Status\nEnd Phase: Deal 1 Hydro DMG.\nUsage(s): 2"
 },
 {
  "title": "Moonlit Melancholy",
  "kind": "burst",
  "label": "Elemental Burst",
  "icon": "skills/2.png",
  "cost": [
   [
    "hydro",
    3
   ]
  ],
  "text": "Deals 3 Hydro DMG and creates Lunar Domain.\n\nLunar Domain\nCombat Status\nWhen the opponent is affected by Lunar-Charged: Also apply Electric Shock to 3 random cards in the opponent's Hand, increase DMG dealt by your Lunar-Charged by 2, and set the DMG dealt by your Thundercloud to 3.\nWhen the opponent is affected by Lunar-Bloom: Apply Cost Reduction to a random card in your Hand 3 times instead.\nWhen the opponent is affected by Lunar-Crystallize: The number of Moondrift Harmony generated is changed to 3.\nUsage(s): 3"
 },
 {
  "title": "Moonsign Benediction: Moonlight, Lent Unto You",
  "kind": "passive",
  "label": "Passive Skill",
  "icon": "skills/3.png",
  "text": "(Passive) During this match, when the opponent is affected by the Electro-Charged Reaction/Bloom Reaction/Hydro Crystallize Reaction, the reaction will be converted to the Lunar-Charged/Lunar-Bloom/Lunar-Crystallize Reaction.\nWhen the opponent is affected by the Lunar-Charged/Lunar-Bloom/Lunar-Crystallize Reaction: Deals 1 Electro DMG/Dendro DMG/Geo DMG. (Once per Round)"
 },
 {
  "title": "Hydro DMG",
  "kind": "",
  "label": "Applies Hydro and can trigger the following Elemental Reactions:",
  "icon": "skills/4.png",
  "text": "Applies Hydro and can trigger the following Elemental Reactions:\n[Hydro + Pyro] Vaporize: DMG +2 for this instance\n[Hydro + Electro] Electro-Charged: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Hydro + Cryo] Frozen: DMG +1 for this instance, the target is unable to perform any Actions this Round (Can be removed in advance after the target receives +2 Physical or Pyro DMG)\n[Hydro + Dendro] Bloom: DMG +1 for this instance, creates a [Dendro Core] that grants +2 DMG to the next instance of Pyro or Electro DMG\n[Hydro + Electro] Lunar-Charged: Creates a [Thundercloud] that deals 2 Electro DMG at the end of the Round. (Usage: 1. Can stack, no stack limit. When created or when its usages increase, apply [Electric Shock] to a random card in your opponent's Hand.)"
 },
 {
  "title": "Electro DMG",
  "kind": "",
  "label": "Applies Electro and can trigger the following Elemental Reactions:",
  "icon": "skills/5.png",
  "text": "Applies Electro and can trigger the following Elemental Reactions:\n[Electro + Pyro] Overloaded: DMG +2 for this instance, the target is forcibly switched to the next character\n[Electro + Cryo] Superconduct: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Electro + Hydro] Electro-Charged: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Electro + Dendro] Quicken: DMG +1 for this instance, creates a [Catalyzing Field] that grants +1 DMG to the next 2 instances of Dendro or Electro DMG\n[Hydro + Electro] Lunar-Charged: Creates a [Thundercloud] that deals 2 Electro DMG at the end of the Round. (Usage: 1. Can stack, no stack limit. When created or when its usages increase, apply [Electric Shock] to a random card in your opponent's Hand.)"
 },
 {
  "title": "Dendro DMG",
  "kind": "",
  "label": "Applies Dendro and can trigger the following Elemental Reactions:",
  "icon": "skills/6.png",
  "text": "Applies Dendro and can trigger the following Elemental Reactions:\n[Dendro + Hydro] Bloom: DMG +1 for this instance, creates a [Dendro Core] that greants +2 DMG to the next instance of Pyro or Electro DMG\n[Dendro + Pyro] Burning: DMG +1 for this instance, creates a [Burning Flame] that will deal 1 Pyro DMG at the end of the Round (Takes effect once, max 2 stacks)\n[Dendro + Electro] Quicken: DMG +1 for this instance, creates a [Catalyzing Field] that grants +1 DMG to the next 2 instances of Dendro or Electro DMG\n[Dendro + Hydro] Lunar Bloom: Deal +1 DMG for this instance, and apply [Cost Reduction] to a random card in your Hand"
 },
 {
  "title": "Geo DMG",
  "kind": "",
  "label": "Reacts with Elements if they are already applied:",
  "icon": "skills/7.png",
  "text": "Reacts with Elements if they are already applied:\n[Geo + Cryo] Cryo Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)\n[Geo + Hydro] Hydro Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)\n[Geo + Pyro] Pyro Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)\n[Geo + Electro] Electro Crystallize: DMG +1 for this instance, your active character gains 1 Shield point (Can stack, max 2 points)"
 },
 {
  "title": "Detailed Rules",
  "kind": "",
  "label": "Cost Reduction",
  "icon": "skills/8.png",
  "text": "Cost Reduction\nEvery stack makes playing this card cost 1 fewer Elemental Die. (Can stack, no stack limit)\n\nUsage(s)\nAfter this card's effect is triggered, 1 Usage of it will be consumed.\nThis card will be discarded immediately once it has 0 Usages remaining.\n\nLunar-Charged\nCreates a [Thundercloud] that deals 2 Electro DMG at the end of the Round. (Usage: 1. Can stack, no stack limit.)\nWhen the [Thundercloud] is created or when its usages increase, apply [Electric Shock] to a random card in your opponent's Hand.\n\nLunar-Bloom\nDeal +1 DMG for this instance, and apply [Cost Reduction] to a random card in your Hand.\n\nLunar-Crystallize\nThis DMG +1, and create 1 Moondrift Harmony that can summon and enhance Moondrift and add it to your Hand.\n\nElectric Shock\nEnd Phase: If this card is in your hand, your character with the highest HP takes Piercing DMG equal to the number of stacks this card has. (Can stack, no stack limit)\n\nMoondrift Harmony\nSummons 1 Moondrift. If the Moondrift is already on your field, it gains1 to its number of effects."
 }
]);
