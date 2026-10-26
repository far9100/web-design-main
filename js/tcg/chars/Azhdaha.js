/* 若陀龍王（技能說明：art/Invokation/Azhdaha/skills.js）
   汲取的元素記在「磐岩百相 · 元素汲取」的 vars：current（目前汲取的元素）、types（汲取過的元素） */
{
  const EL_ZH = { cryo: '冰', hydro: '水', pyro: '火', electro: '雷' };
  const ABSORB = '磐岩百相 · 元素汲取';
  const current = (c, ch = c.char) => { const e = c.status(ABSORB, ch); return e ? e.vars.current : null; };
  /* 角色汲取 el 元素的力量：同時只能汲取一種；和目前不同的話生成1個元素骰 */
  const absorb = (c, ch, el) => {
    const e = c.status(ABSORB, ch);
    if (!e || !EL_ZH[el]) return false;
    const before = e.vars.current;
    e.vars.current = el;
    e.vars.count += 1;
    if (!e.vars.types.includes(el)) e.vars.types.push(el);
    c.touch(e);
    c.log(`若陀龍王汲取了${EL_ZH[el]}元素的力量`);
    if (before !== el) c.gainDice(1);
    return true;
  };
  /* 汲取元素後獲得的技能 */
  const elementSkill = (name, el) => ({
    name, type: 'skill', cost: [[el, 3]],
    available: c => current(c) === el,
    use(c) { c.damage(3, el); c.addStatus('磐岩百相 · 元素凝晶'); },
  });

  defineCharacter('Invokation/Azhdaha', {
    label(ch) {
      const e = ch.statuses.find(s => s.name === ABSORB);
      return e && e.vars.current ? `汲取：${EL_ZH[e.vars.current]}` : null;
    },
    skills: [
      { name: '碎岩衝撞', type: 'normal', cost: [['geo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '磅礴之氣', type: 'skill', cost: [['geo', 3]],
        use(c) {
          const e = c.status(ABSORB);
          const before = e ? e.vars.count : 0;
          const d = c.damage(3, 'geo');
          if (d && d.reaction === 'crystallize') absorb(c, c.char, d.with);
          if (!e || e.vars.count === before) c.addStatus('磐岩百相 · 元素凝晶');   // 本技能中沒有汲取元素
        } },
      elementSkill('霜刺破襲', 'cryo'),
      elementSkill('洪流重斥', 'hydro'),
      elementSkill('熾焰重斥', 'pyro'),
      elementSkill('霆雷破襲', 'electro'),
      { name: '山崩毀陣', type: 'burst', cost: [['geo', 3], ['energy', 2]],
        use(c) {
          const e = c.status(ABSORB);
          c.damage(4 + (e ? e.vars.types.length : 0), 'geo');      // 每汲取過一種元素 +1
        } },
      { name: '磐岩百相', type: 'passive', battleStart(c) { c.addStatus(ABSORB); } },
    ],
    entities: {
      '磐岩百相 · 元素汲取': {
        kind: 'status', element: 'geo',
        text: '角色可以汲取冰/水/火/雷元素的力量，然後根據所汲取的元素類型，獲得技能霜刺破襲/洪流重斥/熾焰重斥/霆雷破襲。（角色同時只能汲取一種元素，此狀態會記錄角色已汲取過的元素類型數量）\n角色汲取了一種和目前不同的元素後：生成1個所汲取元素類型的元素骰。',
        label: e => (e.vars.types && e.vars.types.length ? `${e.vars.types.length}種` : null),
        onAdd(c) { c.vars.current = null; c.vars.types = []; c.vars.count = 0; },
      },
      '磐岩百相 · 元素凝晶': {
        kind: 'status', element: 'geo',
        text: '角色受到冰/水/火/雷元素傷害後：如果角色目前未汲取該元素的力量，則移除此狀態，然後角色汲取對應元素的力量。',
        afterDamage(c, d) {
          if (d.target !== c.char || !EL_ZH[d.element] || current(c) === d.element) return;
          c.remove();
          absorb(c, c.char, d.element);
        },
      },
    },
  });
}
