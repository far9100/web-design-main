// 骰子的裝備貼紙——天賦第 3 組（js/tcg/equip/talents-3.js）的效果：每一張都實際打一次
//   node tests/equip-talents-3-test.mjs
import assert from 'node:assert/strict';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => 'invokation/' + name;

/* 這一組寫了的天賦（id、名稱、角色），和不做的（留在 catalog 的「效果製作中」） */
const DONE = [
  ['prophecy-of-submersion', '沉沒的預言', 'mona'],
  ['kanten-senmyou-blessing', '寒天宣命祝詞', 'kamisato-ayaka'],
  ['cold-blooded-strike', '冷血之劍', 'kaeya'],
  ['lands-of-dandelion', '蒲公英的國土', 'jean'],
  ['strategic-reserve', '儲之千日，用之一刻', 'ningguang'],
  ['i-got-your-back', '支援就交給我吧', 'noelle'],
  ['mirror-cage', '鏡錮之籠', 'mirror-maiden'],
  ['transcendent-automaton', '機巧神通', 'maguu-kenki'],
  ['proliferating-spores', '孢子增殖', 'jadeplume-terrorshroom'],
  ['pounding-surprise', '砰砰禮物', 'klee'],
  ['sin-of-pride', '我界', 'kujou-sara'],
  ['kyouka-fuushi', '鏡華風姿', 'kamisato-ayato'],
  ['the-seed-of-stored-knowledge', '心識蘊藏之種', 'nahida'],
  ['pulsating-witch', '脈衝的魔女', 'lisa'],
  ['the-starry-skies-their-flowers-rain', '星天的花雨', 'nilou'],
  ['conclusive-ovation', '完場喝彩', 'lyney'],
  ['a-cold-blade-like-a-shadow', '如影流露的冷刃', 'lynette'],
  ['pain-for-pain', '苦痛奉還', 'la-signora'],
  ['heir-to-the-ancient-seas-authority', '古海孑遺的權柄', 'neuvillette'],
  ['to-ward-weakness', '割捨軟弱之心', 'kuki-shinobu'],
  ['night-realms-gift-crests-and-troughs', '夜域賜禮·波濤頂底', 'mualani'],
  ['dance-vestments-billow-like-rainbow-jade', '舞袂翩兮揚玉霓', 'lan-yan'],
  ['trails-amidst-the-forest-fog', '林霧間的行跡', 'ororon'],
  ['companions-counsel', '依隨的策援', 'mika'],
  ['genesis-of-starsigns', '天步真原', 'mona'],
  ['sparkborne-magic', '火花魔法', 'klee'],
];
const PENDING = ['rite-of-resurrection', 'lights-remit', 'night-realms-gift-repaid-in-full', 'night-realms-gift-heart-of-unity'];

/* 開一局（雙方出戰第 0 位；對方角色的生命值加大，打不倒、數字好算）。
   id 有寫的話：第一回合的擲骰階段把它放進我方撕下來的裝備，裝在第 idx 位，進入行動階段（入場時的效果發動）；
   沒寫就是一樣的局面但沒有天賦（比較用）。g.host 是所附屬的角色、g.talent 是那張天賦 */
function setup(id, own, { idx = 0, oppHp = 30, opp = ['ganyu', 'xiangling', 'mona'], seed = 7 } = {}) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [] }, { name: '對方', chars: opp.map(P), deck: [] }],
    first: 0, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, { type: 'active', to: 0 });
  E.takeEvents(g);
  for (const ch of g.players[1].chars) ch.hp = ch.maxHp = oppHp;
  E.rollPhase(g);
  if (id) {
    g.players[0].equipQueue.push({ id, die: 0, face: 0 });
    E.resolveEquip(g, 0, idx);
  }
  E.startActionPhase(g);
  g.startEvents = E.takeEvents(g);
  g.me = g.players[0];
  g.op = g.players[1];
  g.host = g.me.chars[idx];
  if (id) {
    g.talent = g.host.equips.find(e => e.def.equipId === id);
    assert.ok(g.talent, `${id} 沒有裝上`);
  }
  return g;
}

