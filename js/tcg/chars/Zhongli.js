/* 鍾離（技能說明：art/Invokation/Zhongli/skills.js） */
defineCharacter('Invokation/Zhongli', {
  skills: [
    { name: '岩雨', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '地心', type: 'skill', cost: [['geo', 3]], use(c) { c.damage(1, 'geo'); c.summon('岩脊'); } },
    { name: '地心 · 磐礴', type: 'skill', cost: [['geo', 5]],
      use(c) { c.damage(3, 'geo'); c.summon('岩脊'); c.addCombat('玉璋護盾'); } },
    { name: '天星', type: 'burst', cost: [['geo', 3], ['energy', 3]],
      use(c) {
        const target = c.oppActive;
        c.damage(4, 'geo', target);
        c.addStatus('石化', target);
      } },
  ],
  entities: {
    '岩脊': {
      kind: 'summon', usage: 2, element: 'geo',
      text: '結束階段：造成1點岩元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'geo'); c.consume(); },
    },
    '玉璋護盾': {
      kind: 'combat', usage: 2, shield: true, element: 'geo',
      text: '為我方出戰角色提供2點護盾。',
    },
    '石化': {
      kind: 'status', duration: 1, blockSkills: true, element: 'geo',
      text: '角色無法使用技能。（持續到回合結束）',
    },
  },
});
