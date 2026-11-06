/* 刻晴（技能說明：art/invokation/keqing/skills.js） */
{
  const KEQING = 'invokation/keqing';
  const keqingOf = c => c.alive().find(ch => ch.path === KEQING && !ch.statuses.some(e => e.def.blockSkills)) || null;


  defineCharacter(KEQING, {
    skills: [
      { name: '雲來劍法', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '星斗歸位', type: 'skill', cost: [['electro', 3]],
        use(c) {
          c.damage(3, 'electro');
          if (c.info.stiletto) { c.addStatus('雷元素附魔'); return; }      // 雷楔打出的這次：附魔，不再生成雷楔
          const card = c.hand.find(x => c.cardName(x) === '雷楔');
          if (card) {
            c.discard(card);
            c.addStatus('雷元素附魔');
          } else c.createCard('雷楔');
        } },
      { name: '天街巡遊', type: 'burst', cost: [['electro', 4], ['energy', 3]],
        use(c) { c.damage(4, 'electro'); c.damageStandby(3); } },
    ],
    entities: {
      '雷元素附魔': {
        kind: 'status', duration: 2, element: 'electro',
        text: '所附屬角色造成的物理傷害，變為雷元素傷害。\n持續回合：2',
        damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('electro'); },
      },
    },
    cards: {
      '雷楔': {
        kind: 'event', cost: [['electro', 3]], combat: true,
        text: '戰鬥行動：將刻晴切換到場上，立刻使用星斗歸位。本次星斗歸位會為刻晴附屬雷元素附魔，但是不會再生成雷楔。\n（刻晴使用星斗歸位時，如果此牌在手中：不會再生成雷楔，而是改為捨棄此牌，並為刻晴附屬雷元素附魔）',
        canPlay: c => Boolean(keqingOf(c)),
        play(c) {
          const ch = keqingOf(c);
          if (!ch) return;
          c.switchTo(ch);
          if (ch.alive && c.active === ch) c.useSkill('星斗歸位', ch, { stiletto: true });   // 切換時被打倒或又被換走就用不了
        },
      },
    },
  });
}
