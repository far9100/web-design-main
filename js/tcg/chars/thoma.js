/* 托馬（技能說明：art/invokation/thoma/skills.js） */
defineCharacter('invokation/thoma', {
  skills: [
    { name: '迅破槍勢', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '烈燒佑命之侍護', type: 'skill', cost: [['pyro', 3]],
      use(c) { c.damage(2, 'pyro'); c.addCombat('烈燒佑命護盾'); } },
    { name: '真紅熾火之大鎧', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'pyro'); c.addCombat('烈燒佑命護盾'); c.addCombat('熾火大鎧'); } },
  ],
  entities: {
    '烈燒佑命護盾': {
      kind: 'combat', usage: 1, stack: 3, shield: true, element: 'pyro',
      text: '為我方出戰角色提供1點護盾。（可疊加，最多疊加到3點）',
    },
    '熾火大鎧': {
      kind: 'combat', usage: 2, element: 'pyro',
      text: '我方角色普通攻擊後：造成1點火元素傷害，生成烈燒佑命護盾。\n可用次數：2',
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.type !== 'normal') return;
        c.damage(1, 'pyro');
        c.addCombat('烈燒佑命護盾');
        c.consume();
      },
    },
  },
});
