// 聖遺物（js/tcg/equip/artifacts.js）的效果測試：每張不只是「裝上之後打一局不出錯」，而是照說明一條一條對
//   node tests/equip-artifacts-test.mjs
// 對手是木樁（Test/Dummy，99 點生命值，rules-test.mjs 定義的）；夜魂、特技用這個檔自己定義的測試角色
import assert from 'node:assert/strict';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => (name.includes('/') ? name : 'invokation/' + name);
const DUMMIES = ['Test/Dummy', 'Test/Dummy', 'Test/Dummy'];

/* 測試角色（和 defineCharacter 一樣登記）：會進入、消耗夜魂值，也能裝上特技 */
function defineTestChar(path, def) {
  def.path = path;
  E.CHAR_RULES[path] = def;
  for (const skill of def.skills) skill.scope = path;
  for (const [name, e] of Object.entries(def.entities || {})) Object.assign(e, { name: e.name || name, scope: path });
}
defineTestChar('Test/Night', {
  name: '夜魂測試', hp: 10, element: 'pyro', energy: 2,
  skills: [
    { name: '夜魂普攻', type: 'normal', cost: [['same', 1]], use(c) { c.damage(1); } },
    { name: '夜魂戰技', type: 'skill', cost: [['same', 1]], use(c) { c.enterNightsoul(1); c.useNightsoul(1); c.damage(1, 'pyro'); } },
    { name: '裝上特技', type: 'skill', cost: [['same', 1]], use(c) { c.equip('夜魂特技'); } },
    { name: '夜魂爆發', type: 'burst', cost: [['same', 1], ['energy', 2]], use(c) { c.damage(1, 'pyro'); } },
  ],
  entities: {
    '夜魂特技': {
      kind: 'equip', slot: 'technique', text: '測試用的特技：消耗1點夜魂值，造成1點火元素傷害。',
      technique: { name: '夜魂射擊', cost: [['same', 1]], use(c) { c.useNightsoul(1); c.damage(1, 'pyro'); } },
    },
  },
});

/* 開一局（雙方出戰第 0 位）：equip 是 [[聖遺物 id, 裝在我方第幾位], …]。不靠骰子上的貼紙（貼在哪一顆骰子由引擎決定）：
   擲骰階段直接放進 equipQueue、resolveEquip 裝上；before(g) 在進入行動階段前做（例如先改生命值），
   然後進入行動階段（入場時、行動階段開始時的效果都做了）。g.startEvents 是進入行動階段時發生的事；
   骰子換成 dice 顆 6 點（預設 12 顆：上限是 16，滿了得到的骰子會被丟掉） */
function game({ own = ['kaeya', 'diluc', 'fischl'], opp = DUMMIES, equip = [], before = null, seed = 7, dice = 12 } = {}) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [] }, { name: '對方', chars: opp.map(P), deck: [] }],
    first: 0, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, { type: 'active', to: 0 });
  E.rollPhase(g);
  const p = g.players[0];
  for (const [id, idx] of equip) {
    p.equipQueue.push({ id, die: 0, face: 0 });
    assert.ok(E.resolveEquip(g, 0, idx), `${id} 沒有裝上`);
  }
  if (before) before(g);
  E.takeEvents(g);
  E.startActionPhase(g);
  g.startEvents = E.takeEvents(g);
  p.dice = Array(dice).fill(6);
  return g;
}

const me = g => g.players[0];
const foe = g => g.players[1];
const artifactOf = ch => ch.equips.find(e => e.def.slot === 'artifact') || null;
const take = g => E.takeEvents(g);
const gained = evs => evs.filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
const healsOf = evs => evs.filter(e => e.t === 'heal' && e.who === 0 && e.value > 0).map(e => [e.idx, e.value]);
/* 角色用技能打在對方身上的傷害（不含召喚物、出戰狀態造成的） */
const skillHits = evs => evs.filter(e => e.t === 'damage' && e.who === 1 && e.from && e.from.idx != null).map(e => e.value);
const skillIndex = (ch, type, name) => ch.def.skills.findIndex(s => (name ? s.name === name : s.type === type));
const costOf = (g, type, name) => {
  const ch = E.activeOf(me(g));
  return E.skillQuery(g, me(g), ch, ch.def.skills[skillIndex(ch, type, name)]).dice;
};

/* 我方出戰角色使用技能（type：normal／skill／burst，或寫技能名稱）；回傳這一步發生的事 */
function use(g, type, { name = null, pay = null } = {}) {
  g.turn = 0;
  const ch = E.activeOf(me(g));
  const skill = skillIndex(ch, type, name);
  assert.ok(skill >= 0, `${ch.name}沒有 ${name || type}`);
  assert.ok(E.act(g, 0, Object.assign({ type: 'skill', skill }, pay ? { pay } : {})), `${ch.name}不能使用 ${name || type}：${E.whyNot(g, 0, { type: 'skill', skill })}`);
  return take(g);
}
function switchTo(g, to) {
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'switch', to }), `不能切換到第 ${to} 位`);
  return take(g);
}
/* 對方（沒有技能的效果）打我方角色、別人治療我方角色（來源是角色，不是聖遺物） */
const hit = (g, target, value = 1, element = 'physical') => new E.Ctx(g, foe(g), null, null, null).damage(value, element, target);
const healBy = (g, target, value = 1) => new E.Ctx(g, target.owner, target, null, null).heal(value, target);
/* 雙方宣布結束 → 結束階段（回傳結束階段發生的事）；startRound 進入下一回合的行動階段（回傳發生的事），骰子換成 dice 顆 6 點 */
function endRound(g) {
  take(g);
  for (const who of [0, 1]) { g.turn = who; assert.ok(E.act(g, who, { type: 'end' })); }
  assert.equal(g.phase, 'roundOver');
  return take(g);
}
function startRound(g, dice = 12) {
  E.rollPhase(g);
  E.startActionPhase(g);
  me(g).dice = Array(dice).fill(6);
  return take(g);
}

