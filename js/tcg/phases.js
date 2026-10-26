/* ============================================================
   七聖召喚：對局的流程和操作
     VS 載入 → 發牌、初始手牌（替換）→ 收進手牌 → 選出戰角色 → 回合開始 → 擲骰 → 重擲骰子 →
     行動階段（雙方輪流行動，直到都宣布回合結束）→ 結束階段 → 下一回合… → 對局勝利／失敗（或中途放棄）
   規則由 js/tcg/engine.js 決定（角色的技能在 js/tcg/chars/），對局本身的畫面和操作在 js/tcg/battle.js；
   這個檔案是各個畫面（VS、換牌、選角色、擲骰、選單、失敗）的演出。註解裡括號中的秒數是參考影片的時間點。
   要在 render.js、fx.js、dice.js、engine.js 之後載入；startMatch() 由 js/flow.js 在選了「對局」選項時呼叫
   ============================================================ */
const MATCH = TCG.match;
const $tcg = selector => tcgRoot.querySelector(selector);

/* 每個畫面要顯示哪些東西（data-part 的名稱）；沒列到的都會藏起來。
   OVERLAYS 是疊在上面、另外開關的，不受畫面切換影響 */
const PHASE_PARTS = {
  vs:       ['board', 'vs'],
  deal:     ['board', 'vs', 'decks', 'hand', 'firstTag', 'mulligan'],   // VS 還蓋在上面，0.3 秒後才收掉
  mulligan: ['board', 'decks', 'oppHand', 'hand', 'dim', 'firstTag', 'peek', 'mulligan'],
  replace:  ['board', 'decks', 'oppHand', 'hand', 'mulligan'],
  handoff:  ['board', 'decks', 'oppHand', 'hand'],
  pick:     ['board', 'decks', 'oppHand', 'firstTag', 'log', 'menu', 'fields', 'hand', 'deploy'],
  deployed: ['board', 'decks', 'oppHand', 'log', 'menu', 'fields', 'hand'],
  turn:     ['board', 'decks', 'oppHand', 'fields', 'hand'],
  roll:     ['board', 'dim', 'diceStage'],
  reroll:   ['board', 'dim', 'reroll'],
  action:   ['board', 'decks', 'oppHand', 'log', 'menu', 'rail', 'fields', 'hand'],
};
const OVERLAYS = ['detail', 'turnBanner', 'tcgMenu', 'confirm', 'defeat', 'blackout', 'gameLog', 'pickScreen', 'victory', 'draft', 'loading'];
const ACTION_UI = ['plates', 'counts', 'turnBtn', 'skills'];     // 行動階段開頭演完才淡入（104.4）

/* 版面上固定的位置（舞台座標）。骰子的座標是骰子的中心 */
const LAYOUT = {
  vsOwn: [266, 446, 627], vsOpp: [1129, 1309, 1490],
  mulligan: [280, 569, 858, 1147, 1436],                         // 初始手牌五格的左緣（卡寬 204）
  stack: { x: 728, step: 74, y: 528 },                           // 收進手牌前疊成的一小疊（32.6）
  diceGrid: { x: [630, 850, 1072, 1292], y: [392, 648] },        // 2×4 的格子（擲骰時骰子停在哪裡由物理決定，見 js/tcg/dice.js）
  keepColumn: [[1594, 154], [1617, 236], [1640, 318], [1663, 400], [1686, 482], [1709, 564], [1732, 646], [1755, 728]],
  keepSize: 92,                                                  // 重擲時沒選到的骰子，暫時排在右上那一列的大小
  generate: { step: 246, y: 369, w: 206 },                       // 生成好幾張牌時排成一排（97.2）
  center: { x: 855, y: 360, w: 210 },                            // 生成一張牌時放在中間（99.4）
  drawTop: { x: 852, y: 211, w: 215 }, drawMid: { x: 856, y: 369, w: 215 },   // 抽牌：先在上方翻開，再移到中間
  played: { x: 858, y: 372, w: 204 },                            // 生成、變化的牌在中間放大
  playedOwn: { x: 237, y: 190, w: 263 },                         // 我方打出的牌：左邊（2026-10-25 錄影 105.2）
  playedOpp: { x: 1418, y: 192, w: 264 },                        // 對方打出的牌：右邊（同一段錄影 111.2）
};

/* VS 畫面底下的元素圖示亮起來的時間（秒，從 VS 出現算起）：火、水、風、雷、草、冰、岩 */
const VS_ICONS = ['pyro', 'hydro', 'anemo', 'electro', 'dendro', 'cryo', 'geo'];
const VS_LIGHT = [.8, 1.6, 2.0, 2.4, 2.4, 3.6, 3.6];
const VS_TIME = 4500;                                            // VS 畫面停留多久（毫秒）
const DEAL_UNDER_VS = 150;                                       // 最後這幾毫秒，牌已經在 VS 底下開始發了

/* 畫面這邊的狀態（規則上的狀態在 BATTLE.g，見 js/tcg/battle.js） */
const S = {
  phase: '',
  hand: [],          // 我方手牌（卡牌 id，照 sort 排好；和 BATTLE.g 同步）
  dice: [],          // 我方的骰子（點數 1～6，照畫面上的順序）
  oppDice: 8,
  picked: -1,        // 選出戰角色時選到第幾位
  log: [],           // 牌局紀錄
  tip: -1,           // VS 畫面顯示第幾則小提示
  onExit: null,      // 退出挑戰時要做的事（回到對話）
  giveUpAt: 0,       // 按下放棄的時刻：對局失敗的倒數從這裡算
};

/* ------------------------------------------------------------
   畫面切換
   ------------------------------------------------------------ */
function setPhase(phase) {
  S.phase = phase;
  tcgRoot.dataset.phase = phase;
  tcgRoot.classList.remove('is-peek');
  const wanted = PHASE_PARTS[phase];
  for (const part of tcgRoot.querySelectorAll('.part')) {
    if (OVERLAYS.includes(part.dataset.part)) continue;
    part.classList.toggle('is-off', !wanted.includes(part.dataset.part));
  }
}

function showPart(name, on) {
  tcgRoot.querySelectorAll(`[data-part="${name}"]`).forEach(part => part.classList.toggle('is-off', !on));
}

const isOn = name => !$tcg(`[data-part="${name}"]`).classList.contains('is-off');

