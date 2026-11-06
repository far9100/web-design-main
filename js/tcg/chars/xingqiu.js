/* 行秋（技能說明：art/invokation/xingqiu/skills.js） */
defineCharacter('invokation/xingqiu', {
  skills: [
    { name: '古華劍法', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '畫雨籠山', type: 'skill', cost: [['hydro', 3]],
      use(c) {
        c.damage(2, 'hydro');
        c.apply('hydro', c.char);
        /* 重簾留香（天賦）：生成的雨簾劍抵擋至少為2的傷害，初始可用次數+1 */
        c.addCombat('雨簾劍', c.status('重簾留香') ? { usage: 3, vars: { strong: true } } : { vars: { strong: false } });
      } },
    { name: '裁雨留虹', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'hydro'); c.apply('hydro', c.char); c.addCombat('虹劍勢'); } },
  ],
  entities: {
    '雨簾劍': {
      kind: 'combat', usage: 2, reduce: 1, element: 'hydro',
      text: '我方出戰角色受到至少為3的傷害時：抵消1點傷害。\n可用次數：2',
      label: e => (e.vars.strong ? '≥2' : null),
      reduceWhen(c, d) { return d.value >= (c.vars.strong ? 2 : 3); },   // 重簾留香生成的：至少為2
    },
    '虹劍勢': {
      kind: 'combat', usage: 3, element: 'hydro',
      text: '我方角色普通攻擊後：造成1點水元素傷害。\n可用次數：3',
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.type !== 'normal') return;
        c.damage(1, 'hydro');
        c.consume();
      },
    },
  },
});