/* ------------------------------------------------------------ */
const IMPLEMENTED = [
  'adventurers-bandana', 'lucky-dogs-silver-circlet', 'traveling-doctors-handkerchief', 'gamblers-earrings', 'instructors-cap', 'exiles-circlet',
  'broken-rimes-echo', 'blizzard-strayer', 'wine-stained-tricorne', 'heart-of-depth', 'witchs-scorching-hat', 'crimson-witch-of-flames',
  'thunder-summoners-crown', 'thundering-fury', 'viridescent-venerers-diadem', 'viridescent-venerer', 'mask-of-solitude-basalt', 'archaic-petra',
  'laurel-coronet', 'deepwood-memories', 'generals-ancient-helm', 'ornate-kabuto', 'emblem-of-severed-fate', 'tenacity-of-the-millelith',
  'thundering-poise', 'vermillion-hereafter', 'capricious-visage', 'shimenawas-reminiscence', 'crown-of-watatsumi', 'ocean-hued-clam',
  'gilded-dreams', 'vourukashas-glow', 'veterans-visage', 'golden-troupes-reward', 'amethyst-crown', 'marechaussee-hunter', 'golden-troupe',
  'flower-of-paradise-lost', 'conductors-top-hat', 'maidens-fading-beauty', 'demon-warriors-feather-mask', 'crown-of-the-saints',
  'scroll-of-the-hero-of-cinder-city', 'crownless-crown', 'royal-masque', 'unfinished-reverie', 'noblesse-oblige', 'dyed-tassel',
  'gladiators-finale', 'recollection-of-days-past', 'whimsical-dance-of-the-withered', 'fragment-of-harmonic-whimsy',
];
const SKIPPED = ['flowing-rings', 'heart-of-khvarenas-brilliance', 'shadow-of-the-sand-king', 'echoes-of-an-offering', 'fell-dragons-monocle',
  'nymphs-dream', 'gladiators-triumphus'];

test('登記：50 張聖遺物都有效果（不是 catalog.js 的 pending）、說明沒有裝備限制那一句；不做的 9 張沒有效果', () => {
  for (const id of IMPLEMENTED) {
    const def = E.EQUIPS[id];
    assert.ok(def && def.kind === 'artifact' && !def.pending, `${id} 沒有寫效果`);
    assert.ok(def.text && !/最多裝備|聖遺物」）$/.test(def.text), `${id} 的說明：${def.text}`);
  }
  for (const id of SKIPPED) assert.ok(!E.EQUIPS[id] || E.EQUIPS[id].pending, `${id} 不該有效果`);
  for (const name of ['重嶂不移', '高效切換', '宗室面具（生效中）', '昔日宗室之儀（生效中）', '失冕的寶冠（生效中）']) assert.ok(E.SHARED[name], name);
});

test('元素聖遺物（14 張）：那種元素的角色使用技能少 1 個骰子、點數門檻也降；別的元素沒有；四件套多了 2 個 6 點', () => {
  const sets = {
    cryo: ['kaeya', 'broken-rimes-echo', 'blizzard-strayer'], hydro: ['mona', 'wine-stained-tricorne', 'heart-of-depth'],
    pyro: ['diluc', 'witchs-scorching-hat', 'crimson-witch-of-flames'], electro: ['fischl', 'thunder-summoners-crown', 'thundering-fury'],
    anemo: ['sucrose', 'viridescent-venerers-diadem', 'viridescent-venerer'], geo: ['noelle', 'mask-of-solitude-basalt', 'archaic-petra'],
    dendro: ['collei', 'laurel-coronet', 'deepwood-memories'],
  };
  for (const [element, [char, half, full]] of Object.entries(sets)) {
    for (const id of [half, full]) {
      const g = game({ own: [char, 'Test/Dummy', 'Test/Dummy'], equip: [[id, 0]] });
      const ch = me(g).chars[0];
      const skill = ch.def.skills[skillIndex(ch, 'skill')];
      const q = E.skillQuery(g, me(g), ch, skill);
      assert.deepEqual([q.dice, q.match], [2, 2], `${id}（${element}）`);
      assert.equal(/擲骰階段/.test(E.EQUIPS[id].text), id === full);
      const other = game({ own: [element === 'cryo' ? 'diluc' : 'kaeya', 'Test/Dummy', 'Test/Dummy'], equip: [[id, 0]] });
      const och = me(other).chars[0];
      assert.equal(E.skillQuery(other, me(other), och, och.def.skills[skillIndex(och, 'skill')]).dice, 3, `${id} 不該幫別的元素減費`);
    }
  }
  const g = game({ own: ['fischl', 'kaeya', 'diluc'], equip: [['thundering-fury', 0], ['heart-of-depth', 1]] });
  const roll = who => { const r = { who, count: 8, fixed: [] }; E.dispatch(g, 'rollPhase', r, who); return r.fixed; };
  assert.deepEqual(roll(0), [6, 6, 6, 6]);                               // 兩件四件套各 2 個
  assert.deepEqual(roll(1), []);                                         // 對方擲骰不算
  E.rollPhase(g);
  assert.ok(me(g).dice.filter(v => v === 6).length >= 4);
});

