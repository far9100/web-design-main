/* 辛焱（技能說明：art/Invokation/Xinyan/skills.js） */
defineCharacter('Invokation/Xinyan', {
  skills: [
    { name: '炎舞', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '熱情拂掃', type: 'skill', cost: [['pyro', 3]],
      use(c) {
        c.damage(2, 'pyro');
        /* 隨機捨棄1張目前元素骰費用最高的手牌（目前費用含費用降低、增加） */
        const top = Math.max(...c.hand.map(card => c.cardCost(card)));
        const card = c.random(c.hand.filter(x => c.cardCost(x) === top));
        if (card) c.discard(card);
        c.addCombat('熱情護盾');
      } },
    { name: '叛逆刮弦', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) {
        c.damage(3);
        c.damageStandby(2);
        for (const card of [...c.hand]) c.discard(card);
        c.addCombat('氛圍烈焰');
      } },
  ],
  entities: {
    '熱情護盾': {
      kind: 'combat', usage: 2, shield: true, element: 'pyro',
      text: '為我方出戰角色提供2點護盾。',
    },
    '氛圍烈焰': {
      kind: 'combat', usage: 2, element: 'pyro',
      text: '我方宣布結束時：如果我方的手牌數量不多於1，則造成1點火元素傷害。\n可用次數：2',
      declareEnd(c, e) {
        if (e.who !== c.me.who || c.hand.length > 1) return;
        c.damage(1, 'pyro');
        c.consume();
      },
    },
  },
});
