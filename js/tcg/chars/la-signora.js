/* 「女士」（技能說明：art/invokation/la-signora/skills.js）
   一開始是冰封的熾炎魔女（前三個技能）；冰封的熾炎魔女被移除後永久轉換為焚盡的熾炎魔女（火元素、後三個技能）：
   角色的 vars.burned 記是否已經轉換，技能用 available 切換 */
{
  const burned = c => Boolean(c.char.vars.burned);
  const burn = (c, ch) => {
    if (!ch.alive || ch.vars.burned) return;
    ch.vars.burned = true;
    ch.element = 'pyro';
    c.addStatus('焚盡的熾炎魔女', ch);
  };

  defineCharacter('invokation/la-signora', {
    skills: [
      { name: '霜鋒霰舞', type: 'normal', cost: [['cryo', 1], ['same', 2]], available: c => !burned(c),
        use(c) { c.damage(1, 'cryo'); } },
      { name: '凜冽之刺', type: 'skill', cost: [['cryo', 3]], available: c => !burned(c),
        use(c) {
          const d = c.damage(2, 'cryo');
          if (d) c.addStatus('嚴寒', d.target);
        } },
      { name: '紅蓮冰繭', type: 'burst', cost: [['cryo', 3], ['energy', 2]], available: c => !burned(c),
        use(c) {
          c.damage(4, 'cryo');
          c.heal(2, c.char);
          const sealed = c.status('冰封的熾炎魔女');
          if (sealed) c.remove(sealed);                        // 移除時就會轉換
          burn(c, c.char);
        } },
      { name: '紅蓮之蛾', type: 'normal', cost: [['pyro', 1], ['same', 2]], available: burned,
        use(c) { c.damage(1, 'pyro'); } },
      { name: '燼滅之鞭', type: 'skill', cost: [['pyro', 3]], available: burned,
        use(c) {
          const d = c.damage(2, 'pyro');
          if (d) c.addStatus('熾熱', d.target);
        } },
      { name: '燃焰旋織', type: 'burst', cost: [['pyro', 3], ['energy', 2]], available: burned,
        use(c) { c.damage(6, 'pyro'); } },
      { name: '邪眼之威', type: 'passive',
        battleStart(c) { c.banner(); c.addStatus('冰封的熾炎魔女'); } },
    ],
    entities: {
      '冰封的熾炎魔女': {
        kind: 'status', element: 'cryo',
        text: '行動階段開始時：如果所附屬角色生命值不多於4，則移除此效果。\n所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到1點生命值。\n此效果被移除時：所附屬角色轉換為「焚盡的熾炎魔女」型態。',
        actionPhaseStart(c) { if (c.char.hp <= 4) c.remove(); },
        beforeDefeat(c, e) {
          if (e.char !== c.char || e.saved) return;
          e.prevent(1);
          c.remove();
        },
        onRemove(c) { burn(c, c.char); },
      },
      '焚盡的熾炎魔女': {
        kind: 'status', element: 'pyro',
        text: '「女士」可以永久地轉換為「焚盡的熾炎魔女」形態。\n轉換後，「女士」的元素類型會從冰元素轉換為火元素。\n轉換後，此角色可以使用「焚盡的熾炎魔女」的技能，但是不再能使用「女士」原本的技能。',
      },
      /* 嚴寒、熾熱：附屬在敵方角色身上（屬於敵方；c.char 是所附屬的角色），兩個不會同時存在 */
      '嚴寒': {
        kind: 'status', usage: 1, element: 'cryo',
        text: '結束階段：對附屬角色造成1點冰元素傷害。\n可用次數：1\n所附屬角色被附屬熾熱時，移除此效果。',
        onAdd(c) {
          const hot = c.status('熾熱');
          if (hot) c.remove(hot);
        },
        endPhase(c) { c.damage(1, 'cryo', c.char); c.consume(); },
      },
      '熾熱': {
        kind: 'status', usage: 1, element: 'pyro',
        text: '結束階段：對所附屬角色造成1點火元素傷害。\n可用次數：1\n所附屬角色被附屬嚴寒時，移除此效果。',
        onAdd(c) {
          const cold = c.status('嚴寒');
          if (cold) c.remove(cold);
        },
        endPhase(c) { c.damage(1, 'pyro', c.char); c.consume(); },
      },
    },
  });
}
