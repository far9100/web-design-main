/* 希格雯（技能說明：art/Invokation/Sigewinne/skills.js）
   激癒水球是「抽到此牌時」觸發的牌：觸發後就從手牌拿掉（不算捨棄、也不能打出） */
{
  /* 生命之契：角色身上已經有（不管是誰生成的）就疊加上去 */
  const addBond = (c, target, n) => {
    if (!target || !target.alive || n <= 0) return;
    const old = target.statuses.find(e => e.name === '生命之契');
    if (old) c.addUsage(n, old);
    else c.addStatus('生命之契', target, { usage: n });
  };
  /* 源水之滴：那維萊特也會生成，場上已經有（不管是誰的定義）就加在那一個上 */
  const addDrop = (c, n) => {
    const old = c.me.combat.find(e => e.name === '源水之滴');
    if (old) c.addUsage(n, old);
    else c.addCombat('源水之滴', { usage: n });
  };
  const vanish = (c, card) => {
    const i = c.hand.indexOf(card);
    if (i >= 0) c.hand.splice(i, 1);
  };

  defineCharacter('Invokation/Sigewinne', {
    skills: [
      { name: '標靶治療', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '彈跳水療法', type: 'skill', cost: [['hydro', 3]],
        use(c) {
          c.createCard('激癒水球 · 大', { at: 2 });           // 我方牌庫頂部第3張牌的位置
          addBond(c, c.char, 3);
        } },
      { name: '過飽和心意注射', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
        use(c) { c.damage(2, 'hydro'); c.prepare('滿滿心意藥劑衝擊'); } },
      { name: '細緻入微的診療', type: 'passive',
        /* 我方角色身上的生命之契被完全移除後：該角色最大生命值+1（每位角色最多 3 次；角色被擊倒而移除的不算） */
        entityRemoved(c, e) {
          const ch = e.host;
          if (e.entity.name !== '生命之契' || e.who !== c.me.who || !ch || !ch.alive) return;
          const key = `bond:${ch.uid}`;
          if ((c.vars[key] || 0) >= 3) return;
          c.vars[key] = (c.vars[key] || 0) + 1;
          c.banner();
          c.addMaxHp(1, ch, { heal: true });
        },
        afterSwitch(c, e) {
          if (e.who !== c.me.who || e.to !== c.char) return;
          const drop = c.me.combat.find(x => x.name === '源水之滴');
          if (!drop) return;
          c.consume(1, drop);
          c.gainEnergy(1);
        } },
      { name: '滿滿心意藥劑衝擊', type: 'burst', prepared: true, use(c) { c.damage(2, 'hydro'); } },
    ],
    entities: {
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
      /* 和那維萊特的源水之滴一樣（那維萊特不在牌組裡時也要能生成） */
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
    cards: {
      '激癒水球 · 大': {
        kind: 'event', cost: [['same', 0]], canPlay: () => false,
        text: '抽到此牌時：治療我方出戰角色3點。生成1張激癒水球 · 中，將其置於對方牌庫頂部第2張牌的位置。',
        onDraw(c, card) {
          vanish(c, card);
          c.heal(3, c.active);
          c.createCard('激癒水球 · 中', { at: 1 }, c.op);
        },
      },
      '激癒水球 · 中': {
        kind: 'event', cost: [['same', 0]], canPlay: () => false,
        text: '抽到此牌時：對所在陣營的出戰角色造成2點水元素傷害。生成1張激癒水球 · 小，將其置於對方牌庫頂部。',
        onDraw(c, card) {
          vanish(c, card);
          c.damage(2, 'hydro', c.active);
          c.createCard('激癒水球 · 小', 'top', c.op);
        },
      },
      '激癒水球 · 小': {
        kind: 'event', cost: [['same', 0]], canPlay: () => false,
        text: '抽到此牌時：治療所有我方角色1點，生成源水之滴。',
        onDraw(c, card) {
          vanish(c, card);
          c.healAll(1);
          addDrop(c, 1);
        },
      },
    },
  });
}
