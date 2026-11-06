/* 伊安珊（技能說明：art/invokation/iansan/skills.js） */
{
  /* 熱量均衡計畫：夜魂值為2就治療受傷最多的角色1點，否則獲得1點夜魂值（每回合3次） */
  const balance = c => {
    if (!c.inNightsoul() || !c.perRound('熱量均衡', 3)) return;
    c.banner();
    if (c.nightsoul() === 2) c.heal(1, c.mostHurt());
    else c.gainNightsoul(1);
  };

  defineCharacter('invokation/iansan', {
    skills: [
      { name: '負重錐擊', type: 'normal', cost: [['electro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '電掣雷馳', type: 'skill', cost: [['electro', 3]],
        use(c) { c.damage(2, 'electro'); c.enterNightsoul(1); c.addCombat('敏捷切換'); } },
      { name: '力的三原理', type: 'burst', cost: [['electro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'electro'); c.enterNightsoul(1); c.addCombat('動能標示', c.status('「沃陸之邦」的訓教') ? { usage: 3 } : undefined); } },   // 天賦：初始可用次數+1
      { name: '熱量均衡計畫', type: 'passive',
        prepareStart(c, e) { if (e.who === c.me.who) balance(c); },
        /* 夜魂加持期間累計我方切換角色的次數，每2次觸發一次 */
        afterSwitch(c, e) {
          if (e.who !== c.me.who || !c.inNightsoul()) return;
          c.vars.switches = (c.vars.switches || 0) + 1;
          if (c.vars.switches < 2) return;
          c.vars.switches = 0;
          balance(c);
        } },
    ],
    entities: {
      '敏捷切換': {
        kind: 'combat', usage: 1, stack: true,
        text: '我方下次執行「切換角色」行動時：將此次切換視為「快速行動」而非「戰鬥行動」。（可疊加，沒有上限)',
        cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.makeFast(() => c.consume()); },
      },
      '動能標示': {
        kind: 'combat', usage: 2, element: 'electro',
        text: '我方角色造成傷害時：使該次傷害+2。如果伊安珊處於夜魂加持，則不消耗可用次數，改為消耗伊安珊1點「夜魂值」。\n可用次數：2',
        damageBonus(c, d) {
          if (d.from !== c.me || d.to === c.me || !d.by) return;
          d.add(2);
          const iansan = c.chars.find(ch => ch.path === 'invokation/iansan' && ch.alive);
          if (iansan && c.useNightsoul(1, iansan)) return;
          c.consume();
        },
      },
    },
  });
}
