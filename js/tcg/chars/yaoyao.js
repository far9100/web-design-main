/* 瑤瑤（技能說明：art/invokation/yaoyao/skills.js） */
defineCharacter('invokation/yaoyao', {
  skills: [
    { name: '顛撲連環槍', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '雲台團團降蘆菔', type: 'skill', cost: [['dendro', 3]], use(c) { c.summon('月桂 · 拋擲型'); } },
    { name: '玉顆姍姍月中落', type: 'burst', cost: [['dendro', 4], ['energy', 2]],
      use(c) { c.damage(1, 'dendro'); c.addCombat('桂子仙機'); } },
  ],
  entities: {
    '月桂 · 拋擲型': {
      kind: 'summon', usage: 2, element: 'dendro',
      text: '結束階段：造成1點草元素傷害，治療我方受傷最多的角色1點。\n可用次數：2',
      endPhase(c) { c.damage(1, 'dendro'); c.heal(1, c.mostHurt()); c.consume(); },
    },
    '桂子仙機': {
      kind: 'combat', usage: 3, element: 'dendro',
      text: '我方切換角色後：造成1點草元素傷害，治療我方出戰角色1點。\n可用次數：3',
      afterSwitch(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(1, 'dendro');
        c.heal(1, c.active);
        c.consume();
      },
    },
  },
});
