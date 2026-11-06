/* 白朮（技能說明：art/invokation/baizhu/skills.js） */
defineCharacter('invokation/baizhu', {
  skills: [
    { name: '金匱針解', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(1, 'dendro'); } },
    { name: '太素診要', type: 'skill', cost: [['dendro', 3]], use(c) { c.damage(1, 'dendro'); c.summon('遊絲徵靈'); } },
    { name: '癒氣全形論', type: 'burst', cost: [['dendro', 4], ['energy', 2]],
      use(c) { c.addCombat('脈攝宣明'); c.addCombat('無郤氣護盾'); } },
  ],
  entities: {
    '遊絲徵靈': {
      kind: 'summon', usage: 1, element: 'dendro',
      text: '結束階段：造成1點草元素傷害，治療我方出戰角色1點。\n可用次數：1',
      endPhase(c) { c.damage(1, 'dendro'); c.heal(1, c.active); c.consume(); },
    },
    '脈攝宣明': {
      kind: 'combat', usage: 2, element: 'dendro',
      text: '行動階段開始時：生成無郤氣護盾。\n可用次數：2',
      actionPhaseStart(c) { c.addCombat('無郤氣護盾'); c.consume(); },
    },
    /* 護盾用完不馬上移除（keep），等這次傷害結算完（afterDamage）再移除：先扣血、再觸發治療 */
    '無郤氣護盾': {
      kind: 'combat', usage: 1, shield: true, keep: true, element: 'dendro',
      text: '提供1點護盾，保護我方出戰角色。\n此效果被移除，或被重複生成時：造成1點草元素傷害，治療我方出戰角色1點。',
      afterDamage(c) { if (c.usage <= 0) c.remove(); },
      onRemove(c) { c.damage(1, 'dendro'); c.heal(1, c.active); },
      onStack(c) { c.damage(1, 'dendro'); c.heal(1, c.active); },
    },
  },
});
