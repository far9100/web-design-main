/* 琺露珊（技能說明：art/invokation/faruzan/skills.js） */
defineCharacter('invokation/faruzan', {
  skills: [
    { name: '迴身箭術', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '非想風天', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(3, 'anemo'); c.addStatus('疾風示現'); } },
    { name: '摶風秘道', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'anemo'); c.summon('赫耀多面體'); } },
  ],
  entities: {
    '疾風示現': {
      kind: 'status', usage: 1, element: 'anemo',
      text: '所附屬角色進行重擊時：少花費1個無色元素，造成的物理傷害變為風元素傷害，並且使目標角色附屬風壓坍陷。\n可用次數：1',
      cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && q.charged) q.reduce(1); },
      damageElement(c, d) {
        if (d.by === c.char && d.skillType === 'normal' && d.charged && d.element === 'physical') d.setElement('anemo');
      },
      afterDamage(c, d) {
        if (d.by !== c.char || d.skillType !== 'normal' || !d.charged || !d.target.alive) return;
        /* 同一方場上最多存在一個風壓坍陷：先移除別人身上的 */
        const old = c.find('風壓坍陷', d.target.owner);
        if (old && old.host !== d.target) c.remove(old);
        c.addStatus('風壓坍陷', d.target);
      },
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal' && e.charged) c.consume(); },
    },
    /* 附屬在敵方角色身上（屬於對方） */
    '風壓坍陷': {
      kind: 'status', usage: 1, element: 'anemo',
      text: '結束階段：將所附屬角色切換為「出戰角色」。\n可用次數：1\n（同一方場上最多存在一個此狀態）',
      endPhase(c) { c.switchTo(c.char); c.consume(); },
    },
    '赫耀多面體': {
      kind: 'summon', usage: 3, element: 'anemo',
      text: '結束階段：造成1點風元素傷害。\n可用次數：3\n此召喚物在場時：敵方角色受到的風元素傷害+1。',
      endPhase(c) { c.damage(1, 'anemo'); c.consume(); },
      damageBonus(c, d) { if (d.to === c.op && d.element === 'anemo') d.add(1); },
    },
  },
});
