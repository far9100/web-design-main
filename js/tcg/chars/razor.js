/* 雷澤（技能說明：art/invokation/razor/skills.js） */
defineCharacter('invokation/razor', {
  skills: [
    { name: '鋼脊', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '利爪與蒼雷', type: 'skill', cost: [['electro', 3]], use(c) { c.damage(3, 'electro'); } },
    { name: '雷牙', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(3, 'electro'); c.addStatus('雷狼'); } },
  ],
  entities: {
    '雷狼': {
      kind: 'status', duration: 2, element: 'electro',
      text: '所附屬角色使用普通攻擊或元素戰技後：造成2點雷元素傷害。\n持續回合：2',
      afterSkill(c, e) { if (e.char === c.char && (e.type === 'normal' || e.type === 'skill')) c.damage(2, 'electro'); },
    },
  },
});
