/* 宵宮（技能說明：art/Invokation/Yoimiya/skills.js） */
defineCharacter('Invokation/Yoimiya', {
  skills: [
    { name: '煙火打揚', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '焰硝庭火舞', type: 'skill', cost: [['pyro', 1]], noEnergy: true, use(c) { c.addStatus('庭火焰硝'); } },
    { name: '琉金雲間草', type: 'burst', cost: [['pyro', 3], ['energy', 3]],
      use(c) { c.damage(3, 'pyro'); c.addCombat('琉金火光'); } },
  ],
  entities: {
    '庭火焰硝': {
      kind: 'status', usage: 3, element: 'pyro',
      text: '所附屬角色普通攻擊傷害+1，造成的物理傷害變為火元素傷害。\n可用次數：3',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('pyro'); },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal') c.consume(); },      // 每次普通攻擊用掉 1 次
    },
    '琉金火光': {
      kind: 'combat', duration: 2, element: 'pyro',
      text: '宵宮以外的我方角色使用技能後：造成1點火元素傷害。\n持續回合：2',
      afterSkill(c, e) { if (e.who === c.me.who && e.char.path !== 'Invokation/Yoimiya') c.damage(1, 'pyro'); },
    },
  },
});
