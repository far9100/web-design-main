/* 林尼（技能說明：art/Invokation/Lyney/skills.js） */
defineCharacter('Invokation/Lyney', {
  skills: [
    { name: '迫牌易位式', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '隱具魔術箭', type: 'normal', cost: [['pyro', 3]],
      use(c) {
        c.damage(2, 'pyro');
        c.summon('怪笑貓貓帽');
        c.addStatus('隱具餘數');
        if (c.char.hp >= 6) c.damage(1, 'piercing', c.char);
      } },
    { name: '眩惑光戲法', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); } },
    { name: '大魔術 · 靈跡巡遊', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) { c.damage(3, 'pyro'); c.summon('怪笑貓貓帽'); c.addStatus('隱具餘數'); } },
  ],
  entities: {
    '隱具餘數': {
      kind: 'status', usage: 1, stack: 3,
      text: '隱具餘數最多可以疊加到3層。\n角色使用眩惑光戲法時：每層隱具餘數使傷害+1。技能結算後，耗盡隱具餘數，每層治療角色1點。',
      damageBonus(c, d) { if (d.by === c.char && d.skill && d.skill.name === '眩惑光戲法') d.add(c.usage); },
      afterSkill(c, e) {
        if (e.char !== c.char || e.skill.name !== '眩惑光戲法') return;
        const layers = c.usage;
        c.remove();
        c.heal(layers, c.char);
      },
    },
    '怪笑貓貓帽': {
      kind: 'summon', usage: 1, stack: 2, element: 'pyro',
      text: '結束階段：造成1點火元素傷害。\n可用次數：1（可疊加，最多疊加到2次）',
      endPhase(c) { c.damage(1, 'pyro'); c.consume(); },
    },
  },
});
