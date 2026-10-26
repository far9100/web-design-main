/* ============================================================
   畫面和操作：切換畫面（對話回顧、設定、隱藏介面）、滑鼠和按鍵、音量滑桿，
   最後顯示開場的第一句。要在 flow.js 之後載入（用到它的狀態和函式）
   ============================================================ */
let wheelAt = 0;                    // 上一次用滾輪換選項的時刻
let opener = null;                  // 切換畫面的那顆按鈕，回到主畫面時把焦點還給它
let backView = 'hud';               // 面板關掉時回到哪個畫面：平常是對話，從對局的選單打開的就回到對局

/* 切換畫面：hud、review、settings、clean，以及七聖召喚的對局 tcg、牌組 decks。
   back 是從這個面板關掉時要回去的畫面（不寫就是 hud） */
function setView(view, from, back = 'hud') {
  stage.dataset.view = view;
  if (view === 'hud' || view === 'tcg' || view === 'decks') {
    if (opener) opener.focus();
    opener = null;
    backView = 'hud';
    if (view === 'hud') holdAuto();
  } else {
    opener = from;
    backView = back;
    const close = stage.querySelector('.' + view + ' .panel__close');   // clean 沒有面板
    if (close) close.focus();
  }
  refresh();                        // 離開主畫面時暫停自動換句，回來再接著算
}

function reviewRow(line) {
  const row = document.createElement('li');
  const who = document.createElement('span');
  const text = document.createElement('span');
  row.className = 'review__row';
  who.className = 'review__who';
  text.className = 'review__text';
  if (line.choice) {
    const tag = document.createElement('span');
    tag.className = 'review__tag';
    tag.textContent = '選項';
    who.append(tag);
    row.classList.add('review__row--choice');
  } else {
    who.textContent = line.who;
  }
  text.append(typeset(line.choice || line.text));
  row.append(who, text);
  return row;
}

/* 每次開啟回顧時重排一次：到目前為止出現過的台詞與選過的選項 */
function fillReview() {
  const list = stage.querySelector('.review__list');
  list.replaceChildren(...shown.map(reviewRow));
  list.scrollTop = list.scrollHeight;
}

/* 帶有 data-go 的按鈕：切到指定的畫面 */
stage.addEventListener('click', event => {
  const button = event.target.closest('[data-go]');
  if (!button) return;
  if (button.dataset.go === 'review') fillReview();
  setView(button.dataset.go === 'hud' ? backView : button.dataset.go, button);
});

/* 自動鈕：「播放中」與「自動」互換 */
auto.addEventListener('click', () => {
  if (auto.getAttribute('aria-disabled') === 'true') return;
  auto.setAttribute('aria-pressed', auto.getAttribute('aria-pressed') !== 'true');
  holdAuto();
  refresh();
});

/* 介面隱藏時，滑鼠點一下只負責把介面叫回來，不會順便按到別的東西 */
window.addEventListener('click', event => {
  if (stage.dataset.view !== 'clean') return;
  event.stopPropagation();
  setView('hud');
}, true);

/* 主畫面上按滑鼠左鍵：點選項就選它，點其他按鈕不管，其餘位置讓整句出完、或換下一句 */
window.addEventListener('click', event => {
  if (stage.dataset.view !== 'hud') return;
  const option = event.target.closest('.option');
  if (option) pick(Number(option.dataset.index));
  else if (!event.target.closest('button')) proceed();
});

/* 滑鼠移到選項上：它會亮起來（樣子在 css/options.css 的 .option:hover），這裡讓它從最亮的地方開始閃。
   目前選到的是哪一個不會跟著變；已經選到的那個本來就亮著，不用重來 */
optionBox.addEventListener('mouseover', event => {
  const option = event.target.closest('.option');
  if (option && !option.contains(event.relatedTarget) && !option.classList.contains('is-selected')) restartBlink(option);
});

/* 有好幾個選項時換目前選到的那一個：滾動滾輪、按上下鍵或 W、S */
window.addEventListener('wheel', event => {
  if (stage.dataset.view !== 'hud' || pending.length < 2 || !event.deltaY || chosenTimer) return;
  if (event.timeStamp - wheelAt < 100) return;          // 觸控板一次會送出一長串，隔一下才算下一格
  wheelAt = event.timeStamp;
  select(selected + Math.sign(event.deltaY));
}, { passive: true });

/* Esc 關閉面板或叫回介面；上下鍵或 W、S 換目前選到的選項；F 和空白鍵等於點一下（有選項時選目前選到的那個） */
window.addEventListener('keydown', event => {
  const view = stage.dataset.view;
  const plain = !event.ctrlKey && !event.metaKey && !event.altKey;   // 沒有同時按著 Ctrl、Alt 之類的鍵（Ctrl+S 那種快速鍵不算）
  const up = event.key === 'ArrowUp' || (plain && event.code === 'KeyW');
  const down = event.key === 'ArrowDown' || (plain && event.code === 'KeyS');
  if (event.key === 'Escape') {
    if (view === 'tcg') tcgEscape();
    else if (view === 'decks') decksEscape();
    else if (view !== 'hud') setView(backView);
  } else if (view === 'hud' && pending.length > 1 && (up || down)) {
    if (!chosenTimer) select(selected + (up ? -1 : 1));
  } else if (view === 'hud' && plain && (event.code === 'KeyF' || event.code === 'Space')) {
    if (event.code === 'Space') event.preventDefault();   // 不要捲動頁面
    if (event.repeat) return;                             // 按住不放只算一次
    if (offered) pick(selected, CHOSEN_FLASH_KEY);
    else proceed();
  }
});

/* 空白鍵原本還會「按下」剛剛點過、仍然聚焦的按鈕（例如自動鈕）；主畫面上把它留給換句用 */
window.addEventListener('keyup', event => {
  if (event.code === 'Space' && stage.dataset.view === 'hud') event.preventDefault();
});

next();                             // 開場：顯示第一句

/* 網址寫了 ?phase=（例如 index.html?phase=action）：直接跳到七聖召喚的那個畫面，比對影片用 */
const jump = new URLSearchParams(location.search).get('phase');
if (jump) {
  S.onExit = () => setView('hud');
  jumpTo(jump);
}

/* 網址寫了 ?decks=list 或 ?decks=edit（可以再加 &deck=第幾組，從 0 算起）：直接打開牌組列表、編輯牌組，比對影片用 */
const deckJump = new URLSearchParams(location.search);
if (deckJump.get('decks')) {
  const index = deckJump.get('deck');
  openDecks(() => setView('hud'), deckJump.get('decks') === 'edit' ? 'edit' : 'list', index === null ? undefined : Number(index));
}

/* 音量滑桿：數字、軌道填色、喇叭的音波數跟著數值走 */
stage.querySelectorAll('.volume').forEach(row => {
  const input = row.querySelector('input');
  const icon = row.querySelector('.volume__icon');
  const sync = () => {
    const value = Number(input.value);
    const file = `icons/volume-${value === 0 ? 0 : value <= 5 ? 1 : 2}.svg`;   // 0 是禁止標示，1–5 一道音波，6–10 兩道
    row.style.setProperty('--value', value);
    row.classList.toggle('is-muted', value === 0);
    if (icon.getAttribute('src') !== file) icon.setAttribute('src', file);
    row.querySelector('output').textContent = value;
  };
  input.addEventListener('input', sync);
  sync();
});
