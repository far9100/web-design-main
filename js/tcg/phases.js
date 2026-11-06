/* ============================================================
   七聖召喚：對局的流程和操作
     VS 載入 → 選出戰角色 → 回合開始 → 擲骰 → 重擲骰子 →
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
  // 右上角的牌局紀錄鈕（log）暫時不顯示：紀錄還沒做完；鈕、紀錄面板、程式都還在，要恢復就把 'log' 加回 pick、deployed、action
  // 行動牌和抓牌拿掉之後：下面這些畫面不再顯示牌堆（decks）、手牌（hand、oppHand）
  handoff:  ['board'],
  pick:     ['board', 'firstTag', 'menu', 'fields', 'deploy', 'plates'],
  deployed: ['board', 'menu', 'fields'],
  turn:     ['board', 'fields'],
  roll:     ['board', 'dim', 'diceStage'],
  reroll:   ['board', 'dim', 'reroll'],
  action:   ['board', 'menu', 'rail', 'fields'],
};
const OVERLAYS = ['detail', 'turnBanner', 'tcgMenu', 'confirm', 'goals', 'defeat', 'blackout', 'gameLog', 'pickScreen', 'victory', 'draft', 'loading'];
const ACTION_UI = ['plates', 'counts', 'turnBtn', 'skills'];     // 行動階段開頭演完才淡入（104.4）

/* 版面上固定的位置（舞台座標）。骰子的座標是骰子的中心 */
const LAYOUT = {
  vsOwn: [266, 446, 627], vsOpp: [1129, 1309, 1490],
  diceGrid: { x: [630, 850, 1072, 1292], y: [392, 648] },        // 2×4 的格子（擲骰時骰子停在哪裡由物理決定，見 js/tcg/dice.js）
  eventGrid: { x: 1530, y: [392, 648] },                         // 事件骰子：2×4 格子右邊的一欄（flyEventDice）
  eventShift: 120,      // 有事件骰子時，格子和事件骰子那一欄一起往左移這麼多，整組（570～1590 → 450～1470）才在畫面正中間（960）
  /* 重擲時沒選到的骰子暫時直直排在桌面右邊（中心點）：上下間隔 110，比骰子（keepSize 92，加上側面）大，不會疊在一起 */
  keepColumn: Array.from({ length: 8 }, (_, j) => [1660, 154 + 110 * j]),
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
const VS_LIGHT = [.8, 1.6, 2.0, 2.4, 2.4, 3.6, 3.6];               // 照錄影的 4.5 秒算的比例，實際照 vsTime() 縮放
const VS_TIME = 4500;                                            // 錄影裡 VS 畫面停留多久（毫秒）
const vsTime = () => 500 + Math.floor(Math.random() * 501);      // 實際停留：0.5–1 秒隨機（不需要真的載入，快一點）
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
    const icon = railDie(value, k);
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
  tipPinned = false;
  $tcg('.tip-slot').replaceChildren();
}

let tipCard = null;                 // 現在顯示說明的是哪一張
let tipPinned = false;              // 點過的召喚物、支援、出戰狀態：說明釘住（不跟著滑鼠收起來），裡面的底線字才點得到

/* 滑鼠移到行動牌上：卡牌說明；移到狀態小圖示、召喚物、支援上：那個狀態的說明（js/tcg/battle.js 的 entityTip）。
   技能鈕移上去沒有說明（照 2026-11-05 01-08-27 錄影），點下去進入預覽才在左上角列出。
   點召喚物、支援、出戰狀態：說明釘住，再點一次或點別的地方才收起來（角色牌上的狀態點了是打開角色詳情，那裡也列著） */
const TIP_TARGETS = '.hand .card, .chip, .card--zone';
const PIN_TARGETS = '.card--zone, .combat .chip';

tcgRoot.addEventListener('mousemove', event => {
  if (tipPinned) return;
  const card = event.target.closest(TIP_TARGETS);
  if (card === tipCard) return;
  tipCard = card;
  if (card && card.dataset.name) $tcg('.tip-slot').replaceChildren(entityTip(card));
  else if (card && TCG.cards[card.dataset.id] && !card.classList.contains('is-down')) showTip(card.dataset.id);
  else hideTip();
});

