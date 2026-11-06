/* ============================================================
   七聖召喚：事件骰子的裝備貼紙——天賦（第 2 組：角色 diluc ～ ifa，照資料夾名稱排序）
   defineEquip(id, { kind: 'talent', character, name, text, entity })，改寫規則見 common.js 開頭和 docs/tcg-rules.md 的「事件骰子的裝備貼紙」：
   只做裝備後的被動效果（「裝備此牌後，立刻使用一次〔技能〕」不做）；抽牌、手牌的部分拿掉。
   天賦分成四個檔（talents-1.js～talents-4.js）只是為了分開寫；要在 data/equipment-cards.js 之後、catalog.js 之前載入
   不做（整張都靠抽牌、手牌）：犬奔·疾如風（五郎：抽牌）、「焰主之祝」（金焰絨翼龍暴君：捨棄手牌）。
   有些天賦改的是技能、召喚物本身的數值，寫在角色檔裡（c.status／c.find 天賦的名稱）：
   貓爪冰搖（diona）、唯此一心（ganyu）、悉數討回（fatui-pyro-agent）、酌盈劑虛（dori）、冰雅刺劍（frost-operative）、
   異獸侵蝕（golden-wolflord）、「沃陸之邦」的訓教（iansan）、匯流的元素生命 · 水（hydro-tulpa）
   ============================================================ */
{
  /* 改 c.vars 的一個值：有變才讓畫面更新（圖示上的字） */
  const mark = (c, key, value) => { if (c.vars[key] !== value) { c.vars[key] = value; c.touch(); } };
  /* 所附屬角色用的技能叫這個名字（damage 的 d） */
  const skillNamed = (c, d, name) => ownHit(c, d) && d.skill && d.skill.name === name;
  /* 我方造成、打在對方身上的傷害 */
  const ourHit = (c, d) => d.from === c.me && d.to !== c.me;

  /* ---------- 迪奧娜：貓爪冰搖 ----------
     護盾值+1 寫在 js/tcg/chars/diona.js（貓爪凍凍生成貓爪護盾時看有沒有這張） */
  defineEquip('shaken-not-purred', {
    kind: 'talent', character: 'invokation/diona', name: '貓爪冰搖',
    text: '裝備有此牌的迪奧娜生成的貓爪護盾，所提供的護盾值+1。',
    entity: {},
  });

  /* ---------- 甘雨：唯此一心 ----------
     「本場對局中曾經被使用過」：甘雨的角色檔記下霜華矢用過幾次（vars.frostflake，裝上天賦之前用的也算） */
  defineEquip('undivided-heart', {
    kind: 'talent', character: 'invokation/ganyu', name: '唯此一心',
    text: '裝備有此牌的甘雨使用霜華矢時：如果此技能在本場對局中曾經被使用過，則其造成的冰元素傷害+1，並且改為對敵方後臺角色造成3點穿透傷害。',
    entity: {
      damageBonus(c, d) { if (skillNamed(c, d, '霜華矢') && d.element === 'cryo' && c.char.vars.frostflake) d.add(1); },
      piercingBonus(c, d) { if (skillNamed(c, d, '霜華矢') && c.char.vars.frostflake) d.addPiercing(1); },
    },
  });

  /* ---------- 菲謝爾：噬星魔鴉 ----------
     奧茲在場時，菲謝爾普通攻擊後由奧茲造成 2 點雷元素傷害（用掉奧茲 1 次） */
  defineEquip('stellar-predator', {
    kind: 'talent', character: 'invokation/fischl', name: '噬星魔鴉',
    text: '裝備有此牌的菲謝爾生成的奧茲，會在菲謝爾普通攻擊後造成2點雷元素傷害。（需消耗可用次數）',
    entity: {
      afterSkill(c, e) {
        if (!ownSkill(c, e, 'normal')) return;
        const oz = c.find('奧茲');
        if (!oz || !c.oppActive) return;
        c.damage(2, 'electro', c.oppActive, { source: oz });
        c.consume(1, oz);
      },
    },
  });

  /* ---------- 迪盧克：流火焦灼 ----------
     迪盧克的角色檔用 countRound('逆焰之刃') 數這回合用了幾次（記在角色的 vars）：已經用過 1 次的那一次少花費 1 個火元素 */
  defineEquip('flowing-flame', {
    kind: 'talent', character: 'invokation/diluc', name: '流火焦灼',
    text: '裝備有此牌的迪盧克每回合第2次使用逆焰之刃時，少花費1個火元素。',
    entity: {
      cost(c, q) {
        if (q.kind !== 'skill' || q.char !== c.char || !q.skill || q.skill.name !== '逆焰之刃') return;
        const v = c.char.vars['count:逆焰之刃'];
        if (v && v.round === c.round && v.n === 1) costCut(c, q, { types: ['skill'], element: 'pyro', key: '流火' });
      },
    },
  });

  /* ---------- 愚人眾·火之債務處理人：悉數討回 ----------
     初始可用次數+1 寫在 js/tcg/chars/fatui-pyro-agent.js；物理傷害變火：身上有潛行時由天賦轉換 */
  defineEquip('paid-in-full', {
    kind: 'talent', character: 'invokation/fatui-pyro-agent', name: '悉數討回',
    text: '裝備有此牌的愚人眾·火之債務處理人生成的潛行獲得以下效果：\n初始可用次數+1，並且使所附屬角色造成的物理傷害變為火元素傷害。',
    entity: {
      damageElement(c, d) { if (ownHit(c, d) && d.element === 'physical' && c.status('潛行')) d.setElement('pyro'); },
    },
  });

  /* ---------- 優菈：戰欲湧現 ---------- */
  defineEquip('wellspring-of-war-lust', {
    kind: 'talent', character: 'invokation/eula', name: '戰欲湧現',
    text: '裝備有此牌的優菈使用冰潮的渦旋時，會額外為光降之劍累積1點「能量層數」。',
    entity: {
      afterSkill(c, e) {
        if (!ownSkill(c, e, 'skill') || e.name !== '冰潮的渦旋') return;
        const sword = c.find('光降之劍');
        if (sword) c.addUsage(1, sword);
      },
    },
  });

  /* ---------- 胡桃：血之灶火 ---------- */
  defineEquip('sanguine-rouge', {
    kind: 'talent', character: 'invokation/hu-tao', name: '血之灶火',
    text: '裝備有此牌的胡桃在生命值不多於6時，造成的火元素傷害+1。',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d) && d.element === 'pyro' && c.char.hp <= 6) d.add(1); },
    },
  });

  /* ---------- 愚人眾·冰螢術士：冰螢寒光 ----------
     「疊加到超過上限」：普通攻擊後冰螢 +1（天賦比冰螢先收到 afterSkill，所以看的是還沒加的次數）、
     霧虛搖喚召喚冰螢 +2（使用前就在場的次數記在 beforeSkill）；上限 3 */
  defineEquip('cicins-cold-glare', {
    kind: 'talent', character: 'invokation/fatui-cryo-cicin-mage', name: '冰螢寒光',
    text: '裝備有此牌的愚人眾·冰螢術士使用技能後：如果冰螢的可用次數被疊加到超過上限，則造成2點冰元素傷害。',
    entity: {
      beforeSkill(c, e) {
        if (!ownSkill(c, e)) return;
        const fly = c.find('冰螢');
        c.vars.before = fly ? fly.usage : null;
      },
      afterSkill(c, e) {
        if (!ownSkill(c, e)) return;
        const fly = c.find('冰螢');
        const max = c.def('冰螢').stack;
        const before = c.vars.before;
        c.vars.before = null;
        const over = e.type === 'normal' ? Boolean(fly) && fly.usage + 1 > max
          : e.type === 'skill' ? before != null && before + c.def('冰螢').usage > max : false;
        if (over) c.damage(2, 'cryo');
      },
    },
  });

  /* ---------- 無相之雷：汲能稜晶 ----------
     原本是打出時的效果（不是裝備），改成入場時：治療 3 點並附屬雷晶核心 */
  defineEquip('absorbing-prism', {
    kind: 'talent', character: 'invokation/electro-hypostasis', name: '汲能稜晶',
    text: '入場時：治療所附屬的無相之雷3點，並附屬雷晶核心。\n雷晶核心：所附屬角色被擊倒時：移除此效果，使角色免於被擊倒，並治療該角色到1點生命值。',
    entity: {
      onEquip(c) {
        c.heal(3, c.char);
        c.addStatus('雷晶核心');
      },
    },
  });

  /* ---------- 多莉：酌盈劑虛 ----------
     治療+1、充能+1 寫在 js/tcg/chars/dori.js（燈中幽精的結束階段看有沒有這張） */
  defineEquip('discretionary-supplement', {
    kind: 'talent', character: 'invokation/dori', name: '酌盈劑虛',
    text: '裝備有此牌的多莉所召喚的燈中幽精，對生命值不多於6的角色造成的治療+1，使沒有充能的角色獲得充能時獲得量+1。',
    entity: {},
  });

  /* ---------- 鐵甲熔火帝皇：熔火鐵甲 ----------
     「打出時：附著火元素」改成入場時；護盾被移除後（用完、被帝王甲冑移除都算）附屬 2 層重甲蟹殼（每回合1次） */
  defineEquip('molten-mail', {
    kind: 'talent', character: 'invokation/emperor-of-fire-and-iron', name: '熔火鐵甲',
    text: '入場時：對裝備有此牌的鐵甲熔火帝皇附著火元素。\n我方重甲蟹殼以外的護盾狀態或護盾出戰狀態被移除後：裝備有此牌的鐵甲熔火帝皇附屬2層重甲蟹殼。（每回合1次）',
    entity: {
      onEquip(c) { c.apply('pyro', c.char); },
      entityRemoved(c, e) {
        const x = e.entity;
        if (e.who !== c.me.who || (e.kind !== 'status' && e.kind !== 'combat') || !x.def.shield || x.def === c.def('重甲蟹殼')) return;
        if (c.char.alive && c.perRound('熔火')) c.addStatus('重甲蟹殼', c.char, { usage: 2 });
      },
    },
  });

  /* ---------- 琺露珊：妙道合真 ----------
     風元素骰 → 4～6 點的骰子 */
  defineEquip('the-wondrous-path-of-truth', {
    kind: 'talent', character: 'invokation/faruzan', name: '妙道合真',
    text: '裝備有此牌的琺露珊生成的赫耀多面體入場時和行動階段開始時：獲得1個4～6點的骰子。',
    entity: {
      entityAdded(c, e) { if (e.who === c.me.who && e.entity.def === c.def('赫耀多面體')) elementDice(c, 1); },
      actionPhaseStart(c) { if (c.find('赫耀多面體')) elementDice(c, 1); },
    },
  });

  /* ---------- 愚人眾·霜役人：冰雅刺劍 ----------
     翻倍寫在 js/tcg/chars/frost-operative.js 的血契掠影（觸發了才翻倍） */
  defineEquip('rimeflow-rapier', {
    kind: 'talent', character: 'invokation/frost-operative', name: '冰雅刺劍',
    text: '裝備有此牌的愚人眾·霜役人觸發血契掠影後：使敵方出戰角色的生命之契層數翻倍。',
    entity: {},
  });

  /* ---------- 黃金王獸：異獸侵蝕 ----------
     寫在 js/tcg/chars/golden-wolflord.js 的黃金侵蝕（找對方場上有沒有這張） */
  defineEquip('beastly-corrosion', {
    kind: 'talent', character: 'invokation/golden-wolflord', name: '異獸侵蝕',
    text: '裝備有此牌的黃金王獸在場時，對方的黃金侵蝕最多可疊加到5次，並且所附屬角色不在後臺時也會生效。',
    entity: {},
  });

  /* ---------- 艾梅莉埃：茉潔香跡 ----------
     「等級最高的柔燈之匣立刻行動1次」：觸發它的結束階段效果（照常用掉可用次數） */
  const CASES = ['柔燈之匣 · 三階', '柔燈之匣 · 二階', '柔燈之匣 · 一階'];
  defineEquip('marcotte-sillage', {
    kind: 'talent', character: 'invokation/emilie', name: '茉潔香跡',
    text: '所附屬角色造成的物理傷害變為草元素傷害。\n裝備有此牌的艾梅莉埃使用普通攻擊後：我方場上等級最高的柔燈之匣立刻行動1次。（每回合1次）',
    entity: {
      damageElement(c, d) { if (ownHit(c, d) && d.element === 'physical') d.setElement('dendro'); },
      afterSkill(c, e) {
        if (!ownSkill(c, e, 'normal')) return;
        const box = CASES.map(name => c.find(name)).find(Boolean);
        if (box && c.perRound('香跡')) c.triggerEntity(box, 'endPhase');
      },
    },
  });

  /* ---------- 伊安珊：「沃陸之邦」的訓教 ----------
     初始可用次數+1 寫在 js/tcg/chars/iansan.js（力的三原理生成動能標示時看有沒有這張） */
  defineEquip('teachings-of-the-collective-of-plenty', {
    kind: 'talent', character: 'invokation/iansan', name: '「沃陸之邦」的訓教',
    text: '裝備有此牌的伊安珊生成的動能標示，初始可用次數+1。',
    entity: {},
  });

  /* ---------- 伊法：溫敷戰術包紮 ----------
     打出時的治療改成入場時；風元素相關反應是擴散 */
  defineEquip('tactical-warm-compress-bandaging', {
    kind: 'talent', character: 'invokation/ifa', name: '溫敷戰術包紮',
    text: '入場時：治療我方受傷最多的角色1點。\n裝備有此牌的伊法在場時，我方觸發擴散或感電反應後：治療我方受傷最多的角色1點。（每回合2次）',
    entity: {
      onEquip(c) { c.heal(1, c.mostHurt()); },
      reaction(c, d) {
        if (d.from !== c.me || d.to === c.me || (d.reaction !== 'swirl' && d.reaction !== 'electroCharged')) return;
        if (c.perRound('包紮', 2)) c.heal(1, c.mostHurt());
      },
    },
  });

  /* ---------- 水形幻人：匯流 ----------
     打出時附屬的元素生命 · 水改成入場時（狀態寫在 js/tcg/chars/hydro-tulpa.js） */
  defineEquip('flow-convergence', {
    kind: 'talent', character: 'invokation/hydro-tulpa', name: '匯流',
    text: '入場時：所附屬的水形幻人附屬元素生命 · 水。（角色總是附著水元素，並且免疫水元素傷害。持續回合：2）\n裝備有此牌的水形幻人在場時，我方宣布回合結束後：如果所附屬角色生命值不低於3，則其受到2點穿透傷害，並召喚1個獨立的半幻人。',
    entity: {
      onEquip(c) { c.addStatus('元素生命 · 水'); },
      declareEnd(c, e) {
        if (e.who !== c.me.who || c.char.hp < 3) return;
        c.damage(2, 'piercing', c.char);
        c.summon('半幻人');
      },
    },
  });

  /* ---------- 嘉明：通明庇佑 ---------- */
  defineEquip('bringer-of-blessing', {
    kind: 'talent', character: 'invokation/gaming', name: '通明庇佑',
    text: '所附屬角色進行下落攻擊時：造成的傷害額外+1。\n所附屬角色使用元素戰技時：治療所附屬角色2點。（每回合1次）',
    entity: {
      damageBonus(c, d) { if (ownHit(c, d) && d.plunging) d.add(1); },
      afterSkill(c, e) { if (ownSkill(c, e, 'skill') && c.perRound('庇佑')) c.heal(2, c.char); },
    },
  });

  /* ---------- 實驗性場力發生裝置：重力場域 ---------- */
  defineEquip('gravity-field', {
    kind: 'talent', character: 'invokation/experimental-field-generator', name: '重力場域',
    text: '任一方宣布回合結束後：該方切換到下一名角色。\n我方角色的下落攻擊造成的傷害+1。（每回合2次）',
    entity: {
      declareEnd(c, e) { c.switchNext(e.player); },
      damageBonus(c, d) { if (ourHit(c, d) && d.by && d.plunging && c.perRound('下落', 2)) d.add(1); },
    },
  });

  /* ---------- 杜林：紅土之逆 ----------
     純淨之理：使用時起算我方接下來 4 次傷害 +1（vars.n，含這次元素爆發的傷害）；
     晦暗之理：這次元素爆發和晦暗之拒造成的傷害 +2 */
  defineEquip('adamahs-redemption', {
    kind: 'talent', character: 'invokation/durin', name: '紅土之逆',
    text: '所附屬角色使用純淨之理・隨光流轉時：我方接下來4次造成的傷害+1。\n所附屬角色使用晦暗之理・如星悶燃時：杜林和晦暗之拒造成的傷害+2。',
    entity: {
      vars: { n: 0 }, label: e => (e.vars.n ? `${e.vars.n}` : null),
      beforeSkill(c, e) { if (ownSkill(c, e, 'burst') && e.name === '純淨之理・隨光流轉') mark(c, 'n', 4); },
      damageBonus(c, d) {
        if (!ourHit(c, d)) return;
        if (skillNamed(c, d, '晦暗之理・如星悶燃') || (d.source && d.source.def === c.def('晦暗之拒'))) d.add(2);
        if (c.vars.n > 0) { d.add(1); mark(c, 'n', c.vars.n - 1); }
      },
    },
  });

  /* ---------- 無相之水：詭譎惡浪 ----------
     魔物：角色的 camp 有 Monster */
  defineEquip('treacherous-torrent', {
    kind: 'talent', character: 'invokation/hydro-hypostasis', name: '詭譎惡浪',
    text: '我方無相之水或水滴造成傷害後：治療我方受傷最多的魔物1點。（每回合3次）',
    entity: {
      afterDamage(c, d) {
        if (!ourHit(c, d) || !(d.source === c.char || (d.source && d.source.def === c.def('水滴')))) return;
        const hurt = c.alive().filter(ch => (ch.camp || []).includes('Monster') && ch.hp < ch.maxHp);
        if (!hurt.length || !c.perRound('惡浪', 3)) return;
        const start = Math.max(0, c.me.active);
        hurt.sort((a, b) => (b.maxHp - b.hp) - (a.maxHp - a.hp) || ((a.index - start + 3) % 3) - ((b.index - start + 3) % 3));
        c.heal(1, hurt[0]);
      },
    },
  });

  /* ---------- 菲謝爾：宵世幻奏 ----------
     打出時召喚奧茲改成入場時；雷元素相關反應：反應的兩個元素有一個是雷 */
  defineEquip('phantasmal-nocturne', {
    kind: 'talent', character: 'invokation/fischl', name: '宵世幻奏',
    text: '入場時：召喚奧茲。\n奧茲在場時，我方觸發雷元素相關反應的傷害+1。（每回合3次）',
    entity: {
      onEquip(c) { c.summon('奧茲'); },
      damageBonus(c, d) {
        if (!ourHit(c, d) || !d.reaction || (d.element !== 'electro' && d.with !== 'electro')) return;
        if (c.find('奧茲') && c.perRound('幻奏', 3)) d.add(1);
      },
    },
  });
}
