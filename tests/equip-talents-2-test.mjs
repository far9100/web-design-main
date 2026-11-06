// 骰子的裝備貼紙——天賦第 2 組（js/tcg/equip/talents-2.js）的效果：每一張都實際打一次
//   node tests/equip-talents-2-test.mjs
import assert from 'node:assert/strict';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => 'invokation/' + name;

/* 這一組寫了效果的天賦（id → 名稱）；犬奔·疾如風、「焰主之祝」整張靠抽牌、手牌，不做 */
const DONE = {
  'shaken-not-purred': '貓爪冰搖', 'undivided-heart': '唯此一心', 'stellar-predator': '噬星魔鴉', 'flowing-flame': '流火焦灼',
  'paid-in-full': '悉數討回', 'wellspring-of-war-lust': '戰欲湧現', 'sanguine-rouge': '血之灶火', 'cicins-cold-glare': '冰螢寒光',
  'absorbing-prism': '汲能稜晶', 'discretionary-supplement': '酌盈劑虛', 'molten-mail': '熔火鐵甲',
  'the-wondrous-path-of-truth': '妙道合真', 'rimeflow-rapier': '冰雅刺劍', 'beastly-corrosion': '異獸侵蝕', 'marcotte-sillage': '茉潔香跡',
  'teachings-of-the-collective-of-plenty': '「沃陸之邦」的訓教', 'tactical-warm-compress-bandaging': '溫敷戰術包紮', 'flow-convergence': '匯流',
  'bringer-of-blessing': '通明庇佑', 'gravity-field': '重力場域', 'adamahs-redemption': '紅土之逆', 'treacherous-torrent': '詭譎惡浪',
  'phantasmal-nocturne': '宵世幻奏',
};
const SKIPPED = ['rushing-hound-swift-as-the-wind', 'flamelords-blessing'];

/* 開一局（雙方出戰第 0 位；骰子上沒有貼紙） */
function game({ own, opp = ['ganyu', 'xiangling', 'mona'], seed = 7, first = 0 }) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [] }, { name: '對方', chars: opp.map(P), deck: [] }],
    first, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, { type: 'active', to: 0 });
  E.takeEvents(g);
  return g;
}

/* 第一回合的擲骰階段把天賦 id 裝在第 0 位（天賦的角色，後面兩位是 others），進入行動階段（入場時的效果發動）。
   setup(g) 在進入行動階段之前做（例如先把生命值降低）；對方角色的生命值加大（打不倒，數字好算）。
   g.host 是所附屬的角色、g.talent 是那張天賦 */
function equipped(id, { others = ['kaeya', 'bennett'], oppHp = 30, setup } = {}) {
  const g = game({ own: [E.EQUIPS[id].character.split('/')[1], ...others] });
  for (const ch of g.players[1].chars) ch.hp = ch.maxHp = oppHp;
  E.rollPhase(g);
  g.players[0].equipQueue.push({ id, die: 0, face: 0 });
  E.resolveEquip(g, 0, 0);
  g.me = g.players[0];
  g.op = g.players[1];
  g.host = g.me.chars[0];
  if (setup) setup(g);
  E.startActionPhase(g);
  g.events = E.takeEvents(g);
  g.talent = g.host.equips.find(e => e.def.equipId === id);
  assert.ok(g.talent, `${id} 沒有裝上`);
  return g;
}

/* who 那一方的出戰角色用第 k 個技能（骰子先換成 dice）；回傳這次的事件 */
function use(g, k, { who = 0, dice = Array(8).fill(6) } = {}) {
  g.players[who].dice = [...dice];
  g.turn = who;
  assert.ok(E.act(g, who, { type: 'skill', skill: k }), `不能用第 ${k} 個技能`);
  return E.takeEvents(g);
}
const skillIndex = (g, name) => g.host.def.skills.findIndex(s => s.name === name);
function nextRound(g) {
  for (const who of [0, 1]) {
    g.turn = who;
    assert.ok(E.act(g, who, { type: 'end' }));
  }
  assert.equal(g.phase, 'roundOver');
  E.rollPhase(g);
  E.startActionPhase(g);
  return E.takeEvents(g);
}
const damages = (events, who = 1, idx = 0) => events.filter(e => e.t === 'damage' && e.who === who && e.idx === idx);
const hits = (events, who = 1, idx = 0) => damages(events, who, idx).map(e => e.value);
const gained = events => events.filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
const cost = (g, k, ch = g.host) => E.skillQuery(g, ch.owner, ch, ch.def.skills[k]).dice;
const combat = (g, name, side = g.me) => side.combat.find(e => e.name === name);
const summon = (g, name, side = g.me) => side.summons.find(e => e.name === name);
const status = (ch, name) => ch.statuses.find(e => e.name === name);
const full = ch => { ch.energy = ch.maxEnergy; };

