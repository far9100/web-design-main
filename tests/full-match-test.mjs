// 完整對局（?profile=full，雅珂達・友好）的規則驗收：node tests/full-match-test.mjs
// 只測規則與狀態一致性（不開瀏覽器）；畫面流程見 tests/full-match-ui.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const E = new Function([
  'const window={};const location={search:"?profile=full"};const MATCH={};',
  read('data/card-index.js'), 'const CARD_INDEX=window.CARD_INDEX;', read('data/tcg-data.js'), read('js/tcg/engine.js'), read('js/tcg/action-cards.js'),
  read('js/tcg/ai.js'), read('data/tcg-decks.js'), read('js/tcg/content.js'),
  ...fs.readdirSync(path.join(root, 'js/tcg/chars')).filter(x => x.endsWith('.js')).map(f => '{' + read('js/tcg/chars/' + f) + '}'),
  'return {makeCard,TCG,FULL_MATCH,VIDEO_PROFILE,MATCH,MATCH_CONFIG,MATCH_CONFIGS,CARD_RULES,CHAR_RULES,GENERIC_DECK,createGame,beginMatch,takeEvents,act,rollPhase,startActionPhase,legalActions,aiAction,viewOf,Ctx,addEntity,previewAction,whyNot,dispatch};',
].join('\n'))();

