/* 娜維婭（技能說明：art/invokation/navia/skills.js） */
defineCharacter('invokation/navia', {
  skills: [
    { name: '直率的辭絕', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '典儀式晶火', type: 'skill', cost: [['geo', 3]],
      use(c) {
        /* 捨棄手牌中至多5張裂晶彈片：每張傷害+1、抽1張牌 */
        const shards = c.hand.filter(card => c.cardName(card) === '裂晶彈片').slice(0, 5);
        for (const card of shards) c.discard(card);
        c.damage(3 + shards.length, 'geo');
        c.addStatus('岩元素附魔');
        c.draw(shards.length);
      } },
    { name: '如霰澄天的鳴禮', type: 'burst', cost: [['geo', 3], ['energy', 2]],
      use(c) {
        c.damage(1, 'geo');
        c.damageStandby(1);
        c.summon('金花禮炮');
        c.createCard('裂晶彈片');
      } },
    { name: '互助關係網', type: 'passive',
      reaction(c, d) {
        if (d.reaction !== 'crystallize' || d.applied || d.to !== c.op) return;
        c.banner();
        for (let k = 0; k < 3; k++) c.createCard('裂晶彈片', 'deck');
      } },
  ],
  entities: {
    '岩元素附魔': {
      kind: 'status', duration: 2, element: 'geo',
      text: '所附屬角色造成的物理傷害，變為岩元素傷害。\n持續回合：2',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('geo'); },
    },
    '金花禮炮': {
      kind: 'summon', usage: 2, element: 'geo',
      text: '結束階段：造成1點岩元素傷害，抽1張裂晶彈片。\n可用次數：2',
      endPhase(c) {
        c.damage(1, 'geo');
        c.drawWhere(card => c.cardName(card) === '裂晶彈片', 1);
        c.consume();
      },
    },
  },
  cards: {
    '裂晶彈片': {
      kind: 'event', cost: [['any', 1]],
      text: '對敵方「出戰角色」造成1點物理傷害，抽1張牌。',
      play(c) { c.damage(1); c.draw(1); },
    },
  },
});