test('第 2 組天賦：寫了效果的都登記成天賦（不是製作中），名稱對得上；不做的還是製作中', () => {
  for (const [id, name] of Object.entries(DONE)) {
    const def = E.EQUIPS[id];
    assert.ok(def && !def.pending, `${id} 沒有寫`);
    assert.deepEqual([def.kind, def.name], ['talent', name], id);
    assert.ok(def.text && !/才能加入牌組|立刻使用/.test(def.text), id);
  }
  for (const id of SKIPPED) assert.ok(!E.EQUIPS[id] || E.EQUIPS[id].pending, id);
});

test('貓爪冰搖：貓爪凍凍生成的貓爪護盾護盾值 2', () => {
  const g = equipped('shaken-not-purred');
  use(g, 1);
  assert.equal(combat(g, '貓爪護盾').usage, 2);
});

test('唯此一心：第二次用霜華矢起，冰元素傷害 +1、後臺穿透傷害改為 3', () => {
  const g = equipped('undivided-heart');
  const k = skillIndex(g, '霜華矢');
  let ev = use(g, k);
  assert.deepEqual([hits(ev), hits(ev, 1, 1), hits(ev, 1, 2)], [[2], [2], [2]]);
  ev = use(g, k);
  assert.deepEqual([hits(ev), hits(ev, 1, 1), hits(ev, 1, 2)], [[3], [3], [3]]);
});

test('噬星魔鴉：奧茲在場時，菲謝爾普通攻擊後奧茲造成 2 點雷元素傷害並用掉 1 次', () => {
  const g = equipped('stellar-predator');
  assert.deepEqual(hits(use(g, 0)), [2]);                             // 沒有奧茲
  use(g, 1);                                                          // 夜巡影翼：召喚奧茲（2 次）
  const ev = use(g, 0);
  assert.deepEqual(hits(ev), [2, 2]);
  assert.equal(damages(ev)[1].element, 'electro');
  assert.equal(summon(g, '奧茲').usage, 1);
});

test('流火焦灼：每回合第 2 次使用逆焰之刃少花費 1 個骰子', () => {
  const g = equipped('flowing-flame');
  assert.equal(cost(g, 1), 3);
  use(g, 1);
  assert.equal(cost(g, 1), 2);
  use(g, 1);
  assert.equal(cost(g, 1), 3);
  nextRound(g);
  assert.equal(cost(g, 1), 3);
});

test('悉數討回：伺機而動生成的潛行可用次數 3，身上有潛行時物理傷害變火元素', () => {
  const g = equipped('paid-in-full');
  use(g, 1);
  assert.equal(status(g.host, '潛行').usage, 3);
  const ev = use(g, 0);
  assert.deepEqual(hits(ev), [3]);                                    // 突刺 2 + 潛行 1
  assert.equal(damages(ev)[0].element, 'pyro');
});

test('戰欲湧現：冰潮的渦旋為光降之劍多累積 1 層', () => {
  const g = equipped('wellspring-of-war-lust');
  full(g.host);
  use(g, 2);                                                          // 凝浪之光劍：召喚光降之劍
  use(g, 1);
  assert.equal(summon(g, '光降之劍').usage, 3);
  use(g, 0);                                                          // 普通攻擊只有原本的 2 層
  assert.equal(summon(g, '光降之劍').usage, 5);
});

test('血之灶火：生命值不多於 6 時火元素傷害 +1', () => {
  const g = equipped('sanguine-rouge');
  use(g, 1);                                                          // 蝶引來生：物理變火、火元素傷害 +1
  assert.deepEqual(hits(use(g, 0)), [3]);
  g.host.hp = 6;
  assert.deepEqual(hits(use(g, 0)), [4]);
});

