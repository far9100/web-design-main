// 事件骰子的裝備貼紙（js/tcg/engine.js 的 defineEquip、js/tcg/equip/*.js）：機制和每一張的煙霧測試
//   node tests/equip-test.mjs            全部
//   node tests/equip-test.mjs smoke      只跑每一張裝備的煙霧測試（裝上之後打一整局，不能出錯）
import assert from 'node:assert/strict';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => 'invokation/' + name;
const ALL = id => Array(6).fill(id);                      // 六面都是這張

/* 開一局（雙方出戰第 0 位）；ownDice／oppDice 是兩顆事件骰子各六面的貼紙；g.calls() 是亂數用了幾次 */
function game({ own = ['kaeya', 'diluc', 'fischl'], opp = ['ganyu', 'xiangling', 'mona'], ownDice = [], oppDice = [], seed = 7, first = 0 } = {}) {
  let calls = 0;
  const base = seeded(seed);
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [], eventDice: ownDice }, { name: '對方', chars: opp.map(P), deck: [], eventDice: oppDice }],
    first, rand: () => { calls++; return base(); },
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, { type: 'active', to: 0 });
  E.takeEvents(g);
  g.calls = () => calls;
  return g;
}

/* 兩邊都是 AI 打一整局（和 rules-test.mjs 的 playMatch 一樣，事件骰子貼的是這裡給的） */
function playEquipMatch(own, opp, ownDice, oppDice, seed, maxRounds = 15) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [], eventDice: ownDice }, { name: '對方', chars: opp.map(P), deck: [], eventDice: oppDice }],
    first: 0, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, E.aiAction(g, who));
  g.equipped = 0;                                         // 裝上了幾次（'equip' 事件）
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

const mode = process.argv[2] || 'all';

