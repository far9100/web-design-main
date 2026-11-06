/* 可莉（技能說明：art/invokation/klee/skills.js） */
defineCharacter('invokation/klee', {
  skills: [
    { name: '砰砰', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(1, 'pyro'); } },
    { name: '蹦蹦炸彈', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); c.addStatus('爆裂火花'); } },
    { name: '轟轟火花', type: 'burst', cost: [['pyro', 3], ['energy', 3]],
      use(c) { c.damage(3, 'pyro'); c.addOppCombat('轟轟火花'); } },
  ],
  entities: {
    '爆裂火花': {
      kind: 'status', usage: 1, element: 'pyro',
      text: '所附屬角色進行重擊時：少花費1個火元素，并且傷害+1。\n可用次數：1',
      cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && q.charged) q.reduce(1); },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal' && d.charged) d.add(1); },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal' && e.charged) c.consume(); },
    },
    /* 放在對方場上：c.me 是對方 */
    '轟轟火花': {
      kind: 'combat', usage: 2, element: 'pyro',
      text: '所在陣營的角色使用技能後：對所在陣營的出戰角色造成2點火元素傷害。\n可用次數：2',
      afterSkill(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(2, 'pyro', c.active);
        c.consume();
      },
    },
  },
});
