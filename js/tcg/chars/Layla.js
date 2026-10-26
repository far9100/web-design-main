/* 萊依拉（技能說明：art/Invokation/Layla/skills.js）
   飛星的「晚星」記在 vars.stars（不是可用次數） */
defineCharacter('Invokation/Layla', {
  skills: [
    { name: '熠輝軌度劍', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '垂裳端凝之夜', type: 'skill', cost: [['cryo', 3]], use(c) { c.addCombat('安眠帷幕護盾'); c.addCombat('飛星'); } },
    { name: '星流搖床之夢', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.damage(3, 'cryo'); c.summon('飾夢天球'); } },
  ],
  entities: {
    '安眠帷幕護盾': {
      kind: 'combat', usage: 2, shield: true, element: 'cryo',
      text: '提供2點護盾，保護我方出戰角色。',
    },
    '飛星': {
      kind: 'combat', element: 'cryo', vars: { stars: 0 },
      label: e => `晚星${e.vars.stars}`,
      text: '我方角色使用技能後：累積1枚「晚星」。如果「晚星」已有至少4枚，則消耗4枚「晚星」，造成1點冰元素傷害。（生成此出戰狀態的技能，也會觸發此效果）\n重複生成此出戰狀態時：累積2枚「晚星」。',
      onStack(c) {
        c.vars.stars += 2;
        c.touch();
      },
      afterSkill(c, e) {
        if (e.who !== c.me.who) return;
        c.vars.stars += 1;
        c.touch();
        if (c.vars.stars >= 4) {
          c.vars.stars -= 4;
          c.touch();
          c.damage(1, 'cryo');
        }
      },
    },
    '飾夢天球': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害。如果飛星在場，則使其累積1枚「晚星」。\n可用次數：2',
      endPhase(c) {
        c.damage(1, 'cryo');
        const star = c.find('飛星');
        if (star) {
          star.vars.stars += 1;
          c.touch(star);
        }
        c.consume();
      },
    },
  },
});
