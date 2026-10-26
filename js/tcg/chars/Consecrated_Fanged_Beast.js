/* 聖骸牙獸（技能說明：art/Invokation/Consecrated_Fanged_Beast/skills.js）
   噬骸能量塊照名字認（其他聖骸獸生成的同名牌也算）；本回合打出幾張記在這一方的 pvars.噬骸能量塊 = { round, n }
   （聖骸蠍子的牌只記回合數字，也看得懂） */
{
  const isBlock = (c, card) => c.cardName(card) === '噬骸能量塊';
  const playedThisRound = c => {
    const v = c.pvars['噬骸能量塊'];
    if (v === c.round) return 1;
    return v && v.round === c.round ? v.n : 0;
  };

  defineCharacter('Invokation/Consecrated_Fanged_Beast', {
    skills: [
      { name: '利爪猛擊', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '掠能綠波', type: 'skill', cost: [['dendro', 3]],
        use(c) { c.damage(2, 'dendro'); c.drawWhere(card => isBlock(c, card), 1); } },
      { name: '橫生厄蔓', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) {
          c.damage(4, 'dendro');
          const block = c.hand.find(card => isBlock(c, card));
          if (!block) return;
          c.discard(block);
          c.prepare('催萌腐草');
        } },
      { name: '亡骸飢渴', type: 'passive',
        battleStart(c) {
          c.banner();
          c.createCard('噬骸能量塊', 'bottom');
          c.createCard('噬骸能量塊', 'bottom');
        } },
      { name: '催萌腐草', type: 'burst', prepared: true, use(c) { c.damage(2, 'dendro'); } },
    ],
    cards: {
      '噬骸能量塊': {
        kind: 'event', cost: [['same', 0]],
        text: '隨機捨棄1張目前元素骰費用最高的手牌，生成1個我方出戰角色類型的元素骰。（每回合最多打出1張）',
        /* 每回合最多1張；聖骸牙獸的亡骸飢渴：我方每回合可以額外打出1張 */
        canPlay(c) {
          const extra = c.alive().some(ch => ch.path === 'Invokation/Consecrated_Fanged_Beast') ? 1 : 0;
          return playedThisRound(c) < 1 + extra;
        },
        play(c) {
          c.pvars['噬骸能量塊'] = { round: c.round, n: playedThisRound(c) + 1 };
          const top = Math.max(...c.hand.map(card => c.cardCost(card)));
          const pick = c.random(c.hand.filter(card => c.cardCost(card) === top));
          if (pick) c.discard(pick);
          c.gainDice(1);
        },
      },
    },
  });
}