/* 黑畫面：淡入黑色 → 做 during → 停 hold 毫秒 → 淡出（out 毫秒）。
   early 是一開始淡出就往下做，不等淡出完 */
let blackoutRun = 0;

async function blackout(during, hold = 150, { out = 300, early = false } = {}) {
  const node = $tcg('.blackout');
  const mine = ++blackoutRun;
  node.getAnimations().forEach(animation => animation.cancel());
  node.classList.remove('is-off');
  await done(node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'forwards' }));
  if (during) await during();
  await wait(hold);
  const faded = done(node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: out, fill: 'forwards' }))
    .then(() => { if (mine === blackoutRun) node.classList.add('is-off'); });
  if (!early) await faded;
}

/* 畫面中間的橫條：深色（擲骰階段、行動階段）、淡金色（我方行動） */
async function phaseBar(text, ms = 1200) {
  const bar = $tcg('.phase-bar');
  bar.textContent = text;
  bar.classList.toggle('phase-bar--light', /行動$/.test(text) && text !== '行動階段');
  bar.classList.remove('is-on');
  void bar.offsetWidth;             // 讓動畫可以重新開始
  bar.style.animationDuration = `${ms}ms`;
  bar.classList.add('is-on');
  await wait(ms);
  bar.classList.remove('is-on');
}

/* 牌堆（左邊被畫面切掉一截的那張卡背）在舞台上的位置 */
const deckBox = side => stageBox($tcg(`.deck--${side} .deck__top`));

const fieldCard = (side, index) => $tcg(`.field--${side}`).children[index];

/* ------------------------------------------------------------
   手牌、對方手牌、骰子欄、名牌（場上的角色、技能鈕在 js/tcg/battle.js）
   ------------------------------------------------------------ */
function handLeft(index, count) {
  const step = count > 1 ? Math.min(86, 620 / (count - 1)) : 0;
  return 960 - (step * (count - 1) + 164) / 2 + index * step;
}

function renderOppHand(count = 5) {
  $tcg('.opp-hand').replaceChildren(...Array.from({ length: count }, (_, i) => {
    const card = backCard(165);
    card.style.setProperty('--i', i);
    return card;
  }));
}

function renderCounts() {
  $tcg('.dice-count--own').textContent = S.dice.length;
  $tcg('.dice-count--opp').textContent = S.oppDice;
}

/* 骰子排序：點數大的在前（一樣大的照原本的順序）。回傳原本的第幾顆，照畫面上的順序排 */
function sortedOrder(dice) {
  return dice.map((_, i) => i).sort((a, b) => dice[b] - dice[a] || a - b);
}

const sortDice = dice => sortedOrder(dice).map(i => dice[i]);

/* 骰子欄：照 S.dice 重新排。畫面上已經有的骰子留著、滑到新的位置；
   fresh 是剛得到的骰子（點數），排在同點數骰子的最前面，演一次「白光 → 金框 → 實心」 */
function renderRail(fresh = []) {
  const list = $tcg('.dice-rail__list');
  const pool = [...list.children].filter(icon => !icon.classList.contains('is-spent'));
  const was = new Map(pool.map(icon => [icon, stageBox(icon).y]));
  S.dice = sortDice(S.dice);
  const isFresh = S.dice.map(() => false);
  const left = [...fresh];
  S.dice.forEach((value, k) => {
    const j = left.indexOf(value);
    if (j >= 0) { isFresh[k] = true; left.splice(j, 1); }
  });
  const icons = S.dice.map((value, k) => {
    const i = isFresh[k] ? -1 : pool.findIndex(icon => Number(icon.dataset.value) === value);
    if (i >= 0) return pool.splice(i, 1)[0];
    const icon = railDie(value);
    if (isFresh[k]) icon.classList.add('is-new');
    return icon;
  });
  list.replaceChildren(...icons);
  for (const icon of icons) {
    if (!was.has(icon)) continue;
    const dy = was.get(icon) - stageBox(icon).y;
    if (Math.abs(dy) > 1) icon.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3, 0, .2, 1)' });
  }
  $tcg('.dice-rail__count').textContent = S.dice.length;
  renderCounts();
}

function glowCount() {
  const count = $tcg('.dice-rail__count');
  count.classList.remove('is-glow');
  void count.offsetWidth;
  count.classList.add('is-glow');
}

/* 用掉骰子（102.8）：骰子欄最後面（點數最小）的 count 顆變白消失，原本的位置先空著，
   數字也先不變，等下一次 renderRail（例如得到新的骰子）才一起重新排 */
function spendDice(count) {
  const icons = [...$tcg('.dice-rail__list').children].filter(icon => !icon.classList.contains('is-spent'));
  const used = icons.slice(Math.max(0, icons.length - count));
  used.forEach(icon => icon.classList.add('is-spent'));
  for (const icon of used) {
    const k = S.dice.indexOf(Number(icon.dataset.value));
    if (k >= 0) S.dice.splice(k, 1);
  }
  glowCount();
}

function renderPlates(ownStatus, oppStatus) {
  fillPlate($tcg('.plate--own'), TCG.players.own, ownStatus);
  fillPlate($tcg('.plate--opp'), TCG.players.opp, oppStatus);
}

function setFirstTag() {
  $tcg('.first-tag span').textContent = MATCH.first === 'opp' ? '對方先手' : '我方先手';
}

/* ------------------------------------------------------------
   說明面板：卡牌說明（滑鼠移到行動牌上）、角色詳情（點角色牌）、規則解釋、牌局紀錄
   ------------------------------------------------------------ */
function showTip(id) {
  $tcg('.tip-slot').replaceChildren(cardTip(id));
}

function hideTip() {
  tipCard = null;
  $tcg('.tip-slot').replaceChildren();
}

let tipCard = null;                 // 現在顯示說明的是哪一張

/* 滑鼠移到行動牌上：卡牌說明；移到狀態小圖示、召喚物、支援上：那個狀態的說明（js/tcg/battle.js 的 entityTip） */
const TIP_TARGETS = '.hand .card, .mulligan .card, .chip, .card--zone, .skills .skill';

tcgRoot.addEventListener('mousemove', event => {
  const card = event.target.closest(TIP_TARGETS);
  if (card === tipCard) return;
  tipCard = card;
  if (card && card.classList.contains('skill')) $tcg('.tip-slot').replaceChildren(skillTip(card));
  else if (card && card.dataset.name) $tcg('.tip-slot').replaceChildren(entityTip(card));
  else if (card && TCG.cards[card.dataset.id] && !card.classList.contains('is-down')) showTip(card.dataset.id);
  else hideTip();
});

