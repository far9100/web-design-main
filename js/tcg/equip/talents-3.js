/* ============================================================
   七聖召喚：事件骰子的裝備貼紙——天賦（第 3 組：角色 jadeplume-terrorshroom ～ qiqi，照資料夾名稱排序）
   defineEquip(id, { kind: 'talent', character, name, text, entity })，改寫規則見 common.js 開頭和 docs/tcg-rules.md 的「事件骰子的裝備貼紙」：
   只做裝備後的被動效果（「裝備此牌後，立刻使用一次〔技能〕」不做）；抽牌、手牌的部分拿掉。
   天賦分成四個檔（talents-1.js～talents-4.js）只是為了分開寫；要在 data/equipment-cards.js 之後、catalog.js 之前載入
   不做（留在 catalog 的「效果製作中」）：
     · 起死回骸（七七）：要「復甦」被擊倒的角色，引擎、畫面都還沒有復甦
     · 歸芒攜信（萊依拉）、夜域賜禮·團結爐心（卡齊娜）：整張只有抽牌
     · 夜域賜禮·索報皆償（基尼奇）：整張靠手牌（竊取對方手牌）
   天賦的實體 scope 是那位角色，c.def、c.status、c.find 用名稱先找那位角色自己的狀態、召喚物
   ============================================================ */
{
  /* ---------- 小工具 ---------- */
  /* 改 c.vars 的一個值：有變才讓畫面更新（圖示上的字） */
  const mark = (c, key, value) => { if (c.vars[key] !== value) { c.vars[key] = value; c.touch(); } };
  /* 所附屬角色使用了叫 name 的技能（afterSkill／beforeSkill 的 e） */
  const usedSkill = (c, e, name) => e.char === c.char && e.name === name;
  /* 我方打敵方的傷害 */
  const ourHit = (c, d) => d.from === c.me && d.to === c.op;
  /* 水元素相關反應（水打出來的，或打在水附著上的） */
  const hydroReaction = d => Boolean(d.reaction) && (d.element === 'hydro' || d.with === 'hydro');
  /* 我方隊伍裡有這種元素的角色（包含被擊倒的） */
  const teamHas = (c, el) => c.chars.some(ch => ch.element === el);

  /* ---------- 莫娜：沉沒的預言 ---------- */
  defineEquip('prophecy-of-submersion', {
    kind: 'talent', character: 'invokation/mona', name: '沉沒的預言',
    text: '裝備有此牌的莫娜出戰期間，我方引發的水元素相關反應傷害額外+2。',
    entity: {
      damageBonus(c, d) { if (c.isActive && ourHit(c, d) && hydroReaction(d)) d.add(2); },
    },
  });

  /* ---------- 神里綾華：寒天宣命祝詞 ----------
     冰元素附魔只會附屬在綾華自己身上（霰步），所以就是「綾華身上有冰元素附魔時，她造成的冰元素傷害+1」 */
  defineEquip('kanten-senmyou-blessing', {
    kind: 'talent', character: 'invokation/kamisato-ayaka', name: '寒天宣命祝詞',
    text: '裝備有此牌的神里綾華生成的冰元素附魔會使所附屬角色造成的冰元素傷害+1。\n切換到裝備有此牌的神里綾華時：少花費1個骰子。（每回合1次）',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d) && d.element === 'cryo' && c.status('冰元素附魔')) d.add(1); },
      cost(c, q) {
        if (q.kind !== 'switch' || q.who !== c.me.who || q.to !== c.char || c.usedThisRound('切換')) return;
        q.reduce(1, () => c.perRound('切換'));
      },
    },
  });

  /* ---------- 凱亞：冷血之劍 ---------- */
  defineEquip('cold-blooded-strike', {
    kind: 'talent', character: 'invokation/kaeya', name: '冷血之劍',
    text: '裝備有此牌的凱亞使用霜襲後：治療自身2點。（每回合1次）',
    entity: {
      afterSkill(c, e) { if (usedSkill(c, e, '霜襲') && c.perRound('冷血')) c.heal(2); },
    },
  });

  /* ---------- 琴：蒲公英的國土 ---------- */
  defineEquip('lands-of-dandelion', {
    kind: 'talent', character: 'invokation/jean', name: '蒲公英的國土',
    text: '裝備有此牌的琴在場時，蒲公英領域會使我方造成的風元素傷害+1。',
    entity: {
      damageBonus(c, d) { if (ourHit(c, d) && d.element === 'anemo' && c.find('蒲公英領域')) d.add(1); },
    },
  });

  /* ---------- 凝光：儲之千日，用之一刻 ---------- */
  defineEquip('strategic-reserve', {
    kind: 'talent', character: 'invokation/ningguang', name: '儲之千日，用之一刻',
    text: '裝備有此牌的凝光在場時，璇璣屏會使我方造成的岩元素傷害+1。',
    entity: {
      damageBonus(c, d) { if (ourHit(c, d) && d.element === 'geo' && c.find('璇璣屏')) d.add(1); },
    },
  });

  /* ---------- 諾艾爾：支援就交給我吧 ---------- */
  defineEquip('i-got-your-back', {
    kind: 'talent', character: 'invokation/noelle', name: '支援就交給我吧',
    text: '裝備有此牌的諾艾爾生成的護體岩鎧，會在諾艾爾使用普通攻擊後，治療我方所有角色1點。（每回合1次）',
    entity: {
      afterSkill(c, e) {
        if (ownSkill(c, e, 'normal') && c.find('護體岩鎧') && c.perRound('支援')) c.healAll(1);
      },
    },
  });

  /* ---------- 愚人眾·藏鏡仕女：鏡錮之籠 ----------
     繁中 wiki 寫「切換到其他角色時元素骰費用+1」（水光破鏡本來就有），照英文原文：受到的水元素傷害+1。
     瀲波綻放（這裡的技能名）結算後，把對方身上的水光破鏡改成 3 回合、記上 vars.cage */
  defineEquip('mirror-cage', {
    kind: 'talent', character: 'invokation/mirror-maiden', name: '鏡錮之籠',
    text: '裝備有此牌的愚人眾·藏鏡仕女生成的水光破鏡獲得以下效果：\n初始持續回合+1，並且所附屬角色受到的水元素傷害+1。',
    entity: {
      afterSkill(c, e) {
        if (!usedSkill(c, e, '瀲波綻放')) return;
        for (const ch of c.oppChars) {
          const mirror = c.status('水光破鏡', ch);
          if (!mirror) continue;
          mirror.duration = (c.def('水光破鏡').duration || 2) + 1;
          mirror.vars.cage = true;
          c.touch(mirror);
        }
      },
      damageBonus(c, d) {
        if (d.element !== 'hydro' || d.to !== c.op) return;
        const mirror = c.status('水光破鏡', d.target);
        if (mirror && mirror.vars.cage) d.add(1);
      },
    },
  });

  /* ---------- 魔偶劍鬼：機巧神通 ---------- */
  defineEquip('transcendent-automaton', {
    kind: 'talent', character: 'invokation/maguu-kenki', name: '機巧神通',
    text: '裝備有此牌的魔偶劍鬼施放孤風刀勢後，我方切換到後一個角色；施放霜馳影突後，我方切換到前一個角色。',
    entity: {
      afterSkill(c, e) {
        if (usedSkill(c, e, '孤風刀勢')) c.switchNext();
        else if (usedSkill(c, e, '霜馳影突')) c.switchPrev();
      },
    },
  });

  /* ---------- 翠翎恐蕈：孢子增殖 ----------
     上限寫在角色檔的活化激能（js/tcg/chars/jadeplume-terrorshroom.js：裝備這張就是 4 層），這裡只有說明 */
  defineEquip('proliferating-spores', {
    kind: 'talent', character: 'invokation/jadeplume-terrorshroom', name: '孢子增殖',
    text: '裝備有此牌的翠翎恐蕈，可累積的「活化激能」層數+1。',
    entity: {},
  });

  /* ---------- 可莉：砰砰禮物 ----------
     蹦蹦炸彈結算後，自己身上的爆裂火花至少 2 次 */
  defineEquip('pounding-surprise', {
    kind: 'talent', character: 'invokation/klee', name: '砰砰禮物',
    text: '裝備有此牌的可莉生成的爆裂火花的可用次數+1。',
    entity: {
      afterSkill(c, e) {
        if (!usedSkill(c, e, '蹦蹦炸彈')) return;
        const spark = c.status('爆裂火花');
        if (spark && spark.usage < 2) { spark.usage = 2; c.touch(spark); }
      },
    },
  });

  /* ---------- 九條裟羅：我界 ----------
     鳴煌護持自己的加傷會用掉次數（可能就移除了），所以先在 damageElement 看身上有沒有，記在 d.tags */
  defineEquip('sin-of-pride', {
    kind: 'talent', character: 'invokation/kujou-sara', name: '我界',
    text: '裝備有此牌的九條裟羅在場時，我方附屬有鳴煌護持的雷元素角色，元素戰技和元素爆發造成的傷害額外+1。',
    entity: {
      damageElement(c, d) {
        const ch = d.by;
        if (!ch || ch.owner !== c.me || d.to === c.me || ch.element !== 'electro') return;
        if ((d.skillType === 'skill' || d.skillType === 'burst') && c.status('鳴煌護持', ch)) d.tags.我界 = true;
      },
      damageBonus(c, d) { if (d.tags.我界) d.add(1); },
    },
  });

  /* ---------- 神里綾人：鏡華風姿 ---------- */
  defineEquip('kyouka-fuushi', {
    kind: 'talent', character: 'invokation/kamisato-ayato', name: '鏡華風姿',
    text: '裝備有此牌的神里綾人觸發瀧迴鑑花的效果時，對生命值不多於6的敵人傷害額外+1。',
    entity: {
      damageBonus(c, d) {
        if (ownHit(c, d) && d.skillType === 'normal' && d.to === c.op && d.target.hp <= 6 && c.status('瀧廻鑑花')) d.add(1);
      },
    },
  });

  /* ---------- 納西妲：心識蘊藏之種 ----------
     火：我方打出元素反應的那位敵方角色（afterDamage 先記下第幾位：我方的觸發比蘊種印先），蘊種印對他造成的穿透傷害改成草元素傷害；
     雷：摩耶之殿入場時（新加上，不是重新整理），對方場上每個蘊種印 +1 次；
     水：心景幻成結算後，摩耶之殿改成 3 回合 */
  defineEquip('the-seed-of-stored-knowledge', {
    kind: 'talent', character: 'invokation/nahida', name: '心識蘊藏之種',
    text: '裝備有此牌的納西妲在場時，根據我方隊伍中存在的元素類型提供效果：\n'
      + '火元素：摩耶之殿在場時，自身受到元素反應觸發蘊種印的敵方角色，所受蘊種印的穿透傷害改為草元素傷害；\n'
      + '雷元素：摩耶之殿入場時，使目前對方場上蘊種印的可用次數+1；\n'
      + '水元素：裝備有此牌的納西妲所生成的摩耶之殿初始持續回合+1。',
    entity: {
      vars: { seedAt: -1 },
      afterDamage(c, d) {
        if (ourHit(c, d) && d.reaction && teamHas(c, 'pyro') && c.find('摩耶之殿')) c.vars.seedAt = d.target.index;
      },
      damageTarget(c, d) {
        if (!d.piercing || d.to !== c.op || !d.source || d.source.def !== c.def('蘊種印')) return;
        if (d.target.index !== c.vars.seedAt || !teamHas(c, 'pyro') || !c.find('摩耶之殿')) return;
        d.element = 'dendro';
        d.piercing = false;
      },
      entityAdded(c, e) {
        if (e.who !== c.me.who || e.entity.def !== c.def('摩耶之殿') || !teamHas(c, 'electro')) return;
        for (const ch of c.oppChars) {
          const seed = c.status('蘊種印', ch);
          if (seed) c.addUsage(1, seed);
        }
      },
      afterSkill(c, e) {
        if (!usedSkill(c, e, '心景幻成') || !teamHas(c, 'hydro')) return;
        const shrine = c.find('摩耶之殿');
        if (shrine) { shrine.duration = (c.def('摩耶之殿').duration || 2) + 1; c.touch(shrine); }
      },
      roundEnd(c) { c.vars.seedAt = -1; },
    },
  });

  /* ---------- 麗莎：脈衝的魔女 ----------
     附屬引雷照麗莎的規則：已經有就疊加1層，沒有就附屬（2層） */
  defineEquip('pulsating-witch', {
    kind: 'talent', character: 'invokation/lisa', name: '脈衝的魔女',
    text: '切換到裝備有此牌的麗莎後：使敵方出戰角色附屬引雷。（每回合1次）',
    entity: {
      afterSwitch(c, e) {
        const target = c.oppActive;
        if (e.who !== c.me.who || e.to !== c.char || !target || !c.perRound('脈衝')) return;
        const old = c.status('引雷', target);
        if (old) c.addUsage(1, old);
        else c.addStatus('引雷', target);
      },
    },
  });

  /* ---------- 妮露：星天的花雨 ---------- */
  defineEquip('the-starry-skies-their-flowers-rain', {
    kind: 'talent', character: 'invokation/nilou', name: '星天的花雨',
    text: '裝備有此牌的妮露在場時：我方豐穰之核造成的傷害+1。',
    entity: {
      damageBonus(c, d) { if (ourHit(c, d) && d.source && d.source.def === c.def('豐穰之核')) d.add(1); },
    },
  });

  /* ---------- 林尼：完場喝彩 ----------
     「具有火元素附著」看的是反應之前（damageElement 記在 d.tags） */
  defineEquip('conclusive-ovation', {
    kind: 'talent', character: 'invokation/lyney', name: '完場喝彩',
    text: '裝備有此牌的林尼在場時，林尼自身和怪笑貓貓帽對具有火元素附著的角色造成的傷害+2。（每回合1次）',
    entity: {
      damageElement(c, d) { if (d.target.aura.includes('pyro')) d.tags.完場喝彩 = true; },
      damageBonus(c, d) {
        if (!ourHit(c, d) || !d.tags.完場喝彩) return;
        const hat = d.source && d.source.def === c.def('怪笑貓貓帽');
        if ((ownHit(c, d) || hat) && c.perRound('喝彩')) d.add(2);
      },
    },
  });

  /* ---------- 琳妮特：如影流露的冷刃 ----------
     第幾次照角色技能自己的計數（角色的 vars「count:謎影障身法」，技能裡加）：開始時已經用過 1 次就是第二次 */
  defineEquip('a-cold-blade-like-a-shadow', {
    kind: 'talent', character: 'invokation/lynette', name: '如影流露的冷刃',
    text: '裝備有此牌的琳妮特每回合第二次使用謎影障身法時：傷害+2，並強制敵方切換到前一個角色。',
    entity: {
      beforeSkill(c, e) {
        if (!usedSkill(c, e, '謎影障身法')) return;
        const v = c.char.vars['count:謎影障身法'];
        c.vars.second = c.vars.hit = Boolean(v && v.round === c.round && v.n === 1);
      },
      damageBonus(c, d) {
        if (!c.vars.hit || !ownHit(c, d) || !d.skill || d.skill.name !== '謎影障身法') return;
        d.add(2);
        c.vars.hit = false;
      },
      afterSkill(c, e) {
        if (!c.vars.second || !usedSkill(c, e, '謎影障身法')) return;
        c.vars.second = c.vars.hit = false;
        if (c.oppActive) c.switchOpp('prev');
      },
    },
  });

  /* ---------- 「女士」：苦痛奉還 ----------
     原本是打出時的「生成3個女士目前元素類型的元素骰」→ 入場時 3 個 4～6 點的骰子 */
  defineEquip('pain-for-pain', {
    kind: 'talent', character: 'invokation/la-signora', name: '苦痛奉還',
    text: '入場時：獲得3個4～6點的骰子。\n角色受到至少為3點的傷害時：抵消1點傷害，然後根據「女士」的形態對敵方出戰角色附屬嚴寒或熾熱。（每回合1次）',
    entity: {
      onEquip(c) { elementDice(c, 3); },
      damageReduce(c, d) {
        if (d.target !== c.char || !(d.value >= 3) || !c.perRound('奉還')) return;
        d.reduce(1);
        const foe = c.oppActive;
        if (foe) c.addStatus(c.char.vars.burned ? '熾熱' : '嚴寒', foe);
      },
    },
  });

  /* ---------- 那維萊特：古海孑遺的權柄 ----------
     「接下來2次」記在 vars.n（再觸發是補回 2，不疊加） */
  defineEquip('heir-to-the-ancient-seas-authority', {
    kind: 'talent', character: 'invokation/neuvillette', name: '古海孑遺的權柄',
    text: '我方角色引發水元素相關反應後：裝備有此牌的那維萊特接下來2次造成的傷害+1。',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `+1×${e.vars.n}` : null),
      reaction(c, d) { if (ourHit(c, d) && hydroReaction(d)) mark(c, 'n', 2); },
      damageBonus(c, d) {
        if (!c.vars.n || !ownHit(c, d) || d.to === c.me) return;
        d.add(1);
        mark(c, 'n', c.vars.n - 1);
      },
    },
  });

  /* ---------- 久岐忍：割捨軟弱之心（繁中 wiki 沒有說明，照英文原文） ---------- */
  defineEquip('to-ward-weakness', {
    kind: 'talent', character: 'invokation/kuki-shinobu', name: '割捨軟弱之心',
    text: '裝備有此牌的久岐忍被擊倒時：不會被擊倒，改為治療自身到1點生命值。（每回合1次）\n裝備有此牌的久岐忍生命值不多於5時：造成的傷害+1。',
    entity: {
      beforeDefeat(c, e) { if (e.char === c.char && !e.saved && c.perRound('不倒')) e.prevent(1); },
      damageBonus(c, d) { if (ownHit(c, d) && d.to === c.op && c.char.hp <= 5) d.add(1); },
    },
  });

  /* ---------- 瑪拉妮：夜域賜禮·波濤頂底 ---------- */
  defineEquip('night-realms-gift-crests-and-troughs', {
    kind: 'talent', character: 'invokation/mualani', name: '夜域賜禮·波濤頂底',
    text: '裝備有此牌的瑪拉妮切換為「出戰角色」時：觸發1個隨機我方「召喚物」的「結束階段」效果。（每回合1次）',
    entity: {
      afterSwitch(c, e) {
        if (e.who !== c.me.who || e.to !== c.char || !c.summons().length || !c.perRound('波濤')) return;
        c.triggerEntity(c.random(c.summons()), 'endPhase');
      },
    },
  });

  /* ---------- 藍硯：舞袂翩兮揚玉霓（繁中 wiki 沒有說明，照英文原文） ---------- */
  defineEquip('dance-vestments-billow-like-rainbow-jade', {
    kind: 'talent', character: 'invokation/lan-yan', name: '舞袂翩兮揚玉霓',
    text: '裝備有此牌的藍硯在場時，我方角色使用「普通攻擊」後：生成1層鳳縷護盾。（每回合1次）',
    entity: {
      afterSkill(c, e) { if (e.who === c.me.who && e.type === 'normal' && c.perRound('鳳縷')) c.addCombat('鳳縷護盾'); },
    },
  });

  /* ---------- 歐洛倫：林霧間的行跡（繁中 wiki 沒有說明，照英文原文） ----------
     感電的傷害（damageBonus 時已經知道反應）記下 vars.ec，接著它對其他角色造成的穿透傷害 +1，主傷害結算完（afterDamage）清掉 */
  defineEquip('trails-amidst-the-forest-fog', {
    kind: 'talent', character: 'invokation/ororon', name: '林霧間的行跡',
    text: '我方每回合第一次引發感電反應時：該反應造成的穿透傷害+1。',
    entity: {
      damageBonus(c, d) { if (ourHit(c, d) && d.reaction === 'electroCharged' && c.perRound('感電')) c.vars.ec = true; },
      piercingBonus(c, d) { if (c.vars.ec && ourHit(c, d)) d.addPiercing(1); },
      afterDamage(c, d) { if (!d.piercing && d.reaction === 'electroCharged') c.vars.ec = false; },
    },
  });

  /* ---------- 米卡：依隨的策援（繁中 wiki 沒有說明，照英文原文） ----------
     靈風給角色「靈風（下次普通攻擊）」時（entityAdded）記下是第幾位，那位角色本回合下次普通攻擊的物理傷害 +2 */
  defineEquip('companions-counsel', {
    kind: 'talent', character: 'invokation/mika', name: '依隨的策援',
    text: '裝備有此牌的米卡在場時，我方觸發靈風後：該角色本回合下次「普通攻擊」造成的物理傷害+2。',
    entity: {
      vars: { at: -1 },
      entityAdded(c, e) {
        if (e.who === c.me.who && e.entity.host && e.entity.def === c.def('靈風（下次普通攻擊）')) c.vars.at = e.entity.host.index;
      },
      damageBonus(c, d) {
        if (c.vars.at < 0 || !d.by || d.by.owner !== c.me || d.by.index !== c.vars.at) return;
        if (d.skillType === 'normal' && d.element === 'physical' && d.to === c.op) d.add(2);
      },
      afterSkill(c, e) { if (e.who === c.me.who && e.type === 'normal' && e.char.index === c.vars.at) c.vars.at = -1; },
      roundEnd(c) { c.vars.at = -1; },
    },
  });

  /* ---------- 莫娜：天步真原（繁中 wiki 沒有說明，照英文原文） ----------
     「裝備後，下次蒸發+2」寫成入場時；「少花費1個無色元素」→ 少花費 1 個骰子；「下次蒸發+2」記在 vars.vap（不疊加） */
  defineEquip('genesis-of-starsigns', {
    kind: 'talent', character: 'invokation/mona', name: '天步真原',
    text: '入場時：我方下次引發的蒸發反應傷害+2。\n莫娜使用「普通攻擊」時：少花費1個骰子。普通攻擊後：我方下次引發的蒸發反應傷害+2。',
    entity: {
      label: e => (e.vars.vap ? '蒸發+2' : null),
      onEquip(c) { mark(c, 'vap', true); },
      cost(c, q) { if (q.kind === 'skill' && q.char === c.char && q.type === 'normal') q.reduce(1); },
      afterSkill(c, e) { if (ownSkill(c, e, 'normal')) mark(c, 'vap', true); },
      damageBonus(c, d) {
        if (!c.vars.vap || !ourHit(c, d) || d.reaction !== 'vaporize') return;
        d.add(2);
        mark(c, 'vap', false);
      },
    },
  });

  /* ---------- 可莉：火花魔法（繁中 wiki 沒有說明，照英文原文） ---------- */
  defineEquip('sparkborne-magic', {
    kind: 'talent', character: 'invokation/klee', name: '火花魔法',
    text: '入場時：可莉附屬爆裂火花。\n所附屬角色進行重擊後：造成2點火元素傷害。（每回合2次）',
    entity: {
      onEquip(c) { c.addStatus('爆裂火花'); },
      afterSkill(c, e) { if (ownSkill(c, e, 'normal') && e.charged && c.perRound('火花', 2)) c.damage(2, 'pyro'); },
    },
  });
}
