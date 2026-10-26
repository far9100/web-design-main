/* 班尼特（技能說明：art/Invokation/Bennett/skills.js） */
defineCharacter('Invokation/Bennett', {
  skills: [
    { name: '好運劍', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '熱情超載', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); } },
    { name: '美妙旅程', type: 'burst', cost: [['pyro', 4], ['energy', 2]],
      use(c) { c.damage(2, 'pyro'); c.addCombat('鼓舞領域'); } },
  ],
  entities: {
    '鼓舞領域': {
      kind: 'combat', duration: 2, element: 'pyro',
      text: '我方角色使用技能時：如果該角色生命值至少爲7，則使此傷害額外+2；技能結算後，如果該角色生命值不多於6，則治愈該角色2點。\n持續回合：2',
      damageBonus(c, d) { if (d.from === c.me && d.by && d.skillType && d.by.hp >= 7) d.add(2); },
      beforeSkill(c) { c.vars.armed = true; },          // 技能開始前就在場上才算（生成它的元素爆發不治療）
      afterSkill(c, e) {
        if (e.who === c.me.who && c.vars.armed && e.char.alive && e.char.hp <= 6) c.heal(2, e.char);
      },
    },
  },
});
