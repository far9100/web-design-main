/* 夜蘭（技能說明：art/Invokation/Yelan/skills.js）
   破局的層數就是狀態的可用次數（0 層也留著） */
defineCharacter('Invokation/Yelan', {
  skills: [
    { name: '潛形隱曜弓', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '縈絡縱命索', type: 'skill', cost: [['hydro', 3]],
      use(c) { c.damage(3, 'hydro'); c.addStatus('破局', c.char, { usage: 2 }); } },
    { name: '淵圖玲瓏骰', type: 'burst', cost: [['hydro', 3], ['energy', 3]],
      use(c) { c.damage(1, 'hydro'); c.addCombat('玄擲玲瓏'); } },
    { name: '破局', type: 'passive', battleStart(c) { c.banner(); c.addStatus('破局'); } },
  ],
  entities: {
    '破局': {
      kind: 'status', usage: 1, stack: 3, keep: true, element: 'hydro',
      text: '此狀態初始具有1層「破局」；重複附屬時，疊加1層「破局」。「破局」最多可以疊加到3層。\n結束階段：疊加1層「破局」。\n所附屬角色普通攻擊時：如果「破局」已有2層，則消耗2層「破局」，使造成的物理傷害轉換為水元素傷害，並抽1張牌。',
      beforeSkill(c, e) {
        if (e.char !== c.char || e.type !== 'normal' || !(c.usage >= 2)) return;
        c.consume(2);
        c.vars.on = true;
      },
      damageElement(c, d) { if (c.vars.on && d.by === c.char && d.element === 'physical') d.setElement('hydro'); },
      afterSkill(c, e) {
        if (e.char !== c.char || !c.vars.on) return;
        c.vars.on = false;
        c.draw(1);
      },
      endPhase(c) { c.addUsage(1); },
    },
    '玄擲玲瓏': {
      kind: 'combat', duration: 2, element: 'hydro',
      text: '我方角色普通攻擊後：造成2點水元素傷害。\n持續回合：２',
      afterSkill(c, e) { if (e.who === c.me.who && e.type === 'normal') c.damage(2, 'hydro'); },
    },
  },
});