tcgRoot.addEventListener('mouseout', event => {
  const card = event.target.closest(TIP_TARGETS);
  if (card && card === tipCard && !card.contains(event.relatedTarget)) { tipCard = null; hideTip(); }
});

/* seat 是場上的哪一位（{ who, idx }），有的話角色詳情下面列出他身上的狀態 */
function openDetail(id, seat) {
  const box = $tcg('.char-detail');
  const card = charCard(id, { width: 222, mark: null });
  box.replaceChildren(card, charSheet(id));
  tiltCard(card);
  box.dataset.id = id;
  if (seat) appendStatusSheet(box.querySelector('.char-sheet'), seat);   // 這位角色身上目前的狀態（js/tcg/battle.js）
  showPart('detail', true);
}

function closeDetail() {
  showPart('detail', false);
}

/* 規則解釋：列出第 index 個技能的關鍵字；index 是 null 就關掉 */
function showRules(index) {
  const box = $tcg('.char-detail');
  box.querySelector('.rule-sheet')?.remove();
  if (index === null) return;
  const skill = TCG.characters[box.dataset.id].skills[index];
  const words = skillKeywords(skill);
  if (!words.length) return;
  const sheet = ruleSheet(words);
  sheet.dataset.skill = index;
  box.append(sheet);
}

/* 點技能說明裡的底線字：規則解釋沒開就打開那個技能的；已經開著同一個技能的就關掉；開著別的技能的就換過來 */
function clickKeyword(keyword) {
  const row = keyword.closest('.skill-row');
  if (!row) return;                 // 規則解釋裡的底線字：不做事
  const index = Number(row.dataset.index);
  const sheet = $tcg('.rule-sheet');
  showRules(sheet && Number(sheet.dataset.skill) === index ? null : index);
}

function addLog(text) {
  S.log.push(text);
  if (isOn('gameLog')) renderLog();
}

function renderLog() {
  $tcg('.game-log__list').replaceChildren(...S.log.map(logRow));
}

function openLog() {
  renderLog();
  toggleMenu(false);
  closeDetail();
  showPart('gameLog', true);
}

function closeLog() {
  showPart('gameLog', false);
}

/* ------------------------------------------------------------
   1. VS 載入（6.2–10.6）
   ------------------------------------------------------------ */
function renderVs() {
  fillPlate($tcg('.vs__plate--own'), TCG.players.own, '正在準備牌局…');
  fillPlate($tcg('.vs__plate--opp'), TCG.players.opp, '正在準備牌局…');
  const cards = $tcg('.vs__cards');
  cards.replaceChildren();
  const place = (ids, lefts) => ids.forEach((id, i) => {
    const card = charCard(id, { mark: null });
    card.style.left = `${lefts[i]}px`;
    cards.append(card);
  });
  place(BATTLE.lineup[0], LAYOUT.vsOwn);
  place(BATTLE.lineup[1], LAYOUT.vsOpp);
  $tcg('.vs__tip').textContent = TCG.tips.length ? TCG.tips[S.tip % TCG.tips.length] : '';
  $tcg('.vs__progress').replaceChildren(...VS_ICONS.map((element, i) => {
    const img = elementIcon(element);
    img.style.setProperty('--at', `${VS_LIGHT[i]}s`);
    return img;
  }));
}

/* again：再次挑戰。先只有 VS 背景，0.2 秒後其他東西才出現（119.2–119.4） */
async function showVs(again) {
  const vs = $tcg('.vs');
  setPhase('vs');
  renderVs();
  if (again) {
    vs.classList.add('is-bare');
    await wait(200);
    vs.classList.remove('is-bare');
    await wait(VS_TIME - DEAL_UNDER_VS - 200);
  } else {
    await wait(VS_TIME - DEAL_UNDER_VS);
  }
}

/* ------------------------------------------------------------
   2. 發牌（10.6–13.2）和初始手牌
   ------------------------------------------------------------ */
function mulliganCard({ id, uid }, slot) {
  const card = actionCard(id, { width: 204, mark: 'replace' });
  card.style.left = `${LAYOUT.mulligan[slot]}px`;
  card.dataset.slot = slot;
  card.dataset.uid = uid;
  return card;
}

/* 引擎的手牌照 sort 排（初始手牌、換牌畫面用） */
const sortedHand = () => [...BATTLE.g.players[0].hand].sort((a, b) => sortKey(a.id) - sortKey(b.id));

function mulliganTag(slot) {
  const tag = make('p', 'mulligan__tag', null, '替換');
  tag.style.left = `${LAYOUT.mulligan[slot]}px`;
  tag.dataset.slot = slot;
  return tag;
}

/* VS 一淡出就開始發牌：牌桌沒有暗幕，右上只有「我方先手」；
   發完（12.0）才出現暗幕、標題、確定鈕、眼睛鈕，對方的五張同時從對方牌堆飛到上方 */
async function dealOpening() {
  const screen = $tcg('.mulligan');
  const box = $tcg('.mulligan__cards');
  screen.classList.add('is-dealing');
  box.replaceChildren();
  setPhase('deal');
  const hand = sortedHand();
  const cards = hand.map(mulliganCard);
  box.append(...cards, ...hand.map((card, i) => mulliganTag(i)));
  const deck = deckBox('own');
  wait(DEAL_UNDER_VS).then(() => showPart('vs', false)).catch(ignoreStop);
  await Promise.all(cards.map((card, i) => dealCard(card, { from: deck, delay: i * 200, duration: 450 })));
  await wait(250);
  setPhase('mulligan');
  screen.classList.remove('is-dealing');
  dealOppHand();
}

async function dealOppHand() {
  renderOppHand(BATTLE.g.players[1].hand.length);
  const deck = deckBox('opp');
  await Promise.all([...$tcg('.opp-hand').children].map((card, i) =>
    done(flyCenter(card, deck, { rotate: -90, delay: i * 240, duration: 480 }))));
}

/* 取消替換：中間一個三角形，外圍金色的迴轉箭頭轉一下，一起消失 */
function unmarkFx(card) {
  const box = make('span', 'card__unmark', card.querySelector('.card__face'));
  for (const [name, className] of [['unmark-core', 'card__unmark-core'], ['unmark', 'card__unmark-arrows']]) {
    const img = make('img', className, box);
    img.src = `icons/tcg/${name}.svg`;
    img.alt = '';
  }
  box.addEventListener('animationend', event => { if (event.target === box) box.remove(); });
}

