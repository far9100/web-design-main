/* 鐵甲熔火帝皇（技能說明：art/invokation/emperor-of-fire-and-iron/skills.js）
   帝王甲冑在 wiki 的 kind 是空的（不是 passive），這裡還是寫成被動技能 */
{
  const layers = c => { const shell = c.status('重甲蟹殼'); return shell ? shell.usage : 0; };

  defineCharacter('invokation/emperor-of-fire-and-iron', {
    skills: [
      { name: '重鉗碎擊', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '烈焰燃綻', type: 'skill', cost: [['pyro', 3]],
        use(c) {
          c.damage(layers(c) >= 7 ? 2 : 1, 'pyro');
          c.addStatus('重甲蟹殼', c.char, { usage: 2 });
        } },
      { name: '戰陣爆轟', type: 'burst', cost: [['pyro', 3], ['energy', 2]], use(c) { c.prepare('熾烈轟破'); } },
      { name: '帝王甲冑', type: 'passive',
        battleStart(c) { c.addStatus('重甲蟹殼', c.char, { usage: 5 }); },
        /* 我方執行任意行動後：重甲蟹殼以外的護盾狀態、護盾出戰狀態全部移除，每移除1個附屬2層重甲蟹殼 */
        afterAction(c, e) {
          if (e.who !== c.me.who) return;
          const crab = c.def('重甲蟹殼');
          const shields = [...c.alive().flatMap(ch => ch.statuses), ...c.me.combat].filter(x => x.def.shield && x.def !== crab);
          for (const x of shields) c.remove(x);
          if (shields.length) c.addStatus('重甲蟹殼', c.char, { usage: 2 * shields.length });
        } },
      { name: '熾烈轟破', type: 'burst', prepared: true,      // 需準備1個行動輪
        use(c) {
          c.damage(1 + Math.floor(layers(c) / 2), 'pyro');   // 每2層重甲蟹殼，火元素傷害+1
          c.damageStandby(2);
        } },
    ],
    entities: {
      '重甲蟹殼': {
        kind: 'status', usage: 1, stack: true, shield: true, element: 'pyro',
        text: '每層提供1點護盾，保護所附屬角色。',
      },
    },
  });
}
