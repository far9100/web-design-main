/* 九條裟羅（技能說明：art/invokation/kujou-sara/skills.js） */
defineCharacter('invokation/kujou-sara', {
  skills: [
    { name: '天狗傳弓術', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '鴉羽天狗雷霆召咒', type: 'skill', cost: [['electro', 3]],
      use(c) { c.damage(1, 'electro'); c.summon('天狗咒雷 · 伏'); } },
    { name: '煌煌千道鎮式', type: 'burst', cost: [['electro', 4], ['energy', 2]],
      use(c) { c.damage(2, 'electro'); c.summon('天狗咒雷 · 雷礫'); } },
  ],
  entities: {
    '天狗咒雷 · 伏': {
      kind: 'summon', usage: 1, element: 'electro',
      text: '結束階段：造成1點雷元素傷害，我方出戰角色附屬鳴煌護持。\n可用次數：1',
      endPhase(c) {
        c.damage(1, 'electro');
        if (c.active) c.addStatus('鳴煌護持', c.active);
        c.consume();
      },
    },
    '天狗咒雷 · 雷礫': {
      kind: 'summon', usage: 2, element: 'electro',
      text: '結束階段：造成2點雷元素傷害，我方出戰角色附屬鳴煌護持。\n可用次數：2',
      endPhase(c) {
        c.damage(2, 'electro');
        if (c.active) c.addStatus('鳴煌護持', c.active);
        c.consume();
      },
    },
    '鳴煌護持': {
      kind: 'status', usage: 2, element: 'electro',
      text: '所附屬角色元素戰技和元素爆發造成的傷害+1。\n可用次數：2',
      damageBonus(c, d) {
        if (d.by !== c.char || (d.skillType !== 'skill' && d.skillType !== 'burst')) return;
        d.add(1);
        c.consume();
      },
    },
  },
});
