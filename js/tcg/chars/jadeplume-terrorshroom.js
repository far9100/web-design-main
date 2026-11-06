/* 翠翎恐蕈（技能說明：art/invokation/jadeplume-terrorshroom/skills.js）
   活化激能的層數記在 usage（keep：0 層也留著）；上限 3 層，裝備天賦「孢子增殖」時 4 層（js/tcg/equip/talents-3.js） */
{
  const sporeMax = ch => (ch.equips.some(e => e.name === '孢子增殖') ? 4 : 3);

  defineCharacter('invokation/jadeplume-terrorshroom', {
    skills: [
      { name: '菌王舞步', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '不穩定孢子雲', type: 'skill', cost: [['dendro', 3]], use(c) { c.damage(3, 'dendro'); } },
      { name: '尾羽豪放', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) {
          const energy = c.status('活化激能');
          const n = energy ? energy.usage : 0;                 // 消耗所有層數，每層傷害+1
          if (n) c.consume(n, energy);
          c.damage(4 + n, 'dendro');
        } },
      { name: '活化激能', type: 'passive', battleStart(c) { c.addStatus('活化激能'); } },
    ],
    entities: {
      '活化激能': {
        kind: 'status', usage: 0, stack: 3, keep: true, element: 'dendro',
        text: '本角色造成或受到元素傷害後：累積1層「活化激能」。（最多累積3層）\n結束階段：如果「活化激能」層數已達到上限，就將其重置。同時，角色失去所有充能。',
        afterDamage(c, d) {
          if (d.element === 'physical' || d.element === 'piercing') return;
          if ((d.by === c.char || d.target === c.char) && c.usage < sporeMax(c.char)) c.usage += 1;
        },
        endPhase(c) {
          if (c.usage < sporeMax(c.char)) return;
          c.usage = 0;
          c.loseEnergy(c.char.energy);
        },
      },
    },
  });
}
