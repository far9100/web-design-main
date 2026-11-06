/* ============================================================
   七聖召喚：規則引擎（只管規則，不碰畫面）
   一局的狀態、雙方的行動、傷害和元素反應、狀態／召喚物／支援的觸發、回合的流程。
   所有骰子都當成萬能骰子（使用者的決定：骰子是 1～6 點、先不分元素），所以費用只看顆數。
   角色的技能寫在 js/tcg/chars/<資料夾>.js（defineCharacter），行動牌寫在 js/tcg/action-cards.js（defineCard），
   寫法見 docs/tcg-rules.md。畫面（js/tcg/battle.js）照引擎記下的 events 一步一步播出來：
   每個 event 是一件發生的事（傷害、治療、召喚…）加上那一刻之後的局面（view）。
   沒有用到 DOM，所以也能在 Node 裡跑（tests/rules-test.mjs）
   ============================================================ */

/* ------------------------------------------------------------
   登記：角色、行動牌、共用的狀態和召喚物
   ------------------------------------------------------------ */
const CHAR_RULES = {};       // 'invokation/furina' → 角色的規則
const CARD_RULES = {};       // 行動牌 id → 規則；技能生成的牌是 'invokation/furina#聖俗雜座'
const SHARED = {};           // 共用的狀態、召喚物（元素反應生成的草原核、燃燒烈焰、凍結…）

function defineCharacter(path, def) {
  def.path = path;
  CHAR_RULES[path] = def;
  for (const skill of def.skills || []) skill.scope = path;
  for (const [name, e] of Object.entries(def.entities || {})) Object.assign(e, { name: e.name || name, scope: path });
  for (const [name, card] of Object.entries(def.cards || {})) defineCard(`${path}#${name}`, Object.assign({ name, scope: path }, card));
}

function defineCard(id, def) {
  const shown = typeof TCG !== 'undefined' && TCG.cards && TCG.cards[id];   // 牌名、說明寫在 data/tcg-data.js 的就用那裡的
  def.id = id;
  def.name = def.name || (shown && shown.name) || id;
  def.text = def.text || (shown && shown.text) || '';
  if (def.entity) Object.assign(def.entity, { name: def.entity.name || def.name, scope: def.scope || null });
  CARD_RULES[id] = def;
}

function defineShared(name, def) {
  SHARED[name] = Object.assign(def, { name, scope: null });
}

/* 事件骰子：每位玩家兩顆、各六面，面上貼的是裝備貼紙（下面的 EQUIPS；原本自己擬的事件貼紙 2026-11-06 拿掉了） */
const EVENT_DIE_FACES = 6;
const EVENT_DICE_PER_PLAYER = 2;

/* 事件骰子的裝備貼紙（2026-11-06 使用者訂的；js/tcg/equip/*.js 的 defineEquip）：武器、聖遺物、天賦。
   貼在事件骰子的面上，擲到那一面就撕下來（整場不再出現）：天賦裝到那位角色身上，武器、聖遺物由玩家選一位能裝的角色。
   id → { id, kind（weapon／artifact／talent）, name, text, weapon（武器種類）, character（天賦是哪位角色的）, max, art, card, entity }。
   entity 是裝備本身（kind 'equip'，slot 是種類，同一格只能有一件）；名稱登記成共用的狀態，說明、c.find 都找得到。
   入場時的效果寫 onEquip(c)：進入行動階段時才生效（見 equipEnterSteps），不是擲到的那一刻 */
const EQUIPS = {};
const EQUIP_MAX = { weapon: 2, artifact: 2, talent: 1 };   // 一副牌組（兩顆事件骰子合計）最多貼幾面
const equipIcon = id => `images/equip/${id}.webp`;          // 那張卡的卡圖（長方形；骰面斜著貼、裝備的小圖示都用這張，tools/fetch-equipment.py 抓的）

function defineEquip(id, def) {
  if (SHARED[def.name]) throw new Error(`裝備「${def.name}」和共用的狀態同名`);
  const entity = Object.assign({ kind: 'equip', slot: def.kind, icon: equipIcon(id), text: def.text, equipId: id }, def.entity);
  defineShared(def.name, entity);
  if (def.kind === 'talent') entity.scope = def.character;   // 天賦：用名稱找狀態、召喚物時先找那位角色的
  EQUIPS[id] = Object.assign({ id, max: EQUIP_MAX[def.kind] || 2, art: equipIcon(id), card: equipIcon(id) }, def, { entity });
}

/* 武器種類一律用中文（data/card-index.js 有幾位寫成英文） */
const WEAPON_NAMES = { Sword: '單手劍', Claymore: '雙手劍', Polearm: '長柄武器', Bow: '弓', Catalyst: '法器', 'Other Weapons': '其他武器' };
const weaponName = w => WEAPON_NAMES[w] || w || '';
/* 沒有載入規則檔也查得到（編輯牌組用）：照 data/card-index.js */
const weaponOf = path => weaponName(((typeof CARD_INDEX !== 'undefined' && CARD_INDEX.find(c => c.card === path)) || {}).weapon?.[0]);

/* 這張裝備貼紙在這副牌組（三位角色）裡能不能用：天賦要那位角色在牌組裡，武器要有那種武器的角色；能用就是空字串 */
function equipProblem(id, characters) {
  const def = EQUIPS[id];
  if (!def) return '';
  const chars = (characters || []).filter(Boolean);
  if (def.kind === 'talent' && !chars.includes(def.character)) {
    const who = (typeof CARD_INDEX !== 'undefined' && CARD_INDEX.find(c => c.card === def.character)) || {};
    return `牌組裡沒有${who.name || '這位角色'}`;
  }
  if (def.kind === 'weapon' && !chars.some(path => weaponOf(path) === def.weapon)) return `牌組裡沒有能裝備「${def.weapon}」的角色`;
  return '';
}

/* 牌組的事件骰子整理成兩顆、各六面（空白是 null，沒有定義的裝備、以前的事件貼紙也變成空白） */
function copyEventDice(list) {
  return Array.from({ length: EVENT_DICE_PER_PLAYER }, (_, i) => Array.from({ length: EVENT_DIE_FACES }, (_, k) => {
    const id = list && list[i] ? list[i][k] : null;
    return id && EQUIPS[id] ? id : null;
  }));
}

/* 事件骰子的貼紙不能出戰的原因（可以就是空字串）：超過上限（兩顆合計）、這副牌組用不了（天賦的角色、武器種類） */
function eventDiceProblem(eventDice, characters) {
  const ids = (eventDice || []).flat().filter(Boolean);
  for (const id of new Set(ids)) {
    const def = EQUIPS[id];
    if (!def) continue;
    if (ids.filter(x => x === id).length > def.max) return `「${def.name}」最多只能貼${def.max}面`;
    if (equipProblem(id, characters)) return '牌組中包含無法出戰的卡牌';
  }
  return '';
}

/* 找狀態、召喚物的定義：先找 scope（角色資料夾）自己的 entities，再找共用的；
   也可以寫「資料夾/名稱」（例如 'invokation/furina/沙龍成員'）指定別的角色的，或直接傳定義物件 */
function entityDef(name, scope) {
  if (name && typeof name === 'object') return name;
  const own = scope && CHAR_RULES[scope] && CHAR_RULES[scope].entities;
  if (own && own[name]) return own[name];
  if (SHARED[name]) return SHARED[name];
  const slash = name.lastIndexOf('/');
  if (slash > 0) {
    const other = CHAR_RULES[name.slice(0, slash)];
    const def = other && other.entities && other.entities[name.slice(slash + 1)];
    if (def) return def;
  }
  throw new Error(`找不到狀態或召喚物「${name}」（${scope || '共用'}）`);
}

/* 角色的基本資料：生命值、元素、名字照 data/card-index.js（wiki 的資料），規則檔可以另外寫 hp、energy 蓋過去；
   充能上限是元素爆發費用裡的 energy */
function charInfo(path) {
  const def = CHAR_RULES[path];
  const index = (typeof CARD_INDEX !== 'undefined' && CARD_INDEX.find(c => c.card === path)) || {};
  const burst = (def.skills || []).find(s => s.type === 'burst');
  const energyCost = burst && (burst.cost || []).find(([kind]) => kind === 'energy');
  return {
    name: def.name || index.name || path.split('/').pop(),
    hp: def.hp || index.hp || 10,
    energy: def.energy != null ? def.energy : energyCost ? energyCost[1] : 0,
    element: def.element || index.element || 'physical',
    weapon: weaponName(def.weapon || (index.weapon || [])[0]),
    camp: def.camp || index.camp || [],
  };
}

/* ------------------------------------------------------------
   一局的狀態
     g.players[0] 是我方、[1] 是對方。每一方：
       chars 三位角色、active 出戰角色是第幾位、dice 骰子（點數，全部當萬能）、hand 手牌、deck 牌庫（第 0 張在最上面）、
       combat 出戰狀態、summons 召喚物（最多 4 個）、supports 支援（最多 4 張）、ended 已宣布回合結束
     角色：hp、maxHp、energy、maxEnergy、alive、aura 附著的元素、statuses 角色狀態、equips 裝備、passives 被動技能、vars 自訂
     狀態、召喚物、支援、裝備（以下叫「實體」）：def 定義、usage 可用次數（護盾是護盾值）、duration 持續回合、vars 自訂
   ------------------------------------------------------------ */
const ELEMENTS7 = ['cryo', 'hydro', 'pyro', 'electro', 'anemo', 'geo', 'dendro'];
const MAX_DICE = 16;
const MAX_HAND = 10;
const MAX_SUMMONS = 4;
const MAX_SUPPORTS = 4;

function createGame({ players, first = 0, rand = Math.random, dice = 8 }) {
  const g = {
    round: 0, phase: 'setup', first, turn: first, rand, uid: 0, events: [], pending: [], winner: null, diceCount: dice,
    resume: [],                                   // 被「要玩家選的東西」打斷、還沒做的結算步驟（見 runSteps）
    stats: { defeated: [0, 0], winRound: null },  // 挑戰目標用：各方被擊倒次數、分出勝負的回合
  };
  g.players = players.map((setup, who) => {
    const p = {
      who, name: setup.name || '', chars: [], active: -1, dice: [], hand: [], deck: [], used: [],
      combat: [], summons: [], supports: [], ended: false, flags: {}, vars: {}, legendUsed: false,
    };
    p.chars = setup.chars.map((path, index) => makeChar(g, p, path, index));
    p.deck = (setup.deck || []).map(id => makeCard(g, id));
    p.initial = [...(setup.deck || [])];
    p.eventDice = makeEventDice(setup.eventDice);
    p.equipQueue = [];      // 擲到、撕下來了，還沒決定裝在誰身上的裝備貼紙 { id, die（第幾顆事件骰子）, face }
    p.equipEntered = [];    // 這次擲骰階段裝上的裝備：進入行動階段時發動入場時的效果
    return p;
  });
  return g;
}

/* 第 indices 顆事件骰子朝上那面有裝備貼紙的話就撕下來，放進 equipQueue（撕下的面變空白，整場不再出現）。
   初擲（rollPhase）、重擲（rerollEventDice）之後各一次；不用亂數 */
function revealStickers(g, p, indices) {
  for (const i of indices) {
    const die = p.eventDice[i];
    const id = die && die.face >= 0 ? die.faces[die.face] : null;
    if (!id || !EQUIPS[id]) continue;
    die.faces[die.face] = null;
    p.equipQueue.push({ id, die: i, face: die.face });
    emit(g, 'equipSticker', { who: p.who, die: i, face: die.face, id, name: EQUIPS[id].name });
  }
}

/* 撕下來的裝備可以裝在誰身上（角色的第幾位）：活著的角色裡，武器要同種類（「其他武器」的不能裝），聖遺物誰都可以，天賦只有那位角色 */
function equipTargets(g, who, id) {
  const def = EQUIPS[id];
  if (!def) return [];
  return g.players[who].chars.filter(ch => ch.alive && (def.kind === 'artifact'
    || (def.kind === 'weapon' && ch.weapon === def.weapon) || (def.kind === 'talent' && ch.path === def.character))).map(ch => ch.index);
}

/* 沒有選的時候裝給誰（AI、行動階段開始時還沒選的）：還沒有同一種裝備的優先，再來是出戰角色，再來是前面的；沒人能裝是 null */
function defaultEquipTarget(g, who, id) {
  const list = equipTargets(g, who, id);
  if (!list.length) return null;
  const p = g.players[who];
  const slot = EQUIPS[id].kind;
  const score = i => (p.chars[i].equips.some(e => e.def.slot === slot) ? 0 : 2) + (i === p.active ? 1 : 0);
  return list.reduce((best, i) => (score(i) > score(best) ? i : best), list[0]);
}

/* 處理 equipQueue 的第一張：裝到第 idx 位（不能裝的話照 defaultEquipTarget）；沒人能裝就作廢。
   同一種裝備（同一格）已經有了就先拿掉（同一張也拿掉重裝，入場時的效果會再發動一次）。回傳裝上的裝備（作廢是 null） */
function resolveEquip(g, who, idx = null) {
  const p = g.players[who];
  const item = p.equipQueue.shift();
  if (!item) return null;
  const def = EQUIPS[item.id];
  const list = equipTargets(g, who, item.id);
  const at = list.includes(idx) ? idx : defaultEquipTarget(g, who, item.id);
  if (at == null) {
    emit(g, 'equipWasted', { who, id: item.id, name: def.name });
    return null;
  }
  const ch = p.chars[at];
  const old = ch.equips.find(e => e.def.slot === def.entity.slot);
  if (old) removeEntity(g, old);
  const e = addEntity(g, p, def.entity, ch, { kind: 'equip' });
  if (e) p.equipEntered.push(e);
  emit(g, 'equip', { who, idx: at, id: item.id, name: def.name, char: ch.name });
  return e;
}

/* 進入行動階段時：還沒選的照預設的角色裝上；這次擲骰階段裝上的裝備發動入場時的效果（先手方先、裝上的順序），每件是一步 */
function equipEnterSteps(g) {
  for (const p of g.players) while (p.equipQueue && p.equipQueue.length) resolveEquip(g, p.who, null);
  const steps = [];
  for (const who of [g.first, 1 - g.first]) {
    const p = g.players[who];
    for (const e of (p.equipEntered || []).splice(0)) steps.push(() => {
      if (e.removed || !e.host || !e.host.alive || g.winner != null) return;
      emit(g, 'equipEnter', { who, idx: e.host.index, id: e.def.equipId, name: e.name, char: e.host.name });
      if (e.def.onEquip) e.def.onEquip(ctxOf(g, e));
    });
  }
  return steps;
}

