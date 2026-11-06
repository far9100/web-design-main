/* ============================================================
   七聖召喚：事件骰子的裝備貼紙——天賦（第 1 組：角色 abyss-herald-wicked-torrents ～ dehya，照資料夾名稱排序）
   defineEquip(id, { kind: 'talent', character, name, text, entity })，改寫規則見 common.js 開頭和 docs/tcg-rules.md 的「事件骰子的裝備貼紙」：
   只做裝備後的被動效果（「裝備此牌後，立刻使用一次〔技能〕」不做）；抽牌、手牌的部分拿掉。
   天賦分成四個檔（talents-1.js～talents-4.js）只是為了分開寫；要在 data/equipment-cards.js 之後、catalog.js 之前載入
   「裝備有此牌的X生成的Y」：X 用技能生成（或重新生成）Y 之後在 Y 的 vars 記一筆（made），效果寫在天賦上、看 Y 有沒有記號；
   X 被擊倒、天賦跟著移除之後，Y 就沒有這個額外效果了。
   要改技能本身的（艾爾海森、千織）寫在角色檔裡，用 c.status('天賦名稱') 判斷
   ============================================================ */
{
  /* ---------- 小工具 ---------- */
  /* 改 c.vars 的一個值：有變才讓畫面更新（圖示上的字） */
  const mark = (c, key, value) => { if (c.vars[key] !== value) { c.vars[key] = value; c.touch(); } };
  const MADE = 'talentMade';
  /* afterSkill：所附屬角色用 type 技能之後，在我方場上的 name 記上「裝備天賦時生成的」 */
  const markMade = (c, e, type, name) => {
    if (!ownSkill(c, e, type)) return;
    const made = c.find(name);
    if (made) made.vars[MADE] = true;
  };
  /* 我方場上記過號的 name（沒有是 null） */
  const made = (c, name) => { const e = c.find(name); return e && e.vars[MADE] ? e : null; };
  /* 角色的某個狀態被移除、角色還活著（「觸發X之新生時」：免於被擊倒的狀態用掉了） */
  const lostStatus = (c, e, name) => e.entity.def === c.def(name) && e.host === c.char && c.char.alive;
  const SWORDS = ['單手劍', '雙手劍', '長柄武器'];
  const isElectro = d => d.element === 'electro' || d.with === 'electro';
  const isDendro = d => d.element === 'dendro' || d.with === 'dendro';

  /* ---------- 天賦生成的狀態 ---------- */
  /* 燼火重燃：淵火加護（2 點護盾；護盾值用完才移除的話對敵方所有角色造成 1 點穿透傷害） */
  defineShared('淵火加護', {
    kind: 'status', shield: true, usage: 2, element: 'pyro',
    text: '為所附屬角色提供2點護盾。\n此護盾耗盡後：對所有敵方角色造成1點穿透傷害。',
    onRemove(c) { if (!(c.usage > 0)) for (const ch of c.oppAlive()) c.pierce(1, ch); },
  });

  /* 白芒之書：Silver Isotoma（繁中沒有正式譯名，自己取「銀華」） */
  defineShared('銀華', {
    kind: 'combat', usage: 2, stack: true, element: 'geo',
    text: '我方角色進行下落攻擊後：對所有敵方後臺角色造成1點穿透傷害。\n可用次數：2（可疊加）',
    afterSkill(c, e) {
      if (e.who !== c.me.who || e.type !== 'normal' || !e.plunging) return;
      c.damageStandby(1);
      c.consume();
    },
  });

  /* ---------- 深淵使徒·激流：暗流湧動 ---------- */
  /* 暗流的詛咒用角色檔的那一份（敵方場上，用元素戰技或元素爆發多花 1 個骰子，可用次數 2） */
  defineEquip('surging-undercurrent', {
    kind: 'talent', character: 'invokation/abyss-herald-wicked-torrents', name: '暗流湧動',
    text: '入場時：如果裝備有此牌的深淵使徒·激流已觸發過水之新生，則在敵方場上生成暗流的詛咒。\n'
      + '裝備有此牌的深淵使徒·激流被擊倒或觸發水之新生時：在敵方場上生成暗流的詛咒。',
    entity: {
      onEquip(c) { if (c.char.vars.reborn) c.addOppCombat('暗流的詛咒'); },
      entityRemoved(c, e) { if (lostStatus(c, e, '水之新生')) c.addOppCombat('暗流的詛咒'); },
      hostDefeated(c) { c.addOppCombat('暗流的詛咒'); },
    },
  });

  /* ---------- 深淵詠者·淵火：燼火重燃 ---------- */
  defineEquip('embers-rekindled', {
    kind: 'talent', character: 'invokation/abyss-lector-fathomless-flames', name: '燼火重燃',
    text: '入場時：如果裝備有此牌的深淵詠者·淵火已觸發過火之新生，就立刻棄置此牌，為角色附屬淵火加護。\n'
      + '裝備有此牌的深淵詠者·淵火觸發火之新生時：棄置此牌，為角色附屬淵火加護。\n'
      + '（淵火加護：提供2點護盾，保護所附屬角色；此護盾耗盡後，對所有敵方角色造成1點穿透傷害）',
    entity: {
      onEquip(c) {
        if (!c.char.vars.reborn) return;
        c.addStatus('淵火加護');
        c.remove();
      },
      entityRemoved(c, e) {
        if (!lostStatus(c, e, '火之新生')) return;
        c.addStatus('淵火加護');
        c.remove();
      },
    },
  });

  /* ---------- 深淵詠者·紫電：侵雷重閃 ---------- */
  defineEquip('chain-lightning-cascade', {
    kind: 'talent', character: 'invokation/abyss-lector-violet-lightning', name: '侵雷重閃',
    text: '入場時：如果裝備有此牌的深淵詠者·紫電已觸發過雷之新生，則使敵方出戰角色失去1點充能。\n'
      + '裝備有此牌的深淵詠者·紫電被擊倒或觸發雷之新生時：棄置此牌，使敵方出戰角色失去1點充能。',
    entity: {
      onEquip(c) { if (c.char.vars.reborn) c.loseEnergy(1, c.oppActive); },
      entityRemoved(c, e) {
        if (!lostStatus(c, e, '雷之新生')) return;
        c.loseEnergy(1, c.oppActive);
        c.remove();
      },
      hostDefeated(c) { c.loseEnergy(1, c.oppActive); },
    },
  });

  /* ---------- 艾爾海森：正理（寫在角色檔的殊境·顯象縛結；抽 1 張牌拿掉） ---------- */
  defineEquip('structuration', {
    kind: 'talent', character: 'invokation/alhaitham', name: '正理',
    text: '裝備有此牌的艾爾海森使用殊境·顯象縛結時：如果消耗了持續回合至少為1的琢光鏡，則總是附屬持續回合為3的琢光鏡。',
    entity: {},
  });

  /* ---------- 阿貝多：神性之隕 ---------- */
  defineEquip('descent-of-divinity', {
    kind: 'talent', character: 'invokation/albedo', name: '神性之隕',
    text: '裝備有此牌的阿貝多在場時，如果我方場上存在陽華，則我方角色進行下落攻擊時造成的傷害+1。',
    entity: {
      damageBonus(c, d) { if (d.from === c.me && d.by && d.plunging && c.has('陽華')) d.add(1); },
    },
  });

  /* ---------- 阿貝多：白芒之書 ----------
     原文是快速行動「裝備並召喚陽華」：召喚改成入場時；「召喚陽華時」包括阿貝多用技能召喚（已經在場、重新召喚也算）。
     隨機基礎元素骰 → 1～6 點的骰子 */
  const isotoma = c => { c.addCombat('銀華'); anyDice(c, 1); };
  defineEquip('book-of-blinding-light', {
    kind: 'talent', character: 'invokation/albedo', name: '白芒之書',
    text: '入場時：召喚陽華。\n我方召喚陽華時：生成2層銀華，並獲得1個1～6點的骰子。\n'
      + '（銀華：我方角色進行下落攻擊後，對所有敵方後臺角色造成1點穿透傷害。可用次數：2，可疊加）',
    entity: {
      onEquip(c) {
        const had = c.find('陽華');
        c.summon('陽華');
        if (had) isotoma(c);                                       // 重新召喚不算「入場」，自己補
      },
      entityAdded(c, e) { if (e.who === c.me.who && e.entity.def === c.def('陽華')) isotoma(c); },
      beforeSkill(c, e) { if (ownSkill(c, e, 'skill')) c.vars.had = Boolean(c.find('陽華')); },
      afterSkill(c, e) { if (ownSkill(c, e, 'skill') && c.vars.had) isotoma(c); },
    },
  });

  /* ---------- 白朮：在地為化（出戰角色類型的元素骰 → 4～6 點的骰子） ---------- */
  defineEquip('all-things-are-of-the-earth', {
    kind: 'talent', character: 'invokation/baizhu', name: '在地為化',
    text: '裝備有此牌的白朮在場，無郤氣護盾觸發治療效果時：獲得1個4～6點的骰子。',
    entity: {
      healBonus(c, h) { if (h.from === c.me && h.source && h.source.def === c.def('無郤氣護盾')) elementDice(c, 1); },
    },
  });

  /* ---------- 芭芭拉：光輝的季節 ---------- */
  defineEquip('glorious-season', {
    kind: 'talent', character: 'invokation/barbara', name: '光輝的季節',
    text: '裝備有此牌的芭芭拉在場時，歌聲之環會使我方執行「切換角色」行動時少花費1個骰子。（每回合1次）',
    entity: {
      cost(c, q) {
        if (q.kind === 'switch' && q.who === c.me.who && c.has('歌聲之環') && !c.usedThisRound('季節')) q.reduce(1, () => c.perRound('季節'));
      },
    },
  });

  /* ---------- 北斗：霹靂連霄 ----------
     踏潮是準備技能（不觸發「使用技能後」）：踏潮造成傷害後就算用了。本回合普通攻擊少花費 1 個骰子，最多 2 次（vars.n） */
  defineEquip('lightning-storm', {
    kind: 'talent', character: 'invokation/beidou', name: '霹靂連霄',
    text: '裝備有此牌的北斗使用踏潮後：使北斗本回合內「普通攻擊」少花費1個骰子。（最多觸發2次）',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `普攻-1 ×${e.vars.n}` : null),
      afterDamage(c, d) { if (ownHit(c, d) && d.skill && d.skill.name === '踏潮') mark(c, 'n', 2); },
      cost(c, q) {
        if (q.kind === 'skill' && q.char === c.char && q.type === 'normal' && c.vars.n > 0) q.reduce(1, () => mark(c, 'n', c.vars.n - 1));
      },
      roundEnd(c) { mark(c, 'n', 0); },
    },
  });

  /* ---------- 班尼特：冒險憧憬 ---------- */
  defineEquip('grand-expectation', {
    kind: 'talent', character: 'invokation/bennett', name: '冒險憧憬',
    text: '裝備有此牌的班尼特生成的鼓舞領域，其傷害提升效果改為總是生效，不再具有生命值限制。',
    entity: {
      afterSkill(c, e) { markMade(c, e, 'burst', '鼓舞領域'); },
      /* 鼓舞領域自己在生命值至少為 7 時 +2；不到 7 的這裡補上 */
      damageBonus(c, d) { if (d.from === c.me && d.by && d.skillType && d.by.hp < 7 && made(c, '鼓舞領域')) d.add(2); },
    },
  });

  /* ---------- 黑蛇騎士·摧岩之鉞：「曾如磐石抵擋黑水奔流…」（自身附著岩元素，和堅岩姿態一樣） ---------- */
  defineEquip('once-stood-against-the-tide-of-dark-waters-like-bedrock', {
    kind: 'talent', character: 'invokation/black-serpent-knight-rockbreaker-ax', name: '「曾如磐石抵擋黑水奔流…」',
    text: '入場時、行動階段開始時：黑蛇騎士·摧岩之鉞自身附著岩元素。',
    entity: {
      onEquip(c) { c.apply('geo', c.char); },
      actionPhaseStart(c) { c.apply('geo', c.char); },
    },
  });

  /* ---------- 坎蒂絲：衍溢的汐潮 ---------- */
  defineEquip('the-overflow', {
    kind: 'talent', character: 'invokation/candace', name: '衍溢的汐潮',
    text: '裝備有此牌的坎蒂絲生成的赤冕祝禱額外具有以下效果：我方角色普通攻擊後：造成1點水元素傷害。（每回合1次）',
    entity: {
      afterSkill(c, e) {
        markMade(c, e, 'burst', '赤冕祝禱');
        if (e.who === c.me.who && e.type === 'normal' && made(c, '赤冕祝禱') && c.perRound('汐潮')) c.damage(1, 'hydro');
      },
    },
  });

  /* ---------- 夏洛蒂：以有趣相關為要義 ---------- */
  defineEquip('a-summation-of-interest', {
    kind: 'talent', character: 'invokation/charlotte', name: '以有趣相關為要義',
    text: '裝備有此牌的夏洛蒂在場時，我方角色進行普通攻擊後：如果對方場上有角色附屬有瞬時剪影，則治療我方出戰角色2點。（每回合1次）',
    entity: {
      afterSkill(c, e) {
        if (e.who !== c.me.who || e.type !== 'normal') return;
        if (c.oppAlive().some(ch => c.status('瞬時剪影', ch)) && c.perRound('要義')) c.heal(2, c.active);
      },
    },
  });

  /* ---------- 千織：落染五色（寫在角色檔的羽袖一觸） ---------- */
  defineEquip('in-five-colors-dyed', {
    kind: 'talent', character: 'invokation/chiori', name: '落染五色',
    text: '裝備有此牌的千織使用羽袖一觸時：額外召喚1個平靜養神之袖，並改為從4個千織的自動制御人形中挑選1個並召喚。',
    entity: {},
  });

  /* ---------- 重雲：吐納真定 ---------- */
  defineEquip('steady-breathing', {
    kind: 'talent', character: 'invokation/chongyun', name: '吐納真定',
    text: '裝備有此牌的重雲生成的重華疊霜領域獲得以下效果：使我方單手劍、雙手劍或長柄武器角色的普通攻擊傷害+1。',
    entity: {
      afterSkill(c, e) { markMade(c, e, 'skill', '重華疊霜領域'); },
      damageBonus(c, d) {
        if (d.from === c.me && d.by && d.skillType === 'normal' && SWORDS.includes(d.by.weapon) && made(c, '重華疊霜領域')) d.add(1);
      },
    },
  });

  /* ---------- 茜特菈莉：五重天的寒雨 ----------
     「接下來2次」記在 vars.n（不會因為回合結束清掉）；茜特菈莉不在夜魂加持中就拿不到夜魂值 */
  defineEquip('mamaloacos-frigid-rain', {
    kind: 'talent', character: 'invokation/citlali', name: '五重天的寒雨',
    text: '敵方角色受到凍結或融化反應的傷害後：我方接下來2次造成的水元素傷害或火元素傷害+1，茜特菈莉獲得1點夜魂值。（每回合1次）',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `水火+1 ×${e.vars.n}` : null),
      afterDamage(c, d) {
        if (d.to !== c.op || (d.reaction !== 'frozen' && d.reaction !== 'melt') || !c.perRound('寒雨')) return;
        mark(c, 'n', 2);
        c.gainNightsoul(1);
      },
      damageBonus(c, d) {
        if (d.from !== c.me || (d.element !== 'hydro' && d.element !== 'pyro') || !(c.vars.n > 0)) return;
        d.add(1);
        mark(c, 'n', c.vars.n - 1);
      },
    },
  });

  /* ---------- 克洛琳德：破夜的明焰 ---------- */
  defineEquip('dark-shattering-flame', {
    kind: 'talent', character: 'invokation/clorinde', name: '破夜的明焰',
    text: '我方觸發雷元素相關反應後：本回合克洛琳德下次造成的傷害+1。（可疊加，最多疊加到+3）',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `+${e.vars.n}` : null),
      reaction(c, d) { if (d.from === c.me && isElectro(d)) mark(c, 'n', Math.min(3, c.vars.n + 1)); },
      damageBonus(c, d) {
        if (!ownHit(c, d) || !c.vars.n) return;
        d.add(c.vars.n);
        mark(c, 'n', 0);
      },
      roundEnd(c) { mark(c, 'n', 0); },
    },
  });

  /* ---------- 柯萊：飛葉迴斜 ----------
     「使用了拂花偈葉的回合中」：開始用拂花偈葉時就記下回合（拂花偈葉自己引發的反應也算） */
  defineEquip('floral-sidewinder', {
    kind: 'talent', character: 'invokation/collei', name: '飛葉迴斜',
    text: '裝備有此牌的柯萊使用了拂花偈葉的回合中，我方角色的技能引發草元素相關反應後：造成1點草元素傷害。（每回合1次）',
    entity: {
      beforeSkill(c, e) { if (ownSkill(c, e, 'skill')) c.vars.used = c.round; },
      reaction(c, d) {
        if (c.vars.used !== c.round || !d.by || d.by.owner !== c.me || !isDendro(d)) return;
        if (c.perRound('飛葉')) c.damage(1, 'dendro');
      },
    },
  });

  /* 嚴寒：女士的規則檔有載入（她在這一局裡）就用她的那一份（和熾熱互相移除）；
     畫面上角色規則檔只載入這一局的角色，沒有女士時用這份一樣效果的 */
  const COLD = {
    name: '嚴寒', scope: null, kind: 'status', usage: 1, element: 'cryo',
    text: '結束階段：對附屬角色造成1點冰元素傷害。\n可用次數：1',
    endPhase(c) { c.damage(1, 'cryo', c.char); c.consume(); },
  };
  const signoraCold = () => {
    const signora = CHAR_RULES['invokation/la-signora'];
    return (signora && signora.entities && signora.entities['嚴寒']) || COLD;
  };

  /* ---------- 無相之冰：嚴霜稜晶 ----------
     「打出時：附屬冰晶核心」改成入場時；嚴寒用女士（la-signora）的那一份 */
  defineEquip('sternfrost-prism', {
    kind: 'talent', character: 'invokation/cryo-hypostasis', name: '嚴霜稜晶',
    text: '入場時：使無相之冰附屬冰晶核心。\n裝備有此牌的無相之冰觸發冰晶核心後：對敵方出戰角色附屬嚴寒。\n'
      + '（嚴寒：結束階段，對所附屬角色造成1點冰元素傷害。可用次數：1）',
    entity: {
      onEquip(c) { c.addStatus('冰晶核心'); },
      entityRemoved(c, e) {
        if (lostStatus(c, e, '冰晶核心') && c.oppActive) c.addStatus(signoraCold(), c.oppActive);
      },
    },
  });

  /* ---------- 賽諾：落羽的裁擇 ---------- */
  defineEquip('featherfall-judgment', {
    kind: 'talent', character: 'invokation/cyno', name: '落羽的裁擇',
    text: '裝備有此牌的賽諾在啟途誓使的「憑依」級數為偶數時，使用秘儀·律淵渡魂造成的傷害+1。',
    entity: {
      damageBonus(c, d) {
        const pact = c.status('啟途誓使');
        if (ownHit(c, d) && d.skill && d.skill.name === '秘儀 · 律淵渡魂' && pact && pact.vars.level % 2 === 0) d.add(1);
      },
    },
  });

  /* ---------- 塔利雅：願一切歡睦陪伴你 ---------- */
  defineEquip('you-shall-go-out-with-joy', {
    kind: 'talent', character: 'invokation/dahlia', name: '願一切歡睦陪伴你',
    text: '裝備有此牌的塔利雅在場，我方角色被擊倒時：如果我方場上有西風之眷，則移除所有西風之眷，使角色免於被擊倒，並治療該角色到2點生命值。',
    entity: {
      beforeDefeat(c, e) {
        const favor = !e.saved && e.char.owner === c.me && c.find('西風之眷');
        if (!favor) return;
        c.remove(favor);
        e.prevent(2);
      },
    },
  });

  /* ---------- 迪希雅：崇誠之真 ---------- */
  defineEquip('stalwart-and-true', {
    kind: 'talent', character: 'invokation/dehya', name: '崇誠之真',
    text: '結束階段：如果裝備有此牌的迪希雅生命值不多於6，則治療該角色2點。',
    entity: {
      endPhase(c) { if (c.char.hp <= 6) c.heal(2); },
    },
  });

  /* ---------- 荒瀧一斗：荒瀧第一（本回合第幾次普通攻擊記在 vars.nth） ---------- */
  defineEquip('arataki-ichiban', {
    kind: 'talent', character: 'invokation/arataki-itto', name: '荒瀧第一',
    text: '裝備有此牌的荒瀧一斗每回合第2次及以後使用喧嘩屋傳說時：如果觸發亂神之怪力，傷害額外+1。',
    entity: {
      beforeSkill(c, e) { if (ownSkill(c, e, 'normal')) c.vars.nth = c.countRound('喧嘩'); },
      damageBonus(c, d) {
        if (!ownHit(c, d) || d.skillType !== 'normal' || !d.charged || !(c.vars.nth >= 2)) return;
        const power = c.status('亂神之怪力');
        if (power && power.usage > 0) d.add(1);                 // 裝備在角色狀態之前觸發：亂神之怪力這時還沒用掉
      },
    },
  });

  /* ---------- 安柏：一觸即發 ---------- */
  defineEquip('bunny-triggered', {
    kind: 'talent', character: 'invokation/amber', name: '一觸即發',
    text: '安柏普通攻擊後：如果此牌和兔兔伯爵仍在場，則引爆兔兔伯爵，造成4點火元素傷害。',
    entity: {
      afterSkill(c, e) {
        const bunny = ownSkill(c, e, 'normal') && c.find('兔兔伯爵');
        if (!bunny) return;
        c.damage(4, 'pyro', c.oppActive, { source: bunny });
        c.remove(bunny);
      },
    },
  });

  /* ---------- 阿蕾奇諾：所有的仇與債皆由我償…（生命之契用 common.js 共用的那一份） ---------- */
  defineEquip('all-reprisals-and-arrears-mine-to-bear', {
    kind: 'talent', character: 'invokation/arlecchino', name: '所有的仇與債皆由我償…',
    text: '入場時：使阿蕾奇諾附屬3層生命之契。\n裝備有此牌的阿蕾奇諾受到傷害時，若可能，消耗1層生命之契，以抵消1點傷害。',
    entity: {
      onEquip(c) { c.addStatus('生命之契', c.char, { usage: 3 }); },
      damageReduce(c, d) {
        const pact = d.target === c.char && d.value > 0 && c.status('生命之契');
        if (pact && pact.usage > 0 && d.reduce(1) > 0) c.consume(1, pact);
      },
    },
  });
}
