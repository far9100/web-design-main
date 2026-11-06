// 骰子的裝備貼紙——天賦第 4 組（js/tcg/equip/talents-4.js）的效果：每一張都實際打一次
//   node tests/equip-talents-4-test.mjs
import assert from 'node:assert/strict';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => 'invokation/' + name;
const ALL = id => Array(6).fill(id);

/* 這一組寫好的天賦（id、名稱、角色） */
const DONE = [
  ['wishes-unnumbered', '萬千的願望', 'raiden-shogun'],
  ['awakening', '覺醒', 'razor'],
  ['surge-of-lightning', '蒼雷奔湧', 'razor'],
  ['streaming-surge', '百川奔流', 'rhodeia-of-loch'],
  ['tamakushi-casket', '匣中玉櫛', 'sangonomiya-kokomi'],
  ['pylon-of-the-sojourning-sun-temple', '巡日塔門書', 'sethos'],
  ['mystical-abandon', '忘玄', 'shenhe'],
  ['curious-casefiles', '奇想天開捕物帳', 'shikanoin-heizou'],
  ['stonehide-reforged', '重鑄：岩盔', 'stonehide-lawachurl'],
  ['chaotic-entropy', '混元熵增論', 'sucrose'],
  ['sevenfold-transmutation', '七循之理', 'sucrose'],
  ['abyssal-mayhem-hydrospout', '深淵之災·凝水盛放', 'tartaglia'],
  ['a-subordinates-skills', '僚佐的才巧', 'thoma'],
  ['keen-sight', '眼識殊明', 'tighnari'],
  ['a-hero-of-justices-triumph', '正義英雄的凱旋', 'varesa'],
  ['embrace-of-winds', '緒風之擁', 'venti'],
  ['temporal-winds-eulogy', '頌時風若', 'venti'],
  ['terror-for-the-evildoers', '予行惡者以懲懼', 'wriothesley'],
  ['crossfire', '交叉火力', 'xiangling'],
  ['conqueror-of-evil-guardian-yaksha', '降魔·護法夜叉', 'xiao'],
  ['the-scent-remained', '重簾留香', 'xingqiu'],
  ['the-shrines-sacred-shade', '神籬之御蔭', 'yae-miko'],
  ['right-of-final-interpretation', '最終解釋權', 'yanfei'],
  ['beneficent', '慈惠仁心', 'yaoyao'],
  ['naganohara-meteor-swarm', '長野原龍勢流星群', 'yoimiya'],
  ['dominance-of-earth', '炊金饌玉', 'zhongli'],
];
/* 不做的（整張只剩抽牌、手牌）：還是 catalog.js 登記的 pending */
const SKIPPED = ['grieving-echo', 'skiving-new-and-improved', 'divine-retribution'];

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

/* 天賦 id 裝在我方第 0 位（天賦的角色，後面兩位是 others），進入行動階段（入場時的效果發動）；對方生命值加大。
   g.host 是所附屬的角色、g.talent 是那張天賦 */
function equipped(id, { others = ['kaeya', 'diluc'], oppHp = 30 } = {}) {
  const g = game({ own: [E.EQUIPS[id].character.split('/')[1], ...others] });
  for (const ch of g.players[1].chars) ch.hp = ch.maxHp = oppHp;
  E.rollPhase(g);
  g.players[0].equipQueue.push({ id, die: 0, face: 0 });
  E.resolveEquip(g, 0, 0);
  E.startActionPhase(g);
  g.enter = E.takeEvents(g);
  g.me = g.players[0];
  g.op = g.players[1];
  g.host = g.me.chars[0];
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
  assert.equal(g.phase, 'roundOver');
  E.rollPhase(g);
  E.startActionPhase(g);
  return E.takeEvents(g);
}
const hits = (events, who = 1, idx = 0) => events.filter(e => e.t === 'damage' && e.who === who && e.idx === idx).map(e => e.value);
const elements = (events, who = 1, idx = 0) => events.filter(e => e.t === 'damage' && e.who === who && e.idx === idx).map(e => e.element);
const spent = events => events.filter(e => e.t === 'dice' && e.op === 'spend' && e.who === 0).flatMap(e => e.values);
const cost = (g, k, ch = g.host, charged = false) => E.skillQuery(g, ch.owner, ch, ch.def.skills[k], charged).dice;
const ctx = (g, ch = g.host) => new E.Ctx(g, ch.owner, ch);
const hurt = (g, ch, n = 1) => new E.Ctx(g, g.players[1 - ch.owner.who]).damage(n, 'physical', ch);
const full = ch => { ch.energy = ch.maxEnergy; };
const named = (list, name) => list.find(e => e.name === name);
const label = g => E.viewOf(g).players[0].chars[g.host.index].equips.find(e => e.uid === g.talent.uid).label;

