/* ============================================================
   七聖召喚：牌組列表、編輯牌組
   照參考影片「原神 2026-10-25 01-00-10.mp4」做的：對話選「先調整一下牌組…」（dialogue.js 的「選項（牌組）」）打開，
   關掉之後回到同一句對話的選項。
   牌組在 tcg-decks.js；可以放進牌組的角色牌在 card-index.js（reference/make-card-index.py 產生）；
   卡片照 card-main 的作法畫（js/tcg/card-art.js 的 cardArt）；位置和大小在 css/tcg/decks.css。
   註解裡括號中的秒數是影片的時間。
   要在 js/flow.js、tcg-data.js、card-index.js、tcg-decks.js、js/tcg/render.js、js/tcg/card-art.js 之後，js/ui.js 之前載入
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
  dwell: 1270,        // 滑鼠停在牌組上多久，兩側出現箭頭（21.10、23.33、25.70、27.59）
  longPress: 500,     // 按住牌組多久開始排序（影片沒有，自己定的）
  settle: 400,        // 拖過頭放開之後彈回去（11.22–11.63）
};

/* 位置（舞台座標）：
     DECK_ROW   牌組列表：第一組牌組盒的中心 x、每組相隔；打開時出戰中的那一組放在 x=1307（7.7）
     DECK_POOL  編輯牌組下面那一排：卡寬、相隔、第一張的中心離凹槽左邊多遠、凹槽多寬（34.6）
     DECK_ACTS  行動牌分頁上面那一排（41.3）
     頭像       三個圓心的 x、y，框裡面的直徑；頭像的直徑 = 臉寬 × DECK_FACE_ZOOM（和 reference/make-card-index.py 一樣）
     DECK_DROP_LINE  拖到這條線以上放開才算加進牌組（分隔線的下緣） */
const DECK_ROW = { first: 245.3, gap: 465.6, openAt: 1307 };
const DECK_POOL = { width: 161, gap: 187.4, first: 133, view: 1764 };
const DECK_ACTS = { width: 107, gap: 122, first: 85.5, view: 1764 };
const DECK_SLOT_X = [704, 960, 1216];
const DECK_SLOT_Y = 274;
const DECK_FACE_SIZE = 162;
const DECK_FACE_ZOOM = 2.2;
const DECK_DROP_LINE = 470;
const DECK_MAX_COPIES = 2;          // 同一張行動牌最多幾張
const DECK_RUBBER = .45;            // 拖過頭的時候只跟著走這麼多

const decksRoot = document.querySelector('.decks');
const deckListScreen = decksRoot.querySelector('.deck-list');
const deckEditScreen = decksRoot.querySelector('.deck-edit');
const deckConfirm = decksRoot.querySelector('.deck-confirm');
const deckTrack = deckListScreen.querySelector('.deck-list__track');
const deckRowNode = deckListScreen.querySelector('.deck-list__row');
const deckSlotsNode = deckEditScreen.querySelector('.deck-slots');
const deckPoolNode = deckEditScreen.querySelector('.deck-pool');
const deckPoolRow = deckPoolNode.querySelector('.deck-pool__row');
const deckActsNode = deckEditScreen.querySelector('.deck-acts');
const deckActsRow = deckActsNode.querySelector('.deck-acts__row');
const deckDragLayer = deckEditScreen.querySelector('.deck-drag');
const deckHint = deckEditScreen.querySelector('.deck-hint');
const deckTitle = deckEditScreen.querySelector('.deck-edit__name');

/* 角色牌：卡圖的資料夾 → card-index.js 的那一筆（名稱、生命值、元素、臉的位置） */
const CHARACTER_LIST = window.CARD_INDEX || [];
const CHARACTER_OF = Object.fromEntries(CHARACTER_LIST.map(entry => [entry.card, entry]));
const characterData = card => ({ card, name: (CHARACTER_OF[card] && CHARACTER_OF[card].name) || card.split('/').pop() });

/* 只在牌組畫面用到的行動牌併進 TCG.cards（render.js 的 actionCard 從那裡找） */
for (const [id, data] of Object.entries(TCG_DECKS.cards || {})) if (!TCG.cards[id]) TCG.cards[id] = data;
const ACTION_LIST = Object.keys(TCG.cards).filter(id => !TCG.cards[id].generated);

