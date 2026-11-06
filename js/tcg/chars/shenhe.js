/* 申鶴（技能說明：art/invokation/shenhe/skills.js） */
defineCharacter('invokation/shenhe', {
  skills: [
    { name: '踏辰攝斗', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '仰靈威召將役咒', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(2, 'cryo'); c.addCombat('冰翎'); } },
    { name: '神女遣靈真訣', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'cryo'); c.summon('籙靈'); } },
  ],
  entities: {
    '冰翎': {
      kind: 'combat', usage: 2, element: 'cryo',
      text: '我方角色造成的冰元素傷害+1。（包括角色引發的冰元素擴散傷害）\n可用次數：2',
      damageBonus(c, d) {
        if (d.from === c.me && d.to === c.op && d.by && d.element === 'cryo') {
          d.add(1);
          /* 忘玄（天賦）：被我方角色的普通攻擊觸發時不消耗可用次數（每回合1次，次數記在天賦上） */
          const talent = d.skillType === 'normal' && c.find('忘玄');
          if (talent && ctxOf(c.g, talent).perRound('忘玄')) return;
          c.consume();
        }
      },
    },
    '籙靈': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害。\n可用次數：2\n此召喚物在場時：敵方角色受到的冰元素傷害和物理傷害+1。',
      damageBonus(c, d) { if (d.to === c.op && (d.element === 'cryo' || d.element === 'physical')) d.add(1); },
      endPhase(c) { c.damage(1, 'cryo'); c.consume(); },
    },
  },
});
