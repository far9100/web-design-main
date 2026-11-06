// Jahoda 的技能和相關卡牌：tools/fetch-skills.py 從 wiki 下載，不要手改
// wiki 的繁中頁面還沒有內容，這是英文頁面的（之後執行 --force 可以換成中文）
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "Strike While the Arrow's Hot",
  "kind": "normal",
  "label": "Normal Attack",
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
  "text": "Deals 2 Physical DMG."
 },
 {
  "title": "Savvy Strategy: Splitting the Spoils",
  "kind": "skill",
  "label": "Elemental Skill",
  "icon": "skills/1.png",
  "cost": [
   [
    "anemo",
    3
   ]
  ],
  "text": "Deals 2 Anemo DMG, creates 1 stack of Agile Switch, and switch to your next character. If you do not have Purr-loined Treasure Flask of any element in your Hand, create 1 Purr-loined Treasure Flask in your Hand. Otherwise, grant Cost Reduction to all Purr-loined Treasure Flask in your Hand.\n\nAgile Switch\nCombat Status\nThe next time you perform \"Switch Character\": This switch will be considered a Fast Action instead of a Combat Action. (Can stack, no stack limit)"
 },
 {
  "title": "Hidden Aces: Seven Tools of the Hunter",
  "kind": "burst",
  "label": "Elemental Burst",
  "icon": "skills/2.png",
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
  "text": "Deals 3 Anemo DMG and creates Purrsonal Coordinated Assistance Robots.\n\nPurrsonal Coordinated Assistance Robots\nCombat Action\nEnd Phase: Deals 1 Anemo DMG if your active character is Dendro or Geo; otherwise, deals 1 DMG of that character's Elemental Type. Heal the character on your team that has taken the most damage for 2 HP.\nUsage(s): 2"
 },
 {
  "title": "Moonsign Benediction: Rooftop Dash",
  "kind": "passive",
  "label": "Passive Skill",
  "icon": "skills/3.png",
  "text": "(Passive) When battle begins, create 1 Purr-loined Treasure Flask in your Hand.\nAfter you trigger a Lunar Reaction or Swirl Reaction, attach Cost Reduction to all Purr-loined Treasure Flask in your Hand. (Twice per Round)"
 },
 {
  "title": "Purr-loined Treasure Flask",
  "kind": "event",
  "label": "Event Card",
  "icon": "skills/4.png",
  "imgs": [
   {
    "src": "skills/4-1.png",
    "desc": ""
   }
  ],
  "cost": [
   [
    "any",
    4
   ]
  ],
  "text": "When Jahoda switches to become the active character: If the opponent's active character is affected by Pyro/Hydro/Electro/Cryo, convert this card to the corresponding element.\nCombat Action: Deal 2 Anemo DMG to the opponent's active character. Then, deal 1 Anemo DMG once again."
 },
 {
  "title": "Purr-loined Treasure Flask: Pyro",
  "kind": "event",
  "label": "Event Card",
  "icon": "skills/5.png",
  "imgs": [
   {
    "src": "skills/5-1.png",
    "desc": ""
   }
  ],
  "cost": [
   [
    "any",
    4
   ]
  ],
  "text": "Combat Action: Deal 2 Pyro DMG to the opponent's active character. Then, deal 1 Pyro DMG once again."
 },
 {
  "title": "Purr-loined Treasure Flask: Hydro",
  "kind": "event",
  "label": "Event Card",
  "icon": "skills/6.png",
  "imgs": [
   {
    "src": "skills/6-1.png",
    "desc": ""
   }
  ],
  "text": "Combat Action: Deal 2 Hydro DMG to the opponent's active character. Then, deal 1 Hydro DMG once again."
 },
 {
  "title": "Purr-loined Treasure Flask: Electro",
  "kind": "event",
  "label": "Event Card",
  "icon": "skills/7.png",
  "imgs": [
   {
    "src": "skills/7-1.png",
    "desc": ""
   }
  ],
  "text": "Combat Action: Deal 2 Electro DMG to the opponent's active character. Then, deal 1 Electro DMG once again."
 },
 {
  "title": "Purr-loined Treasure Flask: Cryo",
  "kind": "event",
  "label": "Event Card",
  "icon": "skills/8.png",
  "imgs": [
   {
    "src": "skills/8-1.png",
    "desc": ""
   }
  ],
  "text": "Combat Action: Deal 2 Cryo DMG to the opponent's active character. Then, deal 1 Cryo DMG once again."
 },
 {
  "title": "Anemo DMG",
  "kind": "",
  "label": "Reacts with Elements if they are already applied:",
  "icon": "skills/9.png",
  "text": "Reacts with Elements if they are already applied:\n[Anemo + Cryo] Cryo Swirl: Deals 1 Cryo DMG to all opposing chracters except the target\n[Anemo + Hydro] Hydro Swirl: Deals 1 Hydro DMG to all opposing characters except the target\n[Anemo + Pyro] Pyro Swirl: Deals 1 Pyro DMG to all opposing characters except the target\n[Anemo + Electro] Electro Swirl: Deals 1 Electro DMG to all opposing characters except the target"
 },
 {
  "title": "Pyro DMG",
  "kind": "",
  "label": "Applies Pyro and can trigger the following Elemental Reactions:",
  "icon": "skills/10.png",
  "text": "Applies Pyro and can trigger the following Elemental Reactions:\n[Pyro + Cryo] Melt: DMG +2 for this instance\n[Pyro + Hydro] Vaporize: DMG +2 for this instance\n[Pyro + Electro] Overloaded: DMG +2 for this instance, the target is forcibly switched to the next character\n[Pyro + Dendro] Burning: DMG +1 for this instance, creates a [Burning Flame] that will deal 1 Pyro DMG at the end of the Round (Takes effect once, max 2 stacks)"
 },
 {
  "title": "Hydro DMG",
  "kind": "",
  "label": "Applies Hydro and can trigger the following Elemental Reactions:",
  "icon": "skills/11.png",
  "text": "Applies Hydro and can trigger the following Elemental Reactions:\n[Hydro + Pyro] Vaporize: DMG +2 for this instance\n[Hydro + Electro] Electro-Charged: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Hydro + Cryo] Frozen: DMG +1 for this instance, the target is unable to perform any Actions this Round (Can be removed in advance after the target receives +2 Physical or Pyro DMG)\n[Hydro + Dendro] Bloom: DMG +1 for this instance, creates a [Dendro Core] that grants +2 DMG to the next instance of Pyro or Electro DMG\n[Hydro + Electro] Lunar-Charged: Creates a [Thundercloud] that deals 2 Electro DMG at the end of the Round. (Usage: 1. Can stack, no stack limit. When created or when its usages increase, apply [Electric Shock] to a random card in your opponent's Hand.)"
 },
 {
  "title": "Electro DMG",
  "kind": "",
  "label": "Applies Electro and can trigger the following Elemental Reactions:",
  "icon": "skills/12.png",
  "text": "Applies Electro and can trigger the following Elemental Reactions:\n[Electro + Pyro] Overloaded: DMG +2 for this instance, the target is forcibly switched to the next character\n[Electro + Cryo] Superconduct: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Electro + Hydro] Electro-Charged: DMG +1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Electro + Dendro] Quicken: DMG +1 for this instance, creates a [Catalyzing Field] that grants +1 DMG to the next 2 instances of Dendro or Electro DMG\n[Hydro + Electro] Lunar-Charged: Creates a [Thundercloud] that deals 2 Electro DMG at the end of the Round. (Usage: 1. Can stack, no stack limit. When created or when its usages increase, apply [Electric Shock] to a random card in your opponent's Hand.)"
 },
 {
  "title": "Cryo DMG",
  "kind": "",
  "label": "Applies Cryo and can trigger the following Elemental Reactions:",
  "icon": "skills/13.png",
  "text": "Applies Cryo and can trigger the following Elemental Reactions:\n[Cryo + Pyro] Melt: DMG +2 for this instance\n[Cryo + Electro] Superconduct: DMG+1 for this instance, deal 1 Piercing DMG to all opposing characters except the target\n[Cryo + Hydro] Frozen: DMG +1 for this instance, the target is unable to perform any Actions this Round (Can be removed in advance after the target receives Physical or Pyro DMG, in which case they will take +2 DMG)"
 },
 {
  "title": "Detailed Rules",
  "kind": "",
  "label": "Physical DMG",
  "icon": "skills/14.png",
  "text": "Physical DMG\nPhysical DMG will not apply any Elements, nor can it engage in Elemental Reactions.\n\nFast Action\nYou can continue with other actions after conducting 1 Fast Action.\nOnly after conducting 1 Combat Action will the turn pass over to your opponent.\n\nCombat Action\nAfter you finish 1 Combat Action, it will be your opponent's turn.\nPlaying a card from your Hand with this rule is also a Combat Action rather than a Fast Action.\n\nCost Reduction\nEvery stack makes playing this card cost 1 fewer Elemental Die. (Can stack, no stack limit)\n\nUsage(s)\nAfter this card's effect is triggered, 1 Usage of it will be consumed.\nThis card will be discarded immediately once it has 0 Usages remaining."
 }
]);