function seeded(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
let passed = 0, failed = 0;
function test(name, fn) { try { fn(); passed++; console.log('✓ ' + name); } catch (e) { failed++; console.error('✗ ' + name + '\n' + e.stack); } }

const deck = E.FULL_MATCH.deck.flatMap(([id, n]) => Array(n).fill(id));
/* 開一局（full 情境的陣容），雙方第一位出戰、進入行動階段；calls 記錄亂數用了幾次 */
function game({ seed = 7, dice = 8 } = {}) {
  const r = seeded(seed);
  const rand = () => { rand.calls++; return r(); };
  rand.calls = 0;
  const g = E.createGame({ players: [{ chars: E.FULL_MATCH.own, deck }, { chars: E.FULL_MATCH.opponent, deck: E.GENERIC_DECK }], first: 0, rand, dice });
  E.beginMatch(g);
  for (const who of [0, 1]) assert(E.act(g, who, { type: 'active', to: 0 }));
  E.rollPhase(g); E.startActionPhase(g); E.takeEvents(g);
  return g;
}
const ctx = (g, who = 0, i = g.players[who].active) => new E.Ctx(g, g.players[who], g.players[who].chars[i], null, { scope: g.players[who].chars[i].path });
const snapshot = g => JSON.stringify(E.viewOf(g));
/* 一個掛在支援區、聽 event 的測試用實體 */
const probe = (g, who, name, spec) => E.addEntity(g, g.players[who], Object.assign({ name, kind: 'support' }, spec), null, { kind: 'support' });
const endBoth = g => { g.turn = 0; E.act(g, 0, { type: 'end' }); if (g.phase === 'action') E.act(g, 1, { type: 'end' }); };

test('情境：我方芙寧娜／哥倫比婭／菈烏瑪，對手雅珂達／愛諾／伊涅芙；30張合法牌組；舊 video 情境保留', () => {
  assert.equal(deck.length, 30);
  for (const [id, n] of E.FULL_MATCH.deck) { assert(E.CARD_RULES[id], id); assert(n <= (E.CARD_RULES[id].legend ? 1 : 2), id); }
  for (const p of [...E.FULL_MATCH.own, ...E.FULL_MATCH.opponent]) assert(E.CHAR_RULES[p], p);
  assert.equal(E.MATCH.first, 'own');
  assert.equal(E.MATCH_CONFIG.challenge, '雅珂達・友好');
  assert.equal(E.VIDEO_PROFILE.enabled, false);
  assert.deepEqual(E.VIDEO_PROFILE.opponent, ['invokation/chasca', 'invokation/xinyan', 'invokation/sangonomiya-kokomi']);
});

test('結束階段遇到挑選：後面的效果、抓牌、回合推進都停住；選完接著做且不重做', () => {
  const g = game();
  const order = [];
  probe(g, 0, '測試挑選', { endPhase(c) { order.push('request-pick'); c.pick(['甲', '乙'], (q, o) => order.push('resolved:' + o)); } });
  probe(g, 0, '後面的效果', { endPhase() { order.push('later-end-effect'); } });
  const hands = g.players.map(p => p.hand.length);
  endBoth(g);
  assert.deepEqual(order, ['request-pick']);
  assert.equal(g.phase, 'end');
  assert.equal(g.pending[0].kind, 'pick');
  assert.deepEqual(g.players.map(p => p.hand.length), hands);
  assert.deepEqual(E.legalActions(g, 1), []);
  assert(E.act(g, 0, { type: 'pick', option: 1 }));
  assert.deepEqual(order, ['request-pick', 'resolved:乙', 'later-end-effect']);
  assert.equal(g.phase, 'roundOver');
  assert.deepEqual(g.players.map(p => p.hand.length), hands.map(n => Math.min(10, n + 2)));
});

test('結束階段出戰角色被擊倒：等選新的出戰角色，後面的傷害打在新角色身上', () => {
  const g = game();
  const foe = g.players[1];
  foe.chars[0].hp = 1;
  probe(g, 0, '先打', { endPhase(c) { c.damage(1, 'piercing'); } });
  probe(g, 0, '後打', { endPhase(c) { c.damage(2, 'piercing'); } });
  endBoth(g);
  assert.equal(foe.chars[0].alive, false);
  assert.equal(g.pending[0].kind, 'active');
  assert.equal(g.pending[0].who, 1);
  assert.equal(foe.chars[1].hp, foe.chars[1].maxHp);
  assert.equal(g.phase, 'end');
  assert(E.act(g, 1, { type: 'active', to: 2 }));
  assert.equal(foe.chars[2].hp, foe.chars[2].maxHp - 2);
  assert.equal(foe.chars[1].hp, foe.chars[1].maxHp);
  assert.equal(g.phase, 'roundOver');
  assert.equal(g.stats.defeated[1], 1);
});

test('行動中擊倒出戰角色：選人前不換行動方、不觸發行動後；選完才繼續', () => {
  const g = game();
  const seen = [];
  probe(g, 0, '行動後', { afterAction() { seen.push('after'); } });
  g.players[1].chars[0].hp = 1;
  E.act(g, 0, { type: 'skill', skill: 0 });
  assert.equal(g.pending[0].kind, 'active');
  assert.deepEqual(seen, []);
  assert.equal(g.turn, 0);
  assert.deepEqual(E.legalActions(g, 0), []);
  E.act(g, 1, E.aiAction(g, 1));
  assert.deepEqual(seen, ['after']);
  assert.equal(g.turn, 1);
});

test('一次擊倒好幾位：直接分出勝負，不會卡在選出戰角色', () => {
  const g = game();
  for (const ch of g.players[1].chars) ch.hp = 1;
  probe(g, 0, '全體', { afterSkill(c) { for (const ch of c.oppAlive()) c.damage(1, 'piercing', ch); } });
  E.act(g, 0, { type: 'skill', skill: 0 });
  assert.equal(g.winner, 0);
  assert.equal(g.pending.length, 0);
  assert.equal(g.stats.defeated[1], 3);
  assert.equal(g.stats.winRound, 1);
});

test('指定選骰：付指定的點數；數量不對或拿不出來就整個不做', () => {
  const g = game();
  const p = g.players[0];
  p.dice = [6, 5, 4, 3, 2, 1, 1, 1];
  const before = snapshot(g);
  assert.equal(E.act(g, 0, { type: 'skill', skill: 0, pay: [6, 5] }), false);        // 少付
  assert.equal(E.act(g, 0, { type: 'skill', skill: 0, pay: [6, 6, 5] }), false);     // 只有一顆6
  assert.equal(snapshot(g), before);
  assert(E.act(g, 0, { type: 'skill', skill: 0, pay: [6, 5, 4] }));
  assert.deepEqual(p.dice, [3, 2, 1, 1, 1]);
});

test('沒有指定時照舊付點數最小的；切換角色也能指定', () => {
  const g = game();
  const p = g.players[0];
  p.dice = [6, 5, 4];
  assert(E.act(g, 0, { type: 'switch', to: 1, pay: [6] }));
  assert.deepEqual(p.dice, [5, 4]);
  g.turn = 0; p.dice = [6, 5, 4];
  assert(E.act(g, 0, { type: 'switch', to: 2 }));
  assert.deepEqual(p.dice, [6, 5]);
});

test('元素調和：只捨棄手牌，骰子數量與點數不變，是快速行動', () => {
  const g = game();
  const p = g.players[0];
  const id = Object.keys(E.CARD_RULES).find(k => !E.CARD_RULES[k].noTune);
  p.hand.push(E.makeCard(g, id));
  p.dice = [6, 5, 3, 1];
  const card = p.hand[0];
  const n = p.hand.length;
  assert(E.legalActions(g, 0).some(a => a.type === 'tune' && a.uid === card.uid));
  assert(E.act(g, 0, { type: 'tune', uid: card.uid, pay: [1] }));
  assert.deepEqual(p.dice, [6, 5, 3, 1]);
  assert.equal(p.hand.length, n - 1);
  assert(!p.hand.includes(card));
  assert.equal(g.turn, 0);
  assert(E.takeEvents(g).some(e => e.t === 'card' && e.op === 'tune'));
});

test('伊涅芙在場：被電擊的牌不可調和，有理由文字', () => {
  const g = game();
  const p = g.players[0];
  const card = p.hand[0];
  ctx(g, 1).shock(card, 1, p);
  assert(card.vars.noTune);
  assert(!E.legalActions(g, 0).some(a => a.type === 'tune' && a.uid === card.uid));
  assert.equal(E.act(g, 0, { type: 'tune', uid: card.uid }), false);
  assert.equal(E.whyNot(g, 0, { type: 'tune', uid: card.uid }), '這張牌不可調和');
});

test('預覽：不改局面、不用掉亂數；可確定的結果和真的做一樣', () => {
  const g = game();
  const before = snapshot(g);
  const calls = g.rand.calls;
  const pv = E.previewAction(g, 0, { type: 'skill', skill: 0 });
  assert(pv.ok);
  assert.equal(snapshot(g), before);
  assert.equal(g.rand.calls, calls);
  const target = pv.chars.filter(x => x.who === 1);
  assert(target.length);
  E.act(g, 0, { type: 'skill', skill: 0 });
  for (const x of target) assert.equal(g.players[1].chars[x.idx].hp - g.players[1].chars[x.idx].maxHp, x.hp);
  assert.equal(pv.uncertain, false);
});

test('預覽包含月綻放與哥倫比婭的追加傷害（分開列出）', () => {
  const g = game();
  g.players[0].active = 1;                           // 哥倫比婭
  g.players[0].dice = Array(8).fill(4);              // 點數和夠
  g.players[1].chars[0].aura = ['dendro'];
  const pv = E.previewAction(g, 0, { type: 'skill', skill: 1 });
  const hit = pv.chars.find(x => x.who === 1 && x.idx === 0);
  assert(hit.damage.some(d => d.reaction === 'lunarBloom'));
  assert(hit.damage.some(d => d.element === 'dendro'));
  assert(pv.reactions.some(r => r.name === '月綻放'));
  const hp = g.players[1].chars[0].hp;
  E.act(g, 0, { type: 'skill', skill: 1 });
  assert.equal(g.players[1].chars[0].hp - hp, hit.hp);
});

test('預覽：用到隨機的結果標成不確定（菈烏瑪爆發隨機降費）', () => {
  const g = game();
  g.players[0].active = 2;
  g.players[0].chars[2].energy = 2;
  const pv = E.previewAction(g, 0, { type: 'skill', skill: 2 });
  assert(pv.ok);
  assert.equal(pv.uncertain, true);
});

test('少女易逝的芳顏：受到非聖遺物治療後治療受傷最多的角色1點，每回合2次，不自我遞迴', () => {
  const g = game();
  const p = g.players[0];
  const c = ctx(g, 0, 0);
  c.equip(E.CARD_RULES['maiden-beauty'].entity, p.chars[0]);
  p.chars[0].hp = 5; p.chars[1].hp = 3;
  c.heal(1, p.chars[0]);
  assert.equal(p.chars[0].hp, 6);
  assert.equal(p.chars[1].hp, 4);
  c.heal(1, p.chars[0]); c.heal(1, p.chars[0]);
  assert.equal(p.chars[1].hp, 5);                   // 第3次不觸發
  assert.equal(p.chars[0].hp, 8);
});

test('少女易逝的芳顏：治療的是裝備者自己時不會再觸發自己', () => {
  const g = game();
  const p = g.players[0];
  const c = ctx(g, 0, 0);
  c.equip(E.CARD_RULES['maiden-beauty'].entity, p.chars[0]);
  p.chars[0].hp = 3;
  c.heal(1, p.chars[0]);
  assert.equal(p.chars[0].hp, 5);                   // 1（原本）+1（聖遺物，不再觸發）
});

test('繽紛馬卡龍：治療1點、之後3次受傷後各治療1點、飽腹', () => {
  const g = game();
  const p = g.players[0];
  const card = ctx(g).createCard('rainbow-macarons');
  p.chars[0].hp = 6;
  g.turn = 0;
  assert(E.act(g, 0, { type: 'card', uid: card.uid, target: 0 }));
  assert.equal(p.chars[0].hp, 7);
  const foe = ctx(g, 1);
  for (let k = 0; k < 4; k++) foe.damage(2, 'physical', p.chars[0]);
  assert.equal(p.chars[0].hp, 7 - 8 + 3);
  const again = ctx(g).createCard('rainbow-macarons');
  assert(!E.legalActions(g, 0).some(a => a.type === 'card' && a.uid === again.uid && a.target === 0));
});

test('挑戰目標照實際結果判定（不固定3/3）', () => {
  const goals = E.MATCH_CONFIGS.full.goals;
  const count = r => goals.filter(x => x.test(r)).length;
  assert.equal(count({ won: true, round: 4, defeated: 0 }), 3);
  assert.equal(count({ won: true, round: 7, defeated: 0 }), 2);
  assert.equal(count({ won: true, round: 4, defeated: 2 }), 2);
  assert.equal(count({ won: false, round: 3, defeated: 3 }), 0);
});

test('雅珂達技能用錄影 06:22 的官方繁中名稱，舊名稱留作別名', () => {
  const skills = E.CHAR_RULES['invokation/jahoda'].skills;
  assert(skills.some(s => s.name === '見機行矢' && (s.aliases || []).includes('趁熱打箭')));
  assert(skills.some(s => s.name === '秘器・獵人的七道具' && (s.aliases || []).includes('暗藏王牌・獵人七器')));
  assert(skills.some(s => s.name === '奇策・財富分配方案'));
  assert(skills.some(s => s.name === '月兆祝賜・簷上邅行'));
});

test('綻放祝福升級牌：錄影裡的名稱「綻放祝佑・蔓生」', () => {
  assert.equal(E.TCG.cards['bloom-overgrow'].name, '綻放祝佑・蔓生');
});

test('完整情境 AI 對打 40 局：不出錯、不卡住，都分出勝負或到回合上限', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const g = game({ seed });
    let steps = 0;
    while (g.winner == null && g.round < 15) {
      while (g.winner == null && (g.phase === 'action' || g.pending.length)) {
        const who = g.pending.length ? g.pending[0].who : g.turn;
        const a = E.aiAction(g, who);
        assert(a, `卡住了 seed ${seed}`);
        assert(E.act(g, who, a), `不合法 ${JSON.stringify(a)} seed ${seed}`);
        E.takeEvents(g);
        assert(++steps < 3000);
      }
      if (g.winner != null) break;
      assert.equal(g.phase, 'roundOver', `seed ${seed} phase ${g.phase}`);
      E.rollPhase(g); E.startActionPhase(g); E.takeEvents(g);
    }
    if (g.winner != null && g.winner >= 0) assert.equal(g.stats.winRound, g.round);
  }
});

