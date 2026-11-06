/* 神里綾人（技能說明：art/invokation/kamisato-ayato/skills.js） */
defineCharacter('invokation/kamisato-ayato', {
  skills: [
    { name: '神里流 · 轉', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '神里流 · 鏡花', type: 'skill', cost: [['hydro', 3]], use(c) { c.damage(2, 'hydro'); c.addStatus('瀧廻鑑花'); } },
    { name: '神里流 · 水囿', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(1, 'hydro'); c.summon('清淨之園囿'); } },
  ],
  entities: {
    '瀧廻鑑花': {
      kind: 'status', usage: 3, element: 'hydro',
      text: '所附屬角色普通攻擊造成的傷害+1，造成的物理傷害變為水元素傷害。\n可用次數：３',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('hydro'); },
      damageBonus(c, d) {
        if (d.by !== c.char || d.skillType !== 'normal') return;
        d.add(1);
        c.consume();
      },
    },
    '清淨之園囿': {
      kind: 'summon', usage: 2, element: 'hydro',
      text: '結束階段：造成2點水元素傷害。\n可用次數：2\n此召喚物在場時：我方角色「普通攻擊」造成的傷害+1。',
      damageBonus(c, d) { if (d.from === c.me && d.to !== c.me && d.by && d.skillType === 'normal') d.add(1); },
      endPhase(c) { c.damage(2, 'hydro'); c.consume(); },
    },
  },
});
