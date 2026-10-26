/* 塔利雅（技能說明：art/Invokation/Dahlia/skills.js） */
{
  /* 護盾：已經有（不管是誰生成的）就疊加上去 */
  const addShield = (c, n) => {
    const old = c.me.combat.find(e => e.name === '護盾');
    if (old) c.addUsage(n, old);
    else c.addCombat('護盾', { usage: n });
  };

  defineCharacter('Invokation/Dahlia', {
    skills: [
      { name: '西風劍術 · 祭儀', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '聖浸的禮典', type: 'skill', cost: [['hydro', 3]], use(c) { c.damage(2, 'hydro'); c.addCombat('霧雨秘跡'); } },
      { name: '純耀的禱詠', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'hydro'); addShield(c, 2); c.addCombat('西風之眷'); } },
    ],
    entities: {
      '霧雨秘跡': {
        kind: 'combat', usage: 1, element: 'hydro',
        text: '敵方切換角色後：對敵方出戰角色造成1點水元素傷害。\n我方切換角色後：生成1個隨機基礎元素骰。\n可用次數：1',
        afterSwitch(c, e) {
          if (e.who === c.op.who) c.damage(1, 'hydro');
          else c.gainDice(1);
          c.consume();
        },
      },
      '西風之眷': {
        kind: 'combat', usage: 2, element: 'hydro',
        text: '我方角色受到傷害後：生成1層護盾。\n可用次數：2',
        afterDamage(c, d) {
          if (d.to !== c.me) return;
          addShield(c, 1);
          c.consume();
        },
      },
      '護盾': {
        kind: 'combat', usage: 1, stack: true, shield: true,
        text: '為我方出戰角色提供1點護盾。（可疊加）',
      },
    },
  });
}
