/* 葉洛亞（技能說明：art/Invokation/Illuga/skills.js）
   wiki 只有英文：技能、狀態、卡牌的名稱和說明是自己翻的 */
defineCharacter('Invokation/Illuga', {
  element: 'geo', weapon: '長柄武器',
  skills: [
    { name: '守誓之槍', type: 'normal', cost: [['geo', 1], ['same', 2]],
      text: '造成2點物理傷害。',
      use(c) { c.damage(2); } },
    { name: '曉光鳴禽', type: 'skill', cost: [['geo', 3]],
      text: '造成3點岩元素傷害，生成1張艾冬加入手牌。\n\n艾冬\n召喚物牌\n戰鬥行動：選擇1個敵方角色，對其造成1點岩元素傷害。',
      use(c) { c.damage(3, 'geo'); c.createCard('艾冬'); } },
    { name: '無影之映', type: 'burst', cost: [['geo', 3], ['energy', 2]],
      text: '造成3點岩元素傷害，生成3層夜鶯之歌。\n\n夜鶯之歌\n出戰狀態\n敵方目標受到的岩元素傷害+1。\n可用次數：1（可疊加，沒有上限）\n我方召喚召喚物後：此牌可用次數+1。',
      use(c) { c.damage(3, 'geo'); c.addCombat('夜鶯之歌', { usage: 3 }); } },
    { name: '月兆祝賜・凜冬不凋', type: 'passive',
      text: '【被動】名稱不在我方初始牌組中的卡牌加入手牌時：賦予其費用降低。（每回合1次）',
      enteredHand(c, e) {
        if (e.who !== c.me.who) return;
        const name = c.cardName(e.card);
        if (c.initialDeck.some(id => c.cardName({ id }) === name) || !c.perRound('凜冬不凋')) return;
        c.banner();
        c.reduceCost(e.card);
      } },
  ],
  entities: {
    '夜鶯之歌': {
      kind: 'combat', usage: 1, stack: true, element: 'geo',
      text: '敵方目標受到的岩元素傷害+1。\n可用次數：1（可疊加，沒有上限）\n我方召喚召喚物後：此牌可用次數+1。',
      damageBonus(c, d) {
        if (d.from !== c.me || d.to !== c.op || d.element !== 'geo') return;
        d.add(1);
        c.consume();
      },
      entityAdded(c, e) { if (e.who === c.me.who && e.kind === 'summon') c.addUsage(1); },
      /* 艾冬在 wiki 上是「召喚物」：打出艾冬也算召喚 */
      cardPlayed(c, e) { if (e.who === c.me.who && c.cardName(e.card) === '艾冬') c.addUsage(1); },
    },
  },
  cards: {
    '艾冬': {
      kind: 'event', cost: [['same', 2]], combat: true, target: 'opp',
      text: '戰鬥行動：選擇1個敵方角色，對其造成1點岩元素傷害。',
      play(c, target) { c.damage(1, 'geo', target); },
    },
  },
});
