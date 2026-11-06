/* 卡齊娜（技能說明：art/invokation/kachina/skills.js）
   沖天轉轉是特技裝備（引擎的特技掛在裝備上）；沖天轉轉和沖天轉轉 · 脫離都算「我方沖天轉轉」 */
{
  const TWIRLY = ['沖天轉轉', '沖天轉轉 · 脫離'];
  const isTwirly = (c, d) => Boolean(d.from === c.me && d.source && d.source.owner === c.me && TWIRLY.includes(d.source.name));
  /* 造成 n 點岩元素傷害，再對敵方下一個後臺角色造成1點穿透傷害 */
  const twirl = (c, n) => {
    const next = c.next(c.oppActive);
    c.damage(n, 'geo');
    if (next) c.damage(1, 'piercing', next);
  };

  defineCharacter('invokation/kachina', {
    skills: [
      { name: '嵴之齧咬', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '出擊，沖天轉轉！', type: 'skill', cost: [['geo', 2]],
        canUse(c) { return !c.inNightsoul(); },            // 進入夜魂加持後不可使用
        use(c) { c.equip('沖天轉轉'); c.enterNightsoul(2); } },
      { name: '現在，認真時間！', type: 'burst', cost: [['geo', 3], ['energy', 3]],
        use(c) { c.damage(3, 'geo'); c.addCombat('超級鑽鑽領域'); } },
    ],
    entities: {
      '沖天轉轉': {
        kind: 'equip', slot: 'technique', element: 'geo',
        text: '附屬角色切換至後臺時：消耗1點夜魂值，召喚沖天轉轉 · 脫離。\n特技：轉轉衝擊\n（角色最多裝備1個「特技」）\n所附屬角色「夜魂值」為0時，棄置此牌。此牌被棄置時，所附屬角色結束夜魂加持。',
        technique: {
          name: '轉轉衝擊', cost: [['geo', 1]],
          canUse(c) { return c.nightsoul() >= 1; },
          use(c) { c.useNightsoul(1); twirl(c, 2); },
        },
        afterSwitch(c, e) {
          if (e.from === c.char && c.useNightsoul(1)) c.summon('沖天轉轉 · 脫離');
        },
        /* 夜魂值為 0（退出夜魂加持）時棄置 */
        nightsoulUse(c, e) { if (e.char === c.char && c.nightsoul() <= 0) c.remove(); },
        entityRemoved(c, e) { if (e.host === c.char && e.entity.name === '夜魂加持') c.remove(); },
        onRemove(c) { c.exitNightsoul(); },
      },
      '沖天轉轉 · 脫離': {
        kind: 'summon', usage: 1, element: 'geo',
        text: '結束階段：造成1點岩元素傷害，對下一個敵方後臺角色造成1點穿透傷害。\n可用次數：1',
        endPhase(c) { twirl(c, 1); c.consume(); },
      },
      '超級鑽鑽領域': {
        kind: 'combat', usage: 3, element: 'geo',
        text: '我方沖天轉轉造成的岩元素傷害+1，造成的穿透傷害+1。\n可用次數：3',
        damageBonus(c, d) {
          if (isTwirly(c, d) && d.element === 'geo') {
            d.add(1);
            c.consume();
          }
        },
        piercingBonus(c, d) {
          if (isTwirly(c, d)) {
            d.addPiercing(1);
            c.consume();
          }
        },
      },
    },
  });
}