/* 事件骰子：setup.eventDice 是兩顆骰子各六面的裝備貼紙 id（EQUIPS；null 是空白面）。face 是朝上那面（0～5，還沒擲是 -1）。
   牌組裡的事件骰子每一顆都會和元素骰一起擲，空白的也一樣（擲到空白面、撕掉的面沒有效果）；
   第幾顆和牌組裡的第幾顆一樣（骰子的外觀照這個順序，js/tcg/dice.js 的 DIE_LOOKS）。
   比對錄影的 profile、完整對局的情境、對手 AI 不給事件骰子（setup.eventDice 是空的），所以不擲、不用掉亂數，骰子點數照舊 */
function makeEventDice(list) {
  return (list || []).slice(0, EVENT_DICE_PER_PLAYER)
    .map(faces => ({ faces: Array.from({ length: EVENT_DIE_FACES }, (_, i) => (faces && EQUIPS[faces[i]] ? faces[i] : null)), face: -1 }));
}

function makeChar(g, p, path, index) {
  const def = CHAR_RULES[path];
  if (!def) throw new Error(`沒有 ${path} 的規則（js/tcg/chars/）`);
  const info = charInfo(path);
  const ch = {
    uid: ++g.uid, path, def, name: info.name, element: info.element, weapon: info.weapon, camp: info.camp, index, owner: p,
    hp: info.hp, maxHp: info.hp, energy: 0, maxEnergy: info.energy, alive: true, aura: [],
    statuses: [], equips: [], passives: [], vars: {},
  };
  for (const skill of def.skills || []) {
    if (skill.type === 'passive') ch.passives.push(makeEntity(g, Object.assign(skill, { kind: 'passive' }), p, ch));
  }
  if (def.init) def.init(ch);
  return ch;
}

function makeCard(g, id) {
  if (!CARD_RULES[id]) throw new Error(`沒有行動牌「${id}」的規則`);
  return { uid: ++g.uid, id, reduce: 0, raise: 0, shock: 0, vars: {} };
}

function makeEntity(g, def, owner, host, opts = {}) {
  const usage = opts.usage != null ? opts.usage : def.usage != null ? def.usage : null;
  return {
    uid: ++g.uid, def, name: def.name, kind: def.kind, owner, host: host || null,
    usage, duration: opts.duration != null ? opts.duration : def.duration != null ? def.duration : null,
    vars: Object.assign({}, def.vars, opts.vars), round: g.round,
  };
}

const other = (g, p) => g.players[1 - p.who];
const activeOf = p => (p.active >= 0 ? p.chars[p.active] : null);
const aliveChars = p => p.chars.filter(ch => ch.alive);

/* 從 ch 往後（或往前）數，下一位活著的角色 */
function nextChar(ch, step = 1) {
  const list = ch.owner.chars;
  for (let k = 1; k < list.length; k++) {
    const next = list[(ch.index + step * k + list.length * k) % list.length];
    if (next.alive) return next;
  }
  return null;
}

/* ------------------------------------------------------------
   畫面要播的事：每一件記下「發生了什麼」和之後的局面
   ------------------------------------------------------------ */
function emit(g, t, data = {}) {
  g.events.push(Object.assign({ t }, data, { view: viewOf(g) }));
}

function takeEvents(g) {
  const list = g.events;
  g.events = [];
  return list;
}

const seatOf2 = ch => ({ who: ch.owner.who, idx: ch.index });

function entityView(e) {
  return {
    uid: e.uid, name: e.name, kind: e.kind, usage: e.usage, duration: e.duration, scope: e.def.scope,
    slot: e.def.slot || null,                       // 裝備的哪一格：talent／weapon／artifact／technique（角色牌左邊的徽章用）
    shield: Boolean(e.def.shield), hidden: Boolean(e.def.hidden), icon: e.def.icon || null, element: e.def.element || null,
    label: e.def.label ? e.def.label(e) : null,
    desc: typeof e.def.describe === 'function' ? e.def.describe(e) : null,   // 依目前數值寫的說明（例如強化過的霜林聖域）
  };
}

function viewOf(g) {
  return {
    round: g.round, phase: g.phase, turn: g.turn, first: g.first, winner: g.winner,
    pending: g.pending.map(x => ({ who: x.who, kind: x.kind })),
    players: g.players.map(p => ({
      who: p.who, name: p.name, active: p.active, ended: p.ended, dice: [...p.dice],
      chars: p.chars.map(ch => ({
        path: ch.path, name: ch.name, hp: ch.hp, maxHp: ch.maxHp, energy: ch.energy, maxEnergy: ch.maxEnergy,
        alive: ch.alive, aura: [...ch.aura], element: ch.element,
        statuses: ch.statuses.filter(e => !e.def.hidden).map(entityView),
        equips: ch.equips.filter(e => !e.def.hidden).map(entityView),
        label: ch.def.label ? ch.def.label(ch) : null,
      })),
      combat: p.combat.filter(e => !e.def.hidden).map(entityView),
      summons: p.summons.map(entityView),
      supports: p.supports.map(entityView),
      hand: p.hand.map(card => ({
        uid: card.uid, id: card.id, cost: cardCost(card), base: baseCardCost(card), reduce: card.reduce, raise: card.raise, shock: card.shock,
        empowered: Boolean(card.vars.empowered), noTune: Boolean(card.vars.noTune || CARD_RULES[card.id].noTune),
      })),
      deck: p.deck.length,
      eventDice: (p.eventDice || []).map(die => ({ faces: [...die.faces], face: die.face })),
      equipQueue: (p.equipQueue || []).map(x => ({ id: x.id, die: x.die, face: x.face })),
    })),
  };
}

/* ------------------------------------------------------------
   觸發：照官方的順序，從「目前行動的那一方」開始：出戰角色（被動技能 → 裝備 → 角色狀態）→ 後面的角色 →
   出戰狀態 → 召喚物 → 支援；再換另一方。觸發時才列出名單，觸發途中新加的不會收到這一次
   ------------------------------------------------------------ */
function entityOrder(g, firstWho) {
  const list = [];
  for (const who of [firstWho, 1 - firstWho]) {
    const p = g.players[who];
    const n = p.chars.length;
    const start = Math.max(0, p.active);
    for (let k = 0; k < n; k++) {
      const ch = p.chars[(start + k) % n];
      if (ch.alive) list.push(...ch.passives, ...ch.equips, ...ch.statuses);
    }
    list.push(...p.combat, ...p.summons, ...p.supports);
  }
  return list;
}

function dispatch(g, event, payload, firstWho = g.turn) {
  for (const e of entityOrder(g, firstWho)) triggerOne(g, e, event, payload);
  dispatchHand(g, event, payload, firstWho);
}

function triggerOne(g, e, event, payload) {
  if (e.removed || (e.host && !e.host.alive)) return;
  const fn = e.def[event];
  if (typeof fn === 'function') fn.call(e.def, ctxOf(g, e), payload);
}

/* 手牌裡的牌也可以聽：行動牌定義的 inHand: { 事件(c, 資料) {…} }（c.card 是那張牌） */
function dispatchHand(g, event, payload, firstWho) {
  for (const who of [firstWho, 1 - firstWho]) {
    const p = g.players[who];
    for (const card of [...p.hand]) {
      const spec = CARD_RULES[card.id].inHand;
      const fn = spec && spec[event];
      if (typeof fn === 'function' && p.hand.includes(card)) fn.call(spec, cardCtx(g, p, card), payload);
    }
  }
}

/* ------------------------------------------------------------
   可以被打斷的結算：結束階段、行動之後、行動階段開始這些「一連串的效果」拆成步驟依序做。
   做完一步，如果出現要玩家選的東西（挑選、被擊倒後選出戰角色），剩下的步驟就留在 g.resume，
   等 act（pick／active）選完再從斷掉的地方接著做（resumeFlow），前面做過的不會重做。
   一個實體的效果是一步（效果裡面的連鎖仍然一次做完）
   ------------------------------------------------------------ */
function runSteps(g, steps) {
  g.resume.unshift(...steps);
  if (g.draining) return;                          // 已經在做步驟了：插在最前面，外層的迴圈會接著做
  g.draining = true;
  try {
    /* 一次打倒好幾位：先被擊倒的那一方可能還在等選出戰角色，但全員被擊倒就直接分出勝負 */
    while (g.resume.length && g.winner == null) {
      if (g.pending.length && (checkWinner(g) || g.pending.length)) break;
      g.resume.shift()();
    }
  } finally {
    g.draining = false;
  }
}

/* 一步「觸發 event」：真的輪到這一步時才列出名單（和 dispatch 一樣），每個實體再各是一步 */
function dispatchStep(g, event, payload, firstWho) {
  return () => {
    const who = typeof firstWho === 'function' ? firstWho() : firstWho;
    const steps = entityOrder(g, who).map(e => () => triggerOne(g, e, event, payload));
    steps.push(() => dispatchHand(g, event, payload, who));
    g.resume.unshift(...steps);
  };
}

/* 選完了：有被打斷的步驟就接著做，沒有就照常往下走 */
function resumeFlow(g) {
  if (g.resume.length) runSteps(g, []);
  else continueFlow(g);
}

/* ------------------------------------------------------------
   實體：加上去、疊加、用掉次數、移除
   kind：status 角色狀態（host 是角色）、combat 出戰狀態、summon 召喚物、support 支援、equip 裝備（host 是角色）
   定義裡寫 stack: 上限（true 是沒有上限）就是「可疊加」：再加一次會加上可用次數；沒寫 stack 就是重新整理（回到原本的次數和回合）
   ------------------------------------------------------------ */
function zoneOf(p, kind, host) {
  if (kind === 'status') return host.statuses;
  if (kind === 'equip') return host.equips;
  if (kind === 'combat') return p.combat;
  if (kind === 'summon') return p.summons;
  if (kind === 'support') return p.supports;
  throw new Error(`不知道放哪裡：${kind}`);
}

function addEntity(g, p, def, host, opts = {}) {
  const kind = opts.kind || def.kind;
  if ((kind === 'status' || kind === 'equip') && (!host || !host.alive)) return null;
  const list = zoneOf(p, kind, host);
  const found = def.multi ? null : list.find(e => e.def === def);   // multi: true 可以同時有好幾個（各自獨立）
  if (found) {
    const add = opts.usage != null ? opts.usage : def.usage;
    if (def.stack && add != null) found.usage = Math.min(def.stack === true ? Infinity : def.stack, (found.usage || 0) + add);
    else if (add != null) found.usage = Math.max(found.usage || 0, add);
    if (def.duration != null || opts.duration != null) found.duration = opts.duration != null ? opts.duration : def.duration;
    Object.assign(found.vars, opts.vars);
    emit(g, 'entity', { op: 'update', who: p.who, idx: host ? host.index : null, zone: kind, uid: found.uid, name: found.name });
    if (def.onStack) def.onStack(ctxOf(g, found), add);
    return found;
  }
  if (kind === 'summon' && list.length >= MAX_SUMMONS) return null;
  if (kind === 'support' && list.length >= MAX_SUPPORTS) return null;
  if (kind === 'equip' && def.slot) {                    // 同一種裝備（武器、聖遺物、特技）只能有一個
    const old = list.find(e => e.def.slot === def.slot);
    if (old) removeEntity(g, old);
  }
  const e = makeEntity(g, Object.assign(def, { kind: def.kind || kind }), p, host, opts);
  e.kind = kind;
  list.push(e);
  emit(g, 'entity', { op: 'add', who: p.who, idx: host ? host.index : null, zone: kind, uid: e.uid, name: e.name });
  if (def.onAdd) def.onAdd(ctxOf(g, e));
  dispatch(g, 'entityAdded', { entity: e, who: p.who, kind }, p.who);
  return e;
}

function removeEntity(g, e) {
  if (!e || e.removed) return;
  const list = zoneOf(e.owner, e.kind, e.host);
  const i = list.indexOf(e);
  if (i >= 0) list.splice(i, 1);
  e.removed = true;
  emit(g, 'entity', { op: 'remove', who: e.owner.who, idx: e.host ? e.host.index : null, zone: e.kind, uid: e.uid, name: e.name });
  if (e.def.onRemove) e.def.onRemove(ctxOf(g, e, { removing: true }));
  /* 準備技能結束（放出來了或被打斷）：「準備技能期間」才有的狀態（duringPrepare: true）一起移除 */
  if (e.def === SHARED['準備技能'] && e.host) for (const x of e.host.statuses.filter(x => x.def.duringPrepare)) removeEntity(g, x);
  if (e.kind !== 'passive') dispatch(g, 'entityRemoved', { entity: e, who: e.owner.who, kind: e.kind, host: e.host }, e.owner.who);
}

/* 用掉 n 次：到 0 就移除（定義寫 keep: true 的留著）。c.keepUsage（triggerEntity 的「不消耗可用次數」）時不扣 */
function consume(g, e, n = 1) {
  if (!e || e.removed || e.usage == null || e.keepUsage) return;
  e.usage = Math.max(0, e.usage - n);
  if (e.usage <= 0 && !e.def.keep) removeEntity(g, e);
  else emit(g, 'entity', { op: 'update', who: e.owner.who, idx: e.host ? e.host.index : null, zone: e.kind, uid: e.uid, name: e.name });
}

function addUsage(g, e, n = 1) {
  if (!e || e.removed) return;
  const cap = e.def.stack === true ? Infinity : e.def.stack || Infinity;
  e.usage = Math.min(cap, (e.usage || 0) + n);
  emit(g, 'entity', { op: 'update', who: e.owner.who, idx: e.host ? e.host.index : null, zone: e.kind, uid: e.uid, name: e.name });
  if (e.def.onStack) e.def.onStack(ctxOf(g, e), n);
}

/* 一方場上所有的實體（角色狀態、裝備、出戰狀態、召喚物、支援） */
function allEntities(p) {
  const list = [];
  for (const ch of p.chars) list.push(...ch.statuses, ...ch.equips);
  return list.concat(p.combat, p.summons, p.supports);
}

