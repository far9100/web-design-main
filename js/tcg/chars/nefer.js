/* 奈芙爾（技能說明：art/invokation/nefer/skills.js）
   「本局遊戲中」綻放改為月綻放：戰鬥開始時生成隱藏的出戰狀態（奈芙爾被擊倒後也繼續有效） */
{
  const isCore = (c, card) => c.cardName(card) === '誑言之核';
  const coresInHand = c => c.hand.filter(card => isCore(c, card));


  defineCharacter('invokation/nefer', {
    skills: [
      { name: '遊虵吐信', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(1, 'dendro'); } },
      { name: '弈術 · 千夜一舞', type: 'skill', cost: [['dendro', 3]],
        use(c) {
          c.damage(1, 'dendro');
          c.addStatus('抗性');
          c.addCombat('千夜一舞');
        } },
      { name: '聖約 · 真眸幻戲', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
        use(c) { c.damage(4 + Math.min(2, coresInHand(c).length), 'dendro'); } },
      { name: '月兆祝賜 · 廊下暮影', type: 'passive',
        battleStart(c) { c.addCombat('廊下暮影'); },
        reaction(c, d) {
          if (d.reaction !== 'lunarBloom' || d.target.owner !== c.op) return;
          if (coresInHand(c).length >= 3 || !c.perRound('誑言之核', 2)) return;
          c.createCard('誑言之核');
        } },
      /* 誑言之核讓奈芙爾使用的技能（不是按鈕） */
      { name: '幻戲', type: 'normal', prepared: true, noEnergy: true, use(c) { c.damage(4, 'dendro'); } },
    ],
    entities: {
      '抗性': {
        kind: 'status', usage: 1, stack: true, reduce: 1,
        text: '所附屬角色受到傷害時：抵消1點傷害。（可疊加，沒有上限）',
      },
      /* 我方下次行動前：手牌中至多3張費用最高的誑言之核費用降低 */
      '千夜一舞': {
        kind: 'combat', hidden: true,
        text: '我方下次行動前，賦予手牌中至多3張費用最高的誑言之核費用降低。',
        turnStart(c, e) {
          if (e.who !== c.me.who) return;
          for (const card of coresInHand(c).sort((a, b) => c.cardCost(b) - c.cardCost(a)).slice(0, 3)) c.reduceCost(card, 1);
          c.remove();
        },
      },
      '廊下暮影': {
        kind: 'combat', hidden: true,
        text: '本局遊戲中，敵方受到綻放反應時，改為月綻放反應。',
        convertReaction(c, r) { if (r.target.owner === c.op && r.reaction === 'bloom') r.reaction = 'lunarBloom'; },
      },
    },
    cards: {
      '誑言之核': {
        kind: 'event', cost: [['dendro', 5]], combat: true,
        text: '戰鬥行動：奈芙爾為出戰角色時可以使用。\n奈芙爾使用技能：幻戲。\n\n幻戲\n普通攻擊\n造成4點草元素傷害。\n使用此技能不會獲得充能。',
        canPlay(c) {
          const a = c.active;
          return Boolean(a && a.alive && a.path === 'invokation/nefer' && !a.statuses.some(e => e.def.blockSkills));
        },
        play(c) { c.useSkill('幻戲', c.active, { charged: isChargedPay(c.paid) }); },   // 重擊：打這張牌付的骰子點數平均 > 4（js/tcg/engine.js 的 isChargedPay）
      },
    },
  });
}
