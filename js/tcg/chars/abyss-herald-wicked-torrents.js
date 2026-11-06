/* 深淵使徒·激流（技能說明：art/invokation/abyss-herald-wicked-torrents/skills.js）
   水之新生觸發後記在角色的 vars.reborn：之後物理傷害變為水元素傷害、水元素傷害+1（寫在被動技能上） */
defineCharacter('invokation/abyss-herald-wicked-torrents', {
  label: ch => (ch.vars.reborn ? '水之新生：已觸發' : null),
  skills: [
    { name: '波刃鋒斬', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '洄渦鋒刃', type: 'skill', cost: [['hydro', 3]], use(c) { c.damage(1, 'hydro'); c.prepare('漣鋒旋刃'); } },
    { name: '激流強震', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(3, 'hydro'); c.addOppCombat('暗流的詛咒'); } },
    { name: '水之新生', type: 'passive',
      battleStart(c) { c.addStatus('水之新生'); },
      damageElement(c, d) { if (c.char.vars.reborn && d.by === c.char && d.element === 'physical') d.setElement('hydro'); },
      damageBonus(c, d) { if (c.char.vars.reborn && d.by === c.char && d.element === 'hydro') d.add(1); } },
    { name: '漣鋒旋刃', type: 'skill', prepared: true, use(c) { c.damage(1, 'hydro'); } },
  ],
  entities: {
    '暗流的詛咒': {
      kind: 'combat', usage: 2, element: 'hydro',
      text: '所在陣營的角色使用元素戰技或元素爆發時：需要多花費1個元素骰。\n可用次數：2',
      cost(c, q) { if (q.kind === 'skill' && q.who === c.me.who && (q.type === 'skill' || q.type === 'burst')) q.raise(1); },
      /* 真的用了（付了多的骰子）才用掉次數；準備技能放出來的不用付骰子，也不會到這裡 */
      beforeSkill(c, e) { if (e.who === c.me.who && (e.type === 'skill' || e.type === 'burst')) c.consume(); },
    },
    '水之新生': {
      kind: 'status', element: 'hydro',
      text: '所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到4點生命值。此效果觸發後，角色造成的物理傷害變為水元素傷害，且水元素傷害+1。',
      beforeDefeat(c, e) {
        if (e.char !== c.char || e.saved) return;
        e.prevent(4);
        c.char.vars.reborn = true;
        c.remove();
      },
    },
  },
});