/* who 那一方的出戰角色用第 k 個技能（骰子先換成 dice）；回傳這次的事件 */
function use(g, k, { who = 0, dice = Array(8).fill(6) } = {}) {
  g.players[who].dice = [...dice];
  g.turn = who;
  assert.ok(E.act(g, who, { type: 'skill', skill: k }), `不能用第 ${k} 個技能`);
  return E.takeEvents(g);
}
function switchTo(g, to) {
  g.me.dice = [6, 6];
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'switch', to }));
  return E.takeEvents(g);
}
const switchCost = (g, to) => { g.turn = 0; return E.legalActions(g, 0).find(a => a.type === 'switch' && a.to === to).dice; };
function nextRound(g) {
  for (const who of [0, 1]) {
    g.turn = who;
    assert.ok(E.act(g, who, { type: 'end' }));
  }
  const evs = E.takeEvents(g);
  E.rollPhase(g);
  E.startActionPhase(g);
  return evs.concat(E.takeEvents(g));
}
const hits = (events, who = 1, idx = 0) => events.filter(e => e.t === 'damage' && e.who === who && e.idx === idx).map(e => e.value);
const gained = events => events.filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
const healed = (events, idx = 0) => events.filter(e => e.t === 'heal' && e.who === 0 && e.idx === idx).map(e => e.value);
/* 不是技能的傷害（由對手那一方造成）、附著元素、用名稱加我方的狀態／召喚物（照角色的 scope 找） */
const hurt = (g, ch, n = 1) => new E.Ctx(g, g.players[1 - ch.owner.who]).damage(n, 'physical', ch);
const aura = (g, el, ch = g.op.chars[g.op.active]) => new E.Ctx(g, g.me).apply(el, ch);
const ctx = (g, ch = g.host) => new E.Ctx(g, g.me, ch);
const statusOf = (ch, name) => ch.statuses.find(e => e.name === name) || null;
const cost = (g, k, ch = g.host) => E.skillQuery(g, ch.owner, ch, ch.def.skills[k]).dice;

test('天賦第 3 組：寫了的都有定義、不是 pending、種類是天賦、名稱和角色對得上；不做的還是 pending', () => {
  for (const [id, name, char] of DONE) {
    const def = E.EQUIPS[id];
    assert.ok(def && !def.pending, `${id} 沒有寫`);
    assert.deepEqual([def.kind, def.name, def.character], ['talent', name, P(char)], id);
    assert.ok(def.text && !/才能加入牌組|立刻使用|You must have/.test(def.text), id);
  }
  for (const id of PENDING) assert.ok(E.EQUIPS[id] && E.EQUIPS[id].pending, `${id} 應該還是 pending`);
});

test('沉沒的預言：莫娜出戰時，我方引發的水元素相關反應 +2；不在場上不加', () => {
  const own = ['mona', 'xingqiu', 'diluc'];
  const g = setup('prophecy-of-submersion', own), base = setup(null, own);
  for (const x of [g, base]) aura(x, 'pyro');
  assert.deepEqual(hits(use(g, 0)), [5]);                             // 1 + 蒸發 2 + 2
  assert.deepEqual(hits(use(base, 0)), [3]);
  for (const x of [g, base]) { switchTo(x, 1); aura(x, 'pyro'); }
  assert.deepEqual(hits(use(g, 1)), hits(use(base, 1)));              // 行秋的水元素戰技：莫娜在後臺
});

