/* 金焰絨翼龍暴君（技能說明：art/invokation/goldflame-qucusaur-tyrant/skills.js） */
defineCharacter('invokation/goldflame-qucusaur-tyrant', {
  skills: [
    { name: '翼斬', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '升騰熾風', type: 'skill', cost: [['pyro', 3]],
      use(c) { c.damage(1, 'pyro'); c.addStatus('飛旋', c.char, { usage: 2 }); } },
    { name: '金焰爆轟', type: 'burst', cost: [['pyro', 3], ['energy', 2]],
      use(c) { c.damage(3, 'pyro'); c.damageStandby(1); c.addStatus('金焰形態'); } },
    { name: '古老者的血脈', type: 'passive',
      actionPhaseStart(c) { if (c.round % 2 === 0) c.addStatus('金焰形態'); } },   // 偶數行動階段開始時
  ],
  entities: {
    '飛旋': {
      kind: 'status', usage: 1, stack: true, reduce: 1, element: 'pyro',
      text: '自身下次受到的傷害-1。\n可用次數：1（可疊加，沒有上限）',
    },
    '金焰形態': {
      kind: 'status', usage: 1, stack: true, element: 'pyro',
      text: '結束階段：如果所附屬角色為出戰角色，則造成1點火元素傷害，對所有敵方後臺角色造成1點穿透傷害。\n可用次數：1（可疊加，沒有上限）',
      endPhase(c) {
        if (!c.isActive) return;
        c.damage(1, 'pyro');
        c.damageStandby(1);
        c.consume();
      },
    },
  },
});
