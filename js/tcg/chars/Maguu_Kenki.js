/* 魔偶劍鬼（技能說明：art/Invokation/Maguu_Kenki/skills.js） */
defineCharacter('Invokation/Maguu_Kenki', {
  skills: [
    { name: '一文字', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '孤風刀勢', type: 'skill', cost: [['anemo', 3]], use(c) { c.summon('劍影 · 孤風'); } },
    { name: '霜馳影突', type: 'skill', cost: [['cryo', 3]], use(c) { c.summon('劍影 · 霜馳'); } },
    { name: '機巧偽天狗抄', type: 'burst', cost: [['anemo', 3], ['energy', 3]],
      use(c) {
        c.damage(4, 'anemo');
        /* 觸發我方所有劍影召喚物的效果（不消耗其可用次數） */
        const shades = [c.def('劍影 · 孤風'), c.def('劍影 · 霜馳')];
        for (const s of c.summons().filter(x => shades.includes(x.def))) c.triggerEntity(s, 'endPhase', { keepUsage: true });
      } },
  ],
  entities: {
    '劍影 · 孤風': {
      kind: 'summon', usage: 2, element: 'anemo',
      text: '結束階段：造成1點風元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'anemo'); c.consume(); },
    },
    '劍影 · 霜馳': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'cryo'); c.consume(); },
    },
  },
});
