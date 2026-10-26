/* 雷電將軍（技能說明：art/Invokation/Raiden_Shogun/skills.js）
   「願力」記在諸願百眼之輪的 vars.wish */
defineCharacter('Invokation/Raiden_Shogun', {
  skills: [
    { name: '源流', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '神變 · 惡曜開眼', type: 'skill', cost: [['electro', 3]], use(c) { c.summon('雷罰惡曜之眼'); } },
    { name: '奧義 · 夢想真說', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) {
        c.damage(3, 'electro');
        for (const ch of c.alive()) if (ch !== c.char) c.gainEnergy(2, ch);
      } },
    { name: '諸願百眼之輪', type: 'passive', battleStart(c) { c.addStatus('諸願百眼之輪'); } },
  ],
  entities: {
    '雷罰惡曜之眼': {
      kind: 'summon', usage: 3, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n可用次數：3\n此召喚物在場時：我方角色「元素爆發」造成的傷害+1。',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
      damageBonus(c, d) { if (d.from === c.me && d.by && d.skillType === 'burst') d.add(1); },
    },
    '諸願百眼之輪': {
      kind: 'status', element: 'electro', vars: { wish: 0 },
      text: '我方其他角色使用「元素爆發」後：累積1點「願力」。（最多累積3點）\n所附屬角色使用奧義·夢想真說時：消耗所有「願力」，每點「願力」使造成的傷害+1。',
      label: e => `願力 ${e.vars.wish}`,
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.char === c.char || e.type !== 'burst' || c.vars.wish >= 3) return;
        c.vars.wish += 1;
        c.touch();
      },
      damageBonus(c, d) {
        if (d.by !== c.char || !d.skill || d.skill.name !== '奧義 · 夢想真說' || !c.vars.wish) return;
        d.add(c.vars.wish);
        c.vars.wish = 0;
        c.touch();
      },
    },
  },
});