tcgRoot.addEventListener('mouseout', event => {
  if (tipPinned) return;
  const card = event.target.closest(TIP_TARGETS);
  if (card && card === tipCard && !card.contains(event.relatedTarget)) { tipCard = null; hideTip(); }
});

function pinTip(node) {
  const again = tipPinned && tipCard === node;
  hideTip();
  if (again) return;
  tipCard = node;
  tipPinned = true;
  $tcg('.tip-slot').replaceChildren(entityTip(node));
}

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

/* 點說明裡的底線字（角色詳情的技能和狀態、技能預覽、釘住的說明、挑選卡牌的說明都一樣）：
   旁邊打開「規則解釋」，列出那一段說明裡所有的底線字，點的那一個標亮、捲到看得到；
   同一段再點別的底線字就換標亮的那一個，再點標亮中的那一個就收起來（挑選卡牌的規則解釋一直開著，只換標亮）。
   規則解釋裡的底線字：把那個字的說明加進同一張規則解釋（接在點的那一段後面；已經有就直接標亮）。
   規則解釋放在哪裡由 CSS 決定（css/tcg/panels.css 的 .rule-sheet） */
const RULE_HOSTS = '.char-detail, .draft, .tip-slot, .pick-screen__detail';
const RULE_SOURCES = '.skill-row, .status-list__row, .draft__head';

/* 是不是同一段說明（技能預覽換骰子時整欄會重畫，重畫過的也算同一段）：技能列看第幾個技能、狀態列看哪一個狀態 */
const ruleKey = source => source.matches('.skill-row') ? `skill:${source.dataset.index}`
  : source.matches('.status-list__row') ? `status:${source.dataset.uid}` : source;

function clickKeyword(kw) {
  const word = kw.dataset.keyword;
  if (!word || !TCG.keywords[word]) return;
  const inRules = kw.closest('.rule-sheet');
  if (inRules) { focusRule(inRules, word, kw.closest('.rule')); return; }
  const host = kw.closest(RULE_HOSTS);
  if (!host) return;
  const source = kw.closest(RULE_SOURCES) || kw.closest('.sheet');
  const fixed = host.matches('.pick-screen__detail');
  let sheet = host.querySelector(':scope > .rule-sheet');
  if (sheet && (fixed || sheet._key === ruleKey(source))) {
    if (!fixed && sheet.dataset.focus === word) sheet.remove();
    else focusRule(sheet, word);
    return;
  }
  sheet?.remove();
  sheet = ruleSheet(keywordsIn(source));
  sheet._key = ruleKey(source);
  host.append(sheet);
  placeRuleSheet(sheet, host);
  focusRule(sheet, word);
}

/* 規則解釋接在技能面板（角色詳情）、說明欄（技能預覽）的右邊。這兩個面板會跟著技能名變寬（css/tcg/panels.css 的 .char-sheet），
   所以照面板現在的右緣放；間距和原本一樣（角色詳情 19、技能預覽 14）。釘住的說明照 CSS 的位置 */
function placeRuleSheet(sheet, host) {
  const panel = host.querySelector(':scope > .char-sheet, :scope > .draft__info');
  if (!panel) return;
  const gap = host.matches('.draft') ? 14 : 19;
  sheet.style.left = `${panel.offsetLeft + panel.offsetWidth + gap}px`;
}

/* Esc：先收起點底線字打開的規則解釋（挑選卡牌的不算）；有收起來就回傳 true */
function closeRuleSheet() {
  for (const sheet of tcgRoot.querySelectorAll('.char-detail > .rule-sheet, .draft > .rule-sheet, .tip-slot > .rule-sheet')) {
    if (sheet.parentElement.classList.contains('is-off')) continue;
    sheet.remove();
    return true;
  }
  return false;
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
function renderVs(total = VS_TIME) {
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
    img.style.setProperty('--at', `${(VS_LIGHT[i] * total / VS_TIME).toFixed(3)}s`);   // 亮起來的時間跟著縮放
    return img;
  }));
}