async function chooseMulligan() {
  const screen = $tcg('.mulligan');
  const box = $tcg('.mulligan__cards');
  const toggle = event => {
    const card = event.target.closest('.card');
    if (!card || screen.classList.contains('is-dealing')) return;
    const tag = box.querySelector(`.mulligan__tag[data-slot="${card.dataset.slot}"]`);
    const marked = card.classList.toggle('is-marked');
    tag?.classList.toggle('is-on', marked);
    if (!marked) unmarkFx(card);
  };
  box.addEventListener('click', toggle);
  try {
    await waitClick($tcg('.mulligan .pill'));
  } finally {
    box.removeEventListener('click', toggle);
  }
  hideTip();
  addLog('替換起始手牌');
  screen.classList.add('is-dealing');            // 按下確定：暗幕、標題、按鈕、右上的標籤和眼睛鈕立刻消失（28.8）
  setPhase('replace');
  await replaceCards();
}

/* 替換（28.8–31.2）：換掉的牌原地翻面、飛回牌堆；同時上方對方也在替換。
   新牌和發牌時一樣飛進來，手牌照 sort 重新排，留下的牌滑到新的位置 */
async function replaceCards() {
  const box = $tcg('.mulligan__cards');
  const cards = [...box.querySelectorAll('.card')];
  const marked = cards.filter(card => card.classList.contains('is-marked'));
  box.querySelectorAll('.mulligan__tag').forEach(tag => tag.remove());
  const opp = replaceOpp();
  if (!marked.length) {
    await Promise.all([wait(400), opp]);
    return;
  }
  for (const card of marked) {
    card.classList.remove('is-marked');
    card.classList.add('is-down');
  }
  await wait(420);
  const deck = deckBox('own');
  await Promise.all(marked.map((card, i) => done(flyCenterTo(card, deck, { rotate: -90, delay: i * 70, duration: 420, fade: true }))));
  marked.forEach(card => card.remove());

  /* 新的手牌：留下的牌 ＋ 引擎抓到的牌（換掉的放回牌庫洗勻再抓），照 sort 排 */
  redraw(BATTLE.g, 0, marked.map(card => Number(card.dataset.uid)), VIDEO_PROFILE.enabled ? {order:VIDEO_PROFILE.redraw} : undefined);
  takeEvents(BATTLE.g);
  const kept = cards.filter(card => !marked.includes(card));
  const fresh = [];
  sortedHand().forEach((entry, slot) => {
    let card = kept.find(el => Number(el.dataset.uid) === entry.uid);
    if (card) {
      card.style.left = `${LAYOUT.mulligan[slot]}px`;
      card.dataset.slot = slot;
    } else {
      card = mulliganCard(entry, slot);
      box.append(card);
      fresh.push(card);
    }
  });
  await Promise.all([...fresh.map((card, i) => dealCard(card, { from: deck, delay: 150 + i * 200 })), opp]);
  await wait(1050);                 // 換好的手牌停一下才收進手牌（31.0–32.0）
}

async function replaceOpp() {
  const p = BATTLE.g.players[1];
  const replay = typeof VIDEO_PROFILE !== 'undefined' && VIDEO_PROFILE.enabled;
  const selected = replay ? p.hand.slice(-3) : p.hand.filter(card => !CARD_RULES[card.id].legend && cardCost(card) >= 3).slice(-3);
  const count = selected.length;
  if (!count) return;
  redraw(BATTLE.g, 1, selected.map(card => card.uid));
  takeEvents(BATTLE.g);
  const deck = deckBox('opp');
  const leaving = [...$tcg('.opp-hand').children].slice(-count);
  await Promise.all(leaving.map((card, i) => done(flyCenterTo(card, deck, { rotate: -90, delay: i * 80, duration: 420, fade: true }))));
  const arriving = leaving.map(card => {
    const fresh = backCard(165);
    fresh.style.setProperty('--i', card.style.getPropertyValue('--i'));
    card.replaceWith(fresh);
    return fresh;
  });
  await wait(250);
  await Promise.all(arriving.map((card, i) => done(flyCenter(card, deck, { rotate: -90, delay: i * 100, duration: 450 }))));
}

/* 收進手牌（32.0–33.2）：五張由左到右依序往下滑、疊成一小疊，再一起沉進底部的手牌 */
async function cardsToHand() {
  hideTip();                        // 卡片從滑鼠底下移走時不會有 mouseout，說明要自己收掉
  const els = [...$tcg('.mulligan__cards').querySelectorAll('.card')].sort((a, b) => a.dataset.slot - b.dataset.slot);
  const from = els.map(stageBox);
  $tcg('.mulligan__cards').replaceChildren();
  setPhase('handoff');
  $tcg('.hand').replaceChildren();
  BATTLE.view = viewOf(BATTLE.g);
  const cards = syncHand().sort((a, b) => parseFloat(a.style.left) - parseFloat(b.style.left));
  const n = cards.length;
  const sinkAt = n * 80 + 250;
  const total = sinkAt + n * 40 + 450;
  const ease = 'cubic-bezier(.3, 0, .2, 1)';
  await Promise.all(cards.map((card, i) => {
    const to = stageBox(card);
    const at = box => `translate(${box.x - to.x}px, ${box.y - to.y}px) scale(${box.w / to.w})`;
    const stack = { x: LAYOUT.stack.x + i * LAYOUT.stack.step, y: LAYOUT.stack.y, w: 204 };
    const t0 = i * 80;
    const t1 = t0 + 250;
    const t2 = sinkAt + i * 40;
    const t3 = t2 + 450;
    return done(card.animate([
      { transformOrigin: '0 0', transform: at(from[i]), offset: 0 },
      { transformOrigin: '0 0', transform: at(from[i]), offset: t0 / total, easing: ease },
      { transformOrigin: '0 0', transform: at(stack), offset: t1 / total },
      { transformOrigin: '0 0', transform: at(stack), offset: t2 / total, easing: ease },
      { transformOrigin: '0 0', transform: 'none', offset: t3 / total },
      { transformOrigin: '0 0', transform: 'none', offset: 1 },
    ], { duration: total, fill: 'backwards' }));
  }));
  await wait(150);
}

/* ------------------------------------------------------------
   3. 選出戰角色（33.4–83.4）
   ------------------------------------------------------------ */