/* ------------------------------------------------------------
   規則邊界：同一效果內的多段結算、挑選／擊倒中斷、預覽遇到未決選擇
   ------------------------------------------------------------ */
test('多段：寶藏瓶 2＋1，第一段就擊倒出戰角色時，第二段不轉打別人；選人在整張牌結算完之後', () => {
  const g = game();
  const jahoda = g.players[1];
  g.players[0].chars[0].hp = 2;
  const c = ctx(g, 1, 0);
  const flask = c.createCard('順手牽來的寶藏瓶');
  g.turn = 1; jahoda.dice = Array(8).fill(6);
  E.takeEvents(g);
  assert(E.act(g, 1, { type: 'card', uid: flask.uid }));
  const dmg = E.takeEvents(g).filter(e => e.t === 'damage');
  assert.equal(dmg.length, 1);
  assert.equal(g.players[0].chars[1].hp, g.players[0].chars[1].maxHp);
  assert.equal(g.pending[0].kind, 'active');
  assert.equal(g.turn, 1);                         // 還沒換行動方：選完人才換
  assert(E.act(g, 0, { type: 'active', to: 1 }));
  assert.equal(g.turn, 0);
});

test('多段：同一效果裡先挑選再傷害，挑選前傷害已經做完（一個效果內部不中斷），之後的實體效果等挑選', () => {
  const g = game();
  const seen = [];
  probe(g, 0, '先挑選後傷害', { endPhase(c) { c.pick(['甲'], () => seen.push('picked')); c.damage(1, 'piercing'); seen.push('damage-same-effect'); } });
  probe(g, 0, '下一個效果', { endPhase() { seen.push('next-effect'); } });
  const hp = g.players[1].chars[0].hp;
  endBoth(g);
  assert.deepEqual(seen, ['damage-same-effect']);
  assert.equal(g.players[1].chars[0].hp, hp - 1);
  E.act(g, 0, { type: 'pick', option: 0 });
  assert.deepEqual(seen, ['damage-same-effect', 'picked', 'next-effect']);
});

