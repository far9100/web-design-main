// 骰子的裝備貼紙——天賦第 1 組（js/tcg/equip/talents-1.js）的效果：每一張都實際打一次
//   node tests/equip-talents-1-test.mjs
import assert from 'node:assert/strict';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => 'invokation/' + name;

/* 這一組的天賦（id → 名稱、角色） */
const LIST = [
  ['glorious-season', '光輝的季節', 'barbara'], ['steady-breathing', '吐納真定', 'chongyun'],
  ['featherfall-judgment', '落羽的裁擇', 'cyno'], ['grand-expectation', '冒險憧憬', 'bennett'],
  ['floral-sidewinder', '飛葉迴斜', 'collei'], ['lightning-storm', '霹靂連霄', 'beidou'],
  ['arataki-ichiban', '荒瀧第一', 'arataki-itto'], ['bunny-triggered', '一觸即發', 'amber'],
  ['embers-rekindled', '燼火重燃', 'abyss-lector-fathomless-flames'], ['the-overflow', '衍溢的汐潮', 'candace'],
  ['descent-of-divinity', '神性之隕', 'albedo'], ['stalwart-and-true', '崇誠之真', 'dehya'],
  ['all-things-are-of-the-earth', '在地為化', 'baizhu'], ['structuration', '正理', 'alhaitham'],
  ['sternfrost-prism', '嚴霜稜晶', 'cryo-hypostasis'], ['a-summation-of-interest', '以有趣相關為要義', 'charlotte'],
  ['surging-undercurrent', '暗流湧動', 'abyss-herald-wicked-torrents'], ['in-five-colors-dyed', '落染五色', 'chiori'],
  ['chain-lightning-cascade', '侵雷重閃', 'abyss-lector-violet-lightning'], ['dark-shattering-flame', '破夜的明焰', 'clorinde'],
  ['all-reprisals-and-arrears-mine-to-bear', '所有的仇與債皆由我償…', 'arlecchino'],
  ['mamaloacos-frigid-rain', '五重天的寒雨', 'citlali'],
  ['once-stood-against-the-tide-of-dark-waters-like-bedrock', '「曾如磐石抵擋黑水奔流…」', 'black-serpent-knight-rockbreaker-ax'],
  ['you-shall-go-out-with-joy', '願一切歡睦陪伴你', 'dahlia'], ['book-of-blinding-light', '白芒之書', 'albedo'],
];

/* 開一局（雙方出戰第 0 位；骰子上沒有貼紙） */
function game({ own, opp = ['ganyu', 'xiangling', 'mona'], seed = 7, first = 0 } = {}) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [] }, { name: '對方', chars: opp.map(P), deck: [] }],
    first, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, { type: 'active', to: 0 });
  E.takeEvents(g);
  return g;
}

/* 天賦的角色在第 0 位（隊友是 mates），第一回合的擲骰階段裝上，before(g) 在進入行動階段（入場時）之前做；
   對方角色的生命值加大（打不倒，數字好算）。g.host 是所附屬的角色、g.talent 是天賦 */
function equipped(id, { mates = ['bennett', 'fischl'], oppHp = 30, before } = {}) {
  const g = game({ own: [E.EQUIPS[id].character.slice('invokation/'.length), ...mates] });
  for (const ch of g.players[1].chars) ch.hp = ch.maxHp = oppHp;
  E.rollPhase(g);
  g.players[0].equipQueue.push({ id, die: 0, face: 0 });
  E.resolveEquip(g, 0, 0);
  g.me = g.players[0];
  g.op = g.players[1];
  g.host = g.me.chars[0];
  if (before) before(g);
  E.startActionPhase(g);
  g.enterEvents = E.takeEvents(g);
  g.talent = () => g.host.equips.find(e => e.def.equipId === id) || null;
  return g;
}

