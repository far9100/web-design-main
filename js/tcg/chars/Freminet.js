/* 菲米尼（技能說明：art/Invokation/Freminet/skills.js） */
defineCharacter('Invokation/Freminet', {
  skills: [
    { name: '洑流劍', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '浮冰增壓', type: 'skill', cost: [['cryo', 3]],
      use(c) {
        c.damage(2, 'cryo');
        if (!c.status('佩伊刻計')) c.addStatus('佩伊刻計');
      } },
    { name: '獵影潛襲', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.damage(4, 'cryo'); c.addStatus('潛獵模式'); } },
  ],
  entities: {
    /* 壓力階級記在 vars.pressure */
    '佩伊刻計': {
      kind: 'status', element: 'cryo', vars: { pressure: 0 },
      label: e => `壓力${e.vars.pressure}`,
      text: '我方每抽1張牌後：此牌累積1層「壓力階級」。\n所附屬角色使用浮冰增壓時：如果「壓力階級」至少有2層，則移除此效果，使技能少花費1元素骰，且如果此技能結算後「壓力階級」至少有4層，則再額外造成3點物理傷害。',
      drawn(c, e) {
        if (e.who !== c.me.who) return;
        c.vars.pressure += e.cards.length;
        c.touch();
      },
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char && q.skill.name === '浮冰增壓' && c.vars.pressure >= 2) q.reduce(1);
      },
      beforeSkill(c, e) {
        if (e.char === c.char && e.skill.name === '浮冰增壓' && c.vars.pressure >= 2) c.vars.armed = true;
      },
      /* 「此技能結算後」：等技能後的效果（例如潛獵模式換牌、抽牌）都做完，整個行動結束時再看壓力階級 */
      afterAction(c, e) {
        if (!c.vars.armed || e.who !== c.me.who) return;
        if (c.vars.pressure >= 4) c.damage(3);
        c.remove();
      },
    },
    /* 護盾值是可用次數（一開始 0，抽滿 3 張 +1，最多 2；用完也留著，持續回合到了才移除） */
    '潛獵模式': {
      kind: 'status', usage: 0, shield: true, keep: true, stack: 2, duration: 2, element: 'cryo', vars: { drawn: 0 },
      text: '我方抽3張牌後：提供1點護盾，保護所附屬角色。（可疊加，最多疊加至2點）\n所附屬角色使用普通攻擊或元素戰技後：將目前元素骰費用最高的至多2張手牌置於牌庫底部，然後抽等量的牌。\n持續回合：2',
      drawn(c, e) {
        if (e.who !== c.me.who) return;
        c.vars.drawn += e.cards.length;
        while (c.vars.drawn >= 3) {
          c.vars.drawn -= 3;
          c.addUsage(1);
        }
      },
      afterSkill(c, e) {
        if (e.char !== c.char || (e.type !== 'normal' && e.type !== 'skill')) return;
        /* 費用一樣的隨機挑（先洗再排，sort 是穩定的） */
        const cards = c.shuffle([...c.hand]).sort((a, b) => c.cardCost(b) - c.cardCost(a)).slice(0, 2);
        for (const card of cards) c.moveToDeck(card, 'bottom');
        if (cards.length) c.draw(cards.length);
      },
    },
  },
});
