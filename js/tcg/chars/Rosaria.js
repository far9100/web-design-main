/* 蘿莎莉亞（技能說明：art/Invokation/Rosaria/skills.js）
   洞察破綻的層數就是可用次數（可疊加，沒有上限） */
defineCharacter('Invokation/Rosaria', {
  skills: [
    { name: '教會槍術', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '噬罪的告解', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(1, 'cryo'); c.addCombat('洞察破綻'); } },
    { name: '終命的聖禮', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'cryo'); c.addCombat('洞察破綻', { usage: 2 }); c.summon('極寒的冰槍'); } },
  ],
  entities: {
    '洞察破綻': {
      kind: 'combat', usage: 1, stack: true, element: 'cryo',
      text: '我方角色使用技能後：此效果每有1層，就有10%的機率生成強攻破綻。如果生成了強攻破綻，就使此效果層數減半。（無條件捨去）',
      afterSkill(c, e) {
        if (e.who !== c.me.who || !(c.g.rand() < 0.1 * c.usage)) return;
        c.addCombat('強攻破綻');
        const left = Math.floor(c.usage / 2);
        if (left > 0) c.usage = left;
        else c.remove();
      },
    },
    '強攻破綻': {
      kind: 'combat', element: 'cryo',
      text: '我方造成技能傷害時：移除此狀態，使本次傷害加倍。',
      damageBonus(c, d) {
        if (d.from === c.me && d.to === c.op && d.skillType) {
          d.mul(2);
          c.remove();
        }
      },
    },
    '極寒的冰槍': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害，生成2層洞察破綻。\n可用次數：2',
      endPhase(c) {
        c.damage(1, 'cryo');
        c.addCombat('洞察破綻', { usage: 2 });
        c.consume();
      },
    },
  },
});
