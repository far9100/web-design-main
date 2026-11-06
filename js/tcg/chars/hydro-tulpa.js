/* 水形幻人（技能說明：art/invokation/hydro-tulpa/skills.js） */
{
/* 元素生命 · 水：角色身上不是只有水元素就改回水元素 */
const keepHydro = c => {
  const ch = c.char;
  if (!ch || !ch.alive || (ch.aura.length === 1 && ch.aura[0] === 'hydro')) return;
  if (ch.aura.length) { ch.aura = ['hydro']; c.touch(); }
  else c.apply('hydro', ch);
};

defineCharacter('invokation/hydro-tulpa', {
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
    /* 天賦匯流附屬的（照雷音權現的元素生命 · 雷）：反應用掉水元素之後再附著回去 */
    '元素生命 · 水': {
      kind: 'status', duration: 2, element: 'hydro',
      text: '角色總是附著水元素，並且免疫水元素傷害。\n持續回合：2',
      onAdd(c) { keepHydro(c); },
      damageReduce(c, d) { if (d.target === c.char && d.element === 'hydro') d.immune(); },
      afterDamage(c, d) { if (d.target === c.char) keepHydro(c); },
      reaction(c, d) { if (d.target === c.char) keepHydro(c); },
    },
    '半幻人': {
      kind: 'summon', usage: 2, multi: true, element: 'hydro',      // 「獨立的」半幻人：每次召喚都是新的一個
      text: '結束階段：造成1點水元素傷害。\n此卡牌被棄置時：治療我方水形幻人2點。\n可用次數：2',
      endPhase(c) { c.damage(1, 'hydro'); c.consume(); },
      onRemove(c) {
        const tulpa = c.chars.find(ch => ch.path === 'invokation/hydro-tulpa' && ch.alive);
        if (tulpa) c.heal(2, tulpa);
      },
    },
  },
});
}
