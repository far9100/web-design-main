/* 希諾寧（技能說明：art/Invokation/Xilonen/skills.js）
   刃輪裝束是特技裝備；「源音取樣」的層數是狀態的可用次數。
   受到的X元素傷害增加：持續1回合，期間所有對應元素傷害+1。 */
{
  const SAMPLES = [['geo', '岩'], ['pyro', '火'], ['hydro', '水'], ['cryo', '冰'], ['electro', '雷']];
  const sampleName = zh => `「源音取樣」 · ${zh}`;
  const sample = (el, zh) => ({
    kind: 'status', usage: 1, element: el,
    text: `回合開始時：如果所附屬角色擁有2點「夜魂值」，則在敵方場上生成受到的${zh}元素傷害增加。啟動全部「源音取樣」後，消耗2點「夜魂值」。`,
  });
  const vulnerable = (el, zh) => ({
    kind: 'combat', duration: 1, element: el,
    text: `我方受到的${zh}元素傷害+1。\n持續回合：1`,
    damageBonus(c, d) {
      if (d.to === c.me && d.element === el) {
        d.add(1);
      }
    },
  });
  const entities = {
    '刃輪裝束': {
      kind: 'equip', slot: 'technique', element: 'geo',
      text: '所附屬角色造成的物理傷害變為岩元素傷害。\n特技：高速騰躍\n所附屬角色「夜魂值」為0時，棄置此牌。此牌被棄置時，所附屬角色結束夜魂加持。',
      technique: {
        name: '高速騰躍', cost: [['same', 2]],
        canUse(c) { return c.nightsoul() >= 1; },
        use(c) { c.useNightsoul(1); c.draw(3); },
      },
      damageElement(c, d) { if (d.by === c.char && d.element === 'physical') d.setElement('geo'); },
      nightsoulUse(c, e) { if (e.char === c.char && c.nightsoul() <= 0) c.remove(); },
      entityRemoved(c, e) { if (e.host === c.char && e.entity.name === '夜魂加持') c.remove(); },
      onRemove(c) { c.exitNightsoul(); },
    },
  };
  for (const [el, zh] of SAMPLES) {
    entities[sampleName(zh)] = sample(el, zh);
    entities[`受到的${zh}元素傷害增加`] = vulnerable(el, zh);
  }
  const layers = (c, zh) => { const e = c.status(sampleName(zh)); return e ? e.usage : 0; };

  defineCharacter('Invokation/Xilonen', {
    skills: [
      { name: '銳鋒攫獵', type: 'normal', cost: [['geo', 1], ['same', 2]],
        use(c) { c.damage(2); if (c.inNightsoul()) c.gainNightsoul(1); } },
      { name: '音火鍛淬', type: 'skill', cost: [['geo', 2]],
        canUse(c) { return !c.inNightsoul(); },            // 進入夜魂加持後不可使用
        use(c) { c.equip('刃輪裝束'); c.enterNightsoul(1); } },
      { name: '豹烈律動！', type: 'burst', cost: [['geo', 3], ['energy', 2]],
        use(c) {
          const geo = layers(c, '岩');
          const others = SAMPLES.slice(1).reduce((n, [, zh]) => n + layers(c, zh), 0);
          c.damage(2, 'geo');
          c.draw(1 + geo);
          c.heal(1 + others, c.mostHurt());
        } },
      { name: '「源音取樣」', type: 'passive',
        /* 3層岩；我方有火、水、冰、雷角色的話，各把1層岩轉成那個元素 */
        battleStart(c) {
          const turned = SAMPLES.slice(1).filter(([el]) => c.chars.some(ch => ch.element === el));
          c.addStatus(sampleName('岩'), c.char, { usage: 3 - turned.length });
          for (const [, zh] of turned) c.addStatus(sampleName(zh), c.char, { usage: 1 });
        },
        actionPhaseStart(c) {
          if (c.nightsoul() < 2) return;
          const list = SAMPLES.filter(([, zh]) => c.status(sampleName(zh)));
          if (!list.length) return;
          c.banner();
          for (const [, zh] of list) c.addOppCombat(`受到的${zh}元素傷害增加`);
          c.useNightsoul(2);
        } },
    ],
    entities,
  });
}
