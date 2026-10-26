/* 菲林斯（技能說明：art/Invokation/Flins/skills.js） */
defineCharacter('Invokation/Flins', {
  skills: [
    { name: '扈聖魔槍', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '古律 · 孤燈遺秘', type: 'skill', cost: [['electro', 2]],
      canUse(c) { return c.usedThisRound('首次') === 0 || c.char.energy >= 2; },   // 再次使用要消耗2點充能
      use(c) {
        if (c.perRound('首次')) {                                  // 每回合首次
          c.damage(1, 'electro');
          c.addStatus('幽焰顯跡');
          return;
        }
        c.loseEnergy(2);
        c.prepare('雷霆交響');
      } },
    { name: '舊儀 · 夜客致訪', type: 'burst', cost: [['electro', 4], ['energy', 4]],
      use(c) { c.damage(6, 'electro'); c.damageStandby(2); } },
    { name: '月兆祝賜 · 舊世潛藏', type: 'passive',
      battleStart(c) { c.addCombat('月兆祝賜 · 舊世潛藏'); },
      /* 自身在場，敵方行動牌被賦予電擊時：對敵方生命值最高的角色造成1點穿透傷害 */
      cardMarked(c, e) {
        if (e.kind === 'shock' && e.who === c.op.who) c.pierce(1, c.highestHp(c.op));
      } },
    { name: '雷霆交響', type: 'burst', prepared: true,
      use(c) { c.damage(c.has('雷暴雲') ? 4 : 2, 'electro'); } },
  ],
  entities: {
    '幽焰顯跡': {
      kind: 'status', duration: 1, element: 'electro',
      text: '本回合所附屬角色造成的物理傷害變為雷元素傷害，並且「普通攻擊」造成的傷害+1。\n持續回合：1',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('electro'); },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
    },
    /* 本局遊戲中：菲林斯被擊倒後也繼續轉換，所以放成我方的隱藏出戰狀態 */
    '月兆祝賜 · 舊世潛藏': {
      kind: 'combat', hidden: true, element: 'electro',
      text: '本局遊戲中，敵方受到感電反應時，改為月感電反應。',
      convertReaction(c, r) {
        if (r.target.owner === c.op && r.reaction === 'electroCharged') r.reaction = 'lunarCharged';
      },
    },
  },
});
