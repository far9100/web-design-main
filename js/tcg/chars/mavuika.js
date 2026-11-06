/* 瑪薇卡（技能說明：art/invokation/mavuika/skills.js）
   戰意記在角色的 vars.spirit（最多6點）；元素爆發燔天之時不用充能，改為消耗全部戰意（energyCost），至少要有1點。
   燔天之時在 wiki 的 kind 是空的（不是 burst），這裡還是寫成元素爆發 */
{
  const MAV = 'invokation/mavuika';
  const gainSpirit = ch => { ch.vars.spirit = Math.min(6, (ch.vars.spirit || 0) + 1); };

  /* 馳輪車：僅瑪薇卡可用 */
  const onlyMavuika = {
    target: 'own',
    canPlay: c => c.alive().some(ch => ch.path === MAV),
    canTarget: (c, ch) => ch.path === MAV,
  };

  /* 諸火武裝 · 焚曜之環：我方其他角色普通攻擊或特技後 */
  const ring = (c, user) => {
    const mav = c.chars.find(ch => ch.uid === c.vars.mav);
    if (!mav || !mav.alive || user === mav) return;
    if (!c.inNightsoul(mav)) { c.remove(); return; }
    /* 夜魂值用完會退出夜魂加持、狀態跟著銷毀；本次傷害仍結算。 */
    c.useNightsoul(1, mav);
    c.damage(1, 'pyro');
  };

  defineCharacter(MAV, {
    init(ch) { ch.vars.spirit = 0; },
    label: ch => `戰意 ${ch.vars.spirit || 0}/6`,
    skills: [
      { name: '以火織命', type: 'normal', cost: [['pyro', 1], ['same', 2]], use(c) { c.damage(2); } },
      { name: '稱名之刻', type: 'skill', cost: [['pyro', 3]],
        use(c) {
          c.enterNightsoul(2);
          c.pick(['馳輪車 · 躍升', '馳輪車 · 涉渡', '馳輪車 · 疾馳'], (c2, name) => c2.createCard(name));
        } },
      { name: '燔天之時', type: 'burst', cost: [['pyro', 4]],
        canUse: c => (c.char.vars.spirit || 0) > 0,
        energyCost(c) {                                    // 消耗自身全部戰意
          c.char.vars.spent = c.char.vars.spirit || 0;
          c.char.vars.spirit = 0;
        },
        use(c) {
          const n = c.char.vars.spent || 0;
          c.char.vars.spent = 0;
          c.enterNightsoul(1);
          c.damage(n, 'pyro');
          if (n >= 6) c.addStatus('死生之爐');
        } },
      { name: '戰意', type: 'passive',                     // 角色不會獲得充能：充能上限是 0
        afterSkill(c, e) {
          if (e.who !== c.me.who) return;
          if (e.type === 'normal') gainSpirit(c.char);
          if (e.char === c.char && (e.type === 'skill' || e.type === 'burst')) {
            c.addCombat('諸火武裝 · 焚曜之環', { vars: { mav: c.char.uid } });
          }
        },
        nightsoulUse(c, e) { if (e.char.owner === c.me) gainSpirit(c.char); },
      },
      /* 疾馳準備的技能。原文只有「行動階段開始時：生成2個萬能元素骰」：放出來後，下一個行動階段開始時得到2顆骰子 */
      { name: '馳輪車 · 疾馳', type: 'skill', prepared: true,
        use(c) { c.addCombat('馳輪車 · 疾馳（生效中）'); } },
    ],
    entities: {
      '馳輪車 · 疾馳（生效中）': {
        kind: 'combat',
        text: '下次行動階段開始時：生成2個萬能元素骰，然後移除此效果。',
        actionPhaseStart(c) { c.gainDice(2); c.remove(); },
      },
      '諸火武裝 · 焚曜之環': {
        kind: 'combat', element: 'pyro',
        text: '我方其他角色使用「普通攻擊」或特技後：消耗瑪薇卡1點「夜魂值」，造成1點火元素傷害。（瑪薇卡退出夜魂加持後銷毀）',
        afterSkill(c, e) { if (e.who === c.me.who && e.type === 'normal') ring(c, e.char); },
        afterTechnique(c, e) { if (e.who === c.me.who) ring(c, e.char); },
        entityRemoved(c, e) {                              // 瑪薇卡退出夜魂加持（被擊倒也是）
          if (e.entity.def === c.def('夜魂加持') && e.host && e.host.uid === c.vars.mav) c.remove();
        },
      },
      '死生之爐': {
        kind: 'status', usage: 2, element: 'pyro',
        text: '我方全體角色的技能不消耗「夜魂值」。\n我方全體角色「普通攻擊」造成的傷害+1。\n可用次數：2',
        nightsoulCost(c, e) {
          if (e.char.owner !== c.me || e.value <= 0) return;
          const saved = e.value;
          e.value = 0;
          c.consume(saved);
        },
        damageBonus(c, d) {
          if (d.from !== c.me || !d.by || d.skillType !== 'normal') return;
          d.add(1);
          c.consume();
        },
      },
    },
    cards: {
      '馳輪車 · 躍升': {
        kind: 'equip', ...onlyMavuika, cost: [['same', 3]],
        text: '此牌被捨棄後：對敵方出戰角色造成1點火元素傷害。\n特技：躍升\n（僅瑪薇卡可用）\n可用次數：2\n（角色最多裝備1個「特技」）',
        onDiscard(c) { c.damage(1, 'pyro'); },             // 從手牌被捨棄
        entity: {
          kind: 'equip', slot: 'technique', usage: 2, element: 'pyro',
          text: '此牌被捨棄後：對敵方出戰角色造成1點火元素傷害。\n特技：躍升\n可用次數：2',
          onRemove(c) { c.damage(1, 'pyro'); },            // 用完、被別的特技換掉、角色被擊倒：都是從場上棄置
          technique: {
            name: '躍升', cost: [['same', 1]],
            canUse: c => c.nightsoul(c.char) >= 1,
            use(c) {
              c.useNightsoul(1, c.char);
              c.damage(4, 'pyro');
              c.consume();
            },
          },
        },
      },
      '馳輪車 · 涉渡': {
        kind: 'equip', ...onlyMavuika, cost: [['same', 2]],
        text: '此卡牌被打出時：隨機觸發我方1個「召喚物」的「結束階段」效果。\n特技：涉渡\n（僅瑪薇卡可用）\n可用次數：2\n（角色最多裝備1個「特技」）',
        play(c) {
          const summon = c.random(c.me.summons.filter(s => typeof s.def.endPhase === 'function'));
          if (summon) c.triggerEntity(summon, 'endPhase');
        },
        entity: {
          kind: 'equip', slot: 'technique', usage: 2, element: 'pyro',
          text: '特技：涉渡\n可用次數：2',
          technique: {
            name: '涉渡', cost: [], fast: true,              // 此技能施放後，我方可繼續行動
            use(c) {
              c.switchNext();
              /* 將2個元素骰轉換為萬能元素：骰子本來就都是萬能骰子 */
              c.consume();
            },
          },
        },
      },
      '馳輪車 · 疾馳': {
        kind: 'equip', ...onlyMavuika, cost: [['any', 1]],
        text: '此卡牌可使用次數為0時：抽4張牌。\n特技：疾馳\n（僅瑪薇卡可用）\n可用次數：2\n（角色最多裝備1個「特技」）',
        entity: {
          kind: 'equip', slot: 'technique', usage: 2, element: 'pyro',
          text: '此卡牌可使用次數為0時：抽4張牌。\n特技：疾馳\n可用次數：2',
          technique: {
            name: '疾馳', cost: [['same', 2]],
            canUse: c => c.nightsoul(c.char) >= 1,
            use(c) {
              c.useNightsoul(1, c.char);
              c.prepare('馳輪車 · 疾馳');
              c.consume();
              if (c.entity.usage <= 0) c.draw(4);
            },
          },
        },
      },
    },
  });
}
