/* 歐洛倫（技能說明：art/Invokation/Ororon/skills.js） */
defineCharacter('Invokation/Ororon', {
  skills: [
    { name: '宿靈閃箭', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '暝色縋索', type: 'skill', cost: [['electro', 3]],
      use(c) { c.damage(2, 'electro'); c.addCombat('宿靈球'); } },
    { name: '黯聲迴響', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'electro'); c.summon('超音靈眼'); } },
    { name: '夜翳的通感', type: 'passive',
      reaction(c, d) {
        if (d.from !== c.me || (d.reaction !== 'electroCharged' && d.reaction !== 'lunarCharged')) return;
        if (c.useNightsoul(2)) c.damage(1, 'electro', c.oppActive, { tags: { 夜翳的通感: true } });
      },
      /* 此技能以外的水、雷傷害後：進入夜魂加持並獲得1點夜魂值（每回合1次） */
      afterDamage(c, d) {
        if (d.from !== c.me || d.to === c.me || d.tags['夜翳的通感']) return;
        if (d.element !== 'hydro' && d.element !== 'electro') return;
        if (c.perRound('夜魂')) c.enterNightsoul(1);
      } },
  ],
  entities: {
    '宿靈球': {
      kind: 'combat', usage: 1, element: 'electro',
      text: '行動階段開始時：造成1點雷元素傷害。\n可用次數：1',
      actionPhaseStart(c) { c.damage(1, 'electro'); c.consume(); },
    },
    '超音靈眼': {
      kind: 'summon', usage: 3, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n我方出戰角色受到傷害時：抵消1點傷害，然後此牌可用次數-1。（每回合1次）\n可用次數：3',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
      damageReduce(c, d) {
        if (d.to !== c.me || d.target !== c.active || !(d.value > 0) || !c.perRound('抵消')) return;
        d.reduce(1);
        c.consume();
      },
    },
  },
});