test('雙方出戰角色在同一步被擊倒：兩邊都選完才接著結算', () => {
  const g = game();
  g.players[0].chars[0].hp = 1; g.players[1].chars[0].hp = 1;
  probe(g, 0, '雙殺', { endPhase(c) { c.damage(1, 'piercing', c.oppActive); c.damage(1, 'piercing', c.active); } });
  const seen = [];
  probe(g, 0, '後面', { endPhase() { seen.push('after'); } });
  endBoth(g);
  assert.deepEqual(g.pending.map(x => x.kind + x.who).sort(), ['active0', 'active1']);
  E.act(g, 1, { type: 'active', to: 1 });
  assert.deepEqual(seen, []);
  E.act(g, 0, { type: 'active', to: 1 });
  assert.deepEqual(seen, ['after']);
  assert.equal(g.phase, 'roundOver');
});

test('預覽遇到挑選：標成 needsPick／incomplete，不把選完才做的效果算進去', () => {
  const g = game();
  probe(g, 0, '技能後挑選', { afterSkill(c) { c.pick(['甲', '乙'], q => q.damage(5, 'piercing')); } });
  g.players[0].dice = [2, 2, 2, 2, 2, 2];                            // 點數和 6 剛好夠付普通攻擊（不是重擊）
  const pv = E.previewAction(g, 0, { type: 'skill', skill: 0 });
  assert(pv.needsPick && pv.incomplete);
  const hit = pv.chars.find(x => x.who === 1 && x.idx === 0);
  assert.equal(hit.damage.reduce((n, d) => n + d.value, 0), 2);     // 只有普通攻擊的 2，沒有挑選後的 5
});