async function pickActive() {
  setPhase('pick');
  buildFields();
  BATTLE.view = viewOf(BATTLE.g);
  syncFields();
  for (const card of tcgRoot.querySelectorAll('.field .card')) card.classList.add('is-glow');   // 帶一圈金光出現（33.4）
  $tcg('.field--own').classList.add('is-pickable');
  const deploy = $tcg('.deploy-btn');
  deploy.classList.remove('is-pressed');
  deploy.setAttribute('aria-disabled', 'true');
  phaseBar('請選擇初始出戰角色', 1800);
  await waitClick(deploy, () => S.picked >= 0);

  /* 按下出戰角色（82.6）：鈕變亮黃、標籤消失；選到的角色牌出現金色光環、往上移；角色詳情 0.8 秒後才淡出 */
  deploy.classList.add('is-pressed');
  $tcg('.field--own').classList.remove('is-pickable');
  act(BATTLE.g, 0, { type: 'active', to: S.picked });
  act(BATTLE.g, 1, VIDEO_PROFILE.enabled ? {type:'active',to:0} : aiAction(BATTLE.g, 1));
  takeEvents(BATTLE.g);
  BATTLE.view = viewOf(BATTLE.g);
  addLog('選擇出戰角色');
  const card = fieldCard('own', S.picked);
  card.classList.remove('is-marked');
  const ring = make('img', 'card__ring', card.querySelector('.card__face'));
  ring.src = 'icons/tcg/ring.svg';
  ring.alt = '';
  ring.addEventListener('animationend', () => ring.remove());
  await wait(200);
  card.classList.add('is-active');
  setPhase('deployed');
  await wait(450);
  closeDetail();                    // 角色詳情淡出的同時，回合開始的橫幅淡入（83.4）
}

/* 選到一位角色：那張牌先亮一下，打勾再出現（37.0–37.2） */
function pickCharacter(index) {
  const changed = S.picked !== index;
  S.picked = index;
  [...$tcg('.field--own').children].forEach((card, i) => {
    card.classList.toggle('is-marked', i === index);
    if (i === index && changed) {
      card.classList.remove('is-glow');
      void card.offsetWidth;
      card.classList.add('is-glow');
    }
  });
  $tcg('.deploy-btn').setAttribute('aria-disabled', 'false');
}

/* ------------------------------------------------------------
   4. 回合開始（83.4–85.6）、擲骰（85.8–88.0）
   ------------------------------------------------------------ */
async function startRound() {
  setPhase('turn');                 // 回合橫幅和擲骰階段的橫條期間，右上的時鐘、齒輪不顯示
  syncFields();
  const banner = $tcg('.turn-banner');
  banner.querySelector('.turn-banner__title').textContent = BATTLE.g.first === 1 ? '對方先攻' : '我方先攻';
  banner.querySelector('.turn-banner__sub').textContent = `回合 ${BATTLE.g.round}`;
  banner.classList.remove('is-on');
  void banner.offsetWidth;
  showPart('turnBanner', true);
  banner.classList.add('is-on');
  sparks(960, 522, { count: 22, speed: 120, life: 1.4, size: 2.2, color: '255,206,110', spread: 300 });
  await wait(1150);
  showPart('turnBanner', false);
  await wait(300);
  await phaseBar('擲骰階段', 850);
}

/* 擲骰：黑畫面的時候把整把骰子的物理先算好（js/tcg/dice.js）。黑畫面一淡出，骰子已經在聚光燈上方的空中
   往下掉（86.2），落下、彈跳、互撞、滾一滾停住；下方中央的框飾發金光。回傳停下來的骰子（照 S.dice 的順序） */
async function rollDice() {
  const stage = $tcg('.dice-stage');
  let roll;
  await blackout(() => {
    setPhase('roll');
    stage.replaceChildren();
    stage.classList.add('is-lit');
    roll = prepareRoll(stage, S.dice, { settle: [1.4, 1.8] });
  }, 0, { early: true });
  stage.classList.remove('is-thrown');
  void stage.offsetWidth;
  stage.classList.add('is-thrown');
  await roll.play();
  await wait(150);
  return roll.dice;
}

/* 2×4 的格子：一欄一欄排（每欄先上後下） */
function gridSpot(k) {
  return [LAYOUT.diceGrid.x[Math.floor(k / 2)], LAYOUT.diceGrid.y[k % 2]];
}

function gridDie(value, k) {
  const die = makeDie(value, DIE_SIZE.grid);
  const [x, y] = gridSpot(k);
  die.style.left = `${x}px`;
  die.style.top = `${y}px`;
  die.dataset.index = k;
  return die;
}

/* 骰子飛進格子、同時轉正：sources[k] 是第 k 格要從哪顆骰子（擲骰停下來的，或排在右上的）飛過來 */
function flyIntoGrid(sources) {
  const box = $tcg('.reroll__dice');
  const from = sources.map(rolledBox);
  const grid = S.dice.map((value, k) => gridDie(value, k));
  box.replaceChildren(...grid);
  requestAnimationFrame(() => requestAnimationFrame(() => sources.forEach(src => {
    src.style.visibility = 'hidden';
    if (src.roll) src.roll.shadow.style.visibility = 'hidden';
  })));
  return Promise.all(grid.map((die, k) => Promise.all([
    done(flyFrom(die, from[k], { duration: 250, delay: k * 10 })),
    straightenDie(die, S.dice[k], sources[k].rows, { duration: 250, delay: k * 10 }),
  ]))).then(() => grid);
}

