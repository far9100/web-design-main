/* 黃金王獸（技能說明：art/invokation/golden-wolflord/skills.js）
   黃金侵蝕放在敵方角色身上（屬於對方）：結束階段在後臺時，每有1次可用次數造成1點穿透傷害，然後用掉1次 */
defineCharacter('invokation/golden-wolflord', {
  skills: [
    { name: '王狼直擊', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '獸境轟召', type: 'skill', cost: [['geo', 3]],
      use(c) {
        const target = c.oppActive;
        c.damage(2, 'geo', target);
        c.addStatus('黃金侵蝕', target, { usage: 2 });
        c.summon('獸境犬首');
      } },
    { name: '黃金侵絞', type: 'burst', cost: [['geo', 3], ['energy', 2]],
      use(c) {
        c.damage(3, 'geo');
        c.damageStandby(1);
        for (const ch of c.oppAlive()) c.addStatus('黃金侵蝕', ch);
      } },
  ],
  entities: {
    '黃金侵蝕': {
      /* 天賦異獸侵蝕在場：最多疊加到5次，在出戰角色身上也生效（stack 寫 5，沒有天賦時 onStack 壓回 3） */
      kind: 'status', usage: 1, stack: 5, element: 'geo',
      text: '結束階段：如果所附屬角色位於後臺，則此效果每有1次可用次數，就對所附屬角色造成1點穿透傷害。\n可用次數：1（可疊加，最多疊加到3次）',
      onStack(c) { if (!c.find('異獸侵蝕', c.op) && c.usage > 3) c.usage = 3; },
      endPhase(c) {
        if (c.isActive && !c.find('異獸侵蝕', c.op)) return;
        c.damage(c.usage, 'piercing', c.char);
        c.consume();
      },
    },
    '獸境犬首': {
      kind: 'summon', usage: 2, element: 'geo',
      text: '結束階段：造成1點岩元素傷害，目標角色附屬黃金侵蝕。\n可用次數：2',
      endPhase(c) {
        const target = c.oppActive;
        c.damage(1, 'geo', target);
        c.addStatus('黃金侵蝕', target);
        c.consume();
      },
    },
  },
});
