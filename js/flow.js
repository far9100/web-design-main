/* ============================================================
   對話的流程：出字、換句、選項，以及「播放中」的自動換句。
   要在 parse.js、timing-setup.js 之後載入（用到它們定義的函式和時間）
   ============================================================ */
/* 「播放中」被打斷（開面板、隱藏介面、切到「自動」）之後再回來，至少再停多久才自動換句（毫秒） */
const RESUME_PAUSE = 1500;

/* 選定一個選項之後，它變黃多久才消失（毫秒）：用滑鼠點的很短，用 F 鍵選的會把 F 鍵提示的動作演完 */
const CHOSEN_FLASH = 70;
const CHOSEN_FLASH_KEY = 230;

/* 換句的節奏（毫秒）：
     LINE_GAP     換人說話時，舊的一句消失後，隔多久新的一句才開始出現
     CHOICE_GAP   選完選項後，隔多久下一句才開始出現
     HINT_DELAY   點一下換句之後，隔多久金色提示才（為新的一句）出現；字還沒打完也會出現。
                  開場第一句沒有人點，就從它出現的那一刻算
     HINT_BURST   點下去時金色特效的長度，和 css/dialogue.css 的 next-ring、next-flash 那幾組一樣長
     OPTION_WAIT  有選項的句子：字打完時選項出現，但最晚這麼久就會出現 */
const LINE_GAP = 170;
const CHOICE_GAP = 300;
const HINT_DELAY = 520;
const HINT_BURST = 333;
const OPTION_WAIT = 1000;

const stage = document.querySelector('.stage');
const auto = stage.querySelector('.auto');
const dialogue = stage.querySelector('.dialogue');
const noteBox = stage.querySelector('.dialogue__note');
const nameBox = stage.querySelector('.dialogue__name');
const textBox = stage.querySelector('.dialogue__text');
const nextHint = stage.querySelector('.dialogue__next');
const optionBox = stage.querySelector('.options');
const optionTemplate = stage.querySelector('#option-template');
const deckName = stage.querySelector('.deck-name');

const script = typeof DIALOGUE_SCRIPT === 'string' ? parseScript(DIALOGUE_SCRIPT) : [];
const opening = [...script];        // 整份劇本：放棄對局後從頭再演一次
const queue = script.length ? script : [{       // 還沒演到的台詞，由前往後取用
  who: '',
  text: '讀不到對話內容。請確認 data/dialogue.js 還在，且劇本前後的 ` 符號都還在。',
  options: [],
}];
if (timingNotice) queue.unshift({ who: '', text: timingNotice, options: [] });   // 設定有問題：開場先說明
const shown = [];                   // 已經出現過的台詞與選過的選項（對話回顧用）
let current = null;                 // 畫面上這一句
let pending = [];                   // 這一句還沒選的選項
let selected = 0;                   // 目前選到第幾個選項（F 鍵會選它）
let typed = false;                  // 這一句的字打完了沒：打完才能換句
let offered = false;                // 這一句的選項出現了沒：出現了才能選
let hinted = false;                 // 這一句的金色提示該出現了沒
let switching = false;              // 正在兩句之間的空檔（舊的消失了、新的還沒出現），這時候按什麼都沒反應
let shownAt = 0;                    // 這一句開始出現的時刻
let autoAt = 0;                     // 「播放中」最早什麼時候自動換句（performance.now() 的時刻）
let typeTimer = 0;                  // 出字用的 requestAnimationFrame
let hintTimer = 0;                  // 等金色提示出現的計時器
let hintAt = 0;                     // 金色提示最早什麼時候出現（performance.now() 的時刻）
let burstTimer = 0;                 // 金色特效演完就把提示收起來的計時器
let offerTimer = 0;                 // 等選項出現的計時器
let gapTimer = 0;                   // 兩句之間空檔的計時器
let autoTimer = 0;                  // 「播放中」自動換句的計時器
let chosenTimer = 0;                // 選定選項後，等它黃完再換句的計時器

function optionButton(option, index) {
  const button = optionTemplate.content.firstElementChild.cloneNode(true);
  button.dataset.index = index;
  button.querySelector('.option__icon').src = `icons/${option.icon}.svg`;
  button.querySelector('.option__text').append(typeset(option.text));
  return button;
}

