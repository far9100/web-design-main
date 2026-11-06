/* 萊歐斯利（技能說明：art/invokation/wriothesley/skills.js） */
{
  /* 本回合受到傷害、治療的次數（記在看不到的被動上，換回合歸零） */
  const tally = c => {
    const v = c.vars;
    if (v.round !== c.round) { v.round = c.round; v.n = 0; }
    return v;
  };

  defineCharacter('invokation/wriothesley', {
    skills: [
      { name: '迅烈傾霜拳', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(1, 'cryo'); } },
      { name: '冰牙突馳', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(2, 'cryo'); c.addStatus('寒烈的懲裁'); } },
      { name: '黑金狼噬', type: 'burst', cost: [['cryo', 3], ['energy', 3]],
        use(c) { c.damage(2, 'cryo'); c.addCombat('餘威冰錐'); } },
      /* 黑金狼噬的「本角色在本回合中受到傷害或治療每累計到2次時：此技能少花費1個元素骰（最多少花費2個）」：
         要有 handler 才能記次數、改費用，所以寫成看不到的被動（prepared: true：不是按鈕、不顯示、不算進技能列表） */
      { name: '黑金狼噬（減費）', type: 'passive', prepared: true,
        afterDamage(c, d) { if (d.target === c.char) tally(c).n += 1; },
        afterHeal(c, e) { if (e.target === c.char) tally(c).n += 1; },
        cost(c, q) {
          if (q.kind !== 'skill' || q.char !== c.char || q.skill.name !== '黑金狼噬') return;
          const n = Math.min(2, Math.floor(tally(c).n / 2));
          if (n > 0) q.reduce(n);
        } },
    ],
    entities: {
      '寒烈的懲裁': {
        kind: 'status', usage: 2, element: 'cryo',
        text: '角色進行普通攻擊時：如果角色生命至少為6，則此技能少花費1個冰元素，傷害+1，且對自身造成1點穿透傷害。\n如果角色生命不多於5，則使此傷害+1，並且技能結算後治療角色2點。\n可用次數：2',
        cost(c, q) {
          if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && c.char.hp >= 6) q.reduce(1);
        },
        /* 用的時候看生命值決定是哪一種，這次普通攻擊的傷害 +1（一次） */
        beforeSkill(c, e) {
          if (e.char !== c.char || e.type !== 'normal') return;
          c.vars.mode = c.char.hp >= 6 ? 'high' : 'low';
          c.vars.bonus = true;
        },
        damageBonus(c, d) {
          if (c.vars.bonus && d.by === c.char && d.skillType === 'normal') {
            d.add(1);
            c.vars.bonus = false;
          }
        },
        afterSkill(c, e) {
          if (e.char !== c.char || e.type !== 'normal' || !c.vars.mode) return;
          const mode = c.vars.mode;
          c.vars.mode = null;
          c.vars.bonus = false;
          if (mode === 'high') c.damage(1, 'piercing', c.char);
          else c.heal(2, c.char);
          c.consume();
        },
      },
      '餘威冰錐': {
        kind: 'combat', usage: 1, element: 'cryo',
        text: '我方選擇行動前：造成2點冰元素傷害。\n可用次數：1',
        turnStart(c, e) {
          if (e.who !== c.me.who) return;
          c.damage(2, 'cryo');
          c.consume();
        },
      },
    },
  });
}
