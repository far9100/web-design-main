/* 莫娜（技能說明：art/Invokation/Mona/skills.js） */
defineCharacter('Invokation/Mona', {
  skills: [
    { name: '因果點破', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '水中幻願', type: 'skill', cost: [['hydro', 3]], use(c) { c.damage(1, 'hydro'); c.summon('虛影'); } },
    { name: '星命定軌', type: 'burst', cost: [['hydro', 3], ['energy', 3]],
      use(c) { c.damage(4, 'hydro'); c.addCombat('泡影'); } },
    { name: '虛實流動', type: 'passive',
      cost(c, q) {
        if (q.kind !== 'switch' || q.who !== c.me.who || !c.isActive || c.usedThisRound('虛實流動')) return;
        q.makeFast(() => { c.perRound('虛實流動'); c.banner(); });
      } },
  ],
  entities: {
    '虛影': {
      kind: 'summon', usage: 1, keep: true, element: 'hydro',
      text: '我方出戰角色受到傷害時：抵消1點傷害。\n可用次數：1，耗盡時不棄置此牌。\n結束階段：棄置此牌，造成1點水元素傷害。',
      damageReduce(c, d) {
        if (d.to !== c.me || d.target !== c.active || !(d.value > 0) || !(c.usage > 0)) return;
        d.reduce(1);
        c.consume();
      },
      endPhase(c) {
        c.remove();
        c.damage(1, 'hydro');
      },
    },
    '泡影': {
      kind: 'combat', element: 'hydro',
      text: '我方造成技能傷害時：移除此狀態，使本次傷害加倍。',
      damageBonus(c, d) {
        if (d.from !== c.me || d.to === c.me || !d.by || !d.skillType) return;
        d.mul(2);
        c.remove();
      },
    },
  },
});