/* 牌組：characters 一律整理成三格（空的是 null），張數是 0 的行動牌拿掉 */
function copyDeck(deck) {
  return {
    name: deck.name || '我的牌組',
    characters: [0, 1, 2].map(i => (deck.characters || [])[i] || null),
    actions: (deck.actions || []).filter(([, n]) => n > 0).map(([id, n]) => [id, n]),
    board: deck.board || '蒙德',
  };
}

const sameDeck = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const charCount = deck => deck.characters.filter(Boolean).length;
const actionTotal = deck => deck.actions.reduce((sum, [, n]) => sum + n, 0);
const copiesOf = (deck, id) => (deck.actions.find(([x]) => x === id) || [id, 0])[1];

/* 失效的行動牌：tcg-decks.js 的 requires 寫了要哪一位角色，那位角色不在牌組裡 */
function isVoid(deck, id) {
  const need = TCG.cards[id] && TCG.cards[id].requires;
  if (need && !deck.characters.includes(need)) return true;
  const chars = deck.characters.map(id=>CHARACTER_OF[id]).filter(Boolean);
  if (['woven-water','soothing-water'].includes(id)) return chars.filter(ch=>ch.element==='hydro').length<2;
  if (id==='moon-radiance') return chars.filter(ch=>(ch.camp||[]).some(c=>/挪德|Nod/.test(c))).length<2;
  if (id==='freedom') return chars.filter(ch=>(ch.camp||[]).some(c=>/蒙德|Mondstadt/.test(c))).length<2;
  return false;
}

const hasVoid = deck => deck.actions.some(([id]) => isVoid(deck, id));

/* 牌組不能出戰的原因（確認框裡橘色的那一行）；可以出戰就是空字串。行動牌的張數不檢查（之後會拿掉） */
function deckProblem(deck) {
  if (hasVoid(deck)) return '牌組中包含無法出戰的卡牌';
  if (charCount(deck) < 3) return '牌組中的角色牌不足3張';
  if (actionTotal(deck) !== 30) return '牌組中的行動牌必須為30張';
  if (deck.actions.some(([id, n]) => n > (TCG.cards[id]?.legend ? 1 : DECK_MAX_COPIES))) return '牌組中的同名卡牌超過上限';
  if (deck.actions.filter(([id]) => TCG.cards[id]?.legend).reduce((n, [,count]) => n + count, 0) > 1) return '牌組中只能包含1張秘傳牌';           // 影片沒有這一句，自己寫的
  return '';
}

const DK = {
  decks: TCG_DECKS.decks.map(copyDeck),
  active: Math.max(0, Math.min(TCG_DECKS.active || 0, TCG_DECKS.decks.length - 1)),   // 出戰中的牌組
  selected: 0,        // 列表上選到的牌組
  editing: -1,        // 正在編輯第幾組
  draft: null,        // 編輯中的牌組（保存了才寫回 decks）
  tab: 'chars',       // 編輯牌組的分頁：chars 角色牌、actions 行動牌
  onExit: null,       // 關掉牌組畫面之後要做的事（回到對話）
  busy: false,        // 正在換畫面：這時候按什麼都沒反應
};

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
const actsScroll = deckScroller(value => { deckActsRow.style.transform = `translateX(${-value}px)`; },
  () => Math.max(0, DECK_ACTS.first * 2 + DECK_ACTS.gap * ((DK.draft ? DK.draft.actions.length : 0) - 1) - DECK_ACTS.view));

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

