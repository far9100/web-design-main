/* 水形幻人（技能說明：art/Invokation/Hydro_Tulpa/skills.js） */
defineCharacter('Invokation/Hydro_Tulpa', {
  skills: [
    { name: '湧浪', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '汛波', type: 'skill', cost: [['hydro', 3]],
      use(c) {
        c.damage(2, 'hydro');
        c.triggerEntity(c.random(c.summons().filter(s => typeof s.def.endPhase === 'function')), 'endPhase');
        if (c.char.hp >= 2) c.damage(1, 'piercing', c.char);
      } },
    { name: '洪嘯', type: 'burst', cost: [['hydro', 3], ['energy', 3]],
      use(c) {
        c.damage(4, 'hydro');
        for (const s of [...c.summons()]) c.triggerEntity(s, 'endPhase');
      } },
    { name: '分流', type: 'passive',
      entityRemoved(c, e) {
        if (e.who !== c.me.who || e.kind !== 'summon' || e.entity.name === '半幻人') return;
        if (c.char.hp < 3 || !c.perRound('分流')) return;
        c.banner();
        c.damage(2, 'piercing', c.char);
        c.summon('半幻人');
      } },
  ],
  entities: {
    '半幻人': {
      kind: 'summon', usage: 2, multi: true, element: 'hydro',      // 「獨立的」半幻人：每次召喚都是新的一個
      text: '結束階段：造成1點水元素傷害。\n此卡牌被棄置時：治療我方水形幻人2點。\n可用次數：2',
      endPhase(c) { c.damage(1, 'hydro'); c.consume(); },
      onRemove(c) {
        const tulpa = c.chars.find(ch => ch.path === 'Invokation/Hydro_Tulpa' && ch.alive);
        if (tulpa) c.heal(2, tulpa);
      },
    },
  },
});