test('寒天宣命祝詞：綾華有冰元素附魔時冰元素傷害 +1；切換到綾華少花費 1 個骰子（每回合1次）', () => {
  const own = ['kamisato-ayaka', 'kaeya', 'diluc'];
  const g = setup('kanten-senmyou-blessing', own), base = setup(null, own);
  for (const x of [g, base]) switchTo(x, 1);
  assert.equal(switchCost(g, 0), 0);
  assert.equal(switchCost(base, 0), 1);
  for (const x of [g, base]) switchTo(x, 0);
  assert.equal(switchCost(g, 1), 1);
  assert.deepEqual(hits(use(base, 0)), [3]);                          // 物理 2 → 冰，霰步 +1
  assert.deepEqual(hits(use(g, 0)), [4]);
  assert.deepEqual(hits(use(g, 1)), [4]);                             // 元素戰技冰 3 +1
  switchTo(g, 1);
  assert.equal(switchCost(g, 0), 1);                                  // 這回合用過了
});

test('冷血之劍：凱亞使用霜襲後治療自身 2 點（每回合1次）', () => {
  const g = setup('cold-blooded-strike', ['kaeya', 'diluc', 'fischl']);
  g.host.hp = 5;
  assert.deepEqual(healed(use(g, 1)), [2]);
  assert.deepEqual(healed(use(g, 1)), []);
  assert.equal(g.host.hp, 7);
  nextRound(g);
  assert.deepEqual(healed(use(g, 1)), [2]);
});

test('蒲公英的國土：蒲公英領域在場時，我方風元素傷害 +1', () => {
  const g = setup('lands-of-dandelion', ['jean', 'kaeya', 'diluc']);
  assert.deepEqual(hits(use(g, 1)), [3]);                             // 風壓劍會把對方換到下一位
  ctx(g).summon('蒲公英領域');
  assert.deepEqual(hits(use(g, 1), 1, 1), [4]);
  assert.deepEqual(hits(use(g, 0), 1, 2), [2]);                       // 物理不加
});

test('儲之千日，用之一刻：璇璣屏在場時，我方岩元素傷害 +1', () => {
  const g = setup('strategic-reserve', ['ningguang', 'kaeya', 'diluc']);
  assert.deepEqual(hits(use(g, 1)), [2]);                             // 這次才生成璇璣屏
  assert.deepEqual(hits(use(g, 1)), [3]);
  assert.deepEqual(hits(use(g, 0)), [2]);
});

test('支援就交給我吧：護體岩鎧在場時，諾艾爾普通攻擊後治療我方所有角色 1 點（每回合1次）', () => {
  const g = setup('i-got-your-back', ['noelle', 'kaeya', 'diluc']);
  for (const ch of g.me.chars) ch.hp = 5;
  assert.deepEqual(healed(use(g, 0)), []);                            // 還沒有護體岩鎧
  use(g, 1);
  const evs = use(g, 0);
  assert.deepEqual([0, 1, 2].map(i => healed(evs, i)), [[1], [1], [1]]);
  assert.deepEqual(healed(use(g, 0)), []);
});

test('鏡錮之籠：水光破鏡持續 3 回合，所附屬角色受到的水元素傷害 +1', () => {
  const g = setup('mirror-cage', ['mirror-maiden', 'kaeya', 'diluc']);
  assert.deepEqual(hits(use(g, 1)), [3]);
  assert.equal(statusOf(g.op.chars[0], '水光破鏡').duration, 3);
  assert.deepEqual(hits(use(g, 0)), [2]);                             // 水彈 1 +1
  const base = setup(null, ['mirror-maiden', 'kaeya', 'diluc']);
  use(base, 1);
  assert.equal(statusOf(base.op.chars[0], '水光破鏡').duration, 2);
  assert.deepEqual(hits(use(base, 0)), [1]);
});

test('機巧神通：孤風刀勢後切換到後一個角色，霜馳影突後切換到前一個角色', () => {
  const g = setup('transcendent-automaton', ['maguu-kenki', 'kaeya', 'diluc']);
  use(g, 1);
  assert.equal(g.me.active, 1);
  switchTo(g, 0);
  use(g, 2);
  assert.equal(g.me.active, 2);
});

