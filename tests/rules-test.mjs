// 七聖召喚規則引擎的測試（不開瀏覽器，直接在 Node 跑 js/tcg/engine.js 和 js/tcg/chars/*.js）：
//   node tests/rules-test.mjs smoke 資料夾…           每位角色的每個技能都用一次（對手是木樁），印出發生的事
//   node tests/rules-test.mjs match 甲,乙,丙 丁,戊,己 [種子]   兩邊都是 AI 打一整局，印出過程
//   node tests/rules-test.mjs fuzz [局數] [種子]          隨機三位對隨機三位打很多局，只回報出錯、卡住的局
//   node tests/rules-test.mjs check 資料夾…           檢查規則檔的技能和 wiki（skills.js）對不對得上（種類、數量、名稱、元素）
//   node tests/rules-test.mjs list                       列出已經寫好規則的角色和還沒寫的
// 資料夾是 art/invokation/ 底下的名字（例如 Furina）；smoke 不寫資料夾就是全部
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = file => readFileSync(resolve(root, file), 'utf8');
const charFiles = readdirSync(resolve(root, 'js/tcg/chars')).filter(f => f.endsWith('.js')).sort();

/* 照網頁的順序把腳本接在一起，在同一個 function 裡執行（和瀏覽器的 classic script 一樣共用名稱）。
   角色檔各自包在一個區塊裡、先檢查語法：一個檔有錯不會害其他角色也不能測 */
const charCode = charFiles.map(f => {
  const code = read(`js/tcg/chars/${f}`);
  try { new Function(code); } catch (error) { console.log(`✗ js/tcg/chars/${f} 語法錯誤：${error.message}（先跳過這個檔）`); process.exitCode = 1; return ''; }
  return [`/* ${f} */`, '{ try {', code, `} catch (error) { console.log('✗ 載入 js/tcg/chars/${f} 時出錯：' + error.message); process.exitCode = 1; } }`].join('\n');
});
const testChars = `
defineCharacter('Test/Dummy', {
  name: '木樁', hp: 99, element: 'pyro', energy: 2,
  skills: [
    { name: '木樁普攻', type: 'normal', cost: [['same', 3]], use(c) { c.damage(1); } },
    { name: '木樁火擊', type: 'skill', cost: [['same', 3]], use(c) { c.damage(1, 'pyro'); } },
    { name: '木樁水爆', type: 'burst', cost: [['same', 3], ['energy', 2]], use(c) { c.damage(1, 'hydro'); } },
  ],
});`;
const code = [
  'const window = {}; const location = {search: \"\"}; const MATCH = {};',
  read('data/card-index.js'), 'var CARD_INDEX = window.CARD_INDEX;', read('data/tcg-data.js'),
  read('js/tcg/engine.js'),
  ...['js/tcg/equip/common.js', 'js/tcg/equip/weapons.js', 'js/tcg/equip/artifacts.js', 'data/equipment-cards.js',
      'js/tcg/equip/talents-1.js', 'js/tcg/equip/talents-2.js', 'js/tcg/equip/talents-3.js', 'js/tcg/equip/talents-4.js', 'js/tcg/equip/catalog.js']
    .filter(f => existsSync(resolve(root, f))).map(read),   // 事件骰子的裝備貼紙（還沒寫效果的由 catalog.js 先登記）
  read('js/tcg/action-cards.js'), read('js/tcg/ai.js'), read('data/tcg-decks.js'), read('js/tcg/content.js'),
  ...charCode,
  testChars,
  'return { createGame, beginMatch, redraw, act, rollPhase, reroll, startActionPhase, takeEvents, legalActions, aiAction, viewOf,',
  '  CHAR_RULES, CARD_RULES, REACTION_NAMES, GENERIC_DECK, charInfo, activeOf, Ctx, dispatch, skillCtx, addEntity, removeEntity, SHARED,',
  '  bestPay, skillPay, payFits, payNeed, costMatch, chargeNeed, isChargedPay, chargeRefund, aiReroll, whyNot, makeCard,',
  '  rerollEventDice, eventDiceProblem, copyEventDice,',
  '  EQUIPS, defineEquip, defineShared, resolveEquip, equipTargets, defaultEquipTarget, equipProblem,',
  '  weaponOf, aiEquip, gainDice, costQuery, skillQuery, ctxOf };',
].join('\n');
const E = new Function(code)();

