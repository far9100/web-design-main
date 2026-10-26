/* 菲謝爾（技能說明：art/Invokation/Fischl/skills.js） */
defineCharacter('Invokation/Fischl', {
  skills: [
    { name: '罪滅之矢', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '夜巡影翼', type: 'skill', cost: [['electro', 3]], use(c) { c.damage(1, 'electro'); c.summon('奧茲'); } },
    { name: '至夜幻現', type: 'burst', cost: [['electro', 3], ['energy', 3]],
      use(c) { c.damage(4, 'electro'); c.damageStandby(2); } },
  ],
  entities: {
    '奧茲': {
      kind: 'summon', usage: 2, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
    },
  },
});