test('孢子增殖：活化激能最多 4 層', () => {
  const own = ['jadeplume-terrorshroom', 'kaeya', 'diluc'];
  const g = setup('proliferating-spores', own), base = setup(null, own);
  for (let k = 0; k < 5; k++) { use(g, 1); use(base, 1); }
  assert.equal(statusOf(g.host, '活化激能').usage, 4);
  assert.equal(statusOf(base.host, '活化激能').usage, 3);
});

test('砰砰禮物：蹦蹦炸彈生成的爆裂火花有 2 次', () => {
  const g = setup('pounding-surprise', ['klee', 'kaeya', 'diluc']);
  use(g, 1);
  assert.equal(statusOf(g.host, '爆裂火花').usage, 2);
  const base = setup(null, ['klee', 'kaeya', 'diluc']);
  use(base, 1);
  assert.equal(statusOf(base.host, '爆裂火花').usage, 1);
});

test('我界：有鳴煌護持的雷元素角色，元素戰技和元素爆發的傷害再 +1；不是雷元素的不加', () => {
  const own = ['kujou-sara', 'fischl', 'diluc'];
  const g = setup('sin-of-pride', own), base = setup(null, own);
  for (const x of [g, base]) ctx(x).addStatus('鳴煌護持');
  assert.deepEqual(hits(use(base, 1)), [2]);                          // 1 + 鳴煌護持 1
  assert.deepEqual(hits(use(g, 1)), [3]);
  for (const x of [g, base]) { switchTo(x, 2); ctx(x, x.me.chars[2]).addStatus('invokation/kujou-sara/鳴煌護持', x.me.chars[2]); }
  assert.deepEqual(hits(use(g, 1)), hits(use(base, 1)));              // 迪盧克是火元素
});

test('鏡華風姿：瀧廻鑑花的普通攻擊對生命值不多於 6 的敵人再 +1', () => {
  const g = setup('kyouka-fuushi', ['kamisato-ayato', 'kaeya', 'diluc']);
  use(g, 1);
  assert.deepEqual(hits(use(g, 0)), [3]);                             // 2 → 水 +1
  g.op.chars[0].hp = 6;
  assert.deepEqual(hits(use(g, 0)), [4]);
});

test('心識蘊藏之種：雷——摩耶之殿入場時蘊種印 +1 次；火——反應的那位受到的蘊種印傷害改為草元素', () => {
  const own = ['nahida', 'xiangling', 'fischl'];
  const g = setup('the-seed-of-stored-knowledge', own), base = setup(null, own);
  for (const x of [g, base]) {
    use(x, 1);
    x.host.energy = x.host.maxEnergy;
    use(x, 3);
  }
  assert.equal(statusOf(g.op.chars[0], '蘊種印').usage, 3);
  assert.equal(statusOf(base.op.chars[0], '蘊種印').usage, 2);
  for (const x of [g, base]) { x.op.chars[0].aura = []; aura(x, 'pyro'); }
  const els = evs => evs.filter(e => e.t === 'damage' && e.who === 1 && e.idx === 0).map(e => e.element);
  assert.deepEqual(els(use(g, 0)), ['dendro', 'dendro']);             // 燃燒；蘊種印改成草元素
  assert.deepEqual(els(use(base, 0)), ['dendro', 'piercing']);
});

test('心識蘊藏之種：水——納西妲生成的摩耶之殿持續 3 回合', () => {
  const own = ['nahida', 'xingqiu', 'kaeya'];
  const g = setup('the-seed-of-stored-knowledge', own), base = setup(null, own);
  for (const x of [g, base]) { x.host.energy = x.host.maxEnergy; use(x, 3); }
  assert.equal(g.me.combat.find(e => e.name === '摩耶之殿').duration, 3);
  assert.equal(base.me.combat.find(e => e.name === '摩耶之殿').duration, 2);
});

test('脈衝的魔女：切換到麗莎後，敵方出戰角色附屬引雷（每回合1次）', () => {
  const g = setup('pulsating-witch', ['kaeya', 'lisa', 'diluc'], { idx: 1 });
  switchTo(g, 1);
  assert.equal(statusOf(g.op.chars[0], '引雷').usage, 2);
  switchTo(g, 0);
  switchTo(g, 1);
  assert.equal(statusOf(g.op.chars[0], '引雷').usage, 2);
});