/* again：再次挑戰。先只有 VS 背景，0.2 秒後其他東西才出現（119.2–119.4） */
async function showVs(again) {
  const vs = $tcg('.vs');
  setPhase('vs');
  const total = vsTime();
  renderVs(total);
  if (again) {
    vs.classList.add('is-bare');
    await wait(200);
    vs.classList.remove('is-bare');
    await wait(total - DEAL_UNDER_VS - 200);
  } else {
    await wait(total - DEAL_UNDER_VS);
  }
}

/* ------------------------------------------------------------
   3. 選出戰角色（33.4–83.4）
   ------------------------------------------------------------ */
async function pickActive() {
  setPhase('pick');
  renderPlates('選擇出戰角色…', '選擇出戰角色…');   // 選出戰角色時名牌就在左側標註玩家：對方左上、我方左下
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

/* ------------------------------------------------------------
   事件骰子上的裝備貼紙（js/tcg/engine.js 的 EQUIPS，2026-11-06）：引擎一擲到就撕下來放進 equipQueue，
   畫面上還沒撕的（擲骰、飛進格子的時候）先畫回去
   ------------------------------------------------------------ */
const ownEquipQueue = () => (BATTLE.view && BATTLE.view.players[0].equipQueue) || [];

/* 我方第 k 顆事件骰子六面的貼紙（畫面用）：equipQueue 裡還沒在畫面上撕的先畫回去 */
function shownEventFaces(k) {
  const die = ownEventDice()[k];
  if (!die) return null;
  const faces = [...die.faces];
  for (const x of ownEquipQueue()) if (x.die === k) faces[x.face] = x.id;
  return faces;
}

/* ------------------------------------------------------------
   事件骰子擲到裝備貼紙（初擲、重擲的骰子飛進格子之後各一次）：照擲到的順序一張一張處理——
   貼紙從那顆事件骰子上撕下來（那一面變空白）、飛到畫面中間，接著是「挑選卡牌」畫面（和技能的挑選同一個畫面，.pick-screen；
   2026-11-06 使用者：照原版挑選卡牌的樣子，換成我方三張角色牌）：
     兩位以上能裝 → 點一張（只留那一張，左邊是這件裝備的說明；「其他選項」回去），按確定；
     只有一位（天賦一定是）→ 那一張亮起來，一下子就自動裝上；沒有角色能裝 → 三張都變暗、寫原因，這張貼紙作廢。
   不能裝的變暗、名字下面寫原因；已經有同一種裝備的寫「將替換」。選完交給引擎（js/tcg/engine.js 的 resolveEquip）；
   入場時的效果進入行動階段才發動
   ------------------------------------------------------------ */
const EQUIP_KINDS = { weapon: '武器', artifact: '聖遺物', talent: '天賦' };

async function peelQueue(eventGrid) {
  if (!ownEquipQueue().length) return;
  const screen = $tcg('.reroll');
  const step = screen.dataset.step;
  screen.dataset.step = 'equip';
  try {
    while (ownEquipQueue().length) {
      const item = ownEquipQueue()[0];
      await peelOne(item, eventGrid.find(node => node && Number(node.dataset.event) === item.die));
    }
  } finally {
    screen.dataset.step = step;
  }
}

/* 挑選畫面左邊的說明：裝備的名字、種類（裝備牌・武器・法器）、效果、最後一行灰色的裝備限制；要換掉舊裝備的話再一行 */
function equipPickTip(def, old) {
  const tip = make('div', 'sheet card-tip equip-tip');
  make('div', 'sheet__name', tip, def.name);
  make('div', 'sheet__kind', tip, ['裝備牌', EQUIP_KINDS[def.kind], def.weapon].filter(Boolean).join('　'));
  richBlock('card-tip__text', def.text || '', tip);
  const rule = def.kind === 'weapon' ? `（「${def.weapon}」角色才能裝備。角色最多裝備1件「武器」）`
    : def.kind === 'artifact' ? '（角色最多裝備1件「聖遺物」）' : '（天賦只能裝備在這位角色身上）';
  make('div', 'equip-tip__rule', tip, rule);
  if (old) make('div', 'equip-tip__swap', tip, `將替換：${old.name}`);
  return tip;
}

async function peelOne(item, die) {
  const def = EQUIPS[item.id];
  const reroll = $tcg('.reroll');
  const g = BATTLE.g;
  const targets = equipTargets(g, 0, item.id);
  const chars = g.players[0].chars;
  const oldOf = idx => chars[idx].equips.find(e => e.def.slot === def.kind) || null;

  /* 撕：事件骰子朝畫面那一面上斜著貼的那張卡撕起來，轉正、放大飛到畫面中間；那一面變空白，下面的字寫「空白」 */
  const from = die ? stageBox(die) : { x: 900, y: 440, w: 120, h: 120 };
  const to = { x: 960 - 102, y: 330, w: 204, h: 350 };
  const ghost = make('img', 'reroll__equip-ghost', reroll);
  ghost.src = def.card;
  const k0 = from.w * .79 / to.h;                    // 在骰面上：卡的長邊是那一面的 79%（css/tcg/fx.css 的 .die3d__sticker）
  Object.assign(ghost.style, { left: `${to.x}px`, top: `${to.y}px`, width: `${to.w}px`, height: `${to.h}px` });
  const face = die && die.querySelector(`.die3d__face[data-value="${item.face + 1}"]`);
  if (face) paintEventFace(face, null);
  const caption = die && die.querySelector('.die3d__caption');
  if (caption) {
    caption.textContent = '空白';
    caption.title = '這一面的貼紙撕下來了，沒有效果';
  }
  const dx = from.x + from.w / 2 - (to.x + to.w / 2);
  const dy = from.y + from.h / 2 - (to.y + to.h / 2);
  await done(ghost.animate([
    { transform: `translate(${dx}px, ${dy}px) rotate(45deg) scale(${k0})` },
    { offset: .4, transform: `translate(${dx * .6}px, ${dy * .6 - 40}px) rotate(18deg) scale(${(k0 + 1) / 2})` },
    { transform: 'none' },
  ], { duration: 460, easing: 'cubic-bezier(.3, .7, .3, 1)', fill: 'forwards' }));
  await wait(260);

  /* 挑選卡牌：三張我方角色牌排在中間（和技能的挑選一樣的位置、大小），名字下面一行小字（不能裝的原因、將替換） */
  const screen = $tcg('.pick-screen');
  const box = screen.querySelector('.pick-screen__cards');
  const ok = screen.querySelector('.pick-screen__ok');
  const back = screen.querySelector('.pick-screen__back');
  const detail = screen.querySelector('.pick-screen__detail');
  const sub = screen.querySelector('.pick-screen__sub');
  const subText = sub.textContent;
  const overview = i => 960 - (chars.length * 260) / 2 + i * 260 + 28;
  const views = BATTLE.view.players[0].chars;
  box.replaceChildren(...chars.map((ch, idx) => {
    const card = charCard(ch.path, { width: 204, energy: ch.energy, mark: null });
    card.querySelector('.card__hp b').textContent = String(ch.hp);   // 現在的生命值
    const gear = make('div', 'card__equips', card.querySelector('.card__face'));   // 身上現有的裝備（和牌桌上一樣）
    if (views[idx]) gear.replaceChildren(...equipOrder(views[idx].equips).map(equipBadge));
    const label = make('span', 'pick-screen__label', card, ch.name);
    const old = oldOf(idx);
    const reason = !ch.alive ? '已被擊倒' : def.kind === 'weapon' && ch.weapon !== def.weapon ? `不能裝備${def.weapon}`
      : def.kind === 'talent' && ch.path !== def.character ? '不是這位角色的天賦' : '';
    const note = reason || (old && targets.includes(idx) ? `將替換：${old.name}` : '');
    if (note) make('small', 'pick-screen__note', label, note);
    card.classList.toggle('is-off', !targets.includes(idx));
    card.dataset.option = idx;
    card.style.left = `${overview(idx)}px`;
    return card;
  }));
  sub.textContent = !targets.length ? `沒有角色能裝備「${def.name}」，這張貼紙作廢`
    : targets.length === 1 ? `「${def.name}」裝備給${chars[targets[0]].name}` : `請選擇要裝備「${def.name}」的角色`;
  let picked = -1;
  const focus = i => {
    picked = i;
    screen.classList.toggle('is-focus', i >= 0);
    for (const c of box.children) {
      const on = Number(c.dataset.option) === i;
      c.classList.toggle('is-picked', on);
      c.style.left = `${on ? 1080 : overview(Number(c.dataset.option))}px`;   // 聚焦：牌移到右半邊，左邊是裝備的說明
    }
    detail.replaceChildren(...(i >= 0 ? [equipPickTip(def, oldOf(i))] : []));
    ok.setAttribute('aria-disabled', String(i < 0));
    back.hidden = i < 0 || targets.length < 2;
  };
  focus(-1);
  screen.classList.add('is-equip');
  screen.classList.toggle('is-equip-auto', targets.length < 2);
  reroll.classList.add('is-behind');                 // 重擲的格子先退到後面（原版挑選時牌桌上只留選項）
  tcgRoot.classList.add('is-picking');
  showPart('pickScreen', true);
  ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.9)' }], { duration: 220, fill: 'forwards' });

  let idx = null;
  const choose = event => {
    const card = event.target.closest('.card');
    if (!card || card.classList.contains('is-off')) return;
    if (!(screen.classList.contains('is-focus') && card.classList.contains('is-picked'))) focus(Number(card.dataset.option));
  };
  const unfocus = () => focus(-1);
  try {
    if (!targets.length) {
      await wait(1500);
    } else if (targets.length === 1) {
      await wait(450);
      for (const c of box.children) c.classList.toggle('is-picked', Number(c.dataset.option) === targets[0]);
      await wait(800);
      idx = targets[0];
    } else {
      box.addEventListener('click', choose);
      back.addEventListener('click', unfocus);
      await waitClick(ok, () => picked >= 0);
      idx = picked;
    }
    /* 裝上：那張角色牌閃一下 */
    if (idx != null) {
      const card = [...box.children].find(c => Number(c.dataset.option) === idx);
      if (card) await done(card.animate([{ filter: 'brightness(1.9)' }, { filter: 'none' }], { duration: 420, easing: 'ease-out' }));
    }
  } finally {
    box.removeEventListener('click', choose);
    back.removeEventListener('click', unfocus);
    showPart('pickScreen', false);
    screen.classList.remove('is-focus', 'is-equip', 'is-equip-auto');
    tcgRoot.classList.remove('is-picking');
    reroll.classList.remove('is-behind');
    detail.replaceChildren();
    sub.textContent = subText;
    back.hidden = true;
    ghost.remove();
  }
  resolveEquip(g, 0, idx);
  takeEvents(g);
  BATTLE.view = viewOf(g);
  addLog(idx != null ? `裝備：${def.name} → ${chars[idx].name}` : `裝備貼紙作廢：${def.name}`);
  await wait(200);
}

