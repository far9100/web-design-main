/* 坎蒂絲（技能說明：art/Invokation/Candace/skills.js） */
defineCharacter('Invokation/Candace', {
  skills: [
    { name: '流耀槍術 · 守勢', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '聖儀 · 蒼鷺庇衛', type: 'skill', cost: [['hydro', 3]],
      use(c) { c.addStatus('蒼鷺護盾'); c.prepare('蒼鷺震擊'); } },
    { name: '聖儀 · 灰鴒衒潮', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'hydro'); c.addCombat('赤冕祝禱'); } },
    { name: '蒼鷺震擊', type: 'skill', prepared: true, use(c) { c.damage(3, 'hydro'); } },   // 需準備一個行動輪
  ],
  entities: {
    '蒼鷺護盾': {
      kind: 'status', usage: 2, shield: true, duringPrepare: true, element: 'hydro',
      text: '準備技能期間：提供2點護盾，保護所附屬的角色。',
    },
    '赤冕祝禱': {
      kind: 'combat', duration: 2, element: 'hydro',
      text: '我方角色普通攻擊造成的傷害+1。\n我方單手劍、雙手劍或長柄武器角色造成的物理傷害變為水元素傷害。\n我方切換角色後：造成1點水元素傷害。（每回合1次）\n持續回合：2',
      damageElement(c, d) {
        if (d.by && d.from === c.me && d.element === 'physical' && ['單手劍', '雙手劍', '長柄武器'].includes(d.by.weapon)) d.setElement('hydro');
      },
      damageBonus(c, d) { if (d.by && d.from === c.me && d.skillType === 'normal') d.add(1); },
      afterSwitch(c, e) { if (e.who === c.me.who && c.perRound('切換')) c.damage(1, 'hydro'); },
    },
  },
});