/* 重擲骰子（88.0–93.6） */
async function chooseReroll(rolled) {
  const screen = $tcg('.reroll');
  const stage = $tcg('.dice-stage');
  screen.dataset.step = 'arrive';
  screen.querySelector('.screen__title').textContent = '重擲骰子';
  setPhase('reroll');
  stage.classList.remove('is-lit');

  /* 骰子照順序飛進格子（88.0–88.2），0.2 秒後才出現標題、說明、確定鈕、右上的標籤和眼睛鈕 */
  const order = sortedOrder(S.dice);
  S.dice = order.map(i => S.dice[i]);
  let grid = await flyIntoGrid(order.map(i => rolled[i]));
  stage.replaceChildren();
  screen.dataset.step = 'choose';
  showPart('firstTag', true);
  showPart('peek', true);

  const box = $tcg('.reroll__dice');
  const toggle = event => {
    if (screen.dataset.step === 'choose') event.target.closest('.die3d')?.classList.toggle('is-picked');
  };
  box.addEventListener('click', toggle);
  try {
    await waitClick($tcg('.reroll .pill'));
  } finally {
    box.removeEventListener('click', toggle);
  }
  screen.dataset.step = 'rolling';
  showPart('firstTag', false);
  showPart('peek', false);
  addLog('重擲骰子');

  const picked = grid.filter(die => die.classList.contains('is-picked'));
  await wait(150);
  if (picked.length) {
    /* 選到的骰子炸成金色光點；沒選到的暫時飛到右上排成一列（90.6） */
    for (const die of picked) {
      const b = stageBox(die);
      swirl(b.x + b.w / 2, b.y + b.h / 2);
      die.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 180, fill: 'forwards' });
    }
    const kept = grid.filter(die => !picked.includes(die));
    const half = LAYOUT.keepSize / 2;
    kept.forEach((die, j) => {
      const [x, y] = LAYOUT.keepColumn[j];
      flyTo(die, { x: x - half, y: y - half, w: LAYOUT.keepSize }, { duration: 260, delay: j * 30 });
    });
    await wait(300);

    /* 聚光燈打開，新骰子丟進來滾（91.0–92.4） */
    showPart('diceStage', true);
    stage.classList.add('is-lit');
    await wait(150);
    const values = rerollValues(picked.map(old => S.dice[Number(old.dataset.index)]));
    picked.forEach((old, j) => { S.dice[Number(old.dataset.index)] = values[j]; });
    const roll = prepareRoll(stage, values, { settle: [1, 1.35] });
    stage.classList.remove('is-thrown');
    void stage.offsetWidth;
    stage.classList.add('is-thrown');
    await roll.play();
    await wait(100);

    /* 全部骰子照新的順序飛回格子（92.6–92.8） */
    const sources = grid.map(die => (picked.includes(die) ? roll.dice[picked.indexOf(die)] : die));
    const next = sortedOrder(S.dice);
    S.dice = next.map(i => S.dice[i]);
    stage.classList.remove('is-lit');
    grid = await flyIntoGrid(next.map(i => sources[i]));
    stage.replaceChildren();
    showPart('diceStage', false);
  }

  /* 擲骰結果（93.0）：骰子一落定，標題和下面的提示就淡入 */
  screen.querySelector('.screen__title').textContent = '擲骰結果';
  screen.dataset.step = 'result';
  await wait(500);
}

/* 進入行動階段：骰子和字淡出 → 黑畫面 → 行動階段淡入，骰子欄一開始就是滿的（93.6–94.2）。
   名牌、回合鈕、雙方骰子數、技能鈕這時還看不到，行動階段開頭演完才淡入 */
async function enterAction() {
  const screen = $tcg('.reroll');
  screen.dataset.step = 'out';
  await wait(200);
  await blackout(() => {
    $tcg('.reroll__dice').replaceChildren();
    screen.dataset.step = 'arrive';
    S.dice = [...BATTLE.g.players[0].dice];
    renderRail();
    syncFields();
    syncHand();
    renderSkills();
    renderPlates('正在行動', '正在等待…');
    setPhase('action');
    if (BATTLE.g.round > 1) ACTION_UI.forEach(name => showPart(name, true));   // 第二回合起名牌、技能鈕這些一直都在
    motes(true);
  }, 0, { early: true });
  await wait(350);                  // 行動階段淡入 0.3 秒後，第一個被動技能才出現（94.1 → 94.4）
}

/* ------------------------------------------------------------
   5. 行動階段的演出（被動技能的橫幅、卡牌飛進手牌、輪到我方）：由 js/tcg/battle.js 照規則引擎的 events 呼叫
   ------------------------------------------------------------ */
const bannerTimers = {};

/* 被動技能的橫幅：淡入時整條亮一下（我方金色、對方淡藍色），1 秒後淡出 */
function showBanner(side, id, skill, type) {
  const banner = $tcg(`.skill-banner--${side}`);
  banner.classList.remove('is-on');
  void banner.offsetWidth;          // 讓進場的閃光可以重新開始
  fillBanner(banner, id, skill, type);
  banner.classList.add('is-on');
  clearTimeout(bannerTimers[side]);
  bannerTimers[side] = setTimeout(() => banner.classList.remove('is-on'), 1000);
}

/* 角色牌發動被動技能：金色光弧旋進卡牌、一亮、金環擴散（js/tcg/attack-fx.js 的 afxGolden，照錄影 48.9–49.9） */
function flare(card) {
  afxGolden(card);
}

/* 卡牌飛進手牌：先飛到自己那一格的正上方（已經縮成手牌的大小），停一下，再落進去 */
async function intoHand(el, from, { duration = 340, hover = 180, drop = 280 } = {}) {
  const lift = 290;
  const to = stageBox(el);
  const hoverAt = { x: to.x, y: to.y - lift, w: to.w };
  const at = box => `translate(${box.x - to.x}px, ${box.y - to.y}px) scale(${box.w / to.w})`;
  const total = duration + hover + drop;
  await done(el.animate([
    { transformOrigin: '0 0', transform: at(from), easing: 'cubic-bezier(.3, 0, .2, 1)' },
    { transformOrigin: '0 0', transform: at(hoverAt), offset: duration / total },
    { transformOrigin: '0 0', transform: at(hoverAt), offset: (duration + hover) / total, easing: 'cubic-bezier(.4, 0, .6, 1)' },
    { transformOrigin: '0 0', transform: 'none' },
  ], { duration: total, fill: 'backwards' }));
}

/* 輪到我方：絨布邊緣亮一圈，手牌外圍出現金框，技能鈕亮起來（105.8） */
function startMyTurn() {
  tcgRoot.classList.add('is-my-turn');
  const glow = $tcg('.board__glow');
  glow.classList.remove('is-on');
  void glow.offsetWidth;
  glow.classList.add('is-on');
}

/* ------------------------------------------------------------
   6. 選單、放棄、對局失敗（110.6–115.4）
   ------------------------------------------------------------ */
function toggleMenu(on = !isOn('tcgMenu')) {
  showPart('tcgMenu', on);
  tcgRoot.classList.toggle('is-menu', on);   // 齒輪鈕亮起來
  if (on) closeDetail();
}

let countdownTimer = 0;