/* 擲骰：黑畫面的時候把整把骰子的物理先算好（js/tcg/dice.js）。黑畫面一淡出，骰子已經在聚光燈上方的空中
   往下掉（86.2），落下、彈跳、互撞、滾一滾停住；下方中央的框飾發金光。回傳停下來的骰子（照 S.dice 的順序） */
async function rollDice() {
  const stage = $tcg('.dice-stage');
  const events = ownEventDice();                    // 我方的事件骰子跟著一起丟（排在最後面）
  let roll;
  await blackout(() => {
    setPhase('roll');
    stage.replaceChildren();
    stage.classList.add('is-lit');
    roll = prepareRoll(stage, [...S.dice, ...events.map(die => die.face + 1)],
      { settle: [1.4, 1.8], stickers: [...S.dice.map(() => null), ...events.map((die, k) => shownEventFaces(k))],
        frames: [...S.dice.map((value, i) => dieLookAt('normal', i).frame), ...events.map((die, k) => dieLookAt('event', k).frame)] });
  }, 0, { early: true });
  stage.classList.remove('is-thrown');
  void stage.offsetWidth;
  stage.classList.add('is-thrown');
  await roll.play();
  await wait(150);
  return roll.dice;
}

/* 2×4 的格子：一欄一欄排（每欄先上後下） */
const gridShift = () => (ownEventDice().length ? -LAYOUT.eventShift : 0);   // 有事件骰子：整組往左移，見 LAYOUT.eventShift

