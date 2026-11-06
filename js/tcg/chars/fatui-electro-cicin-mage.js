/* 愚人眾·雷螢術士（技能說明：art/invokation/fatui-electro-cicin-mage/skills.js） */
defineCharacter('invokation/fatui-electro-cicin-mage', {
  skills: [
    { name: '轟閃落雷', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(1, 'electro'); } },
    { name: '霧虛之召', type: 'skill', cost: [['electro', 3]], use(c) { c.summon('雷螢'); } },
    { name: '霆雷之護', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) {
        c.damage(1, 'electro');
        c.apply('electro', c.char);
        /* 雷螢護罩：1點，雷螢在場時額外加上它的可用次數（最多額外3點） */
        const fireflies = c.find('雷螢');
        c.addCombat('雷螢護罩', { usage: 1 + Math.min(3, fireflies ? fireflies.usage : 0) });
        c.prepare('霆電迸發');
      } },
    { name: '霆電迸發', type: 'burst', prepared: true, use(c) { c.damage(2, 'electro'); } },
  ],
  entities: {
    '雷螢': {
      kind: 'summon', usage: 3, stack: 3, element: 'electro', vars: { cards: 0 },
      text: '結束階段：造成1點雷元素傷害。\n可用次數：3\n敵方累計打出3張行動牌後：此牌可用次數+1。（最多疊加到3）\n愚人眾 · 雷螢術士受到元素反應傷害後：此牌可用次數-1。',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
      cardPlayed(c, e) {
        if (e.who !== c.op.who) return;
        c.vars.cards += 1;
        if (c.vars.cards < 3) return;
        c.vars.cards = 0;
        c.addUsage(1);
      },
      afterDamage(c, d) {
        if (d.reaction && d.to === c.me && d.target.path === 'invokation/fatui-electro-cicin-mage') c.consume();
      },
    },
    '雷螢護罩': {
      kind: 'combat', usage: 1, shield: true, element: 'electro',
      text: '為我方出戰角色提供1點護盾。\n建立時：如果我方場上存在雷螢，則額外提供其可用次數的護盾。（最多額外提供3點護盾）',
    },
  },
});
