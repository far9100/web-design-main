/* 迪奧娜（技能說明：art/invokation/diona/skills.js） */
defineCharacter('invokation/diona', {
  skills: [
    { name: '獵人射術', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '貓爪凍凍', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(2, 'cryo'); c.addCombat('貓爪護盾', c.status('貓爪冰搖') ? { usage: 2 } : undefined); } },   // 天賦：護盾值+1
    { name: '最烈特調', type: 'burst', cost: [['cryo', 3], ['energy', 3]],
      use(c) { c.damage(1, 'cryo'); c.heal(2, c.char); c.summon('酒霧領域'); } },
  ],
  entities: {
    '貓爪護盾': {
      kind: 'combat', usage: 1, shield: true, element: 'cryo',
      text: '為我方出戰角色提供1點護盾。',
    },
    '酒霧領域': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害，治療我方出戰角色2點。\n可用次數：2',
      endPhase(c) { c.damage(1, 'cryo'); c.heal(2, c.active); c.consume(); },
    },
  },
});
