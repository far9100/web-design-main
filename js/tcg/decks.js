/* ============================================================
   七聖召喚：牌組列表、編輯牌組
   照參考影片「原神 2026-10-25 01-00-10.mp4」做的：對話選「先調整一下牌組…」（data/dialogue.js 的「選項（牌組）」）打開，
   關掉之後回到同一句對話的選項。
   牌組在 data/tcg-decks.js；可以放進牌組的角色牌在 data/card-index.js（tools/make-card-index.py 產生）；
   卡片照 card-main 的作法畫（js/tcg/card-art.js 的 cardArt）；位置和大小在 css/tcg/decks.css。
   註解裡括號中的秒數是影片的時間。
   要在 js/flow.js、data/tcg-data.js、data/card-index.js、data/tcg-decks.js、js/tcg/render.js、js/tcg/card-art.js 之後，js/ui.js 之前載入
   ============================================================ */

/* 時間（毫秒）。換畫面都是：舊的淡出 → 中間只看得到後面的場景 → 新的淡入 */
const DECK_TIME = {
  openGap: 410,       // 選了選項、對話介面消失之後，過多久牌組列表才淡入（7.17–7.58）
  listIn: 120,        // 牌組列表淡入（7.60–7.72）
  listOut: 120,       // 牌組列表淡出（33.39–33.51）
  editGap: 330,       // 列表 → 編輯：中間只看到場景（33.52–33.85）
  editIn: 150,        // 編輯牌組淡入（33.86–34.01）
  editOut: 200,       // 編輯牌組淡出（45.88–46.08）
  listGap: 170,       // 編輯 → 列表：中間只看到場景（46.12–46.29）
  closeGap: 330,      // 關掉牌組列表之後，過多久對話介面才回來（影片沒有，照列表 → 編輯）
  press: 150,         // 按下確認框的按鈕之後，過多久才開始換畫面（45.71 按下、45.88 開始淡出）
  dialogIn: 100,      // 確認框淡入（44.50–44.60）
  detailIn: 150,      // 卡牌詳情淡入、淡出（自己定的）
  dwell: 1270,        // 滑鼠停在牌組上多久，兩側出現箭頭（21.10、23.33、25.70、27.59）
  ringDelay: 450,     // 按住牌組多久，頂端出現藍色的進度圈（「原神 2026-11-06 03-01-15.mp4」4.85 按下、5.30 出現）
  longPress: 1200,    // 按住多久開始排序：進度圈轉滿一圈（5.35–6.05）就開始（6.10）；圈轉一圈的時間 = longPress − ringDelay，css/tcg/decks.css 的 .dbox__ring 要一樣
  settle: 400,        // 拖過頭放開之後彈回去（11.22–11.63）
};

/* 位置（舞台座標）：
     DECK_ROW   牌組列表：第一組牌組盒的中心 x、每組相隔；打開時出戰中的那一組放在 x=1307（7.7）
     DECK_POOL  編輯牌組下面那一排：卡寬、相隔、第一張的中心離凹槽左邊多遠、凹槽多寬（34.6）
     頭像       三個圓心的 x、y（裁臉在 js/tcg/render.js 的 faceCrop）
     DECK_DROP_LINE  拖到這條線以上放開才算加進牌組（分隔線的下緣） */
const DECK_ROW = { first: 245.3, gap: 465.6, openAt: 1307 };
const DECK_POOL = { width: 161, gap: 187.4, first: 133, view: 1764 };
const DECK_SLOT_X = [704, 960, 1216];
const DECK_SLOT_Y = 274;
const DECK_DROP_LINE = 470;
const DECK_MAX_COPIES = 2;          // 同一張行動牌最多幾張
const DECK_RUBBER = .45;            // 拖過頭的時候只跟著走這麼多

const decksRoot = document.querySelector('.decks');
const deckListScreen = decksRoot.querySelector('.deck-list');
const deckEditScreen = decksRoot.querySelector('.deck-edit');
const deckConfirm = decksRoot.querySelector('.deck-confirm');
const deckChoose = decksRoot.querySelector('.deck-choose');
const deckDetail = decksRoot.querySelector('.deck-detail');
const deckTrack = deckListScreen.querySelector('.deck-list__track');
const deckRowNode = deckListScreen.querySelector('.deck-list__row');
const deckSlotsNode = deckEditScreen.querySelector('.deck-slots');
const deckPoolNode = deckEditScreen.querySelector('.deck-pool');
const deckPoolRow = deckPoolNode.querySelector('.deck-pool__row');
const deckDiceNode = deckEditScreen.querySelector('.deck-dice');
const deckDiceNote = deckEditScreen.querySelector('.deck-dice__note');
const deckDragLayer = deckEditScreen.querySelector('.deck-drag');
const deckHint = deckEditScreen.querySelector('.deck-hint');
const deckTitle = deckEditScreen.querySelector('.deck-edit__name');
const deckLookScreen = decksRoot.querySelector('.deck-look-screen');

/* 角色牌：卡圖的資料夾 → data/card-index.js 的那一筆（名稱、生命值、元素、臉的位置） */
const CHARACTER_LIST = window.CARD_INDEX || [];
const CHARACTER_OF = Object.fromEntries(CHARACTER_LIST.map(entry => [entry.card, entry]));
const characterData = card => ({ card, name: (CHARACTER_OF[card] && CHARACTER_OF[card].name) || card.split('/').pop() });

/* 只在牌組畫面用到的行動牌併進 TCG.cards（render.js 的 actionCard 從那裡找） */
for (const [id, data] of Object.entries(TCG_DECKS.cards || {})) if (!TCG.cards[id]) TCG.cards[id] = data;

/* 牌組：characters 一律整理成三格（空的是 null），張數是 0 的行動牌拿掉。
   created 是這一組建立好了沒有：還沒建立的在列表上是「創建新牌組」（點一下打開編輯牌組）；
   保存過一次就算建立好了——不能出戰但還是選了保存也一樣，列表上照常畫牌組盒、顯示「未滿足出戰要求」（leaveDeckEditor）。
   data/tcg-decks.js 沒寫 created 的話：能出戰的算建立好了，不能出戰的（例如空的牌組）還沒建立 */
function copyDeck(deck) {
  const copy = {
    name: deck.name || '我的牌組',
    characters: [0, 1, 2].map(i => (deck.characters || [])[i] || null).map(card => (isAllowedCharacter(card) ? card : null)),   // 暫時拿掉的角色變成空位
    actions: (deck.actions || []).filter(([, n]) => n > 0).map(([id, n]) => [id, n]),
    eventDice: copyEventDice(deck.eventDice),            // 兩顆事件骰子各六面的裝備貼紙（天賦、武器、聖遺物；js/tcg/engine.js 的 EQUIPS；null 是空白面）
    board: deck.board || '蒙德',
    diceLook: copyDiceLook(deck.diceLook),               // 每一顆骰子的外觀（邊框、底圖），見 copyDiceLook
  };
  copy.created = deck.created != null ? Boolean(deck.created) : !deckProblem(copy);
  return copy;
}

/* 每一顆骰子的外觀（js/tcg/dice.js 的 DIE_LOOKS）：normal 是普通骰子（和對局一樣多顆）、event 是事件骰子，
   每一顆 { frame 邊框（DIE_FRAMES，預設和角色牌一樣是金框）, base 底圖（DIE_BASES） }。
   舊的格式（整副牌組一組 { frame, base }）：每一顆都用那一組 */
const normalDiceCount = () => (typeof MATCH !== 'undefined' && MATCH.dice) || 8;      // 普通骰子和對局一樣多（js/tcg/battle.js 的 createGame）
function copyDiceLook(look) {
  const one = l => ({ frame: DIE_FRAMES[l?.frame] ? l.frame : 'gold', base: DIE_BASES[l?.base] ? l.base : 'default' });
  const list = (each, n) => Array.from({ length: n }, (_, i) => one(Array.isArray(each) ? each[i] : look));
  return { normal: list(look?.normal, normalDiceCount()), event: list(look?.event, EVENT_DICE_PER_PLAYER) };
}

const sameDeck = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const charCount = deck => deck.characters.filter(Boolean).length;
const actionTotal = deck => deck.actions.reduce((sum, [, n]) => sum + n, 0);

/* 失效的行動牌：data/tcg-decks.js 的 requires 寫了要哪一位角色，那位角色不在牌組裡 */
function isVoid(deck, id) {
  const need = TCG.cards[id] && TCG.cards[id].requires;
  return Boolean(need && !deck.characters.includes(need));
}

const hasVoid = deck => deck.actions.some(([id]) => isVoid(deck, id));

/* 牌組不能出戰的原因（確認框裡橘色的那一行）；可以出戰就是空字串。
   事件牌拿掉之後湊不到30張，行動牌只限制最多30張 */
function deckProblem(deck) {
  if (hasVoid(deck)) return '牌組中包含無法出戰的卡牌';
  if (charCount(deck) < 3) return '牌組中的角色牌不足3張';
  if (actionTotal(deck) > 30) return '牌組中的行動牌不能超過30張';
  if (deck.actions.some(([id, n]) => n > (TCG.cards[id]?.legend ? 1 : DECK_MAX_COPIES))) return '牌組中的同名卡牌超過上限';
  if (deck.actions.filter(([id]) => TCG.cards[id]?.legend).reduce((n, [,count]) => n + count, 0) > 1) return '牌組中只能包含1張秘傳牌';           // 影片沒有這一句，自己寫的
  return eventDiceProblem(deck.eventDice, deck.characters);   // 事件骰子的裝備貼紙：超過上限、換掉角色之後用不了的（天賦、武器種類）
}

const DK = {
  decks: TCG_DECKS.decks.map(copyDeck),
  active: Math.max(0, Math.min(TCG_DECKS.active || 0, TCG_DECKS.decks.length - 1)),   // 出戰中的牌組
  selected: 0,        // 列表上選到的牌組
  editing: -1,        // 正在編輯第幾組
  draft: null,        // 編輯中的牌組（保存了才寫回 decks）
  tab: 'chars',       // 編輯牌組的分頁：chars 角色牌、dice 事件骰子
  onExit: null,       // 關掉牌組畫面之後要做的事（回到對話）
  busy: false,        // 正在換畫面：這時候按什麼都沒反應
};

/* 出戰中的那一組一定是建立好的；建立好的牌組排在前面，「創建新牌組」都排在最後面（和原版一樣） */
DK.decks[DK.active].created = true;
{
  const order = DK.decks.map((deck, i) => i).sort((a, b) => DK.decks[b].created - DK.decks[a].created || a - b);
  DK.active = order.indexOf(DK.active);
  DK.decks = order.map(i => DK.decks[i]);
}
const createdCount = () => DK.decks.filter(deck => deck.created).length;

/* 牌組裡的角色牌先載入，打開列表時卡圖就不用等 */
for (const deck of DK.decks) for (const card of deck.characters) if (card) loadCardDef(card);

/* ------------------------------------------------------------
   小工具：等待、舞台座標、淡入淡出、左右拖動的一排
   ------------------------------------------------------------ */
const deckSleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const clampTo = (value, low, high) => Math.min(high, Math.max(low, value));

function deckPoint(event) {
  const base = stage.getBoundingClientRect();
  const k = base.width / 1920;
  return { x: (event.clientX - base.left) / k, y: (event.clientY - base.top) / k };
}

function deckRect(node) {
  const base = stage.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  const k = base.width / 1920;
  return { x: (box.left - base.left) / k, y: (box.top - base.top) / k, w: box.width / k, h: box.height / k };
}

async function deckFadeIn(node, ms) {
  node.getAnimations().forEach(animation => animation.cancel());
  node.classList.add('is-on');
  await node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms }).finished.catch(() => {});
}

async function deckFadeOut(node, ms) {
  const fade = node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' });
  await fade.finished.catch(() => {});
  node.classList.remove('is-on');
  fade.cancel();
}

/* 左右拖動的一排（牌組列表、下面那排卡）：apply(value) 把畫面捲到 value，max() 是最多能捲多少。
   拖過頭只跟著走 DECK_RUBBER，放開之後彈回去；滾輪也能捲 */
function deckScroller(apply, max) {
  const s = { value: 0, target: 0, frame: 0, moving: false, max };
  s.set = value => { s.value = value; apply(value); };
  s.stop = () => { cancelAnimationFrame(s.frame); s.moving = false; };
  s.clamp = value => clampTo(value, 0, s.max());
  s.rubber = value => {
    const top = s.max();
    return value < 0 ? value * DECK_RUBBER : value > top ? top + (value - top) * DECK_RUBBER : value;
  };
  s.tween = (to, ms) => {
    s.stop();
    const from = s.value;
    const t0 = performance.now();
    s.target = to;
    s.moving = true;
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      s.set(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) s.frame = requestAnimationFrame(step);
      else s.moving = false;
    };
    s.frame = requestAnimationFrame(step);
  };
  s.settle = () => s.tween(s.clamp(s.value), DECK_TIME.settle);
  s.wheel = delta => s.tween(s.clamp((s.moving ? s.target : s.value) + delta), 250);
  return s;
}

const listScroll = deckScroller(value => { deckRowNode.style.transform = `translateX(${-value}px)`; },
  () => Math.max(0, DECK_ROW.first * 2 + DECK_ROW.gap * (DK.decks.length - 1) - 1920));
const poolScroll = deckScroller(value => { deckPoolRow.style.transform = `translateX(${-value}px)`; renderPoolWindow(); },
  () => Math.max(0, DECK_POOL.first * 2 + DECK_POOL.gap * (poolItems().length - 1) - DECK_POOL.view));

/* 只能左右拖動、點一下的一排（行動牌分頁上面的牌組）：onTap 收到按下去的那個元素 */
function scrollRow(node, scroller, onTap) {
  let g = null;
  node.addEventListener('pointerdown', event => {
    if (event.button !== 0 || DK.busy) return;
    scroller.stop();
    g = { id: event.pointerId, x0: deckPoint(event).x, start: scroller.value, target: event.target, moved: false };
    node.setPointerCapture(event.pointerId);
  });
  node.addEventListener('pointermove', event => {
    if (!g || event.pointerId !== g.id) return;
    const dx = deckPoint(event).x - g.x0;
    if (!g.moved && Math.abs(dx) > 8) g.moved = true;
    if (g.moved) scroller.set(scroller.rubber(g.start - dx));
  });
  const end = (event, cancelled) => {
    if (!g || event.pointerId !== g.id) return;
    const was = g;
    g = null;
    if (was.moved) scroller.settle();
    else if (!cancelled) onTap(was.target);
  };
  node.addEventListener('pointerup', event => end(event, false));
  node.addEventListener('pointercancel', event => end(event, true));
  node.addEventListener('wheel', event => { if (!DK.busy) scroller.wheel(event.deltaY + event.deltaX); }, { passive: true });
}

/* ------------------------------------------------------------
   牌組列表
   ------------------------------------------------------------ */
function renderDeckList() {
  deckRowNode.replaceChildren(...DK.decks.map(deckBoxNode));
  [...deckRowNode.children].forEach((node, i) => {
    node.dataset.index = i;
    node.style.setProperty('--cx', DECK_ROW.first + DECK_ROW.gap * i);
  });
  markDeckBoxes();
}

/* 選到的牌組抬起來、出戰中的牌組有交叉雙劍；選到的牌組不能出戰時「選擇」變暗 */
function markDeckBoxes() {
  for (const node of deckRowNode.children) {
    const i = Number(node.dataset.index);
    node.classList.toggle('is-selected', i === DK.selected);
    node.classList.toggle('is-active', i === DK.active);
  }
  const choose = deckListScreen.querySelector('[data-act="choose"]');
  choose.classList.toggle('is-dim', Boolean(deckProblem(DK.decks[DK.selected])));
}

/* 一個牌組盒：底板、三張角色牌（缺的是卡背）、小卡背、牌桌小圖、名稱、出戰中的標記、不能出戰的提示、兩側的箭頭。
   還沒建立的牌組（deck.created 是 false）只有「創建新牌組」：底板換成有「＋」徽章的那張、下面一行字；
   滑鼠移上去一樣會抬起來，但不能長按排序（沒有箭頭），點一下就打開編輯牌組（endDeckGesture） */
function deckBoxNode(deck) {
  const node = make('div', 'dbox');
  const box = make('img', 'dbox__box', node);
  box.alt = '';
  if (!deck.created) {
    node.classList.add('dbox--new');
    box.src = 'icons/tcg/deck-create.svg';
    make('p', 'dbox__create', node, '創建新牌組');
    node.addEventListener('pointerenter', () => { if (!deckGesture) node.classList.add('is-hover'); });
    node.addEventListener('pointerleave', () => node.classList.remove('is-hover'));
    return node;
  }
  box.src = 'icons/tcg/deck-box.svg';
  for (const k of [2, 1, 0]) {                       // 由後往前疊：第三張在最後面
    const card = deck.characters[k];
    const shell = cardShell(`dbox__card dbox__card--${k}`, 225.4, card ? characterData(card) : null).card;
    if (!card) shell.classList.add('card--back');
    node.append(shell);
  }
  const back = make('img', 'dbox__back', node);
  back.src = 'icons/tcg/card-back.svg';
  back.alt = '';
  const mat = make('div', 'dbox__mat', node);
  mat.style.backgroundImage = `url("images/boards/${(boxOf(deck.board) || CARD_BOX_LIST[0] || {}).file}")`;   // deck.board 是牌盒名稱，圖檔名照 data/card-boxes.js
  const frame = make('img', '', mat);
  frame.src = 'icons/tcg/deck-mat-frame.svg';
  frame.alt = '';
  make('p', 'dbox__name', node, deck.name);
  const badge = make('img', 'dbox__badge', node);
  badge.src = 'icons/tcg/deck-badge.svg';
  badge.alt = '';
  if (deckProblem(deck)) make('p', 'dbox__warn', node, '未滿足出戰要求');
  make('span', 'dbox__ring', node);                  // 長按排序的進度圈（頂端，css/tcg/decks.css）
  for (const side of ['l', 'r']) {
    const arrow = make('img', `dbox__arrow dbox__arrow--${side}`, node);
    arrow.src = 'icons/tcg/deck-arrow.svg';
    arrow.alt = '';
  }

  /* 滑鼠移上去抬起來；停著不動一陣子，兩側出現箭頭（長按排序的提示） */
  node.addEventListener('pointerenter', () => { if (!deckGesture) node.classList.add('is-hover'); });
  node.addEventListener('pointerleave', () => {
    node.classList.remove('is-hover', 'is-dwell');
    clearTimeout(node.dwellTimer);
  });
  node.addEventListener('pointermove', () => {
    if (deckGesture || node.classList.contains('is-dwell')) return;
    clearTimeout(node.dwellTimer);
    node.dwellTimer = setTimeout(() => node.classList.add('is-dwell'), DECK_TIME.dwell);
  });
  return node;
}