async function defeat({ title = '對局失敗', tips = TCG.defeatTips } = {}) {
  S.giveUpAt = performance.now();   // 倒數從按下確認就開始算
  showPart('confirm', false);
  toggleMenu(false);
  closeDetail();
  closeLog();
  hideTip();
  tcgRoot.classList.remove('is-my-turn');
  await wait(300);

  /* 一道金光從左下往右上掃過（111.0），技能鈕、回合鈕、骰子數收起來 */
  streak();
  ['skills', 'turnBtn', 'counts'].forEach(name => showPart(name, false));
  motes(false);
  await wait(250);

  /* 我方名牌的位置先亮起來，再炸開：金色光芒往右上散開，橘色光點灑滿左半邊（111.2–112.4） */
  const plate = stageBox($tcg('.plate--own .plate__avatar'));
  const x = plate.x + plate.w / 2;
  const y = plate.y + plate.h / 2;
  glowAt('flash flash--ember', x, y);       // 先亮起一團橘光，往右拉出一道光（111.2–111.4）
  await wait(350);
  burst(x, y);
  await wait(1300);

  /* 黑畫面之後變暗、模糊，「對局失敗」先出現在畫面正中間（113.2–113.8） */
  const box = $tcg('.defeat');
  box.classList.remove('is-full');
  $tcg('.defeat__title').textContent = title;
  $tcg('.defeat__tips').replaceChildren(...tips.map(tip => make('li', '', null, typeset(tip))));
  await blackout(() => showPart('defeat', true), 100);
  sparks(760, 532, { count: 6, speed: 30, life: 1.4, size: 2, color: '220,235,255', spread: 20 });
  sparks(1160, 532, { count: 6, speed: 30, life: 1.4, size: 2, color: '220,235,255', spread: 20 });
  updateCountdown();
  countdownTimer = setInterval(updateCountdown, 250);
  await wait(1300);

  /* 往上移，同時提示、倒數和按鈕淡入（115.0）；倒數到 0 就自動退出 */
  box.classList.add('is-full');
  while (updateCountdown() > 0) await wait(250);
  quitMatch();
}

function updateCountdown() {
  const left = Math.max(0, 999 - Math.floor((performance.now() - S.giveUpAt) / 1000));
  $tcg('.defeat__count').textContent = `${left}秒後自動退出`;
  return left;
}

/* ------------------------------------------------------------
   點擊：依目前的畫面和點到的東西決定要做什麼
   ------------------------------------------------------------ */
/* 點一下：滑鼠的位置出現一圈淡青色的光環（影片裡每一次點擊都有） */
tcgRoot.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  const base = tcgRoot.getBoundingClientRect();
  const k = base.width / 1920;
  glowAt('click-ring', (event.clientX - base.left) / k, (event.clientY - base.top) / k);
});

tcgRoot.addEventListener('click', event => {
  const round = event.target.closest('.tcg-round, .game-log__close');
  if (round) ripple(round);
  const act = event.target.closest('[data-act]')?.dataset.act;
  if (act === 'menu') return toggleMenu();
  if (act === 'log') return openLog();
  if (act === 'logClose') return closeLog();
  if (act === 'peek') return tcgRoot.classList.toggle('is-peek');
  if (act === 'goal' || act === 'rules') return toggleMenu(false);
  if (act === 'settings') { toggleMenu(false); return openSettings(); }
  if (act === 'surrender') { toggleMenu(false); return showPart('confirm', true); }
  if (act === 'cancel') return showPart('confirm', false);
  if (act === 'yes') return defeat().catch(ignoreStop);
  if (act === 'quit') return quitMatch();
  if (act === 'retry') return restartMatch();
  if (act === 'victoryToggle') return toggleVictoryView();
  if (act === 'victoryQuit') return leaveVictory('quit');
  if (act === 'victoryRetry') return leaveVictory('retry');

  if (tcgRoot.classList.contains('is-peek') && !event.target.closest('button')) { tcgRoot.classList.remove('is-peek'); return; }

  /* 選單開著：點別的地方就關掉 */
  if (isOn('tcgMenu') && !event.target.closest('.tcg-menu')) toggleMenu(false);
  if (event.target.closest('.game-log')) return;

  /* 角色詳情：點技能列展開／收起（可以同時展開好幾個），點說明裡的底線字開關規則解釋 */
  const keyword = event.target.closest('.kw');
  if (keyword) return clickKeyword(keyword);
  const row = event.target.closest('.skill-row__head');
  if (row) return row.parentElement.classList.toggle('is-open');
  if (event.target.closest('.sheet')) return;

  /* 點角色牌：選出戰角色時，我方的牌會被選起來；不管哪個畫面都會打開角色詳情 */
  const card = event.target.closest('.field .card');
  if (card && (S.phase === 'pick' || S.phase === 'action')) {
    if (S.phase === 'pick' && card.dataset.who === '0') pickCharacter(Number(card.dataset.idx));
    return openDetail(card.dataset.id, { who: Number(card.dataset.who), idx: Number(card.dataset.idx) });
  }
  if (isOn('detail') && !event.target.closest('.deploy-btn')) closeDetail();
});

/* Esc：先關掉最上面的東西；什麼都沒開時打開選單 */
function tcgEscape() {
  if (typeof cancelDraft === 'function' && cancelDraft()) return;     // 先取消正在預備的操作（js/tcg/battle.js）
  if (isOn('confirm')) showPart('confirm', false);
  else if (isOn('gameLog')) closeLog();
  else if (isOn('tcgMenu')) toggleMenu(false);
  else if (isOn('detail')) closeDetail();
  else if (tcgRoot.classList.contains('is-peek')) tcgRoot.classList.remove('is-peek');
  else if (isOn('menu') && !isOn('defeat') && !isOn('victory')) toggleMenu(true);
}

/* ------------------------------------------------------------
   開始、重來、結束
   ------------------------------------------------------------ */
const ignoreStop = error => { if (error !== STOP) throw error; };

