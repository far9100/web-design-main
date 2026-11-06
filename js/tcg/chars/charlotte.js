/* 夏洛蒂（技能說明：art/invokation/charlotte/skills.js） */
defineCharacter('invokation/charlotte', {
  skills: [
    { name: '冷色攝影律', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(1, 'cryo'); } },
    { name: '取景 · 冰點構圖法', type: 'skill', cost: [['cryo', 3]],
      use(c) {
        const d = c.damage(1, 'cryo');
        if (d) c.addStatus('瞬時剪影', d.target);
      } },
    { name: '定格 · 全方位確證', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'cryo'); c.healAll(1); c.summon('臨事場域'); } },
  ],
  entities: {
    /* 附屬在敵方角色身上（屬於敵方；c.char 是所附屬的角色） */
    '瞬時剪影': {
      kind: 'status', usage: 2, element: 'cryo',
      text: '結束階段：對所附屬角色造成1點冰元素傷害；如果可用次數僅剩餘1且所附屬角色具有冰元素附著，則此傷害+1。\n可用次數：2',
      endPhase(c) {
        const plus = c.usage === 1 && c.char.aura.includes('cryo') ? 1 : 0;
        c.damage(1 + plus, 'cryo', c.char);
        c.consume();
      },
    },
    '臨事場域': {
      kind: 'summon', usage: 2, element: 'cryo',
      text: '結束階段：造成1點冰元素傷害，治療我方出戰角色1點。\n可用次數：2',
      endPhase(c) { c.damage(1, 'cryo'); c.heal(1, c.active); c.consume(); },
    },
  },
});