/* 一個牌組盒：底板、三張角色牌（缺的是卡背）、小卡背、牌桌小圖、名稱、出戰中的標記、不能出戰的提示、兩側的箭頭 */
function deckBoxNode(deck) {
  const node = make('div', 'dbox');
  const box = make('img', 'dbox__box', node);
  box.src = 'icons/tcg/deck-box.svg';
  box.alt = '';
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
  mat.style.backgroundImage = `url("images/boards/${deck.board}.png")`;
  const frame = make('img', '', mat);
  frame.src = 'icons/tcg/deck-mat-frame.svg';
  frame.alt = '';
  make('p', 'dbox__name', node, deck.name);
  const badge = make('img', 'dbox__badge', node);
  badge.src = 'icons/tcg/deck-badge.svg';
  badge.alt = '';
  if (deckProblem(deck)) make('p', 'dbox__warn', node, '未滿足出戰要求');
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

/* 列表上的滑鼠：點一下選牌組；左右拖動捲動整列；按住不放開始排序（拖到別的位置放開） */
let deckGesture = null;

deckTrack.addEventListener('pointerdown', event => {
  if (event.button !== 0 || DK.busy) return;
  const node = event.target.closest('.dbox');
  listScroll.stop();
  deckGesture = { id: event.pointerId, x0: deckPoint(event).x, start: listScroll.value, node, mode: 'press' };
  deckTrack.setPointerCapture(event.pointerId);
  if (node) {
    node.classList.add('is-held');
    deckGesture.timer = setTimeout(() => startDeckSort(deckGesture), DECK_TIME.longPress);
  }
});

deckTrack.addEventListener('pointermove', event => {
  const g = deckGesture;
  if (!g || event.pointerId !== g.id) return;
  const dx = deckPoint(event).x - g.x0;
  if (g.mode === 'press' && Math.abs(dx) > 8) {
    clearTimeout(g.timer);
    if (g.node) g.node.classList.remove('is-held');
    g.mode = 'scroll';
  }
  if (g.mode === 'scroll') listScroll.set(listScroll.rubber(g.start - dx));
  else if (g.mode === 'sort') moveDeckSort(g, dx);
});

function endDeckGesture(event, cancelled) {
  const g = deckGesture;
  if (!g || event.pointerId !== g.id) return;
  deckGesture = null;
  clearTimeout(g.timer);
  if (g.node) g.node.classList.remove('is-held');
  if (g.mode === 'press' && g.node && !cancelled) selectDeck(Number(g.node.dataset.index));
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
  g.node.classList.remove('is-held');
  g.node.classList.add('is-sorting');
}

function moveDeckSort(g, dx) {
  const last = DK.decks.length - 1;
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

/* 選擇：選到的牌組變成出戰中的牌組（不能出戰的不行），交叉雙劍跳一下 */
function chooseDeck() {
  if (deckProblem(DK.decks[DK.selected]) || DK.active === DK.selected) return;
  DK.active = DK.selected;
  markDeckBoxes();
  const badge = [...deckRowNode.children].find(node => Number(node.dataset.index) === DK.active).querySelector('.dbox__badge');
  badge.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }],
    { duration: 300, easing: 'ease-out' });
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

/* Esc：關掉確認框 → 關掉編輯牌組 → 關掉牌組列表 */
function decksEscape() {
  if (DK.busy) return;
  if (deckConfirm.classList.contains('is-on')) hideDeckDialog();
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
  actsScroll.set(0);
  renderPool();
  renderActs();
  updateDeckCounts();
  await deckSleep(DECK_TIME.editGap);
  await deckFadeIn(deckEditScreen, DECK_TIME.editIn);
  DK.busy = false;
}

/* 離開編輯牌組回到列表；save 是要不要保存，delay 是先等多久（讓按下去的按鈕亮一下） */
async function leaveDeckEditor(save, delay = 0) {
  DK.busy = true;
  if (save) DK.decks[DK.editing] = copyDeck(DK.draft);
  if (delay) await deckSleep(delay);
  const fades = [deckFadeOut(deckEditScreen, DECK_TIME.editOut)];
  if (deckConfirm.classList.contains('is-on')) fades.push(deckFadeOut(deckConfirm, DECK_TIME.editOut));
  await Promise.all(fades);
  deckDragLayer.replaceChildren();
  deckHint.classList.remove('is-on');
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

/* 保存（F）：能出戰就保存回去，不能出戰就問 */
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
  deckConfirm.getAnimations().forEach(animation => animation.cancel());
  deckConfirm.classList.remove('is-on');
}

/* 分頁：角色牌、行動牌（Q、E 也能切換）；切換是立刻換（41.28、42.55） */
function setDeckTab(tab, render = true) {
  if (render && tab === DK.tab) return;
  DK.tab = tab;
  deckEditScreen.dataset.tab = tab;
  deckEditScreen.querySelectorAll('.deck-tab').forEach(button => button.classList.toggle('is-on', button.dataset.tab === tab));
  if (!render) return;
  poolScroll.set(0);
  renderPool();
  renderActs();
}

