/* 愛可菲（技能說明：art/Invokation/Escoffier/skills.js）
   全頻譜多重任務廚藝機關生成的四種料理寫在 cards；吃了的角色附屬飽腹（本回合不能再吃料理） */
{
  const FOODS = ['鎏金殿堂', '霧凇秋分', '白浪拂沙', '一捧綠野'];
  const NOTE = '\n（每回合每個角色最多食用1次「料理」）';
  /* 用名字判斷，別的料理給的飽腹也算 */
  const full = ch => ch.statuses.some(e => e.name === '飽腹');
  const hungry = c => c.alive().filter(ch => !full(ch));
  const eat = (c, ch, buff) => {
    c.addStatus('飽腹', ch);
    if (buff) c.addStatus(buff, ch);
  };
  /* 冰元素相關反應：凍結、融化、超導、冰擴散、冰結晶 */
  const cryoReaction = d => ['frozen', 'melt', 'superconduct'].includes(d.reaction)
    || (['swirl', 'crystallize'].includes(d.reaction) && d.with === 'cryo');

  defineCharacter('Invokation/Escoffier', {
    skills: [
      { name: '後廚手藝', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '低溫烹飪', type: 'skill', cost: [['cryo', 3]],
        use(c) { c.damage(1, 'cryo'); c.summon('廚藝機關 · 低溫冷藏模式'); } },
      { name: '花刀技法', type: 'burst', cost: [['cryo', 3], ['energy', 2]], use(c) { c.damage(1, 'cryo'); c.healAll(2); } },
      { name: '時時刻刻的即興料理', type: 'passive',
        battleStart(c) { c.banner(); c.addSupport('全頻譜多重任務廚藝機關'); } },
    ],
    entities: {
      '廚藝機關 · 低溫冷藏模式': {
        kind: 'summon', usage: 2, element: 'cryo',
        text: '結束階段：造成1點冰元素傷害。\n可用次數：2',
        endPhase(c) { c.damage(1, 'cryo'); c.consume(); },
      },
      /* 原文是「隨機生成張手牌」（少了數字），照官方是 1 張 */
      '全頻譜多重任務廚藝機關': {
        kind: 'support', usage: 2,
        text: '任意一方觸發冰元素相關反應後：從鎏金殿堂、霧凇秋分、白浪拂沙、一捧綠野中隨機生成1張手牌。\n可用次數：2',
        reaction(c, d) {
          if (!cryoReaction(d)) return;
          c.createCard(c.random(FOODS));
          c.consume();
        },
      },
      '飽腹': {
        kind: 'status', duration: 1,
        text: '本回合無法食用更多「料理」。',
      },
      '鎏金殿堂': {
        kind: 'status', usage: 1, duration: 1,
        text: '本回合中，下次造成的傷害+2。',
        damageBonus(c, d) {
          if (d.by === c.char && d.to !== c.me) {
            d.add(2);
            c.consume();
          }
        },
      },
      '白浪拂沙': {
        kind: 'status', usage: 1,
        text: '下次使用技能時少花費1個元素骰。',
        cost(c, q) {
          if (q.kind === 'skill' && q.char === c.char) q.reduce(1, () => c.consume());
        },
      },
      '一捧綠野': {
        kind: 'status', usage: 1,
        text: '下次造成的傷害+1。',
        damageBonus(c, d) {
          if (d.by === c.char && d.to !== c.me) {
            d.add(1);
            c.consume();
          }
        },
      },
    },
    cards: {
      '鎏金殿堂': {
        kind: 'event', cost: [['same', 0]], target: 'own', food: true,
        text: `本回合中，目標角色下次造成的傷害+2。${NOTE}`,
        canTarget: (c, ch) => !full(ch),
        play(c, target) { eat(c, target, '鎏金殿堂'); },
      },
      '霧凇秋分': {
        kind: 'event', cost: [['same', 0]], target: 'own', food: true,
        text: `治療目標角色1點，目標角色獲得1點額外最大生命值。${NOTE}`,
        canTarget: (c, ch) => !full(ch),
        play(c, target) {
          c.heal(1, target);
          c.addMaxHp(1, target, { heal: true });             // 額外最大生命值：上限和生命值都 +1
          eat(c, target);
        },
      },
      '白浪拂沙': {
        kind: 'event', cost: [['same', 2]], food: true,
        text: `所有我方角色獲得飽腹，並且下次使用技能時少花費1個元素骰。${NOTE}`,
        canPlay: c => hungry(c).length > 0,
        play(c) { for (const ch of hungry(c)) eat(c, ch, '白浪拂沙'); },
      },
      '一捧綠野': {
        kind: 'event', cost: [['any', 1]], food: true,
        text: `所有我方角色獲得飽腹，並且下次造成的傷害+1。${NOTE}`,
        canPlay: c => hungry(c).length > 0,
        play(c) { for (const ch of hungry(c)) eat(c, ch, '一捧綠野'); },
      },
    },
  });
}