test('預覽遇到擊倒換人：標出要等哪一方選人、之後的結算不算', () => {
  const g = game();
  g.players[1].chars[0].hp = 2;
  const pv = E.previewAction(g, 0, { type: 'skill', skill: 0 });
  assert(pv.incomplete);
  assert.deepEqual(pv.waits, [{ who: 1, kind: 'active' }]);
  assert(pv.chars.find(x => x.who === 1 && x.idx === 0).defeated);
});

test('涅朵奇卡：我方觸發月感電／月綻放時，出戰角色附屬戰鬥計劃（下次技能少1骰），每回合1次', () => {
  const g = game();
  const ine = g.players[1];
  E.addEntity(g, ine, E.CARD_RULES.netochka.entity, null, { kind: 'support' });
  g.players[0].chars[0].aura = ['hydro'];
  ctx(g, 1, 0).damage(1, 'electro', g.players[0].chars[0]);       // 伊涅芙的被動：對我方的感電改為月感電
  assert(ine.chars[0].statuses.some(e => e.name === '戰鬥計劃'));
  g.turn = 1;
  const skill = E.legalActions(g, 1).find(a => a.type === 'skill' && a.skill === 0);
  assert.equal(skill.dice, 2);
  g.players[0].chars[0].aura = ['hydro'];
  ctx(g, 1, 0).damage(1, 'electro', g.players[0].chars[0]);
  assert.equal(ine.chars[0].statuses.find(e => e.name === '戰鬥計劃').usage, 1);   // 同回合不再附屬
});

