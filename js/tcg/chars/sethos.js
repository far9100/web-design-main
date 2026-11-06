/* 賽索斯（技能說明：art/invokation/sethos/skills.js） */
defineCharacter('invokation/sethos', {
  skills: [
    { name: '王家葦箭術', type: 'normal', cost: [['electro', 1], ['same', 2]], noEnergy: true,   // 被動：普通攻擊不會獲得充能
      use(c) { c.damage(2); } },
    { name: '古儀 · 鳴砂掣雷', type: 'skill', cost: [['electro', 2]],
      use(c) {
        c.apply('electro', c.oppActive);
        c.switchNext();
        c.addStatus('轟雷凝集');
      } },
    { name: '秘儀 · 瞑光貫影', type: 'burst', cost: [['electro', 3], ['energy', 4]],
      use(c) { c.damage(3, 'electro'); c.addStatus('寂想瞑影'); } },
    { name: '黑鳶的密喻', type: 'passive',
      afterSkill(c, e) {
        if (e.char !== c.char || e.type !== 'normal' || c.char.energy <= 0) return;
        const n = c.char.energy;
        c.loseEnergy(n);
        c.pierce(n + 1, c.lowestHp(c.op));
        if (c.status('巡日塔門書') && c.perRound('巡日塔門書')) c.gainEnergy(1);   // 巡日塔門書（天賦）：失去充能後獲得1點（每回合1次）
      } },
  ],
  entities: {
    '轟雷凝集': {
      kind: 'status', usage: 1, element: 'electro',
      text: '我方角色引發雷元素相關反應後：所附屬角色獲得1點充能。\n可用次數：1',
      reaction(c, d) {
        if (d.from !== c.me || d.to === c.me) return;
        const byChar = d.by || (d.applied && d.source && d.source.maxHp != null);   // 角色的技能（附著也算）
        if (!byChar || (d.element !== 'electro' && d.with !== 'electro')) return;
        c.gainEnergy(1, c.char);
        c.consume();
      },
    },
    '寂想瞑影': {
      kind: 'status', duration: 2, element: 'electro',
      text: '所附屬角色使用普通攻擊時：造成的物理傷害變為雷元素傷害，傷害+1，少花費1個無色元素，並且對敵方生命值最低的角色造成1點穿透傷害。\n持續回合：2',
      cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'normal') q.reduce(1); },
      damageElement(c, d) {
        if (d.by === c.char && d.skillType === 'normal' && d.element === 'physical') d.setElement('electro');
      },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
      /* 普通攻擊的那一下打完：再對生命值最低的敵人造成1點穿透傷害 */
      afterDamage(c, d) {
        if (d.by === c.char && d.skillType === 'normal' && !d.piercing && d.to !== c.me) c.pierce(1, c.lowestHp(c.op));
      },
    },
  },
});
