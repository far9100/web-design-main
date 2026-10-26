/* 安柏（技能說明：art/Invokation/Amber/skills.js） */
defineCharacter('Invokation/Amber', {
  skills: [
    { name: '神射手', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '爆彈玩偶', type: 'skill', cost: [['pyro', 3]], use(c) { c.summon('兔兔伯爵'); } },
    { name: '箭雨', type: 'burst', cost: [['pyro', 3], ['energy', 2]], use(c) { c.damage(2, 'pyro'); c.damageStandby(2); } },
  ],
  entities: {
    '兔兔伯爵': {
      kind: 'summon', usage: 1, keep: true, element: 'pyro',
      text: '我方出戰角色受到傷害時：抵消2點傷害。\n可用次數：1，耗盡時不棄置此牌。\n結束階段，如果可用次數已耗盡：棄置此牌，以造成2點火元素傷害。',
      damageReduce(c, d) {
        if (d.to !== c.me || d.target !== c.active || !(c.usage > 0) || d.value <= 0) return;
        d.reduce(2);
        c.consume();
      },
      endPhase(c) {
        if (c.usage > 0) return;
        c.damage(2, 'pyro');
        c.remove();
      },
    },
  },
});
