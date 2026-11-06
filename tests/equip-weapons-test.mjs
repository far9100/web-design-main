// 骰子的裝備貼紙——武器（js/tcg/equip/weapons.js）的效果：每一張有條件、會累積、會減費的都實際打一次
//   node tests/equip-weapons-test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { E, seeded } from './rules-test.mjs';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('✓ ' + name); } catch (error) { failed++; console.error('✗ ' + name + '\n' + error.stack); }
}
const P = name => 'invokation/' + name;
const LINEUP = {
  單手劍: ['kaeya', 'bennett', 'xingqiu'], 雙手劍: ['diluc', 'noelle', 'razor'], 長柄武器: ['xiangling', 'zhongli', 'xiao'],
  弓: ['ganyu', 'fischl', 'venti'], 法器: ['mona', 'nahida', 'ningguang'],
};

/* 開一局（雙方出戰第 0 位，和 tests/equip-test.mjs 的 game() 一樣；骰子上沒有貼紙） */
function game({ own = ['kaeya', 'diluc', 'fischl'], opp = ['ganyu', 'xiangling', 'mona'], seed = 7, first = 0 } = {}) {
  const g = E.createGame({
    players: [{ name: '我方', chars: own.map(P), deck: [] }, { name: '對方', chars: opp.map(P), deck: [] }],
    first, rand: seeded(seed),
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, { type: 'active', to: 0 });
  E.takeEvents(g);
  return g;
}

/* 第一回合的擲骰階段直接把 id 放進我方撕下來的裝備（不管是哪一顆骰子撕的），裝在第 idx 位，進入行動階段（入場時的效果發動）。
   骰子上沒有貼紙，之後的擲骰階段不會再裝上（重新裝上會把累積的東西歸零）；對方角色的生命值加大（打不倒，數字好算）。
   g.host 是所附屬的角色、g.weapon 是那件武器 */
function equipped(id, { own = LINEUP[E.EQUIPS[id].weapon], idx = 0, oppHp = 30 } = {}) {
  const g = game({ own });
  for (const ch of g.players[1].chars) ch.hp = ch.maxHp = oppHp;
  E.rollPhase(g);
  g.players[0].equipQueue.push({ id, die: 0, face: 0 });
  E.resolveEquip(g, 0, idx);
  E.startActionPhase(g);
  E.takeEvents(g);
  g.me = g.players[0];
  g.op = g.players[1];
  g.host = g.me.chars[idx];
  g.weapon = g.host.equips.find(e => e.def.equipId === id);
  assert.ok(g.weapon, `${id} 沒有裝上`);
  return g;
}

/* who 那一方的出戰角色用第 k 個技能（骰子先換成 dice；pay 是指定付哪幾顆）；回傳這次的事件 */
function use(g, k, { who = 0, dice = Array(8).fill(6), pay } = {}) {
  g.players[who].dice = [...dice];
  g.turn = who;
  assert.ok(E.act(g, who, Object.assign({ type: 'skill', skill: k }, pay ? { pay } : {})), `不能用第 ${k} 個技能`);
  return E.takeEvents(g);
}
function switchTo(g, to) {
  g.me.dice = [6, 6];
  g.turn = 0;
  assert.ok(E.act(g, 0, { type: 'switch', to }));
  E.takeEvents(g);
}
/* 雙方宣布回合結束 → 結束階段 → 下一回合的擲骰、行動階段 */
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
const gained = events => events.filter(e => e.t === 'dice' && e.op === 'gain' && e.who === 0).flatMap(e => e.values);
const spent = events => events.filter(e => e.t === 'dice' && e.op === 'spend' && e.who === 0).flatMap(e => e.values);
const healed = (events, idx = 0) => events.filter(e => e.t === 'heal' && e.who === 0 && e.idx === idx).map(e => e.value);
/* 不是技能的傷害、治療（觸發「受到傷害／治療後」用）：傷害由對手那一方造成 */
const hurt = (g, ch, n = 1) => new E.Ctx(g, g.players[1 - ch.owner.who]).damage(n, 'physical', ch);
const mend = (g, ch, n = 1) => new E.Ctx(g, ch.owner).heal(n, ch);
const cost = (g, k, ch = g.host) => E.skillQuery(g, ch.owner, ch, ch.def.skills[k]).dice;
const label = g => E.viewOf(g).players[0].chars[g.host.index].equips.find(e => e.uid === g.weapon.uid).label;
const NORMAL = { kaeya: 2, diluc: 2, xiangling: 2, ganyu: 2, mona: 1 };   // 各隊第一位的普通攻擊傷害
const normalOf = g => NORMAL[g.host.path.split('/')[1]];

test('武器：wiki 上的每一張都寫了效果（不做的除外），名稱、種類對得上，說明沒有裝備限制那一句', () => {
  const wiki = JSON.parse(readFileSync(new URL('../docs/equipment-wiki.json', import.meta.url), 'utf8')).filter(x => x.kind === 'weapon');
  const skip = ['end-of-the-line', 'ultimate-overlords-mega-magic-sword', 'prospectors-drill', 'portable-power-saw', 'the-dockhands-assistant', 'starcallers-watch'];
  for (const w of wiki) {
    const def = E.EQUIPS[w.id];
    if (skip.includes(w.id)) { assert.ok(!def || def.pending, `${w.id} 不做`); continue; }
    assert.ok(def && !def.pending, `${w.id} 沒有寫`);
    assert.deepEqual([def.kind, def.name, def.weapon], ['weapon', w.name, w.weapon], w.id);
    assert.ok(def.text && !/才能裝備|最多裝備|Only|Weapon/.test(def.text), w.id);
  }
});

test('只有加傷害：魔導緒論、鴉羽弓、白鐵大劍、旅行劍、白纓槍、盈滿之實', () => {
  for (const id of ['magic-guide', 'raven-bow', 'white-iron-greatsword', 'travelers-handy-sword', 'white-tassel', 'fruit-of-fulfillment']) {
    const g = equipped(id);
    assert.deepEqual(hits(use(g, 0)), [normalOf(g) + 1], id);
    assert.deepEqual(hits(use(g, 0)), [normalOf(g) + 1], id);
  }
});

test('天空系列（卷、翼、脊、傲）：+1，每回合第一次普通攻擊再 +1', () => {
  for (const id of ['skyward-atlas', 'skyward-harp', 'skyward-spine', 'skyward-pride']) {
    const g = equipped(id);
    assert.deepEqual(hits(use(g, 0)), [normalOf(g) + 2], id);
    assert.deepEqual(hits(use(g, 0)), [normalOf(g) + 1], id);
    nextRound(g);
    assert.deepEqual(hits(use(g, 0)), [normalOf(g) + 2], id);
  }
});

test('祭禮系列（殘章、弓、大劍）：元素戰技後獲得 1 個 4～6 點的骰子（每回合1次）', () => {
  for (const id of ['sacrificial-fragments', 'sacrificial-bow', 'sacrificial-greatsword']) {
    const g = equipped(id);
    const got = gained(use(g, 1));
    assert.equal(got.length, 1, id);
    assert.ok(got[0] >= 4 && got[0] <= 6, id);
    assert.deepEqual(gained(use(g, 1)), [], id);
  }
});

test('風鷹劍：對方使用技能後，所附屬角色是出戰角色就治療 1 點（每回合至多2次）；在後臺不治療', () => {
  const g = equipped('aquila-favonia');                              // 凱亞
  assert.deepEqual(healed(use(g, 0, { who: 1 })), [1]);              // 對方普通攻擊 2 點：10 → 8 → 9
  assert.deepEqual(healed(use(g, 0, { who: 1 })), [1]);
  assert.deepEqual(healed(use(g, 0, { who: 1 })), []);
  assert.equal(g.host.hp, 6);
  assert.deepEqual(healed(use(g, 0)), []);                           // 自己用技能不算
  const g2 = equipped('aquila-favonia');
  g2.host.hp = 5;
  switchTo(g2, 1);
  use(g2, 0, { who: 1 });
  assert.equal(g2.host.hp, 5);
});

test('狼的末路：+1；目標剩餘生命值不多於 6 時再 +2', () => {
  const g = equipped('wolfs-gravestone');                            // 迪盧克
  assert.deepEqual(hits(use(g, 0)), [3]);
  g.op.chars[0].hp = 7;
  assert.deepEqual(hits(use(g, 0)), [3]);
  g.op.chars[0].hp = 6;
  assert.deepEqual(hits(use(g, 0)), [5]);
});

test('西風劍：元素戰技後額外 1 點充能（每回合1次）', () => {
  const g = equipped('favonius-sword');                              // 凱亞（充能上限 2）
  use(g, 1);
  assert.equal(g.host.energy, 2);
  g.host.energy = 0;
  use(g, 1);
  assert.equal(g.host.energy, 1);
  use(g, 0);                                                          // 普通攻擊不算
  assert.equal(g.host.energy, 2);
});

test('阿莫斯之弓：原本骰子費用+充能費用至少 5 的技能再 +2（每回合1次）', () => {
  const g = equipped('amos-bow');                                    // 甘雨
  const frost = g.host.def.skills.findIndex(s => s.name === '霜華矢');  // 普通攻擊 [冰 5]
  const burst = g.host.def.skills.findIndex(s => s.type === 'burst');  // [冰 3, 充能 3]
  assert.deepEqual(hits(use(g, 0)), [3]);                            // 流天射術 3 個骰子：只有 +1
  assert.deepEqual(hits(use(g, frost)), [5]);                        // 2 + 1 + 2
  assert.deepEqual(hits(use(g, frost)), [3]);                        // 這回合用過了
  nextRound(g);
  g.host.energy = g.host.maxEnergy;
  assert.deepEqual(hits(use(g, burst)), [5]);                        // 降眾天華：2 + 1 + 2
});

test('千夜浮夢：我方角色引發元素反應時傷害 +1（每回合至多2次，不是所附屬角色也算）', () => {
  const g = equipped('a-thousand-floating-dreams');                  // 莫娜
  for (const want of [5, 5, 4]) {                                    // 因果點破 1 + 蒸發 2 + 武器 1 + 反應 1
    g.op.chars[0].aura = ['pyro'];
    assert.deepEqual(hits(use(g, 0)), [want]);
  }
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 沒有反應
  const g2 = equipped('a-thousand-floating-dreams');
  switchTo(g2, 1);                                                   // 納西妲（沒有裝備）
  g2.op.chars[0].aura = ['pyro'];
  assert.deepEqual(hits(use(g2, 0)), [3]);                           // 行相 1 + 燃燒 1 + 反應 1
});

test('終末嗟嘆之詩：元素爆發後生成「千年的大樂章·別離之歌」（我方角色傷害 +1，持續 2 回合）', () => {
  const g = equipped('elegy-for-the-end', { own: ['venti', 'fischl', 'ganyu'] });
  const song = () => g.me.combat.find(e => e.name === '千年的大樂章·別離之歌');
  g.host.energy = g.host.maxEnergy;
  assert.deepEqual(hits(use(g, 2)), [3]);                            // 風神之詩 2 + 1（別離之歌是技能之後才生成）
  assert.equal(song().duration, 2);
  switchTo(g, 1);                                                    // 菲謝爾（沒有裝備）
  assert.deepEqual(hits(use(g, 0)), [3]);                            // 2 + 別離之歌 1
  nextRound(g);
  assert.equal(song().duration, 1);
  nextRound(g);
  assert.equal(song(), undefined);
});

test('鐘劍：使用技能後我方出戰狀態 1 點護盾（每回合1次，最多 2 點）', () => {
  const g = equipped('the-bell');                                    // 迪盧克
  const shield = () => g.me.combat.find(e => e.name === '鐘劍的護盾');
  use(g, 0);
  assert.equal(shield().usage, 1);
  use(g, 1);
  assert.equal(shield().usage, 1);
  nextRound(g);
  use(g, 0);
  assert.equal(shield().usage, 2);
  nextRound(g);
  use(g, 0);
  assert.equal(shield().usage, 2);
  const before = g.host.hp;
  use(g, 0, { who: 1 });                                             // 對方普通攻擊 2 點：護盾擋掉
  assert.deepEqual([g.host.hp, shield()], [before, undefined]);
});

test('貫虹之槊：有護盾保護時再 +1；元素戰技後替護盾出戰狀態補 1 點（每回合1次）', () => {
  const g = equipped('vortex-vanquisher', { own: ['zhongli', 'xiangling', 'xiao'] });
  const big = g.host.def.skills.findIndex(s => s.type === 'skill' && s.cost[0][1] === 5);   // 地心 · 磐礴
  const jade = () => g.me.combat.find(e => e.name === '玉璋護盾');
  assert.deepEqual(hits(use(g, big)), [4]);                          // 3 + 1（玉璋護盾是傷害之後才生成）
  assert.equal(jade().usage, 3);                                     // 2 + 補 1 點
  assert.deepEqual(hits(use(g, 0)), [4]);                            // 岩雨 2 + 1 + 護盾 1
  use(g, 1);
  assert.equal(jade().usage, 3);                                     // 這回合補過了
  const g2 = equipped('vortex-vanquisher', { own: ['zhongli', 'xiangling', 'xiao'] });
  assert.deepEqual(hits(use(g2, 0)), [3]);                           // 沒有護盾
  const testShield = { name: '測試護盾', kind: 'status', shield: true, usage: 2, text: '測試用的護盾角色狀態' };
  E.addEntity(g2, g2.me, testShield, g2.host, { kind: 'status' });   // 護盾角色狀態也算
  assert.deepEqual(hits(use(g2, 0)), [4]);
  E.addEntity(g2, g2.me, E.SHARED['結晶'], null, { kind: 'combat', usage: 2 });
  use(g2, 1);
  assert.equal(g2.me.combat.find(e => e.name === '結晶').usage, 2);  // 已經到上限（2）：不補
});

test('薙草之稻光：入場時、行動階段開始時沒有充能就獲得 1 點（每回合1次）', () => {
  const g = equipped('engulfing-lightning');                         // 香菱
  assert.equal(g.host.energy, 1);                                    // 入場時（同一回合的行動階段開始時不再觸發）
  g.host.energy = 0;
  nextRound(g);
  assert.equal(g.host.energy, 1);
  nextRound(g);
  assert.equal(g.host.energy, 1);                                    // 已經有充能：不觸發
});

test('王下近侍、貫月矢：入場的那一回合，下次元素戰技少花費 2 個骰子', () => {
  for (const id of ['kings-squire', 'moonpiercer']) {
    const g = equipped(id);
    assert.equal(cost(g, 1), 1, id);                                 // [元素 3] → 1 顆
    assert.equal(label(g), '生效中');
    assert.equal(cost(g, 0), 3, id);                                 // 普通攻擊不算
    assert.equal(spent(use(g, 1)).length, 1, id);
    assert.deepEqual([cost(g, 1), label(g)], [3, null], id);
    const g2 = equipped(id);
    nextRound(g2);
    assert.equal(cost(g2, 1), 3, id);                                // 沒用掉的，回合結束就沒了
  }
});

test('四風原典：結束階段累積 1 點傷害加成（最多 2 點），每點傷害 +1（沒有基本的 +1）', () => {
  const g = equipped('lost-prayer-to-the-sacred-winds');             // 莫娜（普通攻擊 1）
  for (const want of [1, 2, 3, 3]) {
    assert.deepEqual(hits(use(g, 0)), [want]);
    nextRound(g);
  }
  assert.equal(label(g), '+2');
});

test('圖萊杜拉的回憶：重擊時少花費 1 個骰子（每回合最多2次）；不是重擊不算次數', () => {
  const g = equipped('tulaytullahs-remembrance');                    // 莫娜
  assert.equal(spent(use(g, 0, { pay: [1, 1, 4], dice: [1, 1, 4, 6] })).length, 3);   // 點數平均不到 4：不是重擊
  assert.equal(spent(use(g, 0, { pay: [6, 6, 6] })).length, 2);     // 重擊：退回點數最小的 1 顆
  assert.equal(spent(use(g, 0, { pay: [6, 6, 6] })).length, 2);
  assert.equal(spent(use(g, 0, { pay: [6, 6, 6] })).length, 3);     // 這回合 2 次了
  nextRound(g);
  assert.equal(spent(use(g, 0, { pay: [6, 6, 6] })).length, 2);
});

test('葦海信標：元素戰技後、受到傷害後，下次造成的傷害各 +1（各每回合1次，回合結束歸零）', () => {
  const g = equipped('beacon-of-the-reed-sea');                      // 迪盧克
  assert.deepEqual(hits(use(g, 1)), [4]);                            // 逆焰之刃 3 + 1
  assert.deepEqual(hits(use(g, 0)), [4]);                            // 2 + 1 + 下次 1
  assert.deepEqual(hits(use(g, 0)), [3]);
  use(g, 0, { who: 1 });                                             // 受到傷害
  assert.equal(label(g), '下次+1');
  assert.deepEqual(hits(use(g, 0)), [4]);
  use(g, 0, { who: 1 });
  use(g, 1);                                                         // 兩個條件這回合都用過了
  assert.deepEqual(hits(use(g, 0)), [3]);
  const g2 = equipped('beacon-of-the-reed-sea');
  use(g2, 1);
  hurt(g2, g2.host);
  assert.equal(g2.weapon.vars.next, 2);                              // 兩個都觸發：下次 +2
  nextRound(g2);
  assert.deepEqual(hits(use(g2, 0)), [3]);                           // 回合結束歸零
});

test('和璞鳶：使用技能後這回合的傷害加成 +1（最多 +2），回合結束歸零', () => {
  const g = equipped('primordial-jade-winged-spear');                // 香菱
  assert.deepEqual([0, 1, 2, 3].map(() => hits(use(g, 0))[0]), [3, 4, 5, 5]);
  assert.equal(label(g), '+3');
  nextRound(g);
  assert.deepEqual(hits(use(g, 0)), [3]);
});

test('裁葉萃光：普通攻擊後獲得 1 個骰子（每回合最多2次）', () => {
  const g = equipped('light-of-foliar-incision');                    // 凱亞
  assert.deepEqual(gained(use(g, 1)), []);                           // 元素戰技不算
  assert.deepEqual([0, 1, 2].map(() => gained(use(g, 0)).length), [1, 1, 0]);
  nextRound(g);
  assert.equal(gained(use(g, 0)).length, 1);
});

test('原木刀、森林王器：入場的那一回合，下次普通攻擊後獲得 2 個 4～6 點的骰子', () => {
  for (const id of ['sapwood-blade', 'forest-regalia']) {
    const g = equipped(id);
    assert.deepEqual(gained(use(g, 1)), [], id);                     // 元素戰技不算
    assert.equal(label(g), '生效中');
    const got = gained(use(g, 0));
    assert.equal(got.length, 2, id);
    assert.ok(got.every(v => v >= 4 && v <= 6), id);
    assert.deepEqual([gained(use(g, 0)), label(g)], [[], null], id);
    const g2 = equipped(id);
    nextRound(g2);
    assert.deepEqual(gained(use(g2, 0)), [], id);                    // 沒用掉的，回合結束就沒了
  }
});

test('萬世流湧大典：本回合受到傷害或治療累計 2 次後，下次造成的傷害 +2（每回合1次）', () => {
  const g = equipped('tome-of-the-eternal-flow');                    // 莫娜
  hurt(g, g.host);
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 1 次：1 + 1
  mend(g, g.host);                                                   // 2 次（治療也算）
  assert.equal(label(g), '下次+2');
  assert.deepEqual(hits(use(g, 0)), [4]);                            // 1 + 1 + 2
  hurt(g, g.host);
  mend(g, g.host);
  assert.deepEqual(hits(use(g, 0)), [2]);                            // 這回合用過了
  nextRound(g);
  hurt(g, g.host);
  hurt(g, g.host);                                                   // 次數每回合重算
  assert.deepEqual(hits(use(g, 0)), [4]);
});

test('公義的酬報：元素爆發 +2（沒有基本的 +1）；我方出戰角色受到傷害或治療 3 次，所附屬角色獲得 1 點充能', () => {
  const g = equipped('rightful-reward');                             // 香菱
  g.host.energy = g.host.maxEnergy;
  assert.equal(hits(use(g, 2))[0], 5);                               // 旋火輪 3 + 2
  assert.equal(hits(use(g, 0))[0], 2);                               // 普通攻擊不加
  g.host.energy = 0;
  hurt(g, g.host);
  hurt(g, g.host);
  assert.deepEqual([g.weapon.vars.n, g.host.energy, label(g)], [2, 0, '2/3']);
  mend(g, g.host);
  assert.deepEqual([g.weapon.vars.n, g.host.energy], [0, 1]);
  hurt(g, g.me.chars[1]);                                            // 後臺角色不算
  assert.equal(g.weapon.vars.n, 0);
});

test('金流監督：受到傷害或治療後，下一次普通攻擊少花費 1 個骰子且傷害 +1（每回合至多2次，不疊加）', () => {
  const g = equipped('cashflow-supervision');                        // 莫娜
  assert.equal(cost(g, 0), 3);
  hurt(g, g.host);
  hurt(g, g.host);                                                   // 還沒用掉：不疊加、不算次數
  assert.deepEqual([cost(g, 0), label(g)], [2, '生效中']);
  assert.equal(cost(g, 1), 3);                                       // 元素戰技不算
  let ev = use(g, 0);
  assert.deepEqual([spent(ev).length, hits(ev)], [2, [2]]);          // 因果點破 1 + 1（沒有基本的 +1）
  assert.deepEqual([cost(g, 0), hits(use(g, 0))], [3, [1]]);
  mend(g, g.host);
  ev = use(g, 0);
  assert.deepEqual([spent(ev).length, hits(ev)], [2, [2]]);
  hurt(g, g.host);                                                   // 這回合 2 次了
  assert.equal(cost(g, 0), 3);
  const g2 = equipped('cashflow-supervision');
  hurt(g2, g2.host);
  nextRound(g2);
  assert.equal(cost(g2, 0), 3);                                      // 本回合沒用掉就沒了
});

test('靜水流湧之輝：我方角色受到傷害或治療累積湖光；12 點的普通攻擊少花費 2 個骰子、傷害 +1、之後治療 1 點（每回合1次）', () => {
  const g = equipped('splendor-of-tranquil-waters');                 // 凱亞
  for (let k = 0; k < 6; k++) { hurt(g, g.me.chars[1]); mend(g, g.me.chars[1]); }   // 後臺的班尼特也算
  assert.deepEqual([g.weapon.vars.n, label(g)], [12, '湖光12']);
  assert.equal(cost(g, 0), 1);
  g.host.hp = 8;
  const ev = use(g, 0);
  assert.deepEqual([spent(ev).length, hits(ev), healed(ev)], [1, [3], [1]]);   // 儀典劍術 2 + 1（沒有基本的 +1），之後治療
  assert.equal(g.weapon.vars.n, 1);                                  // 消耗 12 點；剛才的治療又累積 1 點
  g.weapon.vars.n = 30;
  assert.equal(cost(g, 0), 3);                                       // 這回合用過了
  assert.deepEqual(hits(use(g, 0)), [2]);
  assert.equal(g.weapon.vars.n, 30);
  nextRound(g);
  g.host.hp = g.host.maxHp;                                          // 滿血：之後的治療沒有回復，不累積
  assert.deepEqual([cost(g, 0), hits(use(g, 0))], [1, [3]]);
  assert.equal(g.weapon.vars.n, 18);
});

test('若水、不滅月華：入場時生命值上限 +1（生命值也 +1）；生命值至少 11 時傷害 +2', () => {
  for (const id of ['aqua-simulacra', 'everlasting-moonglow']) {
    const g = equipped(id);
    const base = E.charInfo(g.host.path).hp;                         // 甘雨 12、莫娜 10
    assert.deepEqual([g.host.hp, g.host.maxHp], [base + 1, base + 1], id);
    assert.deepEqual(hits(use(g, 0)), [normalOf(g) + 2], id);
    g.host.hp = 10;
    assert.deepEqual(hits(use(g, 0)), [normalOf(g)], id);           // 沒有基本的 +1
  }
});

test('拾慧鑄熔、羅網勾針：我方引發元素反應累積層數，2 層換 1 點充能；元素爆發 +2', () => {
  for (const id of ['flame-forged-insight', 'snare-hook']) {
    const g = equipped(id);                                          // 迪盧克（火）／甘雨（冰）
    const aura = g.host.element === 'pyro' ? 'cryo' : 'pyro';        // 融化
    g.op.chars[0].aura = [aura];
    use(g, 1);
    assert.deepEqual([g.weapon.vars.n, g.host.energy, label(g)], [1, 1, '1/2'], id);
    g.host.aura = ['pyro'];
    new E.Ctx(g, g.op).damage(1, 'hydro', g.host);                   // 對方引發的反應（蒸發）不算
    assert.equal(g.weapon.vars.n, 1, id);
    g.op.chars[0].aura = [aura];
    use(g, 1);
    assert.deepEqual([g.weapon.vars.n, g.host.energy], [0, 3], id);   // 技能各 1 點 + 2 層換 1 點
    g.host.energy = g.host.maxEnergy;
    const burst = g.host.def.skills.findIndex(s => s.type === 'burst');
    const base = { diluc: 8, ganyu: 2 }[g.host.path.split('/')[1]];
    assert.equal(hits(use(g, burst))[0], base + 2, id);
  }
});

test('羅網勾針：不透過傷害的附著引發的反應也算（反應的那一方是我方）', () => {
  const g = equipped('snare-hook');
  g.op.chars[0].aura = ['hydro'];
  new E.Ctx(g, g.me).apply('cryo', g.op.chars[0]);                   // 凍結
  assert.equal(g.weapon.vars.n, 1);
  g.op.chars[0].aura = ['hydro'];
  new E.Ctx(g, g.op).apply('cryo', g.op.chars[0]);                   // 對方自己附著：不算
  assert.equal(g.weapon.vars.n, 1);
});

test('純水流華：入場時、結束階段附屬1層生命之契；行動階段開始時沒有生命之契就得到1顆骰子、下次傷害+1（每回合1次）', () => {
  const g = equipped('flowing-purity');
  const bond = () => (g.host.statuses.find(e => e.name === '生命之契') || { usage: 0 }).usage;
  assert.equal(bond(), 1);                                          // 入場時（行動階段開始時已經有生命之契：沒有骰子）
  assert.equal(g.weapon.vars.next, undefined);
  const base = hits(use(g, 0))[0];
  g.host.hp = 5;
  mend(g, g.host, 1);                                               // 治療被抵消，生命之契用完
  assert.deepEqual([g.host.hp, bond()], [5, 0]);
  nextRound(g);                                                     // 結束階段又附屬 1 層 → 行動階段開始時有生命之契
  assert.equal(bond(), 1);
  assert.ok(!g.weapon.vars.next);
  mend(g, g.host, 1);
  assert.equal(bond(), 0);
  for (const who of [0, 1]) { g.turn = who; assert.ok(E.act(g, who, { type: 'end' })); }
  g.host.statuses.filter(e => e.name === '生命之契').forEach(e => E.removeEntity(g, e));   // 結束階段給的那層拿掉
  E.rollPhase(g);
  const dice = g.me.dice.length;
  E.startActionPhase(g);
  const evs = E.takeEvents(g);
  assert.equal(gained(evs).length, 1);
  assert.equal(g.me.dice.length, dice + 1);
  assert.equal(hits(use(g, 0))[0], base + 1);                       // 下次 +1
  assert.equal(hits(use(g, 0))[0], base);                           // 只有一次
});

console.log(`\n${passed} passed; ${failed} failed`);
if (failed) process.exitCode = 1;