test('第 4 組的天賦都寫了效果：kind talent、名稱和角色對得上、不是 pending；不做的還是 pending', () => {
  for (const [id, name, folder] of DONE) {
    const def = E.EQUIPS[id];
    assert.ok(def && !def.pending, `${id} 沒有寫`);
    assert.deepEqual([def.kind, def.name, def.character], ['talent', name, P(folder)], id);
    assert.ok(def.text && !/才能加入牌組|You must have|裝備此牌後，立刻使用/.test(def.text), id);
  }
  for (const id of SKIPPED) assert.ok(E.EQUIPS[id] && E.EQUIPS[id].pending, `${id} 不做`);
});

test('萬千的願望：奧義·夢想真說每消耗 1 點願力，傷害再 +1', () => {
  const g = equipped('wishes-unnumbered');
  const wheel = named(g.host.statuses, '諸願百眼之輪');
  wheel.vars.wish = 2;
  full(g.host);
  assert.deepEqual(hits(use(g, 2)), [3 + 2 + 2]);
  assert.equal(wheel.vars.wish, 0);
  full(g.host);
  assert.deepEqual(hits(use(g, 2)), [3]);                        // 沒有願力：不加
});

test('覺醒：利爪與蒼雷後一個雷元素角色 +1 充能（出戰角色優先，滿了給別人；每回合1次）', () => {
  const g = equipped('awakening', { others: ['fischl', 'kaeya'] });
  use(g, 1);
  assert.equal(g.host.energy, 2);                                // 技能 1 + 覺醒 1
  g.host.energy = 0;
  use(g, 1);
  assert.equal(g.host.energy, 1);                                // 這回合用過了
  nextRound(g);
  g.host.energy = 1;
  use(g, 1);                                                     // 技能後雷澤滿了：給菲謝爾
  assert.equal(g.host.energy, 2);
  assert.equal(g.me.chars[1].energy, 1);
});

test('蒼雷奔湧：入場時附屬持續 1 回合的雷狼；雷狼的傷害 +1', () => {
  const g = equipped('surge-of-lightning');
  const wolf = named(g.host.statuses, '雷狼');
  assert.ok(wolf);
  assert.equal(wolf.duration, 1);
  assert.deepEqual(hits(use(g, 0)), [2, 3]);                     // 鋼脊 2、雷狼 2+1
  nextRound(g);
  assert.ok(!named(g.host.statuses, '雷狼'));
});

test('百川奔流：潮湧與激流後，我方所有召喚物可用次數 +1', () => {
  const g = equipped('streaming-surge');
  ctx(g).summon('純水幻形 · 花鼠');
  ctx(g).summon('純水幻形 · 飛鳶');
  full(g.host);
  assert.deepEqual(hits(use(g, 3)), [6]);                         // 4 + 2 個召喚物
  assert.deepEqual(g.me.summons.map(s => s.usage), [3, 4]);
});

test('匣中玉櫛：海人化羽召喚 1 次的化海月（已在場就 +1）；儀來羽衣在時化海月傷害 +1', () => {
  const g = equipped('tamakushi-casket');
  full(g.host);
  use(g, 2);
  assert.equal(named(g.me.summons, '化海月').usage, 1);
  full(g.host);
  use(g, 2);
  assert.equal(named(g.me.summons, '化海月').usage, 2);
  assert.deepEqual(hits(nextRound(g)), [2]);                      // 結束階段 1 + 1
});

