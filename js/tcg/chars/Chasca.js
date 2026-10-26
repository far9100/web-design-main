/* 恰斯卡（技能說明：art/Invokation/Chasca/skills.js）
   靈韁追影：裝備靈槍 · 儀式杖（特技：多重瞄準）並進入夜魂加持；追影彈是對局開始時放進牌庫的牌 */
{
  const SHOT_ELEMENTS = ['pyro', 'hydro', 'electro', 'cryo'];
  /* 追影彈打出或從手牌中捨棄時：優先打敵方出戰角色（倒了就打下一位），再把一張新的追影彈隨機放進牌庫 */
  const shadowShot = (c, card) => {
    const foe = c.oppActive;
    const target = foe && foe.alive ? foe : foe ? c.next(foe) : null;
    if (target) c.damage(1, (card && card.vars.element) || 'anemo', target);
    c.createCard('追影彈', 'deck');
  };

  defineCharacter('Invokation/Chasca', {
    skills: [
      { name: '迷羽流擊', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '靈韁追影', type: 'skill', cost: [['anemo', 3]],
        canUse: c => !c.inNightsoul(),                   // 角色進入夜魂加持後不可使用此技能
        use(c) {
          c.damage(1, 'anemo');
          c.draw(1);
          c.equip('靈槍 · 儀式杖');
          c.enterNightsoul(2);
          c.addCombat('靈韁追影');
        } },
      { name: '索魂命襲', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
        use(c) { c.damage(1, 'anemo'); c.damageStandby(1); c.draw(3); } },
      { name: '追影彈', type: 'passive',
        battleStart(c) {
          c.banner();
          for (let k = 0; k < 6; k++) c.createCard('追影彈', 'deck');
        } },
    ],
    entities: {
      '靈槍 · 儀式杖': {
        kind: 'equip', slot: 'technique', element: 'anemo',
        text: '特技：多重瞄準。\n此牌被棄置時，所附屬角色結束夜魂加持。\n（角色最多裝備1個「特技」）\n多重瞄準：消耗1點「夜魂值」，造成1點風元素傷害，然後隨機捨棄3張目前元素骰費用最高的手牌。',
        technique: {
          name: '多重瞄準', cost: [['anemo', 2]],
          canUse: c => c.nightsoul() >= 1,
          use(c) {
            c.useNightsoul(1);
            c.damage(1, 'anemo');
            /* 隨機捨棄3張目前費用最高的手牌：先洗亂再照費用排，費用一樣的就是隨機 */
            const list = c.shuffle([...c.hand]).sort((a, b) => c.cardCost(b) - c.cardCost(a));
            for (const card of list.slice(0, 3)) c.discard(card);
          },
        },
        onRemove(c) { c.exitNightsoul(c.char); },
      },
      /* 說明裡沒有名字，用技能名稱 */
      '靈韁追影': {
        kind: 'combat', usage: 2, element: 'anemo',
        text: '我方接下來2次「切換角色」時：抽1張牌。\n可用次數：2',
        afterSwitch(c, e) {
          if (e.who !== c.me.who) return;
          c.draw(1);
          c.consume();
        },
      },
    },
    cards: {
      '追影彈': {
        kind: 'event', cost: [['anemo', 3]],
        text: '加入手牌時：若我方出戰角色為火/水/雷/冰，則將此牌轉化為對應元素。\n打出或從手牌中捨棄此牌時：優先對敵方出戰角色造成1點風元素傷害，然後將一張追影彈隨機放進牌庫。',
        /* 骰子都是萬能骰，轉化只改傷害的元素：記在 card.vars.element */
        onEnterHand(c, card) {
          card.vars.inHand = true;
          const el = c.active && c.active.element;
          if (SHOT_ELEMENTS.includes(el)) card.vars.element = el;
        },
        play(c) { shadowShot(c, c.card); },
        /* 只有從手牌中捨棄才算：牌庫頂被捨棄（c.mill）的不算 */
        onDiscard(c, card) { if (card.vars.inHand) shadowShot(c, card); },
      },
    },
  });
}
