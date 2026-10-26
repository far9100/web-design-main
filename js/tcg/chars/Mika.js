/* 米卡（技能說明：art/Invokation/Mika/skills.js） */
defineCharacter('Invokation/Mika', {
  skills: [
    { name: '西風槍術 · 鏑傳', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '星霜的流旋', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(2, 'cryo'); c.addCombat('靈風'); } },
    { name: '蒼翎的頌願', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.healAll(1); c.addCombat('鷹翎心得'); c.addCombat('鷹翎祝念'); } },
    { name: '速射牽制', type: 'passive',
      afterSkill(c, e) { if (e.char === c.char && c.perRound('速射牽制', 2)) c.addCombat('速射牽制'); } },
  ],
  entities: {
    '靈風': {
      kind: 'combat', usage: 1, element: 'cryo',
      text: '我方角色「普通攻擊」後：該角色本回合下次「普通攻擊」少花費2個無色元素。\n可用次數：1',
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.type !== 'normal') return;
        c.addStatus('靈風（下次普通攻擊）', e.char);
        c.consume();
      },
    },
    /* 靈風給的效果：那位角色本回合下次普通攻擊少花費2個（畫面上技能鈕會顯示實際費用） */
    '靈風（下次普通攻擊）': {
      kind: 'status', duration: 1, hidden: true,
      text: '本回合下次「普通攻擊」少花費2個無色元素。',
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char && q.type === 'normal') q.reduce(2, () => c.remove());
      },
    },
    '鷹翎心得': {
      kind: 'combat', usage: 2, element: 'cryo',
      text: '我方角色「普通攻擊」少花費1個元素骰。\n可用次數：2',
      cost(c, q) {
        if (q.kind === 'skill' && q.who === c.me.who && q.type === 'normal') q.reduce(1, () => c.consume());
      },
    },
    '鷹翎祝念': {
      kind: 'combat', usage: 2, element: 'cryo',
      text: '我方角色「普通攻擊」後治療自身1點。\n可用次數：2',
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.type !== 'normal') return;
        c.heal(1, e.char);
        c.consume();
      },
    },
    /* 速射牽制（被動）給的效果；再生成一次是重新整理（不疊加） */
    '速射牽制': {
      kind: 'combat', usage: 1,
      text: '下次我方造成的物理傷害+1。',
      damageBonus(c, d) {
        if (d.from === c.me && d.to === c.op && d.element === 'physical') {
          d.add(1);
          c.consume();
        }
      },
    },
  },
});