/* 列表上的滑鼠：按下去就選到那一組（「創建新牌組」放開時直接打開編輯牌組）；左右拖動捲動整列；
   按住建立好的牌組不放：0.45 秒後頂端出現藍色的進度圈、轉滿一圈（共 1.2 秒）就開始排序，拖到別的位置放開
   （只能排在建立好的牌組之間）。照「原神 2026-11-06 03-01-15.mp4」 */
let deckGesture = null;

deckTrack.addEventListener('pointerdown', event => {
  if (event.button !== 0 || DK.busy) return;
  const node = event.target.closest('.dbox');
  listScroll.stop();
  deckGesture = { id: event.pointerId, x0: deckPoint(event).x, start: listScroll.value, node, mode: 'press' };
  deckTrack.setPointerCapture(event.pointerId);
  if (node) {
    node.classList.add('is-held');
    clearTimeout(node.dwellTimer);                    // 按住的時候不出現停留的箭頭：箭頭要等進度圈轉滿、開始排序才出現（6.10）
    if (!node.classList.contains('dbox--new')) {
      selectDeck(Number(node.dataset.index));         // 按下去就選到（4.9），不用等放開
      deckGesture.ringTimer = setTimeout(() => node.classList.add('is-charging'), DECK_TIME.ringDelay);
      deckGesture.timer = setTimeout(() => startDeckSort(deckGesture), DECK_TIME.longPress);
    }
  }
});

/* 按住的提示收掉（放開、改成捲動、開始排序時） */
function releaseDeckHold(g) {
  clearTimeout(g.timer);
  clearTimeout(g.ringTimer);
  if (g.node) g.node.classList.remove('is-held', 'is-charging');
}

deckTrack.addEventListener('pointermove', event => {
  const g = deckGesture;
  if (!g || event.pointerId !== g.id) return;
  const dx = deckPoint(event).x - g.x0;
  if (g.mode === 'press' && Math.abs(dx) > 8) {
    releaseDeckHold(g);
    g.mode = 'scroll';
  }
  if (g.mode === 'scroll') listScroll.set(listScroll.rubber(g.start - dx));
  else if (g.mode === 'sort') moveDeckSort(g, dx);
});

function endDeckGesture(event, cancelled) {
  const g = deckGesture;
  if (!g || event.pointerId !== g.id) return;
  deckGesture = null;
  releaseDeckHold(g);
  if (g.mode === 'press' && g.node && !cancelled) {
    selectDeck(Number(g.node.dataset.index));
    if (g.node.classList.contains('dbox--new')) openDeckEditor(DK.selected);   // 創建新牌組：直接打開編輯牌組
  }
  else if (g.mode === 'scroll') listScroll.settle();
  else if (g.mode === 'sort') endDeckSort(g);
}

deckTrack.addEventListener('pointerup', event => endDeckGesture(event, false));
deckTrack.addEventListener('pointercancel', event => endDeckGesture(event, true));
deckTrack.addEventListener('wheel', event => { if (!DK.busy) listScroll.wheel(event.deltaY + event.deltaX); }, { passive: true });

function selectDeck(i) {
  DK.selected = i;
  markDeckBoxes();
}

/* 排序：按住的牌組跟著滑鼠左右走，經過的牌組讓出位置；放開時排進新的位置 */
function startDeckSort(g) {
  g.mode = 'sort';
  g.from = Number(g.node.dataset.index);
  g.to = g.from;
  releaseDeckHold(g);                                 // 進度圈轉滿：圈消失，兩側出現箭頭（6.10）
  g.node.classList.add('is-sorting');
}

function moveDeckSort(g, dx) {
  const last = createdCount() - 1;                   // 建立好的牌組都在前面：不能排到「創建新牌組」那幾格
  const offset = clampTo(dx, -g.from * DECK_ROW.gap - 40, (last - g.from) * DECK_ROW.gap + 40);
  g.node.style.setProperty('--drag', offset);
  const to = clampTo(Math.round(g.from + offset / DECK_ROW.gap), 0, last);
  if (to === g.to) return;
  g.to = to;
  for (const other of deckRowNode.children) {
    if (other === g.node) continue;
    const i = Number(other.dataset.index);
    let slot = i;
    if (g.from < to && i > g.from && i <= to) slot = i - 1;
    if (g.from > to && i < g.from && i >= to) slot = i + 1;
    other.style.setProperty('--cx', DECK_ROW.first + DECK_ROW.gap * slot);
  }
}

function endDeckSort(g) {
  const node = g.node;
  node.classList.remove('is-sorting', 'is-dwell');
  /* 先把位置換成新的那一格、--drag 補上差距（看起來沒動），下一格再讓 --drag 慢慢回到 0 */
  const offset = Number(node.style.getPropertyValue('--drag')) || 0;
  node.style.transitionProperty = '--lift, --grow';
  node.style.setProperty('--cx', DECK_ROW.first + DECK_ROW.gap * g.to);
  node.style.setProperty('--drag', offset - (g.to - g.from) * DECK_ROW.gap);
  void node.offsetWidth;
  node.style.transitionProperty = '';
  node.style.setProperty('--drag', 0);
  if (g.to !== g.from) {
    const [moved] = DK.decks.splice(g.from, 1);
    DK.decks.splice(g.to, 0, moved);
    const remap = i => {
      if (i === g.from) return g.to;
      if (g.from < g.to && i > g.from && i <= g.to) return i - 1;
      if (g.from > g.to && i < g.from && i >= g.to) return i + 1;
      return i;
    };
    DK.active = remap(DK.active);
    const nodes = [...deckRowNode.children].sort((a, b) => a.dataset.index - b.dataset.index);
    nodes.splice(g.to, 0, ...nodes.splice(g.from, 1));
    nodes.forEach((each, i) => { each.dataset.index = i; });
  }
  selectDeck(g.to);
}

/* 選擇：選到的牌組變成出戰中的牌組（不能出戰的不行），交叉雙劍跳一下，然後關掉牌組列表回到對話的選項 */
async function chooseDeck() {
  if (DK.busy) return;
  if (deckProblem(DK.decks[DK.selected])) {           // 不能出戰：問要不要更改牌組（出戰牌組的確認框）
    deckFadeIn(deckChoose, DECK_TIME.dialogIn);
    return;
  }
  if (DK.active !== DK.selected) {
    DK.busy = true;
    DK.active = DK.selected;
    markDeckBoxes();
    const badge = [...deckRowNode.children].find(node => Number(node.dataset.index) === DK.active).querySelector('.dbox__badge');
    await badge.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }],
      { duration: 300, easing: 'ease-out' }).finished.catch(() => {});
    DK.busy = false;
  }
  closeDecks();
}

/* ------------------------------------------------------------
   打開、關掉牌組畫面
   onExit：關掉之後要做的事；screen 寫 'edit' 就直接打開編輯牌組（index 是第幾組，不寫就是出戰中的那一組）
   ------------------------------------------------------------ */
function openDecks(onExit, screen = 'list', index) {
  if (DK.busy) return;
  DK.onExit = onExit;
  DK.selected = index != null && DK.decks[index] ? index : DK.active;
  DK.busy = true;
  setView('decks');
  renderDeckList();
  listScroll.set(listScroll.clamp(DECK_ROW.first + DECK_ROW.gap * DK.active - DECK_ROW.openAt));
  deckSleep(DECK_TIME.openGap)
    .then(() => deckFadeIn(deckListScreen, DECK_TIME.listIn))
    .then(() => {
      DK.busy = false;
      if (screen === 'edit') openDeckEditor(DK.selected);
    });
}

async function closeDecks() {
  if (DK.busy) return;
  DK.busy = true;
  await deckFadeOut(deckListScreen, DECK_TIME.listOut);
  await deckSleep(DECK_TIME.closeGap);
  DK.busy = false;
  if (deckName.textContent) deckName.textContent = `目前牌組：${DK.decks[DK.active].name}`;
  const exit = DK.onExit;
  DK.onExit = null;
  if (exit) exit();
  else setView('hud');
}

/* Esc：關掉卡牌詳情 → 關掉確認框 → 關掉編輯牌組 → 關掉牌組列表 */
function decksEscape() {
  if (DK.busy) return;
  if (deckDetail.querySelector('.deck-tip')) closeDetailTips();    // 先收起說明卡、規則解釋
  else if (deckDetail.classList.contains('is-on')) closeCardDetail();
  else if (deckConfirm.classList.contains('is-on') || deckChoose.classList.contains('is-on')) hideDeckDialog();
  else if (deckLookScreen.classList.contains('is-on')) closeDeckLook();
  else if (deckEditScreen.classList.contains('is-on')) closeDeckEditor();
  else closeDecks();
}

/* ------------------------------------------------------------
   編輯牌組
   ------------------------------------------------------------ */
async function openDeckEditor(i) {
  if (DK.busy) return;
  DK.busy = true;
  DK.editing = i;
  DK.draft = copyDeck(DK.decks[i]);
  await deckFadeOut(deckListScreen, DECK_TIME.listOut);
  setDeckTab('chars', false);
  deckTitle.textContent = DK.draft.name;
  renderDeckSlots();
  poolScroll.set(0);
  resetDeckDice();
  renderPool();
  renderDiceView();
  updateDeckCounts();
  await deckSleep(DECK_TIME.editGap);
  await deckFadeIn(deckEditScreen, DECK_TIME.editIn);
  DK.busy = false;
}

/* 剛建立好的牌組（原本是第 i 格的「創建新牌組」）移到建立好的牌組最後面，「創建新牌組」都留在後面；回傳它的新位置 */
function settleCreatedDeck(i) {
  const to = DK.decks.findIndex((deck, k) => k !== i && !deck.created);
  if (to < 0 || to > i) return i;                    // 前面沒有「創建新牌組」：已經在對的位置
  const [deck] = DK.decks.splice(i, 1);
  DK.decks.splice(to, 0, deck);
  if (DK.active === i) DK.active = to;
  else if (DK.active >= to && DK.active < i) DK.active += 1;
  return to;
}

/* 離開編輯牌組回到列表；save 是要不要保存，delay 是先等多久（讓按下去的按鈕亮一下）。
   保存過就算建立好的牌組（不能出戰但還是選了保存也一樣）：從「創建新牌組」變成牌組盒，排到建立好的牌組最後面 */
async function leaveDeckEditor(save, delay = 0) {
  DK.busy = true;
  if (save) {
    DK.decks[DK.editing] = { ...copyDeck(DK.draft), created: true };
    DK.editing = settleCreatedDeck(DK.editing);
  }
  if (delay) await deckSleep(delay);
  const fades = [deckFadeOut(deckEditScreen, DECK_TIME.editOut)];
  if (deckConfirm.classList.contains('is-on')) fades.push(deckFadeOut(deckConfirm, DECK_TIME.editOut));
  await Promise.all(fades);
  deckDragLayer.replaceChildren();
  hideDeckHint();
  DK.selected = DK.editing;
  renderDeckList();
  await deckSleep(DECK_TIME.listGap);
  await deckFadeIn(deckListScreen, DECK_TIME.listIn);
  DK.editing = -1;
  DK.draft = null;
  DK.busy = false;
}

/* 關閉：沒改過就直接回去；改過的話，能出戰就保存，不能出戰就問要不要保存（44.4） */
function closeDeckEditor() {
  if (DK.busy) return;
  if (sameDeck(DK.draft, DK.decks[DK.editing])) leaveDeckEditor(false);
  else if (!deckProblem(DK.draft)) leaveDeckEditor(true);
  else askDeckSave();
}

/* 保存：能出戰就保存回去，不能出戰就問 */
function saveDeckEditor() {
  if (DK.busy) return;
  if (!deckProblem(DK.draft)) leaveDeckEditor(true);
  else askDeckSave();
}

function askDeckSave() {
  deckConfirm.querySelector('.deck-confirm__why').textContent = deckProblem(DK.draft);
  deckFadeIn(deckConfirm, DECK_TIME.dialogIn);
}

function hideDeckDialog() {
  for (const dialog of [deckConfirm, deckChoose]) {
    dialog.getAnimations().forEach(animation => animation.cancel());
    dialog.classList.remove('is-on');
  }
}

/* 分頁：角色牌、事件骰子（Q、E 也能切換）；切換是立刻換（41.28、42.55） */
function setDeckTab(tab, render = true) {
  if (render && tab === DK.tab) return;
  DK.tab = tab;
  deckEditScreen.dataset.tab = tab;
  deckEditScreen.querySelectorAll('.deck-tab').forEach(button => button.classList.toggle('is-on', button.dataset.tab === tab));
  clearDeckHover();                                   // 事件骰子分頁：滑鼠停在貼紙上（減號放大、游標是手指）不要留到下次
  const look = tab === 'dice' ? '更改骰子外觀' : '更改牌組外觀';   // 右上的外觀鈕：角色牌是牌盒、卡背，事件骰子是骰子
  deckEditScreen.querySelector('.deck-look').textContent = look;
  deckEditScreen.querySelector('.deck-round--look').setAttribute('aria-label', look);
  if (!render) return;
  poolScroll.set(0);
  renderPool();
  renderDiceView();
}

function updateDeckCounts() {
  deckEditScreen.querySelector('.deck-count--chars b').textContent = `${charCount(DK.draft)}/3`;
  deckEditScreen.querySelector('.deck-count--dice b').textContent = `${stickerFaces(DK.draft)}/${EVENT_DICE_PER_PLAYER * EVENT_DIE_FACES}`;
  deckEditScreen.classList.toggle('has-void', hasVoid(DK.draft)
    || Boolean(eventDiceProblem(DK.draft.eventDice, DK.draft.characters)));   // 事件骰子：超過上限、換掉角色之後用不了的裝備
}

/* ---------- 三個頭像 ---------- */
function renderDeckSlots() {
  deckSlotsNode.replaceChildren(...[0, 1, 2].map(k => {
    const slot = make('div', 'deck-slot');
    make('span', 'deck-slot__well', slot);
    const empty = make('img', 'deck-slot__empty', slot);
    empty.src = 'icons/tcg/deck-slot-empty.svg';
    empty.alt = '';
    make('span', 'deck-slot__face', slot);
    make('span', 'deck-slot__ring', slot);
    make('span', 'deck-slot__glow', slot);
    const minus = make('button', 'deck-slot__minus', slot);
    minus.type = 'button';
    minus.dataset.act = 'remove';
    minus.setAttribute('aria-label', '移出牌組');
    fillDeckSlot(slot, DK.draft.characters[k]);
    return slot;
  }));
}

/* 頭像：卡圖裁出臉的那一塊（臉的位置在 data/card-index.js）；金框以上的卡，框是亮金色 */
function fillDeckSlot(slot, card) {
  const face = slot.querySelector('.deck-slot__face');
  slot.classList.toggle('is-filled', Boolean(card));
  delete slot.dataset.frame;
  if (!card) {
    face.style.backgroundImage = '';
    return;
  }
  const still = () => DK.draft?.characters.indexOf(card) === [...deckSlotsNode.children].indexOf(slot);   // 載入的時候沒有被換掉
  faceCrop(face, card);                                   // js/tcg/render.js：從卡圖裁出臉
  cardFrameOf(card).then(frame => { if (still()) slot.dataset.frame = frame; });   // 圓框和那張牌的卡框一樣（css/tcg/deck-art.css）
}

/* 這張角色牌現在的卡框（銅、銀、金、璀璨）：玩家在外觀分頁選的（TCG.appearance，皮膚也一樣），沒選過是銅框，
   和 js/tcg/card-art.js 畫卡時一樣 */
function cardFrameOf(card) {
  return Promise.resolve(TCG.appearance?.[card] || 'bronze');
}

/* 上面的頭像：點一下和點下面那一排的角色牌一樣，打開卡牌詳情（左上角的減號是移出牌組，不算）；
   按住拖動：頭像變成一張角色牌跟著滑鼠，頭像變暗（減號還在），拖到分隔線以下放開就移出牌組，不用一定要點減號
   （那張牌變成米白色、往上散開淡掉；參考影片「原神 2026-11-06 00-24-34.mp4」61.7–62.3），沒拖過線就飛回頭像 */
let slotGesture = null;

