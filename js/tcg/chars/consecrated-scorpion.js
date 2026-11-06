/* 聖骸毒蠍（技能說明：art/invokation/consecrated-scorpion/skills.js） */
defineCharacter('invokation/consecrated-scorpion', {
  skills: [
    { name: '蠍爪鉗擊', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '蠍尾錐刺', type: 'skill', cost: [['electro', 3]],
      use(c) {
        c.damage(3, 'electro');
        c.createCard('噬骸能量塊', { within: 2 });
      } },
    { name: '雷錐散射', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) {
        c.damage(3, 'electro');
        const blocks = c.hand.filter(card => c.cardName(card) === '噬骸能量塊').slice(0, 3);
        for (const card of blocks) c.discard(card);
        if (blocks.length) c.addOppCombat('雷錐陷阱', { usage: blocks.length });
      } },
    { name: '不朽亡骸 · 雷', type: 'passive',
      roundEnd(c) {
        c.banner();
        c.createCard('噬骸能量塊', { within: 10 });
        c.createCard('噬骸能量塊', { within: 10 });
      } },
  ],
  entities: {
    '雷錐陷阱': {
      kind: 'combat', usage: 1, stack: 3, element: 'electro',
      text: '所在陣營的角色使用技能後：對所在陣營的出戰角色造成2點雷元素傷害。\n可用次數：初始為建立時所棄置的噬骸能量塊張數。（最多疊加到3）',
      afterSkill(c, e) {
        if (e.who !== c.me.who || !c.active) return;
        /* 陷阱放在對方場上：傷害算是聖骸毒蠍那一方造成的（和電擊一樣用另一方的 Ctx） */
        new Ctx(c.g, c.op, null, c.entity, null).damage(2, 'electro', c.active);
        c.consume();
      },
    },
  },
  cards: {
    '噬骸能量塊': {
      kind: 'event', cost: [['same', 0]],
      text: '隨機捨棄1張目前元素骰費用最高的手牌，生成1個我方出戰角色類型的元素骰。（每回合最多打出1張）',
      canPlay(c) { return c.pvars['噬骸能量塊'] !== c.round; },
      play(c) {
        c.pvars['噬骸能量塊'] = c.round;
        const top = Math.max(...c.hand.map(card => c.cardCost(card)));
        const card = c.random(c.hand.filter(x => c.cardCost(x) === top));
        if (card) c.discard(card);
        c.gainDice(1);
      },
    },
  },
});
