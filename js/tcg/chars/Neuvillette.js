/* 那維萊特（技能說明：art/Invokation/Neuvillette/skills.js） */
{
  /* 源水之滴：希格雯的激癒水球也會生成，場上已經有（不管是誰的定義）就加在那一個上 */
  const addDrop = (c, n) => {
    const old = c.me.combat.find(e => e.name === '源水之滴');
    if (old) c.addUsage(n, old);
    else c.addCombat('源水之滴', { usage: n });
  };

  defineCharacter('Invokation/Neuvillette', {
    skills: [
      { name: '如水從平', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
      { name: '淚水啊，我必償還', type: 'skill', cost: [['hydro', 3]], use(c) { c.damage(2, 'hydro'); addDrop(c, 1); } },
      { name: '潮水啊，我已歸來', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'hydro'); c.damageStandby(1); addDrop(c, 2); } },
      { name: '衡平推裁', type: 'normal', prepared: true,                    // 需準備1個行動輪
        use(c) {
          if (c.char.hp >= 6) {
            c.damage(3, 'hydro');
            c.pierce(1, c.char);
          } else c.damage(2, 'hydro');
        } },
    ],
    entities: {
      '源水之滴': {
        kind: 'combat', usage: 1, stack: 3, element: 'hydro',
        text: '那維萊特進行普通攻擊後：治療那維萊特2點。如果那維萊特是我方「出戰角色」，則準備技能：衡平推裁。\n可用次數：1（可疊加，最多疊加到3次）',
        afterSkill(c, e) {
          if (e.who !== c.me.who || e.type !== 'normal' || e.char.path !== 'Invokation/Neuvillette') return;
          c.heal(2, e.char);
          if (c.active === e.char) c.prepare('衡平推裁', 1, e.char);
          c.consume();
        },
      },
    },
  });
}
