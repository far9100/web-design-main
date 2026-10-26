/* 愚人眾·霜役人（技能說明：art/Invokation/Frost_Operative/skills.js） */
{
  /* 生命之契：角色身上已經有（不管是誰生成的）就疊加上去 */
  const addBond = (c, target, n) => {
    if (!target || !target.alive || n <= 0) return;
    const old = target.statuses.find(e => e.name === '生命之契');
    if (old) c.addUsage(n, old);
    else c.addStatus('生命之契', target, { usage: n });
  };

  defineCharacter('Invokation/Frost_Operative', {
    skills: [
      { name: '迅捷劍鋒', type: 'normal', cost: [['cryo', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '霜刃截擊', type: 'skill', cost: [['cryo', 3]], use(c) { c.damage(3, 'cryo'); } },
      { name: '掠襲之刺', type: 'burst', cost: [['cryo', 3], ['energy', 2]],
        use(c) { c.damage(5, 'cryo'); c.addStatus('掠襲銳勢'); } },
      /* 本技能最終傷害值：這次技能對敵人造成的傷害（減傷之後）裡最大的 */
      { name: '血契掠影', type: 'passive',
        beforeSkill(c, e) { if (e.char === c.char) c.vars.hit = 0; },
        afterDamage(c, d) {
          if (d.by === c.char && d.skillType && d.to !== c.me && !d.piercing) c.vars.hit = Math.max(c.vars.hit || 0, d.value);
        },
        afterSkill(c, e) {
          if (e.char !== c.char) return;
          const n = Math.min(5, (c.vars.hit || 0) - 2);
          c.vars.hit = 0;
          addBond(c, c.oppActive, n);
        } },
    ],
    entities: {
      '掠襲銳勢': {
        kind: 'status', duration: 2, element: 'cryo',
        text: '結束階段：對所有附屬有生命之契的敵方角色造成1點穿透傷害。\n持續回合：2',
        endPhase(c) {
          for (const ch of c.oppAlive()) if (ch.statuses.some(e => e.name === '生命之契')) c.pierce(1, ch);
        },
      },
      '生命之契': {
        kind: 'status', usage: 1, stack: true,
        text: '所附屬角色受到治療時：此效果每有1次可用次數，就消耗1次，以抵消1點所受到的治療。（無法抵消復甦或分配生命值引發的治療）\n可用次數：1（可疊加，沒有上限）。',
        healBonus(c, h) {
          if (h.target !== c.char || h.kind !== 'normal' || !(h.value > 0) || !(c.usage > 0)) return;
          const n = Math.min(c.usage, h.value);
          if (n >= h.value) h.cancel();
          else h.add(-n);
          c.consume(n);
        },
      },
    },
  });
}