function updateDeckCounts() {
  deckEditScreen.querySelector('.deck-count--chars b').textContent = `${charCount(DK.draft)}/3`;
  deckEditScreen.querySelector('.deck-count--actions b').textContent = `${actionTotal(DK.draft)}/30`;
  deckEditScreen.classList.toggle('has-void', hasVoid(DK.draft));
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

/* 頭像：卡圖裁出臉的那一塊（臉的位置在 card-index.js）；金框以上的卡，框是亮金色 */
function fillDeckSlot(slot, card) {
  const face = slot.querySelector('.deck-slot__face');
  slot.classList.toggle('is-filled', Boolean(card));
  slot.classList.remove('is-gold');
  if (!card) {
    face.style.backgroundImage = '';
    return;
  }
  const portrait=TCG.portraits?.[card];
  if(portrait){face.style.backgroundImage='url('+portrait+')';face.style.backgroundSize='135% auto';face.style.backgroundPosition='50% 30%';slot.classList.toggle('is-gold',['gold','shiny'].includes(TCG.appearance?.[card]||'gold'));return;}
  const [cx, cy, fw] = (CHARACTER_OF[card] && CHARACTER_OF[card].face) || [.5, .3, .3];
  const w = DECK_FACE_SIZE / (fw * DECK_FACE_ZOOM);
  const h = w * 720 / 420;
  const show = src => {
    face.style.backgroundImage = `url("${src}")`;
    face.style.backgroundSize = `${w}px ${h}px`;
    face.style.backgroundPosition = `${DECK_FACE_SIZE / 2 - cx * w}px ${DECK_FACE_SIZE / 2 - cy * h}px`;
  };
  show(`art/${card}/background.png`);
  loadCardDef(card).then(def => {
    if (!def || def.err || DK.draft?.characters.indexOf(card) !== [...deckSlotsNode.children].indexOf(slot)) return;
    slot.classList.toggle('is-gold', ['gold','shiny'].includes(TCG.appearance?.[card]||'gold'));
    if (def.bgSrc && def.bgSrc !== 'layers') show(def.bgSrc);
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
  slot.classList.remove('is-filled', 'is-gold');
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

/* ---------- 下面那一排：角色牌分頁是全部的角色牌，行動牌分頁是全部的行動牌；只做看得到的那幾張 ---------- */
const poolItems = () => (DK.tab === 'chars' ? CHARACTER_LIST.map(entry => entry.card) : ACTION_LIST);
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
    const node = DK.tab === 'chars' ? poolCharacter(items[i]) : poolAction(items[i]);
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

/* 行動牌：下面的數字是還能再放幾張進牌組 */
function poolAction(id) {
  const node = actionCard(id, { width: DECK_POOL.width });
  node.classList.add('deck-pool__card');
  node.dataset.card = id;
  make('span', 'deck-pool__left', node, String((TCG.cards[id]?.legend ? 1 : DECK_MAX_COPIES) - copiesOf(DK.draft, id)));
  return node;
}

function markPool() {
  for (const node of poolNodes.values()) {
    if (DK.tab === 'chars') node.classList.toggle('is-picked', DK.draft.characters.includes(node.dataset.card));
    else node.querySelector('.deck-pool__left').textContent = String((TCG.cards[node.dataset.card]?.legend ? 1 : DECK_MAX_COPIES) - copiesOf(DK.draft, node.dataset.card));
  }
}

/* 下面那一排的滑鼠：左右拖動捲動；角色牌往上拖是拿起來放進牌組；點一下直接加入（角色牌放進第一個空位） */
let poolGesture = null;

deckPoolNode.addEventListener('pointerdown', event => {
  if (event.button !== 0 || DK.busy || deckConfirm.classList.contains('is-on')) return;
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
    const canLift = DK.tab === 'chars' && g.node && !g.node.classList.contains('is-picked');
    g.mode = canLift && -dy > Math.abs(dx) ? 'drag' : 'scroll';
    if (g.mode === 'drag') startCardDrag(g);
  }
  if (g.mode === 'scroll') poolScroll.set(poolScroll.rubber(g.start - dx));
  else if (g.mode === 'drag') moveCardDrag(g, p);
});

function endPoolGesture(event, cancelled) {
  const g = poolGesture;
  if (!g || event.pointerId !== g.id) return;
  poolGesture = null;
  if (g.mode === 'press' && g.node && !cancelled) tapPoolCard(g.node);
  else if (g.mode === 'scroll') poolScroll.settle();
  else if (g.mode === 'drag') dropCardDrag(g, deckPoint(event), cancelled);
}

deckPoolNode.addEventListener('pointerup', event => endPoolGesture(event, false));
deckPoolNode.addEventListener('pointercancel', event => endPoolGesture(event, true));
deckPoolNode.addEventListener('wheel', event => { if (!DK.busy) poolScroll.wheel(event.deltaY + event.deltaX); }, { passive: true });

function tapPoolCard(node) {
  if (DK.tab === 'actions') {
    addDeckAction(node.dataset.card);
    return;
  }
  const k = DK.draft.characters.indexOf(null);
  if (node.classList.contains('is-picked') || k < 0) return;
  addDeckCharacter(node.dataset.card, k, deckRect(node));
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
  deckHint.classList.add('is-on');
}

function moveCardDrag(g, p) {
  g.ghost.style.left = `${p.x - g.dx}px`;
  g.ghost.style.top = `${p.y - g.dy}px`;
}

/* 放開：在分隔線以上就放進牌組（放在哪個頭像上就是哪一格，不然是第一個空位；都滿了就換掉放上去的那一格），
   否則飛回原來的位置 */
function dropCardDrag(g, p, cancelled) {
  deckHint.classList.remove('is-on');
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

/* ---------- 行動牌分頁：上面是牌組裡的行動牌（點一下拿掉一張），下面點一下加一張 ---------- */
function renderActs() {
  deckActsRow.replaceChildren(...DK.draft.actions.map(([id, n], i) => {
    const node = actionCard(id, { width: DECK_ACTS.width });
    node.dataset.card = id;
    node.style.setProperty('--i', i);
    const face = node.querySelector('.card__face');
    make('span', 'deck-acts__count', face, String(n));
    if (isVoid(DK.draft, id)) make('span', 'deck-acts__void', face, '失效');
    return node;
  }));
  actsScroll.set(actsScroll.clamp(actsScroll.value));
}

function addDeckAction(id) {
  if (actionTotal(DK.draft) >= 30 || copiesOf(DK.draft, id) >= (TCG.cards[id]?.legend ? 1 : DECK_MAX_COPIES)) return;
  if (TCG.cards[id]?.legend && DK.draft.actions.some(([key,n])=>n && TCG.cards[key]?.legend)) return;
  const entry = DK.draft.actions.find(([x]) => x === id);
  if (entry) entry[1] += 1;
  else DK.draft.actions.push([id, 1]);
  renderActs();
  markPool();
  updateDeckCounts();
}

function removeDeckAction(id) {
  const entry = DK.draft.actions.find(([x]) => x === id);
  if (!entry) return;
  entry[1] -= 1;
  if (!entry[1]) DK.draft.actions.splice(DK.draft.actions.indexOf(entry), 1);
  renderActs();
  markPool();
  updateDeckCounts();
}

scrollRow(deckActsNode, actsScroll, target => {
  const card = target.closest('.card');
  if (card) removeDeckAction(card.dataset.card);
});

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
    case 'save': saveDeckEditor(); break;
    case 'remove': removeDeckCharacter([...deckSlotsNode.children].indexOf(button.closest('.deck-slot'))); break;
    case 'rename': startDeckRename(); break;
    case 'stay': hideDeckDialog(); break;
    case 'discard': leaveDeckEditor(false, DECK_TIME.press); break;
    case 'keep': leaveDeckEditor(true, DECK_TIME.press); break;
    default: break;                 // 新增牌組、說明、更多、更改牌組外觀、篩選：影片裡沒有用到，只有外觀
  }
});

/* 編輯牌組：Q、E 切換分頁，F 保存（Esc 在 js/ui.js，呼叫 decksEscape） */
window.addEventListener('keydown', event => {
  if (stage.dataset.view !== 'decks' || event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
  if (DK.busy || deckConfirm.classList.contains('is-on') || !deckEditScreen.classList.contains('is-on')) return;
  if (event.code === 'KeyQ') setDeckTab('chars');
  else if (event.code === 'KeyE') setDeckTab('actions');
  else if (event.code === 'KeyF') saveDeckEditor();
});