/* 讓一個選項的閃爍從最亮的地方重新開始（框線和 F 鍵旁的小三角一起），剛亮起來的時候用 */
function restartBlink(button) {
  for (const animation of button.getAnimations({ subtree: true })) {
    if (animation.animationName) animation.currentTime = 0;
  }
}

/* 把目前選到的選項換成第 index 個（超出範圍就停在頭尾）；F 鍵提示會跟著移過去，那個選項也會亮起來
   （滑鼠正停在它上面的話，它本來就亮著，照原來的節奏繼續閃） */
function select(index) {
  selected = Math.min(pending.length - 1, Math.max(0, index));
  [...optionBox.children].forEach((button, i) => {
    const lit = button.classList.contains('is-selected') || button.matches(':hover');
    button.classList.toggle('is-selected', i === selected);
    if (i === selected && !lit) restartBlink(button);
  });
}

/* 現在點一下能不能換下一句：字打完了、沒有選項要選、後面也還有台詞 */
const canContinue = () => typed && !switching && !pending.length && queue.length > 0;

/* 「播放中」被打斷後再回來：從現在起至少再停 RESUME_PAUSE 才自動換句 */
function holdAuto() {
  autoAt = Math.max(autoAt, performance.now() + RESUME_PAUSE);
}

/* 照目前的狀態更新畫面：金色提示、選項出現了沒，並重設「播放中」自動換句的計時 */
function refresh() {
  clearTimeout(autoTimer);
  if (!nextHint.classList.contains('is-burst')) {     // 正在演金色特效的時候先不動它
    nextHint.classList.toggle('is-on', hinted && !switching && !pending.length && queue.length > 0);
  }
  optionBox.classList.toggle('options--locked', !offered);
  /* 沒辦法自動播放（有選項要選，或後面沒有台詞了）時，「自動」變灰、不能按；已經是「播放中」就維持原樣 */
  auto.setAttribute('aria-disabled',
    auto.getAttribute('aria-pressed') !== 'true' && (pending.length > 0 || !queue.length));
  if (canContinue() && auto.getAttribute('aria-pressed') === 'true' && stage.dataset.view === 'hud') {
    autoTimer = setTimeout(next, Math.max(0, autoAt - performance.now()));
  }
}

/* 讓選項出現（已經出現就不用再做）：每個選項的閃爍都從最亮的地方開始 */
function offer() {
  clearTimeout(offerTimer);
  if (offered) return;
  offered = true;
  for (const button of optionBox.children) restartBlink(button);
  refresh();
}

/* 出字：照經過的時間決定現在該出到第幾個字，全部出完就算打完 */
function typeOn() {
  const chars = textBox.children;
  const count = typeStep ? Math.floor((performance.now() - shownAt) / typeStep) + 1 : chars.length;
  for (let i = 0; i < Math.min(count, chars.length); i++) chars[i].classList.add('is-on');
  if (count >= chars.length) finishTyping();
  else typeTimer = requestAnimationFrame(typeOn);
}

/* 字全部出完（自己打完，或打到一半被點了一下）：有選項的話這時候出現 */
function finishTyping() {
  cancelAnimationFrame(typeTimer);
  for (const char of textBox.children) char.classList.add('is-on');
  typed = true;
  if (pending.length) offer();
  refresh();
}

/* 把下一句放上畫面並開始出字（有選項就先準備好，等字打完才出現）；自動換句的時間從這一刻算起 */
function show() {
  if (switching) endBurst();        // 換人說話：舊的那一句連同提示已經消失了，特效不用演完
  current = queue.shift();
  pending = current.options;
  typed = offered = hinted = switching = false;
  shown.push(current);
  const noted = current.box === 'scroll' && current.who.match(NOTED);
  stage.dataset.box = current.box || 'plain';
  dialogue.classList.toggle('has-note', Boolean(noted));
  dialogue.classList.remove('is-out');
  noteBox.textContent = noted ? noted[2] : '';
  nameBox.textContent = noted ? noted[1] : current.who;
  deckName.textContent = current.deck ? `目前牌組：${current.deck}` : '';
  textBox.replaceChildren(typesetChars(current.text));
  optionBox.classList.add('options--locked');
  optionBox.replaceChildren(...pending.map(optionButton));
  optionBox.classList.toggle('options--several', pending.length > 1);
  select(0);
  shownAt = performance.now();
  autoAt = shownAt + Math.max(duration('auto', current.text), textBox.children.length * typeStep);
  clearTimeout(hintTimer);
  clearTimeout(offerTimer);
  cancelAnimationFrame(typeTimer);
  hintTimer = setTimeout(() => { hinted = true; refresh(); }, Math.max(0, (hintAt || shownAt + HINT_DELAY) - shownAt));
  if (pending.length) offerTimer = setTimeout(offer, OPTION_WAIT);
  typeOn();
  refresh();
}

