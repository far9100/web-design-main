/* 珊瑚宮心海（技能說明：art/invokation/sangonomiya-kokomi/skills.js） */
defineCharacter('invokation/sangonomiya-kokomi', {
  skills: [
    { name: '水有常形', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '海月之誓', type: 'skill', cost: [['hydro', 3]], use(c) { c.apply('hydro', c.char); c.summon('化海月'); } },
    { name: '海人化羽', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'hydro'); c.healAll(1); c.addStatus('儀來羽衣'); } },
  ],
  entities: {
    '化海月': {
      kind: 'summon', usage: 2, stack: 4, element: 'hydro',
      text: '結束階段：造成1點水元素傷害，治療我方出戰角色1點。\n可用次數：2（可疊加，最多疊加到4）',
      endPhase(c) { c.damage(1, 'hydro'); c.heal(1, c.active); c.consume(); },
    },
    '儀來羽衣': {
      kind: 'status', duration: 2, element: 'hydro',
      text: '所附屬角色普通攻擊造成的傷害+1。\n所附屬角色普通攻擊後：治療所有我方角色1點。\n持續回合：2',
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal') c.healAll(1); },
    },
  },
});