function gridSpot(k) {
  return [LAYOUT.diceGrid.x[Math.floor(k / 2)] + gridShift(), LAYOUT.diceGrid.y[k % 2]];
}

function gridDie(value, k) {
  const die = makeDie(value, DIE_SIZE.grid, null, dieLookAt('normal', k).frame);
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

/* ------------------------------------------------------------
   事件骰子（貼的是裝備貼紙，js/tcg/engine.js 的 EQUIPS）：重擲畫面在 2×4 格子右邊排成一欄，下面寫朝上那面的貼紙；和元素骰一起選要不要重擲
   ------------------------------------------------------------ */
const ownEventDice = () => (BATTLE.view && BATTLE.view.players[0].eventDice) || [];

function eventGridDie(die, k) {
  const faces = shownEventFaces(k) || die.faces;      // 擲到的貼紙還沒在畫面上撕：先照樣貼著
  const node = makeDie(die.face + 1, DIE_SIZE.grid, faces, dieLookAt('event', k).frame);
  node.style.left = `${LAYOUT.eventGrid.x + gridShift()}px`;
  node.style.top = `${LAYOUT.eventGrid.y[k]}px`;
  node.dataset.event = k;
  const id = faces[die.face];
  const caption = make('span', 'die3d__caption', node, id ? EQUIPS[id].name : '空白');
  caption.title = id ? EQUIPS[id].text : '這一面沒有貼紙，沒有效果';
  return node;
}

/* 事件骰子飛到右邊那一欄、同時轉正：sources[k] 是第 k 顆要從哪顆骰子（擲骰停下來的）飛過來，null 是留在原地（current[k]） */
function flyEventDice(sources, current = []) {
  const box = $tcg('.reroll__events');
  const list = ownEventDice();
  const jobs = [];
  const nodes = list.map((die, k) => {
    if (!sources[k]) return current[k];
    const from = rolledBox(sources[k]);
    const node = eventGridDie(die, k);
    if (current[k]) current[k].remove();
    box.append(node);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      sources[k].style.visibility = 'hidden';
      if (sources[k].roll) sources[k].roll.shadow.style.visibility = 'hidden';
    }));
    jobs.push(done(flyFrom(node, from, { duration: 250, delay: 80 + k * 10 })), straightenDie(node, die.face + 1, sources[k].rows, { duration: 250, delay: 80 + k * 10 }));
    return node;
  });
  return Promise.all(jobs).then(() => nodes);
}