test('冒險家頭帶：普通攻擊後治療自身 1 點，每回合至多 3 次', () => {
  const g = game({ equip: [['adventurers-bandana', 0]], before: g => { me(g).chars[0].hp = 4; }, dice: 16 });
  const heals = [1, 2, 3, 4].map(() => healsOf(use(g, 'normal')));
  assert.deepEqual(heals, [[[0, 1]], [[0, 1]], [[0, 1]], []]);
  assert.equal(me(g).chars[0].hp, 7);
});

test('幸運兒銀冠、遊醫的方巾：戰技後治療自身 2 點、爆發後治療所有我方角色 1 點（都是每回合1次）', () => {
  const g = game({ equip: [['lucky-dogs-silver-circlet', 0], ['traveling-doctors-handkerchief', 1]], before: g => { for (const ch of me(g).chars) ch.hp = 5; }, dice: 16 });
  assert.deepEqual(healsOf(use(g, 'skill')), [[0, 2]]);
  assert.deepEqual(healsOf(use(g, 'skill')), []);
  switchTo(g, 1);
  me(g).chars[1].energy = me(g).chars[1].maxEnergy;
  assert.deepEqual(healsOf(use(g, 'burst')), [[0, 1], [1, 1], [2, 1]]);
  me(g).chars[1].energy = me(g).chars[1].maxEnergy;
  assert.deepEqual(healsOf(use(g, 'burst')), []);
});

test('教官的帽子：角色引發元素反應後獲得 1 個 4～6 點的骰子，每回合至多 3 次；沒有反應不給', () => {
  const g = game({ equip: [['instructors-cap', 0]], dice: 15 });
  assert.deepEqual(gained(use(g, 'skill')), []);                         // 木樁沒有附著：沒有反應
  const got = [1, 2, 3, 4].map(() => { foe(g).chars[0].aura = ['pyro']; return gained(use(g, 'skill')); });
  assert.deepEqual(got.map(x => x.length), [1, 1, 1, 0]);
  assert.ok(got.flat().every(v => v >= 4 && v <= 6));
});

test('流放者頭冠、華飾之兜：爆發後後臺角色各 +1 充能；別人爆發時華飾之兜的角色 +1 充能', () => {
  const g = game({ equip: [['exiles-circlet', 0], ['ornate-kabuto', 1]] });
  const [kaeya, diluc, fischl] = me(g).chars;
  kaeya.energy = kaeya.maxEnergy;
  use(g, 'burst');
  assert.deepEqual([kaeya.energy, diluc.energy, fischl.energy], [0, 2, 1]);   // 迪盧克：流放者 +1、華飾之兜 +1
  kaeya.energy = kaeya.maxEnergy;
  use(g, 'burst');
  assert.deepEqual([diluc.energy, fischl.energy], [3, 1]);              // 流放者頭冠這回合用過了，華飾之兜沒有次數限制
});

test('絕緣之旗印：自己的爆發傷害 +2（每回合1次），別人爆發後 +1 充能', () => {
  const g = game({ equip: [['emblem-of-severed-fate', 0]], dice: 16 });
  const [kaeya, diluc] = me(g).chars;
  kaeya.energy = kaeya.maxEnergy;
  assert.deepEqual(skillHits(use(g, 'burst')), [3]);                    // 凜冽輪舞 1 + 2
  switchTo(g, 1);
  diluc.energy = diluc.maxEnergy;
  use(g, 'burst');
  assert.equal(kaeya.energy, 1);
  switchTo(g, 0);
  kaeya.energy = kaeya.maxEnergy;
  assert.deepEqual(skillHits(use(g, 'burst')), [1]);                    // 這回合用過了
});

test('將帥兜鍪、千岩牢固：行動階段開始時附屬重嶂不移（2 點護盾）；千岩牢固出戰時受到傷害後給骰子（每回合1次）', () => {
  const g = game({ equip: [['tenacity-of-the-millelith', 0], ['generals-ancient-helm', 1]] });
  const [kaeya, diluc] = me(g).chars;
  const shield = ch => ch.statuses.find(e => e.name === '重嶂不移');
  assert.equal(shield(kaeya).usage, 2);
  assert.equal(shield(diluc).usage, 2);
  hit(g, kaeya, 1);
  const first = take(g);
  assert.equal(kaeya.hp, 10);                                            // 護盾擋下來了，還是算受到傷害
  assert.equal(gained(first).length, 1);
  hit(g, kaeya, 3);
  assert.equal(gained(take(g)).length, 0);
  assert.equal(kaeya.hp, 8);
  assert.equal(shield(kaeya), undefined);
  hit(g, diluc, 1);                                                      // 後臺角色裝千岩牢固不給（這裡是將帥兜鍪，只有護盾）
  assert.equal(gained(take(g)).length, 0);
  endRound(g);
  startRound(g);
  assert.equal(shield(kaeya).usage, 2);
  assert.equal(shield(diluc).usage, 1 + 1);                              // 重新整理回 2 點
});

