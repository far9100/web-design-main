/* 藍硯（技能說明：art/Invokation/Lan_Yan/skills.js） */
defineCharacter('Invokation/Lan_Yan', {
  skills: [
    { name: '玄鸞畫水', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '鳳縷隨翦舞', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        c.addCombat('鳳縷護盾', { usage: 2 });
        c.addCombat('高效切換');
        const d = c.damage(1, 'anemo');
        if (d && d.reaction === 'swirl') c.addCombat('鳳縷護盾');   // 引發了擴散：額外生成1層
      } },
    /* wiki 把充能寫成 same 2（資料錯誤），照官方是 2 點充能 */
    { name: '鶤弦踏月出', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(3, 'anemo'); c.addCombat('鳳縷護盾', { usage: 2 }); } },
  ],
  entities: {
    '鳳縷護盾': {
      kind: 'combat', usage: 1, stack: true, shield: true, element: 'anemo',
      text: '為我方出戰角色提供1點護盾。（可疊加，沒有上限）',
    },
    '高效切換': {
      kind: 'combat', usage: 1, stack: true, element: 'anemo',
      text: '我方下次執行「切換角色」行動時：少花費1個元素骰。（可疊加，沒有上限）',
      cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.reduce(1, () => c.consume()); },
    },
  },
});
