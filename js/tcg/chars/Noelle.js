/* 諾艾爾（技能說明：art/Invokation/Noelle/skills.js） */
defineCharacter('Invokation/Noelle', {
  skills: [
    { name: '西風劍術 · 女僕', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '護心鎧', type: 'skill', cost: [['geo', 3]], use(c) { c.damage(1, 'geo'); c.addCombat('護體岩鎧'); } },
    { name: '大掃除', type: 'burst', cost: [['geo', 4], ['energy', 2]], use(c) { c.damage(4, 'geo'); c.addStatus('大掃除'); } },
  ],
  entities: {
    '護體岩鎧': {
      kind: 'combat', usage: 2, shield: true, element: 'geo',
      text: '為我方出戰角色提供2點護盾。\n此護盾耗盡前，我方受到的物理傷害減半。（無條件進位至整數）',
      damageBonus(c, d) { if (d.to === c.me && d.element === 'physical') d.half(); },
    },
    '大掃除': {
      kind: 'status', duration: 2, element: 'geo',
      text: '角色使用普通攻擊時：少花費一個岩元素。（每回合一次）\n角色普通攻擊造成的傷害+2，造成的物理傷害變為岩元素傷害。\n持續回合：2',
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && c.usedThisRound('少花費') === 0) {
          q.reduce(1, () => c.perRound('少花費'));
        }
      },
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('geo'); },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(2); },
    },
  },
});
