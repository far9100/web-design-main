/* 砂糖（技能說明：art/invokation/sucrose/skills.js） */
defineCharacter('invokation/sucrose', {
  skills: [
    { name: '簡式風靈作成', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '風靈作成 · 陸參零捌', type: 'skill', cost: [['anemo', 3]],
      use(c) {
        c.damage(3, 'anemo');
        if (c.oppActive && c.oppActive.alive) c.switchOpp('prev');   // 出戰角色被擊倒的話由對方自己選
      } },
    { name: '禁 · 風靈作成 · 柒伍同構貳型', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'anemo'); c.summon('大型風靈'); } },
  ],
  entities: {
    '大型風靈': {
      kind: 'summon', usage: 3, element: 'anemo',
      text: '結束階段：造成2點風元素傷害。\n可用次數：3\n我方角色或召喚物引發擴散反應後：轉換此牌的元素類型，改爲造成被擴散的元素類型的傷害。（離場前僅限一次）',
      label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
      endPhase(c) { c.damage(2, c.vars.element || 'anemo'); c.consume(); },
      /* 我方角色（技能）或召喚物引發擴散後：轉換為被擴散的元素（只轉換一次） */
      reaction(c, d) {
        if (c.vars.element || d.reaction !== 'swirl' || d.from !== c.me || !(d.by || d.summon)) return;
        c.vars.element = d.with;
        c.touch();
      },
    },
  },
});
