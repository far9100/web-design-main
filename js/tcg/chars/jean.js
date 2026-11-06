/* 琴（技能說明：art/invokation/jean/skills.js） */
defineCharacter('invokation/jean', {
  skills: [
    { name: '西風劍術', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '風壓劍', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        c.damage(3, 'anemo');
        if (c.oppActive && c.oppActive.alive) c.switchOpp('next');   // 出戰角色被擊倒的話由對方自己選
      } },
    { name: '蒲公英之風', type: 'burst', cost: [['anemo', 4], ['energy', 2]],
      use(c) { c.healAll(2); c.summon('蒲公英領域'); } },
  ],
  entities: {
    '蒲公英領域': {
      kind: 'summon', usage: 3, element: 'anemo',
      text: '結束階段：造成1點風元素傷害，治療我方出戰角色1點。\n可用次數：3',
      endPhase(c) { c.damage(1, 'anemo'); c.heal(1, c.active); c.consume(); },
    },
  },
});