test('虺雷之姿、無常之面：普通攻擊／元素戰技少 1 個骰子（每回合1次，真的用了才算）', () => {
  const g = game({ own: ['kaeya', 'diluc', 'fischl'], equip: [['thundering-poise', 0], ['capricious-visage', 1]] });
  assert.equal(costOf(g, 'normal'), 2);
  assert.equal(costOf(g, 'normal'), 2);                                   // 只是查詢不算用掉
  assert.equal(costOf(g, 'skill'), 3);
  const before = me(g).dice.length;
  use(g, 'normal');
  assert.equal(me(g).dice.length, before - 2);
  assert.equal(costOf(g, 'normal'), 3);
  switchTo(g, 1);
  assert.equal(costOf(g, 'skill'), 2);
  assert.equal(costOf(g, 'normal'), 3);
});

test('辰砂往生錄：切換成出戰角色後，本回合普通攻擊 +1；普通攻擊少 1 個骰子', () => {
  const g = game({ equip: [['vermillion-hereafter', 1]] });
  const equip = artifactOf(me(g).chars[1]);
  switchTo(g, 1);
  assert.equal(equip.def.label(equip), '普攻+1');
  assert.equal(costOf(g, 'normal'), 2);
  assert.deepEqual(skillHits(use(g, 'normal')), [3]);
  assert.deepEqual(skillHits(use(g, 'normal')), [3]);                  // 本回合都 +1
  assert.deepEqual(skillHits(use(g, 'skill')), [3]);                   // 元素戰技不加
  endRound(g);
  startRound(g);
  assert.equal(equip.def.label(equip), null);
  assert.deepEqual(skillHits(use(g, 'normal')), [2]);
});

test('追憶之注連：至少 2 點充能時普通攻擊、元素戰技 +1；元素戰技少 1 個骰子', () => {
  const g = game({ equip: [['shimenawas-reminiscence', 0]], dice: 16 });
  const kaeya = me(g).chars[0];
  assert.deepEqual(skillHits(use(g, 'normal')), [2]);                   // 充能 0
  kaeya.energy = 2;
  assert.deepEqual(skillHits(use(g, 'normal')), [3]);
  assert.equal(costOf(g, 'skill'), 2);
  assert.deepEqual(skillHits(use(g, 'skill')), [4]);
  kaeya.energy = 2;
  assert.deepEqual(skillHits(use(g, 'burst')), [1]);                    // 元素爆發不加
});

test('海染硨磲：入場時治療 2 點；我方每受到 3 點治療累積 1 個泡沫（最多 2 個），造成傷害時全部消耗、每個 +1', () => {
  const g = game({ equip: [['ocean-hued-clam', 0]], before: g => { me(g).chars[0].hp = 4; me(g).chars[1].hp = 2; } });
  const [kaeya, diluc] = me(g).chars;
  const clam = artifactOf(kaeya);
  assert.deepEqual(healsOf(g.startEvents), [[0, 2]]);
  assert.equal(clam.vars.foam || 0, 0);                                  // 治療了 2 點，還不到 3
  healBy(g, kaeya, 1);
  assert.equal(clam.vars.foam, 1);
  healBy(g, diluc, 3);
  assert.equal(clam.vars.foam, 2);
  healBy(g, diluc, 3);
  assert.equal(clam.vars.foam, 2);                                       // 最多 2 個
  assert.equal(clam.def.label(clam), '泡沫2');
  assert.deepEqual(skillHits(use(g, 'normal')), [4]);
  assert.equal(clam.vars.foam, 0);
  assert.deepEqual(skillHits(use(g, 'normal')), [2]);
  assert.equal(E.EQUIPS['crown-of-watatsumi'].entity.onEquip, undefined);   // 海祇之冠沒有入場時的治療
});

test('飾金之夢：入場時獲得 1 個 4～6 點的骰子，隊伍有 3 種元素就獲得 2 個', () => {
  const three = gained(game({ own: ['kaeya', 'diluc', 'fischl'], equip: [['gilded-dreams', 0]] }).startEvents);
  const two = gained(game({ own: ['kaeya', 'ganyu', 'diluc'], equip: [['gilded-dreams', 0]] }).startEvents);
  assert.equal(three.length, 2);
  assert.equal(two.length, 1);
  assert.ok([...three, ...two].every(v => v >= 4 && v <= 6));
});

test('花海甘露之光：出戰時受到傷害，本回合結束階段治療 1 點（每回合1次）；在後臺受到傷害不算', () => {
  const g = game({ equip: [['vourukashas-glow', 0], ['vourukashas-glow', 1]] });
  const [kaeya, diluc] = me(g).chars;
  hit(g, kaeya, 2);
  hit(g, kaeya, 2);
  hit(g, diluc, 2);
  assert.equal(artifactOf(kaeya).def.label(artifactOf(kaeya)), '治療1');
  const end = endRound(g);
  assert.deepEqual(healsOf(end), [[0, 1]]);
  assert.equal(kaeya.hp, 7);
  startRound(g);
  assert.deepEqual(healsOf(endRound(g)), []);                            // 這回合沒有受到傷害
});