test('銀月之庭：我方的牌被降費或賦能時累積，3 層時行動階段開始得到 1 顆骰子並移除 3 層', () => {
  const g = game();
  const p = g.players[1];
  const hall = E.addEntity(g, p, E.CARD_RULES['silvermoon-hall'].entity, null, { kind: 'support' });
  const c = ctx(g, 1, 0);
  for (let k = 0; k < 3; k++) c.reduceCost(p.hand[k % p.hand.length]);
  assert.equal(hall.usage, 3);
  const n = p.dice.length;
  E.dispatch(g, 'actionPhaseStart', {}, 0);
  assert.equal(p.dice.length, n + 1);
  assert.equal(hall.usage, 0);
  assert(!hall.removed);
});

test('飾金之夢：入場得骰（三種元素 2 顆），裝備者出戰時敵方受反應傷害後抓 1 張（每回合 2 次）', () => {
  const g = game();
  const p = g.players[1];
  const n = p.dice.length;
  ctx(g, 1, 0).equip(E.CARD_RULES['gilded-dreams'].entity, p.chars[0]);
  assert.equal(p.dice.length, n + 2);                     // 雅珂達風、愛諾水、伊涅芙雷
  const hand = p.hand.length;
  for (let k = 0; k < 3; k++) { g.players[0].chars[0].aura = ['pyro']; ctx(g, 1, 0).damage(1, 'hydro', g.players[0].chars[0]); }
  assert.equal(p.hand.length, hand + 2);
});

test('暗巷的黠慧：裝備後立刻使用奇策・財富分配方案；之後雅珂達切換上場、敵方手牌不少於我方時複製 2 張（每回合 1 次）', () => {
  const g = game();
  const p = g.players[1];
  const c = ctx(g, 1, 0);
  const talent = c.createCard('talent-jahoda');
  g.turn = 1; p.dice = Array(16).fill(6);
  assert(E.act(g, 1, { type: 'card', uid: talent.uid, target: 0 }));
  assert(p.chars[0].equips.some(e => e.name === '暗巷的黠慧'));
  assert.equal(p.active, 1);                              // 戰技會切到下一位
  while (p.hand.length > 2) p.hand.pop();
  const ids = g.players[0].hand.map(x => x.id);
  c.switchTo(p.chars[0]);
  const copied = p.hand.slice(2);
  assert.equal(copied.length, 2);
  for (const card of copied) assert(ids.includes(card.id));
  c.switchTo(p.chars[1]); c.switchTo(p.chars[0]);
  assert.equal(p.hand.length, 4);                         // 同回合不再複製
});

test('獎勵解鎖條件照圖鑑：角色牌只要獲勝，天賦要全部目標', () => {
  const r = E.MATCH_CONFIGS.full.rewards;
  assert.equal(r.find(x => x.kind === 'character').needs, 'win');
  assert.equal(r.find(x => x.id === 'talent-jahoda').needs, 'all');
});

console.log(`\n${passed} passed; ${failed} failed`);
process.exitCode = failed ? 1 : 0;
