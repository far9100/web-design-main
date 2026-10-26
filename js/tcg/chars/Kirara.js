/* 綺良良（技能說明：art/Invokation/Kirara/skills.js）
   貓草豆蔻生成在敵方場上，屬於敵方（handler 裡 c.me 是所在陣營） */
defineCharacter('Invokation/Kirara', {
  skills: [
    { name: '箱紙切削術', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '嗚喵町飛足', type: 'skill', cost: [['dendro', 3]],
      use(c) { c.addCombat('貓箱急件'); c.addCombat('安全運輸護盾'); } },
    { name: '秘法 · 驚喜特派', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) { c.damage(4, 'dendro'); c.addOppCombat('貓草豆蔻'); } },
  ],
  entities: {
    '貓箱急件': {
      kind: 'combat', usage: 1, stack: 2, element: 'dendro',
      text: '綺良良為出戰角色時，我方切換角色後：造成2點草元素傷害，抽1張牌。\n可用次數：1（可疊加，最多疊加到2次）',
      /* 從（還活著的）綺良良切換出去時 */
      afterSwitch(c, e) {
        if (e.who !== c.me.who || !e.from || e.from.path !== 'Invokation/Kirara' || !e.from.alive) return;
        c.damage(2, 'dendro');
        c.draw(1);
        c.consume();
      },
    },
    '安全運輸護盾': {
      kind: 'combat', usage: 2, stack: true, shield: true, element: 'dendro',
      text: '為我方出戰角色提供2點護盾。（可疊加，沒有上限）',
    },
    '貓草豆蔻': {
      kind: 'combat', usage: 2, element: 'dendro', vars: { n: 0 },
      text: '所在陣營打出2張行動牌後：對所在陣營的出戰角色造成1點草元素傷害。\n可用次數：2',
      label: e => `${e.vars.n}/2`,
      cardPlayed(c, e) {
        if (e.who !== c.me.who) return;
        c.vars.n += 1;
        if (c.vars.n < 2) { c.touch(); return; }
        c.vars.n = 0;
        c.damage(1, 'dendro', c.active);
        c.consume();
      },
    },
  },
});
