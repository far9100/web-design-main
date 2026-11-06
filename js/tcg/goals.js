/* ------------------------------------------------------------
   挑戰目標（對局選單的「挑戰目標」，css/tcg/goals.css）：照原版的彈出畫面，一個目標一列——
     名字、進度（目前 / 目標，例如 6回合內勝利 是「目前的回合 / 6」）、狀態：
       進行中：還沒分出勝負；已完成：分出勝負而且達成；未達成：分出勝負沒達成，或還沒結束就已經不可能（例如超過 6 回合）。
   目標和進度的算法在 js/tcg/content.js 的 MATCH_CONFIGS（goals 的 test、progress、fail）；
   這一局的數字用 js/tcg/battle.js 的 matchResult（回合、我方被擊倒次數、勝負）。
   原版每列右邊還有獎勵的卡，這裡不放。
   選單的 ×、Esc、點框外的暗處都會關掉
   ------------------------------------------------------------ */
function goalRows() {
  const g = typeof BATTLE !== 'undefined' && BATTLE.g;
  const r = g ? matchResult(g) : { won: false, round: 1, defeated: 0 };
  const over = Boolean(g && g.winner != null);
  return MATCH_CONFIG.goals.map(goal => {
    const done = over && Boolean(goal.test(r));
    const fail = !done && (over || Boolean(goal.fail && goal.fail(r)));
    const [now, need] = goal.progress ? goal.progress(r) : [done ? 1 : 0, 1];
    return { text: goal.text, now, need, state: done ? 'done' : fail ? 'fail' : 'going' };
  });
}

const GOAL_STATE = { going: '進行中', done: '已完成', fail: '未達成' };

function renderGoals() {
  $tcg('.goals__list').replaceChildren(...goalRows().map(goal => {
    const row = make('li', `goals__row is-${goal.state}`);
    const text = make('div', 'goals__text', row);
    make('div', 'goals__name', text, typeset(goal.text));
    make('div', 'goals__count', text, `${goal.now} / ${goal.need}`);
    make('div', 'goals__state', row, GOAL_STATE[goal.state]);
    return row;
  }));
}

function openGoals() {
  renderGoals();
  showPart('goals', true);
}

function closeGoals() {
  if (!isOn('goals')) return false;
  showPart('goals', false);
  return true;
}

/* 選單的「挑戰目標」：phases.js 那邊收起選單，這裡打開視窗。視窗裡的點擊在這裡處理完就停（不讓牌桌那邊的點擊處理收到） */
tcgRoot.addEventListener('click', event => {
  const act = event.target.closest('[data-act]')?.dataset.act;
  if (act === 'goal') { openGoals(); return; }
  if (!isOn('goals')) return;
  if (act === 'goalsClose' || !event.target.closest('.goals__box')) closeGoals();
  event.stopPropagation();
}, true);

/* Esc：視窗開著就先關它（在 js/ui.js 的 tcgEscape 之前） */
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && stage.dataset.view === 'tcg' && closeGoals()) event.stopImmediatePropagation();
}, true);
