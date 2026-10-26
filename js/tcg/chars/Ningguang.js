/* 凝光（技能說明：art/Invokation/Ningguang/skills.js） */
defineCharacter('Invokation/Ningguang', {
  skills: [
    { name: '千金擲', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(1, 'geo'); } },
    { name: '璇璣屏', type: 'skill', cost: [['geo', 3]], use(c) { c.damage(2, 'geo'); c.addCombat('璇璣屏'); } },
    { name: '天權崩玉', type: 'burst', cost: [['geo', 3], ['energy', 3]],
      use(c) { c.damage(c.has('璇璣屏') ? 8 : 6, 'geo'); } },        // 璇璣屏在場時傷害+2
  ],
  entities: {
    '璇璣屏': {
      kind: 'combat', usage: 2, reduce: 1, element: 'geo',
      text: '我方出戰角色受到至少為2的傷害時：抵消1點傷害。\n可用次數：2',
      reduceWhen(c, d) { return d.value >= 2; },
    },
  },
});