/* who 那一方的出戰角色用第 k 個技能（骰子先換成 dice）；回傳這次的事件 */
function use(g, k, { who = 0, dice = Array(8).fill(6) } = {}) {
  g.players[who].dice = [...dice];
  g.turn = who;
  assert.ok(E.act(g, who, { type: 'skill', skill: k }), `不能用第 ${k} 個技能：${E.whyNot(g, who, { type: 'skill', skill: k })}`);
  return E.takeEvents(g);
}
function switchTo(g, to) {
  g.me.dice = [6, 6];
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'switch', to }));
  return E.takeEvents(g);
}
function nextRound(g) {
  for (const who of [0, 1]) {
    g.turn = who;
    assert.ok(E.act(g, who, { type: 'end' }));
  }
  const ending = E.takeEvents(g);
  assert.equal(g.phase, 'roundOver');
  E.rollPhase(g);
  E.startActionPhase(g);
  return ending.concat(E.takeEvents(g));
}
const hits = (events, who = 1, idx = 0) => events.filter(e => e.t === 'damage' && e.who === who && e.idx === idx).map(e => e.value);
const gained = events => events.filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
const spent = events => events.filter(e => e.t === 'dice' && e.op === 'spend' && e.who === 0).flatMap(e => e.values);
const hurt = (g, ch, n = 1, el = 'physical') => new E.Ctx(g, g.players[1 - ch.owner.who]).damage(n, el, ch);
const cost = (g, k, ch = g.host) => E.skillQuery(g, ch.owner, ch, ch.def.skills[k]).dice;
const switchCost = (g, to) => E.legalActions(g, 0).find(a => a.type === 'switch' && a.to === to).dice;
const full = ch => { ch.energy = ch.maxEnergy; };
const statusOf = (ch, name) => ch.statuses.find(e => e.name === name) || null;

test('天賦第 1 組：每一張都寫了效果，種類、名稱、角色對得上', () => {
  for (const [id, name, folder] of LIST) {
    const def = E.EQUIPS[id];
    assert.ok(def && !def.pending, `${id} 沒有寫`);
    assert.deepEqual([def.kind, def.name, def.character], ['talent', name, P(folder)], id);
    assert.ok(def.text && !/才能加入牌組|You must have/.test(def.text), id);
  }
});

test('光輝的季節：歌聲之環在場時，切換角色少花費 1 個骰子（每回合1次）', () => {
  const g = equipped('glorious-season');
  assert.equal(switchCost(g, 1), 1);                                 // 歌聲之環還沒在場
  use(g, 1);
  g.turn = 0;
  assert.equal(switchCost(g, 1), 0);
  assert.deepEqual(spent(switchTo(g, 1)), []);
  assert.deepEqual(spent(switchTo(g, 0)), [6]);
});

test('吐納真定：重雲生成的重華疊霜領域讓單手劍、雙手劍、長柄武器角色的普通攻擊 +1', () => {
  const g = equipped('steady-breathing');
  assert.deepEqual(hits(use(g, 0)), [2]);
  use(g, 1);
  assert.deepEqual(hits(use(g, 0)), [3]);                            // 冰元素 2 + 1
});

test('落羽的裁擇：「憑依」級數是偶數時，秘儀·律淵渡魂 +1', () => {
  const g = equipped('featherfall-judgment');
  assert.deepEqual(hits(use(g, 1)), [4]);                            // 0 級
  assert.deepEqual(hits(use(g, 1)), [3]);                            // 1 級
  assert.deepEqual(hits(use(g, 1)), [4]);                            // 2 級
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 普通攻擊不算（3 級）
});

test('冒險憧憬：班尼特生成的鼓舞領域，生命值不到 7 也 +2', () => {
  const g = equipped('grand-expectation');
  g.host.hp = 5;
  full(g.host);
  use(g, 2);
  assert.deepEqual(hits(use(g, 0)), [4]);
});

test('飛葉迴斜：用了拂花偈葉的回合，技能引發草元素相關反應後造成 1 點草元素傷害（每回合1次）', () => {
  const g = equipped('floral-sidewinder');
  g.op.chars[0].aura = ['hydro'];
  assert.deepEqual(hits(use(g, 1)), [4, 1]);                         // 綻放 3+1，再 1 點草
  g.op.chars[0].aura = ['hydro'];
  assert.deepEqual(hits(use(g, 1)), [4]);
});

test('霹靂連霄：踏潮之後，北斗本回合的普通攻擊少花費 1 個骰子（2 次）', () => {
  const g = equipped('lightning-storm');
  use(g, 1);                                                         // 捉浪：準備踏潮
  const ev = use(g, 0, { who: 1 });                                  // 對方行動完，輪到我方時放出踏潮
  assert.deepEqual(hits(ev), [2]);
  assert.equal(cost(g, 0), 2);
  use(g, 0);
  assert.equal(cost(g, 0), 2);
  use(g, 0);
  assert.equal(cost(g, 0), 3);
  assert.equal(cost(g, 1), 3);
});

