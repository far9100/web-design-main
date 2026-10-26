/* 菈烏瑪（技能說明：art/Invokation/Lauma/skills.js）
   「本局遊戲中」綻放改為月綻放：戰鬥開始時生成隱藏的出戰狀態（菈烏瑪被擊倒後也繼續有效）；
   月綻放本身給手牌費用降低是引擎做的（reactionEffects） */
defineCharacter('Invokation/Lauma', {
  skills: [
    { name: '林麓旅踏', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(1, 'dendro'); } },
    /* 傷害照錄影 04:26 遊戲內的技能說明「造成2點草元素傷害」；HoYoWiki（10770）和 art/ 的 skills.js 還寫 1 點，是改版前的資料 */
    { name: '聖言述詠 · 終宵永眠', type: 'skill', cost: [['dendro', 3]],
      text: '造成2點草元素傷害，生成霜林聖域。如果我方手牌中存在附著有費用降低的卡牌，則移除隨機1張牌的1層費用降低效果並改為生成可造成2點傷害的霜林聖域。\n\n霜林聖域\n出戰狀態\n結束階段：造成1點草元素傷害。\n可用次數：2',
      use(c) {
        c.damage(2, 'dendro');
        /* 手牌有附著費用降低的牌：移除隨機1張的1層費用降低（直接減 reduce，不是加費用增加），改為可造成2點傷害的霜林聖域 */
        const card = c.random(c.hand.filter(x => x.reduce > 0));
        if (card) {
          card.reduce -= 1;
          c.log(`移除「${c.cardName(card)}」的1層費用降低`);
        }
        c.addCombat('霜林聖域', { vars: { damage: card ? 2 : 1 } });
      } },
    { name: '聖言述詠 · 眾心為月', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) {
        for (const card of c.shuffle(c.hand.filter(x => c.cardCost(x) > 0)).slice(0, 3)) c.reduceCost(card, 1);
        c.addCombat('「蒼色禱歌」', { usage: 3 });
      } },
    { name: '月兆祝賜 · 千籟恩寵', type: 'passive',
      battleStart(c) { c.banner(); c.addCombat('千籟恩寵'); },
      /* 敵方受到月綻放反應時：我方牌組（牌庫）中隨機1張附著費用降低 */
      reaction(c, d) { if (d.reaction === 'lunarBloom' && d.target.owner === c.op) c.reduceCost(c.random(c.deck)); } },
  ],
  entities: {
    '霜林聖域': {
      kind: 'combat', usage: 2, element: 'dendro', vars: { damage: 1 },
      text: '結束階段：造成1點草元素傷害。\n可用次數：2',
      label: e => (e.vars.damage > 1 ? `傷害${e.vars.damage}` : null),
      describe: e => `結束階段：造成${e.vars.damage || 1}點草元素傷害。${e.vars.damage > 1 ? '\n（強化：生成時移除了1層費用降低，傷害改為2）' : ''}`,
      endPhase(c) { c.damage(c.vars.damage, 'dendro'); c.consume(); },
    },
    '「蒼色禱歌」': {
      kind: 'combat', usage: 3, element: 'dendro',
      text: '我方觸發月綻放造成的傷害+1。\n可用次數：3',
      damageBonus(c, d) {
        if (d.from === c.me && d.reaction === 'lunarBloom') {
          d.add(1);
          c.consume();
        }
      },
    },
    '千籟恩寵': {
      kind: 'combat', hidden: true,
      text: '本局遊戲中，敵方受到綻放反應時，改為月綻放反應。',
      convertReaction(c, r) { if (r.target.owner === c.op && r.reaction === 'bloom') r.reaction = 'lunarBloom'; },
    },
  },
});
