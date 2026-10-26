/* 閒雲（技能說明：art/Invokation/Xianyun/skills.js） */
defineCharacter('Invokation/Xianyun', {
  skills: [
    { name: '清風散花詞', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '朝起鶴雲', type: 'skill', cost: [['anemo', 3]],
      use(c) { c.damage(1, 'anemo'); c.addCombat('步天梯'); c.addStatus('閒雲衝擊波'); } },
    { name: '暮集竹星', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) { c.damage(1, 'anemo'); c.healAll(1); c.createCard('竹星'); } },
  ],
  entities: {
    '步天梯': {
      kind: 'combat', usage: 1, stack: 2, element: 'anemo',
      text: '我方執行「切換角色」行動時：少花費1個元素骰。\n可用次數：1（可疊加，最多疊加到2次）',
      cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.reduce(1, () => c.consume()); },
    },
    '閒雲衝擊波': {
      kind: 'status', usage: 1, stack: 2, element: 'anemo',
      text: '我方切換到所附屬角色後：造成1點風元素傷害。\n可用次數：1（可疊加，最多疊加到2次）',
      afterSwitch(c, e) {
        if (e.who !== c.me.who || e.to !== c.char) return;
        c.damage(1, 'anemo');
        c.consume();
      },
    },
    /* 竹星的特技仙力助推給的效果（說明裡沒有名字，用特技的名稱） */
    '仙力助推': {
      kind: 'status', element: 'anemo',
      text: '所附屬角色下次普通攻擊視為下落攻擊，傷害+1，並且技能結算後造成1點風元素傷害。',
      cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'normal') q.plunging = true; },
      damageBonus(c, d) { if (d.by === c.char && d.skillType === 'normal') d.add(1); },
      afterSkill(c, e) {
        if (e.char !== c.char || e.type !== 'normal') return;
        c.damage(1, 'anemo');
        c.remove();
      },
    },
  },
  cards: {
    '竹星': {
      kind: 'equip', cost: [['same', 0]], target: 'own',
      text: '特技：仙力助推\n可用次數：2\n（角色最多裝備1個特技）\n仙力助推：治療所附屬角色2點，並使其下次普通攻擊視為下落攻擊，傷害+1，並且技能結算後造成1點風元素傷害。',
      entity: {
        kind: 'equip', slot: 'technique', usage: 2, element: 'anemo',
        text: '特技：仙力助推\n可用次數：2\n（角色最多裝備1個特技）\n仙力助推：治療所附屬角色2點，並使其下次普通攻擊視為下落攻擊，傷害+1，並且技能結算後造成1點風元素傷害。',
        technique: {
          name: '仙力助推', cost: [['same', 1]],
          use(c) {
            c.heal(2, c.char);
            c.addStatus('仙力助推', c.char);
            c.consume();
          },
        },
      },
    },
  },
});
