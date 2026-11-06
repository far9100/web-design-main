/* 蝕滅的源焰之主（技能說明：art/invokation/lord-of-eroded-primal-fire/skills.js）
   被動「我方每捨棄6張卡牌」的計數記在角色的 vars.discards（手牌、牌庫頂的捨棄都算） */
defineCharacter('invokation/lord-of-eroded-primal-fire', {
  label: ch => `捨棄 ${ch.vars.discards || 0}/6`,
  skills: [
    { name: '虛界玄爪', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '蝕滅火羽', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); c.mill(1); } },
    { name: '斫劫源焰', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) {
        c.damage(1, 'pyro');
        c.damageStandby(1);
        c.mill(3, c.me);
        c.mill(3, c.op);
        c.addStatus('忿恨');
      } },
    { name: '忿恨', type: 'passive',
      discarded(c, e) {
        if (e.who !== c.me.who) return;
        const ch = c.char;
        ch.vars.discards = (ch.vars.discards || 0) + 1;
        if (ch.vars.discards < 6) return;
        ch.vars.discards -= 6;
        c.addStatus('忿恨');
      } },
  ],
  entities: {
    '忿恨': {
      kind: 'status', usage: 1, stack: true, element: 'pyro',
      text: '每層使所附屬角色造成的傷害和「元素爆發」造成的穿透傷害+1。（可疊加，沒有上限）',
      damageBonus(c, d) { if (d.by === c.char) d.add(c.usage); },
      piercingBonus(c, d) { if (d.by === c.char && d.skillType === 'burst') d.addPiercing(c.usage); },
    },
  },
});
