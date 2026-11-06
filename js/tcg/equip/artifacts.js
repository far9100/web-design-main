/* ============================================================
   七聖召喚：事件骰子的裝備貼紙——聖遺物（defineEquip，js/tcg/engine.js；改寫規則見 common.js 開頭）
   任何角色都能裝；角色最多裝備 1 件聖遺物，新的換掉舊的。
   不做：浮溯之玨、靈光明爍之心、沙王的投影、來歆餘響（靠抽牌、手牌）；惡龍的單片鏡、水仙之夢（靠「冒險」）；
   角鬥士的凱旋（「手牌不多於2張」變成永遠成立，照 js/tcg/content.js 的慣例不做）；
   繁中 wiki 沒有說明的新卡照英文原文翻成同樣的寫法；抽牌、「或裝備天賦」的那一句拿掉。
   累積的東西（海染泡沫、報酬、花冠水晶…）、「下次…」留著的效果記在 c.vars，圖示上的字（label）顯示出來。
   整個檔包在一個區塊裡：小工具只在這個檔用，不和別的檔撞名。要在 common.js 之後載入
   ============================================================ */
{
  /* ---------- 聖遺物生成的狀態（名稱不能和裝備撞名，defineEquip 會擋） ---------- */
  defineShared('重嶂不移', {
    kind: 'status', shield: true, usage: 2,
    text: '提供2點護盾，保護所附屬的角色。',
  });

  defineShared('高效切換', {
    kind: 'combat', usage: 1, stack: true,
    text: '我方下次執行「切換角色」行動時：少花費1個骰子。（可疊加，沒有上限）',
    cost(c, q) { if (q.kind === 'switch' && q.who === c.me.who) q.reduce(1, () => c.consume()); },
  });

  defineShared('宗室面具（生效中）', {
    kind: 'combat', usage: 1, duration: 1,
    text: '本回合中，我方角色下次造成的傷害+1。\n可用次數：1\n持續回合：1',
    damageBonus(c, d) { if (d.from === c.me && d.by && !d.piercing) { d.add(1); c.consume(); } },
  });

  defineShared('昔日宗室之儀（生效中）', {
    kind: 'combat', usage: 3,
    text: '我方角色接下來3次造成的傷害+1。\n可用次數：3',
    damageBonus(c, d) { if (d.from === c.me && d.by && !d.piercing) { d.add(1); c.consume(); } },
  });

  /* 附屬在敵方角色身上（失冕的寶冠）：受到的下一次傷害 +1，穿透傷害不吃加成，所以不算 */
  defineShared('失冕的寶冠（生效中）', {
    kind: 'status', usage: 1,
    text: '所附屬角色下次受到的傷害+1。\n可用次數：1',
    damageBonus(c, d) { if (d.target === c.char && !d.piercing) { d.add(1); c.consume(); } },
  });

  /* ---------- 小工具 ---------- */
  /* 治療的來源是聖遺物（「受到聖遺物以外的治療後」用；afterHeal 的 e.source 是治療的實體或角色） */
  const isArtifactSource = src => Boolean(src && src.kind === 'equip' && src.def && src.def.slot === 'artifact');
  /* 引發元素反應的角色：透過傷害的話是用技能造成傷害的角色（d.by）；不透過傷害附著的話是技能裡附著的那位角色
     （狀態、召喚物造成或附著的不算角色引發） */
  const reactingChar = d => d.by || (d.applied && d.source && d.source.path && !d.source.kind ? d.source : null);
  /* 「草元素傷害或發生了草元素相關反應」：綻放、燃燒、原激化、月綻放 */
  const DENDRO_REACTIONS = ['bloom', 'burning', 'quicken', 'lunarBloom'];
  const isDendroHit = d => d.element === 'dendro' || DENDRO_REACTIONS.includes(d.reaction);
  /* 所附屬角色的特技造成的傷害（特技的傷害 d.by 是 null，來源是那件特技裝備） */
  const techniqueHit = (c, d) => Boolean(d.source && d.source.def && d.source.def.technique && d.source.host === c.char);
  /* 改 c.vars 的一個值：有變才讓畫面更新（圖示上的字） */
  const mark = (c, key, value) => { if (c.vars[key] !== value) { c.vars[key] = value; c.touch(); } };

  /* 點數最小的 n 個骰子變成 6 點（「將2個元素骰轉換為萬能元素」）：p.dice 照引擎的慣例保持大到小排好，畫面播轉換的動畫 */
  const raiseLowestDice = (c, n) => {
    const p = c.me;
    const dice = sortValues(p.dice);
    let changed = 0;
    for (let i = Math.max(0, dice.length - n); i < dice.length; i++) {
      if (dice[i] !== 6) { dice[i] = 6; changed += 1; }
    }
    p.dice = sortValues(dice);
    if (changed) emit(c.g, 'dice', { who: p.who, op: 'convert', values: Array(changed).fill(6) });
    return changed;
  };

  /* ---------- 元素聖遺物：所附屬角色是那種元素時，使用技能少花費 1 個骰子（每回合1次）；四件套的另外 2 個骰子初始總是 6 點 ---------- */
  const elementalSet = (id, name, element, full) => defineEquip(id, {
    kind: 'artifact', name,
    text: `所附屬角色是${ELEMENT_NAMES[element]}元素角色時：使用技能少花費1個骰子。（每回合1次）` + (full ? '\n擲骰階段：2個骰子初始總是擲出6點。' : ''),
    entity: Object.assign(
      { cost(c, q) { costCut(c, q, { element }); } },
      full ? { rollPhase(c, r) { fixSixes(c, r, 2); } } : {}),
  });

  elementalSet('broken-rimes-echo', '破冰踏雪的回音', 'cryo', false);
  elementalSet('blizzard-strayer', '冰風迷途的勇士', 'cryo', true);
  elementalSet('wine-stained-tricorne', '酒漬船帽', 'hydro', false);
  elementalSet('heart-of-depth', '沉淪之心', 'hydro', true);
  elementalSet('witchs-scorching-hat', '焦灼的魔女帽', 'pyro', false);
  elementalSet('crimson-witch-of-flames', '熾烈的炎之魔女', 'pyro', true);
  elementalSet('thunder-summoners-crown', '喚雷的頭冠', 'electro', false);
  elementalSet('thundering-fury', '如雷的盛怒', 'electro', true);
  elementalSet('viridescent-venerers-diadem', '翠綠的獵人之冠', 'anemo', false);
  elementalSet('viridescent-venerer', '翠綠之影', 'anemo', true);
  elementalSet('mask-of-solitude-basalt', '不動玄石之相', 'geo', false);
  elementalSet('archaic-petra', '悠古的磐岩', 'geo', true);
  elementalSet('laurel-coronet', '月桂的寶冠', 'dendro', false);
  elementalSet('deepwood-memories', '深林的記憶', 'dendro', true);

  /* ---------- 減費：某種技能少花費 1 個骰子（每回合1次） ---------- */
  defineEquip('thundering-poise', {
    kind: 'artifact', name: '虺雷之姿',
    text: '角色使用「普通攻擊」時：少花費1個骰子。（每回合1次）',
    entity: { cost(c, q) { costCut(c, q, { types: ['normal'] }); } },
  });

  defineEquip('vermillion-hereafter', {
    kind: 'artifact', name: '辰砂往生錄',
    text: '角色使用「普通攻擊」時：少花費1個骰子。（每回合1次）\n角色被切換為「出戰角色」後：本回合中，角色「普通攻擊」造成的傷害+1。',
    entity: {
      cost(c, q) { costCut(c, q, { types: ['normal'] }); },
      afterSwitch(c, e) { if (e.to === c.char) mark(c, 'boost', true); },
      damageBonus(c, d) { if (c.vars.boost && ownHit(c, d) && d.skillType === 'normal') d.add(1); },
      roundEnd(c) { mark(c, 'boost', false); },
      label: e => (e.vars.boost ? '普攻+1' : null),
    },
  });

  defineEquip('capricious-visage', {
    kind: 'artifact', name: '無常之面',
    text: '角色使用「元素戰技」時：少花費1個骰子。（每回合1次）',
    entity: { cost(c, q) { costCut(c, q, { types: ['skill'] }); } },
  });

  defineEquip('shimenawas-reminiscence', {
    kind: 'artifact', name: '追憶之注連',
    text: '角色使用「元素戰技」時：少花費1個骰子。（每回合1次）\n如果角色具有至少2點充能，就使角色「普通攻擊」和「元素戰技」造成的傷害+1。',
    entity: {
      cost(c, q) { costCut(c, q, { types: ['skill'] }); },
      damageBonus(c, d) {
        if (ownHit(c, d) && (d.skillType === 'normal' || d.skillType === 'skill') && c.char.energy >= 2) d.add(1);
      },
    },
  });

  /* 報酬：結束階段所附屬角色在後臺就累積 gain 點（最多 max 點）；所附屬角色使用元素戰技時，每點少花費 1 個骰子（真的付了才用掉） */
  const recompense = (gain, max) => ({
    endPhase(c) { if (!c.isActive) mark(c, 'reward', Math.min(max, (c.vars.reward || 0) + gain)); },
    cost(c, q) {
      if (q.kind !== 'skill' || q.char !== c.char || q.type !== 'skill') return;
      const n = Math.min(c.vars.reward || 0, q.dice);
      if (n > 0) q.reduce(n, () => mark(c, 'reward', Math.max(0, (c.vars.reward || 0) - n)));
    },
    label: e => (e.vars.reward ? `報酬${e.vars.reward}` : null),
  });

  defineEquip('golden-troupes-reward', {
    kind: 'artifact', name: '黃金劇團的獎賞',
    text: '結束階段：如果所附屬角色在後臺，則此牌累積1點「報酬」。（最多累積2點）\n角色使用「元素戰技」時：此牌每有1點「報酬」，就將其消耗，以少花費1個骰子。',
    entity: recompense(1, 2),
  });

  defineEquip('golden-troupe', {
    kind: 'artifact', name: '黃金劇團',
    text: '結束階段：如果所附屬角色在後臺，則此牌累積2點「報酬」。（最多累積4點）\n角色使用「元素戰技」時：此牌每有1點「報酬」，就將其消耗，以少花費1個骰子。',
    entity: recompense(2, 4),
  });

  /* 原文是捨棄手牌中原本元素骰費用最高的1張牌、2個元素骰轉換為萬能元素：不捨棄牌，點數最小的 2 個骰子變成 6 點 */
  defineEquip('conductors-top-hat', {
    kind: 'artifact', name: '指揮的禮帽',
    text: '我方切換到所附屬角色後：點數最小的2個骰子變成6點，並且所附屬角色下次使用技能時少花費1個骰子。（每回合1次）',
    entity: {
      afterSwitch(c, e) {
        if (e.to !== c.char || !c.perRound('禮帽')) return;
        raiseLowestDice(c, 2);
        mark(c, 'cut', true);
      },
      cost(c, q) { if (c.vars.cut && q.kind === 'skill' && q.char === c.char) q.reduce(1, () => mark(c, 'cut', false)); },
      label: e => (e.vars.cut ? '技能-1' : null),
    },
  });

  /* ---------- 治療 ---------- */
  defineEquip('adventurers-bandana', {
    kind: 'artifact', name: '冒險家頭帶',
    text: '角色使用「普通攻擊」後：治療自身1點。（每回合至多3次）',
    entity: { afterSkill(c, e) { if (ownSkill(c, e, 'normal') && c.perRound('頭帶', 3)) c.heal(1, c.char); } },
  });

  defineEquip('lucky-dogs-silver-circlet', {
    kind: 'artifact', name: '幸運兒銀冠',
    text: '角色使用「元素戰技」後：治療自身2點。（每回合1次）',
    entity: { afterSkill(c, e) { if (ownSkill(c, e, 'skill') && c.perRound('銀冠')) c.heal(2, c.char); } },
  });

  defineEquip('traveling-doctors-handkerchief', {
    kind: 'artifact', name: '遊醫的方巾',
    text: '角色使用「元素爆發」後：治療所有我方角色1點。（每回合1次）',
    entity: { afterSkill(c, e) { if (ownSkill(c, e, 'burst') && c.perRound('方巾')) c.healAll(1); } },
  });

  /* 原文多了抽 1 張牌：只留結束階段的治療 */
  defineEquip('vourukashas-glow', {
    kind: 'artifact', name: '花海甘露之光',
    text: '角色受到傷害後：如果所附屬角色為「出戰角色」，則在本回合結束階段中治療所附屬角色1點。（每回合1次）',
    entity: {
      afterDamage(c, d) { if (d.target === c.char && c.isActive && c.perRound('花海')) mark(c, 'heal', true); },
      endPhase(c) {
        if (!c.vars.heal) return;
        mark(c, 'heal', false);
        c.heal(1, c.char);
      },
      roundEnd(c) { mark(c, 'heal', false); },          // 自己的結束階段效果過了才受到傷害：不留到下一回合
      label: e => (e.vars.heal ? '治療1' : null),
    },
  });

  defineEquip('maidens-fading-beauty', {
    kind: 'artifact', name: '少女易逝的芳顏',
    text: '所附屬角色受到「聖遺物」以外的治療後：治療我方受傷最多的角色1點。（每回合至多2次）',
    entity: {
      afterHeal(c, e) {
        if (e.target !== c.char || isArtifactSource(e.source) || !c.perRound('芳顏', 2)) return;
        c.heal(1, c.mostHurt());                       // 這次治療的來源是聖遺物，不會再觸發自己
      },
    },
  });

  defineEquip('recollection-of-days-past', {
    kind: 'artifact', name: '昔時浮想之思',
    text: '我方角色受到「聖遺物」以外的治療後：此牌累積1層「渴盼」。（最多累積4層）\n行動階段開始時：此牌每有2層「渴盼」，就治療所附屬角色1點。',
    entity: {
      afterHeal(c, e) {
        if (e.target.owner !== c.me || isArtifactSource(e.source)) return;
        mark(c, 'yearning', Math.min(4, (c.vars.yearning || 0) + 1));
      },
      actionPhaseStart(c) {
        const n = Math.floor((c.vars.yearning || 0) / 2);
        if (n) c.heal(n, c.char);
      },
      label: e => (e.vars.yearning ? `渴盼${e.vars.yearning}` : null),
    },
  });

  /* 海染泡沫：我方角色每受到 3 點治療累積 1 個（最多 2 個，零頭留著）；所附屬角色造成傷害時全部消耗，每個 +1 */
  const seaFoam = () => ({
    afterHeal(c, e) {
      if (e.target.owner !== c.me) return;
      c.vars.healed = (c.vars.healed || 0) + e.value;
      const n = Math.floor(c.vars.healed / 3);
      c.vars.healed %= 3;
      if (n) mark(c, 'foam', Math.min(2, (c.vars.foam || 0) + n));
    },
    damageBonus(c, d) {
      if (!ownHit(c, d) || d.piercing || !c.vars.foam) return;
      d.add(c.vars.foam);
      mark(c, 'foam', 0);
    },
    label: e => (e.vars.foam ? `泡沫${e.vars.foam}` : null),
  });

  defineEquip('crown-of-watatsumi', {
    kind: 'artifact', name: '海祇之冠',
    text: '我方角色每受到3點治療，此牌就累積1個「海染泡沫」。（最多累積2個）\n角色造成傷害時：消耗所有「海染泡沫」，每消耗1個都使造成的傷害+1。',
    entity: seaFoam(),
  });

  defineEquip('ocean-hued-clam', {
    kind: 'artifact', name: '海染硨磲',
    text: '入場時：治療所附屬角色2點。\n我方角色每受到3點治療，此牌就累積1個「海染泡沫」。（最多累積2個）\n角色造成傷害時：消耗所有「海染泡沫」，每消耗1個都使造成的傷害+1。',
    entity: Object.assign(seaFoam(), { onEquip(c) { c.heal(2, c.char); } }),
  });

  /* ---------- 給骰子 ---------- */
  defineEquip('gamblers-earrings', {
    kind: 'artifact', name: '賭徒的耳環',
    text: '敵方角色被擊倒後：如果所附屬角色為「出戰角色」，則獲得2個6點的骰子。',
    entity: { defeated(c, e) { if (e.char.owner !== c.me && c.isActive) omniDice(c, 2); } },
  });

  defineEquip('instructors-cap', {
    kind: 'artifact', name: '教官的帽子',
    text: '角色引發元素反應後：獲得1個4～6點的骰子。（每回合至多3次）',
    entity: { reaction(c, d) { if (reactingChar(d) === c.char && c.perRound('教官', 3)) elementDice(c, 1); } },
  });

  /* 原文多了抽 1 張牌 */
  defineEquip('gilded-dreams', {
    kind: 'artifact', name: '飾金之夢',
    text: '入場時：獲得1個4～6點的骰子。如果我方隊伍中存在3種不同元素類型的角色，則改為獲得2個。',
    entity: { onEquip(c) { elementDice(c, new Set(c.chars.map(ch => ch.element)).size >= 3 ? 2 : 1); } },
  });

  /* 原文第二次觸發是抽 1 張牌：剩下第一次的骰子，就是每回合 1 次 */
  defineEquip('veterans-visage', {
    kind: 'artifact', name: '老兵的容顏',
    text: '角色受到傷害或治療後：獲得1個4～6點的骰子。（每回合1次）',
    entity: {
      afterDamage(c, d) { if (d.target === c.char && c.perRound('老兵')) elementDice(c, 1); },
      afterHeal(c, e) { if (e.target === c.char && c.perRound('老兵')) elementDice(c, 1); },
    },
  });

  /* 原文第二次觸發是抽 1 張牌：拿掉，第 1、4 次照舊 */
  const hunt = c => {
    const n = c.countRound('逐影');
    if (n === 1 || n === 4) elementDice(c, 1);
  };
  defineEquip('marechaussee-hunter', {
    kind: 'artifact', name: '逐影獵人',
    text: '角色受到傷害或治療後：根據本回合觸發此效果的次數，執行不同的效果。\n第1次觸發：獲得1個4～6點的骰子。\n第4次觸發：獲得1個4～6點的骰子。',
    entity: {
      afterDamage(c, d) { if (d.target === c.char) hunt(c); },
      afterHeal(c, e) { if (e.target === c.char) hunt(c); },
    },
  });

  /* ---------- 花冠水晶：敵方角色受到草元素傷害或草元素相關反應的傷害後累積 1 枚（最多 max 枚，不會用掉） ---------- */
  const crowningCrystal = max => ({
    afterDamage(c, d) { if (d.to === c.op && isDendroHit(d)) mark(c, 'crystal', Math.min(max, (c.vars.crystal || 0) + 1)); },
  });

  defineEquip('amethyst-crown', {
    kind: 'artifact', name: '紫晶的花冠',
    text: '敵方角色受到傷害後：如果此傷害是草元素傷害或發生了草元素相關反應，則此牌累積1枚「花冠水晶」。（最多累積2枚）\n行動階段開始時：如果此牌已有2枚「花冠水晶」，則本回合中，我方下次觸發元素反應時造成的傷害+2。',
    entity: Object.assign(crowningCrystal(2), {
      actionPhaseStart(c) { if ((c.vars.crystal || 0) >= 2) mark(c, 'ready', true); },
      damageBonus(c, d) {
        if (!c.vars.ready || d.from !== c.me || !d.reaction || d.piercing) return;
        d.add(2);
        mark(c, 'ready', false);
      },
      roundEnd(c) { mark(c, 'ready', false); },
      label: e => [e.vars.crystal ? `水晶${e.vars.crystal}` : '', e.vars.ready ? '反應+2' : ''].filter(Boolean).join(' ') || null,
    }),
  });

  /* 原文還會抽 1 張牌 */
  const paradise = c => { if ((c.vars.crystal || 0) >= 5 && c.perRound('樂園', 2)) omniDice(c, 1); };
  defineEquip('flower-of-paradise-lost', {
    kind: 'artifact', name: '樂園遺落之花',
    text: '敵方角色受到傷害後：如果此傷害是草元素傷害或發生了草元素相關反應，則此牌累積1枚「花冠水晶」。（最多累積5枚）\n行動階段開始時或我方角色引發元素反應後：如果此牌已有5枚「花冠水晶」，則獲得1個6點的骰子。（每回合2次）',
    entity: Object.assign(crowningCrystal(5), {
      actionPhaseStart(c) { paradise(c); },
      reaction(c, d) {
        const ch = reactingChar(d);
        if (ch && ch.owner === c.me) paradise(c);
      },
      label: e => (e.vars.crystal ? `水晶${e.vars.crystal}` : null),
    }),
  });

  /* ---------- 充能 ---------- */
  defineEquip('exiles-circlet', {
    kind: 'artifact', name: '流放者頭冠',
    text: '角色使用元素爆發後：所有我方後臺角色獲得1點充能。（每回合1次）',
    entity: {
      afterSkill(c, e) {
        if (!ownSkill(c, e, 'burst') || !c.perRound('頭冠')) return;
        for (const ch of c.standby()) c.gainEnergy(1, ch);
      },
    },
  });

  /* 其他我方角色使用元素爆發後：所附屬角色獲得 1 點充能 */
  const otherBurst = { afterSkill(c, e) { if (e.type === 'burst' && e.who === c.me.who && e.char !== c.char) c.gainEnergy(1, c.char); } };

  defineEquip('ornate-kabuto', {
    kind: 'artifact', name: '華飾之兜',
    text: '其他我方角色使用元素爆發後：所附屬角色獲得1點充能。',
    entity: Object.assign({}, otherBurst),
  });

  defineEquip('emblem-of-severed-fate', {
    kind: 'artifact', name: '絕緣之旗印',
    text: '我方其他角色使用「元素爆發」後：所附屬角色獲得1點充能。\n角色使用「元素爆發」造成的傷害+2。（每回合1次）',
    entity: Object.assign({}, otherBurst, {
      damageBonus(c, d) { if (ownHit(c, d) && d.skillType === 'burst' && !d.piercing && c.perRound('旗印')) d.add(2); },
    }),
  });

  defineEquip('demon-warriors-feather-mask', {
    kind: 'artifact', name: '魔戰士的羽面',
    text: '所附屬角色使用「特技」後：所附屬角色獲得1點充能。（每回合1次）',
    entity: { afterTechnique(c, e) { if (e.char === c.char && c.perRound('羽面')) c.gainEnergy(1, c.char); } },
  });

  defineEquip('scroll-of-the-hero-of-cinder-city', {
    kind: 'artifact', name: '燼城勇者繪卷',
    text: '所附屬角色消耗「夜魂值」後：我方一名充能未滿的角色獲得1點充能（出戰角色優先），重複1次。（每回合1次）',
    entity: {
      nightsoulUse(c, e) {
        if (e.char !== c.char || !c.perRound('繪卷')) return;
        for (let k = 0; k < 2; k++) {
          const ch = [c.active, ...c.standby()].find(x => x && x.alive && x.energy < x.maxEnergy);
          if (ch) c.gainEnergy(1, ch);
        }
      },
    },
  });

  /* ---------- 護盾 ---------- */
  defineEquip('generals-ancient-helm', {
    kind: 'artifact', name: '將帥兜鍪',
    text: '行動階段開始時：為角色附屬「重嶂不移」。（提供2點護盾，保護該角色。）',
    entity: { actionPhaseStart(c) { c.addStatus('重嶂不移', c.char); } },
  });

  defineEquip('tenacity-of-the-millelith', {
    kind: 'artifact', name: '千岩牢固',
    text: '行動階段開始時：為角色附屬「重嶂不移」。（提供2點護盾，保護該角色。）\n角色受到傷害後：如果所附屬角色為「出戰角色」，則獲得1個4～6點的骰子。（每回合1次）',
    entity: {
      actionPhaseStart(c) { c.addStatus('重嶂不移', c.char); },
      afterDamage(c, d) { if (d.target === c.char && c.isActive && c.perRound('千岩')) elementDice(c, 1); },
    },
  });

  /* ---------- 加傷害 ---------- */
  defineEquip('royal-masque', {
    kind: 'artifact', name: '宗室面具',
    text: '所附屬角色使用「元素爆發」後：本回合中，我方角色下次造成的傷害+1。（每回合1次）',
    entity: { afterSkill(c, e) { if (ownSkill(c, e, 'burst') && c.perRound('面具')) c.addCombat('宗室面具（生效中）'); } },
  });

  defineEquip('noblesse-oblige', {
    kind: 'artifact', name: '昔日宗室之儀',
    text: '入場時：所附屬角色獲得1點充能。\n所附屬角色使用「元素爆發」後：我方角色接下來3次造成的傷害+1。',
    entity: {
      onEquip(c) { c.gainEnergy(1, c.char); },
      afterSkill(c, e) { if (ownSkill(c, e, 'burst')) c.addCombat('昔日宗室之儀（生效中）'); },
    },
  });

  defineEquip('unfinished-reverie', {
    kind: 'artifact', name: '未竟的遐思',
    text: '我方「燃燒烈焰」造成的傷害和燃燒反應的傷害+1。（每回合2次）',
    entity: {
      damageBonus(c, d) {
        if (d.from !== c.me || d.piercing) return;
        const flame = d.source && d.source.kind === 'summon' && d.source.name === '燃燒烈焰';
        if ((flame || d.reaction === 'burning') && c.perRound('遐思', 2)) d.add(1);
      },
    },
  });

  defineEquip('crownless-crown', {
    kind: 'artifact', name: '失冕的寶冠',
    text: '我方觸發燃燒反應後：敵方當前的出戰角色下次受到的傷害+1。（每回合1次）',
    entity: {
      reaction(c, d) {
        const target = c.oppActive;
        if (d.reaction !== 'burning' || d.from !== c.me || !target || !target.alive || !c.perRound('失冕')) return;
        c.addStatus('失冕的寶冠（生效中）', target);
      },
    },
  });

  /* 消耗夜魂值後先記著（pending），下一個技能、特技開始時才生效（armed）：消耗夜魂值的那個技能本身不算「下次」 */
  const saintsArm = c => {
    if (!c.vars.pending) return;
    c.vars.armed = (c.vars.armed || 0) + c.vars.pending;
    c.vars.pending = 0;
  };
  defineEquip('crown-of-the-saints', {
    kind: 'artifact', name: '諸聖的禮冠',
    text: '所附屬角色消耗「夜魂值」後：所附屬角色下次使用技能或「特技」時造成的傷害+1。（每回合2次）',
    entity: {
      nightsoulUse(c, e) { if (e.char === c.char && c.perRound('諸聖', 2)) mark(c, 'pending', (c.vars.pending || 0) + 1); },
      beforeSkill(c, e) { if (ownSkill(c, e)) saintsArm(c); },
      /* 特技沒有 beforeSkill：付費時（真的使用才做）開始生效 */
      cost(c, q) { if (q.kind === 'technique' && q.char === c.char && c.vars.pending) q.raise(0, () => saintsArm(c)); },
      damageBonus(c, d) {
        if (!c.vars.armed || d.piercing || !((ownHit(c, d) && d.skillType) || techniqueHit(c, d))) return;
        d.add(c.vars.armed);
        mark(c, 'armed', 0);
      },
      label: e => { const n = (e.vars.pending || 0) + (e.vars.armed || 0); return n ? `+${n}` : null; },
    },
  });

  defineEquip('dyed-tassel', {
    kind: 'artifact', name: '被浸染的纓盔',
    text: '所附屬角色進行「重擊」時：造成的傷害+1。（每回合1次）\n所附屬角色進行「下落攻擊」後：生成1層「高效切換」（我方下次執行「切換角色」行動時少花費1個骰子，可疊加）。（每回合1次）',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d) && d.skillType === 'normal' && d.charged && !d.piercing && c.perRound('重擊')) d.add(1); },
      afterSkill(c, e) { if (ownSkill(c, e, 'normal') && e.plunging && c.perRound('下落')) c.addCombat('高效切換'); },
    },
  });

  /* 「唯一未被擊倒」時的普通攻擊：費用照 usedThisRound 先減（預覽也看得到），真的用了（beforeSkill）才算一次，那一次的傷害 +1 */
  const lastStanding = c => c.alive().length === 1;
  defineEquip('gladiators-finale', {
    kind: 'artifact', name: '角鬥士的終幕禮',
    text: '所附屬角色造成的物理傷害+1。\n所附屬角色是我方唯一未被擊倒的角色時：其「普通攻擊」少花費1個骰子，並且造成的傷害+1。（每回合2次）',
    entity: {
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && lastStanding(c) && c.usedThisRound('終幕') < 2) q.reduce(1);
      },
      beforeSkill(c, e) { if (ownSkill(c, e)) c.vars.last = e.type === 'normal' && lastStanding(c) && c.perRound('終幕', 2); },
      damageBonus(c, d) {
        if (!ownHit(c, d)) return;
        if (d.element === 'physical') d.add(1);
        if (c.vars.last && d.skillType === 'normal' && !d.piercing) { d.add(1); c.vars.last = false; }
      },
      afterSkill(c, e) { if (ownSkill(c, e)) c.vars.last = false; },
    },
  });

  /* 生命之契的兩件（繁中 wiki 沒有說明，照英文原文）：生命之契用共用的那一份（common.js） */
  defineEquip('whimsical-dance-of-the-withered', {
    kind: 'artifact', name: '異想零落的圓舞',
    text: '所附屬角色使用技能後：雙方出戰角色各附屬1層生命之契。（每回合1次）',
    entity: {
      afterSkill(c, e) {
        if (!ownSkill(c, e) || !c.perRound('圓舞')) return;
        for (const ch of [c.active, c.oppActive]) if (ch && ch.alive) c.addStatus('生命之契', ch, { usage: 1 });
      },
    },
  });

  /* 下次少花費：記在 vars.cut，我方任何角色下次使用技能時少花費 1 個骰子（真的付了才用掉） */
  defineEquip('fragment-of-harmonic-whimsy', {
    kind: 'artifact', name: '諧律異想斷章',
    text: '所附屬角色使用技能後：我方所有角色附屬1層生命之契，並且我方角色下次使用技能時少花費1個元素骰。（每回合1次）',
    entity: {
      label: e => (e.vars.cut ? '下次-1' : null),
      afterSkill(c, e) {
        if (!ownSkill(c, e) || !c.perRound('斷章')) return;
        for (const ch of c.alive()) c.addStatus('生命之契', ch, { usage: 1 });
        mark(c, 'cut', true);
      },
      cost(c, q) {
        if (c.vars.cut && q.kind === 'skill' && q.char && q.char.owner === c.me) q.reduce(1, () => mark(c, 'cut', false));
      },
    },
  });
}