test('老兵的容顏：受到傷害或治療後獲得 1 個骰子（每回合1次）', () => {
  const g = game({ equip: [['veterans-visage', 0]] });
  const kaeya = me(g).chars[0];
  hit(g, kaeya, 2);
  assert.equal(gained(take(g)).length, 1);
  healBy(g, kaeya, 1);
  hit(g, kaeya, 1);
  assert.equal(gained(take(g)).length, 0);
  endRound(g);
  startRound(g);
  healBy(g, kaeya, 1);
  assert.equal(gained(take(g)).length, 1);
});

test('逐影獵人：受到傷害或治療，本回合第 1、4 次觸發時獲得 1 個骰子', () => {
  const g = game({ equip: [['marechaussee-hunter', 0]] });
  const kaeya = me(g).chars[0];
  const counts = [() => hit(g, kaeya, 1), () => healBy(g, kaeya, 1), () => hit(g, kaeya, 1), () => hit(g, kaeya, 1), () => hit(g, kaeya, 1)]
    .map(fn => { fn(); return gained(take(g)).length; });
  assert.deepEqual(counts, [1, 0, 0, 1, 0]);
  healBy(g, kaeya, 10);                                                  // 回滿：這是第 6 次
  assert.equal(gained(take(g)).length, 0);
  healBy(g, kaeya, 1);                                                   // 已經滿了：沒有治療，不算觸發
  endRound(g);
  startRound(g);
  hit(g, kaeya, 1);
  assert.equal(gained(take(g)).length, 1);                               // 新的回合重新數
});

test('黃金劇團：結束階段在後臺累積 2 點報酬（最多 4 點）；元素戰技每點少 1 個骰子並用掉；黃金劇團的獎賞是 1 點、最多 2 點', () => {
  const g = game({ equip: [['golden-troupe', 1], ['golden-troupes-reward', 2]] });
  const [, diluc, fischl] = me(g).chars;
  const troupe = artifactOf(diluc);
  const reward = artifactOf(fischl);
  const points = [];
  for (let k = 0; k < 3; k++) { endRound(g); points.push([troupe.vars.reward, reward.vars.reward]); startRound(g); }
  assert.deepEqual(points, [[2, 1], [4, 2], [4, 2]]);
  assert.equal(troupe.def.label(troupe), '報酬4');
  switchTo(g, 1);
  assert.equal(costOf(g, 'skill'), 0);
  assert.equal(costOf(g, 'normal'), 3);                                   // 普通攻擊不減
  assert.equal(troupe.vars.reward, 4);                                    // 只是查詢不用掉
  const before = me(g).dice.length;
  use(g, 'skill');
  assert.equal(me(g).dice.length, before);
  assert.equal(troupe.vars.reward, 1);                                    // 3 顆的費用用掉 3 點
  assert.equal(costOf(g, 'skill'), 2);
  endRound(g);
  assert.equal(troupe.vars.reward, 1);                                    // 出戰中：不累積
});

test('紫晶的花冠：敵方受到草元素傷害或草元素相關反應後累積花冠水晶（最多 2 枚）；行動階段開始時有 2 枚：本回合下次反應傷害 +2', () => {
  const g = game({ own: ['collei', 'kaeya', 'diluc'], equip: [['amethyst-crown', 0]], dice: 16 });
  const crown = artifactOf(me(g).chars[0]);
  use(g, 'normal');                                                      // 物理傷害：不算
  assert.equal(crown.vars.crystal || 0, 0);
  use(g, 'skill');
  assert.equal(crown.vars.crystal, 1);
  switchTo(g, 2);
  foe(g).chars[0].aura = ['dendro'];
  use(g, 'normal');                                                      // 迪盧克的物理普通攻擊：不算
  assert.equal(crown.vars.crystal, 1);
  assert.deepEqual(skillHits(use(g, 'skill')), [4]);                    // 火打在草上（燃燒）：算，這回合還沒有 +2
  assert.equal(crown.vars.crystal, 2);
  use(g, 'skill');
  assert.equal(crown.vars.crystal, 2);                                    // 最多 2 枚
  endRound(g);
  startRound(g);
  assert.equal(crown.def.label(crown), '水晶2 反應+2');
  switchTo(g, 1);
  foe(g).chars[0].aura = [];                                             // 上一回合迪盧克留下的火元素附著拿掉
  assert.deepEqual(skillHits(use(g, 'skill')), [3]);                    // 沒有反應：不用掉
  foe(g).chars[0].aura = ['pyro'];
  assert.deepEqual(skillHits(use(g, 'skill')), [3 + 2 + 2]);            // 融化 +2、花冠 +2
  foe(g).chars[0].aura = ['pyro'];
  assert.deepEqual(skillHits(use(g, 'skill')), [3 + 2]);
  endRound(g);
  startRound(g);
  assert.equal(crown.def.label(crown), '水晶2 反應+2');                 // 水晶不會用掉：每回合都有
});

