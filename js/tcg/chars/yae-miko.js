/* 八重神子（技能說明：art/invokation/yae-miko/skills.js） */
defineCharacter('invokation/yae-miko', {
  skills: [
    { name: '狐靈食罪式', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(1, 'electro'); } },
    { name: '野干役咒 · 殺生櫻', type: 'skill', cost: [['electro', 3]],
      use(c) {
        const old = c.find('殺生櫻');
        c.summon('殺生櫻');
        /* 場上原本已存在殺生櫻：使其造成的傷害+1（最多+1） */
        if (old && !old.removed) { old.vars.plus = 1; c.touch(old); }
      } },
    { name: '大密法 · 天狐顯真', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) {
        c.damage(4, 'electro');
        const sakura = c.find('殺生櫻');
        if (sakura) {
          c.remove(sakura);
          c.addCombat('天狐霆雷');
        }
      } },
  ],
  entities: {
    '殺生櫻': {
      kind: 'summon', usage: 3, stack: 6, element: 'electro',
      text: '結束階段：造成1點雷元素傷害；\n可用次數：3（可疊加，至多疊加6層）\n我方宣布結束時：如果此牌的可用次數至少為4，則造成1點雷元素傷害。（需消耗可用次數）',
      label: e => (e.vars.plus ? '傷害+1' : null),
      endPhase(c) {
        c.damage(1 + (c.vars.plus || 0), 'electro');
        c.consume();
      },
      declareEnd(c, e) {
        if (e.who !== c.me.who || c.usage < 4) return;
        c.damage(1 + (c.vars.plus || 0), 'electro');
        c.consume();
      },
    },
    '天狐霆雷': {
      kind: 'combat', usage: 1, element: 'electro',
      text: '我方選擇行動前：造成3點雷元素傷害。\n可用次數：1',
      turnStart(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(3, 'electro');
        c.consume();
      },
    },
  },
});
