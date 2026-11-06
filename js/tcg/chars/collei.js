/* 柯萊（技能說明：art/invokation/collei/skills.js） */
defineCharacter('invokation/collei', {
  skills: [
    { name: '祈頌射藝', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '拂花偈葉', type: 'skill', cost: [['dendro', 3]], use(c) { c.damage(3, 'dendro'); } },
    { name: '貓貓秘寶', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'dendro'); c.summon('柯里安巴'); } },
  ],
  entities: {
    '柯里安巴': {
      kind: 'summon', usage: 2, element: 'dendro',
      text: '結束階段：造成2點草元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(2, 'dendro'); c.consume(); },
    },
  },
});