test('荒瀧第一：每回合第 2 次以後的喧嘩屋傳說觸發亂神之怪力時再 +1', () => {
  const g = equipped('arataki-ichiban');
  use(g, 1);                                                         // 亂神之怪力
  assert.deepEqual(hits(use(g, 0)), [3]);                            // 第 1 次重擊：2+1
  use(g, 1);
  assert.deepEqual(hits(use(g, 0)), [4]);                            // 第 2 次：2+1+1
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 沒有亂神之怪力
});

test('一觸即發：安柏普通攻擊後引爆兔兔伯爵，造成 4 點火元素傷害', () => {
  const g = equipped('bunny-triggered');
  assert.deepEqual(hits(use(g, 0)), [2]);
  use(g, 1);
  assert.deepEqual(hits(use(g, 0)), [2, 4]);
  assert.equal(g.me.summons.length, 0);
});

test('燼火重燃：觸發火之新生時棄置、附屬淵火加護（2 點護盾，耗盡後對敵方全體 1 點穿透）；已經觸發過就入場時給', () => {
  const g = equipped('embers-rekindled');
  g.host.hp = 1;
  hurt(g, g.host, 5);
  E.takeEvents(g);
  assert.equal(g.host.hp, 4);
  assert.equal(g.talent(), null);
  assert.equal(statusOf(g.host, '淵火加護').usage, 2);
  hurt(g, g.host, 3);
  const ev = E.takeEvents(g);
  assert.equal(g.host.hp, 3);
  assert.equal(statusOf(g.host, '淵火加護'), null);
  assert.deepEqual([0, 1, 2].map(i => hits(ev, 1, i)), [[1], [1], [1]]);
  const g2 = equipped('embers-rekindled', { before: g => { g.host.vars.reborn = true; } });
  assert.equal(g2.talent(), null);
  assert.ok(statusOf(g2.host, '淵火加護'));
});

test('衍溢的汐潮：坎蒂絲生成的赤冕祝禱，我方普通攻擊後造成 1 點水元素傷害（每回合1次）', () => {
  const g = equipped('the-overflow');
  full(g.host);
  use(g, 2);
  assert.deepEqual(hits(use(g, 0)), [3, 1]);
  assert.deepEqual(hits(use(g, 0)), [3]);
});

test('神性之隕：陽華在場時，我方下落攻擊 +1', () => {
  const g = equipped('descent-of-divinity');
  switchTo(g, 1);
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 沒有陽華
  switchTo(g, 0);
  use(g, 1);
  switchTo(g, 1);
  assert.deepEqual(hits(use(g, 0)), [3]);
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 不是下落攻擊
});

test('崇誠之真：結束階段迪希雅生命值不多於 6 就治療 2 點', () => {
  const g = equipped('stalwart-and-true');
  g.host.hp = 6;
  nextRound(g);
  assert.equal(g.host.hp, 8);
  nextRound(g);
  assert.equal(g.host.hp, 8);
});

test('在地為化：無郤氣護盾觸發治療時獲得 1 個 4～6 點的骰子', () => {
  const g = equipped('all-things-are-of-the-earth');
  full(g.host);
  use(g, 2);
  hurt(g, g.host, 1);                                                // 護盾用完 → 移除：傷害、治療
  const got = gained(E.takeEvents(g));
  assert.equal(got.length, 1);
  assert.ok(got[0] >= 4 && got[0] <= 6);
});

test('正理：殊境·顯象縛結消耗了至少 1 回合的琢光鏡，總是附屬 3 回合', () => {
  const g = equipped('structuration');
  use(g, 1);                                                         // 琢光鏡 2 回合
  full(g.host);
  assert.deepEqual(hits(use(g, 2)), [6]);
  assert.equal(statusOf(g.host, '琢光鏡').duration, 3);
  full(g.host);
  use(g, 2);
  assert.equal(statusOf(g.host, '琢光鏡').duration, 3);              // 消耗 3 回合也還是 3
});

test('嚴霜稜晶：入場時附屬冰晶核心；觸發冰晶核心後對敵方出戰角色附屬嚴寒', () => {
  const g = equipped('sternfrost-prism', { before: g => { g.host.statuses = g.host.statuses.filter(e => e.name !== '冰晶核心'); } });
  assert.ok(statusOf(g.host, '冰晶核心'));                           // 入場時重新附屬
  g.host.hp = 1;
  hurt(g, g.host, 5);
  assert.equal(g.host.hp, 1);
  assert.ok(statusOf(g.op.chars[0], '嚴寒'));
  const ev = nextRound(g);
  assert.ok(hits(ev).includes(1));
  assert.equal(statusOf(g.op.chars[0], '嚴寒'), null);
});

