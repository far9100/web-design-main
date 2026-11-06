/* 伊法（技能說明：art/invokation/ifa/skills.js） */
defineCharacter('invokation/ifa', {
  skills: [
    { name: '祛風妙儀', type: 'normal', cost: [['anemo', 1], ['same', 2]], use(c) { c.damage(1, 'anemo'); } },
    { name: '空天疾護', type: 'skill', cost: [['anemo', 2]],
      canUse: c => !c.inNightsoul(),                     // 角色進入夜魂加持後不可使用此技能
      use(c) {
        c.damage(1, 'anemo');
        c.enterNightsoul(2);
        c.equip('咔庫庫');
      } },
    { name: '復合鎮靜域', type: 'burst', cost: [['anemo', 3], ['energy', 2]],
      use(c) {
        const d = c.damage(2, 'anemo');
        c.heal(2, c.mostHurt());
        const foe = c.oppActive;
        if (d && d.reaction === 'swirl' && foe && foe.alive) c.addStatus('鎮靜標記', foe, { vars: { element: d.with } });
      } },
  ],
  entities: {
    '咔庫庫': {
      kind: 'equip', slot: 'technique', element: 'anemo',
      text: '特技：援護射擊\n所附屬角色「夜魂值」為0時，棄置此牌。此牌被棄置時，所附屬角色結束夜魂加持。\n援護射擊：消耗1點「夜魂值」，對上一個敵方角色造成1點風元素傷害，並治療我方受傷最多的角色2點。',
      technique: {
        name: '援護射擊', cost: [['same', 2]],
        canUse: c => c.nightsoul() >= 1,
        use(c) {
          c.useNightsoul(1);
          const foe = c.oppActive;
          c.damage(1, 'anemo', (foe && c.prev(foe)) || foe);   // 上一個敵方角色（只剩出戰角色就打它）
          c.heal(2, c.mostHurt());
        },
      },
      /* 夜魂值為0（夜魂加持移除）時棄置此牌 */
      entityRemoved(c, e) { if (e.entity.host === c.char && e.entity.name === '夜魂加持') c.remove(); },
      onRemove(c) { c.exitNightsoul(c.char); },
    },
    /* 附屬在敵方出戰角色身上（屬於對方）：vars.element 是被擴散的元素 */
    '鎮靜標記': {
      kind: 'status', usage: 1, element: 'anemo',
      text: '所在陣營選擇行動前：對所附屬角色造成2點對應元素傷害，可用次數1。',
      label: e => ({ cryo: '冰', hydro: '水', pyro: '火', electro: '雷' })[e.vars.element] || null,
      turnStart(c, e) {
        if (e.who !== c.me.who) return;
        c.damage(2, c.vars.element || 'anemo', c.char);
        c.consume();
      },
    },
  },
});
