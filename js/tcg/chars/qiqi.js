/* 七七（技能說明：art/invokation/qiqi/skills.js） */
defineCharacter('invokation/qiqi', {
  skills: [
    { name: '雲來古劍法', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '仙法 · 寒病鬼差', type: 'skill', cost: [['cryo', 3]], use(c) { c.summon('寒病鬼差'); } },
    { name: '仙法 · 救苦度厄', type: 'burst', cost: [['cryo', 3], ['energy', 3]],
      use(c) { c.damage(3, 'cryo'); c.addCombat('度厄真符'); } },
  ],
  entities: {
    '寒病鬼差': {
      kind: 'summon', usage: 3, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害。\n可用次數：3\n此召喚物在場時，七七使用「普通攻擊」後：治療受傷最多的我方角色1點；每回合1次：再治療我方出戰角色1點。',
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.char.path !== 'invokation/qiqi' || e.type !== 'normal') return;
        c.heal(1, c.mostHurt());
        if (c.perRound('出戰')) c.heal(1, c.active);
      },
      endPhase(c) { c.damage(1, 'cryo'); c.consume(); },
    },
    '度厄真符': {
      kind: 'combat', usage: 3, element: 'cryo',
      text: '我方角色使用技能後：如果該角色生命值未滿，則治療該角色2點。\n可用次數：3',
      afterSkill(c, e) {
        const ch = e.char;
        if (e.who !== c.me.who || !ch.alive || ch.hp >= ch.maxHp) return;
        c.heal(2, ch);
        c.consume();
      },
    },
  },
});
