/* 琳妮特（技能說明：art/invokation/lynette/skills.js） */
defineCharacter('invokation/lynette', {
  skills: [
    { name: '迅捷禮刺劍', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '謎影障身法', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        c.damage(3, 'anemo');
        /* 本回合第一次使用此技能、且自身生命值不多於8：治療自身2點，但是附屬攻襲餘威 */
        if (c.countRound('謎影障身法') === 1 && c.char.hp <= 8) {
          c.heal(2);
          c.addStatus('攻襲餘威');
        }
      } },
    { name: '魔術 · 運變驚奇', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(2, 'anemo'); c.summon('驚奇貓貓盒'); } },
  ],
  entities: {
    '攻襲餘威': {
      kind: 'status', duration: 1, element: 'anemo',
      text: '結束階段：如果角色生命值至少為6，則受到2點穿透傷害。\n持續回合：1',
      endPhase(c) { if (c.char.hp >= 6) c.damage(2, 'piercing', c.char); },
    },
    '驚奇貓貓盒': {
      kind: 'summon', usage: 2, element: 'anemo',
      text: '結束階段：造成1點風元素傷害。\n可用次數：2\n我方出戰角色受到傷害時：抵消1點傷害。（每回合1次）\n我方角色受到冰/水/火/雷傷害時：轉換此牌的元素類型，改為造成所受到的元素類型的傷害。（離場前僅限一次）',
      label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
      endPhase(c) { c.damage(1, c.vars.element || 'anemo'); c.consume(); },
      damageReduce(c, d) {
        if (d.to === c.me && d.target === c.active && d.value > 0 && c.perRound('抵消')) d.reduce(1);
      },
      afterDamage(c, d) {
        if (c.vars.element || d.to !== c.me || !['cryo', 'hydro', 'pyro', 'electro'].includes(d.element)) return;
        c.vars.element = d.element;                      // 只轉換一次
        c.touch();
      },
    },
  },
});
