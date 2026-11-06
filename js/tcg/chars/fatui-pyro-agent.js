/* 愚人眾·火之債務處理人（技能說明：art/invokation/fatui-pyro-agent/skills.js） */
defineCharacter('invokation/fatui-pyro-agent', {
  skills: [
    { name: '突刺', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '伺機而動', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(1, 'pyro'); c.addStatus('潛行', c.char, c.status('悉數討回') ? { usage: 3 } : undefined); } },   // 天賦：初始可用次數+1
    { name: '焚毀之鋒', type: 'burst', cost: [['pyro', 3], ['energy', 2]], use(c) { c.damage(5, 'pyro'); } },
    { name: '潛行大師', type: 'passive', battleStart(c) { c.addStatus('潛行'); } },
  ],
  entities: {
    /* 受到的傷害-1 是紫盾（reduce）；造成的傷害+1 也用掉 1 次 */
    '潛行': {
      kind: 'status', usage: 2, reduce: 1, element: 'pyro',
      text: '所附屬角色受到的傷害-1，造成的傷害+1。\n可用次數：2',
      damageBonus(c, d) {
        if (d.by !== c.char || d.to === c.me) return;
        d.add(1);
        c.consume();
      },
    },
  },
});
