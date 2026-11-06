/* ============================================================
   換句時間：檢查 data/timing.js 的設定，能用就用它，有問題的部分改用這裡的預設值；
   設定有問題時，開場的第一句會說明哪裡有問題（見 flow.js）
   ============================================================ */
/* 換句時間的預設值：data/timing.js 讀不到或寫錯時才會用到，寫法和 data/timing.js 一樣（秒） */
const DEFAULT_TIMING = {
  auto: { time: n => n * 0.13 + 1.5, min: 2.5, max: 11.5 },
};

/* 台詞每出一個字要幾秒：data/timing.js 的 type 沒寫或寫錯時用 */
const DEFAULT_TYPE = 0.03;

/* 「可以換下一句」的提示上下移動一個來回要幾秒：data/timing.js 的 bounce 沒寫或寫錯時用 */
const DEFAULT_BOUNCE = { next: 1, arrow: 1.4 };

/* setTimeout 最久只能等這麼多毫秒（約 24.8 天），超過會變成馬上執行 */
const LONGEST_DELAY = 2 ** 31 - 1;

const isNumber = value => typeof value === 'number' && !Number.isNaN(value);

/* 檢查 data/timing.js 的一組設定能不能用：可以就回傳空字串，不行就回傳原因 */
function ruleProblem(rule) {
  if (!rule) return '找不到這組設定';
  const { time, min, max } = rule;
  if (typeof time !== 'function') return 'time 要是一個函數';
  if (!Number.isFinite(min) || !Number.isFinite(max) || min < 0 || min > max) return 'min、max 要是數字，而且 0 ≤ min ≤ max';
  for (const n of [1, 20, 200]) {               // 拿幾個字數試算
    let seconds;
    try { seconds = time(n); } catch (error) { return `字數是 ${n} 時 time 出錯（${error.message}）`; }
    if (!isNumber(seconds)) return `字數是 ${n} 時 time 算出來的不是數字`;
  }
  return '';
}

/* 實際採用的換句時間：data/timing.js 的設定能用就用它，有問題的那一組改用預設值 */
const given = typeof TIMING === 'object' && TIMING ? TIMING : null;
const timing = {};
const timingProblems = [];
for (const [name, fallback] of Object.entries(DEFAULT_TIMING)) {
  const problem = given ? ruleProblem(given[name]) : '';
  timing[name] = given && !problem ? given[name] : fallback;
  if (problem) timingProblems.push(`${name}（${problem}）`);
}
/* 提示移動的速度交給 CSS：--next-bounce 是金色小三角，--arrow-bounce 是羊皮紙對話欄的箭頭 */
for (const [name, fallback] of Object.entries(DEFAULT_BOUNCE)) {
  const wanted = given && given.bounce ? given.bounce[name] : undefined;
  const usable = Number.isFinite(wanted) && wanted > 0;
  if (wanted !== undefined && !usable) timingProblems.push(`bounce.${name}（要是大於 0 的數字）`);
  document.querySelector('.stage').style.setProperty(`--${name}-bounce`, `${usable ? wanted : fallback}s`);
}
/* 出字的速度：每個字幾毫秒 */
const wantedType = given ? given.type : undefined;
const typeUsable = Number.isFinite(wantedType) && wantedType >= 0;
if (wantedType !== undefined && !typeUsable) timingProblems.push('type（要是 0 以上的數字）');
const typeStep = (typeUsable ? wantedType : DEFAULT_TYPE) * 1000;
const timingNotice = !given
  ? '讀不到換句時間的設定，先用預設的時間。請確認 data/timing.js 還在，且裡面的括號、逗號都還在。'
  : timingProblems.length
    ? `data/timing.js 的設定有問題，這部分先用預設的時間：${timingProblems.join('；')}。`
    : '';

/* 照換句時間的設定算這一句要停多久（毫秒）：把字數交給 time 函數，結果限制在 min 到 max 之間 */
function duration(name, text) {
  const { time, min, max } = timing[name];
  let seconds;
  try { seconds = time(text.length); } catch (error) { /* 這個字數算不出來，下面當成不是數字 */ }
  if (!isNumber(seconds)) seconds = max;        // 算不出來就用上限，寧可停久一點
  return Math.min(LONGEST_DELAY, Math.min(max, Math.max(min, seconds)) * 1000);
}
