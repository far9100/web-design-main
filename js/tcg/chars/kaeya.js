/* 凱亞（技能說明：art/invokation/kaeya/skills.js） */
defineCharacter('invokation/kaeya', {
  skills: [
    { name: '儀典劍術', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '霜襲', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(3, 'cryo'); } },
    { name: '凜冽輪舞', type: 'burst', cost: [['cryo', 4], ['energy', 2]],
      use(c) { c.damage(1, 'cryo'); c.addCombat('寒冰之稜'); } },
  ],
  entities: {
    '寒冰之稜': {
      kind: 'combat', usage: 3, element: 'cryo',
      text: '我方切換角色後：造成2點冰元素傷害。\n可用次數：3',
      afterSwitch(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(2, 'cryo');
        c.consume();
      },
    },
  },
});
