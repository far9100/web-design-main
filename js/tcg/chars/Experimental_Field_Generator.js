/* 實驗性場力發生裝置（技能說明：art/Invokation/Experimental_Field_Generator/skills.js）
   迴避：本回合結束階段不受到振盪衝擊的傷害。
   低重力背景、振盪衝擊都是「雙方」：所有角色都算 */
defineCharacter('Invokation/Experimental_Field_Generator', {
  skills: [
    { name: '重力應用程式 · 砸擊', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '重力應用程式 · 點狀抵消', type: 'skill', cost: [['geo', 3]],
      use(c) { c.damage(2, 'geo'); c.addCombat('高效切換', { usage: 2 }); } },
    { name: '重力應用程式 · 削減場域', type: 'burst', cost: [['geo', 3], ['energy', 2]],
      use(c) {
        c.damage(3, 'geo');
        c.addCombat('低重力背景');
        c.addCombat('振盪衝擊');
        for (const ch of c.standby()) c.addStatus('削減場域', ch);
      } },
  ],
  entities: {
    '高效切換': {
      kind: 'combat', usage: 1, stack: true, element: 'geo',
      text: '我方下次執行「切換角色」行動時：少花費1個元素骰。（可疊加，沒有上限）',
      cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.reduce(1, () => c.consume()); },
    },
    '低重力背景': {
      kind: 'combat', duration: 2, element: 'geo',
      text: '雙方角色使用技能後：該角色附屬迴避並切換至下一名角色。\n持續回合：2',
      afterSkill(c, e) {
        if (e.skill.scope === 'Invokation/Experimental_Field_Generator' && e.type === 'burst') return;
        const ch = e.char;
        if (!ch || !ch.alive) return;
        c.addStatus('迴避', ch);
        if (ch.owner.active === ch.index) c.switchNext(ch.owner);
      },
    },
    '振盪衝擊': {
      kind: 'combat', duration: 2, element: 'geo',
      text: '結束階段：對所有未附屬迴避的角色造成1點穿透傷害。\n持續回合：2',
      endPhase(c) {
        for (const ch of [...c.alive(c.me), ...c.alive(c.op)]) if (!c.status('迴避', ch)) c.damage(1, 'piercing', ch);
      },
    },
    '迴避': {
      kind: 'status', duration: 1, element: 'geo',
      text: '振盪衝擊不會對所附屬角色造成傷害。（持續到回合結束）',
    },
    /* 爆發的「本回合中我方所有後臺角色下次普通攻擊少花費1個無色元素」 */
    '削減場域': {
      kind: 'status', usage: 1, duration: 1, element: 'geo',
      text: '本回合中，所附屬角色下次「普通攻擊」少花費1個無色元素。',
      cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'normal') q.reduce(1, () => c.consume()); },
    },
  },
});