/* ------------------------------------------------------------
   傷害和元素反應
   ------------------------------------------------------------ */
const REACTION_NAMES = {
  melt: '融化', vaporize: '蒸發', overloaded: '超載', superconduct: '超導', electroCharged: '感電', frozen: '凍結',
  swirl: '擴散', crystallize: '結晶', bloom: '綻放', burning: '燃燒', quicken: '原激化',
  lunarCharged: '月感電', lunarBloom: '月綻放', lunarCrystallize: '月結晶',
};
const REACTION_BONUS = {
  melt: 2, vaporize: 2, overloaded: 2, superconduct: 1, electroCharged: 1, frozen: 1, swirl: 0, crystallize: 1,
  bloom: 1, burning: 1, quicken: 1, lunarCharged: 0, lunarBloom: 1, lunarCrystallize: 1,
};

/* 元素 el 打在附著著 aura 的角色身上：回傳 { reaction, with（和哪個元素反應）, aura（之後附著的元素）}。
   冰和草可以同時附著；兩個都在時先和冰反應 */
function react(aura, el) {
  const has = x => aura.includes(x);
  const left = x => aura.filter(a => a !== x);
  const first = (...pairs) => {
    for (const [x, reaction] of pairs) if (has(x)) return { reaction, with: x, aura: left(x) };
    return null;
  };
  switch (el) {
    case 'anemo':
      return first(['cryo', 'swirl'], ['hydro', 'swirl'], ['pyro', 'swirl'], ['electro', 'swirl']) || { aura };
    case 'geo':
      return first(['cryo', 'crystallize'], ['hydro', 'crystallize'], ['pyro', 'crystallize'], ['electro', 'crystallize']) || { aura };
    case 'cryo':
      return first(['pyro', 'melt'], ['hydro', 'frozen'], ['electro', 'superconduct'])
        || { aura: has('dendro') ? ['cryo', 'dendro'] : ['cryo'] };
    case 'hydro':
      return first(['cryo', 'frozen'], ['pyro', 'vaporize'], ['electro', 'electroCharged'], ['dendro', 'bloom']) || { aura: ['hydro'] };
    case 'pyro':
      return first(['cryo', 'melt'], ['hydro', 'vaporize'], ['electro', 'overloaded'], ['dendro', 'burning']) || { aura: ['pyro'] };
    case 'electro':
      return first(['cryo', 'superconduct'], ['pyro', 'overloaded'], ['hydro', 'electroCharged'], ['dendro', 'quicken']) || { aura: ['electro'] };
    case 'dendro':
      return first(['hydro', 'bloom'], ['pyro', 'burning'], ['electro', 'quicken'])
        || { aura: has('cryo') ? ['cryo', 'dendro'] : ['dendro'] };
  }
  return { aura };
}

/* 一次傷害的資料（handler 收到的 d）：
     source 造成傷害的東西（角色、實體或行動牌）、by 角色用技能造成的話是那位角色、from 造成傷害的一方、to 受到傷害的一方、
     target 目標、element 元素（physical 物理、piercing 穿透）、base 原本的數值、value 最後的數值（算完才有）、
     reaction 元素反應、skillType 技能類別（normal、skill、burst；不是技能就是 null）、charged 重擊、plunging 下落攻擊、
     swirl 擴散造成的、summon 召喚物造成的、skill 技能的定義（不是技能是 null）
   增傷：d.add(n)、d.mul(k)、d.half()；減傷：d.reduce(n)、d.immune()；元素附魔：d.setElement(el)；
   穿透傷害平常不吃加成，「造成的穿透傷害+1」這種寫在 piercingBonus handler 用 d.addPiercing(n) */
function makeDamage(c, target, value, element, opts) {
  const src = opts.source || c.entity || c.char || null;
  const d = {
    source: src, by: opts.by !== undefined ? opts.by : (c.info && c.info.skill ? c.char : null),
    from: c.entity && c.entity.originWho != null ? c.g.players[c.entity.originWho] : c.me, to: target.owner, target, element, base: value, value: null, reaction: null, with: null,
    skillType: opts.skillType !== undefined ? opts.skillType : c.info && c.info.skill ? c.info.type : null,
    charged: Boolean(c.info && c.info.charged),
    plunging: Boolean(c.info && c.info.plunging), swirl: Boolean(opts.swirl), summon: Boolean(src && src.kind === 'summon'),
    piercing: element === 'piercing', tags: opts.tags || {}, skill: c.info && c.info.skill ? c.info.skill : null,
    plus: 0, times: 1, halves: 0, cut: 0, bonus: 0, piercePlus: 0,
  };
  d.addPiercing = n => { if (d.piercing) d.piercePlus += n; };
  d.add = n => { if (!d.piercing) d.plus += n; };
  d.mul = k => { if (!d.piercing) d.times *= k; };
  d.half = () => { if (!d.piercing) d.halves += 1; };
  d.reduce = n => { const before = d.value; d.value = Math.max(0, d.value - n); return before - d.value; };
  d.immune = () => { d.value = 0; };
  d.setElement = el => { if (!d.piercing) d.element = el; };
  return d;
}

function dealDamage(g, c, target, value, element = 'physical', opts = {}) {
  if (!target || !target.alive || value == null) return null;
  const d = makeDamage(c, target, value, element, opts);
  const first = d.from.who;
  /* 改目標（例如「改為對X造成傷害」、替出戰角色承受傷害）：handler 改 d.target */
  dispatch(g, 'damageTarget', d, first);
  if (!d.target || !d.target.alive) return null;
  target = d.target;
  d.to = target.owner;
  if (!d.piercing) dispatch(g, 'damageElement', d, first);

  /* 元素反應 */
  if (!d.piercing && ELEMENTS7.includes(d.element)) {
    const r = react(target.aura, d.element);
    target.aura = r.aura;
    if (r.reaction) {
      const info = { reaction: r.reaction, with: r.with, element: d.element, target, from: d.from, damage: d, noEffect: false };
      dispatch(g, 'convertReaction', info, first);
      d.reaction = info.reaction;
      d.noEffect = info.noEffect;                      // handler 寫 r.noEffect = true：不生成原本的東西（例如改召喚豐穰之核）
      d.with = r.with;
      d.bonus += REACTION_BONUS[d.reaction] || 0;
    }
  }
  /* 凍結：受到物理或火元素傷害時 +2，並解除 */
  if (!d.piercing && (d.element === 'physical' || d.element === 'pyro')) {
    const frozen = target.statuses.find(e => e.def === SHARED['凍結']);
    if (frozen) {
      d.bonus += 2;
      removeEntity(g, frozen);
    }
  }

  /* 增傷 → 乘 → 減半（無條件進位） */
  dispatch(g, d.piercing ? 'piercingBonus' : 'damageBonus', d, first);
  d.value = d.piercing ? d.base + d.piercePlus : Math.max(0, d.base + d.bonus + d.plus);
  if (!d.piercing) {
    d.value = Math.ceil(d.value * d.times);
    for (let k = 0; k < d.halves; k++) d.value = Math.ceil(d.value / 2);
    reduceDamage(g, d);
  }

  /* 扣血、擊倒 */
  const hpBefore = target.hp;
  target.hp = Math.max(0, target.hp - d.value);
  d.dealt = hpBefore - target.hp;
  emit(g, 'damage', Object.assign(seatOf2(target), {
    value: d.value, element: d.element, reaction: d.reaction, with: d.with || null, piercing: d.piercing,
    from: d.by ? seatOf2(d.by) : { who: d.from.who, idx: null },
    src: sourceOf(d.source),                       // 召喚物、出戰狀態、支援造成的：畫面讓那張牌動一下
    swirl: d.swirl, skillType: d.skillType,
  }));
  if (d.reaction) emit(g, 'reaction', Object.assign(seatOf2(target), { reaction: d.reaction, name: REACTION_NAMES[d.reaction] }));
  if (target.hp <= 0) checkDefeat(g, target, d);

  if (d.reaction && !d.noEffect) reactionEffects(g, c, d, true);
  dispatch(g, 'afterDamage', d, first);
  if (d.reaction) dispatch(g, 'reaction', d, first);
  return d;
}

const sourceOf = src => (src && src.uid && src.kind && src.def ? { uid: src.uid, zone: src.kind, who: src.owner.who, name: src.name, idx: src.host ? src.host.index : null } : null);

/* 減傷的順序：所附屬的角色狀態 → 出戰狀態（只保護出戰角色，寫 protects: 'all' 的保護全部角色）→ 召喚物、支援（只看 handler）；
   紫盾（reduce: n，每次減 n、用掉 1 次）先，黃盾（shield: true，用護盾值抵消）後 */
function reduceDamage(g, d) {
  const t = d.target;
  const p = t.owner;
  const covers = e => e.kind !== 'combat' || e.def.protects === 'all' || p.active === t.index;
  const layers = [...t.statuses, ...t.equips, ...p.combat].filter(covers);
  /* 紫盾（reduce: n）和 handler 的減傷照順序：受傷角色的狀態、裝備 → 出戰狀態 → 召喚物 → 支援；
     其他地方（別的角色身上的、對方的）有 damageReduce handler 的最後 */
  const ordered = [...t.statuses, ...t.equips, ...p.combat, ...p.summons, ...p.supports];
  const seen = new Set(ordered);
  for (const e of ordered) {
    if (e.removed || (e.host && !e.host.alive)) continue;
    if (typeof e.def.damageReduce === 'function') e.def.damageReduce(ctxOf(g, e), d);
    if (d.value <= 0 || !e.def.reduce || e.def.shield || !covers(e) || e.removed) continue;
    if (e.def.reduceWhen && !e.def.reduceWhen(ctxOf(g, e), d)) continue;
    if (d.reduce(e.def.reduce) > 0 && e.usage != null) consume(g, e);
  }
  for (const e of entityOrder(g, p.who)) {
    if (seen.has(e) || e.removed || (e.host && !e.host.alive) || typeof e.def.damageReduce !== 'function') continue;
    e.def.damageReduce(ctxOf(g, e), d);
  }
  for (const e of layers) {
    if (d.value <= 0) break;
    if (e.removed || !e.def.shield || !(e.usage > 0)) continue;
    const take = Math.min(e.usage, d.value);
    d.value -= take;
    e.usage -= take;
    if (e.usage <= 0 && !e.def.keep) removeEntity(g, e);
    else emit(g, 'entity', { op: 'update', who: p.who, idx: e.host ? e.host.index : null, zone: e.kind, uid: e.uid, name: e.name });
  }
}

/* 元素反應的附帶效果。withDamage 是 false 的話（不透過傷害附著元素）會忽略傷害的部分：
   融化、蒸發、超導、感電沒有效果；凍結、超載、綻放、燃燒、原激化、結晶照樣。
   反應生成的東西給「目標的對手」那一方（通常就是造成傷害的那一方） */
function reactionEffects(g, c, d, withDamage) {
  const t = d.target;
  const side = t.owner;
  const foe = other(g, side);
  const others = () => side.chars.filter(ch => ch.alive && ch !== t);
  switch (d.reaction) {
    case 'superconduct':
    case 'electroCharged':
      if (withDamage) for (const ch of others()) dealDamage(g, c, ch, 1, 'piercing', { by: d.by, source: d.source, skillType: null });
      break;
    case 'swirl':
      if (withDamage) for (const ch of others()) dealDamage(g, c, ch, 1, d.with, { by: d.by, source: d.source, swirl: true, skillType: null });
      break;
    case 'overloaded':
      if (t.alive && side.active === t.index) switchActive(g, side, nextChar(t), { forced: true, cause: 'forced' });
      break;
    case 'frozen':
      if (t.alive) addEntity(g, side, SHARED['凍結'], t);
      break;
    case 'crystallize':
      addEntity(g, foe, SHARED['結晶']);
      break;
    case 'bloom':
      addEntity(g, foe, SHARED['草原核']);
      break;
    case 'burning':
      addEntity(g, foe, SHARED['燃燒烈焰']);
      break;
    case 'quicken':
      addEntity(g, foe, SHARED['激化領域']);
      break;
    case 'lunarCharged':
      addEntity(g, foe, SHARED['雷暴雲']);
      break;
    case 'lunarBloom': {
      const pick = randomOf(g, foe.hand);
      if (pick) changeCost(g, foe, pick, 1);
      break;
    }
    case 'lunarCrystallize':
      createCard(g, foe, '月光的諧律', 'hand');
      break;
  }
}

/* 不透過傷害附著元素 */
function applyElement(g, c, target, el) {
  if (!target || !target.alive || !ELEMENTS7.includes(el)) return;
  const r = react(target.aura, el);
  target.aura = r.aura;
  emit(g, 'aura', Object.assign(seatOf2(target), { element: el, with: r.with || null, aura: [...target.aura] }));
  if (!r.reaction) return;
  const d = { source: c.entity || c.char, by: null, from: c.me, to: target.owner, target, element: el, value: null, reaction: r.reaction, with: r.with, applied: true };
  const info = { reaction: r.reaction, with: r.with, element: el, target, from: c.me, damage: null, noEffect: false };
  dispatch(g, 'convertReaction', info, c.me.who);
  d.reaction = info.reaction;
  d.noEffect = info.noEffect;
  emit(g, 'reaction', Object.assign(seatOf2(target), { reaction: d.reaction, name: REACTION_NAMES[d.reaction] }));
  if (!d.noEffect) reactionEffects(g, c, d, false);
  dispatch(g, 'reaction', d, c.me.who);
}

/* 生命值歸零：先問有沒有「免於被擊倒」（e.prevent(生命值)），沒有就被擊倒 */
function checkDefeat(g, ch, d) {
  const e = { char: ch, damage: d, saved: false, prevent(hp = 1) { if (!e.saved) { e.saved = true; ch.hp = Math.min(ch.maxHp, hp); } } };
  dispatch(g, 'beforeDefeat', e, ch.owner.who);
  if (e.saved) {
    emit(g, 'heal', Object.assign(seatOf2(ch), { value: ch.hp, saved: true }));
    return;
  }
  ch.alive = false;
  ch.hp = 0;
  ch.energy = 0;
  ch.aura = [];
  g.stats.defeated[ch.owner.who] += 1;
  /* 角色自己身上的狀態先知道（「所附屬角色被擊倒後」），再一起移除 */
  for (const x of [...ch.statuses, ...ch.equips]) if (x.def.hostDefeated) x.def.hostDefeated(ctxOf(g, x), { char: ch, damage: d });
  for (const x of [...ch.statuses, ...ch.equips]) removeEntity(g, x);
  emit(g, 'defeated', seatOf2(ch));
  dispatch(g, 'defeated', { char: ch, damage: d }, ch.owner.who);
  if (ch.owner.active === ch.index && aliveChars(ch.owner).length) needActive(g, ch.owner);
}

