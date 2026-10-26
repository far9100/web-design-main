// Hydro Hypostasis 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// wiki 的繁中頁面還沒有內容，這是英文頁面的（之後執行 --force 可以換成中文）
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "Droplet Diffusion",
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
  "text": "Deals 1 Hydro DMG."
 },
 {
  "title": "Surging Tides",
  "kind": "skill",
  "label": "Elemental Skill",
  "icon": "skills/1.png",
  "cost": [
   [
    "hydro",
    3
   ]
  ],
  "text": "Deals 2 Hydro DMG, then performs \"Prepare Skill\" for Overflow.\n\nOverflow\nElemental Skill\nDeals 1 Hydro DMG."
 },
 {
  "title": "Calamitous Tides",
  "kind": "burst",
  "label": "Elemental Burst",
  "icon": "skills/2.png",
  "cost": [
   [
    "hydro",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "Deals 3 Hydro DMG and summons Water Droplet."
 },
 {
  "title": "Hydro Crystal Core",
  "kind": "passive",
  "label": "Passive Skill",
  "icon": "skills/3.png",
  "text": "(Passive) When the battle begins, this character starts with Hydro Crystal Core attached. If Water Droplet is on the field when Hydro Crystal Core is consumed: Reattach Hydro Crystal Core, and decreases the Usage(s) of Water Droplet by 1.\n\nHydro Crystal Core\nStatus\nWhen the character to which this is attached would be defeated: Remove this effect, ensure the character will not be defeated, and heal them to 1 HP."
 },
 {
  "title": "Water Droplet",
  "kind": "summon",
  "label": "Summon",
  "icon": "skills/4.png",
  "imgs": [
   {
    "src": "skills/4_1.png",
    "desc": ""
   }
  ],
  "text": "End Phase: If your Hydro Hypostasis does not have Hydro Crystal Core attached, attach Hydro Crystal Core to this character. Otherwise, deal 2 Hydro DMG.\nUsage(s): 2"
 },
 {
  "title": "Hydro DMG",
  "kind": "",
  "label": "Applies Hydro and can trigger the following Elemental Reactions:",
  "icon": "skills/5.png",
  "text": "Applies Hydro and can trigger the following Elemental Reactions:\n[Hydro + Pyro] Vaporize: DMG +2 for this instance\n[Hydro + Electro] Electro-Charged: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Hydro + Cryo] Frozen: DMG +1 for this instance, the target is unable to perform any Actions this Round (Can be removed in advance after the target receives +2 Physical or Pyro DMG)\n[Hydro + Dendro] Bloom: DMG +1 for this instance, creates a [Dendro Core] that grants +2 DMG to the next instance of Pyro or Electro DMG\n[Hydro + Electro] Lunar-Charged: Creates a [Thundercloud] that deals 2 Electro DMG at the end of the Round. (Usage: 1. Can stack, no stack limit. When created or when its usages increase, apply [Electric Shock] to a random card in your opponent's Hand.)"
 },
 {
  "title": "Detailed Rules",
  "kind": "",
  "label": "Prepare Skill",
  "icon": "skills/6.png",
  "text": "Prepare Skill\nSome Skills cannot be used directly. Instead, they need to be prepared over a certain number of turns.\nWhen it is a certain player's turn, and this player's active character is currently preparing a Skill, this player's turn will be skipped. If the Skill has finished being prepared, the character will directly use that Skill at this time. (Skills that require preparing cannot activate effects triggered by \"using a Skill\" or \"triggering an Elemental Reaction\" or other such effects.)\nOnly active characters can prepare Skills, and if an active character who is preparing a Skill gets switched off-field, their preparation will be interrupted.\n\nUsage(s)\nAfter this card's effect is triggered, 1 Usage of it will be consumed.\nThis card will be discarded immediately once it has 0 Usages remaining.\n\nImmunity to Defeat\nCertain effects will grant characters an immunity to being defeated when their HP hits 0, and will heal them for a certain amount thereafter.\nWhen this occurs, characters will not be regarded as having experienced a defeat. (Hence, their attached equipment and statuses will not be removed, and their Energy will remain uncleared.)"
 }
]);