test('冰螢寒光：使用技能後冰螢疊加超過上限就造成 2 點冰元素傷害', () => {
  const g = equipped('cicins-cold-glare');
  assert.deepEqual(hits(use(g, 1)), [1]);                             // 召喚冰螢（2）
  assert.deepEqual(hits(use(g, 0)), [1]);                             // 3：沒有超過
  assert.equal(summon(g, '冰螢').usage, 3);
  assert.deepEqual(hits(use(g, 0)), [1, 2]);                          // 超過上限
  assert.deepEqual(hits(use(g, 1)), [1, 2]);                          // 3 + 2 > 3
});

test('汲能稜晶：入場時治療 3 點並附屬雷晶核心', () => {
  const g = equipped('absorbing-prism', { setup: g => { g.host.hp = 4; } });
  assert.equal(g.host.hp, 7);
  assert.ok(status(g.host, '雷晶核心'));
});

test('酌盈劑虛：燈中幽精對生命值不多於 6、沒有充能的角色治療 +1、充能 +1', () => {
  const g = equipped('discretionary-supplement');
  full(g.host);
  use(g, 2);                                                          // 召喚燈中幽精，充能歸零
  g.host.hp = 5;
  nextRound(g);
  assert.equal(g.host.hp, 8);
  assert.equal(g.host.energy, 2);
});

test('熔火鐵甲：入場時附著火元素；別的護盾被移除後多 2 層重甲蟹殼（每回合1次）', () => {
  const g = equipped('molten-mail');
  assert.deepEqual(g.host.aura, ['pyro']);
  const layers = () => status(g.host, '重甲蟹殼').usage;
  const before = layers();
  new E.Ctx(g, g.me).addCombat('結晶');
  use(g, 0);                                                          // 帝王甲冑移除結晶：2 層 + 天賦 2 層
  assert.equal(layers(), before + 4);
  new E.Ctx(g, g.me).addCombat('結晶');
  use(g, 0);
  assert.equal(layers(), before + 6);
});

test('妙道合真：赫耀多面體入場時、行動階段開始時獲得 1 個 4～6 點的骰子', () => {
  const g = equipped('the-wondrous-path-of-truth');
  full(g.host);
  let got = gained(use(g, 2));
  assert.equal(got.length, 1);
  assert.ok(got[0] >= 4 && got[0] <= 6);
  got = gained(nextRound(g));
  assert.equal(got.length, 1);
  assert.ok(got[0] >= 4 && got[0] <= 6);
});

test('冰雅刺劍：觸發血契掠影後敵方出戰角色的生命之契翻倍', () => {
  const g = equipped('rimeflow-rapier');
  const bond = () => (status(g.op.chars[0], '生命之契') || {}).usage || 0;
  use(g, 1);                                                          // 霜刃截擊 3：生命之契 1 → 2
  assert.equal(bond(), 2);
  use(g, 0);                                                          // 2 點沒有觸發
  assert.equal(bond(), 2);
  full(g.host);
  use(g, 2);                                                          // 掠襲之刺 5：+3 → 5 → 10
  assert.equal(bond(), 10);
});

test('異獸侵蝕：對方的黃金侵蝕最多疊加到 5 次，在出戰角色身上也生效', () => {
  const g = equipped('beastly-corrosion');
  const rot = () => status(g.op.chars[0], '黃金侵蝕').usage;
  use(g, 1);
  use(g, 1);
  assert.equal(rot(), 4);
  use(g, 1);
  assert.equal(rot(), 5);
  const ev = nextRound(g);
  assert.ok(hits(ev).includes(5), '出戰角色受到 5 點穿透傷害');
});

test('茉潔香跡：物理傷害變草元素；普通攻擊後等級最高的柔燈之匣立刻行動（每回合1次）', () => {
  const g = equipped('marcotte-sillage');
  use(g, 1);                                                          // 柔燈之匣 · 一階（3 次）
  let ev = use(g, 0);
  assert.deepEqual(hits(ev), [2, 1]);
  assert.equal(damages(ev)[0].element, 'dendro');
  assert.equal(summon(g, '柔燈之匣 · 一階').usage, 2);
  ev = use(g, 0);
  assert.deepEqual(hits(ev), [2]);
});

test('「沃陸之邦」的訓教：力的三原理生成的動能標示可用次數 3', () => {
  const g = equipped('teachings-of-the-collective-of-plenty');
  full(g.host);
  use(g, 2);
  assert.equal(combat(g, '動能標示').usage, 3);
});

