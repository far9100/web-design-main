/* 久岐忍（技能說明：art/Invokation/Kuki_Shinobu/skills.js） */
defineCharacter('Invokation/Kuki_Shinobu', {
  skills: [
    { name: '忍流飛刃斬', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '越祓雷草之輪', type: 'skill', cost: [['electro', 3]],
      use(c) {
        c.addCombat('越祓草輪');
        if (c.char.hp >= 6) c.damage(2, 'piercing', c.char);      // 生命值至少為6：對自身造成2點穿透傷害
      } },
    { name: '御詠鳴神刈山祭', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(4, 'electro'); c.heal(2); } },
  ],
  entities: {
    '越祓草輪': {
      kind: 'combat', usage: 3, element: 'electro',
      text: '我方切換角色後：造成1點雷元素傷害，治療我方受傷最多的角色1點。（每回合1次）\n可用次數：3',
      afterSwitch(c, e) {
        if (e.who !== c.me.who || !c.perRound('切換')) return;
        c.damage(1, 'electro');
        c.heal(1, c.mostHurt());
        c.consume();
      },
    },
  },
});