/* 金色提示正在畫面上的話，演一次點下去的金色特效，演完把提示收起來（等新的一句的提示時間到了再出現） */
function burstHint() {
  if (!nextHint.classList.contains('is-on') || stage.dataset.box === 'scroll') return;
  nextHint.classList.add('is-burst');
  clearTimeout(burstTimer);
  burstTimer = setTimeout(endBurst, HINT_BURST);
}

function endBurst() {
  clearTimeout(burstTimer);
  nextHint.classList.remove('is-burst', 'is-on');
}

/* 舊的一句先消失，空 gap 毫秒之後才換上下一句 */
function showAfter(gap) {
  switching = true;
  dialogue.classList.add('is-out');
  cancelAnimationFrame(typeTimer);
  clearTimeout(hintTimer);
  clearTimeout(offerTimer);
  clearTimeout(gapTimer);
  gapTimer = setTimeout(show, gap);
  refresh();
}

/* 換下一句；已經是最後一句就停在原地。
   同一個人接著說：只換台詞。換人說話（或換對話欄樣式）：舊的先消失，空一下再出現。
   金色提示要等 HINT_DELAY 才會為新的一句出現，從這一刻（點下去的時候）算起 */
function next() {
  if (!queue.length || switching) { refresh(); return; }
  const line = queue[0];
  hintAt = performance.now() + HINT_DELAY;
  if (!current) {
    hintAt = 0;
    show();
  } else if (line.who === current.who && (line.box || 'plain') === stage.dataset.box) {
    burstHint();                    // 特效照演，台詞直接換
    show();
  } else {
    burstHint();                    // 特效才剛開始，就跟著舊的一句一起消失
    showAfter(LINE_GAP);
  }
}

/* 選了某個選項：記進回顧，選項立刻消失，隔一下再演它底下的回應，然後接回後面的台詞。
   「對局」的選項：先進入七聖召喚（js/tcg/phases.js），退出挑戰回到對話後才演回應；
   中途放棄對局的話不演回應，回到劇本的第一句重新開始。
   「牌組」的選項：打開牌組列表（js/tcg/decks.js），關掉後回到這一句，選項重新出現 */
function choose(option) {
  shown.push({ choice: option.text });
  pending = [];
  offered = false;
  optionBox.replaceChildren();
  hintAt = performance.now() + HINT_DELAY;
  if (option.action === 'decks') {
    refresh();
    openDecks(() => {
      setView('hud');
      offerAgain();
    });
    return;
  }
  queue.unshift(...option.lines);
  if (option.action === 'match') {
    refresh();
    startMatch(({ surrendered } = {}) => {
      setView('hud');
      if (surrendered && opening.length) queue.splice(0, queue.length, ...opening);
      hintAt = performance.now() + HINT_DELAY;
      if (queue.length) showAfter(CHOICE_GAP);
      else refresh();
    });
  } else if (queue.length) showAfter(CHOICE_GAP);
  else refresh();
}

/* 從牌組列表回來：這一句的選項重新出現（台詞已經打完了，不用重新出字） */
function offerAgain() {
  pending = current.options;
  optionBox.replaceChildren(...pending.map(optionButton));
  optionBox.classList.toggle('options--several', pending.length > 1);
  select(0);
  offered = false;
  offer();
}

/* 選定第 index 個選項：它先變黃（.is-chosen）一下子，flash 毫秒之後才真的消失、換句；
   這段時間不能再選一次，也不能改選別的 */
function pick(index, flash = CHOSEN_FLASH) {
  if (chosenTimer || !offered) return;
  const option = pending[index];
  optionBox.children[index].classList.add('is-chosen');
  chosenTimer = setTimeout(() => { chosenTimer = 0; choose(option); }, flash);
}

/* 點一下（或按 F、空白鍵）：字還在打就先整句出完，打完了才換下一句 */
function proceed() {
  if (switching) return;
  if (!typed) finishTyping();
  else if (canContinue()) next();
}
