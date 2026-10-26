/* 伊涅芙（技能說明：art/Invokation/Ineffa/skills.js） */
defineCharacter('Invokation/Ineffa', {
  skills: [
    { name: '除塵旋刃', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '滌凈模式 · 穩態載頻', type: 'skill', cost: [['electro', 3]],
      use(c) { c.addCombat('護盾', { usage: 2 }); c.summon('薇爾琪塔'); } },
    { name: '至高律令 · 全域掃滅', type: 'burst', cost: [['electro', 3], ['energy', 2]],
      use(c) { c.damage(4, 'electro'); c.summon('薇爾琪塔'); } },
    { name: '月兆祝賜 · 象擬中繼', type: 'passive',
      battleStart(c) { c.addCombat('月兆祝賜 · 象擬中繼'); },
      /* 自身在場：敵方行動牌被賦予電擊時額外賦予不可調和（這個遊戲沒有調和，只留記號） */
      cardMarked(c, e) {
        if (e.kind === 'shock' && e.who === c.op.who) e.card.vars.noTune = true;
      } },
  ],
  entities: {
    '護盾': {
      kind: 'combat', usage: 1, stack: true, shield: true,
      text: '為我方出戰角色提供1點護盾。（可疊加）',
    },
    '薇爾琪塔': {
      kind: 'summon', usage: 2, element: 'electro',
      text: '結束階段：造成1點雷元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'electro'); c.consume(); },
    },
    /* 本局遊戲中：伊涅芙被擊倒後也繼續轉換，所以放成我方的隱藏出戰狀態 */
    '月兆祝賜 · 象擬中繼': {
      kind: 'combat', hidden: true, element: 'electro',
      text: '本局遊戲中，敵方受到感電反應時，改為月感電反應。',
      convertReaction(c, r) {
        if (r.target.owner === c.op && r.reaction === 'electroCharged') r.reaction = 'lunarCharged';
      },
    },
  },
});
