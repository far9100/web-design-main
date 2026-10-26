/* 貪吃匿葉龍山王（技能說明：art/Invokation/Gluttonous_Yumkasaur_Mountain_King/skills.js） */
{
  /* 「料理」牌：行動牌定義寫 food: true（或 tags 有「料理」）；都沒寫就看說明有沒有「食用…「料理」」 */
  const isFood = def => Boolean(def && (def.food || (def.tags || []).includes('料理') || /食用.{0,4}「料理」/.test(def.text || '')));

  defineCharacter('Invokation/Gluttonous_Yumkasaur_Mountain_King', {
    skills: [
      { name: '沉重尾擊', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '噴吐草實', type: 'skill', cost: [['dendro', 3]],
        use(c) { c.damage(2, 'dendro'); c.drawWhere(card => isFood(CARD_RULES[card.id]), 1); } },
      { name: '榴果爆轟', type: 'burst', cost: [['dendro', 3], ['energy', 2]], use(c) { c.damage(5, 'pyro'); } },
      { name: '貪吃之王', type: 'passive',
        /* 自身不會飽腹：被附屬飽腹就馬上移除 */
        entityAdded(c, e) { if (e.entity.host === c.char && e.entity.name === '飽腹') c.remove(e.entity); },
        cardPlayed(c, e) {
          if (e.who !== c.me.who || !isFood(e.def) || !c.perRound('貪吃之王', 2)) return;
          c.banner();
          const roll = c.random([0, 1, 2]);
          if (roll === 0) c.addStatus('食足力增');
          else if (roll === 1) c.addStatus('食足體健');
          else c.addMaxHp(1, c.char, { heal: true });
        } },
    ],
    entities: {
      '食足力增': {
        kind: 'status', usage: 1, stack: true,
        text: '每層使自身下次造成的傷害+1。（可疊加，沒有上限，每次最多生效2層）',
        damageBonus(c, d) {
          if (d.by !== c.char) return;
          const n = Math.min(2, c.usage);
          d.add(n);
          c.consume(n);
        },
      },
      '食足體健': {
        kind: 'status', usage: 1, stack: true, reduce: 1,
        text: '自身下次受到的傷害-1。（可疊加，沒有上限）',
      },
    },
  });
}