test('巡日塔門書：入場時 +1 充能；黑鳶的密喻失去充能後再 +1（每回合1次）', () => {
  const g = equipped('pylon-of-the-sojourning-sun-temple');
  assert.equal(g.host.energy, 1);
  use(g, 0);
  assert.equal(g.host.energy, 1);                                // 失去 1，再獲得 1
  use(g, 0);
  assert.equal(g.host.energy, 0);
});

test('忘玄：冰翎被我方普通攻擊觸發時不消耗可用次數（每回合1次）', () => {
  const g = equipped('mystical-abandon', { others: ['wriothesley', 'kaeya'] });
  use(g, 1);                                                     // 仰靈威召將役咒：冰翎 2 次
  const feather = named(g.me.combat, '冰翎');
  assert.equal(feather.usage, 2);
  switchTo(g, 1);
  assert.deepEqual(hits(use(g, 0)), [2]);                        // 萊歐斯利普通攻擊 1 冰 + 1
  assert.equal(feather.usage, 2);
  assert.deepEqual(hits(use(g, 0)), [2]);
  assert.equal(feather.usage, 1);
});

test('奇想天開捕物帳：變格增加的傷害再 +1', () => {
  const g = equipped('curious-casefiles');
  const skill = g.host.def.skills.find(s => s.name === '勠心拳 · 蓄力');
  const c = E.skillCtx(g, g.host, skill);
  assert.equal(c.damage(4, 'anemo', g.op.chars[0], { tags: { boost: true } }).value, 6);
  assert.equal(c.damage(4, 'anemo', g.op.chars[1], { tags: { boost: false } }).value, 4);
});

test('重鑄：岩盔：擊倒敵方角色後重新附屬岩盔和堅岩之力', () => {
  const g = equipped('stonehide-reforged');
  E.removeEntity(g, named(g.host.statuses, '岩盔'));
  assert.deepEqual(g.host.statuses.map(e => e.name), []);         // 堅岩之力跟著移除
  g.op.chars[0].hp = 2;
  use(g, 0);
  assert.equal(g.op.chars[0].alive, false);
  assert.deepEqual(g.host.statuses.map(e => e.name).sort(), ['堅岩之力', '岩盔'].sort());
  assert.equal(named(g.host.statuses, '岩盔').usage, 3);
});

test('混元熵增論：大型風靈轉換元素後，我方造成的那種元素傷害 +1', () => {
  const g = equipped('chaotic-entropy', { others: ['xiangling', 'kaeya'] });
  const spirit = ctx(g).summon('大型風靈');
  const xl = g.me.chars[1];
  const c = E.skillCtx(g, xl, xl.def.skills[0]);
  assert.equal(c.damage(2, 'pyro', g.op.chars[1]).value, 2);      // 還沒轉換
  spirit.vars.element = 'pyro';
  assert.equal(c.damage(2, 'pyro', g.op.chars[2]).value, 3);
  assert.equal(c.damage(2, 'physical', g.op.chars[2]).value, 2);
});

test('七循之理：入場時召喚大型風靈；在場時我方裝備有天賦的角色傷害 +1', () => {
  const g = equipped('sevenfold-transmutation');
  assert.ok(named(g.me.summons, '大型風靈'));
  assert.deepEqual(hits(use(g, 0)), [2]);                        // 砂糖普通攻擊 1 + 1
  switchTo(g, 1);
  assert.deepEqual(hits(use(g, 0)), [2]);                        // 凱亞沒有天賦：2
  E.removeEntity(g, named(g.me.summons, '大型風靈'));
  switchTo(g, 0);
  assert.deepEqual(hits(use(g, 0)), [1]);
});

test('深淵之災·凝水盛放：結束階段敵方出戰角色附屬斷流就受到 1 點穿透傷害', () => {
  const g = equipped('abyssal-mayhem-hydrospout');
  assert.deepEqual(hits(nextRound(g)), []);
  ctx(g).addStatus('斷流', g.op.chars[0]);
  const ev = nextRound(g).filter(e => e.t === 'damage' && e.who === 1 && e.idx === 0);
  assert.deepEqual(ev.map(e => [e.value, e.piercing]), [[1, true]]);
});

