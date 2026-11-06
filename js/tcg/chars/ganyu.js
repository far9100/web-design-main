/* 甘雨（技能說明：art/invokation/ganyu/skills.js） */
defineCharacter('invokation/ganyu', {
  skills: [
    { name: '流天射術', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '山澤麟跡', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(1, 'cryo'); c.addCombat('冰蓮'); } },
    /* 本場對局用過幾次記在 vars.frostflake（天賦唯此一心要看：曾經用過的話冰元素傷害+1、穿透傷害改為3點） */
    { name: '霜華矢', type: 'normal', cost: [['cryo', 5]],
      use(c) { c.damage(2, 'cryo'); c.damageStandby(2); c.char.vars.frostflake = (c.char.vars.frostflake || 0) + 1; } },
    { name: '降眾天華', type: 'burst', cost: [['cryo', 3], ['energy', 3]],
      use(c) { c.damage(2, 'cryo'); c.damageStandby(1); c.summon('冰靈珠'); } },
  ],
  entities: {
    '冰蓮': { kind: 'combat', usage: 2, reduce: 1, text: '我方出戰角色受到傷害時：抵消1點傷害。\n可用次數：2' },
    '冰靈珠': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害，對所有敵方後臺角色造成1點穿透傷害。\n可用次數：2',
      endPhase(c) { c.damage(1, 'cryo'); c.damageStandby(1); c.consume(); },
    },
  },
});
