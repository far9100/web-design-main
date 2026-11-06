/* 迪盧克（技能說明：art/invokation/diluc/skills.js） */
defineCharacter('invokation/diluc', {
  skills: [
    { name: '淬煉之劍', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '逆焰之刃', type: 'skill', cost: [['pyro', 3]],
      use(c) { c.damage(c.countRound('逆焰之刃') === 3 ? 5 : 3, 'pyro'); } },       // 每回合第三次使用時傷害+2
    { name: '黎明', type: 'burst', cost: [['pyro', 4], ['energy', 3]],
      use(c) { c.damage(8, 'pyro'); c.addStatus('火元素附魔'); } },
  ],
  entities: {
    '火元素附魔': {
      kind: 'status', duration: 2, element: 'pyro',
      text: '所附屬角色造成的物理傷害，變為火元素傷害。\n持續回合：2',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('pyro'); },
    },
  },
});
