/* 煙緋（技能說明：art/invokation/yanfei/skills.js） */
defineCharacter('invokation/yanfei', {
  skills: [
    { name: '火漆製印', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(1, 'pyro'); } },
    { name: '丹書立約', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); c.addStatus('丹火印'); } },
    { name: '憑此結契', type: 'burst', cost: [['pyro', 4], ['energy', 2]],
      use(c) { c.damage(3, 'pyro'); c.addStatus('丹火印'); c.addStatus('灼灼'); } },
  ],
  entities: {
    '丹火印': {
      kind: 'status', usage: 1, stack: 2, element: 'pyro',
      text: '角色進行重擊時：造成的傷害+2。\n可用次數：1（可疊加，最多疊加到2次）',
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal' && d.charged) d.add(2); },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal' && e.charged) c.consume(); },
    },
    '灼灼': {
      kind: 'status', duration: 2, element: 'pyro',
      text: '角色進行重擊時：少花費1個火元素(每回合1次)。\n結束階段：角色附屬丹火印。\n持續回合：2',
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && q.charged && c.usedThisRound('少花費') === 0) {
          q.reduce(1, () => c.perRound('少花費'));
        }
      },
      endPhase(c) { c.addStatus('丹火印'); },
    },
  },
});
