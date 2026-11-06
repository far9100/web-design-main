/* 賽諾（技能說明：art/invokation/cyno/skills.js）
   「憑依」級數記在啟途誓使的 vars.level；技能照原文的順序，先造成傷害再加級數 */
{
  const raise = (c, n) => {
    const pact = c.status('啟途誓使');
    if (!pact) return;
    pact.vars.level += n;
    c.touch(pact);
  };

  defineCharacter('invokation/cyno', {
    skills: [
      { name: '七聖槍術', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '秘儀 · 律淵渡魂', type: 'skill', cost: [['electro', 3]],
        use(c) { c.damage(3, 'electro'); raise(c, 1); } },
      { name: '聖儀 · 煟煌隨狼行', type: 'burst', cost: [['electro', 4], ['energy', 2]],
        use(c) { c.damage(4, 'electro'); raise(c, 2); } },
      { name: '行度誓懲', type: 'passive', battleStart(c) { c.addStatus('啟途誓使'); } },
    ],
    entities: {
      '啟途誓使': {
        kind: 'status', element: 'electro', vars: { level: 0 },
        text: '結束階段：累積1級「憑依」。如果「憑依」級數至少為8，則「憑依」級數-6。\n根據「憑依」級數，提供效果：\n大於等於2級：物理傷害轉化為雷元素傷害；\n大於等於4級：造成的傷害+2。',
        label: e => `憑依 ${e.vars.level}`,
        endPhase(c) {
          c.vars.level += 1;
          if (c.vars.level >= 8) c.vars.level -= 6;
          c.touch();
        },
        damageElement(c, d) { if (d.by === c.char && d.element === 'physical' && c.vars.level >= 2) d.setElement('electro'); },
        damageBonus(c, d) { if (d.by === c.char && c.vars.level >= 4) d.add(2); },
      },
    },
  });
}
