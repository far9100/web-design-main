/* 茜特菈莉（技能說明：art/Invokation/Citlali/skills.js） */
{
  const CITLALI = 'Invokation/Citlali';
  const citlaliOf = c => c.chars.find(ch => ch.path === CITLALI && ch.alive) || null;
  /* 奧秘傳唱：如可能（在夜魂加持中、還沒滿）獲得1點夜魂值，每回合1次 */
  const chant = c => {
    if (c.inNightsoul() && c.nightsoul() < 2 && c.perRound('奧秘傳唱')) c.gainNightsoul(1);
  };

  defineCharacter(CITLALI, {
    skills: [
      { name: '宿靈捕影', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(1, 'cryo'); } },
      { name: '霜晝黑星', type: 'skill', cost: [['cryo', 3]],
        canUse: c => !c.inNightsoul(),                        // 角色進入夜魂加持後不可使用此技能
        use(c) {
          c.damage(1, 'cryo');
          c.enterNightsoul(1);
          c.addCombat('白曜護盾');
          c.addCombat('伊茲帕帕');
        } },
      { name: '諸曜飭令', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
        use(c) {
          c.damage(2, 'cryo');
          c.damageStandby(1);
          c.gainNightsoul(2);                                  // 不在夜魂加持中就沒有效果
        } },
      { name: '奧秘傳唱', type: 'passive',
        picked(c, e) { if (e.who === c.me.who) chant(c); },
        afterDamage(c, d) { if (d.from === c.me && d.reaction) chant(c); } },
    ],
    entities: {
      '白曜護盾': {
        kind: 'combat', usage: 1, stack: true, shield: true, element: 'cryo',
        text: '為我方出戰角色提供1點護盾。（可疊加）',
      },
      '伊茲帕帕': {
        kind: 'combat', duration: 2, element: 'cryo',
        text: '我方角色受到傷害後：減少1點茜特菈莉的「夜魂值」，生成1層白曜護盾。\n當茜特菈莉獲得「夜魂值」並使自身「夜魂值」等於2時，優先對敵方出戰角色造成1點冰元素傷害。\n持續回合：2',
        afterDamage(c, d) {
          if (d.to !== c.me) return;
          const ch = citlaliOf(c);
          if (ch && c.useNightsoul(1, ch)) c.addCombat('白曜護盾');
        },
        nightsoulGain(c, e) {
          if (e.char.path === CITLALI && e.char.owner === c.me && e.value > 0 && c.nightsoul(e.char) === 2) c.damage(1, 'cryo');
        },
      },
    },
  });
}