function resetMatch() {
  run += 1;                         // 還在等的舊流程醒來後會自己停下
  clearFx();
  clearInterval(countdownTimer);
  Object.values(bannerTimers).forEach(clearTimeout);
  cancelInput();
  Object.assign(S, { hand: [], dice: [], oppDice: 8, picked: -1, log: [], giveUpAt: 0 });
  for (const name of OVERLAYS) showPart(name, false);
  tcgRoot.querySelectorAll('.field, .hand, .status-zone, .supports--opp, .summons--own, .summons--opp, .combat--own, .combat--opp, .skills, .opp-hand, .dice-rail__list, .mulligan__cards, .reroll__dice, .dice-stage, .tip-slot, .char-detail, .pick-screen__cards')
    .forEach(box => { box.replaceChildren(); delete box.dataset.key; });
  tcgRoot.classList.remove('is-my-turn', 'is-peek', 'is-menu');
  $tcg('.reroll').dataset.step = 'arrive';
  $tcg('.reroll .screen__title').textContent = '重擲骰子';
  $tcg('.dice-stage').classList.remove('is-lit', 'is-thrown');
  $tcg('.deploy-btn').classList.remove('is-pressed');
  $tcg('.defeat').classList.remove('is-full', 'is-win');
  $tcg('.defeat__title').textContent = '對局失敗';
  if (typeof resetBattleUi === 'function') resetBattleUi();           // 確認面板、預覽標記、場域裝飾、勝利頁（js/tcg/battle.js）
  $tcg('.phase-bar').classList.remove('is-on');
  tcgRoot.querySelectorAll('.skill-banner').forEach(banner => banner.classList.remove('is-on', 'is-swap'));
  setFirstTag();
}

async function playMatch(again = false) {
  resetMatch();
  const mine = run;
  S.tip += 1;
  setPhase('vs');
  await setupBattle();              // 決定雙方角色、載入規則檔和卡圖，開一局（js/tcg/battle.js）
  if (mine !== run) return;
  await showVs(again);
  await dealOpening();
  await chooseMulligan();
  await cardsToHand();
  await pickActive();
  await firstRound();
  await battleLoop();
}

/* 第一回合：回合開始的橫幅 → 擲骰 → 重擲 → 進入行動階段（「戰鬥開始時」的效果在這裡發動） */
async function firstRound() {
  rollPhase(BATTLE.g);
  takeEvents(BATTLE.g);
  BATTLE.view = viewOf(BATTLE.g);
  S.dice = [...BATTLE.g.players[0].dice];
  await startRound();
  const rolled = await rollDice();
  await chooseReroll(rolled);
  await enterAction();
  await beginActionPhase();
}

/* 由 js/flow.js 呼叫：onExit 是「退出挑戰」後要做的事 */
function startMatch(onExit) {
  S.onExit = onExit;
  setView('tcg');
  playMatch().catch(ignoreStop);
}

function restartMatch() {
  playMatch(true).catch(ignoreStop);
}

function quitMatch() {
  resetMatch();
  setPhase('vs');
  if (S.onExit) S.onExit();
}

/* 退出挑戰時的白色載入畫面：淡入 → 收掉這一局（真的做完才往下）→ 回到對話 → 淡出。不硬等錄影的秒數 */
async function quitWithLoading() {
  const node = $tcg('.loading');
  /* 07:04：中間的徽記、「七聖召喚」和一則小提示、下面一條線中間是七個元素圖示、右下角 UID */
  node.querySelector('.loading__tip').textContent = TCG.tips.length ? TCG.tips[(S.tip + 1) % TCG.tips.length] : '';
  node.querySelector('.loading__icons').replaceChildren(...VS_ICONS.map(elementIcon));
  node.querySelector('.loading__uid').textContent = `UID: ${TCG.uid}`;
  showPart('loading', true);
  await done(node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'forwards' }));
  quitMatch();
  showPart('loading', true);                       // resetMatch 會收掉所有覆蓋層，載入畫面再蓋回來
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await done(node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }));
  node.getAnimations().forEach(animation => animation.cancel());
  showPart('loading', false);
}

/* 選單的「設定」：打開對話介面的聲音設定，關掉時回到對局 */
function openSettings() {
  setView('settings', $tcg('[data-act="menu"]'), 'tcg');
}

document.querySelector('.uid').textContent = `UID: ${TCG.uid}`;

/* ------------------------------------------------------------
   網址後面加 ?phase=名稱 可以直接跳到某個畫面（比對影片用），之後照常往下演；跳過的步驟交給規則引擎做
   （不換牌、我方選第一位出戰、不重擲）：
     vs        VS 載入（和從對話進來一樣）
     mulligan  發牌、初始手牌
     pick      選出戰角色
     reroll    擲骰、重擲骰子
     opening   進入行動階段（戰鬥開始時的效果）
     action    同上（以前是「行動階段開頭演完」）
     defeat    進入行動階段後直接放棄，演對局失敗
   js/ui.js 開場時讀網址
   ------------------------------------------------------------ */
const JUMP_STAGES = ['vs', 'mulligan', 'pick', 'reroll', 'opening', 'action', 'defeat'];

function jumpTo(phase) {
  const stage = Math.max(0, JUMP_STAGES.indexOf(phase));
  const from = name => stage <= JUMP_STAGES.indexOf(name);
  resetMatch();
  S.tip = 0;
  setView('tcg');
  setPhase('vs');
  const mine = run;
  const rest = async () => {
    await setupBattle();
    if (mine !== run) return;
    const g = BATTLE.g;
    if (!from('mulligan')) {                       // 跳過換牌：起手的 5 張直接放進手牌
      S.log.push('替換起始手牌');
      BATTLE.view = viewOf(g);
      syncHand();
    }
    if (!from('pick')) {                           // 跳過選出戰角色：我方第一位、對方 AI 選
      S.log.push('選擇出戰角色');
      act(g, 0, { type: 'active', to: 0 });
      act(g, 1, VIDEO_PROFILE.enabled ? {type:'active',to:0} : aiAction(g, 1));
      takeEvents(g);
      BATTLE.view = viewOf(g);
      buildFields();
      syncFields();
    }
    if (from('vs')) await showVs(false);
    if (from('mulligan')) { await dealOpening(); await chooseMulligan(); await cardsToHand(); }
    if (from('pick')) { if (!from('mulligan')) setPhase('handoff'); await pickActive(); }
    if (from('reroll')) {
      if (!from('pick')) setPhase('turn');
      await firstRound();
    } else {                                       // 跳過擲骰：直接進入行動階段
      rollPhase(g);
      takeEvents(g);
      BATTLE.view = viewOf(g);
      S.dice = [...g.players[0].dice];
      S.log.push('重擲骰子');
      await enterAction();
      await beginActionPhase();
    }
    if (phase === 'defeat') await defeat();
    else await battleLoop();
  };
  rest().catch(ignoreStop);
}
