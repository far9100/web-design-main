/* 聖骸飛蛇（技能說明：art/Invokation/Consecrated_Flying_Serpent/skills.js）
   噬骸能量塊照名字認（其他聖骸獸生成的同名牌也算）；本回合打出幾張記在這一方的 pvars（{ round, n }，也看得懂只記回合數的寫法） */
{
  const blocksPlayed = c => {
    const v = c.pvars['噬骸能量塊'];
    if (v && typeof v === 'object') return v.round === c.round ? v.n : 0;
    return v === c.round ? 1 : 0;
  };

  defineCharacter('Invokation/Consecrated_Flying_Serpent', {
    skills: [
      { name: '旋尾迅擊', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '盤繞風引', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(3, 'anemo'); c.draw(1); } },
      { name: '錯落風渦', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
        use(c) {
          /* 捨棄手牌中所有的噬骸能量塊，每捨棄2張，此次傷害翻倍1次（翻倍在被動的 damageBonus） */
          const blocks = c.hand.filter(card => c.cardName(card) === '噬骸能量塊');
          for (const card of blocks) c.discard(card);
          c.damage(2, 'anemo', c.oppActive, { tags: { doubled: Math.floor(blocks.length / 2) } });
        } },
      { name: '不朽亡骸 · 風', type: 'passive',
        battleStart(c) {
          c.banner();
          /* 均勻放入牌庫：放完之後的牌庫裡，6張平均分布 */
          const total = c.deck.length + 6;
          for (let k = 0; k < 6; k++) c.createCard('噬骸能量塊', { at: Math.floor((k + 0.5) * total / 6) });
        },
        damageBonus(c, d) { if (d.by === c.char && d.tags.doubled) d.mul(2 ** d.tags.doubled); } },
    ],
    cards: {
      '噬骸能量塊': {
        kind: 'event', cost: [['same', 0]],
        text: '隨機捨棄1張目前元素骰費用最高的手牌，生成1個我方出戰角色類型的元素骰。（每回合最多打出1張）',
        /* 每回合最多1張；聖骸牙獸的亡骸飢渴：我方每回合可以額外打出1張 */
        canPlay(c) {
          const extra = c.alive().some(ch => ch.path === 'Invokation/Consecrated_Fanged_Beast') ? 1 : 0;
          return blocksPlayed(c) < 1 + extra;
        },
        play(c) {
          c.pvars['噬骸能量塊'] = { round: c.round, n: blocksPlayed(c) + 1 };
          const max = Math.max(...c.hand.map(card => c.cardCost(card)));
          const card = c.random(c.hand.filter(x => c.cardCost(x) === max));
          if (card) c.discard(card);
          c.gainDice(1);
        },
      },
    },
  });
}
