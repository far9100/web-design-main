/* 黑蛇騎士·斬風之劍（技能說明：art/Invokation/Black_Serpent_Knight_Windcutter/skills.js）
   近衛姿態 → 準備捨身架勢 → 準備怒風循擊（各需準備1個行動輪） */
{
  /* 捨棄1張目前元素骰費用最高的手牌（一樣高的隨機挑一張） */
  const discardHighest = c => {
    const max = Math.max(...c.hand.map(card => c.cardCost(card)));
    const card = c.random(c.hand.filter(x => c.cardCost(x) === max));
    if (card) c.discard(card);
  };

  defineCharacter('Invokation/Black_Serpent_Knight_Windcutter', {
    skills: [
      { name: '半劍技術', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '低位撩斬', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(3, 'anemo'); c.draw(1); } },
      { name: '近衛姿態', type: 'burst', cost: [['anemo', 3], ['energy', 2]], use(c) { c.prepare('捨身架勢'); } },
      { name: '前驅氣勢', type: 'passive',
        /* 我方觸發擴散反應，或敵方失去護盾、傷害抵消狀態、出戰狀態時：抽1張牌（每回合2次） */
        reaction(c, d) {
          if (d.reaction === 'swirl' && d.from === c.me && c.perRound('抽牌', 2)) c.draw(1);
        },
        entityRemoved(c, e) {
          const def = e.entity.def;
          if (e.who !== c.op.who || def.hidden) return;
          const lost = e.kind === 'combat' || (e.kind === 'status' && (def.shield || def.reduce || def.damageReduce));
          if (lost && c.perRound('抽牌', 2)) c.draw(1);
        } },
      { name: '捨身架勢', type: 'burst', prepared: true,
        use(c) { c.damage(3, 'anemo'); discardHighest(c); c.prepare('怒風循擊'); } },
      { name: '怒風循擊', type: 'burst', prepared: true,
        use(c) { c.damage(3, 'anemo'); discardHighest(c); } },
    ],
  });
}
