/* 神里綾華（技能說明：art/invokation/kamisato-ayaka/skills.js） */
defineCharacter('invokation/kamisato-ayaka', {
  skills: [
    { name: '神里流 · 傾', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '神里流 · 冰華', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(3, 'cryo'); } },
    { name: '神里流 · 霜滅', type: 'burst', cost: [['cryo', 3], ['energy', 3]],
      use(c) { c.damage(4, 'cryo'); c.summon('霜見雪關扉'); } },
    { name: '神里流 · 霰步', type: 'passive',
      /* 被切換為出戰角色時（包含被擊倒後選上的）：冰元素附魔＋本回合下次普通攻擊+1（每回合2次） */
      afterSwitch(c, e) {
        if (e.to !== c.char || !c.perRound('霰步', 2)) return;
        c.banner();
        c.addStatus('冰元素附魔', c.char, { vars: { plus: 1 } });
      } },
  ],
  entities: {
    '霜見雪關扉': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成2點冰元素傷害。\n可用次數：2',
      endPhase(c) { c.damage(2, 'cryo'); c.consume(); },
    },
    /* 霰步的「下次普通攻擊+1」也記在這裡（vars.plus），一樣到回合結束 */
    '冰元素附魔': {
      kind: 'status', duration: 1, element: 'cryo', vars: { plus: 0 },
      label: e => (e.vars.plus ? '+1' : null),
      text: '所附屬角色造成的物理傷害，變為冰元素傷害。\n（持續到回合結束）\n本回合下次「普通攻擊」造成的傷害+1。',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('cryo'); },
      damageBonus(c, d) {
        if (c.vars.plus && d.by === c.char && d.skillType === 'normal') {
          d.add(1);
          c.vars.plus = 0;
          c.touch();
        }
      },
    },
  },
});
