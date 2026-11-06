/* 千年珍珠駿麟（技能說明：art/invokation/millennial-pearl-seahorse/skills.js） */
defineCharacter('invokation/millennial-pearl-seahorse', {
  skills: [
    { name: '旋尾扇擊', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '霰舞魚群', type: 'skill', cost: [['electro', 3]],
      use(c) {
        const pearl = c.status('原海明珠');
        c.damage(3, 'electro');
        if (pearl && !pearl.removed && c.perRound('明珠')) c.addUsage(1, pearl);    // 可用次數+1（每回合1次）
      } },
    { name: '原海古雷', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(1, 'electro'); c.addStatus('原海明珠'); c.summon('共鳴珊瑚珠'); } },
    { name: '明珠甲冑', type: 'passive', battleStart(c) { c.addStatus('原海明珠'); } },
  ],
  entities: {
    '原海明珠': {
      kind: 'status', usage: 2, element: 'electro',
      text: '所附屬角色受到傷害時：抵消1點傷害；每回合1次，抵消來自召喚物的傷害時不消耗可用次數。\n可用次數：2\n我方宣佈結束時：如果所附屬角色為「出戰角色」，則抽1張牌。',
      damageReduce(c, d) {
        if (d.target !== c.char || !(d.value > 0)) return;
        d.reduce(1);
        if (d.summon && c.perRound('召喚物')) return;
        c.consume();
      },
      declareEnd(c, e) { if (e.who === c.me.who && c.isActive) c.draw(1); },
    },
    '共鳴珊瑚珠': {
      kind: 'summon', usage: 2, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
    },
  },
});
