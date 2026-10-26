/* 達達利亞（技能說明：art/Invokation/Tartaglia/skills.js）
   遠程狀態、近戰狀態是達達利亞身上的狀態；斷流放在敵方角色身上（屬於對方） */
defineCharacter('Invokation/Tartaglia', {
  skills: [
    { name: '斷雨', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
    { name: '魔王武裝 · 狂瀾', type: 'skill', cost: [['hydro', 3]],
      use(c) {
        const ranged = c.status('遠程狀態');
        if (ranged) c.remove(ranged);
        c.addStatus('近戰狀態');
        const target = c.oppActive;
        c.damage(2, 'hydro', target);
        c.addStatus('斷流', target);
      } },
    { name: '極惡技 · 盡滅閃', type: 'burst', cost: [['hydro', 3], ['energy', 3]],
      use(c) {
        if (c.status('近戰狀態')) {                    // 近戰狀態 · 盡滅水光
          c.damage(7, 'hydro');
          return;
        }
        const target = c.oppActive;                    // 遠程狀態 · 魔彈一閃
        c.damage(5, 'hydro', target);
        c.gainEnergy(2);
        c.addStatus('斷流', target);
      } },
    { name: '遏浪', type: 'passive',
      battleStart(c) { c.addStatus('遠程狀態'); },
      /* 近戰狀態效果結束時，重新附屬遠程狀態 */
      entityRemoved(c, e) { if (e.host === c.char && e.entity.def === c.def('近戰狀態')) c.addStatus('遠程狀態'); } },
  ],
  entities: {
    '遠程狀態': {
      kind: 'status',
      text: '所附屬角色進行重擊後：目標角色附屬斷流。',
      afterSkill(c, e) { if (e.char === c.char && e.type === 'normal' && e.charged) c.addStatus('斷流', c.oppActive); },
    },
    '近戰狀態': {
      kind: 'status', duration: 2, element: 'hydro',
      text: '角色造成的物理傷害轉換為水元素傷害。\n角色進行重擊後：目標角色附屬斷流。\n角色對附屬有斷流的角色造成的傷害+1；\n角色對已附屬有斷流的角色使用技能後：對下一個敵方後臺角色造成1點穿透傷害（每回合至多2次）\n持續回合：2',
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('hydro'); },
      damageBonus(c, d) { if (d.by === c.char && c.status('斷流', d.target)) d.add(1); },
      beforeSkill(c) { c.vars.armed = true; },          // 這個技能開始前就在場上才算（生成它的狂瀾不觸發）
      afterSkill(c, e) {
        if (e.char !== c.char || !c.vars.armed) return;
        const target = c.oppActive;
        if (e.type === 'normal' && e.charged) c.addStatus('斷流', target);
        const next = c.next(target);
        if (target.alive && c.status('斷流', target) && next && c.perRound('穿透', 2)) c.pierce(1, next);
      },
    },
    '斷流': {
      kind: 'status', element: 'hydro',
      text: '所附屬角色被擊倒後：對所在陣營的出戰角色附屬「斷流」。\n（處於「近戰狀態」的達達利亞攻擊所附屬角色時，會造成額外傷害。）',
      hostDefeated(c) {
        const active = c.active;
        if (active && active.alive) c.addStatus('斷流', active);
        else c.addCombat('斷流（轉移）');               // 被擊倒的是出戰角色：選好新的出戰角色後再附屬
      },
    },
    '斷流（轉移）': {
      kind: 'combat', hidden: true,
      text: '選出新的出戰角色後：對其附屬斷流。',
      afterSwitch(c, e) {
        if (e.who !== c.me.who) return;
        c.addStatus('斷流', e.to);
        c.remove();
      },
    },
  },
});