/* 重擲骰子（88.0–93.6） */
async function chooseReroll(rolled) {
  const screen = $tcg('.reroll');
  const stage = $tcg('.dice-stage');
  screen.dataset.step = 'arrive';
  screen.querySelector('.screen__title').textContent = '重擲骰子';
  setPhase('reroll');
  stage.classList.remove('is-lit');

  /* 骰子照順序飛進格子（88.0–88.2），0.2 秒後才出現標題、說明、確定鈕、右上的標籤和眼睛鈕；事件骰子飛到右邊那一欄 */
  const count = S.dice.length;
  const events = ownEventDice();
  screen.classList.toggle('has-events', events.length > 0);
  const order = sortedOrder(S.dice);
  S.dice = order.map(i => S.dice[i]);
  let [grid, eventGrid] = await Promise.all([
    flyIntoGrid(order.map(i => rolled[i])),
    flyEventDice(events.map((_, k) => rolled[count + k])),
  ]);
  stage.replaceChildren();
  await peelQueue(eventGrid);                        // 事件骰子擲到裝備貼紙：撕下來、選要裝在誰身上
  screen.dataset.step = 'choose';
  showPart('firstTag', true);
  showPart('peek', true);

  const boxes = [$tcg('.reroll__dice'), $tcg('.reroll__events')];
  const toggle = event => {
    if (screen.dataset.step === 'choose') event.target.closest('.die3d')?.classList.toggle('is-picked');
  };
  boxes.forEach(box => box.addEventListener('click', toggle));
  try {
    await waitClick($tcg('.reroll > .pill'));
  } finally {
    boxes.forEach(box => box.removeEventListener('click', toggle));
  }
  screen.dataset.step = 'rolling';
  showPart('firstTag', false);
  showPart('peek', false);
  addLog('重擲骰子');

  const picked = grid.filter(die => die.classList.contains('is-picked'));
  const pickedEvents = eventGrid.filter(die => die.classList.contains('is-picked'));
  await wait(150);
  if (picked.length || pickedEvents.length) {
    /* 選到的骰子炸成金色光點；沒選到的暫時飛到右上排成一列（90.6）；沒選到的事件骰子留在原地 */
    for (const die of [...picked, ...pickedEvents]) {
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
    const values = picked.length ? rerollValues(picked.map(old => S.dice[Number(old.dataset.index)])) : [];
    picked.forEach((old, j) => { S.dice[Number(old.dataset.index)] = values[j]; });
    const indices = pickedEvents.map(die => Number(die.dataset.event));
    const faces = indices.length ? rerollEventFaces(indices) : [];
    const after = ownEventDice();
    const roll = prepareRoll(stage, [...values, ...faces.map(face => face + 1)],
      { settle: [1, 1.35], stickers: [...values.map(() => null), ...indices.map(k => shownEventFaces(k))],
        frames: [...picked.map(old => dieLookAt('normal', Number(old.dataset.index)).frame), ...indices.map(k => dieLookAt('event', k).frame)] });
    stage.classList.remove('is-thrown');
    void stage.offsetWidth;
    stage.classList.add('is-thrown');
    await roll.play();
    await wait(100);

    /* 全部骰子照新的順序飛回格子（92.6–92.8）；重擲的事件骰子飛回右邊那一欄 */
    const sources = grid.map(die => (picked.includes(die) ? roll.dice[picked.indexOf(die)] : die));
    const next = sortedOrder(S.dice);
    S.dice = next.map(i => S.dice[i]);
    stage.classList.remove('is-lit');
    const eventSources = after.map((_, k) => (indices.includes(k) ? roll.dice[values.length + indices.indexOf(k)] : null));
    [grid, eventGrid] = await Promise.all([flyIntoGrid(next.map(i => sources[i])), flyEventDice(eventSources, eventGrid)]);
    stage.replaceChildren();
    showPart('diceStage', false);
    await peelQueue(eventGrid);                      // 重擲的事件骰子又擲到裝備貼紙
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
    $tcg('.reroll__events').replaceChildren();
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
  if (on) { closeDetail(); hideTip(); }      // 打開選單：角色詳情、釘住的說明都收起來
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

  /* 我方名牌的位置先亮起來，再炸開：金色光芒往右上散開，橘色光點灑滿左半邊（111.2–112.4）。
     選出戰角色時就投降的話名牌還沒填，沒有頭像：改用名牌本身，頭像是名牌最左邊 80px 寬、上下置中的那一塊 */
  const avatarNode = $tcg('.plate--own .plate__avatar');
  const plate = stageBox(avatarNode || $tcg('.plate--own'));
  const x = plate.x + (avatarNode ? plate.w / 2 : 40);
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
  if (act === 'yes') { S.surrendered = true; return defeat().catch(ignoreStop); }
  if (act === 'quit') return quitMatch();
  if (act === 'retry') return restartMatch();
  if (act === 'victoryToggle') return toggleVictoryView();
  if (act === 'victoryQuit') return leaveVictory('quit');
  if (act === 'victoryRetry') return leaveVictory('retry');

  if (tcgRoot.classList.contains('is-peek') && !event.target.closest('button')) { tcgRoot.classList.remove('is-peek'); return; }

  /* 選單開著：點別的地方就關掉 */
  if (isOn('tcgMenu') && !event.target.closest('.tcg-menu')) toggleMenu(false);
  if (event.target.closest('.game-log')) return;

  /* 說明面板：點底線字開關規則解釋（clickKeyword）；角色詳情點技能列、狀態列展開／收起（可以同時展開好幾個） */
  const keyword = event.target.closest('.kw');
  if (keyword) return clickKeyword(keyword);
  const row = event.target.closest('.skill-row__head, .status-list__head');
  if (row) return row.parentElement.classList.toggle('is-open');
  if (event.target.closest('.sheet')) return;

  /* 召喚物、支援、出戰狀態：釘住它的說明（再點一次收起來）；點別的地方就收起來 */
  const pin = event.target.closest(PIN_TARGETS);
  if (pin && pin.dataset.name) return pinTip(pin);
  if (tipPinned) hideTip();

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
  if (closeRuleSheet()) return;                                       // 先收起點底線字打開的規則解釋
  if (typeof cancelDraft === 'function' && cancelDraft()) return;     // 再取消正在預備的操作（js/tcg/battle.js）
  if (tipPinned) { hideTip(); return; }                               // 釘住的說明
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
  tcgRoot.querySelectorAll('.field, .hand, .status-zone, .supports--opp, .summons--own, .summons--opp, .combat--own, .combat--opp, .skills, .opp-hand, .dice-rail__list, .reroll__dice, .reroll__events, .dice-stage, .tip-slot, .char-detail, .pick-screen__cards')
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
  setPhase('handoff');              // 行動牌和抓牌拿掉了：VS 之後不發牌、不換牌，直接選出戰角色
  await pickActive();
  await firstRound();
  await battleLoop();
}

/* 第一回合：回合開始的橫幅 → 擲骰 → 重擲 → 進入行動階段（「戰鬥開始時」的效果在這裡發動） */
async function firstRound() {
  rollPhase(BATTLE.g);
  aiReroll(BATTLE.g, 1);                            // 對手重擲：1–3 點的重擲（js/tcg/ai.js）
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
  S.surrendered = false;
  setView('tcg');
  playMatch().catch(ignoreStop);
}

function restartMatch() {
  S.surrendered = false;
  playMatch(true).catch(ignoreStop);
}

/* 退出挑戰：onExit 會知道這局是不是中途放棄的（放棄的話對話從頭開始，見 js/flow.js 的 choose） */
function quitMatch() {
  const surrendered = S.surrendered;
  S.surrendered = false;
  resetMatch();
  setPhase('vs');
  if (S.onExit) S.onExit({ surrendered });
}

/* 退出挑戰時的白色載入畫面：淡入 → 收掉這一局（真的做完才往下）→ 回到對話 → 淡出。不硬等錄影的秒數 */
async function quitWithLoading() {
  const node = $tcg('.loading');
  /* 07:04：中間的徽記、「七聖召喚」和一則小提示、下面一條線中間是七個元素圖示。*/
  node.querySelector('.loading__tip').textContent = TCG.tips.length ? TCG.tips[(S.tip + 1) % TCG.tips.length] : '';
  node.querySelector('.loading__icons').replaceChildren(...VS_ICONS.map(elementIcon));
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


/* ------------------------------------------------------------
   網址後面加 ?phase=名稱 可以直接跳到某個畫面（比對影片用），之後照常往下演；跳過的步驟交給規則引擎做
   （不換牌、我方選第一位出戰、不重擲）：
     vs        VS 載入（和從對話進來一樣）
     mulligan  （發牌、換牌已經拿掉，和 pick 一樣）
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
    if (from('pick')) { setPhase('handoff'); await pickActive(); }
    if (from('reroll')) {
      if (!from('pick')) setPhase('turn');
      await firstRound();
    } else {                                       // 跳過擲骰：直接進入行動階段
      rollPhase(g);
      aiReroll(g, 1);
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
