/* 北斗（技能說明：art/Invokation/Beidou/skills.js） */
defineCharacter('Invokation/Beidou', {
  skills: [
    { name: '征濤', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '捉浪', type: 'skill', cost: [['electro', 3]],
      use(c) { c.addStatus('捉浪 · 濤擁之守'); c.prepare('踏潮'); } },
    { name: '斫雷', type: 'burst', cost: [['electro', 4], ['energy', 3]],
      use(c) { c.damage(3, 'electro'); c.addCombat('雷獸之盾'); } },
    { name: '踏潮', type: 'skill', prepared: true, use(c) { c.damage(2, 'electro'); } },   // 需準備一個行動輪
  ],
  entities: {
    '捉浪 · 濤擁之守': {
      kind: 'status', usage: 2, shield: true, duringPrepare: true, element: 'electro',
      text: '本角色將在下次行動時，直接使用技能：踏潮。\n準備技能期間：提供2點護盾，保護所附屬的角色。',
    },
    /* 原文是「我方角色」受到至少為3的傷害時，所以保護全部角色 */
    '雷獸之盾': {
      kind: 'combat', duration: 2, reduce: 1, protects: 'all', element: 'electro',
      text: '我方角色普通攻擊後：造成1點雷元素傷害。\n我方角色受到至少為3的傷害時：抵消其中1點傷害。\n持續回合：2',
      reduceWhen: (c, d) => d.value >= 3,
      afterSkill(c, e) { if (e.who === c.me.who && e.type === 'normal') c.damage(1, 'electro'); },
    },
  },
});