deckSlotsNode.addEventListener('pointerdown', event => {
  if (event.button !== 0 || DK.busy || event.target.closest('button') || deckConfirm.classList.contains('is-on')
    || deckDetail.classList.contains('is-on')) return;
  const k = [...deckSlotsNode.children].indexOf(event.target.closest('.deck-slot'));
  const card = k >= 0 ? DK.draft?.characters[k] : null;
  if (!card) return;
  const p = deckPoint(event);
  slotGesture = { id: event.pointerId, k, card, x0: p.x, y0: p.y, mode: 'press' };
  deckSlotsNode.setPointerCapture(event.pointerId);
});

deckSlotsNode.addEventListener('pointermove', event => {
  const g = slotGesture;
  if (!g || event.pointerId !== g.id) return;
  const p = deckPoint(event);
  if (g.mode === 'press') {
    if (Math.hypot(p.x - g.x0, p.y - g.y0) <= 8) return;
    startSlotDrag(g);
  }
  g.ghost.style.left = `${p.x - g.dx}px`;
  g.ghost.style.top = `${p.y - g.dy}px`;
});

function endSlotGesture(event, cancelled) {
  const g = slotGesture;
  if (!g || event.pointerId !== g.id) return;
  slotGesture = null;
  if (g.mode === 'drag') dropSlotDrag(g, deckPoint(event), cancelled);
  else if (!cancelled && !DK.busy && DK.draft?.characters[g.k] === g.card) openCardDetail(g.card);
}

deckSlotsNode.addEventListener('pointerup', event => endSlotGesture(event, false));
deckSlotsNode.addEventListener('pointercancel', event => endSlotGesture(event, true));

/* 從頭像拿起來：做一張和下面那一排一樣大的角色牌，從頭像中間長出來（61.7），之後跟著滑鼠 */
function startSlotDrag(g) {
  g.mode = 'drag';
  const { card: ghost, face } = cardShell('deck-ghost', DECK_POOL.width, characterData(g.card));
  const hp = make('span', 'card__hp', face);
  make('b', '', hp, String((CHARACTER_OF[g.card] || {}).hp || ''));
  const x = DECK_SLOT_X[g.k] - DECK_POOL.width / 2;
  const y = DECK_SLOT_Y - DECK_POOL.width * 720 / 420 / 2;      // 卡是 420×720（css/tcg/card.css）
  ghost.style.left = `${x}px`;
  ghost.style.top = `${y}px`;
  deckDragLayer.append(ghost);
  ghost.animate([{ scale: '.6', opacity: .3 }, { scale: '1', opacity: 1 }], { duration: 120, easing: 'ease-out' });
  Object.assign(g, { ghost, dx: g.x0 - x, dy: g.y0 - y });
  deckSlotsNode.children[g.k].classList.add('is-lifted');
}

/* 放開：拖到分隔線以下就移出牌組（頭像馬上換回空位，那張牌散掉，下面那一排的「已選」拿掉）；
   不然飛回頭像、縮進去，頭像亮回來 */
function dropSlotDrag(g, p, cancelled) {
  const slot = deckSlotsNode.children[g.k];
  if (!cancelled && p.y > DECK_DROP_LINE && !DK.busy && DK.draft?.characters[g.k] === g.card) {
    DK.draft.characters[g.k] = null;
    slot.classList.remove('is-lifted');
    fillDeckSlot(slot, null);
    dissolveDeckGhost(g.ghost);
    markPool();
    updateDeckCounts();
    return;
  }
  const now = deckRect(g.ghost);
  g.ghost.animate([
    { transform: 'none', opacity: 1 },
    { transform: `translate(${DECK_SLOT_X[g.k] - now.x - now.w / 2}px, ${DECK_SLOT_Y - now.y - now.h / 2}px) scale(.6)`, opacity: 0 },
  ], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {}).then(() => {
    g.ghost.remove();
    slot.classList.remove('is-lifted');
  });
}

/* 加入牌組：飛進頭像的那張卡變亮、縮小、淡掉，頭像亮一下、四周灑出光點（38.09–38.43）。
   from 是那張卡現在在舞台上的位置；ghost 是拖著的那張（點一下加入的話另外做一張） */