test('樂園遺落之花：花冠水晶有 5 枚時，行動階段開始時、我方角色引發反應後獲得 1 個 6 點的骰子（每回合2次）', () => {
  const g = game({ own: ['collei', 'kaeya', 'diluc'], equip: [['flower-of-paradise-lost', 0]] });
  const flower = artifactOf(me(g).chars[0]);
  flower.vars.crystal = 4;
  assert.deepEqual(gained(use(g, 'skill')), []);                         // 第 5 枚，但沒有反應
  assert.equal(flower.vars.crystal, 5);
  use(g, 'skill');
  assert.equal(flower.vars.crystal, 5);                                   // 最多 5 枚
  endRound(g);
  assert.deepEqual(gained(startRound(g)), [6]);
  switchTo(g, 1);
  foe(g).chars[0].aura = ['pyro'];
  assert.deepEqual(gained(use(g, 'skill')), [6]);
  foe(g).chars[0].aura = ['pyro'];
  assert.deepEqual(gained(use(g, 'skill')), []);                          // 這回合 2 次用完了
});

test('指揮的禮帽：切換到所附屬角色後點數最小的 2 個骰子變成 6 點、下次技能少 1 個骰子（每回合1次）', () => {
  const g = game({ equip: [['conductors-top-hat', 1]] });
  const p = me(g);
  p.dice = [6, 5, 4, 3, 2, 1];
  const evs = switchTo(g, 1);                                             // 付掉 1 點那顆，剩下 6 5 4 3 2 → 3、2 變成 6
  assert.deepEqual(p.dice, [6, 6, 6, 5, 4]);
  assert.ok(evs.some(e => e.t === 'dice' && e.op === 'convert' && e.values.length === 2));
  assert.equal(costOf(g, 'skill'), 2);
  assert.equal(costOf(g, 'normal'), 2);
  p.dice = Array(12).fill(6);
  use(g, 'normal');
  assert.equal(p.dice.length, 10);
  assert.equal(costOf(g, 'skill'), 3);                                    // 用掉了
  switchTo(g, 0);
  p.dice = [6, 3, 2, 1];
  switchTo(g, 1);
  assert.deepEqual(p.dice, [6, 3, 2]);                                    // 這回合用過了
  assert.equal(costOf(g, 'skill'), 3);
});

test('少女易逝的芳顏：所附屬角色受到聖遺物以外的治療後，治療受傷最多的角色 1 點（每回合至多2次）', () => {
  const g = game({ equip: [['maidens-fading-beauty', 0]], before: g => { me(g).chars[0].hp = 5; me(g).chars[1].hp = 4; } });
  const [kaeya, diluc] = me(g).chars;
  healBy(g, kaeya, 1);
  assert.deepEqual(healsOf(take(g)), [[0, 1], [1, 1]]);
  E.ctxOf(g, artifactOf(kaeya)).heal(1, kaeya);                          // 聖遺物的治療：不觸發
  assert.deepEqual(healsOf(take(g)), [[0, 1]]);
  healBy(g, kaeya, 1);
  assert.deepEqual(healsOf(take(g)), [[0, 1], [1, 1]]);
  healBy(g, kaeya, 1);
  assert.deepEqual(healsOf(take(g)), [[0, 1]]);                          // 這回合 2 次用完了
  healBy(g, diluc, 1);                                                   // 別人受到治療：不觸發
  assert.deepEqual(healsOf(take(g)), [[1, 1]]);
});

test('昔時浮想之思：我方受到聖遺物以外的治療後累積渴盼（最多 4 層）；行動階段開始時每 2 層治療所附屬角色 1 點', () => {
  const g = game({ equip: [['recollection-of-days-past', 0]], before: g => { me(g).chars[0].hp = 1; me(g).chars[1].hp = 5; } });
  const [kaeya, diluc] = me(g).chars;
  const memory = artifactOf(kaeya);
  E.ctxOf(g, memory).heal(1, kaeya);
  assert.equal(memory.vars.yearning || 0, 0);
  healBy(g, diluc, 1);
  assert.equal(memory.vars.yearning, 1);
  for (let k = 0; k < 4; k++) healBy(g, kaeya, 1);
  assert.equal(memory.vars.yearning, 4);
  assert.equal(memory.def.label(memory), '渴盼4');
  assert.equal(kaeya.hp, 6);
  endRound(g);
  assert.deepEqual(healsOf(startRound(g)), [[0, 2]]);
  assert.equal(memory.vars.yearning, 4);                                 // 不會用掉
});

test('諸聖的禮冠：消耗夜魂值後，下次使用技能（消耗的那一次不算）或特技造成的傷害 +1（每回合2次）', () => {
  const g = game({ own: ['Test/Night', 'diluc', 'fischl'], equip: [['crown-of-the-saints', 0]] });
  const night = me(g).chars[0];
  const crown = artifactOf(night);
  const hits = [1, 2, 3, 4].map(() => skillHits(use(g, 'skill', { name: '夜魂戰技' }))[0]);
  assert.deepEqual(hits, [1, 2, 2, 1]);                                 // 第 3 次消耗已經超過每回合 2 次
  endRound(g);
  startRound(g);
  use(g, 'skill', { name: '裝上特技' });
  const c = new E.Ctx(g, me(g), night, null, null);
  c.enterNightsoul(2);
  c.useNightsoul(1);                                                     // 技能以外消耗：下一個特技 +1
  assert.equal(crown.def.label(crown), '+1');
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'technique' }));
  const tech = take(g).filter(e => e.t === 'damage' && e.who === 1).map(e => e.value);
  assert.deepEqual(tech, [2]);
  assert.deepEqual(skillHits(use(g, 'normal')), [2]);                    // 特技裡又消耗了 1 點：下一個技能 +1
  assert.deepEqual(skillHits(use(g, 'normal')), [1]);
});

