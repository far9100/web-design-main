/* 香菱（技能說明：art/invokation/xiangling/skills.js） */
defineCharacter('invokation/xiangling', {
  skills: [
    { name: '白案功夫', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '鍋巴出擊', type: 'skill', cost: [['pyro', 3]],
      use(c) {
        if (c.status('交叉火力')) c.damage(1, 'pyro');   // 交叉火力（天賦）：自身也造成1點火元素傷害
        c.summon('鍋巴');
      } },
    { name: '旋火輪', type: 'burst', cost: [['pyro', 4], ['energy', 2]],
      use(c) { c.damage(3, 'pyro'); c.addCombat('旋火輪'); } },
  ],
  entities: {
    '鍋巴': {
      kind: 'summon', usage: 2, element: 'pyro',
      text: '結束階段：造成2點火元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(2, 'pyro'); c.consume(); },
    },
    '旋火輪': {
      kind: 'combat', usage: 2, element: 'pyro',
      text: '我方角色使用技能後：造成2點火元素傷害。\n可用次數：2',
      beforeSkill(c) { c.vars.armed = true; },          // 技能開始前就在場上才算（生成它的元素爆發不觸發）
      afterSkill(c, e) {
        if (e.who !== c.me.who || !c.vars.armed) return;
        c.damage(2, 'pyro');
        c.consume();
      },
    },
  },
});
