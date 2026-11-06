/* 深淵詠者·淵火（技能說明：art/invokation/abyss-lector-fathomless-flames/skills.js）
   火之新生觸發過就記在角色的 vars.reborn：之後這位角色造成的火元素傷害+1（被動技能算） */
defineCharacter('invokation/abyss-lector-fathomless-flames', {
  label: ch => (ch.vars.reborn ? '火元素傷害+1' : null),
  skills: [
    { name: '拯救之焰', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(1, 'pyro'); } },
    { name: '熾烈箴言', type: 'skill', cost: [['pyro', 3]], use(c) { c.damage(3, 'pyro'); } },
    { name: '天隕預兆', type: 'burst', cost: [['pyro', 4], ['energy', 2]],
      use(c) { c.damage(3, 'pyro'); c.summon('黯火爐心'); } },
    { name: '火之新生', type: 'passive',
      battleStart(c) { c.addStatus('火之新生'); },
      damageBonus(c, d) { if (d.by === c.char && d.element === 'pyro' && c.char.vars.reborn) d.add(1); } },
  ],
  entities: {
    '黯火爐心': {
      kind: 'summon', usage: 2, element: 'pyro',
      text: '結束階段：造成1點火元素傷害，對所有敵方後臺角色造成1點穿透傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'pyro'); c.damageStandby(1); c.consume(); },
    },
    '火之新生': {
      kind: 'status', element: 'pyro',
      text: '所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到4點生命值。此效果觸發後，此角色造成的火元素傷害+1。',
      beforeDefeat(c, e) {
        if (e.char !== c.char || e.saved) return;
        e.prevent(4);
        c.char.vars.reborn = true;
        c.remove();
      },
    },
  },
});
