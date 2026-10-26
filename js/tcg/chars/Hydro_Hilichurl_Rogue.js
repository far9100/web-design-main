/* 丘丘水行遊俠（技能說明：art/Invokation/Hydro_Hilichurl_Rogue/skills.js） */
{
  /* 水泡戰法的效果：特技造成的傷害不算角色造成的傷害 */
  const bubble = c => {
    const d = c.damage(1, 'hydro', c.oppActive, { by: null, skillType: null });
    c.addStatus('水泡圍困', d ? d.target : c.oppActive);
  };

  defineCharacter('Invokation/Hydro_Hilichurl_Rogue', {
    skills: [
      { name: '鐮刀旋斬', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '狂瀾鐮擊', type: 'skill', cost: [['hydro', 3]],
        use(c) {
          c.damage(3, 'hydro');
          const trapped = c.oppAlive().some(ch => ch.statuses.some(e => e.name === '凍結' || e.name === '水泡圍困'));
          if (trapped && c.perRound('充能')) c.gainEnergy(1);
        } },
      { name: '浮泡攻勢', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) { c.damage(4, 'hydro'); c.createCard('水泡史萊姆'); } },
      /* 特技「水泡戰法」準備好之後放出來的（不是按鈕） */
      { name: '水泡戰法', type: 'technique', prepared: true, use(c) { bubble(c); } },
    ],
    entities: {
      '水泡史萊姆': {
        kind: 'equip', slot: 'technique', usage: 2, element: 'hydro',
        text: '特技：水泡戰法\n（需準備1個行動輪）造成1點水元素傷害，敵方出戰角色附屬水泡圍困。\n可用次數：2\n（角色最多裝備1個「特技」）',
        technique: {
          name: '水泡戰法', cost: [['same', 1]],
          use(c) {
            const host = c.char;
            c.consume();
            c.prepare({ name: '水泡戰法', type: 'technique', scope: 'Invokation/Hydro_Hilichurl_Rogue', use: bubble }, 1, host);
          },
        },
      },
      '水泡圍困': {
        kind: 'status', duration: 1, blockSkills: true, element: 'hydro',
        text: '角色無法使用技能。（持續到回合結束）',
      },
    },
    cards: {
      '水泡史萊姆': {
        kind: 'equip', cost: [['same', 0]], target: 'own',
        text: '特技：水泡戰法\n（需準備1個行動輪）造成1點水元素傷害，敵方出戰角色附屬水泡圍困。\n可用次數：2\n（角色最多裝備1個「特技」）',
        play(c, target) { c.equip('水泡史萊姆', target); },
      },
    },
  });
}