test('星天的花雨：我方豐穰之核造成的傷害 +1', () => {
  const own = ['nilou', 'kaeya', 'diluc'];
  const g = setup('the-starry-skies-their-flowers-rain', own), base = setup(null, own);
  for (const x of [g, base]) ctx(x).summon('豐穰之核');
  assert.deepEqual(hits(nextRound(g)), [3]);
  assert.deepEqual(hits(nextRound(base)), [2]);
});

test('完場喝彩：林尼對有火元素附著的角色傷害 +2（每回合1次）', () => {
  const g = setup('conclusive-ovation', ['lyney', 'kaeya', 'diluc']);
  assert.deepEqual(hits(use(g, 2)), [3]);                             // 沒有火元素附著（這次附著上了）
  assert.deepEqual(hits(use(g, 2)), [5]);
  assert.deepEqual(hits(use(g, 2)), [3]);
});

test('如影流露的冷刃：每回合第二次謎影障身法傷害 +2，敵方切換到前一個角色', () => {
  const g = setup('a-cold-blade-like-a-shadow', ['lynette', 'kaeya', 'diluc']);
  assert.deepEqual(hits(use(g, 1)), [3]);
  assert.equal(g.op.active, 0);
  assert.deepEqual(hits(use(g, 1)), [5]);
  assert.equal(g.op.active, 2);
  assert.deepEqual(hits(use(g, 1), 1, 2), [3]);
  assert.equal(g.op.active, 2);
});

test('苦痛奉還：入場時 3 個 4～6 點的骰子；受到至少 3 點傷害時抵消 1 點並附屬嚴寒（每回合1次）', () => {
  const own = ['la-signora', 'kaeya', 'diluc'];
  const g = setup('pain-for-pain', own), base = setup(null, own);
  assert.equal(g.me.dice.length, base.me.dice.length + 3);
  const got = gained(g.startEvents);
  assert.equal(got.length, 3);
  assert.ok(got.every(v => v >= 4 && v <= 6));
  const hp = g.host.hp;
  hurt(g, g.host, 2);
  assert.equal(g.host.hp, hp - 2);                                    // 不到 3 點
  hurt(g, g.host, 3);
  assert.equal(g.host.hp, hp - 4);
  assert.ok(statusOf(g.op.chars[0], '嚴寒'));
  hurt(g, g.host, 3);
  assert.equal(g.host.hp, hp - 7);
});

test('古海孑遺的權柄：我方引發水元素相關反應後，那維萊特接下來 2 次傷害 +1', () => {
  const g = setup('heir-to-the-ancient-seas-authority', ['neuvillette', 'xiangling', 'kaeya']);
  aura(g, 'pyro');
  assert.deepEqual(hits(use(g, 0)), [3]);                             // 引發蒸發的這次不加
  assert.deepEqual(hits(use(g, 0)), [2]);
  assert.deepEqual(hits(use(g, 0)), [2]);
  assert.deepEqual(hits(use(g, 0)), [1]);
});

test('割捨軟弱之心：生命值不多於 5 時傷害 +1；被擊倒時改為 1 點生命值（每回合1次）', () => {
  const g = setup('to-ward-weakness', ['kuki-shinobu', 'kaeya', 'diluc']);
  assert.deepEqual(hits(use(g, 0)), [2]);
  g.host.hp = 5;
  assert.deepEqual(hits(use(g, 0)), [3]);
  hurt(g, g.host, 9);
  assert.ok(g.host.alive);
  assert.equal(g.host.hp, 1);
  hurt(g, g.host, 9);
  assert.equal(g.host.alive, false);
});

