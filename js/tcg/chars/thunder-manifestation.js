/* 雷音權現（技能說明：art/invokation/thunder-manifestation/skills.js） */
{
  const PATH = 'invokation/thunder-manifestation';
  /* 附屬有雷鳴探知的敵方角色；沒有的話是敵方出戰角色 */
  const markedFoe = c => c.oppAlive().find(ch => c.status('雷鳴探知', ch)) || c.oppActive;
  /* 元素生命 · 雷：反應用掉雷元素之後再附著回去 */
  const keepElectro = c => {
    const ch = c.char;
    if (!ch || !ch.alive || (ch.aura.length === 1 && ch.aura[0] === 'electro')) return;
    if (ch.aura.length) { ch.aura = ['electro']; c.touch(); }
    else c.apply('electro', ch);
  };

  defineCharacter(PATH, {
    skills: [
      { name: '轟霆翼斬', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(1, 'electro'); } },
      { name: '雷牆傾軋', type: 'skill', cost: [['electro', 3]], use(c) { c.damage(3, 'electro', markedFoe(c)); } },
      { name: '轟雷禁錮', type: 'burst', cost: [['electro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'electro'); c.summon('轟雷禁錮'); } },
      { name: '雷霆探知', type: 'passive', battleStart(c) { c.addOppCombat('雷霆探針'); } },
      { name: '元素沉積 · 雷', type: 'passive', battleStart(c) { c.addStatus('元素生命 · 雷'); } },
    ],
    entities: {
      '轟雷禁錮': {
        kind: 'summon', usage: 1, element: 'electro',
        text: '結束階段：對附屬有雷鳴探知的敵方角色造成造成3點雷元素傷害。（如果敵方不存在符合條件角色，則改為對出戰角色造成傷害）\n可用次數：1',
        endPhase(c) { c.damage(3, 'electro', markedFoe(c)); c.consume(); },
      },
      /* 放在敵方場上：c.me 是敵方 */
      '雷霆探針': {
        kind: 'combat', element: 'electro',
        text: '所在陣營角色使用技能後：對所在陣營出戰角色附屬雷鳴探知。（每回合1次）',
        afterSkill(c, e) {
          if (e.who !== c.me.who || !c.active || !c.perRound('探知')) return;
          for (const ch of c.alive()) {                          // 同一方場上最多存在一個
            const old = c.status('雷鳴探知', ch);
            if (old && ch !== c.active) c.remove(old);
          }
          c.addStatus('雷鳴探知', c.active);
        },
      },
      '雷鳴探知': {
        kind: 'status', element: 'electro',
        text: '所附屬角色受到雷音權現及其召喚物造成的傷害時：移除此狀態，使此傷害+1。\n（同一方場上最多存在一個此狀態。雷音權現的部分技能，會以附屬角色為目標。）',
        damageBonus(c, d) {
          const src = d.source;
          if (d.target !== c.char || !src) return;
          if (src.path !== PATH && !(src.kind === 'summon' && src.def.scope === PATH)) return;
          d.add(1);
          c.remove();
        },
      },
      '元素生命 · 雷': {
        kind: 'status', element: 'electro',
        text: '角色總是附著雷元素，并且免疫雷元素傷害。',
        onAdd(c) { keepElectro(c); },
        damageReduce(c, d) { if (d.target === c.char && d.element === 'electro') d.immune(); },
        afterDamage(c, d) { if (d.target === c.char) keepElectro(c); },
        reaction(c, d) { if (d.target === c.char) keepElectro(c); },
      },
    },
  });
}