function needActive(g, p) {
  if (!g.pending.some(x => x.who === p.who && x.kind === 'active')) g.pending.push({ who: p.who, kind: 'active' });
}

function heal(g, c, target, value, opts = {}) {
  if (!target || !target.alive || value <= 0) return 0;
  const h = {
    target, value, from: c.me, source: c.entity || c.char, skill: c.info && c.info.skill ? c.info.skill : null,
    kind: opts.kind || 'normal', canceled: false,
    add(n) { h.value += n; }, cancel() { h.canceled = true; h.value = 0; },
  };
  dispatch(g, 'healBonus', h, c.me.who);
  if (h.canceled) return 0;
  value = Math.max(0, h.value);
  const before = target.hp;
  target.hp = Math.min(target.maxHp, target.hp + value);
  const healed = target.hp - before;
  if (healed <= 0 && !opts.force) return 0;
  emit(g, 'heal', Object.assign(seatOf2(target), { value: healed, src: sourceOf(c.entity) }));
  dispatch(g, 'afterHeal', { target, value: healed, source: c.entity || c.char, from: c.me }, c.me.who);
  return healed;
}

/* ------------------------------------------------------------
   骰子（全部當萬能骰子，只是點數不同）
   ------------------------------------------------------------ */
const rollValue = g => 1 + Math.floor(g.rand() * 6);
const sortValues = dice => [...dice].sort((a, b) => b - a);

/* 付 n 顆：玩家在支付面板指定了哪幾顆（g.payWith，點數）就付那幾顆，沒有指定就用掉點數最小的 */
function payDice(g, p, n) {
  if (n <= 0) {
    if (g.payWith && g.payWith.who === p.who) g.payWith = null;
    return [];
  }
  p.dice = sortValues(p.dice);
  let spent;
  const chosen = g.payWith && g.payWith.who === p.who ? g.payWith.values : null;
  if (chosen && chosen.length === n && takeValues(p.dice, chosen)) {
    spent = [...chosen];
    for (const v of chosen) p.dice.splice(p.dice.indexOf(v), 1);
    g.payWith = null;
  } else {
    spent = p.dice.splice(p.dice.length - n, n);
  }
  emit(g, 'dice', { who: p.who, op: 'spend', values: spent });
  return spent;
}

/* values（點數）是不是都拿得出來（同點數的要有那麼多顆） */
function takeValues(dice, values) {
  const left = [...dice];
  for (const v of values) {
    const i = left.indexOf(v);
    if (i < 0) return false;
    left.splice(i, 1);
  }
  return true;
}

function gainDice(g, p, n, values) {
  const got = [];
  for (let k = 0; k < n && p.dice.length < MAX_DICE; k++) {
    const v = values && values[k] != null ? values[k] : rollValue(g);
    p.dice.push(v);
    got.push(v);
  }
  p.dice = sortValues(p.dice);
  if (got.length) emit(g, 'dice', { who: p.who, op: 'gain', values: got });
  return got;
}

/* ------------------------------------------------------------
   手牌、牌庫
   ------------------------------------------------------------ */
const randomOf = (g, list) => (list.length ? list[Math.floor(g.rand() * list.length)] : null);

