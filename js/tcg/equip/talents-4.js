/* ============================================================
   七聖召喚：事件骰子的裝備貼紙——天賦（第 4 組：角色 raiden-shogun ～ zhongli，照資料夾名稱排序）
   defineEquip(id, { kind: 'talent', character, name, text, entity })，改寫規則見 common.js 開頭和 docs/tcg-rules.md 的「事件骰子的裝備貼紙」：
   只做裝備後的被動效果（「裝備此牌後，立刻使用一次〔技能〕」不做）；抽牌、手牌的部分拿掉。
   天賦分成四個檔（talents-1.js～talents-4.js）只是為了分開寫；要在 data/equipment-cards.js 之後、catalog.js 之前載入
   不做（整張只剩抽牌、手牌）：悲號回唱（雷音權現）、偷懶的新方法（早柚）、代行裁判（蘿莎莉亞）。
   改在角色檔裡的（技能、角色自己的狀態裡看有沒有裝這張天賦）：重簾留香（xingqiu.js）、交叉火力（xiangling.js）、
   忘玄（shenhe.js）、緒風之擁（venti.js）、巡日塔門書（sethos.js）、正義英雄的凱旋（varesa.js）
   ============================================================ */
{
  /* ---------- 小工具 ---------- */
  /* 改 c.vars 的一個值：有變才讓畫面更新（圖示上的字） */
  const mark = (c, key, value) => { if (c.vars[key] !== value) { c.vars[key] = value; c.touch(); } };
  /* 用的是所附屬角色的 type 技能（cost handler 的 q） */
  const hostSkill = (c, q, type) => q.kind === 'skill' && q.char === c.char && (!type || q.type === type);
  /* afterSkill／beforeSkill：所附屬角色用了叫這個名字的技能 */
  const usedSkill = (c, e, name) => e.char === c.char && e.skill && e.skill.name === name;
  /* 傷害、治療的來源是我方叫這個名字的召喚物、狀態（d.source、h.source） */
  const fromEntity = (c, src, name) => Boolean(src && src.def && src.def === c.def(name) && src.owner === c.me);
  /* 實體的可用次數至少要有 n（「初始可用次數+1」：剛生成、重新整理後補到 n） */
  const atLeast = (c, e, n) => { if (e && !e.removed && (e.usage || 0) < n) { e.usage = n; c.touch(e); } };
  const hasShield = e => e.def.shield && e.usage > 0;

  /* ---------- 雷電將軍：萬千的願望 ----------
     諸願百眼之輪在奧義·夢想真說的傷害裡用掉願力；天賦（裝備）比角色狀態先觸發，所以這時還看得到有幾點 */
  defineEquip('wishes-unnumbered', {
    kind: 'talent', character: 'invokation/raiden-shogun', name: '萬千的願望',
    text: '裝備有此牌的雷電將軍使用奧義·夢想真說時每消耗1點「願力」，都使造成的傷害額外+1。',
    entity: {
      damageBonus(c, d) {
        if (!ownHit(c, d) || !d.skill || d.skill.name !== '奧義 · 夢想真說') return;
        const wheel = c.status('諸願百眼之輪');
        if (wheel && wheel.vars.wish) d.add(wheel.vars.wish);
      },
    },
  });

  /* ---------- 雷澤：覺醒、蒼雷奔湧 ---------- */
  /* 覺醒：給還沒滿充能的雷元素角色，出戰角色優先，再照位置；沒有人能拿就不算這回合的次數 */
  defineEquip('awakening', {
    kind: 'talent', character: 'invokation/razor', name: '覺醒',
    text: '裝備有此牌的雷澤使用利爪與蒼雷後：使我方一個雷元素角色獲得1點充能。（每回合1次，出戰角色優先）',
    entity: {
      afterSkill(c, e) {
        if (!usedSkill(c, e, '利爪與蒼雷')) return;
        const who = [c.active, ...c.standby()].find(ch => ch && ch.alive && ch.element === 'electro' && ch.energy < ch.maxEnergy);
        if (who && c.perRound('覺醒')) c.gainEnergy(1, who);
      },
    },
  });

  /* 蒼雷奔湧（繁中 wiki 沒有說明，照英文原文）：「裝備時附屬雷狼」寫成入場時；雷狼是雷澤身上的狀態，它造成的傷害 +1 */
  defineEquip('surge-of-lightning', {
    kind: 'talent', character: 'invokation/razor', name: '蒼雷奔湧',
    text: '入場時：如果雷澤沒有附屬雷狼，則附屬持續回合為1的雷狼。\n裝備有此牌的雷澤附屬雷狼期間，雷狼造成的傷害+1。',
    entity: {
      onEquip(c) { if (!c.status('雷狼')) c.addStatus('雷狼', c.char, { duration: 1 }); },
      damageBonus(c, d) { if (d.source && d.source.def === c.def('雷狼') && d.source.host === c.char) d.add(1); },
    },
  });

  /* ---------- 純水精靈·洛蒂婭：百川奔流（潮湧與激流照召喚物數量算完傷害之後再加次數） ---------- */
  defineEquip('streaming-surge', {
    kind: 'talent', character: 'invokation/rhodeia-of-loch', name: '百川奔流',
    text: '裝備有此牌的純水精靈·洛蒂婭施放潮湧與激流時，使我方所有召喚物可用次數+1。',
    entity: {
      afterSkill(c, e) {
        if (!usedSkill(c, e, '潮湧與激流')) return;
        for (const s of [...c.summons()]) c.addUsage(1, s);
      },
    },
  });

  /* ---------- 蘿莎莉亞：代行裁判（只有生成手牌，不做） ---------- */

  /* ---------- 珊瑚宮心海：匣中玉櫛 ---------- */
  defineEquip('tamakushi-casket', {
    kind: 'talent', character: 'invokation/sangonomiya-kokomi', name: '匣中玉櫛',
    text: '裝備有此牌的珊瑚宮心海使用海人化羽時：召喚一個可用次數為1的化海月；如果化海月已在場，則改為使其可用次數+1。\n儀來羽衣存在期間，化海月造成的傷害+1。',
    entity: {
      afterSkill(c, e) {
        if (!usedSkill(c, e, '海人化羽')) return;
        const jelly = c.find('化海月');
        if (jelly) c.addUsage(1, jelly);
        else c.summon('化海月', { usage: 1 });
      },
      damageBonus(c, d) { if (fromEntity(c, d.source, '化海月') && c.find('儀來羽衣')) d.add(1); },
    },
  });

  /* ---------- 早柚：偷懶的新方法（只有抽牌，不做） ---------- */

  /* ---------- 賽索斯：巡日塔門書（繁中 wiki 沒有說明，照英文原文）----------
     「裝備時獲得1點充能」寫成入場時；黑鳶的密喻失去充能後的那 1 點寫在 sethos.js 的被動裡（要知道這次真的失去了） */
  defineEquip('pylon-of-the-sojourning-sun-temple', {
    kind: 'talent', character: 'invokation/sethos', name: '巡日塔門書',
    text: '入場時：賽索斯獲得1點充能。\n賽索斯因黑鳶的密喻失去充能後：獲得1點充能。（每回合1次）',
    entity: { onEquip(c) { c.gainEnergy(1); } },
  });

  /* ---------- 申鶴：忘玄（不消耗次數寫在 shenhe.js 的冰翎裡；每回合1次記在這張天賦上） ---------- */
  defineEquip('mystical-abandon', {
    kind: 'talent', character: 'invokation/shenhe', name: '忘玄',
    text: '裝備有此牌的申鶴生成的冰翎被我方角色的「普通攻擊」觸發時：不消耗可用次數。（每回合1次）',
    entity: {},
  });

  /* ---------- 鹿野院平藏：奇想天開捕物帳（繁中 wiki 沒有說明，照英文原文；變格的 +1 是勠心拳·蓄力的 tags.boost） ---------- */
  defineEquip('curious-casefiles', {
    kind: 'talent', character: 'invokation/shikanoin-heizou', name: '奇想天開捕物帳',
    text: '變格增加的傷害額外+1。',
    entity: { damageBonus(c, d) { if (ownHit(c, d) && d.tags && d.tags.boost) d.add(1); } },
  });

  /* ---------- 丘丘岩盔王：重鑄：岩盔 ---------- */
  defineEquip('stonehide-reforged', {
    kind: 'talent', character: 'invokation/stonehide-lawachurl', name: '重鑄：岩盔',
    text: '裝備有此牌的丘丘岩盔王擊倒敵方角色後：丘丘岩盔王重新附屬岩盔和堅岩之力。',
    entity: {
      defeated(c, e) {
        if (e.char.owner !== c.op || !e.damage || e.damage.by !== c.char) return;
        c.addStatus('岩盔');
        c.addStatus('堅岩之力');
      },
    },
  });

  /* ---------- 砂糖：混元熵增論、七循之理 ---------- */
  /* 大型風靈轉換的元素記在它的 vars.element */
  defineEquip('chaotic-entropy', {
    kind: 'talent', character: 'invokation/sucrose', name: '混元熵增論',
    text: '裝備有此牌的砂糖生成的大型風靈已轉換成另一種元素後：我方造成的此類元素傷害+1。',
    entity: {
      damageBonus(c, d) {
        const spirit = c.find('大型風靈');
        if (spirit && spirit.vars.element && d.from === c.me && d.to === c.op && d.element === spirit.vars.element) d.add(1);
      },
    },
  });

  /* 七循之理（繁中 wiki 沒有說明，照英文原文）：「裝備時召喚大型風靈」寫成入場時；
     「裝備有天賦的角色」是身上有天賦那一格裝備的我方角色（d.by） */
  defineEquip('sevenfold-transmutation', {
    kind: 'talent', character: 'invokation/sucrose', name: '七循之理',
    text: '入場時：召喚大型風靈。\n大型風靈在場時：我方裝備有天賦的角色造成的傷害+1。',
    entity: {
      onEquip(c) { c.summon('大型風靈'); },
      damageBonus(c, d) {
        if (d.by && d.by.owner === c.me && d.by.equips.some(e => e.def.slot === 'talent') && c.find('大型風靈')) d.add(1);
      },
    },
  });

  /* ---------- 達達利亞：深淵之災·凝水盛放 ---------- */
  defineEquip('abyssal-mayhem-hydrospout', {
    kind: 'talent', character: 'invokation/tartaglia', name: '深淵之災·凝水盛放',
    text: '結束階段：裝備有此牌的達達利亞在場時，如果敵方出戰角色附屬有斷流，則對其造成1點穿透傷害。',
    entity: {
      endPhase(c) {
        const foe = c.oppActive;
        if (foe && foe.alive && c.status('斷流', foe)) c.pierce(1, foe);
      },
    },
  });

  /* ---------- 托馬：僚佐的才巧 ---------- */
  defineEquip('a-subordinates-skills', {
    kind: 'talent', character: 'invokation/thoma', name: '僚佐的才巧',
    text: '裝備有此牌的托馬生成的熾火大鎧，初始可用次數+1。',
    entity: { afterSkill(c, e) { if (usedSkill(c, e, '真紅熾火之大鎧')) atLeast(c, c.find('熾火大鎧'), 3); } },
  });

  /* ---------- 雷音權現：悲號回唱（只有抽牌，不做） ---------- */

  /* ---------- 提納里：眼識殊明（「少花費1個無色元素」→ 少花費 1 個骰子；重擊的減費照圖萊杜拉的回憶，q.charged） ---------- */
  defineEquip('keen-sight', {
    kind: 'talent', character: 'invokation/tighnari', name: '眼識殊明',
    text: '裝備有此牌的提納里在附屬通塞識狀態期間，進行重擊時少花費1個骰子。',
    entity: { cost(c, q) { if (q.charged && hostSkill(c, q, 'normal') && c.status('通塞識')) q.reduce(1); } },
  });

  /* ---------- 瓦雷莎：正義英雄的凱旋（繁中 wiki 沒有說明，照英文原文；觸發連勢，三重騰躍！後的充能寫在 varesa.js 的被動裡） ---------- */
  defineEquip('a-hero-of-justices-triumph', {
    kind: 'talent', character: 'invokation/varesa', name: '正義英雄的凱旋',
    text: '瓦雷莎觸發連勢，三重騰躍！後：獲得1點充能。\n裝備有此牌的瓦雷莎使用元素爆發造成的傷害+1。',
    entity: { damageBonus(c, d) { if (ownHit(c, d) && d.skillType === 'burst') d.add(1); } },
  });

  /* ---------- 溫迪：緒風之擁、頌時風若 ---------- */
  /* 緒風之擁：風域真的少花了骰子時（venti.js 的風域）記下 vars.on；我方任何角色下次普通攻擊少花費 1 個骰子，回合結束清掉 */
  defineEquip('embrace-of-winds', {
    kind: 'talent', character: 'invokation/venti', name: '緒風之擁',
    text: '裝備有此牌的溫迪生成的風域觸發後，會使本回合中我方角色下次「普通攻擊」少花費1個骰子。',
    entity: {
      label: e => (e.vars.on ? '生效中' : null),
      cost(c, q) {
        if (c.vars.on && q.kind === 'skill' && q.who === c.me.who && q.type === 'normal') q.reduce(1, () => mark(c, 'on', false));
      },
      roundEnd(c) { mark(c, 'on', false); },
    },
  });

  /* 頌時風若（繁中 wiki 沒有說明，照英文原文）：「裝備時召喚暴風之眼」寫成入場時。
     召喚暴風之眼後（新召喚的看 entityAdded；已在場、重新整理的看溫迪的元素爆發）：本回合接下來 2 次普通攻擊（vars.n）
     少花費 2 個骰子，開始時（beforeSkill）才用掉一次，那次的物理傷害變為風元素傷害（vars.hit） */
  defineEquip('temporal-winds-eulogy', {
    kind: 'talent', character: 'invokation/venti', name: '頌時風若',
    text: '入場時：召喚暴風之眼。\n我方召喚暴風之眼後：所附屬角色本回合中接下來2次「普通攻擊」造成的物理傷害變為風元素傷害，並且少花費2個骰子。',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `剩${e.vars.n}次` : null),
      onEquip(c) { if (c.summon('暴風之眼')) mark(c, 'n', 2); },
      entityAdded(c, e) { if (e.who === c.me.who && e.entity.def === c.def('暴風之眼')) mark(c, 'n', 2); },
      cost(c, q) { if (c.vars.n > 0 && hostSkill(c, q, 'normal')) q.reduce(2); },
      beforeSkill(c, e) {
        if (c.vars.n <= 0 || !ownSkill(c, e, 'normal')) return;
        mark(c, 'n', c.vars.n - 1);
        c.vars.hit = true;
      },
      damageElement(c, d) {
        if (c.vars.hit && ownHit(c, d) && d.skillType === 'normal' && d.element === 'physical') d.setElement('anemo');
      },
      afterSkill(c, e) {
        if (ownSkill(c, e, 'normal')) c.vars.hit = false;
        if (usedSkill(c, e, '風神之詩')) mark(c, 'n', 2);
      },
      roundEnd(c) { mark(c, 'n', 0); },
    },
  });

  /* ---------- 萊歐斯利：予行惡者以懲懼（繁中 wiki 沒有說明，照英文原文）----------
     「懲戒」記在 vars.n；用技能時滿 3 點就扣 3 點（beforeSkill），這次技能的第一下傷害 +1（vars.hit） */
  defineEquip('terror-for-the-evildoers', {
    kind: 'talent', character: 'invokation/wriothesley', name: '予行惡者以懲懼',
    text: '裝備有此牌的萊歐斯利受到傷害或治療後：累積1點「懲戒」。\n裝備有此牌的萊歐斯利使用技能時：如果已累積3點「懲戒」，則消耗3點，使此技能造成的傷害+1。',
    entity: {
      vars: { n: 0 }, label: e => `懲戒${e.vars.n}`,
      afterDamage(c, d) { if (d.target === c.char) mark(c, 'n', c.vars.n + 1); },
      afterHeal(c, e) { if (e.target === c.char) mark(c, 'n', c.vars.n + 1); },
      beforeSkill(c, e) {
        if (!ownSkill(c, e) || c.vars.n < 3) return;
        mark(c, 'n', c.vars.n - 3);
        c.vars.hit = true;
      },
      damageBonus(c, d) {
        if (!c.vars.hit || !ownHit(c, d) || !d.skillType) return;
        d.add(1);
        c.vars.hit = false;
      },
      afterSkill(c, e) { if (ownSkill(c, e)) c.vars.hit = false; },
    },
  });

  /* ---------- 香菱：交叉火力（鍋巴出擊自己的傷害寫在 xiangling.js 的技能裡，算元素戰技的傷害） ---------- */
  defineEquip('crossfire', {
    kind: 'talent', character: 'invokation/xiangling', name: '交叉火力',
    text: '裝備有此牌的香菱施放鍋巴出擊時，自身也會造成1點火元素傷害。',
    entity: {},
  });

  /* ---------- 魈：降魔·護法夜叉（魈是風元素角色才有效；觸發次數記在那一次附屬的夜叉儺面的 vars.yaksha，重新附屬就歸零） ---------- */
  defineEquip('conqueror-of-evil-guardian-yaksha', {
    kind: 'talent', character: 'invokation/xiao', name: '降魔·護法夜叉',
    text: '裝備有此牌的魈附屬夜叉儺面期間，使用風輪兩立時少花費1個風元素。（每附屬1次夜叉儺面，可觸發2次）',
    entity: {
      cost(c, q) {
        const mask = c.status('夜叉儺面');
        if (!mask || (mask.vars.yaksha || 0) >= 2 || c.char.element !== 'anemo' || q.kind !== 'skill' || q.char !== c.char) return;
        if (q.skill.name !== '風輪兩立') return;
        q.reduceElement(1, () => { mask.vars.yaksha = (mask.vars.yaksha || 0) + 1; });
      },
      afterSkill(c, e) {
        const mask = usedSkill(c, e, '靖妖儺舞') && c.status('夜叉儺面');
        if (mask) mask.vars.yaksha = 0;
      },
    },
  });

  /* ---------- 行秋：重簾留香（雨簾劍改在 xingqiu.js：有這張天賦時生成的 vars.strong 為真） ---------- */
  defineEquip('the-scent-remained', {
    kind: 'talent', character: 'invokation/xingqiu', name: '重簾留香',
    text: '裝備有此牌的行秋生成的雨簾劍改為可以抵擋至少為2的傷害，並且初始可用次數+1。',
    entity: {},
  });

  /* ---------- 八重神子：神籬之御蔭 ----------
     元素爆發前場上有殺生櫻、放完沒有了，就是這次消滅的：記下 vars.on，本回合下次野干役咒·殺生櫻少花費 2 個骰子（「元素骰」→ 骰子） */
  defineEquip('the-shrines-sacred-shade', {
    kind: 'talent', character: 'invokation/yae-miko', name: '神籬之御蔭',
    text: '裝備有此牌的八重神子透過大密法·天狐顯真消滅了殺生櫻後，本回合下次使用野干役咒·殺生櫻時少花費2個骰子。',
    entity: {
      label: e => (e.vars.on ? '生效中' : null),
      beforeSkill(c, e) { if (usedSkill(c, e, '大密法 · 天狐顯真')) c.vars.sakura = Boolean(c.find('殺生櫻')); },
      afterSkill(c, e) {
        if (!usedSkill(c, e, '大密法 · 天狐顯真')) return;
        if (c.vars.sakura && !c.find('殺生櫻')) mark(c, 'on', true);
        c.vars.sakura = false;
      },
      cost(c, q) {
        if (c.vars.on && hostSkill(c, q, 'skill') && q.skill.name === '野干役咒 · 殺生櫻') q.reduce(2, () => mark(c, 'on', false));
      },
      roundEnd(c) { mark(c, 'on', false); },
    },
  });

  /* ---------- 煙緋：最終解釋權（「如果觸發了丹火印，則在技能結算後抽1張牌」是抽牌，拿掉） ---------- */
  defineEquip('right-of-final-interpretation', {
    kind: 'talent', character: 'invokation/yanfei', name: '最終解釋權',
    text: '裝備有此牌的煙緋進行重擊時：對生命值不多於6的敵人造成的傷害+1。',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d) && d.skillType === 'normal' && d.charged && d.to === c.op && d.target.hp <= 6) d.add(1); },
    },
  });

  /* ---------- 瑤瑤：慈惠仁心（「僅剩最後1次」：結束階段造成傷害、治療時可用次數還沒扣，是 1） ---------- */
  defineEquip('beneficent', {
    kind: 'talent', character: 'invokation/yaoyao', name: '慈惠仁心',
    text: '裝備有此牌的瑤瑤生成的月桂·拋擲型，在可用次數僅剩餘最後1次時造成的傷害和治療各+1。',
    entity: {
      damageBonus(c, d) { if (fromEntity(c, d.source, '月桂 · 拋擲型') && d.source.usage === 1) d.add(1); },
      healBonus(c, h) { if (fromEntity(c, h.source, '月桂 · 拋擲型') && h.source.usage === 1) h.add(1); },
    },
  });

  /* ---------- 宵宮：長野原龍勢流星群 ----------
     焰硝庭火舞後把庭火焰硝補到 4 次；普通攻擊後（天賦比角色狀態先觸發，庭火焰硝還沒用掉這次）額外造成 1 點火元素傷害 */
  defineEquip('naganohara-meteor-swarm', {
    kind: 'talent', character: 'invokation/yoimiya', name: '長野原龍勢流星群',
    text: '裝備有此牌的宵宮所生成的庭火焰硝初始可用次數+1，並且觸發後額外造成1點火元素傷害。',
    entity: {
      afterSkill(c, e) {
        if (usedSkill(c, e, '焰硝庭火舞')) atLeast(c, c.status('庭火焰硝'), 4);
        else if (ownSkill(c, e, 'normal') && c.status('庭火焰硝')) c.damage(1, 'pyro');
      },
    },
  });

  /* ---------- 鍾離：炊金饌玉（出戰角色有護盾角色狀態，或我方有護盾出戰狀態） ---------- */
  defineEquip('dominance-of-earth', {
    kind: 'talent', character: 'invokation/zhongli', name: '炊金饌玉',
    text: '我方出戰角色在護盾角色狀態或護盾出戰狀態的保護下時，我方召喚物造成的岩元素傷害+1。',
    entity: {
      damageBonus(c, d) {
        if (d.from !== c.me || d.to !== c.op || !d.summon || d.element !== 'geo') return;
        const active = c.active;
        if (active && (active.statuses.some(hasShield) || c.me.combat.some(hasShield))) d.add(1);
      },
    },
  });
}