test('以有趣相關為要義：對方有瞬時剪影時，我方普通攻擊後治療出戰角色 2 點（每回合1次）', () => {
  const g = equipped('a-summation-of-interest');
  g.host.hp = 5;
  use(g, 0);
  assert.equal(g.host.hp, 5);
  use(g, 1);
  use(g, 0);
  assert.equal(g.host.hp, 7);
  use(g, 0);
  assert.equal(g.host.hp, 7);
});

test('暗流湧動：觸發水之新生或被擊倒時，在敵方場上生成暗流的詛咒；已經觸發過就入場時給', () => {
  const g = equipped('surging-undercurrent');
  g.host.hp = 1;
  hurt(g, g.host, 5);
  const curse = g.op.combat.find(e => e.name === '暗流的詛咒');
  assert.ok(curse);
  assert.equal(E.skillQuery(g, g.op, g.op.chars[0], g.op.chars[0].def.skills[1]).dice, 4);
  E.removeEntity(g, curse);
  hurt(g, g.host, 10);                                               // 被擊倒
  assert.equal(g.host.alive, false);
  assert.ok(g.op.combat.find(e => e.name === '暗流的詛咒'));
  const g2 = equipped('surging-undercurrent', { before: g => { g.host.vars.reborn = true; } });
  assert.ok(g2.op.combat.find(e => e.name === '暗流的詛咒'));
  const g3 = equipped('surging-undercurrent');
  assert.equal(g3.op.combat.length, 0);
});

test('落染五色：羽袖一觸額外召喚平靜養神之袖，改從 4 個人形中挑選', () => {
  const g = equipped('in-five-colors-dyed');
  use(g, 1);
  assert.deepEqual(g.me.summons.map(e => e.name), ['平靜養神之袖']);
  const pick = g.pending.find(x => x.kind === 'pick');
  assert.equal(pick.options.length, 4);
  assert.ok(!pick.options.includes('平靜養神之袖'));
  assert.ok(E.act(g, 0, { type: 'pick', option: 0 }));
  assert.equal(g.me.summons.length, 2);
});

test('侵雷重閃：觸發雷之新生時棄置、敵方出戰角色失去 1 點充能；被擊倒也是；已經觸發過就入場時', () => {
  const g = equipped('chain-lightning-cascade');
  g.op.chars[0].energy = 2;
  g.host.hp = 1;
  hurt(g, g.host, 5);
  assert.equal(g.op.chars[0].energy, 1);
  assert.equal(g.talent(), null);
  const g2 = equipped('chain-lightning-cascade');
  g2.op.chars[0].energy = 2;
  g2.host.statuses = g2.host.statuses.filter(e => e.name !== '雷之新生');
  hurt(g2, g2.host, 20);
  assert.equal(g2.host.alive, false);
  assert.equal(g2.op.chars[0].energy, 1);
  const g3 = equipped('chain-lightning-cascade', { before: g => { g.host.vars.reborn = true; g.op.chars[0].energy = 2; } });
  assert.equal(g3.op.chars[0].energy, 1);
});

test('破夜的明焰：我方觸發雷元素相關反應後，克洛琳德下次造成的傷害 +1（最多 +3，回合結束清掉）', () => {
  const g = equipped('dark-shattering-flame');
  const zap = () => { g.op.chars[0].aura = ['hydro']; new E.Ctx(g, g.me).damage(1, 'electro', g.op.chars[0]); E.takeEvents(g); };
  zap(); zap();
  assert.equal(g.talent().vars.n, 2);
  assert.deepEqual(hits(use(g, 0)), [3]);
  assert.deepEqual(hits(use(g, 0)), [1]);
  zap(); zap(); zap(); zap();
  assert.equal(g.talent().vars.n, 3);
  nextRound(g);
  assert.equal(g.talent().vars.n, 0);
});

test('所有的仇與債皆由我償…：入場時附屬 3 層生命之契；受到傷害時消耗 1 層抵消 1 點', () => {
  const g = equipped('all-reprisals-and-arrears-mine-to-bear');
  assert.equal(statusOf(g.host, '生命之契').usage, 3);
  hurt(g, g.host, 3);
  assert.equal(g.host.hp, 8);
  assert.equal(statusOf(g.host, '生命之契').usage, 2);
});