if (mode === 'all') {
  test('沒有事件骰子：擲骰階段只擲 8 顆普通骰子；兩顆空白的事件骰子也照擲（各用一次亂數），沒有東西可撕', () => {
    const g = game();
    E.rollPhase(g);
    for (const p of g.players) {
      assert.equal(p.dice.length, 8);
      assert.equal(p.equipQueue.length, 0);
    }
    assert.equal(g.calls(), 16);
    const g2 = game({ ownDice: [ALL(null), ALL(null)] });
    E.rollPhase(g2);
    assert.equal(g2.calls(), 18);
    assert.equal(g2.players[0].equipQueue.length, 0);
  });

  test('六面都貼同一張：初擲一定撕下來、只撕那一面；重擲落在還有貼紙的面才再撕', () => {
    const g = game({ ownDice: [ALL('skyward-blade')] });
    E.rollPhase(g);
    const p = g.players[0];
    const die = p.eventDice[0];
    assert.equal(p.equipQueue.length, 1);
    assert.deepEqual(p.equipQueue[0], { id: 'skyward-blade', die: 0, face: die.face });
    assert.equal(die.faces.filter(Boolean).length, 5);
    assert.equal(die.faces[die.face], null);
    assert.equal(p.dice.length, 8);                    // 事件骰子不算在骰子裡
    for (let k = 0; k < 6; k++) {                      // 重擲好幾次：只有落在還有貼紙的面才撕
      const before = [...die.faces];
      const queued = p.equipQueue.length;
      E.rerollEventDice(g, 0, [0]);
      assert.equal(p.equipQueue.length, queued + (before[die.face] ? 1 : 0));
      assert.equal(die.faces[die.face], null);
    }
  });

  test('重擲普通骰子：照舊只換點數（每顆一次亂數），不會撕貼紙', () => {
    const g = game({ ownDice: [ALL('skyward-blade'), ALL('magic-guide')] });
    E.rollPhase(g);
    const p = g.players[0];
    const queued = p.equipQueue.length;
    const calls = g.calls();
    E.reroll(g, 0, [p.dice[0], p.dice[1]]);
    assert.equal(g.calls(), calls + 2);
    assert.equal(p.dice.length, 8);
    assert.equal(p.equipQueue.length, queued);
  });

  test('可以裝的角色：武器種類（含英文寫的杜林）、聖遺物誰都可以、被擊倒的不行', () => {
    const g = game({ own: ['kaeya', 'durin', 'fischl'] });
    assert.deepEqual(E.equipTargets(g, 0, 'skyward-blade'), [0, 1]);
    assert.deepEqual(E.equipTargets(g, 0, 'gamblers-earrings'), [0, 1, 2]);
    assert.deepEqual(E.equipTargets(g, 0, 'magic-guide'), []);
    g.players[0].chars[1].alive = false;
    assert.deepEqual(E.equipTargets(g, 0, 'skyward-blade'), [0]);
  });

  test('沒人能裝就作廢；只有一位就裝給他；同一格換掉舊的', () => {
    const g = game({ own: ['kaeya', 'diluc', 'fischl'], ownDice: [ALL('magic-guide'), ALL('skyward-blade')] });
    E.rollPhase(g);
    const p = g.players[0];
    assert.deepEqual(p.equipQueue.map(x => x.id), ['magic-guide', 'skyward-blade']);   // 第一顆先
    p.equipQueue.push({ id: 'sacrificial-sword', die: 1, face: 0 });   // 第三張：重擲又擲到的
    E.takeEvents(g);
    assert.equal(E.resolveEquip(g, 0, 2), null);                         // 魔導緒論：沒有法器角色
    assert.ok(E.takeEvents(g).some(e => e.t === 'equipWasted'));
    E.resolveEquip(g, 0, 2);                                             // 天空之刃：只有凱亞能裝（指定別人也裝給凱亞）
    assert.deepEqual(p.chars[0].equips.map(e => e.name), ['天空之刃']);
    E.resolveEquip(g, 0, 0);                                             // 祭禮劍：換掉天空之刃
    assert.deepEqual(p.chars[0].equips.map(e => e.name), ['祭禮劍']);
  });

  test('入場時的效果在進入行動階段才生效；還沒選的照預設裝上；同一張再裝會重新入場', () => {
    const g = game({ own: ['xiangling', 'zhongli', 'ganyu'], ownDice: [ALL('lithic-spear'), ALL('lithic-spear')] });
    E.rollPhase(g);
    const p = g.players[0];
    assert.equal(p.equipQueue.length, 2);
    E.resolveEquip(g, 0, 0);                                             // 第一把給香菱
    const shield = () => p.chars[0].statuses.find(e => e.name === '千岩長槍的護盾');
    assert.equal(shield(), undefined);                                   // 擲骰階段：還沒有護盾
    E.startActionPhase(g);                                               // 第二把照預設：沒有武器的鍾離
    assert.deepEqual(p.chars.map(ch => ch.equips.map(e => e.name).join()), ['千岩長槍', '千岩長槍', '']);
    assert.equal(shield().usage, 3);                                     // 香菱、鍾離、甘雨都是璃月
    assert.equal(p.equipQueue.length, 0);
    const g2 = game({ own: ['xiangling', 'zhongli', 'ganyu'], ownDice: [ALL('lithic-spear'), ALL('lithic-spear')] });
    E.rollPhase(g2);
    E.resolveEquip(g2, 0, 0);
    E.resolveEquip(g2, 0, 0);                                            // 同一張再裝在同一位：換掉重裝
    E.startActionPhase(g2);
    assert.equal(g2.players[0].chars[0].equips.length, 1);
    assert.equal(E.takeEvents(g2).filter(e => e.t === 'equipEnter').length, 1);   // 先裝的那一把已經拿掉，只入場一次
  });

  test('天空之刃：傷害 +1，每回合第一次普通攻擊再 +1', () => {
    const g = game({ own: ['kaeya', 'diluc', 'fischl'], opp: ['ganyu', 'xiangling', 'mona'], ownDice: [ALL('skyward-blade')] });
    E.rollPhase(g);
    E.resolveEquip(g, 0, 0);
    E.startActionPhase(g);
    E.takeEvents(g);
    g.players[0].dice = Array(16).fill(6);
    g.turn = 0;
    const hit = () => E.takeEvents(g).filter(e => e.t === 'damage' && e.who === 1).map(e => e.value);
    assert.ok(E.act(g, 0, { type: 'skill', skill: 0 }));
    assert.deepEqual(hit(), [4]);                                       // 2 + 1 + 1
    g.turn = 0;
    assert.ok(E.act(g, 0, { type: 'skill', skill: 0 }));
    assert.deepEqual(hit(), [3]);                                       // 這回合第二次：2 + 1
  });

  test('祭禮劍：元素戰技後獲得 1 個 4～6 點的骰子（每回合1次）', () => {
    const g = game({ own: ['kaeya', 'diluc', 'fischl'], ownDice: [ALL('sacrificial-sword')] });
    E.rollPhase(g);
    E.resolveEquip(g, 0, 0);
    E.startActionPhase(g);
    E.takeEvents(g);
    g.players[0].dice = Array(12).fill(6);
    g.turn = 0;
    assert.ok(E.act(g, 0, { type: 'skill', skill: 1 }));
    const gained = E.takeEvents(g).filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
    assert.equal(gained.length, 1);
    assert.ok(gained[0] >= 4 && gained[0] <= 6);
    g.turn = 0;
    assert.ok(E.act(g, 0, { type: 'skill', skill: 1 }));
    assert.equal(E.takeEvents(g).filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).length, 0);
  });

  test('冰風迷途的勇士：冰元素角色技能少 1 個骰子（點數門檻也降，每回合1次）；之後的擲骰階段有 2 顆一定是 6 點', () => {
    const g = game({ own: ['kaeya', 'diluc', 'fischl'], ownDice: [ALL('blizzard-strayer')] });
    E.rollPhase(g);
    E.resolveEquip(g, 0, 0);
    E.startActionPhase(g);
    E.takeEvents(g);
    const p = g.players[0];
    const skill = p.chars[0].def.skills.findIndex(s => s.type === 'skill');
    const q = E.skillQuery(g, p, p.chars[0], p.chars[0].def.skills[skill]);
    assert.equal(q.dice, 2);                                             // 凱亞的元素戰技 [冰 3] → 2 顆
    assert.equal(q.match, 2);
    p.dice = [4, 4, 1];
    g.turn = 0;
    assert.ok(E.act(g, 0, { type: 'skill', skill, pay: [4, 4] }));       // 2 顆、點數 8 就夠（原本要 12）
    const again = E.skillQuery(g, p, p.chars[0], p.chars[0].def.skills[skill]);
    assert.equal(again.dice, 3);                                         // 這回合用過了
    const calls = g.calls();
    E.rollPhase(g);
    assert.ok(p.dice.filter(v => v === 6).length >= 2);
    assert.equal(g.calls() - calls, 6 + 1 + 8);                          // 我方只擲 6 顆普通骰子、1 顆事件骰子，對方 8 顆
  });

  test('賭徒的耳環：出戰時擊倒敵方角色，獲得 2 個 6 點的骰子', () => {
    const g = game({ own: ['diluc', 'kaeya', 'fischl'], ownDice: [ALL('gamblers-earrings')] });
    E.rollPhase(g);
    E.resolveEquip(g, 0, 0);
    E.startActionPhase(g);
    E.takeEvents(g);
    g.players[1].chars[0].hp = 1;
    g.players[0].dice = Array(8).fill(6);
    g.turn = 0;
    assert.ok(E.act(g, 0, { type: 'skill', skill: 0 }));
    const gained = E.takeEvents(g).filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
    assert.deepEqual(gained, [6, 6]);
  });

  test('牌組驗證：上限（兩顆合計）、天賦的角色、武器種類；以前的事件貼紙變空白', () => {
    const chars = [P('kaeya'), P('diluc'), P('fischl')];
    assert.equal(E.eventDiceProblem([ALL('skyward-blade')], chars), '「天空之刃」最多只能貼2面');
    assert.equal(E.eventDiceProblem([['skyward-blade'], ['skyward-blade']], chars), '');
    assert.equal(E.eventDiceProblem([['magic-guide']], chars), '牌組中包含無法出戰的卡牌');
    assert.equal(E.equipProblem('magic-guide', chars), '牌組裡沒有能裝備「法器」的角色');
    assert.equal(E.equipProblem('gamblers-earrings', chars), '');
    assert.deepEqual(E.copyEventDice([['magic-guide', 'nope', 'supply']])[0], ['magic-guide', null, null, null, null, null]);
    assert.equal(E.copyEventDice([]).length, 2);
  });

  test('天賦（測試用）：只裝在那位角色身上，那位角色被擊倒就作廢', () => {
    if (!E.EQUIPS['test-talent']) E.defineEquip('test-talent', { kind: 'talent', character: P('diluc'), name: '測試天賦', text: '測試用', entity: {} });
    assert.equal(E.EQUIPS['test-talent'].max, 1);
    const g = game({ own: ['kaeya', 'diluc', 'fischl'], ownDice: [ALL('test-talent'), ALL('test-talent')] });
    assert.deepEqual(E.equipTargets(g, 0, 'test-talent'), [1]);
    E.rollPhase(g);
    E.resolveEquip(g, 0, 0);
    assert.deepEqual(g.players[0].chars[1].equips.map(e => e.name), ['測試天賦']);
    g.players[0].chars[1].alive = false;
    assert.equal(E.resolveEquip(g, 0, 1), null);
    assert.equal(E.equipProblem('test-talent', [P('kaeya')]), '牌組裡沒有迪盧克');
    delete E.EQUIPS['test-talent'];
    delete E.SHARED['測試天賦'];
  });
}

