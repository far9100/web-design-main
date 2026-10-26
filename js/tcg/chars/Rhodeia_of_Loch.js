/* 純水精靈·洛蒂婭（技能說明：art/Invokation/Rhodeia_of_Loch/skills.js） */
{
  const FORMS = ['純水幻形 · 花鼠', '純水幻形 · 飛鳶', '純水幻形 · 蛙'];

  /* 隨機召喚 n 種純水幻形：優先生成不同的類型（先挑場上還沒有的，n 種彼此不同） */
  const conjure = (c, n) => {
    const absent = c.shuffle(FORMS.filter(name => !c.has(name)));
    const present = c.shuffle(FORMS.filter(name => c.has(name)));
    for (const name of [...absent, ...present].slice(0, n)) c.summon(name);
  };

  defineCharacter('Invokation/Rhodeia_of_Loch', {
    skills: [
      { name: '翻湧', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
      { name: '純水幻造', type: 'skill', cost: [['hydro', 3]], use(c) { conjure(c, 1); } },
      { name: '林野百態', type: 'skill', cost: [['hydro', 5]], use(c) { conjure(c, 2); } },
      { name: '潮湧與激流', type: 'burst', cost: [['hydro', 3], ['energy', 3]],
        use(c) { c.damage(4 + c.summons().length, 'hydro'); } },
    ],
    entities: {
      '純水幻形 · 花鼠': {
        kind: 'summon', usage: 2, element: 'hydro',
        text: '結束階段：造成2點水元素傷害。\n可用次數：2',
        endPhase(c) { c.damage(2, 'hydro'); c.consume(); },
      },
      '純水幻形 · 飛鳶': {
        kind: 'summon', usage: 3, element: 'hydro',
        text: '結束階段：造成1點水元素傷害。\n可用次數：3',
        endPhase(c) { c.damage(1, 'hydro'); c.consume(); },
      },
      '純水幻形 · 蛙': {
        kind: 'summon', usage: 1, keep: true, element: 'hydro',
        text: '我方出戰角色受到傷害時：抵消1點傷害。\n可用次數：1，耗盡時不棄置此牌。\n結束階段，如果可用次數已耗盡：棄置此牌，以造成2點水元素傷害。',
        damageReduce(c, d) {
          if (d.to !== c.me || d.target !== c.active || !(d.value > 0) || !(c.usage > 0)) return;
          d.reduce(1);
          c.consume();
        },
        endPhase(c) {
          if (c.usage > 0) return;
          c.remove();
          c.damage(2, 'hydro');
        },
      },
    },
  });
}