test('僚佐的才巧：熾火大鎧初始可用次數 +1', () => {
  const g = equipped('a-subordinates-skills');
  full(g.host);
  use(g, 2);
  assert.equal(named(g.me.combat, '熾火大鎧').usage, 3);
});

test('眼識殊明：附屬通塞識時重擊少花費 1 個骰子', () => {
  const g = equipped('keen-sight');
  assert.equal(cost(g, 0, g.host, true), 3);
  ctx(g).addStatus('通塞識');
  assert.equal(cost(g, 0, g.host, true), 2);
  assert.equal(cost(g, 0, g.host, false), 3);
  assert.equal(spent(use(g, 0)).length, 2);                      // 6 點的骰子湊得出重擊
});

test('正義英雄的凱旋：元素爆發 +1；觸發連勢，三重騰躍！後 +1 充能', () => {
  const g = equipped('a-hero-of-justices-triumph');
  full(g.host);
  assert.deepEqual(hits(use(g, 2)), [4]);
  ctx(g).enterNightsoul(2);
  use(g, 0);
  assert.ok(named(g.host.statuses, '極限驅動'));
  assert.equal(g.host.energy, 2);                                // 普通攻擊 1 + 天賦 1
});

test('緒風之擁：風域觸發後，本回合我方下次普通攻擊少花費 1 個骰子', () => {
  const g = equipped('embrace-of-winds');
  use(g, 1);                                                     // 高天之歌：風域
  const kaeya = g.me.chars[1];
  assert.equal(cost(g, 0, kaeya), 3);
  assert.deepEqual(spent(switchTo(g, 1)), []);                   // 切換角色免費
  assert.equal(label(g), '生效中');
  assert.equal(cost(g, 0, kaeya), 2);
  assert.equal(spent(use(g, 0)).length, 2);
  assert.equal(cost(g, 0, kaeya), 3);
  switchTo(g, 0);                                                // 風域第 2 次
  assert.equal(cost(g, 0), 2);
  nextRound(g);
  assert.equal(cost(g, 0), 3);                                   // 回合結束清掉
});

test('頌時風若：入場時召喚暴風之眼；本回合接下來 2 次普通攻擊變風元素、少花費 2 個骰子', () => {
  const g = equipped('temporal-winds-eulogy');
  assert.ok(named(g.me.summons, '暴風之眼'));
  assert.equal(cost(g, 0), 1);
  for (let k = 0; k < 2; k++) {
    const ev = use(g, 0);
    assert.deepEqual(elements(ev), ['anemo']);
    assert.equal(spent(ev).length, 1);
  }
  assert.equal(cost(g, 0), 3);
  assert.deepEqual(elements(use(g, 0)), ['physical']);
  full(g.host);
  use(g, 2);                                                     // 風神之詩：暴風之眼重新整理也算召喚
  assert.equal(cost(g, 0), 1);
  nextRound(g);
  assert.equal(cost(g, 0), 3);
});

test('予行惡者以懲懼：受到傷害或治療累積懲戒，滿 3 點時技能傷害 +1 並消耗 3 點', () => {
  const g = equipped('terror-for-the-evildoers');
  hurt(g, g.host);
  hurt(g, g.host);
  new E.Ctx(g, g.me).heal(1, g.host);
  assert.equal(label(g), '懲戒3');
  assert.deepEqual(hits(use(g, 0)), [2]);                        // 迅烈傾霜拳 1 + 1
  assert.equal(label(g), '懲戒0');
  assert.deepEqual(hits(use(g, 0)), [1]);
});

test('交叉火力：鍋巴出擊時自身也造成 1 點火元素傷害', () => {
  const g = equipped('crossfire');
  const ev = use(g, 1);
  assert.deepEqual(hits(ev), [1]);
  assert.deepEqual(elements(ev), ['pyro']);
  assert.ok(named(g.me.summons, '鍋巴'));
});

test('降魔·護法夜叉：附屬夜叉儺面期間風輪兩立少花費 1 個骰子（每附屬 1 次可觸發 2 次）', () => {
  const g = equipped('conqueror-of-evil-guardian-yaksha');
  assert.equal(cost(g, 1), 3);
  full(g.host);
  use(g, 2);
  assert.equal(cost(g, 1), 2);
  assert.equal(spent(use(g, 1)).length, 2);
  assert.equal(spent(use(g, 1)).length, 2);
  assert.equal(cost(g, 1), 3);
  full(g.host);
  use(g, 2);                                                     // 重新附屬：再 2 次
  assert.equal(cost(g, 1), 2);
});

