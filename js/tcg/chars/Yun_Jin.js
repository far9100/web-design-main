/* 雲堇（技能說明：art/Invokation/Yun_Jin/skills.js）
   引擎沒有「調和」，所以長槍開相只看本回合我方有沒有捨棄過牌 */
defineCharacter('Invokation/Yun_Jin', {
  skills: [
    { name: '拂雲出手', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '旋雲開相', type: 'skill', cost: [['geo', 3]],
      use(c) { c.addCombat('飛雲旗陣'); c.addStatus('旋雲護盾'); c.prepare('長槍開相'); } },
    { name: '破嶂見旌儀', type: 'burst', cost: [['geo', 3], ['energy', 2]],
      use(c) { c.damage(2, 'geo'); c.addCombat('飛雲旗陣', { usage: 3 }); } },
    { name: '長槍開相', type: 'skill', prepared: true,
      use(c) { c.damage(c.vars.discardRound === c.round ? 3 : 2, 'geo'); } },
    /* 不是 wiki 的技能：記錄本回合我方捨棄過牌（prepared: true 讓畫面和檢查不把它當成技能） */
    { name: '捨棄紀錄', type: 'passive', prepared: true,
      discarded(c, e) { if (e.who === c.me.who) c.char.vars.discardRound = c.round; } },
  ],
  entities: {
    '飛雲旗陣': {
      kind: 'combat', usage: 1, stack: 4, element: 'geo',
      text: '我方角色進行普通攻擊時：如果我方手牌數量不多於1，則此技能少花費1個元素骰。\n可用次數：1（可疊加，最多疊加到4次）',
      cost(c, q) {
        if (q.kind === 'skill' && q.who === c.me.who && q.type === 'normal' && c.hand.length <= 1) q.reduce(1, () => c.consume());
      },
    },
    '旋雲護盾': {
      kind: 'status', usage: 2, shield: true, duringPrepare: true, element: 'geo',
      text: '準備技能期間：提供2點護盾，保護所附屬的角色。',
    },
  },
});
