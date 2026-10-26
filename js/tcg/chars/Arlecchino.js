/* 阿蕾奇諾（技能說明：art/Invokation/Arlecchino/skills.js） */
defineCharacter('Invokation/Arlecchino', {
  skills: [
    { name: '斬首之邀', type: 'normal', cost: [['pyro', 1], ['same', 2]],
      use(c) {
        /* 消耗目標至多3層生命之契，提高等量傷害 */
        const pact = c.status('生命之契', c.oppActive);
        const n = pact ? Math.min(3, pact.usage) : 0;
        if (n) c.consume(n, pact);
        c.damage(2 + n);
      } },
    { name: '萬相化灰', type: 'skill', cost: [['pyro', 3]],
      use(c) {
        c.addOppCombat('血償勒令', { vars: { arle: c.char.uid } });
        c.damage(2, 'pyro');
      } },
    { name: '厄月將升', type: 'burst', cost: [['pyro', 3], ['energy', 3]],
      use(c) {
        /* 官方是技能結算完才處理「受到傷害後」：這次傷害觸發血償勒令附屬的生命之契不算在「移除」裡，治療後才附屬 */
        const before = c.status('生命之契');
        const n = before ? before.usage : 0;
        c.damage(4, 'pyro');
        const now = c.status('生命之契');
        const added = now ? now.usage - n : 0;
        if (now) c.remove(now);
        if (n) c.heal(n, c.char);
        if (added > 0) c.addStatus('生命之契', c.char, { usage: added });
      } },
    { name: '唯厄月可知曉', type: 'passive',
      healBonus(c, h) {
        if (h.target === c.char && !(h.skill && h.skill.name === '厄月將升')) h.cancel();
      },
      damageElement(c, d) {
        if (d.by === c.char && d.element === 'physical' && c.status('生命之契')) d.setElement('pyro');
      } },
  ],
  entities: {
    /* 放在敵方場上：c.me 是敵方，「敵方阿蕾奇諾」是 c.op 那邊生成它的阿蕾奇諾 */
    '血償勒令': {
      kind: 'combat', usage: 3, element: 'pyro',
      text: '我方角色受到傷害後：我方受到傷害的角色和敵方阿蕾奇諾均附屬2層生命之契。\n可用次數：3',
      afterDamage(c, d) {
        if (d.to !== c.me) return;
        c.consume();
        c.addStatus('生命之契', d.target, { usage: 2 });
        const arle = c.op.chars.find(ch => ch.uid === c.vars.arle);
        if (arle && arle.alive) c.addStatus('生命之契', arle, { usage: 2 });
      },
    },
    '生命之契': {
      kind: 'status', usage: 1, stack: true, element: 'pyro',
      text: '所附屬角色受到治療時：此效果每有1次可用次數，就消耗1次，以抵消1點所受到的治療。（無法抵消復甦或分配生命值引發的治療）\n可用次數：1（可疊加，沒有上限）',
      healBonus(c, h) {
        if (h.target !== c.char || h.canceled || h.kind !== 'normal') return;
        const n = Math.min(c.usage, h.value, c.char.maxHp - c.char.hp);    // 只抵消真的會回復的部分
        if (n <= 0) return;
        h.add(-n);
        c.consume(n);
      },
    },
  },
});