function shuffle(g, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(g.rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function baseCardCost(card) {
  return (CARD_RULES[card.id].cost || []).reduce((sum, [kind, n]) => sum + (kind === 'energy' ? 0 : n), 0);
}

function cardCost(card) {
  return Math.max(0, baseCardCost(card) - card.reduce + card.raise);
}

/* 抓 n 張：手牌滿了（10 張）抓到的就直接棄置 */
function drawCards(g, p, n) {
  const got = [];
  const batch = { id: (g.drawBatch = (g.drawBatch || 0) + 1), size: Math.min(n, p.deck.length) };   // 同一次抓的牌：畫面一起展開
  for (let k = 0; k < n && p.deck.length; k++) {
    const card = p.deck.shift();
    if (p.hand.length >= MAX_HAND) {
      emit(g, 'card', { who: p.who, op: 'burn', id: card.id, uid: card.uid, batch: batch.id, size: batch.size });
      continue;
    }
    p.hand.push(card);
    got.push(card);
    emit(g, 'card', { who: p.who, op: 'draw', id: card.id, uid: card.uid, batch: batch.id, size: batch.size });
    const def = CARD_RULES[card.id];
    if (def.onDraw) def.onDraw(cardCtx(g, p, card), card);
    if (def.onEnterHand && p.hand.includes(card)) def.onEnterHand(cardCtx(g, p, card), card);
    dispatch(g, 'enteredHand', { who: p.who, card, how: 'draw' }, p.who);
  }
  if (got.length) dispatch(g, 'drawn', { who: p.who, cards: got }, p.who);
  return got;
}

/* 生成一張牌：where 是 hand 手牌、deck 隨機放進牌庫、top 牌庫頂、bottom 牌庫底。
   行動牌已經從遊戲裡拿掉：技能生成的牌（事件、裝備、支援）不進手牌、牌庫，直接使用（autoPlayCard），where 不管；
   by 是生成這張牌的角色（裝備牌優先裝在他身上） */
function createCard(g, p, nameOrId, where = 'hand', scope, by) {
  const id = CARD_RULES[nameOrId] ? nameOrId : scope && CARD_RULES[`${scope}#${nameOrId}`] ? `${scope}#${nameOrId}` : findCardId(nameOrId);
  if (['event', 'equip', 'support'].includes(CARD_RULES[id].kind)) return autoPlayCard(g, p, id, by);
  const card = makeCard(g, id);
  if (where === 'hand') {
    if (p.hand.length >= MAX_HAND) return null;
    p.hand.push(card);
    emit(g, 'card', { who: p.who, op: 'create', id, uid: card.uid });
    const def = CARD_RULES[id];
    if (def.onEnterHand) def.onEnterHand(cardCtx(g, p, card), card);
    dispatch(g, 'enteredHand', { who: p.who, card, how: 'create' }, p.who);
  } else {
    const at = deckIndex(g, p, where);
    p.deck.splice(at, 0, card);
    emit(g, 'card', { who: p.who, op: 'toDeck', id, uid: card.uid });
  }
  return card;
}

/* 直接使用一張生成的牌：不花骰子、不算一次行動（不換人行動），畫面上和打出的牌一樣在左邊亮一下。
   支援牌放進支援區、裝備牌裝上去，再照 play 結算（和 playCard 一樣）。
   要選目標的自動選：我方先選生成這張牌的角色（by），再選出戰角色；敵方選出戰角色。
   不能打出、只有「抽到時」「進入手牌時」效果的牌（激癒水球、名物點心）就結算那個效果；都沒有就略過。
   同一張牌的效果又生成同名的牌（追影彈打出後再放一張進牌庫）就不再使用，免得無限循環 */
const AUTO_PLAY_DEPTH = 6;

function autoPlayCard(g, p, id, by) {
  const chain = g.autoPlaying || (g.autoPlaying = []);
  if (chain.includes(id) || chain.length >= AUTO_PLAY_DEPTH) return null;
  const def = CARD_RULES[id];
  const card = makeCard(g, id);
  const c = cardCtx(g, p, card);
  const playable = (def.play || def.entity) && (!def.canPlay || def.canPlay(c));
  if (!playable && !def.onDraw && !def.onEnterHand) return null;   // 打不出去（例如噬骸能量塊每回合限1張）：不亮也不結算
  let target = null;
  if (playable && def.target) {
    const side = def.target === 'opp' ? other(g, p) : p;
    const pool = aliveChars(side).filter(ch => !def.canTarget || def.canTarget(c, ch));
    target = pool.find(ch => ch === by) || pool.find(ch => ch === activeOf(side)) || pool[0] || null;
    if (!target) return null;                          // 沒有可以選的目標（例如大家都飽腹了）
  }
  emit(g, 'card', { who: p.who, op: 'play', id, uid: card.uid, auto: true, target: target ? seatOf2(target) : null });
  chain.push(id);
  try {
    c.target = target;
    if (playable) {
      if (def.kind === 'support' && def.entity) c.addSupport(def.entity);
      else if (def.kind === 'equip' && def.entity) c.equip(def.entity, target);
      if (def.play) def.play(c, target);
      dispatch(g, 'cardPlayed', { who: p.who, player: p, card, def, target, auto: true }, p.who);
    } else if (def.onDraw) def.onDraw(c, card);
    else if (def.onEnterHand) def.onEnterHand(c, card);
  } finally {
    chain.pop();
  }
  return card;
}

/* 放進牌庫的位置：'top' 頂部、'bottom' 底部、'deck' 隨機、{ at: n }（從上面數第 n 張的位置，0 是最上面）、{ within: n }（頂部 n 張以內隨機） */
function deckIndex(g, p, where) {
  if (where === 'top') return 0;
  if (where === 'bottom') return p.deck.length;
  if (where && typeof where === 'object' && where.at != null) return Math.min(p.deck.length, Math.max(0, where.at));
  if (where && typeof where === 'object' && where.within != null) return Math.floor(g.rand() * (Math.min(where.within, p.deck.length) + 1));
  return Math.floor(g.rand() * (p.deck.length + 1));
}

function findCardId(name) {
  const id = Object.keys(CARD_RULES).find(key => key === name || key.endsWith(`#${name}`) || CARD_RULES[key].name === name);
  if (!id) throw new Error(`找不到卡牌「${name}」`);
  return id;
}

/* 捨棄手牌（技能、效果造成的；打出不算） */
function discardCard(g, p, card) {
  const i = p.hand.indexOf(card);
  if (i < 0) return;
  p.hand.splice(i, 1);
  emit(g, 'card', { who: p.who, op: 'discard', id: card.id, uid: card.uid });
  const def = CARD_RULES[card.id];
  if (def.onDiscard) def.onDiscard(cardCtx(g, p, card), card);
  dispatch(g, 'discarded', { who: p.who, card }, p.who);
}

/* 費用降低（n > 0）／費用增加（n < 0） */
function changeCost(g, p, card, n) {
  if (n > 0) card.reduce += n;
  else card.raise -= n;
  emit(g, 'card', { who: p.who, op: 'cost', id: card.id, uid: card.uid });
  dispatch(g, 'cardMarked', { who: p.who, card, kind: n > 0 ? 'reduce' : 'raise' }, p.who);
}

/* ------------------------------------------------------------
   切換角色
   ------------------------------------------------------------ */
function switchActive(g, p, to, { forced = false, action = false, cause = action ? 'action' : forced ? 'forced' : 'effect' } = {}) {
  if (!to || !to.alive || p.active === to.index) return false;
  const from = activeOf(p);
  if (from) {
    const prep = from.statuses.find(e => e.def === SHARED['準備技能']);
    if (prep) removeEntity(g, prep);                     // 準備技能被打斷
  }
  p.active = to.index;
  p.flags.plunge = true;                                // 下一個戰鬥行動是普通攻擊的話是下落攻擊
  emit(g, 'switch', { who: p.who, from: from ? from.index : -1, to: to.index, forced });
  dispatch(g, 'afterSwitch', { who: p.who, player: p, from, to, forced, action, cause }, p.who);
  return true;
}

/* ------------------------------------------------------------
   handler 拿到的 c：可以做的事都在這裡（說明見 docs/tcg-rules.md）
   ------------------------------------------------------------ */
class Ctx {
  constructor(g, me, char, entity, info) {
    this.g = g;
    this.me = me;
    this.op = g.players[1 - me.who];
    this.char = char || null;
    this.entity = entity || null;
    this.info = info || null;
  }

  get self() { return this.entity || this.char; }
  get round() { return this.g.round; }
  get active() { return activeOf(this.me); }
  get oppActive() { return activeOf(this.op); }
  get chars() { return this.me.chars; }
  get oppChars() { return this.op.chars; }
  get usage() { return this.entity ? this.entity.usage : null; }
  set usage(v) { if (this.entity) { this.entity.usage = v; this.touch(); } }
  get vars() { return (this.entity || this.char).vars; }
  get skillType() { return this.info ? this.info.type : null; }
  get charged() { return Boolean(this.info && this.info.charged); }
  get plunging() { return Boolean(this.info && this.info.plunging); }
  get dice() { return this.me.dice.length; }
  get hand() { return this.me.hand; }
  get oppHand() { return this.op.hand; }
  get deck() { return this.me.deck; }
  get isActive() { return Boolean(this.char && this.me.active === this.char.index); }

  /* 選角色 */
  alive(side = this.me) { return aliveChars(side); }
  oppAlive() { return aliveChars(this.op); }
  standby(side = this.me) { return aliveChars(side).filter(ch => ch.index !== side.active); }
  oppStandby() { return this.standby(this.op); }
  next(ch = this.active, step = 1) { return ch ? nextChar(ch, step) : null; }
  prev(ch = this.active) { return this.next(ch, -1); }
  /* 受傷最多（缺的生命值最多）、受傷最少、生命值最低、最高；一樣的取出戰角色開始往後數的第一位 */
  pickBy(side, score) {
    const list = aliveChars(side);
    const start = Math.max(0, side.active);
    list.sort((a, b) => score(b) - score(a) || ((a.index - start + 3) % 3) - ((b.index - start + 3) % 3));
    return list[0] || null;
  }
  mostHurt(side = this.me) { return this.pickBy(side, ch => ch.maxHp - ch.hp); }
  leastHurt(side = this.me) { return this.pickBy(side, ch => ch.hp - ch.maxHp); }
  lowestHp(side = this.me) { return this.pickBy(side, ch => -ch.hp); }
  highestHp(side = this.me) { return this.pickBy(side, ch => ch.hp); }
  random(list) { return randomOf(this.g, list); }
  shuffle(list) { return shuffle(this.g, list); }

  /* 傷害、治療、附著 */
  damage(value, element = 'physical', target = this.oppActive, opts = {}) {
    return dealDamage(this.g, this, target, value, element, opts);
  }
  damageAll(value, element = 'physical', opts = {}) {
    const list = aliveChars(this.op);
    const active = this.oppActive;
    list.sort((a, b) => (b === active) - (a === active));
    return list.map(ch => this.damage(value, element, ch, opts));
  }
  damageStandby(value, element = 'piercing', opts = {}) {
    return this.oppStandby().map(ch => this.damage(value, element, ch, opts));
  }
  pierce(value, target = this.oppActive) { return this.damage(value, 'piercing', target); }
  heal(value, target = this.char, opts) { return heal(this.g, this, target, value, opts); }
  healAll(value, side = this.me) { return aliveChars(side).map(ch => this.heal(value, ch)); }
  apply(element, target = this.oppActive) { applyElement(this.g, this, target, element); }

  /* 實體 */
  get scope() { return (this.info && this.info.scope) || (this.entity && this.entity.def.scope) || (this.char && this.char.path) || null; }
  def(name) { return entityDef(name, this.scope); }
  addStatus(name, target = this.char, opts) {
    const e = addEntity(this.g, target.owner, this.def(name), target, Object.assign({ kind: 'status' }, opts));
    // 狀態跟著受附屬角色，但其傷害仍屬於施加效果的一方（例如嚴寒、血梅香）。
    if (e) e.originWho = this.entity && this.entity.originWho != null ? this.entity.originWho : this.me.who;
    return e;
  }
  addCombat(name, opts, side = this.me) { return addEntity(this.g, side, this.def(name), null, Object.assign({ kind: 'combat' }, opts)); }
  addOppCombat(name, opts) { return this.addCombat(name, opts, this.op); }
  summon(name, opts, side = this.me) { return addEntity(this.g, side, this.def(name), null, Object.assign({ kind: 'summon' }, opts)); }
  addSupport(name, opts) { return addEntity(this.g, this.me, this.def(name), null, Object.assign({ kind: 'support' }, opts)); }
  equip(name, target = this.char, opts) { return addEntity(this.g, target.owner, this.def(name), target, Object.assign({ kind: 'equip' }, opts)); }
  /* 找自己這一方（side）場上叫這個名字的實體；寫 target 就只找那位角色身上的 */
  find(name, side = this.me) {
    const def = this.def(name);
    return allEntities(side).find(e => e.def === def) || null;
  }
  findOpp(name) { return this.find(name, this.op); }
  status(name, target = this.char) {
    const def = this.def(name);
    return target ? target.statuses.concat(target.equips).find(e => e.def === def) || null : null;
  }
  has(name, side = this.me) { return Boolean(this.find(name, side)); }
  summons(side = this.me) { return side.summons; }
  remove(e = this.entity) { removeEntity(this.g, e); }
  consume(n = 1, e = this.entity) { consume(this.g, e, n); }
  addUsage(n = 1, e = this.entity) { addUsage(this.g, e, n); }
  touch(e = this.entity) { if (e && !e.removed) emit(this.g, 'entity', { op: 'update', who: e.owner.who, idx: e.host ? e.host.index : null, zone: e.kind, uid: e.uid, name: e.name }); }

  /* 充能、骰子 */
  gainEnergy(n = 1, target = this.char) {
    if (!target || !target.alive) return 0;
    const before = target.energy;
    target.energy = Math.max(0, Math.min(target.maxEnergy, target.energy + n));
    if (target.energy !== before) emit(this.g, 'energy', Object.assign(seatOf2(target), { value: target.energy }));
    return target.energy - before;
  }
  loseEnergy(n = 1, target = this.char) { return -this.gainEnergy(-n, target); }
  /* 生命值上限 +n（同時治療 n 點，照官方的「生命值上限+N」） */
  addMaxHp(n, target = this.char, { heal: alsoHeal = false } = {}) {
    if (!target || !target.alive) return;
    target.maxHp += n;
    if (alsoHeal) target.hp = Math.min(target.maxHp, target.hp + n);
    emit(this.g, 'heal', Object.assign(seatOf2(target), { value: alsoHeal ? n : 0, maxHp: target.maxHp }));
  }
  gainDice(n = 1, values) { return gainDice(this.g, this.me, n, values); }
  loseDice(n = 1) { return payDice(this.g, this.me, Math.min(n, this.me.dice.length)); }

  /* 手牌、牌庫 */
  draw(n = 1, side = this.me) { return drawCards(this.g, side, n); }
  createCard(name, where = 'hand', side = this.me) {
    return createCard(this.g, side, name, where, this.scope, side === this.me ? this.char : null);
  }
  discard(card, side = this.me) { discardCard(this.g, side, card); }
  reduceCost(card, n = 1, side = this.me) { if (card) changeCost(this.g, side, card, n); }
  raiseCost(card, n = 1, side = this.me) { if (card) changeCost(this.g, side, card, -n); }
  /* 賦能保留為卡牌標記；萬能骰測試模式下不改變費用顆數。 */
  empower(card, side = this.me) {
    if (!card || !side.hand.includes(card) || card.vars.empowered) return false;
    card.vars.empowered = true;
    emit(this.g, 'card', { who: side.who, op: 'empower', id: card.id, uid: card.uid });
    dispatch(this.g, 'cardMarked', { who: side.who, card, kind: 'empower' }, side.who);
    return true;
  }
  /* 效果令角色使用技能：不另付費、不額外輪替行動。 */
  useSkill(name, target = this.char, info = {}) {
    const skill = target && target.def.skills.find(s => s.name === name || (s.aliases || []).includes(name));
    if (!skill || !target.alive || blocked(target) || activeOf(target.owner) !== target) return false;
    executeSkill(this.g, target, skill, { info });
    return true;
  }
  shock(card, n = 1, side = this.op) {
    if (!card) return;
    card.shock += n;
    emit(this.g, 'card', { who: side.who, op: 'shock', id: card.id, uid: card.uid });
    dispatch(this.g, 'cardMarked', { who: side.who, card, kind: 'shock' }, side.who);
  }
  /* 手牌放回牌庫（where 同 createCard：'top'、'bottom'、'deck'、{ at }、{ within }） */
  moveToDeck(card, where = 'bottom', side = this.me) {
    const i = side.hand.indexOf(card);
    if (i < 0) return;
    side.hand.splice(i, 1);
    side.deck.splice(deckIndex(this.g, side, where), 0, card);
    emit(this.g, 'card', { who: side.who, op: 'return', id: card.id, uid: card.uid });
  }
  /* 捨棄牌庫頂部 n 張（算是「捨棄」）：回傳捨棄的牌 */
  mill(n = 1, side = this.me) {
    const gone = side.deck.splice(0, n);
    for (const card of gone) {
      emit(this.g, 'card', { who: side.who, op: 'mill', id: card.id, uid: card.uid });
      const def = CARD_RULES[card.id];
      if (def.onDiscard) def.onDiscard(cardCtx(this.g, side, card), card);
      dispatch(this.g, 'discarded', { who: side.who, card, from: 'deck' }, side.who);
    }
    return gone;
  }
  /* 從牌庫抓符合條件的牌（例如「從牌組中抓1張料理牌」） */
  drawWhere(test, n = 1, side = this.me) {
    const got = [];
    for (const card of side.deck.filter(test).slice(0, n)) {
      side.deck.splice(side.deck.indexOf(card), 1);
      side.deck.unshift(card);
      got.push(...drawCards(this.g, side, 1));
    }
    return got;
  }
  /* 牌組一開始有哪些牌（卡牌 id） */
  get initialDeck() { return this.me.initial; }
  /* 這一方的自訂資料（「本場對局中我方累計…」這種跨角色的計數） */
  get pvars() { return this.me.vars; }
  /* 觸發另一個實體的效果（例如「觸發一個隨機召喚物的結束階段效果」）；keepUsage 是不消耗可用次數 */
  triggerEntity(e, event = 'endPhase', { keepUsage = false, payload = {} } = {}) {
    if (!e || e.removed || typeof e.def[event] !== 'function') return;
    e.keepUsage = keepUsage;
    try {
      e.def[event].call(e.def, ctxOf(this.g, e), payload);
    } finally {
      e.keepUsage = false;
    }
  }
  cardCost(card) { return cardCost(card); }
  cardName(card) { return CARD_RULES[card.id].name; }

  /* 切換角色 */
  switchTo(target, side = this.me) { return switchActive(this.g, side, target, { forced: true, cause: side === this.me ? 'effect' : 'forced' }); }
  switchNext(side = this.me) { const a = activeOf(side); return a ? this.switchTo(nextChar(a), side) : false; }
  switchPrev(side = this.me) { const a = activeOf(side); return a ? this.switchTo(nextChar(a, -1), side) : false; }
  /* 交換兩位角色的位置（出戰角色還是同一位） */
  swapPositions(a, b) { swapPositions(this.g, a, b); }
  switchOpp(dir = 'next') { return dir === 'prev' ? this.switchPrev(this.op) : this.switchNext(this.op); }

  /* 夜魂加持：所附屬角色可累積「夜魂值」（最多 2 點，有些角色不同：寫在角色規則的 nightsoulMax）；夜魂值為 0 時退出 */
  nightsoul(target = this.char) { const e = this.status('夜魂加持', target); return e ? e.usage : 0; }
  inNightsoul(target = this.char) { return Boolean(this.status('夜魂加持', target)); }
  enterNightsoul(n = 0, target = this.char) {
    const max = target.def.nightsoulMax || 2;
    const e = this.status('夜魂加持', target) || addEntity(this.g, target.owner, SHARED['夜魂加持'], target, { kind: 'status', usage: 0 });
    if (e && n) { e.usage = Math.min(max, e.usage + n); this.touch(e); }
    if (e) dispatch(this.g, 'nightsoulGain', { char: target, value: n }, target.owner.who);
    return e;
  }
  gainNightsoul(n = 1, target = this.char) {
    const e = this.status('夜魂加持', target);
    if (!e) return 0;
    const max = target.def.nightsoulMax || 2;
    const before = e.usage;
    e.usage = Math.min(max, e.usage + n);
    this.touch(e);
    dispatch(this.g, 'nightsoulGain', { char: target, value: e.usage - before }, target.owner.who);
    return e.usage - before;
  }
  /* 消耗 n 點夜魂值；夠的話回傳 true（到 0 就退出夜魂加持，除非 keep） */
  useNightsoul(n = 1, target = this.char, { keep = false } = {}) {
    const e = this.status('夜魂加持', target);
    const cost = { char: target, value: n, skill: this.info && this.info.skill, source: this.entity };
    dispatch(this.g, 'nightsoulCost', cost, target.owner.who);
    if (!e || e.usage < cost.value) return false;
    if (cost.value === 0) return true;
    n = cost.value;
    e.usage -= n;
    if (e.usage <= 0 && !keep) removeEntity(this.g, e);
    else this.touch(e);
    dispatch(this.g, 'nightsoulUse', { char: target, value: n }, target.owner.who);
    return true;
  }
  exitNightsoul(target = this.char) { const e = this.status('夜魂加持', target); if (e) removeEntity(this.g, e); }

  /* 準備技能：本角色接下來 turns 次輪到我方時，改為直接使用 skill（技能名稱） */
  prepare(skill, turns = 1, target = this.char) {
    const spec = typeof skill === 'object' ? skill : null;
    const name = spec ? spec.name : skill;
    const e = addEntity(this.g, target.owner, SHARED['準備技能'], target, { kind: 'status', vars: { skill: name, spec, left: turns } });
    dispatch(this.g, 'prepareStart', { who: target.owner.who, char: target, skill }, target.owner.who);
    return e;
  }

  /* 次數限制：每回合 max 次（key 區分同一個實體的不同效果）；perMatch 是整局 */
  perRound(key = 'once', max = 1) {
    const vars = this.vars;
    const k = `round:${key}`;
    if (!vars[k] || vars[k].round !== this.g.round) vars[k] = { round: this.g.round, n: 0 };
    if (vars[k].n >= max) return false;
    vars[k].n += 1;
    return true;
  }
  /* 本回合第幾次：每呼叫一次加 1，回傳加完的數字（例如「每回合第三次使用本技能時」） */
  countRound(key) {
    const vars = this.vars;
    const k = `count:${key}`;
    if (!vars[k] || vars[k].round !== this.g.round) vars[k] = { round: this.g.round, n: 0 };
    vars[k].n += 1;
    return vars[k].n;
  }
  usedThisRound(key = 'once') { const v = this.vars[`round:${key}`]; return v && v.round === this.g.round ? v.n : 0; }
  perMatch(key = 'once', max = 1) {
    const vars = this.vars;
    const k = `match:${key}`;
    vars[k] = vars[k] || 0;
    if (vars[k] >= max) return false;
    vars[k] += 1;
    return true;
  }

  /* 畫面：被動技能發動的橫幅；寫進牌局紀錄 */
  banner(name) {
    const ch = this.char;
    emit(this.g, 'banner', { who: this.me.who, idx: ch ? ch.index : null, name: name || (this.entity && this.entity.name) || '' });
  }
  log(text) { emit(this.g, 'log', { who: this.me.who, text }); }
}

function ctxOf(g, e, extra) {
  const c = new Ctx(g, e.owner, e.host, e, null);
  if (extra) Object.assign(c, extra);
  return c;
}

function cardCtx(g, p, card) {
  const c = new Ctx(g, p, activeOf(p), null, { card, scope: CARD_RULES[card.id].scope });
  c.card = card;
  return c;
}

/* 交換兩位角色的位置（角色牌換位置，出戰角色還是同一位） */
function swapPositions(g, a, b) {
  if (!a || !b || a === b || a.owner !== b.owner) return;
  const p = a.owner;
  const activeChar = activeOf(p);
  [p.chars[a.index], p.chars[b.index]] = [b, a];
  [a.index, b.index] = [b.index, a.index];
  if (activeChar) p.active = activeChar.index;
  emit(g, 'swap', { who: p.who, a: a.index, b: b.index });
}

/* ------------------------------------------------------------
   費用：先算原本要幾顆，再問場上的實體要不要減少（cost handler）。
   handler 用 q.reduce(n, 付錢時要做的事) 減費用，用 q.makeFast(…) 讓切換角色變成快速行動；
   「付錢時要做的事」（例如用掉 1 次）只在真的執行時才做，預覽時不做
   ------------------------------------------------------------ */
/* 攻擊的骰子規則：要付幾顆、能不能用都照原版費用；付出去的骰子點數不會加減技能的傷害、治療、護盾（2026-11-05 使用者決定拿掉）。
   點數用在兩個地方：付得出來（點數和，payNeed）、普通攻擊是不是重擊（isChargedPay） */

/* 點數和的限制（取代原版的「元素骰」）：費用裡的元素骰每顆算 4 點、無色／相同（same、any）每顆算 1 點，
   付的骰子點數加起來要 ≥ 這個數。例如普通攻擊 [元素 1, 相同 2] 要 ≥ 4+1+1 = 6；常見的元素戰技 [元素 3] 要 ≥ 12；
   元素爆發的充能不算。減費先扣點數不限的那幾顆，所以元素顆數是 min(元素顆數, 要付的顆數) */
const ELEMENT_POINTS = 4;
const OTHER_POINTS = 1;
function costMatch(cost) {
  return (Array.isArray(cost) ? cost : []).reduce((n, [kind, v]) => n + (ELEMENTS7.includes(kind) ? v : 0), 0);
}
/* 付 need 顆、其中元素骰 match 顆時，點數和要多少 */
const payNeed = (need, match = 0) => {
  const m = Math.min(Math.max(0, match), need);
  return m * ELEMENT_POINTS + (need - m) * OTHER_POINTS;
};
const sumOf = values => values.reduce((a, b) => a + b, 0);
/* values 裡點數最大的 n 顆加起來（手上的骰子最多湊得出多少） */
const topSum = (values, n) => sumOf(sortValues(values).slice(0, n));
const payFits = (values, match) => sumOf(values) >= payNeed(values.length, match);

/* 重擊（2026-11-05 使用者訂的，取代原版「元素骰總數為偶數」）：普通攻擊付出去的骰子點數平均 > 4 就是重擊——
   一般 3 顆的普通攻擊是點數和 > 12（≥ 13）；被減費成 2 顆就是 ≥ 9。
   只有普通攻擊會是重擊（元素戰技、元素爆發不會）；沒有付骰子的普通攻擊（免費、準備技能、效果令角色施放的）不是重擊，
   除非效果自己指定（例如奈芙爾的牌看打牌付的骰子）。
   「重擊時少花費」（可莉、琺露珊、荒瀧一斗、煙緋）：照原本的顆數選骰子、點數要夠重擊，是重擊的話點數最小的那幾顆退回不用付（useSkill） */
const CHARGE_AVG = 4;
const chargeNeed = n => n * CHARGE_AVG + 1;
const isChargedPay = values => Boolean(values && values.length) && sumOf(values) >= chargeNeed(values.length);

/* 從手上的骰子挑 need 顆，點數和 ≥ payNeed（有寫 atLeast 的話也要 ≥ atLeast，例如湊重擊）；拿不出來回傳 null。
   挑「剛好夠」的組合：點數和最小，一樣時最大那顆小的優先（省下大點數） */
function bestPay(dice, need, match = 0, atLeast = 0) {
  if (need <= 0) return [];
  if (dice.length < need) return null;
  const sorted = sortValues(dice);                  // 大到小
  const target = Math.max(payNeed(need, match), atLeast);
  if (topSum(sorted, need) < target) return null;
  let best = null;
  const pick = (start, chosen, sum) => {
    if (chosen.length === need) {
      const max = sorted[chosen[0]];
      if (sum >= target && (!best || sum < best.sum || (sum === best.sum && max < best.max))) best = { idx: [...chosen], sum, max };
      return;
    }
    for (let i = start; i <= sorted.length - (need - chosen.length); i++) {
      if (i > start && sorted[i] === sorted[i - 1]) continue;   // 同點數的不用重複試
      chosen.push(i); pick(i + 1, chosen, sum + sorted[i]); chosen.pop();
    }
  };
  pick(0, [], 0);
  return best.idx.map(i => sorted[i]);
}

/* 技能沒有指定骰子時付哪幾顆（AI、支付面板一打開先選好的）：普通攻擊湊得出重擊就湊（剛好夠重擊的組合），
   湊不出就付剛好夠的；其他技能付剛好夠的 */
function skillPay(dice, need, match, skill) {
  if (skill && skill.type === 'normal' && need > 0) {
    const charged = bestPay(dice, need, match, chargeNeed(need));
    if (charged) return charged;
  }
  return bestPay(dice, need, match);
}

function baseSkillCost(skill) {
  return (skill.cost || []).reduce((sum, [kind, n]) => sum + (kind === 'energy' || kind === 'special' ? 0 : n), 0);
}

function costQuery(g, p, req) {
  const q = Object.assign({ who: p.who, player: p, dice: 0, match: 0, fast: false, commits: [] }, req);
  q.reduce = (n = 1, commit) => {
    const use = Math.min(n, q.dice);
    if (use <= 0) return false;
    q.dice -= use;
    if (commit) q.commits.push(commit);
    return true;
  };
  /* 少花費的是元素骰（「少花費1個X元素」）：骰子少 n 顆，點數門檻裡的元素骰也少 n 顆（payNeed） */
  q.reduceElement = (n = 1, commit) => {
    const use = Math.min(n, q.dice);
    if (use <= 0) return false;
    q.dice -= use;
    q.match = Math.max(0, q.match - use);
    if (commit) q.commits.push(commit);
    return true;
  };
  q.raise = (n, commit) => {
    q.dice += n;
    if (commit) q.commits.push(commit);
  };
  q.makeFast = commit => {
    if (q.fast) return false;
    q.fast = true;
    if (commit) q.commits.push(commit);
    return true;
  };
  dispatch(g, 'cost', q, p.who);
  q.match = Math.min(q.match, q.dice);              // 減費先扣點數不限的那幾顆
  return q;
}

/* charged：當作重擊算費用（「重擊時少花費」）。付錢前還不知道是不是重擊，所以平常都當不是重擊算 */
function skillQuery(g, p, ch, skill, charged = false) {
  const q = costQuery(g, p, {
    kind: 'skill', char: ch, skill, type: skill.type, dice: baseSkillCost(skill), match: costMatch(skill.cost),
    charged: skill.type === 'normal' && charged, plunging: skill.type === 'normal' && Boolean(p.flags.plunge),
  });
  return q;
}

/* 普通攻擊是重擊的話會退回幾顆（「重擊時少花費」；支付面板的說明用） */
function chargeRefund(g, p, ch, skill) {
  if (!ch || !skill || skill.type !== 'normal') return 0;
  return Math.max(0, skillQuery(g, p, ch, skill).dice - skillQuery(g, p, ch, skill, true).dice);
}

function switchQuery(g, p, to) {
  return costQuery(g, p, { kind: 'switch', from: activeOf(p), to, dice: 1 });
}

function cardQuery(g, p, card) {
  return costQuery(g, p, { kind: 'card', card, def: CARD_RULES[card.id], dice: cardCost(card), match: costMatch(CARD_RULES[card.id].cost) });
}

/* ------------------------------------------------------------
   行動：能不能做、做下去
   action：{ type: 'skill', skill: 第幾個技能 } | { type: 'technique' } | { type: 'switch', to: 第幾位 } |
           { type: 'card', uid, target: 第幾位（裝備、要選角色的牌）} | { type: 'end' } | { type: 'active', to }（選出戰角色）
   ------------------------------------------------------------ */
const blocked = ch => ch.statuses.some(e => e.def.blockSkills);

/* 技能的 available(c) 回傳 false：現在沒有這個技能（不顯示，例如形態不同的另一套技能） */
const skillShown = (g, ch, skill) => skill.type !== 'passive' && !skill.prepared && (!skill.available || skill.available(skillCtx(g, ch, skill)));

function skillUsable(g, p, ch, skill) {
  if (!ch || !ch.alive || !skillShown(g, ch, skill)) return false;
  if (blocked(ch)) return false;
  const q = skillQuery(g, p, ch, skill);
  if (!bestPay(p.dice, q.dice, q.match)) return false;          // 骰子不夠，或點數和不夠
  if (skill.type === 'burst' && !skill.energyCost && ch.energy < ch.maxEnergy) return false;
  if (skill.canUse && !skill.canUse(skillCtx(g, ch, skill, q))) return false;
  return true;
}

function techniqueOf(ch) {
  const e = ch && ch.equips.find(x => x.def.technique);
  return e ? e : null;
}

/* 目前可以做的行動（給畫面決定哪些鈕能按、給 AI 挑） */
function legalActions(g, who) {
  const p = g.players[who];
  const pend = g.pending.find(x => x.who === who);
  if (pend && pend.kind === 'active') return aliveChars(p).map(ch => ({ type: 'active', to: ch.index }));
  if (pend && pend.kind === 'pick') return pend.options.map((option, i) => ({ type: 'pick', option: i }));
  if (g.pending.length || g.phase !== 'action' || g.turn !== who || p.ended || g.winner != null) return [];
  const list = [];
  const ch = activeOf(p);
  if (ch) {
    ch.def.skills.forEach((skill, i) => {
      if (!skillUsable(g, p, ch, skill)) return;
      const q = skillQuery(g, p, ch, skill);
      list.push({ type: 'skill', skill: i, dice: q.dice, match: q.match });
    });
    const tech = techniqueOf(ch);
    if (tech && !blocked(ch)) {
      const q = costQuery(g, p, { kind: 'technique', char: ch, entity: tech, dice: baseSkillCost(tech.def.technique) });
      const ok = q.dice <= p.dice.length && (!tech.def.technique.canUse || tech.def.technique.canUse(ctxOf(g, tech)));
      if (ok) list.push({ type: 'technique', dice: q.dice });
    }
  }
  const noSwitch = allEntities(p).some(e => e.def.blockSwitch) || (ch && ch.statuses.some(e => e.def.blockSwitch));
  for (const to of noSwitch ? [] : aliveChars(p)) {
    if (to.index === p.active) continue;
    const q = switchQuery(g, p, to);
    if (q.dice <= p.dice.length) list.push({ type: 'switch', to: to.index, dice: q.dice, fast: q.fast });
  }
  for (const card of p.hand) {
    const def = CARD_RULES[card.id];
    if (def.legend && p.legendUsed) continue;
    const q = cardQuery(g, p, card);
    if (!bestPay(p.dice, q.dice, q.match)) continue;
    const targets = cardTargets(g, p, card);
    if (targets === null) list.push({ type: 'card', uid: card.uid, dice: q.dice, match: q.match });
    else for (const t of targets) list.push({ type: 'card', uid: card.uid, target: t, dice: q.dice, match: q.match });
  }
  /* 元素調和：捨棄 1 張手牌、選 1 顆骰子（快速行動）。所有骰子都當萬能骰，所以骰子的數量和點數都不變，只是捨棄那張牌；
     被賦予「不可調和」（例如伊涅芙在場時被電擊的牌）或規則寫 noTune 的牌不能調和 */
  if (p.dice.length) {
    for (const card of p.hand) {
      if (card.vars.noTune || CARD_RULES[card.id].noTune) continue;
      list.push({ type: 'tune', uid: card.uid, dice: 1 });
    }
  }
  list.push({ type: 'end' });
  return list;
}

/* 為什麼不能做（畫面的提示用）：回傳一句話，可以做就回傳 '' */
function whyNot(g, who, action) {
  const p = g.players[who];
  if (g.winner != null) return '對局已經結束';
  const pend = g.pending.find(x => x.who === who);
  if (g.pending.length && !pend) return '正在等待對方選擇';
  if (pend) return pend.kind === 'active' ? '請先選擇出戰角色' : '請先完成挑選';
  if (g.phase !== 'action') return '現在不是行動階段';
  if (p.ended) return '已宣布回合結束';
  if (g.turn !== who) return '現在輪到對方行動';
  if (legalActions(g, who).some(a => sameAction(a, action))) return '';
  const ch = activeOf(p);
  if (action.type === 'skill' && ch) {
    const skill = ch.def.skills[action.skill];
    if (!skill) return '沒有這個技能';
    if (blocked(ch)) return '出戰角色目前無法使用技能';
    const q = skillQuery(g, p, ch, skill);
    if (q.dice > p.dice.length) return '骰子不足';
    if (!bestPay(p.dice, q.dice, q.match)) return `付的 ${q.dice} 顆骰子點數和要 ≥ ${payNeed(q.dice, q.match)}（目前最多 ${topSum(p.dice, q.dice)}）`;
    if (skill.type === 'burst' && ch.energy < ch.maxEnergy) return '充能不足';
    return '目前無法使用這個技能';
  }
  if (action.type === 'tune') {
    const card = p.hand.find(x => x.uid === action.uid);
    if (card && (card.vars.noTune || CARD_RULES[card.id].noTune)) return '這張牌不可調和';
    if (!p.dice.length) return '沒有骰子可以調和';
  }
  if (action.type === 'card') {
    const card = p.hand.find(x => x.uid === action.uid);
    if (!card) return '手牌中沒有這張牌';
    const q = cardQuery(g, p, card);
    if (q.dice > p.dice.length) return '骰子不足';
    if (!bestPay(p.dice, q.dice, q.match)) return `付的 ${q.dice} 顆骰子點數和要 ≥ ${payNeed(q.dice, q.match)}（目前最多 ${topSum(p.dice, q.dice)}）`;
    const targets = cardTargets(g, p, card);
    if (targets && !targets.length) {
      const def = CARD_RULES[card.id];
      if (def.target === 'own' && aliveChars(p).every(c => c.statuses.some(e => e.name === '飽腹'))) return '我方角色本回合都已經吃飽了';
      return '沒有可以選的目標';
    }
    if (targets && action.target != null && !targets.includes(action.target)) return '不能選這位角色';
    return '目前無法打出這張牌';
  }
  if (action.type === 'switch') {
    if (allEntities(p).some(e => e.def.blockSwitch)) return '目前無法切換角色';
    return '骰子不足';
  }
  return '目前無法這麼做';
}

/* 行動牌要選的目標：null 是不用選；[] 是沒有可以選的（打不出去） */
function cardTargets(g, p, card) {
  const def = CARD_RULES[card.id];
  const c = cardCtx(g, p, card);
  if (def.canPlay && !def.canPlay(c)) return [];
  if (!def.target) return null;
  const pool = def.target === 'opp' ? aliveChars(other(g, p)) : aliveChars(p);
  return pool.filter(ch => !def.canTarget || def.canTarget(c, ch)).map(ch => ch.index);
}

function skillCtx(g, ch, skill, q) {
  return new Ctx(g, ch.owner, ch, null, {
    skill, type: skill.type, scope: skill.scope, charged: q ? q.charged : false, plunging: q ? q.plunging : false,
  });
}

/* 做一個行動：回傳 true 表示做了 */
function act(g, who, action) {
  const p = g.players[who];
  g.depth = 0;
  if (action.type === 'active') return chooseActive(g, who, action.to);
  if (action.type === 'pick') return resolvePick(g, who, action.option, action.values);
  const legal = legalActions(g, who).find(a => sameAction(a, action));
  if (!legal) return false;
  /* 支付面板指定的骰子（點數）：數量要剛好、每顆都要拿得出來，不然整個行動不做（不會少付、重複扣） */
  if (action.pay != null) {
    const need = action.type === 'tune' ? 1 : legal.dice || 0;
    if (!Array.isArray(action.pay) || action.pay.length !== need || !takeValues(p.dice, action.pay)) return false;
    if (!payFits(action.pay, legal.match || 0)) return false;   // 元素那幾顆的點數和不夠
    g.payWith = { who, values: [...action.pay] };
  }
  try {
    if (action.type === 'skill') useSkill(g, p, action.skill);
    else if (action.type === 'technique') useTechnique(g, p);
    else if (action.type === 'switch') doSwitch(g, p, action.to);
    else if (action.type === 'card') playCard(g, p, action.uid, action.target);
    else if (action.type === 'tune') tuneCard(g, p, action.uid, action.pay ? action.pay[0] : null);
    else if (action.type === 'end') declareEnd(g, p);
  } finally {
    g.payWith = null;
  }
  return true;
}

/* 元素調和（快速行動）：捨棄那張牌，選的骰子轉換成出戰角色的元素——
   這個遊戲的骰子都是萬能骰，所以骰子的數量和點數都不變（不會變成增加骰子或重擲） */
function tuneCard(g, p, uid, value) {
  const card = p.hand.find(x => x.uid === uid);
  p.hand.splice(p.hand.indexOf(card), 1);
  const die = value != null ? value : sortValues(p.dice)[p.dice.length - 1];
  emit(g, 'card', { who: p.who, op: 'tune', id: card.id, uid: card.uid });
  emit(g, 'dice', { who: p.who, op: 'tune', values: [die] });
  dispatch(g, 'tuned', { who: p.who, player: p, card, die }, p.who);
  afterAction(g, p, false);
}

const sameAction = (a, b) => a.type === b.type && (a.skill ?? null) === (b.skill ?? null) && (a.to ?? null) === (b.to ?? null)
  && (a.uid ?? null) === (b.uid ?? null) && (a.target ?? null) === (b.target ?? null) && (a.option ?? null) === (b.option ?? null);

function useSkill(g, p, index, { free = false, prepared = false } = {}) {
  const ch = activeOf(p);
  const skill = ch.def.skills[index];
  const q = skillQuery(g, p, ch, skill);
  /* 先付骰子、元素爆發先熄掉充能，再起手（畫面照這個順序播） */
  if (!free) {
    if (!(g.payWith && g.payWith.who === p.who)) {     // 沒有指定骰子（AI）：普通攻擊湊得出重擊就湊，其他付剛好夠的
      g.payWith = { who: p.who, values: skillPay(p.dice, q.dice, q.match, skill) || [] };
    }
    /* 重擊：普通攻擊選的骰子點數平均 > 4。「重擊時少花費」照原本的顆數選，是重擊的話點數最小的那幾顆退回不用付 */
    let pay = q.dice;
    let commits = q.commits;
    const chosen = g.payWith.values;
    if (skill.type === 'normal' && chosen.length === q.dice && isChargedPay(chosen)) {
      q.charged = true;
      const qc = skillQuery(g, p, ch, skill, true);
      if (qc.dice < q.dice) {
        g.payWith.values = sortValues(chosen).slice(0, qc.dice);
        pay = qc.dice;
        commits = qc.commits;
      }
    }
    payDice(g, p, pay);
    commits.forEach(fn => fn());
    if (skill.type === 'burst') {
      if (skill.energyCost) skill.energyCost(skillCtx(g, ch, skill, q));
      else if (ch.energy) { ch.energy = 0; emit(g, 'energy', Object.assign(seatOf2(ch), { value: 0 })); }
    }
  }
  emit(g, 'skill', Object.assign(seatOf2(ch), { name: skill.name, type: skill.type, charged: q.charged }));
  executeSkill(g, ch, skill, { prepared, query: q, emitSkill: false });
  afterAction(g, p, !(skill.fast || q.fast));         // 「此技能為快速行動」：q.makeFast() 或技能寫 fast: true
}

/* 共用技能執行流程，供正常技能、準備技能、雷楔等戰鬥行動牌使用。 */
function executeSkill(g, ch, skill, { prepared = false, query, info: extra = {}, emitSkill = true } = {}) {
  const p = ch.owner;
  const q = query || skillQuery(g, p, ch, skill);
  const info = { who: p.who, player: p, char: ch, skill, type: skill.type, name: skill.name,
    charged: q.charged, plunging: q.plunging, prepared, ...extra };
  if (emitSkill) emit(g, 'skill', Object.assign(seatOf2(ch), { name: skill.name, type: skill.type }));
  if (!prepared) dispatch(g, 'beforeSkill', info, p.who);
  const c = skillCtx(g, ch, skill, info);
  Object.assign(c.info, info);
  skill.use(c);
  if (!prepared && (skill.type === 'normal' || skill.type === 'skill') && !skill.noEnergy) c.gainEnergy(1, ch);
  if (!prepared) dispatch(g, 'afterSkill', info, p.who);
  p.flags.plunge = false;
}

function useTechnique(g, p) {
  const ch = activeOf(p);
  const tech = techniqueOf(ch);
  const spec = tech.def.technique;
  const q = costQuery(g, p, { kind: 'technique', char: ch, entity: tech, dice: baseSkillCost(spec) });
  emit(g, 'skill', Object.assign(seatOf2(ch), { name: spec.name, type: 'technique' }));
  payDice(g, p, q.dice);
  q.commits.forEach(fn => fn());
  spec.use(ctxOf(g, tech, { info: { technique: true, scope: tech.def.scope } }));
  dispatch(g, 'afterTechnique', { who: p.who, char: ch, entity: tech }, p.who);
  p.flags.plunge = false;
  afterAction(g, p, !(spec.fast || q.fast));
}

function doSwitch(g, p, to) {
  const target = p.chars[to];
  const q = switchQuery(g, p, target);
  payDice(g, p, q.dice);
  q.commits.forEach(fn => fn());
  switchActive(g, p, target, { action: true });
  afterAction(g, p, !q.fast);
}

function playCard(g, p, uid, target) {
  const card = p.hand.find(x => x.uid === uid);
  const def = CARD_RULES[card.id];
  const q = cardQuery(g, p, card);
  if (!(g.payWith && g.payWith.who === p.who)) g.payWith = { who: p.who, values: bestPay(p.dice, q.dice, q.match) || [] };
  const paid = payDice(g, p, q.dice);
  q.commits.forEach(fn => fn());
  p.hand.splice(p.hand.indexOf(card), 1);
  if (def.legend) p.legendUsed = true;
  const ch = target != null ? (def.target === 'opp' ? other(g, p) : p).chars[target] : null;
  emit(g, 'card', { who: p.who, op: 'play', id: card.id, uid: card.uid, target: ch ? seatOf2(ch) : null });
  const c = cardCtx(g, p, card);
  c.target = ch;
  c.paid = paid;                                     // 打這張牌付出去的骰子點數
  if (def.kind === 'support' && def.entity) c.addSupport(def.entity);
  else if (def.kind === 'equip' && def.entity) c.equip(def.entity, ch);
  if (def.play) def.play(c, ch);
  dispatch(g, 'cardPlayed', { who: p.who, player: p, card, def, target: ch }, p.who);
  afterAction(g, p, Boolean(def.combat));
}

/* 宣布回合結束：先宣布的下一回合先手；兩邊都宣布了就進入結束階段 */
function declareEnd(g, p) {
  const foe = other(g, p);
  p.ended = true;
  if (!foe.ended) g.first = p.who;
  emit(g, 'declareEnd', { who: p.who });
  dispatch(g, 'declareEnd', { who: p.who, player: p }, p.who);
  afterAction(g, p, true);
}

/* 一個行動做完：看有沒有角色被擊倒要選新的出戰角色、分出勝負，再決定輪到誰 */
function afterAction(g, p, combat) {
  /* 被擊倒要選新的出戰角色時，在這裡停下，選完才觸發「行動後」、換人行動 */
  runSteps(g, [
    () => checkWinner(g),
    dispatchStep(g, 'afterAction', { who: p.who, combat }, p.who),
    () => checkWinner(g),
    () => {
      if (!combat) return;
      g.turnKey = (g.turnKey || 0) + 1;              // 每個戰鬥行動之後都是新的「輪到某一方行動」
      const foe = other(g, p);
      if (!foe.ended) g.turn = foe.who;
      else if (p.ended) g.turn = foe.who;
    },
    () => continueFlow(g),
  ]);
}

function checkWinner(g) {
  if (g.winner != null) return true;
  const lost = g.players.map(p => aliveChars(p).length === 0);
  if (!lost[0] && !lost[1]) return false;
  g.winner = lost[0] && lost[1] ? -1 : lost[0] ? 1 : 0;
  g.stats.winRound = g.round;
  g.phase = 'over';
  g.pending = [];
  g.resume = [];
  emit(g, 'gameover', { winner: g.winner });
  return true;
}

/* 沒有要選的東西時往下走：兩邊都宣布結束 → 結束階段；輪到的人正在準備技能 → 直接放出來 */
function continueFlow(g) {
  if (g.preview) return;                           // 預覽只看這一個行動本身的結果
  for (let guard = 0; guard < 20; guard++) {
    if (g.pending.length || g.winner != null || g.phase !== 'action') return;
    if (g.players.every(p => p.ended)) { endPhase(g); return; }
    const p = g.players[g.turn];
    if (p.ended) { g.turn = 1 - g.turn; continue; }
    if (g.startedTurn !== `${g.round}:${g.turnKey || 0}`) {      // 輪到這一方行動時（每次輪到只觸發一次）
      g.startedTurn = `${g.round}:${g.turnKey || 0}`;
      dispatch(g, 'turnStart', { who: p.who, player: p }, p.who);
      if (g.pending.length || g.winner != null) return;
    }
    const ch = activeOf(p);
    const prep = ch && ch.statuses.find(e => e.def === SHARED['準備技能']);
    if (!prep) return;
    prep.vars.left -= 1;
    if (prep.vars.left > 0) {                          // 還在準備：跳過這一次行動
      emit(g, 'prepare', Object.assign(seatOf2(ch), { name: prep.vars.skill }));
      const foe = other(g, p);
      if (!foe.ended) g.turn = foe.who;
      continue;
    }
    removeEntity(g, prep);
    const skill = prep.vars.spec || ch.def.skills.find(s => s.name === prep.vars.skill);
    if (!skill || blocked(ch)) continue;
    executeSkill(g, ch, skill, { prepared: true });
    afterAction(g, p, true);
    return;
  }
}

/* ------------------------------------------------------------
   要玩家選的東西：被擊倒後選新的出戰角色、「挑選」一張牌
   ------------------------------------------------------------ */
function chooseActive(g, who, to) {
  const p = g.players[who];
  const ch = p.chars[to];
  if (!ch || !ch.alive) return false;
  const i = g.pending.findIndex(x => x.who === who && x.kind === 'active');
  if (i < 0) return false;
  g.pending.splice(i, 1);
  if (p.active < 0) {                                    // 開局選出戰角色
    p.active = to;
    emit(g, 'active', { who, idx: to });
    return true;
  }
  switchActive(g, p, ch, { forced: true, cause: 'defeat' });
  resumeFlow(g);
  return true;
}

/* 挑選：options 是卡牌名稱（或任何東西），選了之後呼叫 then(c, 選到的) */
function requestPick(g, c, options, then) {
  g.pending.push({ who: c.me.who, kind: 'pick', options, then, ctx: c });
}

function resolvePick(g, who, i, values = []) {
  const k = g.pending.findIndex(x => x.who === who && x.kind === 'pick');
  if (k < 0 || !Number.isInteger(i) || i < 0 || i >= g.pending[k].options.length) return false;
  const [pend] = g.pending.splice(k, 1);
  const option=pend.options[i];
  const picked=option && option.reroll ? {...option,values:values.slice(0,g.players[who].dice.length)} : option;
  pend.then(pend.ctx, picked);
  dispatch(g, 'picked', { who, option: pend.options[i] }, who);
  resumeFlow(g);
  return true;
}

Ctx.prototype.pick = function (options, then) { requestPick(this.g, this, options, then); };

/* ------------------------------------------------------------
   一局的流程（畫面依序呼叫）：
     beginMatch → 換牌（redraw）→ 選出戰角色（act 'active'）→
     每回合：rollPhase → 重擲（reroll）→ startActionPhase（第一回合先發動「戰鬥開始時」）→ 雙方輪流 act … →
     都宣布結束後引擎自己做 endPhase → 下一回合的 rollPhase
   ------------------------------------------------------------ */
/* 行動牌已經拿掉：開局不抓牌，直接等雙方選出戰角色 */
function beginMatch(g) {
  for (const p of g.players) shuffle(g, p.deck);
  for (const p of g.players) g.pending.push({ who: p.who, kind: 'active' });
}

/* 替換手牌：放回牌庫、洗牌，再抓一樣多張 */
function redraw(g, who, uids, { order = [] } = {}) {
  const p = g.players[who];
  const back = p.hand.filter(card => uids.includes(card.uid));
  if (!back.length) return [];
  p.hand = p.hand.filter(card => !back.includes(card));
  for (const card of back) emit(g, 'card', { who, op: 'return', id: card.id, uid: card.uid });
  p.deck.push(...back);
  shuffle(g, p.deck);
  /* 盡量不要抓回同一張 */
  const ids = back.map(card => card.id);
  p.deck.sort((a, b) => ids.includes(a.id) - ids.includes(b.id));
  // 驗收可指定替換牌順序，仍取用真正的牌庫物件；一般對局不傳入。
  const top=[];
  for(const id of order){const i=p.deck.findIndex(card=>card.id===id);if(i>=0)top.push(...p.deck.splice(i,1));}
  p.deck.unshift(...top);
  return drawCards(g, p, back.length);
}

function rollPhase(g) {
  g.round += 1;
  g.phase = 'roll';
  for (const p of g.players) {
    p.ended = false;
    p.flags = {};
    const roll = { who: p.who, count: g.diceCount, fixed: [] };
    dispatch(g, 'rollPhase', roll, p.who);
    p.dice = sortValues([...roll.fixed, ...Array.from({ length: Math.max(0, roll.count - roll.fixed.length) }, () => rollValue(g))]);
    emit(g, 'dice', { who: p.who, op: 'roll', values: [...p.dice] });
    p.eventDice = p.eventDice || [];
    for (const die of p.eventDice) die.face = Math.floor(g.rand() * EVENT_DIE_FACES);
    if (p.eventDice.length) emit(g, 'eventDice', { who: p.who, op: 'roll', faces: p.eventDice.map(die => die.face) });
    p.equipQueue = [];
    p.equipEntered = [];
    revealStickers(g, p, p.eventDice.map((_, i) => i));   // 擲到裝備貼紙的面：撕下來（要裝給誰在擲骰畫面選）
  }
}

/* 重擲事件骰子：indices 是要重擲第幾顆（每回合在重擲骰子時一起決定），回傳重擲後朝上的面；擲到裝備貼紙一樣撕下來 */
function rerollEventDice(g, who, indices) {
  const p = g.players[who];
  const list = [...new Set(indices)].filter(i => p.eventDice && p.eventDice[i]);
  for (const i of list) p.eventDice[i].face = Math.floor(g.rand() * EVENT_DIE_FACES);
  if (list.length) emit(g, 'eventDice', { who, op: 'reroll', dice: list, faces: p.eventDice.map(die => die.face) });
  revealStickers(g, p, list);
  return list.map(i => p.eventDice[i].face);
}

/* 重擲：values 是要重擲的骰子的點數（同點數的骰子都一樣，所以用點數挑） */
function reroll(g, who, values) {
  const p = g.players[who];
  const left = [...p.dice];
  for (const v of values) {
    const i = left.indexOf(v);
    if (i >= 0) left.splice(i, 1);
  }
  const fresh = values.map(() => rollValue(g));
  p.dice = sortValues([...left, ...fresh]);
  emit(g, 'dice', { who, op: 'reroll', values: fresh });
  return fresh;
}

/* 行動階段開始。第一次的時候先發動「戰鬥開始時」（對局開始時）的效果：影片裡是擲完骰子、進入行動階段時才發動 */
function startActionPhase(g) {
  g.phase = 'action';
  g.turn = g.first;
  const steps = equipEnterSteps(g);                // 擲骰階段裝上的裝備：入場時的效果（還沒選的先照預設的角色裝上），比「戰鬥開始時」、「行動階段開始時」都早
  if (!g.battleStarted) {
    g.battleStarted = true;
    steps.push(dispatchStep(g, 'battleStart', {}, g.first));
  }
  steps.push(() => transfigure(g), () => emit(g, 'phase', { phase: 'action' }),
    dispatchStep(g, 'actionPhaseStart', {}, g.first), () => continueFlow(g));
  runSteps(g, steps);
}

/* 元素變化牌先由牌庫取入手牌，再棄置並生成支援；不支付印刷費用。 */
function transfigure(g) {
  for (const who of [g.first, 1 - g.first]) {
    const p = g.players[who];
    const at = p.deck.findIndex(card => {
      const def = CARD_RULES[card.id];
      return def.transfiguration && p.supports.length < 4 && def.transfiguration(p);
    });
    if (at >= 0 && p.hand.length < MAX_HAND) {
      const card = p.deck.splice(at, 1)[0];
      const def = CARD_RULES[card.id];
      p.hand.push(card);
      emit(g, 'card', { who, op: 'draw', id: card.id, uid: card.uid });
      p.hand.splice(p.hand.indexOf(card), 1);
      emit(g, 'card', { who, op: 'transform', id: card.id, uid: card.uid });
      addEntity(g, p, def.entity, null, { kind: 'support' });
      // 所有數字骰皆為萬能骰，轉換只發出視覺事件，不改骰數／點數。
      emit(g, 'dice', { who, op: 'convert', values: p.dice.slice(0, 4) });
    }
  }
}

/* 結束階段：先手方的效果先結算 → 手牌裡的電擊 → 雙方各抓 2 張 → 持續回合 -1 → 回合結束。
   每個效果是一步：中間要挑選或出戰角色被擊倒要換人時停下，選完才接著做（後面的傷害打在新的出戰角色身上） */
function endPhase(g) {
  g.phase = 'end';
  emit(g, 'phase', { phase: 'end' });
  const shockSteps = () => {
    const steps = [];
    for (const who of [g.first, 1 - g.first]) {
      const p = g.players[who];
      for (const card of [...p.hand]) steps.push(() => {
        if (!card.shock || !p.hand.includes(card)) return;
        const c = new Ctx(g, other(g, p), null, null, null);
        const ch = c.highestHp(p);
        if (ch) dealDamage(g, c, ch, card.shock, 'piercing', { source: null, by: null });
      });
    }
    g.resume.unshift(...steps);
  };
  runSteps(g, [
    dispatchStep(g, 'endPhase', {}, g.first),
    shockSteps,
    () => checkWinner(g),                          // 行動牌已經拿掉：結束階段不抓牌
    () => {
      for (const p of g.players) {
        for (const e of allEntities(p)) {
          if (e.duration == null || e.removed) continue;
          e.duration -= 1;
          if (e.duration <= 0) removeEntity(g, e);
          else emit(g, 'entity', { op: 'update', who: p.who, idx: e.host ? e.host.index : null, zone: e.kind, uid: e.uid, name: e.name });
        }
      }
    },
    dispatchStep(g, 'roundEnd', {}, g.first),
    () => {
      if (checkWinner(g)) return;
      g.phase = 'roundOver';
      emit(g, 'phase', { phase: 'roundOver' });
    },
  ]);
}

/* ------------------------------------------------------------
   預覽：在一份複製的局面上做一次 action，回傳會發生什麼（真正的局面、亂數都不動）。
   用到亂數的話（隨機目標、隨機手牌…）結果標成 uncertain；要挑選的話 needsPick
   ------------------------------------------------------------ */
function cloneGame(g) {
  const seen = new Map();
  const copy = (x, key) => {
    if (x === null || typeof x !== 'object') return x;
    if (key === 'def' || key === 'skill' || key === 'spec' || key === 'ctx' || key === 'then') return x;   // 規則定義共用，不複製
    if (seen.has(x)) return seen.get(x);
    if (Array.isArray(x)) {
      const out = [];
      seen.set(x, out);
      x.forEach((v, i) => { out[i] = copy(v); });
      return out;
    }
    const out = Object.create(Object.getPrototypeOf(x));
    seen.set(x, out);
    for (const k of Object.keys(x)) out[k] = copy(x[k], k);
    return out;
  };
  const clone = copy(g);
  clone.events = [];
  return clone;
}

function previewAction(g, who, action) {
  if (g.pending.length || g.resume.length) return null;
  const sim = cloneGame(g);
  let a = 0x2545F491;
  let random = false;
  sim.rand = () => {                               // 固定種子：預覽每次都一樣，也不會用掉真正的亂數
    random = true;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  sim.preview = true;
  let ok = false;
  try {
    ok = act(sim, who, action);
  } catch (error) {
    return { ok: false, error: String(error && error.message || error) };
  }
  if (!ok) return { ok: false };
  const events = takeEvents(sim);
  const chars = [];
  for (const p of g.players) {
    p.chars.forEach((ch, idx) => {
      const after = sim.players[p.who].chars[idx];
      const damage = events.filter(e => e.t === 'damage' && e.who === p.who && e.idx === idx);
      const heals = events.filter(e => e.t === 'heal' && e.who === p.who && e.idx === idx && e.value > 0);
      /* 附著的變化（確認畫面目標上方的元素預覽，錄影 265.8）：打進去的元素、第一個反應的兩個元素、最後剩下的附著
         （照那一刻的局面記錄，被擊倒時清掉附著之前的樣子） */
      const touch = events.filter(e => e.who === p.who && e.idx === idx
        && (e.t === 'aura' || (e.t === 'damage' && !e.piercing && ELEMENTS7.includes(e.element))));
      const reacted = touch.find(e => e.with);
      const change = {
        who: p.who, idx, hp: after.hp - ch.hp, energy: after.energy - ch.energy, defeated: ch.alive && !after.alive,
        damage: damage.map(e => ({ value: e.value, element: e.element, reaction: e.reaction, piercing: e.piercing, src: e.src })),
        heal: heals.reduce((n, e) => n + e.value, 0),
        aura: touch.length ? {
          before: [...ch.aura], applied: touch.map(e => e.element),
          react: reacted ? [reacted.with, reacted.element] : null,
          after: [...touch[touch.length - 1].view.players[p.who].chars[idx].aura],
        } : null,
      };
      if (change.hp || change.energy || change.defeated || damage.length || change.heal || change.aura) chars.push(change);
    });
  }
  const own = sim.players[who];
  /* 預覽停在未決的選擇（挑選、被擊倒後選出戰角色）：那之後的結算（選完才做的效果、行動後的觸發）都不在結果裡 */
  const waits = sim.pending.map(x => ({ who: x.who, kind: x.kind }));
  return {
    ok: true, uncertain: random, needsPick: sim.pending.some(x => x.kind === 'pick'), waits, incomplete: waits.length > 0 || sim.resume.length > 0, chars,
    dice: own.dice.length - g.players[who].dice.length, hand: own.hand.length - g.players[who].hand.length,
    reactions: events.filter(e => e.t === 'reaction').map(e => ({ who: e.who, idx: e.idx, name: e.name })),
    entities: events.filter(e => e.t === 'entity' && e.op === 'add').map(e => ({ who: e.who, zone: e.zone, name: e.name })),
  };
}

/* ------------------------------------------------------------
   共用的狀態、召喚物
   ------------------------------------------------------------ */
defineShared('凍結', {
  kind: 'status', duration: 1, blockSkills: true, element: 'cryo',
  text: '角色無法使用技能。（持續到回合結束）\n角色受到火元素傷害或物理傷害時，移除此效果，使該傷害+2',
});

defineShared('結晶', {
  kind: 'combat', usage: 1, stack: 2, shield: true, element: 'geo',
  text: '為我方出戰角色提供1點護盾。（可疊加，最多疊加到2點）',
});

defineShared('草原核', {
  kind: 'combat', usage: 1, element: 'dendro',
  text: '我方對敵方出戰角色造成火元素傷害或雷元素傷害時，傷害值+2。\n可用次數：1',
  damageBonus(c, d) {
    if (d.from === c.me && d.target === c.oppActive && (d.element === 'pyro' || d.element === 'electro')) {
      d.add(2);
      c.consume();
    }
  },
});

defineShared('激化領域', {
  kind: 'combat', usage: 2, element: 'dendro',
  text: '我方對敵方出戰角色造成雷元素傷害或草元素傷害時，傷害值+1。\n可用次數：2',
  damageBonus(c, d) {
    if (d.from === c.me && d.target === c.oppActive && (d.element === 'electro' || d.element === 'dendro')) {
      d.add(1);
      c.consume();
    }
  },
});

defineShared('燃燒烈焰', {
  kind: 'summon', usage: 1, stack: 2, element: 'pyro',
  text: '結束階段：造成1點火元素傷害。\n可用次數：1（可疊加，最多疊加到2次）',
  endPhase(c) {
    c.damage(1, 'pyro');
    c.consume();
  },
});

/* 月感電生成的雷暴雲：入場或可用次數增加時，賦予敵方隨機 1 張手牌電擊 */
defineShared('雷暴雲', {
  kind: 'summon', usage: 1, stack: true, element: 'electro',
  text: '結束階段：造成2點雷元素傷害。\n可用次數：1（可疊加，沒有上限）\n入場或可用次數增加時，賦予敵方隨機1張手牌電擊。',
  onAdd(c) { c.shock(c.random(c.oppHand)); },
  onStack(c) { c.shock(c.random(c.oppHand)); },
  endPhase(c) {
    c.damage(c.vars.damage || 2, 'electro');
    c.consume();
  },
});

/* 夜魂加持：usage 是夜魂值 */
defineShared('夜魂加持', {
  kind: 'status', usage: 0, keep: true, element: 'nightsoul',
  text: '所附屬角色可累積「夜魂值」。（最多累積到2點）\n夜魂值為0時，退出夜魂加持。',
});

/* 準備技能：vars.skill 是要放的技能，vars.left 是還要輪到幾次 */
defineShared('準備技能', {
  kind: 'status', hidden: false,
  text: '輪到我方行動時，如果出戰角色正在準備技能，就直接使用那個技能；切換到後臺會打斷準備。',
  label: e => e.vars.skill,
});

/* 月結晶生成的牌：召喚月轉時軌，已經在場上的話可用次數 +1 */
defineCard('月光的諧律', {
  name: '月光的諧律', kind: 'event', cost: [['same', 0]],
  text: '召喚1個月轉時軌。如果月轉時軌已在場上，則使其可用次數+1。',
  play(c) {
    const found = c.find('月轉時軌');
    if (found) c.addUsage(1, found);
    else c.summon('月轉時軌');
  },
});

defineShared('月轉時軌', {
  kind: 'summon', usage: 1, stack: true, element: 'geo',
  text: '結束階段：造成1點岩元素傷害。\n可用次數：1（可疊加，沒有上限）',
  endPhase(c) {
    c.damage(1, 'geo');
    c.consume();
  },
});
