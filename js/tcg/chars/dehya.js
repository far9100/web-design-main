/* 迪希雅（技能說明：art/invokation/dehya/skills.js） */
defineCharacter('invokation/dehya', {
  skills: [
    { name: '拂金劍鬥術', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '熔鐵流獄', type: 'skill', cost: [['pyro', 3]],
      use(c) {
        if (c.find('淨焰劍獄領域')) c.damage(1, 'pyro');
        c.summon('淨焰劍獄領域');
      } },
    { name: '炎嘯獅子咬', type: 'burst', cost: [['pyro', 4], ['energy', 2]], use(c) { c.damage(3, 'pyro'); c.prepare('焚落踢'); } },
    { name: '焚落踢', type: 'burst', prepared: true, use(c) { c.damage(3, 'pyro'); } },
  ],
  entities: {
    '淨焰劍獄領域': {
      kind: 'summon', usage: 3, element: 'pyro',
      text: '結束階段：造成1點火元素傷害。\n可用次數：3\n當此召喚物在場且迪希雅在我方後臺，我方出戰角色受到傷害時：抵消1點傷害；然後，如果迪希雅生命值至少為7，則對其造成1點穿透傷害。（每回合1次）',
      endPhase(c) { c.damage(1, 'pyro'); c.consume(); },
      damageReduce(c, d) {
        if (d.to !== c.me || d.target !== c.active || d.value <= 0) return;
        const dehya = c.standby().find(ch => ch.path === 'invokation/dehya');
        if (!dehya || !c.perRound('抵消')) return;
        d.reduce(1);
        if (dehya.hp >= 7) c.damage(1, 'piercing', dehya);
      },
    },
  },
});
