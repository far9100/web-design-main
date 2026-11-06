/* 鍍金旅團·葉輪舞者（技能說明：art/invokation/eremite-floral-ring-dancer/skills.js） */
defineCharacter('invokation/eremite-floral-ring-dancer', {
  skills: [
    { name: '葉輪輕掃', type: 'normal', cost: [['dendro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '蔓延旋舞', type: 'skill', cost: [['dendro', 3]], use(c) { c.damage(3, 'dendro'); c.addCombat('靈蛇祝福'); } },
    { name: '厄靈甦醒 · 草之靈蛇', type: 'burst', cost: [['dendro', 3], ['energy', 2]],
      use(c) {
        c.damage(4, 'dendro');
        if (c.perMatch('草之靈蛇')) c.createCard('厄靈 · 草之靈蛇');      // 整場牌局限制1次
      } },
    { name: '厄靈之能', type: 'passive',
      afterDamage(c, d) {
        if (d.target === c.char && c.char.hp <= 7 && c.perRound('充能')) {
          c.banner();
          c.gainEnergy(1);
        }
      } },
  ],
  entities: {
    '靈蛇祝福': {
      kind: 'combat', usage: 1, stack: true, element: 'dendro',
      text: '我方使用厄靈 · 草之靈蛇的特技時：此特技造成的傷害+1，並且不消耗厄靈 · 草之靈蛇的可用次數。\n可用次數：1（可疊加，沒有上限）',
    },
  },
  cards: {
    '厄靈 · 草之靈蛇': {
      kind: 'equip', cost: [['same', 0]], target: 'own',
      text: '裝備牌（花費：0）\n特技：藤蔓鋒鱗（1個元素骰、1點充能）：造成1點草元素傷害。\n可用次數：2\n（角色最多裝備1個「特技」）',
      entity: {
        kind: 'equip', slot: 'technique', usage: 2, element: 'dendro',
        text: '特技：藤蔓鋒鱗（1個元素骰、1點充能）\n造成1點草元素傷害。\n可用次數：2',
        technique: {
          name: '藤蔓鋒鱗', cost: [['any', 1], ['energy', 1]],
          canUse(c) { return c.char.energy >= 1; },            // 要花所附屬角色的1點充能
          use(c) {
            c.loseEnergy(1);
            const blessing = c.find('靈蛇祝福');
            c.damage(blessing ? 2 : 1, 'dendro');
            if (blessing) c.consume(1, blessing);              // 靈蛇祝福：傷害+1，不消耗特技的可用次數
            else c.consume();
          },
        },
      },
    },
  },
});
