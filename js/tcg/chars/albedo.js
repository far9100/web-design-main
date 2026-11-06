/* 阿貝多（技能說明：art/invokation/albedo/skills.js） */
defineCharacter('invokation/albedo', {
  skills: [
    { name: '西風劍術 · 白', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '創生法 · 擬造陽華', type: 'skill', cost: [['geo', 3]], use(c) { c.summon('陽華'); } },
    { name: '誕生式 · 大地之潮', type: 'burst', cost: [['geo', 3], ['energy', 2]],
      use(c) { c.damage(c.has('陽華') ? 6 : 4, 'geo'); } },          // 陽華在場時傷害+2
  ],
  entities: {
    '陽華': {
      kind: 'summon', usage: 3, element: 'geo',
      text: '結束階段：造成1點岩元素傷害。\n可用次數：3\n此召喚物在場，我方執行「切換角色」行動時：將此次切換視為「快速行動」而非「戰鬥行動」。（每回合1次）',
      endPhase(c) { c.damage(1, 'geo'); c.consume(); },
      cost(c, q) {
        if (q.kind === 'switch' && q.who === c.me.who && c.usedThisRound('快速切換') === 0) q.makeFast(() => c.perRound('快速切換'));
      },
    },
  },
});