test('夜域賜禮·波濤頂底：瑪拉妮切換為出戰角色時，觸發 1 個我方召喚物的結束階段效果（每回合1次）', () => {
  const g = setup('night-realms-gift-crests-and-troughs', ['kaeya', 'mualani', 'diluc'], { idx: 1 });
  const missile = ctx(g).summon('鯊鯊飛彈');
  assert.deepEqual(hits(switchTo(g, 1)), [2]);
  assert.equal(missile.usage, 1);
  switchTo(g, 0);
  assert.deepEqual(hits(switchTo(g, 1)), []);
});

test('舞袂翩兮揚玉霓：藍硯在場時，我方角色普通攻擊後生成 1 層鳳縷護盾（每回合1次）', () => {
  const g = setup('dance-vestments-billow-like-rainbow-jade', ['lan-yan', 'kaeya', 'diluc']);
  use(g, 0);
  assert.equal(g.me.combat.find(e => e.name === '鳳縷護盾').usage, 1);
  use(g, 0);
  assert.equal(g.me.combat.find(e => e.name === '鳳縷護盾').usage, 1);
});

test('林霧間的行跡：每回合第一次感電反應的穿透傷害 +1', () => {
  const own = ['ororon', 'xingqiu', 'kaeya'];
  const g = setup('trails-amidst-the-forest-fog', own), base = setup(null, own);
  for (const x of [g, base]) aura(x, 'hydro');
  const ev = use(g, 1), evBase = use(base, 1);
  assert.deepEqual(hits(ev), hits(evBase));                           // 主傷害不變
  assert.deepEqual([hits(ev, 1, 1), hits(ev, 1, 2)], [[2], [2]]);
  assert.deepEqual([hits(evBase, 1, 1), hits(evBase, 1, 2)], [[1], [1]]);
  aura(g, 'hydro');
  const again = use(g, 1);
  assert.deepEqual([hits(again, 1, 1), hits(again, 1, 2)], [[1], [1]]);
});

test('依隨的策援：觸發靈風後，那位角色本回合下次普通攻擊的物理傷害 +2', () => {
  const own = ['mika', 'kaeya', 'diluc'];
  const g = setup('companions-counsel', own), base = setup(null, own);
  for (const x of [g, base]) use(x, 1);                               // 生成靈風
  assert.deepEqual(hits(use(g, 0)), hits(use(base, 0)));              // 觸發靈風的這次不加
  const [a] = hits(use(g, 0)), [b] = hits(use(base, 0));
  assert.equal(a, b + 2);
  assert.deepEqual(hits(use(g, 0)), hits(use(base, 0)));              // 只有下一次
});

test('天步真原：普通攻擊少花費 1 個骰子；入場時、普通攻擊後我方下次蒸發 +2', () => {
  const g = setup('genesis-of-starsigns', ['mona', 'xiangling', 'kaeya']);
  const base = setup(null, ['mona', 'xiangling', 'kaeya']);
  assert.equal(cost(g, 0), cost(base, 0) - 1);
  aura(g, 'pyro');
  assert.deepEqual(hits(use(g, 1)), [5]);                             // 入場時的那一次：1 + 蒸發 2 + 2
  aura(g, 'pyro');
  assert.deepEqual(hits(use(g, 1)), [3]);                             // 用掉了
  use(g, 0);
  g.op.chars[0].aura = [];                                            // 普通攻擊附著的水元素拿掉
  aura(g, 'pyro');
  assert.deepEqual(hits(use(g, 1)), [5]);                             // 普通攻擊後又有
});

test('火花魔法：入場時可莉附屬爆裂火花；重擊後造成 2 點火元素傷害（每回合2次）', () => {
  const g = setup('sparkborne-magic', ['klee', 'kaeya', 'diluc']);
  assert.equal(statusOf(g.host, '爆裂火花').usage, 1);
  assert.deepEqual(hits(use(g, 0)), [2, 2]);                          // 重擊 1 + 爆裂火花 1，然後 2
  assert.deepEqual(hits(use(g, 0)), [1, 2]);
  assert.deepEqual(hits(use(g, 0)), [1]);
  nextRound(g);
  assert.deepEqual(hits(use(g, 0)), [1, 2]);
});

console.log(`\n${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