test('魔戰士的羽面：使用特技後所附屬角色 +1 充能（每回合1次）', () => {
  const g = game({ own: ['Test/Night', 'diluc', 'fischl'], equip: [['demon-warriors-feather-mask', 0]] });
  const night = me(g).chars[0];
  use(g, 'skill', { name: '裝上特技' });
  night.energy = 0;
  for (let k = 0; k < 2; k++) { g.turn = 0; assert.ok(E.act(g, 0, { type: 'technique' })); }
  assert.equal(night.energy, 1);
});

test('燼城勇者繪卷：消耗夜魂值後，充能未滿的角色 +1 充能（出戰角色優先），重複1次（每回合1次）', () => {
  const g = game({ own: ['Test/Night', 'diluc', 'fischl'], equip: [['scroll-of-the-hero-of-cinder-city', 0]] });
  const [night, diluc, fischl] = me(g).chars;
  night.energy = 1;
  fischl.energy = fischl.maxEnergy;
  use(g, 'skill', { name: '夜魂戰技' });
  assert.deepEqual([night.energy, diluc.energy, fischl.energy], [2, 1, 3]);
  use(g, 'skill', { name: '夜魂戰技' });
  assert.deepEqual([night.energy, diluc.energy], [2, 1]);
});

test('失冕的寶冠：我方觸發燃燒後，敵方出戰角色下次受到的傷害 +1（每回合1次）', () => {
  const g = game({ own: ['diluc', 'kaeya', 'fischl'], equip: [['crownless-crown', 0]] });
  const dummy = foe(g).chars[0];
  const mark = () => dummy.statuses.find(e => e.name === '失冕的寶冠（生效中）');
  foe(g).chars[0].aura = ['dendro'];
  assert.deepEqual(skillHits(use(g, 'skill')), [4]);                    // 燃燒 +1；觸發燃燒的這次不加
  assert.equal(mark().usage, 1);
  hit(g, dummy, 1);                                                      // 任何來源的下一次傷害都 +1
  assert.deepEqual(take(g).filter(e => e.t === 'damage').map(e => e.value), [2]);
  assert.equal(mark(), undefined);
  foe(g).chars[0].aura = ['dendro'];
  use(g, 'skill');
  assert.equal(mark(), undefined);                                       // 這回合用過了
  assert.deepEqual(skillHits(use(g, 'normal')), [2]);
});

test('宗室面具：爆發後本回合我方角色下次造成的傷害 +1（每回合1次）', () => {
  const g = game({ equip: [['royal-masque', 0]], dice: 16 });
  const kaeya = me(g).chars[0];
  kaeya.energy = kaeya.maxEnergy;
  assert.deepEqual(skillHits(use(g, 'burst')), [1]);
  assert.ok(me(g).combat.some(e => e.name === '宗室面具（生效中）'));
  switchTo(g, 1);                                                        // 寒冰之稜（出戰狀態）的傷害不是角色造成的
  assert.ok(me(g).combat.some(e => e.name === '宗室面具（生效中）'));
  assert.deepEqual(skillHits(use(g, 'normal')), [3]);
  assert.deepEqual(skillHits(use(g, 'normal')), [2]);
  switchTo(g, 0);
  kaeya.energy = kaeya.maxEnergy;
  use(g, 'burst');
  assert.ok(!me(g).combat.some(e => e.name === '宗室面具（生效中）'));   // 這回合用過了
  const h = E.SHARED['宗室面具（生效中）'];
  assert.equal(h.duration, 1);
});

test('昔日宗室之儀：入場時 +1 充能；爆發後我方角色接下來 3 次傷害 +1', () => {
  const g = game({ equip: [['noblesse-oblige', 0]], dice: 16 });
  const kaeya = me(g).chars[0];
  assert.equal(kaeya.energy, 1);
  kaeya.energy = kaeya.maxEnergy;
  assert.deepEqual(skillHits(use(g, 'burst')), [1]);
  assert.deepEqual([1, 2, 3, 4].map(() => skillHits(use(g, 'normal'))[0]), [3, 3, 3, 2]);
});

test('未竟的遐思：我方燃燒烈焰的傷害和燃燒反應的傷害 +1（每回合2次）', () => {
  const g = game({ own: ['diluc', 'kaeya', 'fischl'], equip: [['unfinished-reverie', 0]] });
  const flame = evs => evs.filter(e => e.t === 'damage' && e.src && e.src.name === '燃燒烈焰').map(e => e.value);
  assert.deepEqual(skillHits(use(g, 'skill')), [3]);                    // 沒有反應
  foe(g).chars[0].aura = ['dendro'];
  assert.deepEqual(skillHits(use(g, 'skill')), [3 + 1 + 1]);
  assert.deepEqual(flame(endRound(g)), [1 + 1]);                         // 燃燒烈焰：第 2 次
  startRound(g);
  foe(g).chars[0].aura = ['dendro'];
  assert.deepEqual(skillHits(use(g, 'skill')), [3 + 1 + 1]);
  foe(g).chars[0].aura = ['dendro'];
  assert.deepEqual(skillHits(use(g, 'skill')), [3 + 1 + 1]);
  assert.deepEqual(flame(endRound(g)), [1]);                             // 這回合 2 次用完了
});