/* 種子固定的亂數（和 js/tcg/dice.js 一樣的 mulberry32） */
function seeded(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------
   把 events 印成看得懂的字
   ------------------------------------------------------------ */
const EL = { physical: '物理', piercing: '穿透', cryo: '冰', hydro: '水', pyro: '火', electro: '雷', anemo: '風', geo: '岩', dendro: '草' };
const SIDE = ['我方', '對方'];
const TYPE = { normal: '普通攻擊', skill: '元素戰技', burst: '元素爆發', technique: '特技' };

function describe(ev) {
  const v = ev.view;
  const ch = (who, idx) => (idx == null ? SIDE[who] : `${SIDE[who]}${v.players[who].chars[idx].name}`);
  const ent = () => {
    const p = v.players[ev.who];
    const list = ev.idx != null ? [...p.chars[ev.idx].statuses, ...p.chars[ev.idx].equips] : [...p.combat, ...p.summons, ...p.supports];
    return list.find(e => e.uid === ev.uid);
  };
  const zone = { status: '角色狀態', equip: '裝備', combat: '出戰狀態', summon: '召喚物', support: '支援' }[ev.zone];
  switch (ev.t) {
    case 'skill': return `【${ch(ev.who, ev.idx)}】使用 ${ev.name}（${TYPE[ev.type] || ev.type}）`;
    case 'damage': {
      const c = v.players[ev.who].chars[ev.idx];
      return `  ${ch(ev.who, ev.idx)} 受到 ${ev.value} 點${EL[ev.element]}傷害${ev.reaction ? `（${E.REACTION_NAMES[ev.reaction]}）` : ''} → 生命 ${c.hp}/${c.maxHp}${c.aura.length ? ` 附著[${c.aura.map(a => EL[a]).join('')}]` : ''}`;
    }
    case 'heal': return `  ${ch(ev.who, ev.idx)} 治療 ${ev.value}${ev.saved ? '（免於被擊倒）' : ''} → 生命 ${v.players[ev.who].chars[ev.idx].hp}`;
    case 'aura': return `  ${ch(ev.who, ev.idx)} 附著${EL[ev.element]} → [${ev.aura.map(a => EL[a]).join('')}]`;
    case 'reaction': return '';
    case 'energy': return `  ${ch(ev.who, ev.idx)} 充能 ${ev.value}/${v.players[ev.who].chars[ev.idx].maxEnergy}`;
    case 'defeated': return `  ✝ ${ch(ev.who, ev.idx)} 被擊倒`;
    case 'switch': return `  ${SIDE[ev.who]}切換出戰角色 → ${v.players[ev.who].chars[ev.to].name}${ev.forced ? '（強制）' : ''}`;
    case 'active': return `  ${SIDE[ev.who]}出戰角色：${v.players[ev.who].chars[ev.idx].name}`;
    case 'entity': {
      const e = ent();
      const where = ev.idx != null ? `${ch(ev.who, ev.idx)}的` : SIDE[ev.who];
      if (ev.op === 'remove') return `  − ${where}${zone}「${ev.name}」移除`;
      const info = e ? [e.usage != null ? `${e.shield ? '護盾' : '次數'}${e.usage}` : '', e.duration != null ? `回合${e.duration}` : '', e.label ? `〔${e.label}〕` : ''].filter(Boolean).join(' ') : '';
      return `  ${ev.op === 'add' ? '+' : '·'} ${where}${zone}「${ev.name}」${info}`;
    }
    case 'dice': return `  ${SIDE[ev.who]}骰子 ${{ spend: '用掉', gain: '得到', roll: '擲出', reroll: '重擲得到' }[ev.op]} ${ev.values.length} 顆（剩 ${v.players[ev.who].dice.length}）`;
    case 'card': {
      const name = (E.CARD_RULES[ev.id] || {}).name || ev.id;
      const op = { draw: '抓到', create: '生成手牌', toDeck: '生成到牌庫', play: '打出', discard: '捨棄', burn: '手牌滿了，棄置', cost: '費用改變', shock: '附上電擊', return: '放回牌庫' }[ev.op] || ev.op;
      return `  ${SIDE[ev.who]}${op}「${name}」`;
    }
    case 'banner': return `  ★ ${ch(ev.who, ev.idx)}：${ev.name}`;
    case 'prepare': return `  ${ch(ev.who, ev.idx)} 準備技能中（${ev.name}）`;
    case 'declareEnd': return `【${SIDE[ev.who]}】宣布回合結束`;
    case 'phase': return { action: `── 第 ${v.round} 回合 行動階段 ──`, end: '── 結束階段 ──', roundOver: '── 回合結束 ──' }[ev.phase] || '';
    case 'gameover': return `══ ${ev.winner === 0 ? '我方勝利' : ev.winner === 1 ? '對方勝利' : '平手'} ══`;
    case 'log': return `  （${ev.text}）`;
    case 'eventDice': return `  ${SIDE[ev.who]}事件骰子${ev.op === 'roll' ? '擲出' : '重擲'}`;
    case 'equipSticker': return `  ◆ ${SIDE[ev.who]}事件骰子擲到「${ev.name}」，撕下來`;
    case 'equip': return `  ${SIDE[ev.who]}裝備：${ev.name} → ${ev.char}`;
    case 'equipWasted': return `  ${SIDE[ev.who]}裝備貼紙作廢：${ev.name}（沒有角色能裝備）`;
    case 'equipEnter': return `  ◆ ${SIDE[ev.who]}${ev.char}的「${ev.name}」入場`;
  }
  return `  ${ev.t}`;
}

const print = events => { for (const ev of events) { const s = describe(ev); if (s) console.log(s); } };

/* 測試用的事件骰子（兩邊一樣）：誰都能裝的聖遺物，每種一面，空白面也有 */
const TEST_EVENT_DICE = [
  ['gamblers-earrings', 'instructors-cap', null, 'tenacity-of-the-millelith', null, 'adventurers-bandana'],
  ['gilded-dreams', null, 'ornate-kabuto', null, 'exiles-circlet', null],
];

/* ------------------------------------------------------------
   一局：兩邊都用 AI。onEvents 收到每一步的 events
   ------------------------------------------------------------ */
function playMatch(own, opp, seed, onEvents = () => {}, maxRounds = 15) {
  const rand = seeded(seed);
  const g = E.createGame({
    players: [{ name: '我方', chars: own, deck: E.GENERIC_DECK, eventDice: TEST_EVENT_DICE }, { name: '對方', chars: opp, deck: E.GENERIC_DECK, eventDice: TEST_EVENT_DICE }],
    first: 0, rand,
  });
  E.beginMatch(g);
  for (const who of [0, 1]) E.act(g, who, E.aiAction(g, who));
  onEvents(E.takeEvents(g));
  let steps = 0;
  while (g.winner == null && g.round < maxRounds) {
    E.rollPhase(g);
    for (const who of [0, 1]) E.aiReroll(g, who);
    E.startActionPhase(g);
    onEvents(E.takeEvents(g));
    while (g.winner == null && (g.phase === 'action' || g.pending.length)) {
      const who = g.pending.length ? g.pending[0].who : g.turn;
      const a = E.aiAction(g, who);
      if (!a) throw new Error(`卡住了：輪到 ${who}，沒有可以做的事（phase ${g.phase}）`);
      if (!E.act(g, who, a)) throw new Error(`不合法的行動 ${JSON.stringify(a)}`);
      onEvents(E.takeEvents(g));
      if (++steps > 3000) throw new Error('步數太多（無限迴圈？）');
    }
  }
  return g;
}

/* ------------------------------------------------------------
   smoke：一位角色的每個技能用一次，對手是三個木樁（生命 99）；之後木樁打回來、雙方宣布結束跑結束階段兩回合
   ------------------------------------------------------------ */
function smoke(folder) {
  const path = `invokation/${folder}`;
  const def = E.CHAR_RULES[path];
  if (!def) { console.log(`✗ ${folder}：還沒有規則檔`); return false; }
  const info = E.charInfo(path);
  console.log(`\n######## ${info.name}（${folder}）生命 ${info.hp} 充能 ${info.energy} ${info.element}`);
  let ok = true;
  def.skills.forEach((skill, i) => {
    if (skill.type === 'passive' || skill.prepared) return;
    console.log(`\n=== ${skill.name}（${TYPE[skill.type]}）`);
    try {
      const g = E.createGame({
        players: [{ chars: [path, 'Test/Dummy', 'Test/Dummy'], deck: E.GENERIC_DECK }, { chars: ['Test/Dummy', 'Test/Dummy', 'Test/Dummy'], deck: E.GENERIC_DECK }],
        first: 0, rand: seeded(1),
      });
      E.beginMatch(g);
      E.act(g, 0, { type: 'active', to: 0 });
      E.act(g, 1, { type: 'active', to: 0 });
      E.rollPhase(g);
      E.startActionPhase(g);
      const me = g.players[0];
      me.dice = Array(16).fill(6);
      me.chars[0].energy = me.chars[0].maxEnergy;
      E.takeEvents(g);
      const legal = E.legalActions(g, 0).some(a => a.type === 'skill' && a.skill === i);
      if (!legal) { console.log('  （現在不能用：canUse 或費用）'); return; }
      E.act(g, 0, { type: 'skill', skill: i });
      print(E.takeEvents(g));
      /* 對手的木樁普攻一下，再雙方宣布結束、跑兩次結束階段 */
      for (let round = 0; round < 2 && g.winner == null; round++) {
        if (g.phase === 'action' && g.turn === 1) E.act(g, 1, { type: 'skill', skill: 0 });
        for (let k = 0; k < 6 && g.phase === 'action'; k++) {
          const who = g.pending.length ? g.pending[0].who : g.turn;
          E.act(g, who, g.pending.length ? E.aiAction(g, who) : { type: 'end' });
        }
        print(E.takeEvents(g));
        if (g.phase === 'roundOver') {
          E.rollPhase(g);
          g.players[1].dice = Array(16).fill(6);
          E.startActionPhase(g);
          print(E.takeEvents(g));
        }
      }
    } catch (error) {
      ok = false;
      console.log(`  ✗ 出錯：${error.stack.split('\n').slice(0, 4).join('\n    ')}`);
    }
  });
  return ok;
}

/* ------------------------------------------------------------
   指令
   ------------------------------------------------------------ */
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
const [cmd = 'list', ...args] = isMain ? process.argv.slice(2) : [''];
const allFolders = readdirSync(resolve(root, 'art/invokation')).filter(d => existsSync(resolve(root, `art/invokation/${d}/skills.js`)));
const doneFolders = Object.keys(E.CHAR_RULES).filter(p => p.startsWith('invokation/')).map(p => p.slice(11));

/* wiki 的技能：skills.js 裡 normal、skill、burst、passive 的那幾項。
   有幾位的資料沒標種類（kind 是空的），但標籤寫著「元素爆發（花費…）」或說明是「【被動】…」：照標籤、說明補上 */
function wikiSkills(folder) {
  let list = [];
  new Function('SKILLS', read(`art/invokation/${folder}/skills.js`))(l => { list = l; });
  const guess = s => {
    if (s.kind) return s.kind;
    if (/^元素爆發/.test(s.label || '')) return 'burst';
    if ((s.cost || []).some(([kind]) => kind === 'energy') && !/特技/.test(s.label || '')) return 'burst';
    if (/^【被動】/.test(s.label || '') || /^【被動】/.test(s.text || '')) return 'passive';
    return '';
  };
  return list.map(s => Object.assign({}, s, { kind: guess(s) })).filter(s => ['normal', 'skill', 'burst', 'passive'].includes(s.kind));
}

function check(folder) {
  const def = E.CHAR_RULES[`invokation/${folder}`];
  if (!def) return ['還沒有規則檔'];
  const problems = [];
  const wiki = wikiSkills(folder);
  const mine = def.skills.filter(s => !s.prepared);
  for (const type of ['normal', 'skill', 'burst', 'passive']) {
    const a = wiki.filter(s => s.kind === type).length;
    const b = mine.filter(s => s.type === type).length;
    if (a !== b) problems.push(`${TYPE[type] || '被動技能'}：wiki 有 ${a} 個，規則檔有 ${b} 個`);
  }
  const english = wiki.some(s => /[A-Za-z]{3}/.test(s.title));
  const norm = s => (s || '').replace(/[\s·・•]/g, '');
  if (!english) for (const s of mine) if (!wiki.some(w => norm(w.title) === norm(s.name))) problems.push(`技能「${s.name}」在 wiki 找不到同名的`);
  for (const s of def.skills) if (s.type !== 'passive' && typeof s.use !== 'function') problems.push(`技能「${s.name}」沒有 use`);
  const info = E.charInfo(`invokation/${folder}`);
  if (!['cryo', 'hydro', 'pyro', 'electro', 'anemo', 'geo', 'dendro'].includes(info.element)) problems.push(`元素是 ${info.element}（data/card-index.js 沒有的話要在規則檔寫 element）`);
  return problems;
}

if (cmd === 'check') {
  const list = args.length ? args : doneFolders;
  let bad = 0;
  for (const folder of list) {
    const problems = check(folder);
    if (problems.length) { bad++; console.log(`✗ ${folder}：${problems.join('；')}`); }
  }
  if (bad) process.exitCode = 1;
  console.log(bad ? `${bad} 位有問題` : `✓ ${list.length} 位的技能都對得上`);
} else if (cmd === 'list') {
  console.log(`已寫好 ${doneFolders.length}/${allFolders.length}：${doneFolders.join(', ')}`);
  console.log(`還沒寫：${allFolders.filter(d => !doneFolders.includes(d)).join(', ')}`);
} else if (cmd === 'smoke') {
  const list = args.length ? args : doneFolders;
  const bad = list.filter(folder => !smoke(folder));
  if (bad.length) process.exitCode = 1;
  console.log(bad.length ? `\n✗ 有錯：${bad.join(', ')}` : `\n✓ ${list.length} 位都沒有出錯`);
} else if (cmd === 'match') {
  const own = args[0].split(',').map(n => `invokation/${n}`);
  const opp = args[1].split(',').map(n => `invokation/${n}`);
  const g = playMatch(own, opp, Number(args[2]) || 1, print);
  console.log(`回合 ${g.round}，${g.winner === 0 ? '我方' : g.winner === 1 ? '對方' : '沒有人'}勝利`);
} else if (cmd === 'fuzz') {
  const n = Number(args[0]) || 200;
  const base = Number(args[1]) || 1;
  const pool = doneFolders.map(f => `invokation/${f}`);
  let bad = 0, wins = [0, 0, 0], rounds = 0;
  for (let k = 0; k < n; k++) {
    const seed = base + k;
    const rand = seeded(seed * 7919);
    const pick = () => Array.from({ length: 3 }, () => pool[Math.floor(rand() * pool.length)]);
    const own = pick(), opp = pick();
    let tail = [];
    try {
      const g = playMatch(own, opp, seed, events => { tail = tail.concat(events).slice(-25); });
      wins[g.winner === 0 ? 0 : g.winner === 1 ? 1 : 2] += 1;
      rounds += g.round;
    } catch (error) {
      bad += 1;
      const names = list => list.map(p => p.slice(11)).join(',');
      console.log(`\n✗ 種子 ${seed}：${names(own)} 對 ${names(opp)}\n  ${error.stack.split('\n').slice(0, 5).join('\n  ')}`);
      console.log('  最後發生的事：');
      print(tail.slice(-12));
      console.log(`  重現：node tests/rules-test.mjs match ${names(own)} ${names(opp)} ${seed}`);
    }
  }
  if (bad) process.exitCode = 1;
  console.log(`\n${n} 局：出錯 ${bad}；我方勝 ${wins[0]}、對方勝 ${wins[1]}、沒分出勝負 ${wins[2]}；平均 ${(rounds / Math.max(1, n - bad)).toFixed(1)} 回合`);
}

export { E, seeded, playMatch, smoke, TEST_EVENT_DICE };
