/* 雅珂達（技能說明：art/invokation/jahoda/skills.js）
   wiki 只有英文：技能名稱照錄影 06:22 角色詳情裡的官方繁中名稱（見機行矢、奇策・財富分配方案、秘器・獵人的七道具、月兆祝賜・簷上邅行），
   舊的自譯名稱寫在 aliases；其他狀態、卡牌的名稱和說明還是自己翻的（敏捷切換照官方的名字） */
{
  const JAHODA = 'invokation/jahoda';
  const FLASK = '順手牽來的寶藏瓶';
  const ELEMENT_NAMES = { pyro: '火', hydro: '水', electro: '雷', cryo: '冰' };
  const isFlask = (c, card) => c.cardName(card).startsWith(FLASK);
  const flaskCard = (element, text) => ({
    kind: 'event', cost: [['same', 4]], combat: true, text,
    play(c) { c.damage(2, element); c.damage(1, element); },
  });

  defineCharacter(JAHODA, {
    element: 'anemo', weapon: '弓',
    skills: [
      { name: '見機行矢', aliases: ['趁熱打箭'], type: 'normal', cost: [['anemo', 1], ['same', 2]],
        text: '造成2點物理傷害。',
        use(c) { c.damage(2); } },
      { name: '奇策・財富分配方案', aliases: ['精明策略・戰利均分'], type: 'skill', cost: [['anemo', 3]],
        text: `造成2點風元素傷害，生成1層敏捷切換，並切換到下一個角色。如果手牌中沒有任何元素的${FLASK}，則生成1張${FLASK}加入手牌；否則，賦予手牌中所有的${FLASK}費用降低。\n\n敏捷切換\n出戰狀態\n我方下次執行「切換角色」行動時：將此次切換視為「快速行動」而非「戰鬥行動」。（可疊加，沒有上限）`,
        use(c) {
          c.damage(2, 'anemo');
          c.addCombat('敏捷切換');
          c.switchNext();
          const flasks = c.hand.filter(card => isFlask(c, card));
          if (!flasks.length) c.createCard(FLASK);
          else for (const card of flasks) c.reduceCost(card);
        } },
      { name: '秘器・獵人的七道具', aliases: ['暗藏王牌・獵人七器', '秘技・獵人的七道具'], type: 'burst', cost: [['anemo', 3], ['energy', 2]],
        text: '造成3點風元素傷害，生成貓貓協同支援機器人。\n\n貓貓協同支援機器人\n出戰狀態\n結束階段：如果我方出戰角色是草元素或岩元素角色，則造成1點風元素傷害；否則，造成1點該角色元素類型的傷害。治療我方受傷最多的角色2點。\n可用次數：2',
        use(c) { c.damage(3, 'anemo'); c.addCombat('貓貓協同支援機器人'); } },
      { name: '月兆祝賜・簷上邅行', aliases: ['月兆祝賜・屋頂疾行'], type: 'passive',
        text: `【被動】戰鬥開始時，生成1張${FLASK}加入手牌。\n我方引發月反應或擴散反應後：賦予手牌中所有的${FLASK}費用降低。（每回合2次）`,
        battleStart(c) { c.banner(); c.createCard(FLASK); },
        reaction(c, d) {
          if (d.from !== c.me || d.to !== c.op) return;
          if (!['swirl', 'lunarCharged', 'lunarBloom', 'lunarCrystallize'].includes(d.reaction)) return;
          const flasks = c.hand.filter(card => isFlask(c, card));
          if (!flasks.length || !c.perRound('屋頂疾行', 2)) return;
          c.banner();
          for (const card of flasks) c.reduceCost(card);
        } },
    ],
    entities: {
      '敏捷切換': {
        kind: 'combat', usage: 1, stack: true,
        text: '我方下次執行「切換角色」行動時：將此次切換視為「快速行動」而非「戰鬥行動」。（可疊加，沒有上限）',
        cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.makeFast(() => c.consume()); },
      },
      '貓貓協同支援機器人': {
        kind: 'combat', usage: 2, element: 'anemo',
        text: '結束階段：如果我方出戰角色是草元素或岩元素角色，則造成1點風元素傷害；否則，造成1點該角色元素類型的傷害。治療我方受傷最多的角色2點。\n可用次數：2',
        endPhase(c) {
          const element = c.active.element;
          c.damage(1, element === 'dendro' || element === 'geo' ? 'anemo' : element);
          c.heal(2, c.mostHurt());
          c.consume();
        },
      },
    },
    cards: {
      [FLASK]: Object.assign(flaskCard('anemo', '雅珂達切換為出戰角色時：如果敵方出戰角色附著火／水／雷／冰元素，則將此牌轉換為對應元素。\n戰鬥行動：對敵方出戰角色造成2點風元素傷害，然後再造成1點風元素傷害。'), {
        inHand: {
          afterSwitch(c, e) {
            if (e.who !== c.me.who || e.to.path !== JAHODA) return;
            const aura = c.oppActive ? c.oppActive.aura : [];
            const element = Object.keys(ELEMENT_NAMES).find(x => aura.includes(x));
            if (!element) return;
            /* 轉換：同一張牌（費用降低、電擊都留著）換成那個元素的；換 uid 讓畫面把牌重畫一次 */
            const card = c.card;
            card.id = `${JAHODA}#${FLASK}・${ELEMENT_NAMES[element]}`;
            card.uid = ++c.g.uid;
            emit(c.g, 'card', { who: c.me.who, op: 'create', id: card.id, uid: card.uid });
          },
        },
      }),
      ...Object.fromEntries(Object.entries(ELEMENT_NAMES).map(([element, name]) => [`${FLASK}・${name}`,
        flaskCard(element, `戰鬥行動：對敵方出戰角色造成2點${name}元素傷害，然後再造成1點${name}元素傷害。`)])),
    },
  });
}