test('被浸染的纓盔：重擊傷害 +1（每回合1次）；下落攻擊後生成 1 層高效切換（每回合1次），下次切換少 1 個骰子', () => {
  const g = game({ equip: [['dyed-tassel', 1]] });
  const p = me(g);
  switchTo(g, 1);
  p.dice = [6, 6, 6, 6, 6, 6, 6, 6, 6, 4, 1, 1];
  const plunge = use(g, 'normal', { pay: [4, 1, 1] });                  // 下落攻擊、不是重擊
  assert.deepEqual(skillHits(plunge), [2]);
  assert.equal(p.combat.find(e => e.name === '高效切換').usage, 1);
  assert.deepEqual(skillHits(use(g, 'normal', { pay: [6, 6, 6] })), [3]);   // 重擊 +1
  assert.deepEqual(skillHits(use(g, 'normal', { pay: [6, 6, 6] })), [2]);   // 這回合用過了
  g.turn = 0;
  assert.equal(E.legalActions(g, 0).find(a => a.type === 'switch' && a.to === 0).dice, 0);
  const before = p.dice.length;
  switchTo(g, 0);
  assert.equal(p.dice.length, before);
  assert.equal(p.combat.find(e => e.name === '高效切換'), undefined);
  switchTo(g, 1);
  p.dice = Array(12).fill(6);
  use(g, 'normal', { pay: [6, 6, 6] });                                  // 下落攻擊：這回合已經生成過了
  assert.equal(p.combat.find(e => e.name === '高效切換'), undefined);
});

test('角鬥士的終幕禮：物理傷害 +1；唯一未被擊倒時普通攻擊少 1 個骰子、傷害再 +1（每回合2次）', () => {
  const g = game({ equip: [['gladiators-finale', 0]], dice: 16 });
  const [, diluc, fischl] = me(g).chars;
  assert.equal(costOf(g, 'normal'), 3);
  assert.deepEqual(skillHits(use(g, 'normal')), [3]);
  assert.deepEqual(skillHits(use(g, 'skill')), [3]);                    // 冰元素傷害不加
  for (const ch of [diluc, fischl]) { ch.alive = false; ch.hp = 0; }
  const rounds = [1, 2, 3].map(() => { const cost = costOf(g, 'normal'); return [cost, skillHits(use(g, 'normal'))[0]]; });
  assert.deepEqual(rounds, [[2, 4], [2, 4], [3, 3]]);
});

const bondOf = ch => ch.statuses.find(e => e.name === '生命之契');
const bondN = ch => (bondOf(ch) ? bondOf(ch).usage : 0);

test('生命之契（共用）：每層抵消1點治療；不同來源的疊在同一個狀態上', () => {
  const g = game({ equip: [['whimsical-dance-of-the-withered', 0]] });
  const kaeya = me(g).chars[0];
  kaeya.hp = 5;
  use(g, 'normal');                                                       // 圓舞給 1 層
  new E.Ctx(g, me(g), kaeya, null, null).addStatus('生命之契', kaeya, { usage: 2 });   // 別的來源再給 2 層
  assert.equal(kaeya.statuses.filter(e => e.name === '生命之契').length, 1);
  assert.equal(bondN(kaeya), 3);
  healBy(g, kaeya, 2);
  assert.equal(kaeya.hp, 5);                                              // 2 點全部抵消
  assert.equal(bondN(kaeya), 1);
  healBy(g, kaeya, 2);
  assert.equal(kaeya.hp, 6);                                              // 抵消 1 點、回復 1 點，生命之契用完
  assert.equal(bondOf(kaeya), undefined);
});

test('異想零落的圓舞：使用技能後雙方出戰角色各附屬1層生命之契（每回合1次）', () => {
  const g = game({ equip: [['whimsical-dance-of-the-withered', 0]] });
  const kaeya = me(g).chars[0], dummy = foe(g).chars[0];
  use(g, 'normal');
  assert.deepEqual([bondN(kaeya), bondN(dummy)], [1, 1]);
  use(g, 'skill');
  assert.deepEqual([bondN(kaeya), bondN(dummy)], [1, 1]);                 // 同一回合第二次沒有
  endRound(g); startRound(g);
  use(g, 'normal');
  assert.deepEqual([bondN(kaeya), bondN(dummy)], [2, 2]);
});

test('諧律異想斷章：使用技能後我方全體附屬1層生命之契，下次技能少1個骰子（每回合1次）', () => {
  const g = game({ equip: [['fragment-of-harmonic-whimsy', 0]] });
  const chars = me(g).chars;
  assert.equal(costOf(g, 'skill'), 3);
  use(g, 'normal');
  assert.deepEqual(chars.map(bondN), [1, 1, 1]);
  assert.equal(costOf(g, 'skill'), 2);
  use(g, 'skill');
  assert.equal(costOf(g, 'skill'), 3);                                    // 用掉了
  assert.deepEqual(chars.map(bondN), [1, 1, 1]);                          // 每回合1次
});

console.log(`\n${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
