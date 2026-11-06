/* 聖骸角鱷（技能說明：art/invokation/consecrated-horned-crocodile/skills.js）
   噬骸能量塊照名字認（其他聖骸獸生成的同名牌也算）；本回合打出幾張記在這一方的 pvars.噬骸能量塊 = { round, n }
   （和聖骸牙獸的一樣；舊的寫法只記回合數字，也看得懂） */
{
  const BLOCK = '噬骸能量塊';
  const playedThisRound = c => {
    const v = c.pvars[BLOCK];
    if (v === c.round) return 1;
    return v && v.round === c.round ? v.n : 0;
  };

  /* 目前元素骰費用最高的手牌（一樣高的隨機挑一張） */
  const priciest = c => {
    if (!c.hand.length) return null;
    const top = Math.max(...c.hand.map(card => c.cardCost(card)));
    return c.random(c.hand.filter(card => c.cardCost(card) === top));
  };

  defineCharacter('invokation/consecrated-horned-crocodile', {
    skills: [
      { name: '尖牙噬咬', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '鱷齒銳波', type: 'skill', cost: [['hydro', 3]],
        use(c) {
          c.damage(3, 'hydro');
          const card = priciest(c);
          if (card) c.moveToDeck(card, 'bottom');
          c.createCard(BLOCK);
        } },
      { name: '兇鱷狂浪', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) {
          c.damage(4, 'hydro');
          for (const card of c.hand.filter(x => c.cardName(x) === BLOCK).slice(0, 3)) {
            c.discard(card);
            const ch = c.mostHurt();
            c.heal(1, ch);
            c.addMaxHp(1, ch, { heal: true });
          }
        } },
      { name: '聖骸感應', type: 'passive',
        cardPlayed(c, e) { if (e.who === c.me.who && c.cardName(e.card) === BLOCK) c.heal(1, c.mostHurt()); },
        discarded(c, e) { if (e.who === c.me.who && c.cardName(e.card) === BLOCK) c.heal(1, c.mostHurt()); } },
    ],
    cards: {
      [BLOCK]: {
        kind: 'event', cost: [['same', 0]],
        text: '隨機捨棄1張目前元素骰費用最高的手牌，生成1個我方出戰角色類型的元素骰。（每回合最多打出1張）',
        /* 每回合最多1張；我方有聖骸牙獸（亡骸飢渴）時每回合可以額外打出1張 */
        canPlay(c) {
          const extra = c.alive().some(ch => ch.path === 'invokation/consecrated-fanged-beast') ? 1 : 0;
          return playedThisRound(c) < 1 + extra;
        },
        play(c) {
          c.pvars[BLOCK] = { round: c.round, n: playedThisRound(c) + 1 };
          const card = priciest(c);
          if (card) c.discard(card);
          c.gainDice(1);
        },
      },
    },
  });
}
