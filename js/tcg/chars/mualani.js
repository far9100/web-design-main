/* 瑪拉妮（技能說明：art/invokation/mualani/skills.js） */
defineCharacter('invokation/mualani', {
  skills: [
    { name: '降溫處理', type: 'normal', cost: [['hydro', 1], ['same', 2]], use(c) { c.damage(1, 'hydro'); } },
    { name: '踏鯊破浪', type: 'skill', cost: [['hydro', 2]],
      canUse(c) { return !c.inNightsoul(); },
      use(c) { c.equip('咬咬鯊魚'); c.enterNightsoul(2); } },
    { name: '爆瀑飛彈', type: 'burst', cost: [['hydro', 3], ['energy', 2]],
      use(c) { c.damage(2, 'hydro'); c.summon('鯊鯊飛彈'); } },
  ],
  entities: {
    '咬咬鯊魚': {
      kind: 'equip', slot: 'technique', element: 'hydro',
      text: '雙方切換角色後，且瑪拉妮為出戰角色時：消耗1點「夜魂值」，使敵方出戰角色附屬啃咬目標。\n特技：鯊鯊衝浪板\n所附屬角色「夜魂值」為0時，棄置此牌；此牌被棄置時，所附屬角色結束夜魂加持。',
      technique: {
        name: '鯊鯊衝浪板', cost: [['hydro', 1]],
        use(c) {
          if (!c.standby().length) c.useNightsoul(1);        // 我方後臺角色均被擊倒：額外消耗1點夜魂值
          c.switchPrev();
          c.addStatus('啃咬目標', c.oppActive);
        },
      },
      afterSwitch(c) {
        if (c.isActive && c.useNightsoul(1)) c.addStatus('啃咬目標', c.oppActive);
      },
      nightsoulUse(c, e) { if (e.char === c.char && c.nightsoul() === 0) c.remove(); },
      onRemove(c) { c.exitNightsoul(); },
    },
    /* 附屬在敵方角色身上（屬於對方） */
    '啃咬目標': {
      kind: 'status', usage: 1, stack: true, element: 'hydro',
      text: '受到瑪拉妮或鯊鯊飛彈傷害時：移除此效果，每層使此傷害+2。\n（層數可疊加，沒有上限）',
      damageBonus(c, d) {
        const src = d.source;
        const byMualani = (d.by && d.by.path === 'invokation/mualani') || (src && (src.path === 'invokation/mualani' || (src.kind === 'summon' && src.name === '鯊鯊飛彈')));
        if (d.target !== c.char || !byMualani) return;
        d.add(2 * c.usage);
        c.remove();
      },
    },
    '鯊鯊飛彈': {
      kind: 'summon', usage: 2, stack: true, element: 'hydro',
      text: '結束階段：造成2點水元素傷害。\n可用次數：2（可疊加，沒有上限）',
      endPhase(c) { c.damage(2, 'hydro'); c.consume(); },
    },
  },
});
