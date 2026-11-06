/* 重雲（技能說明：art/invokation/chongyun/skills.js） */
defineCharacter('invokation/chongyun', {
  skills: [
    { name: '滅邪四式', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '重華疊霜', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(3, 'cryo'); c.addCombat('重華疊霜領域'); } },
    { name: '雲開星落', type: 'burst', cost: [['cryo', 3], ['energy', 3]], use(c) { c.damage(7, 'cryo'); } },
  ],
  entities: {
    '重華疊霜領域': {
      kind: 'combat', duration: 2, element: 'cryo',
      text: '我方單手劍、雙手劍或長柄武器角色造成的物理傷害變為冰元素傷害。\n持續回合：2',
      damageElement(c, d) {
        if (d.by && d.from === c.me && d.element === 'physical' && ['單手劍', '雙手劍', '長柄武器'].includes(d.by.weapon)) d.setElement('cryo');
      },
    },
  },
});
