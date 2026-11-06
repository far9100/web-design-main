/* ============================================================
   七聖召喚：骰子的裝備貼紙——武器（defineEquip，js/tcg/engine.js；改寫規則見 common.js 開頭）
   weapon 是能裝備的武器種類（角色的 ch.weapon，「其他武器」的角色不能裝）；角色最多裝備 1 件武器，新的換掉舊的。
   不做（靠手牌、棄牌、打出牌）：竭澤、「究極霸王超級魔劍」、勘探鑽機、便攜動力鋸、船塢長劍、祭星者之望；
   「本回合中，下次…」這種留著的效果、累積的點數記在 c.vars（留著的效果回合結束時清掉），圖示上的字（label）顯示出來。
   整個檔包在一個區塊裡：小工具只在這個檔用，不和別的檔撞名。要在 common.js 之後載入
   ============================================================ */
{
  /* ---------- 武器生成的出戰狀態 ---------- */
  defineShared('千年的大樂章·別離之歌', {
    kind: 'combat', duration: 2,
    text: '我方角色造成的傷害+1。\n持續回合：2',
    damageBonus(c, d) { if (d.by && d.by.owner === c.me) d.add(1); },
  });

  defineShared('鐘劍的護盾', {
    kind: 'combat', shield: true, usage: 1, stack: 2,
    text: '鐘劍提供的護盾，保護我方出戰角色。（可疊加，最多疊加到2點）',
  });

  /* ---------- 小工具 ---------- */
  const plusOne = (c, d) => { if (ownHit(c, d)) d.add(1); };                   // 角色造成的傷害+1
  /* 改 c.vars 的一個值：有變才讓畫面更新（圖示上的字） */
  const mark = (c, key, value) => { if (c.vars[key] !== value) { c.vars[key] = value; c.touch(); } };
  /* 「受到傷害或治療後」：who(c, 角色) 決定算不算，算的話 fn(c) */
  const hurtOrHealed = (who, fn) => ({
    afterDamage(c, d) { if (who(c, d.target)) fn(c); },
    afterHeal(c, e) { if (who(c, e.target)) fn(c); },
  });
  const isHost = (c, ch) => ch === c.char;
  /* 用的是所附屬角色的 type 技能（cost handler 的 q） */
  const hostSkill = (c, q, type) => q.kind === 'skill' && q.char === c.char && q.type === type;

  /* ---------- 只有加傷害 ---------- */
  const plainWeapon = (id, weapon, name) =>
    defineEquip(id, { kind: 'weapon', weapon, name, text: '角色造成的傷害+1。', entity: { damageBonus: plusOne } });

  plainWeapon('magic-guide', '法器', '魔導緒論');
  plainWeapon('raven-bow', '弓', '鴉羽弓');
  plainWeapon('white-iron-greatsword', '雙手劍', '白鐵大劍');
  plainWeapon('travelers-handy-sword', '單手劍', '旅行劍');
  plainWeapon('white-tassel', '長柄武器', '白纓槍');
  plainWeapon('fruit-of-fulfillment', '法器', '盈滿之實');   // 原文還有「入場時：抽2張牌」（沒有手牌，拿掉）

  /* ---------- 天空系列：每回合第一次普通攻擊再 +1 ---------- */
  const skyward = (id, weapon, name) => defineEquip(id, {
    kind: 'weapon', weapon, name,
    text: '角色造成的傷害+1。\n每回合1次：角色使用「普通攻擊」造成的傷害額外+1。',
    entity: {
      damageBonus(c, d) {
        if (!ownHit(c, d)) return;
        d.add(1);
        if (d.skillType === 'normal' && c.perRound('天空')) d.add(1);
      },
    },
  });

  skyward('skyward-blade', '單手劍', '天空之刃');
  skyward('skyward-atlas', '法器', '天空之卷');
  skyward('skyward-harp', '弓', '天空之翼');
  skyward('skyward-spine', '長柄武器', '天空之脊');
  skyward('skyward-pride', '雙手劍', '天空之傲');

  /* ---------- 祭禮系列：元素戰技後給骰子 ---------- */
  const sacrificial = (id, weapon, name) => defineEquip(id, {
    kind: 'weapon', weapon, name,
    text: '角色造成的傷害+1。\n角色使用「元素戰技」後：獲得1個4～6點的骰子。（每回合1次）',
    entity: {
      damageBonus: plusOne,
      afterSkill(c, e) { if (ownSkill(c, e, 'skill') && c.perRound('祭禮')) elementDice(c, 1); },
    },
  });

  sacrificial('sacrificial-sword', '單手劍', '祭禮劍');
  sacrificial('sacrificial-fragments', '法器', '祭禮殘章');
  sacrificial('sacrificial-bow', '弓', '祭禮弓');
  sacrificial('sacrificial-greatsword', '雙手劍', '祭禮大劍');

  /* ---------- 有條件再加傷害 ---------- */
  defineEquip('wolfs-gravestone', {
    kind: 'weapon', weapon: '雙手劍', name: '狼的末路',
    text: '角色造成的傷害+1。\n攻擊剩餘生命值不多於6的目標時，傷害額外+2。',
    entity: { damageBonus(c, d) { if (ownHit(c, d)) d.add(d.target.hp <= 6 ? 3 : 1); } },
  });

  /* 技能原本的骰子費用+充能費用（技能定義的 cost，不算減費） */
  const fullCost = skill => (skill.cost || []).reduce((n, [, v]) => n + v, 0);
  defineEquip('amos-bow', {
    kind: 'weapon', weapon: '弓', name: '阿莫斯之弓',
    text: '角色造成的傷害+1。\n角色使用原本骰子費用+充能費用至少為5的技能時，傷害額外+2。（每回合1次）',
    entity: {
      damageBonus(c, d) {
        if (!ownHit(c, d)) return;
        d.add(1);
        if (d.skillType && d.skill && fullCost(d.skill) >= 5 && c.perRound('阿莫斯')) d.add(2);
      },
    },
  });

  /* 「我方角色」引發的：角色用技能造成的反應傷害（d.by；擴散的連帶傷害也算） */
  defineEquip('a-thousand-floating-dreams', {
    kind: 'weapon', weapon: '法器', name: '千夜浮夢',
    text: '角色造成的傷害+1。\n我方角色引發元素反應時：造成的傷害+1。（每回合至多觸發2次）',
    entity: {
      damageBonus(c, d) {
        plusOne(c, d);
        if (d.reaction && d.by && d.by.owner === c.me && c.perRound('千夜', 2)) d.add(1);
      },
    },
  });

  /* 護盾：所附屬角色身上有護盾值的角色狀態，或保護得到他的（他是出戰角色，或寫 protects: 'all'）護盾出戰狀態 */
  const shielded = c => c.char.statuses.some(e => e.def.shield && e.usage > 0)
    || c.me.combat.some(e => e.def.shield && e.usage > 0 && (c.isActive || e.def.protects === 'all'));
  /* 還能補護盾的出戰狀態（可疊加的沒到上限；都滿了就不補，也不算用掉這回合的次數） */
  const shieldRoom = e => e.def.shield && e.usage < (typeof e.def.stack === 'number' ? e.def.stack : Infinity);
  defineEquip('vortex-vanquisher', {
    kind: 'weapon', weapon: '長柄武器', name: '貫虹之槊',
    text: '角色造成的傷害+1。\n角色如果在護盾角色狀態或護盾出戰狀態的保護下，則造成的傷害額外+1。\n'
      + '角色使用「元素戰技」後：如果我方存在提供「護盾」的出戰狀態，則為一個此類出戰狀態補充1點「護盾」。（每回合1次）',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d)) d.add(shielded(c) ? 2 : 1); },
      afterSkill(c, e) {
        const shield = ownSkill(c, e, 'skill') && c.me.combat.find(shieldRoom);
        if (shield && c.perRound('貫虹')) c.addUsage(1, shield);
      },
    },
  });

  /* 若水、不滅月華：生命值上限 +1 照慣例生命值也 +1（engine 的 addMaxHp）；換掉武器也不會降回去 */
  const moonglow = (id, weapon, name) => defineEquip(id, {
    kind: 'weapon', weapon, name,
    text: '所附屬角色生命值至少為11時：角色造成的傷害+2。\n入場時：所附屬角色的生命值上限+1，生命值也+1。',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d) && c.char.hp >= 11) d.add(2); },
      onEquip(c) { c.addMaxHp(1, c.char, { heal: true }); },
    },
  });

  moonglow('aqua-simulacra', '弓', '若水');
  moonglow('everlasting-moonglow', '法器', '不滅月華');

  /* 四風原典：沒有基本的 +1；「傷害加成」記在 vars.n */
  defineEquip('lost-prayer-to-the-sacred-winds', {
    kind: 'weapon', weapon: '法器', name: '四風原典',
    text: '此牌每有1點「傷害加成」，角色造成的傷害+1。\n結束階段：此牌累積1點「傷害加成」。（最多累積到2點）',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `+${e.vars.n}` : null),
      damageBonus(c, d) { if (ownHit(c, d) && c.vars.n) d.add(c.vars.n); },
      endPhase(c) { mark(c, 'n', Math.min(2, c.vars.n + 1)); },
    },
  });

  /* 和璞鳶：使用技能後，這回合的加成再 +1（vars.n，最多 2；回合結束歸零）。圖示上的字是目前總共 +幾 */
  defineEquip('primordial-jade-winged-spear', {
    kind: 'weapon', weapon: '長柄武器', name: '和璞鳶',
    text: '角色造成的傷害+1。\n角色使用技能後：直到回合結束前，此牌所提供的傷害加成值額外+1。（最多累積到+2）',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `+${1 + e.vars.n}` : null),
      damageBonus(c, d) { if (ownHit(c, d)) d.add(1 + c.vars.n); },
      afterSkill(c, e) { if (ownSkill(c, e)) mark(c, 'n', Math.min(2, c.vars.n + 1)); },
      roundEnd(c) { mark(c, 'n', 0); },
    },
  });

  /* ---------- 使用技能後 ---------- */
  defineEquip('favonius-sword', {
    kind: 'weapon', weapon: '單手劍', name: '西風劍',
    text: '角色造成的傷害+1。\n角色使用「元素戰技」後：角色額外獲得1點充能。（每回合1次）',
    entity: {
      damageBonus: plusOne,
      afterSkill(c, e) { if (ownSkill(c, e, 'skill') && c.perRound('西風')) c.gainEnergy(1); },
    },
  });

  defineEquip('light-of-foliar-incision', {
    kind: 'weapon', weapon: '單手劍', name: '裁葉萃光',
    text: '角色造成的傷害+1。\n角色使用「普通攻擊」後：獲得1個1～6點的骰子。（每回合最多觸發2次）',
    entity: {
      damageBonus: plusOne,
      afterSkill(c, e) { if (ownSkill(c, e, 'normal') && c.perRound('裁葉', 2)) anyDice(c, 1); },
    },
  });

  defineEquip('elegy-for-the-end', {
    kind: 'weapon', weapon: '弓', name: '終末嗟嘆之詩',
    text: '角色造成的傷害+1。\n角色使用「元素爆發」後：生成「千年的大樂章·別離之歌」。（我方角色造成的傷害+1，持續回合：2）',
    entity: {
      damageBonus: plusOne,
      afterSkill(c, e) { if (ownSkill(c, e, 'burst')) c.addCombat('千年的大樂章·別離之歌'); },
    },
  });

  defineEquip('the-bell', {
    kind: 'weapon', weapon: '雙手劍', name: '鐘劍',
    text: '角色造成的傷害+1。\n角色使用技能後：為我方出戰角色提供1點護盾。（每回合1次，可疊加到2點）',
    entity: {
      damageBonus: plusOne,
      afterSkill(c, e) { if (ownSkill(c, e) && c.perRound('鐘劍')) c.addCombat('鐘劍的護盾'); },
    },
  });

  /* 風鷹劍：對方的技能（e.who 是用技能的那一方） */
  defineEquip('aquila-favonia', {
    kind: 'weapon', weapon: '單手劍', name: '風鷹劍',
    text: '角色造成的傷害+1。\n對方使用技能後：如果所附屬角色為「出戰角色」，則治療該角色1點。（每回合至多2次）',
    entity: {
      damageBonus: plusOne,
      afterSkill(c, e) { if (e.who !== c.me.who && c.isActive && c.perRound('風鷹', 2)) c.heal(1); },
    },
  });

  /* ---------- 充能 ---------- */
  /* 薙草之稻光：「每回合自動觸發1次」寫成入場時、行動階段開始時（共用一個每回合1次；入場時就在行動階段開始前） */
  const engulf = c => { if (c.char.energy === 0 && c.perRound('稻光')) c.gainEnergy(1); };
  defineEquip('engulfing-lightning', {
    kind: 'weapon', weapon: '長柄武器', name: '薙草之稻光',
    text: '角色造成的傷害+1。\n入場時、行動階段開始時：如果所附屬角色沒有充能，就使其獲得1點充能。（每回合1次）',
    entity: { damageBonus: plusOne, onEquip: engulf, actionPhaseStart: engulf },
  });

  /* 公義的酬報：沒有基本的 +1；「公義之理」記在 vars.n */
  defineEquip('rightful-reward', {
    kind: 'weapon', weapon: '長柄武器', name: '公義的酬報',
    text: '角色使用「元素爆發」造成的傷害+2。\n我方出戰角色受到傷害或治療後：此牌累積1點「公義之理」。如果已累積3點，則消耗3點，使所附屬角色獲得1點充能。',
    entity: {
      vars: { n: 0 }, label: e => `${e.vars.n}/3`,
      damageBonus(c, d) { if (ownHit(c, d) && d.skillType === 'burst') d.add(2); },
      ...hurtOrHealed((c, ch) => ch === c.active, c => {
        c.vars.n += 1;
        if (c.vars.n >= 3) { c.vars.n -= 3; c.gainEnergy(1); }
        c.touch();
      }),
    },
  });

  /* 拾慧鑄熔、羅網勾針：沒有基本的 +1；層數記在 vars.n。「我方引發」：反應的那一方是我方（d.from，角色、召喚物、狀態都算） */
  const insight = (id, weapon, name, layer) => defineEquip(id, {
    kind: 'weapon', weapon, name,
    text: `角色使用「元素爆發」造成的傷害+2。\n我方引發元素反應後：此牌累積1層「${layer}」。累積到2層時，消耗2層，使所附屬角色獲得1點充能。`,
    entity: {
      vars: { n: 0 }, label: e => `${e.vars.n}/2`,
      damageBonus(c, d) { if (ownHit(c, d) && d.skillType === 'burst') d.add(2); },
      reaction(c, d) {
        if (d.from !== c.me) return;
        c.vars.n += 1;
        if (c.vars.n >= 2) { c.vars.n -= 2; c.gainEnergy(1); }
        c.touch();
      },
    },
  });

  insight('flame-forged-insight', '雙手劍', '拾慧鑄熔', '心花');
  insight('snare-hook', '弓', '羅網勾針', '幻閃');

  /* ---------- 入場時 ---------- */
  defineEquip('lithic-spear', {
    kind: 'weapon', weapon: '長柄武器', name: '千岩長槍',
    text: '角色造成的傷害+1。\n入場時：隊伍中每有一名「璃月」角色，就為所附屬的角色提供1點護盾。（最多3點）',
    entity: {
      damageBonus: plusOne,
      onEquip(c) {
        const n = Math.min(3, c.chars.filter(ch => (ch.camp || []).some(x => x === '璃月' || x === 'Liyue')).length);
        if (n) c.addStatus('千岩長槍的護盾', c.char, { usage: n });
      },
      onRemove(c) {
        const shield = c.char && c.char.statuses.find(e => e.def === SHARED['千岩長槍的護盾']);
        if (shield) c.remove(shield);
      },
    },
  });

  /* 王下近侍、貫月矢：本回合下次元素戰技少花費 2 個骰子（「或裝備天賦」拿掉）；vars.on 是還沒用掉，付了骰子才用掉 */
  const squire = (id, weapon, name) => defineEquip(id, {
    kind: 'weapon', weapon, name,
    text: '角色造成的傷害+1。\n入場時：所附屬角色在本回合中，下次使用「元素戰技」時少花費2個骰子。',
    entity: {
      label: e => (e.vars.on ? '生效中' : null),
      damageBonus: plusOne,
      onEquip(c) { mark(c, 'on', true); },
      cost(c, q) { if (c.vars.on && hostSkill(c, q, 'skill')) q.reduce(2, () => mark(c, 'on', false)); },
      roundEnd(c) { mark(c, 'on', false); },
    },
  });

  squire('kings-squire', '弓', '王下近侍');
  squire('moonpiercer', '長柄武器', '貫月矢');

  /* 原木刀、森林王器：本回合下次普通攻擊後給 2 個 4～6 點的骰子 */
  const sapwood = (id, weapon, name) => defineEquip(id, {
    kind: 'weapon', weapon, name,
    text: '角色造成的傷害+1。\n入場時：所附屬角色在本回合中，下次使用「普通攻擊」後：獲得2個4～6點的骰子。',
    entity: {
      label: e => (e.vars.on ? '生效中' : null),
      damageBonus: plusOne,
      onEquip(c) { mark(c, 'on', true); },
      afterSkill(c, e) {
        if (!c.vars.on || !ownSkill(c, e, 'normal')) return;
        mark(c, 'on', false);
        elementDice(c, 2);
      },
      roundEnd(c) { mark(c, 'on', false); },
    },
  });

  sapwood('sapwood-blade', '單手劍', '原木刀');
  sapwood('forest-regalia', '雙手劍', '森林王器');

  /* ---------- 減費 ---------- */
  /* 圖萊杜拉的回憶：重擊是付了骰子才知道——engine 的 useSkill 照原本的顆數選骰子，是重擊的話再用 q.charged 算一次，
     少的那顆（點數最小的）退回不用付；真的退了才算一次（costCut 的 commit） */
  defineEquip('tulaytullahs-remembrance', {
    kind: 'weapon', weapon: '法器', name: '圖萊杜拉的回憶',
    text: '角色造成的傷害+1。\n角色進行重擊時：少花費1個骰子。（每回合最多觸發2次）',
    entity: {
      damageBonus: plusOne,
      cost(c, q) { if (q.charged) costCut(c, q, { types: ['normal'], key: '重擊', max: 2 }); },
    },
  });

  /* 金流監督：沒有基本的 +1。受到傷害或治療後記下 vars.ready（還沒用掉時再觸發不疊加、不算次數）；
     那次普通攻擊少花 1 個骰子，開始時（beforeSkill）才用掉，傷害 +1 給那次普通攻擊的第一下（vars.hit）。
     普通攻擊途中又受到傷害、治療的，算下一次 */
  defineEquip('cashflow-supervision', {
    kind: 'weapon', weapon: '法器', name: '金流監督',
    text: '角色受到傷害或治療後：使角色本回合中下一次「普通攻擊」少花費1個骰子，且造成的傷害+1。（每回合至多2次）',
    entity: {
      label: e => (e.vars.ready ? '生效中' : null),
      ...hurtOrHealed(isHost, c => { if (!c.vars.ready && c.perRound('金流', 2)) mark(c, 'ready', true); }),
      cost(c, q) { if (c.vars.ready && hostSkill(c, q, 'normal')) q.reduce(1); },
      beforeSkill(c, e) {
        if (!c.vars.ready || !ownSkill(c, e, 'normal')) return;
        mark(c, 'ready', false);
        c.vars.hit = true;
      },
      damageBonus(c, d) {
        if (!c.vars.hit || !ownHit(c, d) || d.skillType !== 'normal') return;
        d.add(1);
        c.vars.hit = false;
      },
      afterSkill(c, e) { if (ownSkill(c, e, 'normal')) c.vars.hit = false; },
      roundEnd(c) { mark(c, 'ready', false); },
    },
  });

  /* 靜水流湧之輝：沒有基本的 +1。「湖光」記在 vars.n（沒有上限）；滿 12 點的那次普通攻擊少花 2 個骰子，
     開始時（beforeSkill）才扣 12 點，傷害 +1 給第一下（vars.hit），技能結算後（afterSkill）治療 */
  defineEquip('splendor-of-tranquil-waters', {
    kind: 'weapon', weapon: '單手劍', name: '靜水流湧之輝',
    text: '我方角色受到傷害或治療後：此牌累積1點「湖光」。\n'
      + '角色使用「普通攻擊」時：如果已累積12點「湖光」，則消耗12點，使此技能少花費2個骰子、造成的傷害+1，並在技能結算後治療所附屬角色1點。（每回合1次）',
    entity: {
      vars: { n: 0 }, label: e => `湖光${e.vars.n}`,
      ...hurtOrHealed((c, ch) => ch.owner === c.me, c => mark(c, 'n', c.vars.n + 1)),
      cost(c, q) { if (c.vars.n >= 12 && !c.usedThisRound('湖光') && hostSkill(c, q, 'normal')) q.reduce(2); },
      beforeSkill(c, e) {
        if (!ownSkill(c, e, 'normal') || c.vars.n < 12 || !c.perRound('湖光')) return;
        c.vars.hit = c.vars.lit = true;
        mark(c, 'n', c.vars.n - 12);
      },
      damageBonus(c, d) {
        if (!c.vars.hit || !ownHit(c, d) || d.skillType !== 'normal') return;
        d.add(1);
        c.vars.hit = false;
      },
      afterSkill(c, e) {
        if (!c.vars.lit || !ownSkill(c, e, 'normal')) return;
        c.vars.hit = c.vars.lit = false;
        c.heal(1);
      },
    },
  });

  /* ---------- 下次造成的傷害 ---------- */
  /* 葦海信標：兩個條件各每回合 1 次，都觸發了就是下次 +2；vars.next 是還沒用掉的，回合結束歸零 */
  defineEquip('beacon-of-the-reed-sea', {
    kind: 'weapon', weapon: '雙手劍', name: '葦海信標',
    text: '角色造成的傷害+1。\n角色使用「元素戰技」後：本回合內，角色下次造成的傷害額外+1。（每回合1次）\n'
      + '角色受到傷害後：本回合內，角色下次造成的傷害額外+1。（每回合1次）',
    entity: {
      vars: { next: 0 }, label: e => (e.vars.next ? `下次+${e.vars.next}` : null),
      damageBonus(c, d) {
        if (!ownHit(c, d)) return;
        d.add(1 + c.vars.next);
        mark(c, 'next', 0);
      },
      afterSkill(c, e) { if (ownSkill(c, e, 'skill') && c.perRound('戰技')) mark(c, 'next', c.vars.next + 1); },
      afterDamage(c, d) { if (d.target === c.char && c.perRound('受傷')) mark(c, 'next', c.vars.next + 1); },
      roundEnd(c) { mark(c, 'next', 0); },
    },
  });

  /* 萬世流湧大典：本回合受到傷害、治療的次數（c.countRound）到 2 次時記下 vars.on（每回合1次），下次傷害 +2 */
  defineEquip('tome-of-the-eternal-flow', {
    kind: 'weapon', weapon: '法器', name: '萬世流湧大典',
    text: '角色造成的傷害+1。\n角色受到傷害或治療後：如果本回合已受到傷害或治療累計2次，則角色本回合中下次造成的傷害+2。（每回合1次）',
    entity: {
      label: e => (e.vars.on ? '下次+2' : null),
      ...hurtOrHealed(isHost, c => { if (c.countRound('受傷或治療') >= 2 && c.perRound('流湧')) mark(c, 'on', true); }),
      damageBonus(c, d) {
        if (!ownHit(c, d)) return;
        d.add(c.vars.on ? 3 : 1);
        mark(c, 'on', false);
      },
      roundEnd(c) { mark(c, 'on', false); },
    },
  });

  /* 純水流華（繁中 wiki 沒有說明，照英文原文）：入場時、結束階段附屬 1 層生命之契（共用的那一份，common.js）；
     行動階段開始時身上沒有生命之契：得到 1 顆隨機點數的骰子（隨機基礎元素骰 → 1～6 點），下次造成的傷害 +1（每回合1次） */
  defineEquip('flowing-purity', {
    kind: 'weapon', weapon: '法器', name: '純水流華',
    text: '入場時和結束階段：所附屬角色附屬1層生命之契。\n雙方選擇行動前：如果所附屬角色沒有附屬生命之契，就生成1個隨機基礎元素骰，並且角色下次造成的傷害+1。（每回合1次）',
    entity: {
      label: e => (e.vars.next ? '下次+1' : null),
      onEquip(c) { c.addStatus('生命之契', c.char, { usage: 1 }); },
      endPhase(c) { c.addStatus('生命之契', c.char, { usage: 1 }); },
      actionPhaseStart(c) {
        if (c.status('生命之契') || !c.perRound('流華')) return;
        anyDice(c, 1);
        mark(c, 'next', true);
      },
      damageBonus(c, d) {
        if (!ownHit(c, d) || !c.vars.next) return;
        d.add(1);
        mark(c, 'next', false);
      },
    },
  });
}
