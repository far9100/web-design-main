// Durin 的技能和相關卡牌：tools/fetch_skills.py 從 wiki 下載，不要手改
// wiki 的繁中頁面還沒有內容，這是英文頁面的（之後執行 --force 可以換成中文）
// kind：normal 普通攻擊、skill 元素戰技、burst 元素爆發、passive 被動技能、summon 召喚物、event 事件牌、status 狀態⋯（label 是 wiki 上的原文）
SKILLS([
 {
  "title": "Radiant Wingslash",
  "kind": "normal",
  "label": "Normal Attack",
  "icon": "skills/0.png",
  "cost": [
   [
    "pyro",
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
  "title": "Binary Form: Convergence and Division",
  "kind": "skill",
  "label": "Elemental Skill",
  "icon": "skills/1.png",
  "cost": [
   [
    "pyro",
    3
   ]
  ],
  "text": "Deals 3 Pyro DMG. This character gains Essential Transmutation.\n\nEssential Transmutation\nStatus\nWhen the attached character uses a Normal Attack: Deals 1 Pyro DMG.\nWhen the attached character uses an Elemental Skill: Generate 1 stack of Efficient Switch."
 },
 {
  "title": "Principle of Purity: As the Light Shifts",
  "kind": "burst",
  "label": "Elemental Burst",
  "icon": "skills/2.png",
  "cost": [
   [
    "pyro",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "Deals 1 Pyro DMG and create Confirmation of Purity.\n\nConfirmation of Purity\nCombat Status\nAfter your character uses a Skill: Deal 1 Pyro DMG.\nUsage(s): 4"
 },
 {
  "title": "Principle of Darkness: As the Stars Smolder",
  "kind": "burst",
  "label": "Elemental Burst",
  "icon": "skills/3.png",
  "cost": [
   [
    "pyro",
    3
   ],
   [
    "energy",
    2
   ]
  ],
  "text": "Deals 3 Pyro DMG and create Denial of Darkness.\n\nDenial of Darkness\nCombat Status\nWhen you declare the end of your Round: Deals 3 Pyro DMG.\nUsage(s): 1"
 },
 {
  "title": "Light Manifest of the Divine Calculus",
  "kind": "passive",
  "label": "Passive Skill",
  "icon": "skills/4.png",
  "text": "(Passive) After this character uses a Normal Attack: Switch their Elemental Burst to Principle of Darkness: As the Stars Smolder.\nAfter this character uses an Elemental Skill: Switch their Elemental Burst to Principle of Purity: As the Light Shifts."
 },
 {
  "title": "Pyro DMG",
  "kind": "",
  "label": "Applies Pyro and can trigger the following Elemental Reactions:",
  "icon": "skills/5.png",
  "text": "Applies Pyro and can trigger the following Elemental Reactions:\n[Pyro + Cryo] Melt: DMG +2 for this instance\n[Pyro + Hydro] Vaporize: DMG +2 for this instance\n[Pyro + Electro] Overloaded: DMG +2 for this instance, the target is forcibly switched to the next character\n[Pyro + Dendro] Burning: DMG +1 for this instance, creates a [Burning Flame] that will deal 1 Pyro DMG at the end of the Round (Takes effect once, max 2 stacks)"
 },
 {
  "title": "Detailed Rules",
  "kind": "",
  "label": "Physical DMG",
  "icon": "skills/6.png",
  "text": "Physical DMG\nPhysical DMG will not apply any Elements, nor can it engage in Elemental Reactions.\n\nUsage(s)\nAfter this card's effect is triggered, 1 Usage of it will be consumed.\nThis card will be discarded immediately once it has 0 Usages remaining."
 }
]);
