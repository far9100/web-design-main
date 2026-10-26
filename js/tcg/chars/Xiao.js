/* 魈（技能說明：art/Invokation/Xiao/skills.js） */
defineCharacter('Invokation/Xiao', {
  skills: [
    { name: '卷積微塵', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '風輪兩立', type: 'skill', cost: [['anemo', 3]], use(c) { c.damage(3, 'anemo'); } },
    { name: '靖妖儺舞', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(4, 'anemo'); c.addStatus('夜叉儺面'); } },
  ],
  entities: {
    '夜叉儺面': {
      kind: 'status', duration: 2, element: 'anemo',
      text: '所附屬角色造成的物理傷害變為風元素傷害，且角色造成的風元素傷害+1。\n所附屬角色進行下落攻擊時：傷害額外+2。\n所附屬角色為出戰角色，我方執行「切換角色」行動時：少花費1個元素骰（每回合1次）\n持續回合：2',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('anemo'); },
      damageBonus(c, d) {
        if (d.by !== c.char) return;
        if (d.element === 'anemo') d.add(1);
        if (d.skillType === 'normal' && d.plunging) d.add(2);
      },
      cost(c, q) {
        if (q.kind === 'switch' && q.who === c.me.who && c.isActive && c.usedThisRound('切換') === 0) q.reduce(1, () => c.perRound('切換'));
      },
    },
  },
});