test('重簾留香：雨簾劍抵擋至少為 2 的傷害，初始可用次數 +1', () => {
  const g = equipped('the-scent-remained');
  use(g, 1);
  const curtain = named(g.me.combat, '雨簾劍');
  assert.equal(curtain.usage, 3);
  const hp = g.host.hp;
  hurt(g, g.host, 2);
  assert.equal(g.host.hp, hp - 1);
  assert.equal(curtain.usage, 2);
});

test('神籬之御蔭：天狐顯真消滅殺生櫻後，本回合下次殺生櫻少花費 2 個骰子', () => {
  const g = equipped('the-shrines-sacred-shade');
  use(g, 1);
  full(g.host);
  use(g, 2);
  assert.ok(!named(g.me.summons, '殺生櫻'));
  assert.equal(cost(g, 1), 1);
  assert.equal(spent(use(g, 1)).length, 1);
  assert.equal(cost(g, 1), 3);
  full(g.host);
  use(g, 2);                                                     // 再消滅一次
  nextRound(g);
  assert.equal(cost(g, 1), 3);                                   // 回合結束清掉
});

test('最終解釋權：重擊對生命值不多於 6 的敵人傷害 +1', () => {
  const g = equipped('right-of-final-interpretation');
  assert.deepEqual(hits(use(g, 0)), [1]);                        // 重擊，但生命值 30
  g.op.chars[0].hp = 6;
  assert.deepEqual(hits(use(g, 0)), [2]);
  assert.deepEqual(hits(use(g, 0, { dice: [4, 1, 1] })), [1]);    // 不是重擊
});

test('慈惠仁心：月桂·拋擲型只剩最後 1 次時傷害、治療各 +1', () => {
  const g = equipped('beneficent');
  use(g, 1);
  g.host.hp = 5;
  assert.deepEqual(hits(nextRound(g)), [1]);
  assert.equal(g.host.hp, 6);
  assert.deepEqual(hits(nextRound(g)), [2]);
  assert.equal(g.host.hp, 8);
});

test('長野原龍勢流星群：庭火焰硝初始 4 次，普通攻擊觸發後額外 1 點火元素傷害', () => {
  const g = equipped('naganohara-meteor-swarm');
  use(g, 1);
  const fire = named(g.host.statuses, '庭火焰硝');
  assert.equal(fire.usage, 4);
  const ev = use(g, 0);
  assert.deepEqual(hits(ev), [3, 1]);
  assert.deepEqual(elements(ev), ['pyro', 'pyro']);
  assert.equal(fire.usage, 3);
});

test('炊金饌玉：出戰角色在護盾保護下時，我方召喚物的岩元素傷害 +1', () => {
  const g = equipped('dominance-of-earth');
  ctx(g).summon('岩脊');
  const shield = ctx(g).addCombat('玉璋護盾');
  assert.deepEqual(hits(nextRound(g)), [2]);
  E.removeEntity(g, shield);
  assert.deepEqual(hits(nextRound(g)), [1]);
});

/* 煙霧測試：天賦的角色在我方第 0 位，兩顆事件骰子六面都是這張，AI 打兩局不能出錯 */
function playEquipMatch(own, opp, ownDice, seed, maxRounds = 15) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [], eventDice: ownDice }, { name: '對方', chars: opp.map(P), deck: [], eventDice: [] }],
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

test('煙霧測試：每一張裝在自己的角色身上打兩局', () => {
  for (const [id, , folder] of DONE) {
    for (const seed of [11, 12]) {
      const g = playEquipMatch([folder, 'kaeya', 'diluc'], ['ganyu', 'xiangling', 'mona'], [ALL(id), ALL(id)], seed);
      assert.ok(g.winner != null || g.round >= 15, id);
      assert.ok(g.equipped > 0, `${id} 一次都沒有裝上`);
    }
  }
});

console.log(`\n${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