test('溫敷戰術包紮：入場時治療受傷最多的角色 1 點；擴散後治療 1 點（每回合2次）', () => {
  const g = equipped('tactical-warm-compress-bandaging', { setup: g => { g.me.chars[1].hp = 5; } });
  const hurt = g.me.chars[1];
  assert.equal(hurt.hp, 6);
  for (const want of [7, 8, 8]) {
    g.op.chars[0].aura = ['cryo'];
    use(g, 0);                                                        // 祛風妙儀：風元素 1 點，擴散
    assert.equal(hurt.hp, want);
  }
});

test('匯流：入場時附屬元素生命 · 水（附著水元素、免疫水元素傷害）；宣布回合結束後受到 2 點穿透傷害並召喚半幻人', () => {
  const g = equipped('flow-convergence');
  assert.ok(status(g.host, '元素生命 · 水'));
  assert.deepEqual(g.host.aura, ['hydro']);
  const hp = g.host.hp;
  new E.Ctx(g, g.op).damage(2, 'hydro', g.host);
  assert.equal(g.host.hp, hp);
  new E.Ctx(g, g.op).damage(1, 'pyro', g.host);                       // 蒸發之後再附著回水元素
  assert.deepEqual(g.host.aura, ['hydro']);
  const before = g.host.hp;
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'end' }));
  E.takeEvents(g);
  assert.equal(g.host.hp, before - 2);
  assert.equal(g.me.summons.filter(e => e.name === '半幻人').length, 1);
});

test('通明庇佑：下落攻擊傷害 +1；元素戰技時治療自己 2 點（每回合1次）', () => {
  const g = equipped('bringer-of-blessing');
  g.me.flags.plunge = true;
  assert.deepEqual(hits(use(g, 0)), [3]);
  assert.deepEqual(hits(use(g, 0)), [2]);
  g.host.hp = 5;
  use(g, 1);
  assert.equal(g.host.hp, 7);
});

test('重力場域：我方下落攻擊傷害 +1（每回合2次）；任一方宣布回合結束後切換到下一名角色', () => {
  const g = equipped('gravity-field');
  for (const want of [3, 3, 2]) {
    g.me.flags.plunge = true;
    assert.deepEqual(hits(use(g, 0)), [want]);
  }
  g.turn = 1;
  assert.ok(E.act(g, 1, { type: 'end' }));
  assert.equal(g.op.active, 1);
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'end' }));
  assert.equal(g.me.active, 1);
});

test('紅土之逆：純淨之理後我方接下來 4 次傷害 +1；晦暗之理和晦暗之拒傷害 +2', () => {
  const g = equipped('adamahs-redemption');
  full(g.host);
  assert.deepEqual(hits(use(g, 2)), [2]);                             // 純淨之理 1 + 1（剩 3 次）
  assert.deepEqual(hits(use(g, 0)), [3, 2]);                          // 輝翼斬 2 + 1、純淨之證 1 + 1（剩 1 次）
  assert.deepEqual(hits(use(g, 0)), [3, 1]);                          // 最後 1 次
  assert.equal(g.talent.vars.n, 0);
  full(g.host);                                                       // 普通攻擊後是晦暗之理
  assert.deepEqual(hits(use(g, 3)), [5, 1]);                          // 晦暗之理 3 + 2、純淨之證 1
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'end' }));
  assert.deepEqual(hits(E.takeEvents(g)), [5]);                       // 晦暗之拒 3 + 2
});

test('詭譎惡浪：無相之水造成傷害後治療受傷最多的魔物 1 點（每回合3次）', () => {
  const g = equipped('treacherous-torrent');
  g.host.hp = 5;
  for (const want of [6, 7, 8, 8]) {
    use(g, 0);
    assert.equal(g.host.hp, want);
  }
});

test('宵世幻奏：入場時召喚奧茲；奧茲在場時雷元素相關反應傷害 +1（每回合3次）', () => {
  const g = equipped('phantasmal-nocturne');
  assert.ok(summon(g, '奧茲'));
  for (const want of [3, 3, 3, 2]) {
    g.op.chars[0].aura = ['hydro'];
    assert.deepEqual(hits(use(g, 1)).slice(0, 1), [want]);            // 夜巡影翼 1 + 感電 1（+1）
  }
});

console.log(`\n${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