/* 每一張裝備：雙方兩顆事件骰子的每一面都是這張（第一回合就會擲到），AI 打兩局不能出錯 */
if (mode === 'all' || mode === 'smoke') {
  const lineups = {
    單手劍: ['kaeya', 'bennett', 'xingqiu'], 雙手劍: ['diluc', 'noelle', 'razor'], 長柄武器: ['xiangling', 'zhongli', 'xiao'],
    弓: ['ganyu', 'fischl', 'venti'], 法器: ['mona', 'nahida', 'ningguang'], '': ['ganyu', 'xiangling', 'mona'],
  };
  for (const def of Object.values(E.EQUIPS)) {
    if (def.pending) continue;                            // 還沒寫效果的（js/tcg/equip/catalog.js 先登記的）不用測
    test(`煙霧測試：${def.name}（${def.id}）`, () => {
      /* 天賦：那位角色要在隊伍裡才裝得上（另外兩位是班尼特、菲謝爾，撞到就換別人） */
      const own = def.kind === 'talent'
        ? [def.character.replace('invokation/', ''), ...['bennett', 'fischl', 'xingqiu'].filter(x => `invokation/${x}` !== def.character)].slice(0, 3)
        : lineups[def.weapon || ''];
      const dice = [ALL(def.id), ALL(def.id)];
      for (const seed of [11, 12]) {
        const g = playEquipMatch(own, lineups[''], dice, dice, seed);
        assert.ok(g.winner != null || g.round >= 15);
        assert.ok(g.equipped > 0, '一次都沒有裝上');
      }
    });
  }
}

console.log(`\n${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