test('五重天的寒雨：敵方受到凍結或融化反應傷害後，我方接下來 2 次水、火元素傷害 +1（每回合1次）', () => {
  const g = equipped('mamaloacos-frigid-rain');
  g.op.chars[0].aura = ['hydro'];
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 凍結 1+1
  assert.equal(g.talent().vars.n, 2);
  const splash = () => { g.op.chars[1].aura = []; return new E.Ctx(g, g.me).damage(1, 'hydro', g.op.chars[1]).value; };
  assert.equal(splash(), 2);
  assert.equal(splash(), 2);
  assert.equal(splash(), 1);
});

test('「曾如磐石抵擋黑水奔流…」：入場時、行動階段開始時自身附著岩元素', () => {
  const g = equipped('once-stood-against-the-tide-of-dark-waters-like-bedrock', { before: g => { g.host.aura = ['hydro']; } });
  assert.deepEqual(g.host.aura, []);
  assert.ok(g.op.combat.find(e => e.name === '結晶'));               // 不透過傷害的結晶：給敵方
  g.host.aura = ['pyro'];
  nextRound(g);
  assert.deepEqual(g.host.aura, []);
});

test('願一切歡睦陪伴你：我方角色被擊倒時移除西風之眷，免於被擊倒並治療到 2 點', () => {
  const g = equipped('you-shall-go-out-with-joy');
  full(g.host);
  use(g, 2);
  const mate = g.me.chars[1];
  hurt(g, mate, 20);
  assert.equal(mate.alive, true);
  assert.equal(mate.hp, 2);
  assert.equal(g.me.combat.find(e => e.name === '西風之眷'), undefined);
  hurt(g, mate, 20);
  assert.equal(mate.alive, false);
});

test('白芒之書：入場時召喚陽華；召喚陽華時生成 2 層銀華、獲得 1 個骰子；銀華：下落攻擊後對後臺 1 點穿透', () => {
  const g = equipped('book-of-blinding-light');
  assert.ok(g.me.summons.find(e => e.name === '陽華'));
  assert.equal(g.me.combat.find(e => e.name === '銀華').usage, 2);
  assert.equal(gained(g.enterEvents).length, 1);
  switchTo(g, 1);
  const ev = use(g, 0);
  assert.deepEqual([hits(ev, 1, 1), hits(ev, 1, 2)], [[1], [1]]);
  assert.equal(g.me.combat.find(e => e.name === '銀華').usage, 1);
  switchTo(g, 0);
  const again = use(g, 1);                                           // 陽華已經在場，重新召喚也算
  assert.equal(g.me.combat.find(e => e.name === '銀華').usage, 3);
  assert.equal(gained(again).length, 1);
});

/* 煙霧測試：天賦的角色在第 0 位，雙方兩顆事件骰子六面都是這張，AI 打兩局不能出錯
   （tests/equip-test.mjs 的煙霧測試照武器種類排隊伍，天賦的角色不在隊伍裡，裝不上） */
function playEquipMatch(own, opp, ownDice, oppDice, seed, maxRounds = 15) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [], eventDice: ownDice }, { name: '對方', chars: opp.map(P), deck: [], eventDice: oppDice }],
    first: 0, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, E.aiAction(g, who));
  g.equipped = 0;
  const take = () => { g.equipped += E.takeEvents(g).filter(e => e.t === 'equip').length; };
  take();
  let steps = 0;
  while (g.winner == null && g.round < maxRounds) {
    E.rollPhase(g);
    for (const who of [0, 1]) E.aiReroll(g, who);
    E.startActionPhase(g);
    take();
    while (g.winner == null && (g.phase === 'action' || g.pending.length)) {
      const who = g.pending.length ? g.pending[0].who : g.turn;
      const a = E.aiAction(g, who);
      if (!a) throw new Error(`卡住了：輪到 ${who}（phase ${g.phase}）`);
      if (!E.act(g, who, a)) throw new Error(`不合法的行動 ${JSON.stringify(a)}`);
      take();
      if (++steps > 3000) throw new Error('步數太多（無限迴圈？）');
    }
  }
  return g;
}
for (const [id, name, folder] of LIST) {
  test(`煙霧測試：${name}（${id}）`, () => {
    const dice = [Array(6).fill(id), Array(6).fill(id)];
    const team = [folder, 'bennett', 'fischl'];
    for (const seed of [11, 12]) {
      const g = playEquipMatch(team, team, dice, dice, seed);
      assert.ok(g.winner != null || g.round >= 15);
      assert.ok(g.equipped > 0, '一次都沒有裝上');
    }
  });
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