function addDeckCharacter(card, k, from, ghost) {
  DK.draft.characters[k] = card;
  if (!ghost) {
    ghost = cardShell('deck-ghost', DECK_POOL.width, characterData(card)).card;
    ghost.style.left = `${from.x}px`;
    ghost.style.top = `${from.y}px`;
    deckDragLayer.append(ghost);
  }
  const box = deckRect(ghost);
  const trail = make('span', 'deck-add-trail', deckDragLayer);
  trail.style.left = (box.x + box.w/2) + 'px';
  trail.style.top = (box.y + box.h/2) + 'px';
  const distance = Math.hypot(DECK_SLOT_X[k]-(box.x+box.w/2), DECK_SLOT_Y-(box.y+box.h/2));
  trail.style.width = distance + 'px';
  trail.style.rotate = Math.atan2(DECK_SLOT_Y-(box.y+box.h/2),DECK_SLOT_X[k]-(box.x+box.w/2)) + 'rad';
  trail.animate([{opacity:0,scale:'.1 1'},{opacity:1,scale:'1 1',offset:.55},{opacity:0,scale:'1 .1'}],{duration:480,easing:'ease-out'}).finished.catch(()=>{}).then(()=>trail.remove());
  const tx = DECK_SLOT_X[k] - (box.x + box.w / 2);
  const ty = DECK_SLOT_Y - (box.y + box.h / 2);
  const far = Math.hypot(tx, ty) > 80;               // 點一下加入的：從下面那排飛上來
  ghost.animate([
    { transform: 'none', filter: 'brightness(1)', opacity: 1 },
    { offset: far ? .6 : .4, transform: `translate(${tx * (far ? .92 : .5)}px, ${ty * (far ? .92 : .5)}px) scale(.85)`,
      filter: 'brightness(2.2) saturate(.4)', opacity: 1 },
    { transform: `translate(${tx}px, ${ty}px) scale(.5)`, filter: 'brightness(3) saturate(0)', opacity: 0 },
  ], { duration: far ? 400 : 240, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => ghost.remove());
  const slot = deckSlotsNode.children[k];
  deckSleep(far ? 230 : 90).then(() => {
    if (DK.draft?.characters[k] !== card) return;
    fillDeckSlot(slot, card);
    slot.querySelector('.deck-slot__face').animate([{ transform: 'scale(.86)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 160, easing: 'ease-out' });
    slot.querySelector('.deck-slot__glow').animate([{ opacity: 0 }, { opacity: 1, offset: .25 }, { opacity: 0 }], { duration: 450 });
    deckSparks(DECK_SLOT_X[k], DECK_SLOT_Y);
  });
  markPool();
  updateDeckCounts();
}

/* 移出牌組：頭像縮小淡掉，換回空位的圖示 */
function removeDeckCharacter(k) {
  if (k < 0 || !DK.draft.characters[k]) return;
  DK.draft.characters[k] = null;
  const slot = deckSlotsNode.children[k];
  const face = slot.querySelector('.deck-slot__face');
  slot.classList.remove('is-filled');
  delete slot.dataset.frame;
  face.animate([{ transform: 'none', opacity: 1 }, { transform: 'scale(.7)', opacity: 0 }], { duration: 160, easing: 'ease-in' })
    .finished.catch(() => {}).then(() => { if (!DK.draft?.characters[k]) face.style.backgroundImage = ''; });
  markPool();
  updateDeckCounts();
}

/* 加入牌組時頭像四周灑出的小光點 */
function deckSparks(x, y) {
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r0 = 72 + Math.random() * 18;
    const r1 = r0 + 30 + Math.random() * 40;
    const size = .6 + Math.random() * .8;
    const spark = make('span', 'deck-spark', deckDragLayer);
    spark.style.left = `${x}px`;
    spark.style.top = `${y}px`;
    spark.animate([
      { transform: `translate(${Math.cos(angle) * r0}px, ${Math.sin(angle) * r0}px) scale(${size})`, opacity: 1 },
      { transform: `translate(${Math.cos(angle) * r1}px, ${Math.sin(angle) * r1}px) scale(${size * .4})`, opacity: 0 },
    ], { duration: 380 + Math.random() * 200, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => spark.remove());
  }
}

/* 拖下來移出牌組、撕掉的那張（角色牌或貼紙）散掉：先變成米白色的剪影，再往上飄、糊開、淡掉（62.17–62.35）。
   濾鏡前面接上原本的光暈，前後的濾鏡函式一樣多才會平順地變過去 */
function dissolveDeckGhost(ghost) {
  const base = getComputedStyle(ghost).filter;
  const glow = base && base !== 'none' ? `${base} ` : '';
  ghost.animate([
    { filter: `${glow}brightness(1) invert(0) sepia(0) blur(0px)`, opacity: 1, transform: 'none' },
    { offset: .12, filter: `${glow}brightness(0) invert(.94) sepia(.45) blur(0px)`, opacity: 1, transform: 'none', easing: 'ease-out' },
    { filter: `${glow}brightness(0) invert(.94) sepia(.45) blur(10px)`, opacity: 0, transform: 'translateY(-44px) scale(1.04, 1.14)' },
  ], { duration: 320, fill: 'forwards' }).finished.catch(() => {}).then(() => ghost.remove());
}

/* ---------- 貼紙：事件骰子上的裝備貼紙（js/tcg/engine.js 的 EQUIPS：天賦、武器、聖遺物）；普通骰子不能貼 ---------- */
const stickerDef = id => EQUIPS[id] || null;
const EQUIP_KIND_NAMES = { weapon: '武器', artifact: '聖遺物', talent: '天賦' };
/* 骰子 d 的六面：事件骰子是貼紙；普通骰子不能貼，一律是空的（每次都是新的陣列） */
const dieFaces = d => (d.kind === 'event' ? DK.draft.eventDice[d.n] : Array(EVENT_DIE_FACES).fill(null));
/* 這副牌組貼了幾面這張（兩顆事件骰子合計） */
const usedOf = id => DK.draft.eventDice.reduce((n, faces) => n + faces.filter(x => x === id).length, 0);
/* 這張現在不能貼的原因（可以就是空字串）：天賦的角色不在牌組裡、牌組沒有能裝那種武器的角色（上限另外看 usedOf） */
const blockReason = id => equipProblem(id, DK.draft.characters);

/* 裝備貼紙的順序：天賦（照角色牌的順序）→ 武器（照種類：單手劍、雙手劍、長柄武器、弓、法器）→ 聖遺物；同一類照定義的順序。
   這副牌組用不了的（天賦的角色不在牌組裡、沒有那種武器的角色）全部排到最後面（2026-11-06 使用者）。
   天賦只列現在能上場的角色的（CHARACTER_LIST，暫時拿掉的角色不列） */
const WEAPON_ORDER = ['單手劍', '雙手劍', '長柄武器', '弓', '法器'];
function equipList() {
  const all = Object.values(EQUIPS);
  const charOrder = path => CHARACTER_LIST.findIndex(entry => entry.card === path);
  const list = [
    ...all.filter(e => e.kind === 'talent' && CHARACTER_OF[e.character]).sort((a, b) => charOrder(a.character) - charOrder(b.character)),
    ...all.filter(e => e.kind === 'weapon').sort((a, b) => WEAPON_ORDER.indexOf(a.weapon) - WEAPON_ORDER.indexOf(b.weapon)),
    ...all.filter(e => e.kind === 'artifact'),
  ].map(e => e.id);
  return [...list.filter(id => !blockReason(id)), ...list.filter(id => blockReason(id))];
}

/* ---------- 下面那一排：角色牌分頁是全部的角色牌；骰子分頁是裝備貼紙（看普通骰子的時候也是，拖上去會跳「普通骰子不能貼貼紙」）；
   只做看得到的那幾張 ---------- */
const poolItems = () => (DK.tab === 'chars' ? CHARACTER_LIST.map(entry => entry.card) : equipList());
const poolNodes = new Map();        // 第幾張 → 畫面上的卡

function renderPool() {
  poolNodes.clear();
  deckPoolRow.replaceChildren();
  renderPoolWindow();
}

function renderPoolWindow() {
  if (!DK.draft) return;
  const items = poolItems();
  const s = poolScroll.value;
  const from = Math.max(0, Math.floor((s - DECK_POOL.first) / DECK_POOL.gap) - 1);
  const to = Math.min(items.length - 1, Math.ceil((s + DECK_POOL.view - DECK_POOL.first) / DECK_POOL.gap) + 1);
  for (const [i, node] of poolNodes) {
    if (i >= from - 2 && i <= to + 2) continue;
    node.remove();
    poolNodes.delete(i);
  }
  for (let i = from; i <= to; i++) {
    if (poolNodes.has(i)) continue;
    const node = DK.tab === 'chars' ? poolCharacter(items[i]) : poolSticker(items[i]);
    node.style.setProperty('--i', i);
    deckPoolRow.append(node);
    poolNodes.set(i, node);
  }
}

/* 角色牌：左上角的生命值；已經在牌組裡的變暗、下面一條「已選」 */
function poolCharacter(card) {
  const info = CHARACTER_OF[card] || {};
  const { card: node, face } = cardShell('deck-pool__card', DECK_POOL.width, characterData(card));
  node.dataset.card = card;
  if (info.element) node.dataset.element = info.element;
  const hp = make('span', 'card__hp', face);
  make('b', '', hp, String(info.hp || ''));
  const picked = make('span', 'deck-pool__picked', face);
  make('span', '', picked, '已選');
  node.classList.toggle('is-picked', DK.draft.characters.includes(card));
  return node;
}

/* 貼紙：圖示、名稱、效果；下面的數字是還能再貼幾面（事件貼紙兩顆事件骰子合計、裝備貼紙全部普通骰子合計，上限是 max），
   貼滿了變暗；裝備貼紙這副牌組用不了的（天賦的角色不在、沒有那種武器的角色）也變暗、拿不起來 */
function poolSticker(id) {
  const node = equipCard(id, 'deck-pool__card');
  node.dataset.card = id;
  make('span', 'deck-pool__left', node, '');
  markSticker(node);
  return node;
}

/* 裝備貼紙（天賦、武器、聖遺物）在下面那一排、拖著的、詳情裡的樣子：就是那張長方形的卡圖（wiki 的卡，images/equip/cards/），
   上面不寫字；大小、位置、拖法都和角色牌一樣（.deck-pool .card） */
function equipCard(id, className, width = DECK_POOL.width) {
  return cardShell(className, width, { card: EQUIPS[id].card, name: EQUIPS[id].name }).card;
}

/* 拖著、飛著的裝備卡（舞台座標的方框 box 的左上角） */
function equipCardGhost(id, box) {
  const ghost = equipCard(id, 'deck-ghost');
  ghost.style.left = `${box.x}px`;
  ghost.style.top = `${box.y}px`;
  deckDragLayer.append(ghost);
  return ghost;
}

function markSticker(node) {
  const id = node.dataset.card;
  const left = stickerDef(id).max - usedOf(id);
  const blocked = blockReason(id);
  node.querySelector('.deck-pool__left').textContent = String(Math.max(0, left));
  node.classList.toggle('is-full', left <= 0);
  node.classList.toggle('is-blocked', Boolean(blocked));
  node.title = blocked;
}

function markPool() {
  for (const node of poolNodes.values()) {
    if (DK.tab === 'chars') node.classList.toggle('is-picked', DK.draft.characters.includes(node.dataset.card));
    else markSticker(node);
  }
}

/* 下面那一排的滑鼠：左右拖動捲動；往上拖是拿起來（角色牌放進牌組、貼紙貼到骰子上，已選的角色牌、貼滿的貼紙拿不起來）；
   點一下：打開詳情（角色牌是卡牌詳情，貼紙是貼紙詳情），和角色牌一樣要往上拖才會加進去 */
let poolGesture = null;

deckPoolNode.addEventListener('pointerdown', event => {
  if (event.button !== 0 || DK.busy || deckConfirm.classList.contains('is-on') || deckDetail.classList.contains('is-on')) return;
  const p = deckPoint(event);
  poolScroll.stop();
  poolGesture = { id: event.pointerId, x0: p.x, y0: p.y, start: poolScroll.value, node: event.target.closest('.deck-pool__card'), mode: 'press' };
  deckPoolNode.setPointerCapture(event.pointerId);
});

deckPoolNode.addEventListener('pointermove', event => {
  const g = poolGesture;
  if (!g || event.pointerId !== g.id) return;
  const p = deckPoint(event);
  const dx = p.x - g.x0;
  const dy = p.y - g.y0;
  if (g.mode === 'press' && Math.hypot(dx, dy) > 8) {
    const canLift = g.node && !g.node.classList.contains(DK.tab === 'chars' ? 'is-picked' : 'is-full') && !g.node.classList.contains('is-blocked');
    g.mode = canLift && -dy > Math.abs(dx) ? 'drag' : 'scroll';
    if (g.mode === 'drag') (DK.tab === 'chars' ? startCardDrag : startStickerDrag)(g);
  }
  if (g.mode === 'scroll') poolScroll.set(poolScroll.rubber(g.start - dx));
  else if (g.mode === 'drag') (g.sticker ? moveStickerDrag : moveCardDrag)(g, p);
});

function endPoolGesture(event, cancelled) {
  const g = poolGesture;
  if (!g || event.pointerId !== g.id) return;
  poolGesture = null;
  if (g.mode === 'press' && g.node && !cancelled) tapPoolCard(g.node);
  else if (g.mode === 'scroll') poolScroll.settle();
  else if (g.mode === 'drag') (g.sticker ? dropStickerDrag : dropCardDrag)(g, deckPoint(event), cancelled);
}

deckPoolNode.addEventListener('pointerup', event => endPoolGesture(event, false));
deckPoolNode.addEventListener('pointercancel', event => endPoolGesture(event, true));
deckPoolNode.addEventListener('wheel', event => { if (!DK.busy) poolScroll.wheel(event.deltaY + event.deltaX); }, { passive: true });

function tapPoolCard(node) {
  if (DK.tab === 'dice') openStickerDetail(node.dataset.card);
  else openCardDetail(node.dataset.card);
}

/* ---------- 卡牌詳情：點下面那一排的角色牌（加入牌組要往上拖）。左邊放大的牌，右邊名字、標籤、技能 ----------
   技能和 js/tcg/battle.js 的對局用同一份（loadFighter：規則檔＋wiki 的說明） */
let detailCard = null;              // 現在顯示的是哪一張（卡圖的資料夾）

async function openCardDetail(card) {
  detailCard = card;
  if (!TCG.characters[card] || !TCG.characters[card].skills) await loadFighter(card).catch(() => false);
  if (detailCard !== card || !DK.draft) return;           // 載入的時候又換了別張、或已經離開編輯牌組
  setDetailKind('char');
  fillCardDetail(card);
  if (!deckDetail.classList.contains('is-on')) {
    deckFadeIn(deckDetail, DECK_TIME.detailIn);
  }
}

/* 詳情是角色牌（char）還是貼紙（sticker，就是裝備牌）：分頁一樣是卡牌、外觀、故事（照原版行動牌的詳情），
   貼紙沒有熟練度，換成已加入幾面和移除、加入（CSS）。剛打開的時候從看得到說明、第一個分頁開始 */
function setDetailKind(kind) {
  deckDetail.dataset.kind = kind;
  deckDetail.setAttribute('aria-label', kind === 'sticker' ? '貼紙詳情' : '卡牌詳情');
  if (deckDetail.classList.contains('is-on')) return;
  setDetailPeek(false);
  setDetailPage('card');
}

/* ---------- 貼紙詳情：點下面那一排的貼紙（照原版行動牌的詳情）。左邊放大的卡，右邊名稱、標籤、效果；
   下面已加入幾面、移除（撕下一面）、加入（貼到事件骰子上，和往上拖一樣） ---------- */
function openStickerDetail(id) {
  if (!stickerDef(id) || !DK.draft) return;
  detailCard = id;
  setDetailKind('sticker');
  fillStickerDetail(id);
  if (!deckDetail.classList.contains('is-on')) deckFadeIn(deckDetail, DECK_TIME.detailIn);
}

function fillStickerDetail(id) {
  closeDetailTips();
  const sticker = stickerDef(id);
  const equip = EQUIPS[id];
  const big = equipCard(id, 'card--equip', 384);      // 左邊是放大的卡（和角色牌一樣，跟著滑鼠傾斜）
  deckDetail.querySelector('.deck-detail__card').replaceChildren(big);
  tiltCard(big);

  /* 名字、標籤（照原版行動牌：裝備牌 → 武器 → 法器）；用不了的、效果還沒做的另外寫橘色的 */
  deckDetail.querySelector('.deck-detail__name').textContent = sticker.name;
  const tags = deckDetail.querySelector('.deck-detail__tags');
  tags.replaceChildren();
  make('span', 'deck-detail__tag', tags, '裝備牌');
  make('span', 'deck-detail__tag deck-detail__tag--kind', tags, EQUIP_KIND_NAMES[equip.kind]);
  if (equip.weapon) make('span', 'deck-detail__tag deck-detail__tag--kind', tags, equip.weapon);
  const blocked = blockReason(id);
  if (blocked) make('span', 'deck-detail__tag deck-detail__tag--warn', tags, blocked);
  if (equip.pending) make('span', 'deck-detail__tag deck-detail__tag--warn', tags, '效果製作中');   // js/tcg/equip/catalog.js 先登記的

  /* 效果：整段字；裝備最後一行是灰色的裝備限制（原版卡上的那一句） */
  const text = make('div', 'deck-detail__text');
  richBlock('deck-detail__desc', sticker.text, text);
  const rule = equipRule(equip);
  if (rule) make('div', 'deck-detail__rule', text, rule);
  const list = deckDetail.querySelector('.deck-detail__skills');
  list.replaceChildren(text);
  list.scrollTop = 0;

  markStickerDetail(id);
  const items = poolItems();
  const i = items.indexOf(id);
  deckDetail.querySelector('.deck-detail__arrow--prev').hidden = i <= 0;
  deckDetail.querySelector('.deck-detail__arrow--next').hidden = i < 0 || i >= items.length - 1;
}

/* 裝備限制（原版卡上最後那一句） */
function equipRule(equip) {
  if (!equip) return '';
  if (equip.kind === 'weapon') return `（「${equip.weapon}」角色才能裝備。角色最多裝備1件「武器」）`;
  if (equip.kind === 'artifact') return '（角色最多裝備1件「聖遺物」）';
  const who = CHARACTER_OF[equip.character];
  return `（牌組中包含${who ? who.name : '這位角色'}，才能加入牌組）`;
}

/* 已加入幾面；移除、加入能不能按：移除要有貼著的；加入要沒超過上限、這副牌組用得了、還有一顆同種的骰子有空的面 */
function markStickerDetail(id) {
  const sticker = stickerDef(id);
  const used = usedOf(id);
  deckDetail.querySelector('.deck-detail__usage b').textContent = `${used}/${sticker.max}`;
  deckDetail.querySelector('.deck-detail__btn--remove').setAttribute('aria-disabled', String(used <= 0));
  deckDetail.querySelector('.deck-detail__btn--add').setAttribute('aria-disabled',
    String(used >= sticker.max || Boolean(blockReason(id)) || !stickerDie()));
}

/* 加入要貼到哪一顆：現在這顆事件骰子還有空的面就是這顆，不然是第一顆還有空的面的事件骰子；都沒有是 null */
function stickerDie() {
  const open = d => d.kind === 'event' && dieFaces(d).some(x => !x);
  const here = deckDice[deckDieAt];
  return here && open(here) ? here : deckDice.find(open) || null;
}

const poolNodeOf = id => [...poolNodes.values()].find(node => node.dataset.card === id) || null;

/* 詳情的「加入」：貼到 stickerDie 那一顆（不是現在這顆就先換過去），和下面那張往上拖放開一樣 */
function addFromDetail() {
  const id = detailCard;
  if (!id || deckDetail.dataset.kind !== 'sticker') return;
  const d = stickerDie();
  if (!d || usedOf(id) >= stickerDef(id).max || blockReason(id)) return;
  const j = deckDice.indexOf(d);
  if (j !== deckDieAt) goDeckDie(j);
  placeSticker(id, poolNodeOf(id));
  markStickerDetail(id);
}

/* 詳情的「移除」：撕下一面這張貼紙（先找現在這顆，沒有的話找前面那顆事件骰子） */
function removeFromDetail() {
  const id = detailCard;
  if (!id || deckDetail.dataset.kind !== 'sticker' || usedOf(id) <= 0) return;
  const here = deckDice[deckDieAt];
  const d = here && here.kind === 'event' && dieFaces(here).includes(id) ? here : deckDice.find(x => x.kind === 'event' && dieFaces(x).includes(id));
  if (!d) return;
  const j = deckDice.indexOf(d);
  if (j !== deckDieAt) goDeckDie(j);
  peelDeckFace(d, dieFaces(d).lastIndexOf(id));
  markStickerDetail(id);
}

function fillCardDetail(card) {
  closeDetailTips();
  const info = CHARACTER_OF[card] || {};
  const data = TCG.characters[card];
  skinPick = skinOf(card);                                // 外觀分頁先選著正在用的牌面
  showBigCard(card, optionOf(card, skinPick));
  renderSkins();

  const el = deckDetail.querySelector('.deck-detail__el');
  el.src = info.element ? elementSrc(info.element) : '';
  el.hidden = !info.element;
  deckDetail.querySelector('.deck-detail__name').textContent = info.name || characterData(card).name;
  const tags = deckDetail.querySelector('.deck-detail__tags');
  tags.replaceChildren();
  for (const weapon of info.weapon || []) make('span', 'deck-detail__tag', tags, weapon);
  for (const camp of info.camp || []) make('span', 'deck-detail__tag deck-detail__tag--camp', tags, camp);

  const list = deckDetail.querySelector('.deck-detail__skills');
  list.replaceChildren(...((data && data.skills) || []).map((skill, i) => {
    const row = make('div', 'deck-skill');
    row.dataset.index = i;                                // 點說明裡的底線字時，用來找這個技能（openDetailTip）
    const icon = make('img', 'deck-skill__icon', row);
    icon.alt = '';
    skillIcon(icon, data, skill);
    const main = make('div', 'deck-skill__main', row);
    make('div', 'deck-skill__name', main, typeset(skillTitle(skill.name)));   // 「取景·冰點構圖法」：點的前後不留空格（js/tcg/render.js）
    make('div', 'deck-skill__type', main, SKILL_TYPES[skill.type] || '');
    richBlock('deck-skill__text', skill.text || '', main);
    if (skill.cost) row.append(costRow(skill.cost, 'deck-skill__cost'));
    return row;
  }));
  list.scrollTop = 0;

  const items = CHARACTER_LIST.map(entry => entry.card);
  const i = items.indexOf(card);
  deckDetail.querySelector('.deck-detail__arrow--prev').hidden = i <= 0;
  deckDetail.querySelector('.deck-detail__arrow--next').hidden = i < 0 || i >= items.length - 1;
}

/* 左邊的大卡：option 是用哪一種牌面畫（外觀分頁預覽選到的牌面時會換；SKIN_OPTIONS 的一項） */
function showBigCard(card, option) {
  const slot = deckDetail.querySelector('.deck-detail__card');
  const art = optionArt(card, option);
  let big;
  if (TCG.characters[card] && !option.art) {
    big = charCard(card, { width: 384, mark: null, frame: option.frame, exact: true });
  } else {                                                // 皮膚、或沒有規則檔：照那張卡圖畫，加上生命值
    big = cardShell('card--char', 384, art).card;
    make('b', '', make('span', 'card__hp', big.querySelector('.card__face')), String((CHARACTER_OF[card] || {}).hp || ''));
  }
  slot.replaceChildren(big);
  tiltCard(big);
}

/* 分頁：卡牌（名字、技能）、外觀（牌面）；故事還沒有內容，點了不換 */
function setDetailPage(page) {
  if (page === 'story' || (page === 'skin' && deckDetail.dataset.kind === 'sticker')) return;   // 貼紙的外觀分頁也只有外觀
  closeDetailTips();
  deckDetail.dataset.page = page;
  for (const tab of deckDetail.querySelectorAll('.deck-detail__tabs button')) tab.classList.toggle('is-on', tab.dataset.page === page);
}

/* ---------- 牌面外觀（外觀分頁）----------
   卡框四種，就是 card-main 的卡框（images/frames/）：銅、銀、金、璀璨（閃耀）。
   每位角色自己的卡圖（普通的牌面）有銅、銀、金三種卡框，沒有璀璨；一開始都用銅框，銀框、金框要「購買」。
   有些角色另外有特別的皮膚：card-main 其他系列（不含 Other）畫的同一位角色（例如甘雨的招商銀行、喜茶），卡圖照那張卡自己的
   card.js（art/<系列>/<角色>/），卡框有銅、銀、金、璀璨四種：銅框不用買，其他三種一樣要「購買」。
   購買的價格都是 0，不扣幸運幣、也不顯示價格（作業，不處理貨幣）。
   玩家用哪一個：卡框寫進 TCG.appearance、皮膚寫進 TCG.skinArt（js/tcg/card-art.js 畫卡時照這兩個），卡圖、對局都跟著換；
   買了哪些存在這台電腦的瀏覽器（localStorage）。data/tcg-data.js 的 appearance 有寫的話，那一個算已經擁有、一開始就用它 */
const SKIN_FRAME_NAMES = { bronze: '銅框', silver: '銀框', gold: '金框', shiny: '璀璨框' };
const BASE_SKIN_FRAMES = ['bronze', 'silver', 'gold'];             // 角色自己的卡圖：沒有璀璨
const ART_SKIN_FRAMES = ['bronze', 'silver', 'gold', 'shiny'];     // 特別的皮膚：四種都有
const CARD_SKINS = {               // 角色 → 皮膚（art/ 底下的資料夾、系列名稱，名稱照 card-main 的「角色名 · 系列名」）
  'invokation/ganyu': [{ art: 'cmb/ganyu', series: '招商銀行' }, { art: 'heytea/ganyu', series: '喜茶' }],
  'invokation/hu-tao': [{ art: 'galaxy-store/hutao', series: 'Galaxy Store' }, { art: 'lawson/hutao', series: 'LAWSON' }],
  'invokation/keqing': [{ art: 'happy-lantern-rite-2021/keqing', series: 'Happy Lantern Rite 2021' }],
  'invokation/shenhe': [{ art: 'heytea/shenhe', series: '喜茶' }],
  'invokation/yoimiya': [{ art: 'lawson/yoimiya', series: 'LAWSON' }],
};
/* 外觀分頁下面那一排：角色自己的卡圖配銅、銀、金框，接著每個皮膚配銅、銀、金、璀璨框。
   key：角色自己的卡圖就是卡框（'bronze'…），皮膚是「skin:皮膚資料夾:卡框」 */
const skinOptions = card => [
  ...BASE_SKIN_FRAMES.map(frame => ({ key: frame, frame, name: `${SKIN_FRAME_NAMES[frame]}牌面` })),
  ...(CARD_SKINS[card] || []).flatMap(skin => ART_SKIN_FRAMES.map(frame => ({
    key: `skin:${skin.art}:${frame}`, art: skin.art, frame,
    name: `${(CHARACTER_OF[card] || {}).name || ''} · ${skin.series}（${SKIN_FRAME_NAMES[frame]}）`,
  }))),
];
const SKIN_KEY = 'tcg-card-skins';
const SKIN_START = TCG.appearance ? { ...TCG.appearance } : {};   // data/tcg-data.js 原本寫的牌面（算已經擁有）
const skinStore = (() => {
  let saved = null;
  // 舊存檔的卡圖資料夾是「Invokation/Hu_Tao」的寫法，轉成現在的小寫加連字號（invokation/hu-tao）
  const raw = (localStorage.getItem(SKIN_KEY) || 'null').replace(/(Invokation|CMB|Galaxy_Store|HeyTea|Lawson|Happy Lantern Rite 2021)\/[A-Za-z0-9_]+/g,
    id => id.replace(/[ _]+/g, '-').toLowerCase());
  try { saved = JSON.parse(raw); } catch (error) { saved = null; }
  return Object.assign({ owned: {}, use: {}, art: {} }, saved || {});
})();
TCG.appearance = Object.assign(TCG.appearance || {}, skinStore.use);
TCG.skinArt = Object.assign({}, skinStore.art);
/* 角色自己的卡圖沒有璀璨框：舊存檔（以前可以花幸運幣買）用的是璀璨框的，換回銅框 */
for (const card of Object.keys(TCG.appearance)) {
  if (!TCG.skinArt[card] && !BASE_SKIN_FRAMES.includes(TCG.appearance[card])) delete TCG.appearance[card];
}
let skinPick = 'bronze';            // 外觀分頁選到（預覽中）的那一項（key）

const skinOf = card => (TCG.skinArt[card] ? `skin:${TCG.skinArt[card]}:${TCG.appearance[card] || 'bronze'}` : TCG.appearance[card] || 'bronze');
/* 有沒有這一項：銅框都有；正在用的、data/tcg-data.js 一開始寫的、買過的也算 */
const ownsSkin = (card, option) => option.frame === 'bronze' || skinOf(card) === option.key
  || SKIN_START[card] === option.key || (skinStore.owned[card] || []).includes(option.key);
const optionOf = (card, key) => skinOptions(card).find(o => o.key === key) || skinOptions(card)[0];
/* 這一項要畫哪一張卡圖：角色自己的卡圖或皮膚那一張，配這一項的卡框 */
const optionArt = (card, option) => option.art
  ? { card: option.art, name: option.name, frame: option.frame, exactArt: true }
  : Object.assign({}, characterData(card), { frame: option.frame, exactArt: true });

function saveSkins() {
  try { localStorage.setItem(SKIN_KEY, JSON.stringify(skinStore)); } catch (error) { /* 無痕視窗之類存不了：這次還是有效 */ }
}

/* 縮圖一排：卡寬 166、相隔 201.5（截圖量的）；放得下就整排置中在面板中間，放不下時卡片不縮小，改成左右拖動、滾輪捲 */
const SKIN_ROW = { width: 166, step: 201.5, view: 816, pad: 40 };
const skinRow = deckDetail.querySelector('.deck-skins__row');
const skinCount = () => skinRow.children.length;
const skinScroll = deckScroller(value => { skinRow.style.setProperty('--scroll', value); },
  () => Math.max(0, SKIN_ROW.pad * 2 + SKIN_ROW.width + SKIN_ROW.step * (skinCount() - 1) - SKIN_ROW.view));

scrollRow(skinRow, skinScroll, target => {
  const slot = target.closest('.deck-skin');
  if (slot) pickSkin(slot.dataset.key);
});

function renderSkins() {
  const card = detailCard;
  if (!card) return;
  const options = skinOptions(card);
  const n = options.length;
  const { width, step, view, pad } = SKIN_ROW;
  const fits = width + step * (n - 1) <= view - pad * 2;
  const row = skinRow;
  row.style.setProperty('--sw', width);
  row.style.setProperty('--step', step);
  row.style.setProperty('--x0', fits ? 406 - step * (n - 1) / 2 : pad + width / 2);
  row.classList.toggle('is-scroll', !fits);
  row.replaceChildren(...options.map((option, i) => {
    const slot = make('button', 'deck-skin');
    slot.type = 'button';
    slot.dataset.act = 'skin-pick';                  // 鍵盤（Enter、空白鍵）；滑鼠、觸控由 scrollRow 的點一下處理
    slot.dataset.key = option.key;
    slot.style.setProperty('--i', i);
    slot.setAttribute('aria-label', option.name);
    const { card: thumb } = cardShell('card--char deck-skin__card', width, optionArt(card, option));
    slot.append(thumb);
    if (!ownsSkin(card, option)) {
      const lock = make('span', 'deck-skin__lock', slot);
      const img = make('img', '', lock);
      img.src = 'icons/tcg/lock.svg';
      img.alt = '';
      make('span', '', lock, '尚未購買');
    } else if (skinOf(card) === option.key) make('span', 'deck-skin__using', slot, '使用中');
    slot.classList.toggle('is-picked', option.key === skinPick);
    return slot;
  }));
  /* 捲到選到的那張看得到（放得下時是 0） */
  const picked = Math.max(0, options.findIndex(o => o.key === skinPick));
  skinScroll.stop();
  skinScroll.set(skinScroll.clamp(pad + width / 2 + step * picked - view / 2));
  markSkinButton();
}

/* 名稱和右下角的鈕：選到用中的 → 灰掉的「使用」；選到有的 → 「使用」；選到沒買的 → 「購買」（價格是 0，不顯示價格） */
function markSkinButton() {
  const card = detailCard;
  const option = optionOf(card, skinPick);
  const owned = ownsSkin(card, option);
  const box = deckDetail.querySelector('.deck-skins');
  box.querySelector('.deck-skins__name').textContent = option.name;
  box.dataset.state = !owned ? 'buy' : skinOf(card) === option.key ? 'using' : 'use';
  box.querySelector('.deck-skins__label').textContent = owned ? '使用' : '購買';
  const btn = box.querySelector('.deck-skins__btn');
  btn.setAttribute('aria-disabled', String(box.dataset.state === 'using'));
  const icon = btn.querySelector('.pill__icon');
  icon.replaceChildren();
  if (!owned) {
    const img = make('img', '', icon);
    img.src = 'icons/tcg/price-tag.svg';
    img.alt = '';
  }
  box.querySelector('.deck-skins__toast').textContent = '';
}

function pickSkin(key) {
  if (key === skinPick) return;
  skinPick = key;
  for (const slot of deckDetail.querySelectorAll('.deck-skin')) slot.classList.toggle('is-picked', slot.dataset.key === key);
  showBigCard(detailCard, optionOf(detailCard, key));
  markSkinButton();
}

/* 使用：卡框寫進 TCG.appearance、皮膚寫進 TCG.skinArt（角色自己的卡圖就拿掉皮膚），下面那一排、頭像、之後的對局都換；
   購買：價格是 0，按了就算擁有（不扣幸運幣），再按「使用」才換上 */
function useSkin() {
  const card = detailCard;
  const option = optionOf(card, skinPick);
  const box = deckDetail.querySelector('.deck-skins');
  const state = box.dataset.state;
  if (state === 'using') return;
  if (state === 'buy') {
    (skinStore.owned[card] = skinStore.owned[card] || []).push(option.key);
  } else {
    if (option.art) {
      TCG.skinArt[card] = option.art;
      skinStore.art[card] = option.art;
    } else {
      delete TCG.skinArt[card];
      delete skinStore.art[card];
    }
    TCG.appearance[card] = option.frame;
    skinStore.use[card] = option.frame;
  }
  saveSkins();
  renderSkins();
  if (state !== 'buy') {
    renderPool();
    renderDeckSlots();
  }
}

/* 眼睛鈕：藏起右邊的說明，卡片移到正中間，只看卡圖；再點一下回來（換上一張、下一張時維持） */
function setDetailPeek(on) {
  deckDetail.classList.toggle('is-peek', on);
  deckDetail.querySelector('.deck-detail__peek').setAttribute('aria-pressed', String(on));
}

/* 兩側的箭頭（或 A、D、←、→）：換成下面那一排的上一張、下一張 */
function stepCardDetail(step) {
  if (!deckDetail.classList.contains('is-on')) return;
  const sticker = deckDetail.dataset.kind === 'sticker';
  const items = sticker ? poolItems() : CHARACTER_LIST.map(entry => entry.card);   // 貼紙：照下面那一排（事件貼紙或裝備貼紙）
  const next = items[items.indexOf(detailCard) + step];
  if (next) (sticker ? openStickerDetail : openCardDetail)(next);
}

function closeCardDetail() {
  if (!deckDetail.classList.contains('is-on')) return;
  detailCard = null;
  const fade = deckDetail.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DECK_TIME.detailIn, fill: 'forwards' });
  fade.finished.catch(() => {}).then(() => {
    if (detailCard) return;                               // 淡出的時候又點開了別張：deckFadeIn 已經接手
    deckDetail.classList.remove('is-on');
    fade.cancel();
    deckDetail.querySelector('.deck-detail__card').replaceChildren();
  });
}

/* 點到面板外面（暗幕）也是關掉；點說明裡的底線字打開說明卡、規則解釋（openDetailTip），點詳情裡別的地方收起來 */
deckDetail.addEventListener('click', event => {
  if (event.target === deckDetail) { closeCardDetail(); return; }
  const kw = event.target.closest('.kw');
  if (kw && kw.closest('.deck-detail__skills, .deck-tip')) { openDetailTip(kw); return; }
  if (!event.target.closest('.deck-tip')) closeDetailTips();
});

/* ---------- 卡牌詳情裡的底線字（照原版的三張截圖）----------
   點技能說明裡的召喚物、狀態的名字（例如重雲的「重華疊霜領域」）→ 打開它的說明卡：名字、金色的種類（出戰狀態…）、說明；
     說明卡裡的底線字再點 → 說明卡右邊打開規則解釋，列出說明卡裡所有的底線字（物理傷害、冰元素傷害、持續回合…）；
   點技能說明裡別的底線字（物理傷害、X元素傷害、穿透傷害…）→ 打開規則解釋，列出這個技能說明裡所有的底線字（召喚物、狀態的名字不列）。
   規則解釋的內容是 TCG.keywords（data/tcg-data.js，再加上每張卡 wiki 上的規則解釋，js/tcg/battle.js 的 fighterData）。
   和對局裡一樣（js/tcg/phases.js 的 clickKeyword）：規則解釋裡點的那個字那一段標亮、捲到看得到；同一段說明再點別的底線字只換標亮的，
   再點標亮中的那一個（或同一個召喚物、狀態的名字）就收起來；規則解釋裡的底線字：把那個字的說明加進同一張規則解釋。
   點詳情裡別的地方、換一張、換分頁、Esc 也收起來 */

function closeDetailTips() {
  deckDetail.querySelectorAll('.deck-tip').forEach(tip => tip.remove());
}

/* 放在點到的字上面（上面放不下就放下面），左緣對齊技能那一欄 */
function placeAbove(tip, anchor) {
  const at = deckRect(anchor);
  const h = deckRect(tip).h;
  const top = at.y - h - 8 >= 120 ? at.y - h - 8 : at.y + at.h + 8;
  tip.style.left = '771px';
  tip.style.top = `${Math.round(Math.min(top, 1060 - h))}px`;
}

function openDetailTip(kw) {
  const word = kw.dataset.keyword;
  const inRules = kw.closest('.rule-sheet');
  if (inRules) { focusRule(inRules, word, kw.closest('.rule')); return; }   // 規則解釋裡的字：加進同一張、標亮
  const entityTip = kw.closest('.entity-sheet');
  if (entityTip) {                                        // 說明卡裡的字：右邊打開說明卡的規則解釋
    const old = deckDetail.querySelector('.deck-tip.rule-sheet[data-for]');
    if (old && old.dataset.for === entityTip.dataset.entity) {
      if (old.dataset.focus === word) old.remove();
      else focusRule(old, word);
      return;
    }
    old?.remove();
    const words = textKeywords(entityTip._text);
    if (!words.length) return;
    const sheet = ruleSheet(words);
    sheet.classList.add('deck-tip');
    sheet.dataset.for = entityTip.dataset.entity;
    deckDetail.append(sheet);
    const box = deckRect(entityTip);
    const h = deckRect(sheet).h;
    sheet.style.left = `${Math.round(box.x + box.w + 14)}px`;
    sheet.style.top = `${Math.round(Math.max(20, Math.min(box.y + box.h / 2 - h / 2, 1060 - h)))}px`;
    focusRule(sheet, word);
    return;
  }
  const row = kw.closest('.deck-skill');
  const skill = row && TCG.characters[detailCard]?.skills?.[Number(row.dataset.index)];
  if (!skill) return;
  const notes = skill.notes || [];
  const note = notes.find(n => n.title === word);
  const key = note ? `entity:${word}` : `skill:${row.dataset.index}`;
  const old = deckDetail.querySelector('.deck-tip');
  const same = old && (old.dataset.key === key);
  if (same && !note && old.dataset.focus !== word) { focusRule(old, word); return; }   // 同一個技能的別的底線字：只換標亮的那一段
  closeDetailTips();
  if (same) return;
  let tip;
  if (note) {                                             // 召喚物、狀態：它的說明卡
    tip = entitySheet(note.title, note.text);
    tip._text = splitKind(note.text)[1];
  } else {                                                // 其他的字：這個技能的規則解釋
    const words = textKeywords(skill.text, notes.map(n => n.title));
    if (!words.length) return;
    tip = ruleSheet(words);
  }
  tip.classList.add('deck-tip');
  tip.dataset.key = key;
  deckDetail.append(tip);
  placeAbove(tip, kw);
  if (!note) focusRule(tip, word);
}

/* 拿起一張角色牌：做一張跟著滑鼠的，原本那張變暗；中間出現「向上拖動卡牌以加入牌組」（37.9） */
function startCardDrag(g) {
  const from = deckRect(g.node);
  const card = g.node.dataset.card;
  const { card: ghost, face } = cardShell('deck-ghost', DECK_POOL.width, characterData(card));
  const hp = make('span', 'card__hp', face);
  make('b', '', hp, String((CHARACTER_OF[card] || {}).hp || ''));
  ghost.style.left = `${from.x}px`;
  ghost.style.top = `${from.y}px`;
  deckDragLayer.append(ghost);
  Object.assign(g, { card, ghost, from, dx: g.x0 - from.x, dy: g.y0 - from.y });
  g.node.classList.add('is-lifted');
  showDeckHint('向上拖動卡牌以加入牌組');
}

/* 中間那條提示（角色牌、貼紙各一句）；出現的時候事件骰子下面的小點先藏起來（會被提示的箭頭蓋到） */
function showDeckHint(text) {
  deckHint.querySelector('.deck-hint__band').textContent = text;
  deckHint.classList.add('is-on');
  deckEditScreen.classList.add('is-hinting');
}

function hideDeckHint() {
  deckHint.classList.remove('is-on');
  deckEditScreen.classList.remove('is-hinting');
}

function moveCardDrag(g, p) {
  g.ghost.style.left = `${p.x - g.dx}px`;
  g.ghost.style.top = `${p.y - g.dy}px`;
}

/* 放開：在分隔線以上就放進牌組（放在哪個頭像上就是哪一格，不然是第一個空位；都滿了就換掉放上去的那一格），
   否則飛回原來的位置 */
function dropCardDrag(g, p, cancelled) {
  hideDeckHint();
  g.node.classList.remove('is-lifted');
  const k = cancelled || p.y > DECK_DROP_LINE ? -1 : dropSlot(p);
  if (k >= 0) {
    addDeckCharacter(g.card, k, null, g.ghost);
    return;
  }
  const now = deckRect(g.ghost);
  g.ghost.animate([{ transform: 'none' }, { transform: `translate(${g.from.x - now.x}px, ${g.from.y - now.y}px)` }],
    { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => g.ghost.remove());
}

function dropSlot(p) {
  const slots = DK.draft.characters;
  const near = DECK_SLOT_X.findIndex(x => Math.hypot(p.x - x, p.y - DECK_SLOT_Y) < 130);
  if (near >= 0 && !slots[near]) return near;
  const empty = slots.indexOf(null);
  return empty >= 0 ? empty : near;
}

/* ---------- 事件骰子分頁：一次只看一顆骰子（放在原本中間頭像的位置，比較大），左右兩邊的箭頭換別顆
   （和卡牌詳情的箭頭一樣，到第一顆、最後一顆時那一邊的箭頭消失；← →、A D、滾輪、點下面的小點也能換）。
   順序是事件骰子一、二，接著普通骰子；下面一排小點：事件骰子是金色菱形、普通骰子是小圓點，現在這顆亮起來。
   骰子當作浮在桌子（整個畫面）上方：鏡頭在畫面正中間往下看（透視和對局擲骰的 .dice-world 一樣），沒有光影，背景不寫字。
   按住骰子往任何方向拖都是轉（照參考影片「崩壞：星穹鐵道 2026-11-05 15-07-19.mp4」的曜彩骰圖鑑），放開之後慣性轉一下就停在那裡，
   不會自動轉正；一開始是分頁圖示（icons/tcg/tab-dice-on.svg）那樣的斜角，看得到頂面和兩個側面；每一顆記住自己被轉到的角度。
   點下面的貼紙：貼到看得到的空白面裡最朝向畫面的那一面，骰子不動（看得到的面都貼滿了，才把一個空白面轉到剛好看得到，不轉正）。
   下面的貼紙也能往上拖（和角色牌一樣，「向上拖動貼紙以貼到骰子上」）：放在空白面上就貼那一面，不然照上面挑；
   骰子貼滿了的話，放在哪一面就換掉那一面（和頭像都滿了換掉放上去的那一格一樣）；拖著的時候，放開會貼到的那一面亮金框。
   兩顆事件骰子預設是空的（data/tcg-decks.js）；有貼紙的面左上角一直有紅色的減號（和頭像的一樣，跟著那一面轉），
   點那一面就撕下來，滑鼠移上去減號會放大一點；按在貼紙上往下拖也能撕（和頭像往下拖移出牌組一樣：貼紙跟著滑鼠、那一面變暗，
   拖到分隔線以下放開就散掉，沒拖過線就貼回去）。往其他方向拖、或按在貼紙外面拖，都是轉骰子。
   貼紙是裝備牌（2026-11-06：天賦、武器、聖遺物，js/tcg/engine.js 的 EQUIPS；對局擲到就撕下來裝在角色身上）：那張長方形的卡斜著貼在那一面上；
   這副牌組用不了的（天賦的角色不在、沒有那種武器的角色）在下面那一排變暗；換掉角色之後用不了的面變灰（失效，牌組不能出戰）。
   普通骰子是 1～6 點，只能看、不能貼 ---------- */
const stickerFaces = deck => deck.eventDice.reduce((n, faces) => n + faces.filter(Boolean).length, 0);

/* 骰子的邊長、中心（舞台座標）；eye 是鏡頭（畫面上的位置、離桌子多遠，和 css/tcg/fx.css 的 .dice-world 一樣）；
   hit 是按得到的範圍（圓的直徑）；drag 是拖一 px 轉幾度；放開之後轉速每秒乘上 e^-friction，低於 rest（弧度／秒）就停；
   換骰子時滑多遠、多久（ms）；看得到的面都貼滿時把空白面轉出來要多久（ms） */
const DECK_DIE = {
  size: 156,
  x: 960,
  y: 264,
  eye: { x: 960, y: 540, d: 1600 },
  hit: 280,
  drag: .7,
  friction: 3,
  rest: .08,
  maxSpin: 16,
  slide: 120,
  swap: 240,
  reveal: 420,
};

/* 一開始的角度：分頁圖示那樣的斜角。先繞直的軸轉 45 度（第 1 面在左前、第 3 面在右前），再往後仰（第 5 面在頂面）。
   往後仰的角度是等角視角的 35.3 度，再加上鏡頭在骰子下方的角度（鏡頭在畫面正中間），透視之後三面才一樣大；兩個側面的圖是正的 */
const DECK_DIE_ISO = multiply(
  axisRows('x', -35.264 - Math.atan2(DECK_DIE.eye.y - DECK_DIE.y, DECK_DIE.eye.d) * 180 / Math.PI),
  axisRows('y', -45));

/* 每一顆一開始的方向：事件骰子是 DECK_DIE_ISO；普通骰子同樣的斜角，只是頂面依序換成 1、2、3…點（換骰子時才看得出換了） */
function deckDieStart(d) {
  if (d.kind === 'event') return rowsQuat(DECK_DIE_ISO);
  const frame = k => [DIE_FACES[k].x, cross(DIE_FACES[k].n, DIE_FACES[k].x), DIE_FACES[k].n];   // 第 k 面轉到朝畫面、圖是正的
  const top = frame(4);
  const back = [0, 1, 2].map(j => top.map(row => row[j]));                // 反過來：朝畫面的轉回第 5 面的位置
  return rowsQuat(multiply(DECK_DIE_ISO, multiply(back, frame(d.n % EVENT_DIE_FACES))));
}

/* 每一顆：kind 是 event（事件骰子，n 是第幾顆）或 normal（普通骰子）；holder 是骰子（浮動），faces 是六個面；
   q 是方向（四元數）、spin 是放開之後的角速度（世界座標，弧度／秒）、turn 是正在轉（把空白面轉出來）、
   slide 是換骰子時正在滑進來／出去、dx 和 alpha 是現在滑到哪、多透明；
   pending 是貼紙還在飛過來的面（面 → 哪一張飛的，同一面撕掉又貼時不會被前一張提早亮出來），flights 是正在飛的貼紙動畫 */
const deckDice = [];
let deckDieAt = 0;                  // 現在看的是第幾顆
let deckDieStage = null;            // 按得到的範圍（骰子周圍的圓）
let deckDieArrows = [];             // 左、右箭頭
let deckDieDots = null;             // 下面那排小點
let deckDieGesture = null;
let deckHover = null;               // 滑鼠停在哪一面上 { d, k }（有貼紙的面才算）

function buildDeckDice() {
  deckDiceNode.replaceChildren();
  const { size, x, y, hit } = DECK_DIE;
  const normals = normalDiceCount();
  for (let j = 0; j < EVENT_DICE_PER_PLAYER + normals; j++) {
    const kind = j < EVENT_DICE_PER_PLAYER ? 'event' : 'normal';
    const n = kind === 'event' ? j : j - EVENT_DICE_PER_PLAYER;
    const holder = make('div', `deck-die deck-die--${kind}`, deckDiceNode);
    const float = make('div', 'deck-die__float', holder);
    const die = makeDie(1, size, kind === 'event' ? Array(EVENT_DIE_FACES).fill(null) : null, DK.draft.diceLook[kind][n].frame);
    float.append(die);
    const faces = [...die.querySelectorAll('.die3d__face')];
    if (kind === 'event') faces.forEach(face => make('i', 'deck-die__minus', face));   // 有貼紙才顯示（paintDeckFace 的 has-sticker）
    deckDice.push({ kind, n: kind === 'event' ? j : j - EVENT_DICE_PER_PLAYER, holder, float, die, faces,
      q: [1, 0, 0, 0], spin: null, turn: null, slide: null, dx: 0, alpha: 1, cx: x, pending: new Map(), flights: new Set() });
  }
  deckDieStage = make('div', 'deck-die-stage', deckDiceNode);
  deckDieStage.style.left = `${x - hit / 2}px`;
  deckDieStage.style.top = `${y - hit / 2}px`;
  deckDieStage.style.width = `${hit}px`;
  deckDieStage.style.height = `${hit}px`;
  deckDieArrows = ['prev', 'next'].map(side => {
    const arrow = make('button', `deck-detail__arrow deck-detail__arrow--${side} deck-die__arrow`, deckDiceNode);
    arrow.type = 'button';
    arrow.dataset.act = `die-${side}`;
    arrow.setAttribute('aria-label', side === 'prev' ? '上一顆骰子' : '下一顆骰子');
    return arrow;
  });
  deckDieDots = make('div', 'deck-die__dots', deckDiceNode);
  deckDice.forEach((d, j) => {
    const dot = make('button', `deck-die__dot deck-die__dot--${d.kind}`, deckDieDots);
    dot.type = 'button';
    dot.dataset.act = 'die-dot';
    dot.dataset.die = j;
    dot.setAttribute('aria-label', d.kind === 'event' ? `事件骰子${d.n + 1}` : `普通骰子${d.n + 1}`);
  });
}

/* 擺到 (中心 + dx, y)：透視照實際位置算（鏡頭在畫面正中間），滑動的時候看起來也是同一個鏡頭 */
function placeDeckDie(d) {
  const { size, x, y, eye } = DECK_DIE;
  d.cx = x + d.dx;
  d.holder.style.transform = `translate(${d.cx}px, ${y}px)`;
  d.holder.style.opacity = d.alpha;
  d.die.style.perspective = `${eye.d}px`;
  d.die.style.perspectiveOrigin = `${eye.x - d.cx + size / 2}px ${eye.y - y + size / 2}px`;
}

const showDeckDie = d => turnDie(d.die, 1, quatRows(d.q));

/* 打開編輯牌組：每一顆都回到分頁圖示那樣的斜角，看第一顆事件骰子 */
function resetDeckDice() {
  if (!deckDice.length) buildDeckDice();
  stopDeckDieGesture();
  markStickerTarget(-1);
  deckDice.forEach((d, j) => {
    landDeckFlights(d);
    d.faces.forEach(face => face.classList.remove('is-lifted', 'is-target'));
    d.q = deckDieStart(d);
    d.spin = null;
    d.turn = null;
    d.slide = null;
    d.dx = 0;
    d.alpha = 1;
    d.pending.clear();
    d.holder.classList.toggle('is-on', j === 0);
    placeDeckDie(d);
    showDeckDie(d);
  });
  deckDieAt = 0;
  clearDeckHover();
  markDeckDieNav();
  deckDiceNote.classList.remove('is-on');
}

/* 換到第 j 顆：舊的往旁邊滑出去、淡掉，新的從另一邊滑進來（滑到一半又換的話，從現在的位置接著滑） */
function goDeckDie(j) {
  if (!deckDice.length || j === deckDieAt || j < 0 || j >= deckDice.length) return;
  const dir = j > deckDieAt ? 1 : -1;
  const t0 = performance.now();
  const out = deckDice[deckDieAt];
  const into = deckDice[j];
  stopDeckDieGesture();                               // 拖到一半用鍵盤換：這一次拖曳不算了（拉下來的貼紙貼回去）
  markStickerTarget(-1);
  out.spin = null;                                   // 換走的那顆停在現在的角度，換回來還是這樣
  landDeckFlights(out);
  out.slide = { from: out.dx, to: -dir * DECK_DIE.slide, a0: out.alpha, a1: 0, t0 };
  const shown = into.holder.classList.contains('is-on');
  into.slide = { from: shown ? into.dx : dir * DECK_DIE.slide, to: 0, a0: shown ? into.alpha : 0, a1: 1, t0 };
  into.holder.classList.add('is-on');
  deckDieAt = j;
  clearDeckHover();
  markDeckDieNav();
  wakeDeckDice();
}

const stepDeckDie = step => goDeckDie(deckDieAt + step);

/* 箭頭（到兩端那一邊消失）、小點（現在這顆亮起來） */
function markDeckDieNav() {
  if (!deckDieDots) return;
  deckDieArrows[0].hidden = deckDieAt <= 0;
  deckDieArrows[1].hidden = deckDieAt >= deckDice.length - 1;
  [...deckDieDots.children].forEach((dot, j) => dot.classList.toggle('is-on', j === deckDieAt));
}

/* 動畫：只有在轉、換骰子的時候才每一格更新 */
let deckDiceFrame = 0;
let deckDiceTime = 0;

function wakeDeckDice() {
  if (deckDiceFrame) return;
  deckDiceTime = performance.now();
  deckDiceFrame = requestAnimationFrame(stepDeckDice);
}

function stepDeckDice(now) {
  const dt = Math.min(.05, Math.max(0, now - deckDiceTime) / 1000);
  deckDiceTime = now;
  let moving = false;
  for (const d of deckDice) {
    if (d.slide) {
      const t = clampTo((now - d.slide.t0) / DECK_DIE.swap, 0, 1);
      const e = 1 - (1 - t) ** 3;
      d.dx = d.slide.from + (d.slide.to - d.slide.from) * e;
      d.alpha = d.slide.a0 + (d.slide.a1 - d.slide.a0) * e;
      placeDeckDie(d);
      if (t < 1) moving = true;
      else {
        if (!d.slide.a1) d.holder.classList.remove('is-on');
        d.slide = null;
      }
    }
    if (d.turn) {
      const t = clampTo((now - d.turn.t0) / DECK_DIE.reveal, 0, 1);
      d.q = slerpQuat(d.turn.from, d.turn.to, 1 - (1 - t) ** 3);   // 先快後慢
      if (t < 1) moving = true;
      else d.turn = null;
      showDeckDie(d);
    } else if (d.spin) {
      if (Math.hypot(...d.spin) < DECK_DIE.rest) d.spin = null;   // 慢到幾乎不動就停在那裡（不轉正）
      else {
        d.q = spinQuat(d.q, d.spin, dt);
        d.spin = scale(d.spin, Math.exp(-DECK_DIE.friction * dt));
        showDeckDie(d);
        moving = true;
      }
    }
  }
  deckDiceFrame = moving ? requestAnimationFrame(stepDeckDice) : 0;
}

/* 骰子上一點 v（相對骰子中心、已經轉過的世界座標，px，z 朝鏡頭）在畫面上的位置：和 CSS 的透視一樣，
   鏡頭在 eye，離骰子中心那個平面 d；bob 是浮動放大了多少（.deck-die__float 的呼吸）；cx 是骰子中心的 x（預設是現在滑到的位置） */
function projectDeckPoint(d, v, bob = 1, cx = d.cx) {
  const { eye, y } = DECK_DIE;
  const k = eye.d / (eye.d - v[2]);
  const px = eye.x + (cx + v[0] - eye.x) * k;
  const py = eye.y + (y + v[1] - eye.y) * k;
  return { x: cx + (px - cx) * bob, y: y + (py - y) * bob };
}

const deckBob = d => {
  const transform = getComputedStyle(d.float).transform;
  return transform && transform !== 'none' ? new DOMMatrix(transform).a : 1;
};

/* 第 k 面在 q 這個方向時：法線、四個角在畫面上的位置（圖的左上、右上、右下、左下）、中心，
   area 是投影之後的面積（畫面的 y 朝下，正的是面朝鏡頭、看得到；和 CSS 一樣照透視算，所以骰子在鏡頭上方時朝下的面也算得對） */
function deckFaceQuad(d, k, q, bob = 1, cx = d.cx) {
  const rows = quatRows(q);
  const h = DECK_DIE.size / 2;
  const face = DIE_FACES[k];
  const n = apply(rows, face.n);
  const ax = scale(apply(rows, face.x), h);
  const ay = scale(apply(rows, cross(face.n, face.x)), h);
  const c = scale(n, h);
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => projectDeckPoint(d, add(c, add(scale(ax, a), scale(ay, b))), bob, cx));
  const area = corners.reduce((sum, p, i) => {
    const next = corners[(i + 1) % 4];
    return sum + (p.x * next.y - next.x * p.y) / 2;
  }, 0);
  return { n, corners, area, center: projectDeckPoint(d, c, bob, cx) };
}

/* 畫面上的點 p 落在骰子 d 的哪一面（看得到的面裡；都不是就 -1）：自己把每一面投影到畫面上算，不靠瀏覽器的 3D 判定。
   看得到的面在畫面上不會重疊，第一個包住 p 的就是 */
function deckFaceAt(d, p) {
  const bob = deckBob(d);
  const inside = corners => {                         // 凸四邊形：四條邊的外積同號
    let sign = 0;
    for (let i = 0; i < 4; i++) {
      const a = corners[i];
      const b = corners[(i + 1) % 4];
      const c = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      if (Math.abs(c) < 1e-6) continue;
      if (sign && Math.sign(c) !== sign) return false;
      sign = Math.sign(c);
    }
    return true;
  };
  for (let k = 0; k < DIE_FACES.length; k++) {
    const quad = deckFaceQuad(d, k, d.q, bob);
    if (quad.area > 0 && inside(quad.corners)) return k;
  }
  return -1;
}

/* 滑鼠停在有貼紙的面上：那面左上角的減號放大一點、游標變手指，提示寫貼紙的名稱和效果 */
function setDeckHover(d, k) {
  const id = d && k >= 0 && !d.pending.has(k) ? dieFaces(d)[k] : null;
  if (deckHover && deckHover.d === d && deckHover.k === k && id) return;
  clearDeckHover();
  if (!id) return;
  deckHover = { d, k };
  d.faces[k].classList.add('is-peel');
  deckDieStage.classList.add('is-peel');
  const def = stickerDef(id);
  const blocked = blockReason(id);
  deckDieStage.title = `${def.name}：${def.text}${blocked ? `\n（失效：${blocked}）` : ''}（點一下或往下拖撕下來）`;
}

function clearDeckHover() {
  if (deckHover) deckHover.d.faces[deckHover.k].classList.remove('is-peel');
  deckHover = null;
  if (!deckDieStage) return;
  deckDieStage.classList.remove('is-peel');
  deckDieStage.title = '';
}

/* 點貼紙要貼到哪一面：看得到的空白面（法線朝畫面 z > 0.2）裡最朝向畫面的，平手時上面的優先，骰子不動。
   看得到的都貼滿了，就挑最接近看得到的空白面，turn 是把它轉到剛好看得到（法線轉到斜 54.7 度，保持斜角、不轉正）。
   at 是拖著貼紙放開的地方：放在空白面上就是那一面；骰子貼滿了的話放在哪一面就換掉那一面（replace）。
   都貼滿了、也沒有放在哪一面上是 null */
function stickerSpot(d, at = null) {
  const faces = dieFaces(d);
  const q = d.turn ? d.turn.to : d.q;
  const hit = at && !d.turn ? deckFaceAt(d, at) : -1;
  if (hit >= 0 && !faces[hit]) return { k: hit, q, turn: false };
  if (hit >= 0 && faces.every(Boolean)) return { k: hit, q, turn: false, replace: true };
  const rows = quatRows(q);
  const empty = DIE_FACES.map((face, k) => ({ k, n: apply(rows, face.n) })).filter(f => !faces[f.k]);
  if (!empty.length) return null;
  const score = f => f.n[2] - .15 * f.n[1];
  const pick = list => list.reduce((best, f) => (!best || score(f) > score(best) + 1e-6 ? f : best), null);   // 差不多的話前面的面優先
  const seen = pick(empty.filter(f => f.n[2] > .2));
  if (seen) return { k: seen.k, q, turn: false };
  const { k, n } = pick(empty);
  const flat = Math.hypot(n[0], n[1]);
  const t = flat > 1e-3 ? [n[0] / flat * .8165, n[1] / flat * .8165, .5774] : [0, -.8165, .5774];
  const axis = normalize(cross(n, t));
  const angle = Math.acos(clampTo(dot(n, t), -1, 1));
  return { k, q: quatMultiply(axisQuat(axis, angle), q), turn: true };
}

/* 畫事件骰子的一面：深色的底，貼了裝備貼紙的斜著貼那張卡（js/tcg/dice.js 的 paintEventFace；邊框畫在那一面的畫布上）；
   貼紙還在飛過來的面先空著；有貼紙的面左上角顯示減號；這副牌組用不了的裝備（換掉了角色）變灰（is-void）。普通骰子不用畫 */
function paintDeckFace(d, k) {
  if (!DK.draft || d.kind !== 'event') return;
  const id = d.pending.has(k) ? null : dieFaces(d)[k];
  const face = d.faces[k];
  paintEventFace(face, id);
  face.classList.toggle('has-sticker', Boolean(id));
  face.classList.toggle('is-void', Boolean(id && blockReason(id)));
}

/* 換了骰子的邊框（骰子外觀設置的「替換」）：編輯牌組的骰子換成新的邊框（下一幀照新的框重畫），骰子本身不用重做 */
function repaintDeckDice() {
  for (const d of deckDice) setDieFrame(d.die, DK.draft.diceLook[d.kind][d.n].frame);
}

function renderDiceView() {
  if (!DK.draft) return;
  if (!deckDice.length) buildDeckDice();
  for (const d of deckDice) for (let k = 0; k < EVENT_DIE_FACES; k++) paintDeckFace(d, k);
  if (deckHover) setDeckHover(deckHover.d, deckHover.k);
  markDeckDieNav();
}

/* 貼不上去的時候，分隔線下面出現一行橘色的提示，過一下就消失（平常不寫字） */
let diceNoteTimer = 0;
function diceNote(text) {
  clearTimeout(diceNoteTimer);
  deckDiceNote.textContent = text;
  deckDiceNote.classList.add('is-on');
  diceNoteTimer = setTimeout(() => deckDiceNote.classList.remove('is-on'), 1800);
}

/* 還在飛的貼紙直接落地（開始拖曳、換骰子、重新打開時）：貼上去，但不亮、不灑光點 */
function landDeckFlights(d) {
  for (const flight of [...d.flights]) {
    flight.early = true;
    try { flight.finish(); } catch { flight.cancel(); }
  }
}

/* 點下面的貼紙：貼到現在這顆事件骰子（要貼的面見 stickerSpot）。貼紙從那張卡飛上去（中間往上拱一點），
   落地時剛好變成那一面上貼紙的樣子；飛到了才貼上：那一面亮一下、骰子跳一下、四周灑出光點。
   拖上來放開的：ghost 是拖著的那張（從放開的地方直接飛過去），at 是放開的地方（見 stickerSpot）。
   貼上去了是 true；貼不上去（跳提示、那張卡抖一下）是 false，拖著的那張由呼叫的人飛回去 */
function placeSticker(id, node, { ghost = null, at = null } = {}) {
  const sticker = stickerDef(id);
  const fail = text => {
    if (text) diceNote(text);
    if (node && text) node.animate([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], { duration: 220 });
    return false;
  };
  const d = deckDice[deckDieAt];
  if (!d || !sticker) return fail('');
  if (d.kind !== 'event') return fail('普通骰子不能貼貼紙');
  if (usedOf(id) >= sticker.max) return fail(`「${sticker.name}」最多只能貼${sticker.max}面`);
  if (blockReason(id)) return fail(blockReason(id));
  d.spin = null;                                      // 還在轉的話先停住，貼紙才飛得到
  const spot = stickerSpot(d, at);
  if (!spot) return fail('這顆事件骰子貼滿了：點一下或往下拖骰子上的貼紙可以撕下來');
  const { k } = spot;
  if (spot.replace) {
    if (dieFaces(d)[k] === id) return fail('');      // 放回一樣的貼紙上：不用換
    peelDeckFace(d, k);                               // 貼滿了：放上去的那一面換掉，原本那張飛走
  }
  dieFaces(d)[k] = id;
  if (spot.turn) {
    d.turn = { from: d.q, to: spot.q, t0: performance.now() };
    wakeDeckDice();
  }

  /* 那張卡飛到那一面、變亮、縮小、淡掉（和角色牌加入牌組一樣），到了那一面才斜著貼上 */
  const from = ghost ? deckRect(ghost) : node ? deckRect(node) : { x: DECK_DIE.x - 40, y: 640, w: 80, h: 137 };
  const quad = deckFaceQuad(d, k, spot.q, 1, DECK_DIE.x + (d.slide ? d.slide.to : d.dx));   // 還在滑進來的話，看停下來的位置
  const g = { x: from.x + from.w / 2, y: from.y + from.h / 2 };
  if (!ghost) ghost = equipCardGhost(id, from);
  const tx = quad.center.x - g.x;
  const ty = quad.center.y - g.y;
  const flight = ghost.animate([
    { transform: 'none', filter: 'brightness(1)', opacity: 1 },
    { offset: .6, transform: `translate(${tx * .92}px, ${ty * .92}px) scale(.55)`, filter: 'brightness(2.2) saturate(.4)', opacity: 1 },
    { transform: `translate(${tx}px, ${ty}px) scale(.3)`, filter: 'brightness(3) saturate(0)', opacity: 0 },
  ], { duration: spot.turn ? DECK_DIE.reveal : 360, easing: 'ease-out', fill: 'forwards' });
  d.flights.add(flight);
  d.pending.set(k, flight);
  renderDiceView();
  markPool();
  updateDeckCounts();
  flight.finished.catch(() => {}).then(() => {
    d.flights.delete(flight);
    ghost.remove();
    if (d.pending.get(k) === flight) d.pending.delete(k);
    paintDeckFace(d, k);
    if (deckHover && deckHover.d === d && deckHover.k === k) setDeckHover(d, k);
    if (flight.early || !DK.draft || dieFaces(d)[k] !== id || d !== deckDice[deckDieAt]) return;   // 提早落地、飛的時候已經撕掉、換了骰子
    d.faces[k].animate([{ filter: 'brightness(2.4)' }, { filter: 'brightness(1)' }], { duration: 380, easing: 'ease-out' });
    d.float.animate([{ scale: '1' }, { scale: '1.08', offset: .35 }, { scale: '1' }], { duration: 300, easing: 'ease-out' });
    deckSparks(quad.center.x, quad.center.y);
  });
  return true;
}

/* 從下面那一排拿起一張貼紙（整張卡，和角色牌一樣）：跟著滑鼠，原本那張變暗；中間出現「向上拖動貼紙以貼到骰子上」 */
function startStickerDrag(g) {
  const sticker = g.node.dataset.card;
  const from = deckRect(g.node);
  const ghost = equipCardGhost(sticker, from);
  Object.assign(g, { sticker, ghost, from, dx: g.x0 - from.x, dy: g.y0 - from.y });
  g.node.classList.add('is-lifted');
  showDeckHint('向上拖動貼紙以貼到骰子上');
}

/* 拖著貼紙：放開會貼到的那一面亮金框（在分隔線以下、普通骰子、要轉過來才看得到的面不亮） */
function moveStickerDrag(g, p) {
  g.ghost.style.left = `${p.x - g.dx}px`;
  g.ghost.style.top = `${p.y - g.dy}px`;
  const d = deckDice[deckDieAt];
  const spot = p.y <= DECK_DROP_LINE && d && d.kind === 'event' && !deckDiceIdle() && !blockReason(g.sticker) ? stickerSpot(d, p) : null;
  const same = spot && spot.replace && dieFaces(d)[spot.k] === g.sticker;
  markStickerTarget(spot && !spot.turn && !same ? spot.k : -1);
}

/* 放開：在分隔線以上就貼上去（貼不上去會跳提示），不然、或貼不上去就飛回原來的位置 */
function dropStickerDrag(g, p, cancelled) {
  hideDeckHint();
  markStickerTarget(-1);
  g.node.classList.remove('is-lifted');
  if (!cancelled && p.y <= DECK_DROP_LINE && !deckDiceIdle() && placeSticker(g.sticker, g.node, { ghost: g.ghost, at: p })) return;
  const now = deckRect(g.ghost);
  g.ghost.animate([{ transform: 'none' }, { transform: `translate(${g.from.x - now.x}px, ${g.from.y - now.y}px)` }],
    { duration: 200, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => g.ghost.remove());
}

/* 拖著貼紙時放開會貼到的那一面：亮金框（.is-target） */
let deckTarget = null;
function markStickerTarget(k) {
  const d = deckDice[deckDieAt];
  const next = k >= 0 && d ? { d, k } : null;
  if (deckTarget && next && deckTarget.d === next.d && deckTarget.k === next.k) return;
  if (deckTarget) deckTarget.d.faces[deckTarget.k].classList.remove('is-target');
  deckTarget = next;
  if (next) next.d.faces[next.k].classList.add('is-target');
}

/* 撕下第 k 面的貼紙：貼紙從那一面（一開始和面上的樣子一樣）往上翹著飛走、淡掉，那面變空白 */
function peelDeckFace(d, k) {
  const id = dieFaces(d)[k];
  if (!id) return;
  dieFaces(d)[k] = null;
  d.pending.delete(k);
  const quad = deckFaceQuad(d, k, d.q, deckBob(d));
  const w = DECK_POOL.width;                          // 斜著貼的那張卡撕起來，轉正一點、往右上飛走淡掉
  const h = w * 720 / 420;
  const ghost = equipCardGhost(id, { x: quad.center.x - w / 2, y: quad.center.y - h / 2 });
  const k0 = Math.sqrt(Math.max(1, quad.area)) * .79 / h;   // 在那一面上：卡的長邊是那一面的 79%（css/tcg/fx.css 的 .die3d__sticker）
  ghost.animate([
    { transform: `rotate(45deg) scale(${k0})`, opacity: 1 },
    { offset: .3, transform: `translate(6px, -18px) rotate(30deg) scale(${k0 * 1.15})`, opacity: 1 },
    { transform: `translate(40px, -80px) rotate(12deg) scale(${k0 * 1.3})`, opacity: 0 },
  ], { duration: 420, easing: 'ease-out', fill: 'forwards' }).finished.catch(() => {}).then(() => ghost.remove());
  clearDeckHover();
  renderDiceView();
  markPool();
  updateDeckCounts();
}

/* 骰子不能動的時候：換畫面中、確認框或卡牌詳情開著、不在事件骰子分頁 */
const deckDiceIdle = () => !DK.draft || DK.busy || DK.tab !== 'dice'
  || deckConfirm.classList.contains('is-on') || deckDetail.classList.contains('is-on');

/* 畫面上的點 p 是不是按在第 k 面的貼紙上（斜著貼的卡差不多佔滿那一面：邊框以內都算）：
   從鏡頭穿過 p 的那條線和那一面相交，換成那一面上的位置（先把浮動的放大還原） */
function onDeckSticker(d, k, p) {
  const { eye, y, size } = DECK_DIE;
  const bob = deckBob(d);
  const rows = quatRows(d.q);
  const face = DIE_FACES[k];
  const n = apply(rows, face.n);
  const E = [eye.x, eye.y, eye.d];
  const S = [d.cx + (p.x - d.cx) / bob, y + (p.y - y) / bob, 0];
  const F = [d.cx + n[0] * size / 2, y + n[1] * size / 2, n[2] * size / 2];   // 那一面的中心
  const ray = add(S, scale(E, -1));
  const hit = add(add(E, scale(ray, dot(add(F, scale(E, -1)), n) / dot(ray, n))), scale(F, -1));
  const a = dot(hit, apply(rows, face.x));
  const b = dot(hit, apply(rows, cross(face.n, face.x)));
  const half = .4;                                    // 邊框那一圈拖了還是轉骰子
  return Math.max(Math.abs(a), Math.abs(b)) <= half * size;
}

/* 按住骰子拖曳：往哪拖，朝向畫面的那面就往哪轉（繞著和拖曳方向垂直的軸）；放開前還在動就甩出去，慢慢停在那裡。
   按在貼紙上往下拖（grip，一開始往下比往左右多）：把貼紙拉下來（startDeckPull），骰子不轉。
   按下去沒拖動就放開：按到的那面有貼紙就撕下來（按的時候骰子還在轉的話只是把它接住，不撕） */
deckDiceNode.addEventListener('pointerdown', event => {
  if (event.button !== 0 || deckDiceIdle() || event.target !== deckDieStage) return;
  const d = deckDice[deckDieAt];
  const p = deckPoint(event);
  const caught = Boolean(d.spin || d.turn);
  d.spin = null;
  const face = caught ? -1 : deckFaceAt(d, p);
  const grip = face >= 0 && Boolean(dieFaces(d)[face]) && !d.pending.has(face) && onDeckSticker(d, face, p);
  deckDieGesture = { id: event.pointerId, d, x0: p.x, y0: p.y, x: p.x, y: p.y, t: event.timeStamp, w: [0, 0, 0],
    moved: false, caught, face, grip, pull: null };
  deckDieStage.setPointerCapture(event.pointerId);
});

deckDiceNode.addEventListener('pointermove', event => {
  const g = deckDieGesture;
  const p = deckPoint(event);
  if (!g) {
    if (event.target === deckDieStage && !deckDiceIdle()) setDeckHover(deckDice[deckDieAt], deckFaceAt(deckDice[deckDieAt], p));
    return;
  }
  if (event.pointerId !== g.id) return;
  if (g.pull) {
    moveDeckPull(g, p);
    return;
  }
  if (!g.moved) {
    if (Math.hypot(p.x - g.x0, p.y - g.y0) <= 5) return;
    if (g.grip && p.y - g.y0 > Math.abs(p.x - g.x0)) {
      startDeckPull(g, p);
      return;
    }
    g.moved = true;
    g.d.turn = null;
    g.d.spin = null;
    landDeckFlights(g.d);                             // 還在飛的貼紙先貼上去，免得飛到轉走的面
    clearDeckHover();
    deckDieStage.classList.add('is-dragging');
    g.x = g.x0;                                       // 開始轉之前那幾 px 也算進去
    g.y = g.y0;
  }
  const mx = p.x - g.x;
  const my = p.y - g.y;
  const length = Math.hypot(mx, my);
  if (!length) return;
  const axis = [-my / length, mx / length, 0];
  const angle = length * DECK_DIE.drag * Math.PI / 180;
  g.d.q = quatMultiply(axisQuat(axis, angle), g.d.q);
  showDeckDie(g.d);
  const dt = Math.max(4, event.timeStamp - g.t) / 1000;
  g.w = add(scale(g.w, .4), scale(axis, .6 * angle / dt));   // 放開時甩出去的角速度（弧度／秒）
  g.x = p.x;
  g.y = p.y;
  g.t = event.timeStamp;
});

function endDeckDieGesture(event) {
  const g = deckDieGesture;
  if (!g || event.pointerId !== g.id) return;
  deckDieGesture = null;
  deckDieStage.classList.remove('is-dragging');
  const cancelled = event.type === 'pointercancel';
  if (g.pull) {
    dropDeckPull(g, deckPoint(event), cancelled);
    return;
  }
  if (!g.moved) {
    if (!cancelled && !g.caught && g.face >= 0 && g.d === deckDice[deckDieAt] && !deckDiceIdle()
      && dieFaces(g.d)[g.face]) peelDeckFace(g.d, g.face);
    return;
  }
  const speed = Math.hypot(...g.w);
  if (!cancelled && event.timeStamp - g.t < 80 && speed > DECK_DIE.rest) {
    g.d.spin = scale(g.w, Math.min(1, DECK_DIE.maxSpin / speed));
    wakeDeckDice();
  }
}

deckDiceNode.addEventListener('pointerup', endDeckDieGesture);
deckDiceNode.addEventListener('pointercancel', endDeckDieGesture);

/* 把貼紙拉下來（和頭像往下拖一樣）：那一面長出整張卡、跟著滑鼠，那一面變暗（減號還在） */
function startDeckPull(g, p) {
  const { d } = g;
  const k = g.face;
  const id = dieFaces(d)[k];
  landDeckFlights(d);
  clearDeckHover();
  deckDieStage.classList.add('is-dragging');
  const quad = deckFaceQuad(d, k, d.q, deckBob(d));
  const w = DECK_POOL.width;
  const h = DECK_POOL.width * 720 / 420;              // 卡是 420×720（css/tcg/card.css）
  const ghost = equipCardGhost(id, { x: quad.center.x - w / 2, y: quad.center.y - h / 2 });
  ghost.animate([{ scale: '.5', opacity: .3 }, { scale: '1', opacity: 1 }], { duration: 120, easing: 'ease-out' });
  d.faces[k].classList.add('is-lifted');
  g.pull = { k, id, ghost, w, h, ox: g.x0 - quad.center.x, oy: g.y0 - quad.center.y };   // 按下去的地方離貼紙中心多遠：拿著的位置不跳
  moveDeckPull(g, p);
}

function moveDeckPull(g, p) {
  const { ghost, w, h, ox, oy } = g.pull;
  ghost.style.left = `${p.x - ox - w / 2}px`;
  ghost.style.top = `${p.y - oy - h / 2}px`;
}

/* 放開：拖到分隔線以下就撕掉（貼紙散掉，和頭像移出牌組一樣）；不然貼回那一面 */
function dropDeckPull(g, p, cancelled) {
  const { d } = g;
  const { k, id, ghost } = g.pull;
  const face = d.faces[k];
  if (!cancelled && p.y > DECK_DROP_LINE && !deckDiceIdle() && d === deckDice[deckDieAt] && dieFaces(d)[k] === id) {
    dieFaces(d)[k] = null;
    face.classList.remove('is-lifted');
    dissolveDeckGhost(ghost);
    renderDiceView();
    markPool();
    updateDeckCounts();
    return;
  }
  const quad = deckFaceQuad(d, k, d.q, deckBob(d));
  const now = deckRect(ghost);
  const center = { x: now.x + now.w / 2, y: now.y + now.h / 2 };
  const back = [{ transform: 'none', opacity: 1 },    // 卡飛回那一面、縮小淡掉
    { transform: `translate(${quad.center.x - center.x}px, ${quad.center.y - center.y}px) scale(.5)`, opacity: 0 }];
  ghost.animate(back, { duration: 200, easing: 'ease-out', fill: 'forwards' })
    .finished.catch(() => {}).then(() => {
      ghost.remove();
      const again = deckDieGesture && deckDieGesture.pull && deckDieGesture.d === d && deckDieGesture.pull.k === k;   // 飛回去的時候又拉起來了
      if (!again) face.classList.remove('is-lifted');
    });
}

/* 拖到一半不算了（換骰子、重新打開）：拉下來的貼紙直接貼回去 */
function stopDeckDieGesture() {
  const g = deckDieGesture;
  deckDieGesture = null;
  if (deckDieStage) deckDieStage.classList.remove('is-dragging');
  if (!g || !g.pull) return;
  g.pull.ghost.remove();
  g.d.faces[g.pull.k].classList.remove('is-lifted');
}
deckDiceNode.addEventListener('pointerout', event => { if (event.target === deckDieStage && !deckDieGesture) clearDeckHover(); });

/* 滾輪：一格換一顆（觸控板一下送很多次，隔一下才算下一格） */
let diceWheelAt = 0;
deckDiceNode.addEventListener('wheel', event => {
  if (deckDiceIdle() || event.target !== deckDieStage || event.timeStamp - diceWheelAt < 220) return;
  const step = Math.sign(event.deltaY + event.deltaX);
  if (!step) return;
  diceWheelAt = event.timeStamp;
  stepDeckDie(step);
}, { passive: true });

/* ---------- 牌組外觀設置：編輯牌組按「更改牌組外觀」打開，右上角的返回鈕（或 Esc）回到編輯牌組 ----------
   牌盒分頁：data/card-boxes.js 的牌盒（卡牌商店才買得到的鎖住，可以預覽、不能用）；點一下預覽（中間的牌盒、名稱、描述跟著換），
   「替換」換這一組（保存牌組時才算數），「全部替換」所有牌組一起換。綠框打勾的是這一組現在用的。
   卡背分頁：只有一種卡背（icons/tcg/card-back.svg），沒有別的可以換 */
const CARD_BOX_LIST = window.CARD_BOXES || [];
const CARD_BACKS = [{ name: '預設卡背', image: 'icons/tcg/card-back.svg' }];

/* 骰子外觀設置（事件骰子分頁按「更改骰子外觀」）：和牌組外觀設置同一頁，分頁換成邊框、底圖（骰面 = 邊框 + 底圖，和卡牌的卡框 + 卡圖一樣）。
   邊框：和卡框同一套四種（js/tcg/dice.js 的 DIE_FRAMES）；底圖：目前只有預設一款（DIE_BASES）。
   改的是打開時正在看的那一顆骰子（DK.lookDie：事件骰子或普通骰子的第幾顆）：「替換」只換這一顆，
   「全部替換」換這副牌組裡同一種的骰子（事件骰子全部、或普通骰子全部）。和其他修改一樣，保存牌組才算數。
   格子裡的縮圖是一面骰面（邊框 + 底圖）；中間的預覽是一顆立體骰子（js/tcg/dice.js 的 makeDie），可以拖著轉 */
const LOOK_TABS = {
  deck: { title: '牌組外觀設置', note: '', tabs: [['box', '牌盒'], ['back', '卡背']] },
  dice: { title: '骰子外觀設置', note: '', tabs: [['frame', '邊框'], ['base', '底圖']] },
};
const DIE_FRAME_CARD = { bronze: '銅框牌面', silver: '銀框牌面', gold: '金框牌面', shiny: '璀璨牌面' };   // 描述：和哪一種牌面同一套框（卡牌詳情外觀分頁的名稱）
const lookedDie = () => DK.draft.diceLook[DK.lookDie.kind][DK.lookDie.n];   // 骰子外觀設置正在改的那一顆的外觀
const DIE_LOOK_SIZE = 209;          // 預覽的骰子邊長（中心在畫面正中間；原本 190，放大一成，邊框的光影比較看得清楚）
const boxOf = name => CARD_BOX_LIST.find(box => box.name === name);
const DIE_LOOK_REST = () => multiply(axisRows('x', -28), axisRows('y', 38));   // 一開始斜看一個角：看得到正面、右邊和上面

/* 預覽的骰子用滑鼠轉：按住骰子周圍的圓拖曳，往哪拖，朝向畫面的那面就往哪轉（繞著和拖曳方向垂直的軸）；
   放開前還在動就甩出去，慢慢停在那裡。手感和編輯牌組的骰子完全一樣（同一組 DECK_DIE 的 drag、friction、rest、maxSpin，
   見上面的 pointerdown／pointermove／endDeckDieGesture）。
   DK.lookRows 記著現在的方向（換邊框、換分頁重畫時沿用），邊框的光影跟著角度變（js/tcg/dice.js 的 dieFrameLoop） */
const dieLookBox = deckLookScreen.querySelector('.deck-look__die');
let dieLookGesture = null;
let dieLookSpin = null;             // 放開之後的角速度（世界座標，弧度／秒）
let dieLookFrame = 0;
let dieLookTime = 0;

function showLookDie(q) {
  const die = dieLookBox.querySelector('.die3d');
  const length = Math.hypot(...q);   // 轉了很多次，浮點誤差會讓四元數不再是單位長度（骰子會變形）：每次都扶正
  DK.lookRows = quatRows(q.map(n => n / length));
  if (die) turnDie(die, 1, DK.lookRows);
}

function stepLookDie(now) {
  const dt = Math.min(.05, Math.max(0, now - dieLookTime) / 1000);
  dieLookTime = now;
  dieLookFrame = 0;
  if (!dieLookSpin || !DK.lookRows) return;
  if (Math.hypot(...dieLookSpin) < DECK_DIE.rest) { dieLookSpin = null; return; }   // 慢到幾乎不動就停在那裡（不轉正）
  showLookDie(spinQuat(rowsQuat(DK.lookRows), dieLookSpin, dt));
  dieLookSpin = scale(dieLookSpin, Math.exp(-DECK_DIE.friction * dt));
  dieLookFrame = requestAnimationFrame(stepLookDie);
}

dieLookBox.addEventListener('pointerdown', event => {
  if (event.button !== 0 || deckLookScreen.dataset.mode !== 'dice' || !DK.lookRows) return;
  event.preventDefault();
  cancelAnimationFrame(dieLookFrame);
  dieLookFrame = 0;
  dieLookSpin = null;                // 還在轉的話先接住
  const p = deckPoint(event);
  dieLookGesture = { id: event.pointerId, x: p.x, y: p.y, t: event.timeStamp, w: [0, 0, 0] };
  dieLookBox.setPointerCapture(event.pointerId);
  dieLookBox.classList.add('is-dragging');
});

dieLookBox.addEventListener('pointermove', event => {
  const g = dieLookGesture;
  if (!g || event.pointerId !== g.id) return;
  const p = deckPoint(event);
  const mx = p.x - g.x;
  const my = p.y - g.y;
  const length = Math.hypot(mx, my);
  if (!length) return;
  const axis = [-my / length, mx / length, 0];
  const angle = length * DECK_DIE.drag * Math.PI / 180;
  showLookDie(quatMultiply(axisQuat(axis, angle), rowsQuat(DK.lookRows)));
  const dt = Math.max(4, event.timeStamp - g.t) / 1000;
  g.w = add(scale(g.w, .4), scale(axis, .6 * angle / dt));   // 放開時甩出去的角速度（弧度／秒）
  Object.assign(g, { x: p.x, y: p.y, t: event.timeStamp });
});

function endLookDieGesture(event) {
  const g = dieLookGesture;
  if (!g || event.pointerId !== g.id) return;
  dieLookGesture = null;
  dieLookBox.classList.remove('is-dragging');
  const speed = Math.hypot(...g.w);
  if (event.type === 'pointercancel' || event.timeStamp - g.t >= 80 || speed <= DECK_DIE.rest) return;   // 停住一下才放開：不再轉
  dieLookSpin = scale(g.w, Math.min(1, DECK_DIE.maxSpin / speed));
  dieLookTime = performance.now();
  dieLookFrame = requestAnimationFrame(stepLookDie);
}
dieLookBox.addEventListener('pointerup', endLookDieGesture);
dieLookBox.addEventListener('pointercancel', endLookDieGesture);

async function openDeckLook() {
  if (DK.busy || !DK.draft) return;
  DK.busy = true;
  DK.lookMode = DK.tab === 'dice' ? 'dice' : 'deck';
  DK.lookTab = LOOK_TABS[DK.lookMode].tabs[0][0];
  if (DK.lookMode === 'dice') {
    const d = deckDice[deckDieAt] || { kind: 'event', n: 0 };
    DK.lookDie = { kind: d.kind, n: d.n };           // 正在看的那一顆
  }
  DK.lookPick = DK.lookMode === 'dice' ? lookedDie()[DK.lookTab] : DK.draft.board;
  DK.lookRows = null;                // 每次打開，預覽的骰子都從斜看一個角的樣子開始（上次甩出去還在轉的也停下來）
  dieLookSpin = null;
  renderDeckLook();
  await deckFadeOut(deckEditScreen, DECK_TIME.editOut);
  await deckSleep(DECK_TIME.listGap);
  await deckFadeIn(deckLookScreen, DECK_TIME.editIn);
  DK.busy = false;
}

async function closeDeckLook() {
  if (DK.busy) return;
  DK.busy = true;
  await deckFadeOut(deckLookScreen, DECK_TIME.editOut);
  await deckSleep(DECK_TIME.listGap);
  await deckFadeIn(deckEditScreen, DECK_TIME.editIn);
  DK.busy = false;
}

/* 一格：縮圖、四顆星、名稱；is-used 這一組現在用的（綠框打勾）、is-on 正在預覽的、is-locked 還沒擁有的 */
function lookItem(key, name, image, { used, on, locked }) {
  const item = make('button', 'deck-look__item');
  item.type = 'button';
  item.dataset.act = 'look-pick';
  item.dataset.key = key;
  item.classList.toggle('is-used', used);
  item.classList.toggle('is-on', on);
  item.classList.toggle('is-locked', locked);
  const thumb = make('span', 'deck-look__thumb', item);
  if (typeof image === 'string') thumb.style.backgroundImage = `url("${image}")`;
  else Object.assign(thumb.style, { backgroundImage: image.image, backgroundSize: image.size });   // 骰面：好幾層（邊框 + 圖）
  if (locked) {
    const lock = make('img', 'deck-look__lock', thumb);
    lock.src = 'icons/tcg/deck-lock.svg';
    lock.alt = '尚未擁有';
  }
  make('span', 'deck-look__stars', item, '★★★★');
  make('span', 'deck-look__label', item, name);
  if (used) make('span', 'deck-look__check', item);
  return item;
}

function renderDeckLook() {
  const tab = DK.lookTab;
  const mode = LOOK_TABS[DK.lookMode] ? DK.lookMode : 'deck';
  deckLookScreen.dataset.mode = mode;
  deckLookScreen.dataset.tab = tab;
  deckLookScreen.querySelector('.deck-look__title').textContent = LOOK_TABS[mode].title;
  deckLookScreen.querySelector('.deck-look__note').textContent = LOOK_TABS[mode].note;
  deckLookScreen.querySelector('.deck-look__tabs').replaceChildren(...LOOK_TABS[mode].tabs.map(([key, label]) => {
    const button = make('button', key === tab ? 'is-on' : '', null, label);
    button.type = 'button';
    button.dataset.act = 'look-tab';
    button.dataset.look = key;
    return button;
  }));
  const grid = deckLookScreen.querySelector('.deck-look__grid');
  const pick = boxOf(DK.lookPick) || boxOf(DK.draft.board) || CARD_BOX_LIST[0];
  const shown = tab === 'box' ? pick : boxOf(DK.draft.board) || pick;   // 卡背、骰子分頁：中間放這一組現在用的牌盒
  deckLookScreen.querySelector('.deck-look__preview').style.backgroundImage = shown ? `url("images/boards/${shown.file}")` : '';
  const all = deckLookScreen.querySelector('.deck-look__btn--all');
  const one = deckLookScreen.querySelector('.deck-look__btn--one');
  const dieBox = deckLookScreen.querySelector('.deck-look__die');
  dieBox.replaceChildren();
  if (mode === 'dice') {
    const { kind, n } = DK.lookDie;
    const event = kind === 'event';
    const part = tab === 'base' ? 'base' : 'frame';
    const looks = part === 'base' ? DIE_BASES : DIE_FRAMES;
    const used = lookedDie()[part];
    const pick = looks[DK.lookPick] ? DK.lookPick : used;
    const frame = part === 'base' ? lookedDie().frame : pick;   // 底圖分頁：用這一顆現在的邊框
    const face = f => (event ? eventFaceArt(f) : dieFaceArt(1, f));
    grid.replaceChildren(...Object.entries(looks).map(([key, look]) =>
      lookItem(key, look.name, face(part === 'base' ? frame : key), { used: key === used, on: key === pick, locked: false })));
    const die = makeDie(1, DIE_LOOK_SIZE, event ? DK.draft.eventDice[n] : null, frame);   // 事件骰子：貼著這一顆的貼紙
    const which = `${event ? '事件骰子' : '普通骰子'}`;
    deckLookScreen.querySelector('.deck-look__note').textContent = `*正在修改第${n + 1}顆${which}；「全部替換」會換掉所有${which}`;
    if (!DK.lookRows) DK.lookRows = DIE_LOOK_REST();
    turnDie(die, 1, DK.lookRows);      // 換邊框、換分頁時，骰子維持玩家轉到的角度
    dieBox.append(die);
    deckLookScreen.querySelector('.deck-look__name').textContent = looks[pick].name;
    deckLookScreen.querySelector('.deck-look__desc').textContent = part === 'base' ? looks[pick].desc : `邊框和${DIE_FRAME_CARD[pick]}同一套。`;
    one.disabled = pick === used;
    all.disabled = DK.draft.diceLook[kind].every(look => look[part] === pick);   // 同一種的骰子已經全部是這個：沒有東西好換
  } else if (tab === 'box') {
    grid.replaceChildren(...CARD_BOX_LIST.map(box => lookItem(box.name, box.name, `images/boards/${box.file}`,
      { used: box.name === DK.draft.board, on: pick && box.name === pick.name, locked: box.shop })));
    deckLookScreen.querySelector('.deck-look__name').textContent = pick ? pick.name : '';
    deckLookScreen.querySelector('.deck-look__desc').textContent = pick ? pick.desc : '';
    const usable = Boolean(pick) && !pick.shop;
    one.disabled = !usable || pick.name === DK.draft.board;
    all.disabled = !usable;            // 錄影裡選到正在用的牌盒時「全部替換」也是亮的
  } else {
    grid.replaceChildren(...CARD_BACKS.map(back => lookItem(back.name, back.name, back.image, { used: true, on: true, locked: false })));
    deckLookScreen.querySelector('.deck-look__name').textContent = CARD_BACKS[0].name;
    deckLookScreen.querySelector('.deck-look__desc').textContent = '';
    one.disabled = all.disabled = true;
  }
}

/* 替換：只換這一組（和編輯牌組的其他修改一樣，保存才算數）；全部替換：所有牌組都換成這個牌盒 */
function useDeckBoard(everyDeck) {
  if (DK.lookMode === 'dice') {                           // 骰子外觀設置：換這一顆（全部替換：同一種的骰子全部）的邊框或底圖
    const key = DK.lookPick;
    const part = DK.lookTab === 'base' ? 'base' : 'frame';
    if (!(part === 'base' ? DIE_BASES : DIE_FRAMES)[key]) return;
    if (everyDeck) DK.draft.diceLook[DK.lookDie.kind].forEach(look => { look[part] = key; });
    else lookedDie()[part] = key;
    repaintDeckDice();
    renderDeckLook();
    return;
  }
  const pick = boxOf(DK.lookPick);
  if (!pick || pick.shop) return;
  DK.draft.board = pick.name;
  if (everyDeck) DK.decks.forEach(deck => { deck.board = pick.name; });
  renderDeckLook();
}

/* ---------- 改牌組名稱：點左上角名稱後面的鉛筆，Enter 確定、Esc 取消 ---------- */
function startDeckRename() {
  deckTitle.contentEditable = 'true';
  deckTitle.focus();
  getSelection().selectAllChildren(deckTitle);
}

deckTitle.addEventListener('keydown', event => {
  event.stopPropagation();          // 改名時按的字不要被當成 Q、E、F、Esc
  if (event.key === 'Enter') {
    event.preventDefault();
    deckTitle.blur();
  } else if (event.key === 'Escape') {
    deckTitle.textContent = DK.draft ? DK.draft.name : '';
    deckTitle.blur();
  }
});

deckTitle.addEventListener('blur', () => {
  deckTitle.contentEditable = 'false';
  if (!DK.draft) return;
  DK.draft.name = deckTitle.textContent.trim().slice(0, 12) || DK.draft.name;
  deckTitle.textContent = DK.draft.name;
});

/* ------------------------------------------------------------
   按鈕和按鍵
   ------------------------------------------------------------ */
decksRoot.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || DK.busy) return;
  if (button.dataset.tab) {
    setDeckTab(button.dataset.tab);
    return;
  }
  const inEditor = Boolean(button.closest('.deck-edit'));
  switch (button.dataset.act) {
    case 'close': if (inEditor) closeDeckEditor(); else closeDecks(); break;
    case 'edit': openDeckEditor(DK.selected); break;
    case 'choose': chooseDeck(); break;
    case 'choose-cancel': hideDeckDialog(); break;
    case 'choose-edit': hideDeckDialog(); openDeckEditor(DK.selected); break;   // 出戰牌組：確認 = 去改這一組
    case 'save': saveDeckEditor(); break;
    case 'remove': removeDeckCharacter([...deckSlotsNode.children].indexOf(button.closest('.deck-slot'))); break;
    case 'rename': startDeckRename(); break;
    case 'stay': hideDeckDialog(); break;
    case 'discard': leaveDeckEditor(false, DECK_TIME.press); break;
    case 'keep': leaveDeckEditor(true, DECK_TIME.press); break;
    case 'detail-close': closeCardDetail(); break;
    case 'detail-peek': setDetailPeek(!deckDetail.classList.contains('is-peek')); break;
    case 'detail-tab': setDetailPage(button.dataset.page); break;
    case 'skin-pick': pickSkin(button.dataset.key); break;
    case 'skin-use': useSkin(); break;
    case 'detail-prev': stepCardDetail(-1); break;
    case 'detail-next': stepCardDetail(1); break;
    case 'die-prev': stepDeckDie(-1); break;               // 事件骰子分頁：左右箭頭、下面的小點換骰子
    case 'die-next': stepDeckDie(1); break;
    case 'die-dot': goDeckDie(Number(button.dataset.die)); break;
    case 'sticker-add': addFromDetail(); break;           // 貼紙詳情：加入（貼到骰子上）、移除（撕下一面）
    case 'sticker-remove': removeFromDetail(); break;
    case 'look': openDeckLook(); break;
    case 'look-close': closeDeckLook(); break;
    case 'look-tab':
      DK.lookTab = button.dataset.look;
      if (DK.lookMode === 'dice') DK.lookPick = lookedDie()[DK.lookTab];   // 換分頁：先選著這一顆正在用的
      renderDeckLook();
      break;
    case 'look-pick': DK.lookPick = button.dataset.key; renderDeckLook(); break;
    case 'look-use': useDeckBoard(false); break;
    case 'look-all': useDeckBoard(true); break;
    default: break;                 // 說明、篩選、卡牌詳情的「故事」分頁：只有外觀
  }
});

/* 編輯牌組的按鍵：Q、E 切換分頁，事件骰子分頁 ← →、A D 換骰子（Esc 在 js/ui.js，呼叫 decksEscape）。保存只能按「保存」鈕 */
window.addEventListener('keydown', event => {
  if (stage.dataset.view !== 'decks' || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (DK.busy || deckConfirm.classList.contains('is-on') || !deckEditScreen.classList.contains('is-on')) return;
  if (deckDetail.classList.contains('is-on')) {
    if (event.code === 'KeyA' || event.code === 'ArrowLeft') stepCardDetail(-1);
    else if (event.code === 'KeyD' || event.code === 'ArrowRight') stepCardDetail(1);
    return;
  }
  if (event.code === 'KeyQ') setDeckTab('chars');  // Q、E 切換分頁：角色牌、事件骰子
  else if (event.code === 'KeyE') setDeckTab('dice');
  else if (DK.tab === 'dice' && (event.code === 'ArrowLeft' || event.code === 'KeyA')) stepDeckDie(-1);   // ← →、A D：換骰子
  else if (DK.tab === 'dice' && (event.code === 'ArrowRight' || event.code === 'KeyD')) stepDeckDie(1);
});
