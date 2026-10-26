// 完整對局的畫面驗收：無頭 Chrome 開 index.html?profile=full&phase=vs，從 VS、初始手牌、選出戰角色、擲骰一路用「點擊」打到分出勝負。
//   node --experimental-websocket reference/full-match-ui.mjs [種子] [輸出資料夾] [加速倍數] [profile，預設 full；video 是舊情境]
// 我方每個行動都走畫面：點技能／手牌／切換 →（選目標）→ 確認面板 → 確認；每隔幾個行動先按一次「取消」，
// 檢查取消前後引擎的局面（viewOf）、骰子、手牌、亂數完全一樣；確認後檢查真的有做。挑選要先點牌再按確定。
// 「做什麼」借用 js/tcg/ai.js 的 aiAction 決定（只是決定，操作還是點畫面）。
// 等待時間（js/tcg/fx.js 的 wait）可以加速；動畫本身不加速。結果印成 JSON，截圖存在輸出資料夾
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const [, , seed = '20261025', outDir = resolve(tmpdir(), 'tcg-full-match'), speed = '2', profile = 'full'] = process.argv;
mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(resolve('index.html')).href + `?profile=${profile}&phase=vs&seed=${seed}`;
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required',
  '--window-size=1920,1080', '--allow-file-access-from-files', `--remote-debugging-port=${port}`,
  `--user-data-dir=${resolve(tmpdir(), 'tcg-full-' + port)}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let info;
for (let i = 0; i < 50 && !info; i++) {
  await sleep(200);
  try { info = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {}
}
if (!info) { console.log('連不上 Chrome'); chrome.kill(); process.exit(1); }
const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
const pageErrors = [];
const send = (method, params = {}) => new Promise(r => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg.result || msg.error); waiting.delete(msg.id); }
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
    const text = msg.params.args.map(a => a.value ?? a.description).join(' ');
    pageErrors.push(`[${msg.params.type}] ${text}`);
  }
  if (msg.method === 'Runtime.exceptionThrown') pageErrors.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
const evaluate = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const shot = async name => {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(resolve(outDir, name + '.png'), Buffer.from(data, 'base64'));
};

/* 網頁裡的驅動程式：每 120 毫秒看一次畫面，該點什麼就點什麼 */
const driver = `(() => {
  const SPEED = ${Number(speed)};
  const realWait = wait;
  wait = ms => realWait(ms / SPEED);
  const D = window.__drv = { log: [], checks: { cancel: 0, confirm: 0, previewBadges: 0, picks: 0, actives: 0, tunes: 0, cards: 0, skills: 0, switches: 0, ends: 0 }, fail: [], done: null, shots: [], busy: false, n: 0 };
  const $ = s => tcgRoot.querySelector(s);
  const on = s => { const el = $(s); return el && !el.classList.contains('is-off'); };
  const click = el => { el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 })); el.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 })); };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const snap = () => JSON.stringify([viewOf(BATTLE.g), BATTLE.g.uid, BATTLE.g.__rng || 0]);
  const want = (cond, text) => { if (!cond) D.fail.push(text); };
  /* 截圖：驅動程式停在這個畫面，等 Node 截完（D.hold 清掉）才繼續 */
  const shotOnce = async name => {
    if (D.shots.includes(name)) return;
    D.shots.push(name);
    D.hold = name;
    for (let k = 0; k < 100 && D.hold; k++) await sleep(50);
  };
  async function myTurn() {
    const g = BATTLE.g;
    const a = aiAction(g, 0);
    if (!a) return;
    D.n += 1;
    if (!g.__counted) {                               // 數引擎用了幾次亂數：預覽、取消都不能用掉
      const r = g.rand;
      g.rand = () => { g.__rng = (g.__rng || 0) + 1; return r(); };
      g.__counted = true;
    }
    const before = snap();
    /* 第一次有牌可以調和時，用畫面調和一次：只捨棄那張牌，骰子數量、點數不變，還是輪到我方 */
    const tune = !D.checks.tunes && D.n > 2 && legalActions(g, 0).find(x => x.type === 'tune');
    if (tune) {
      const diceBefore = JSON.stringify(g.players[0].dice);
      const handBefore = g.players[0].hand.length;
      click([...$('.hand').children].find(x => Number(x.dataset.uid) === tune.uid)); await sleep(80);
      if (BATTLE.draft && BATTLE.draft.action.type !== 'tune') { click($('.draft__tune')); await sleep(60); }
      want(BATTLE.draft && BATTLE.draft.action.type === 'tune', '調和面板沒有打開');
      want(snap() === before, '調和預備時局面被改動');
      await shotOnce('tune');
      click($('.draft__go')); await sleep(60);
      D.checks.tunes++;
      want(JSON.stringify(g.players[0].dice) === diceBefore, '調和改了骰子');
      want(g.players[0].hand.length === handBefore - 1, '調和沒有捨棄手牌');
      await shotOnce('tune-done');
      return;
    }
    if (a.type === 'end') { D.checks.ends++; click($('.turn-btn')); return; }
    const open = async () => {
      if (a.type === 'skill' || a.type === 'technique') click($(a.type === 'skill' ? '.skills .skill[data-skill="' + a.skill + '"]' : '.skills .skill[data-technique]'));
      else if (a.type === 'switch') { click(BATTLE.g && tcgRoot.querySelector('.field--own .card[data-idx="' + a.to + '"]')); await sleep(60); click($('.switch-btn')); }
      else if (a.type === 'card') {
        const el = [...$('.hand').children].find(x => Number(x.dataset.uid) === a.uid);
        click(el); await sleep(60);
        if (a.target != null) {
          const side = CARD_RULES[g.players[0].hand.find(c => c.uid === a.uid).id].target === 'opp' ? '.field--opp' : '.field--own';
          click(tcgRoot.querySelector(side + ' .card[data-idx="' + a.target + '"]'));
        }
      }
      await sleep(80);
    };
    await open();
    want(on('.draft'), '確認面板沒有打開：' + JSON.stringify(a));
    if (!on('.draft')) return;
    want(snap() === before, '預備時局面被改動了：' + JSON.stringify(a));
    D.checks.previewBadges += tcgRoot.querySelectorAll('.preview-badge').length;
    if (tcgRoot.querySelector('.preview-badge')) await shotOnce('preview');
    else await shotOnce('draft');
    /* 每 3 個行動測一次取消：局面、骰子、手牌、亂數都要一樣，面板收起來 */
    if (D.n % 3 === 1) {
      click($('.draft__close'));
      await sleep(80);
      want(!on('.draft') && !tcgRoot.querySelector('.preview-badge'), '取消後面板或預覽沒有收掉');
      want(snap() === before, '取消後局面不同：' + JSON.stringify(a));
      D.checks.cancel++;
      await open();
    }
    /* 換選骰子：把第一顆換成別顆，再確認 */
    const dice = [...tcgRoot.querySelectorAll('.draft__die')];
    const need = BATTLE.draft ? BATTLE.draft.need : 0;
    if (need && dice.length > need) { const unpicked = dice.find(d => !d.classList.contains('is-picked')); click(unpicked); await sleep(30); }
    const pay = BATTLE.draft ? [...BATTLE.draft.pay].map(i => ownView().dice[i]).sort() : [];
    const diceBefore = [...g.players[0].dice];
    const ok = $('.draft__go');
    click(ok); click(ok);                              // 連點：只能送出一次
    D.checks.confirm++;
    D.checks[a.type === 'card' ? 'cards' : a.type === 'switch' ? 'switches' : 'skills']++;
    await sleep(30);
    if (need && BATTLE.g === g) {
      const left = [...diceBefore];
      for (const v of pay) left.splice(left.indexOf(v), 1);
      const now = [...g.players[0].dice];
      // 付掉的就是選的那幾顆（之後的效果可能再加減骰子，所以只在骰子數剛好少了 need 時比對）
      if (now.length === diceBefore.length - need) want(JSON.stringify(now.slice().sort()) === JSON.stringify(left.slice().sort()), '付的骰子不是選的那幾顆');
    }
  }
  async function step() {
    if (D.busy || D.done) return;
    D.busy = true;
    try {
      if (on('.victory')) {
        const goals = [...tcgRoot.querySelectorAll('.victory__goals li')].map(li => [li.textContent, li.classList.contains('is-done')]);
        D.done = { result: 'victory', count: $('.victory__count').textContent, goals, engine: matchResult(), round: BATTLE.g.round, sub: $('.victory__sub').textContent };
        return;
      }
      if (on('.defeat')) { D.done = { result: 'defeat', round: BATTLE.g && BATTLE.g.round }; return; }
      if (S.phase === 'mulligan' && on('.mulligan')) { click($('.mulligan .pill')); await sleep(400); return; }
      if (S.phase === 'reroll' && $('.reroll').dataset.step === 'choose') { click($('.reroll .pill')); await sleep(400); return; }
      if (on('.pick-screen')) {
        if ($('.pick-screen').classList.contains('is-dice-choice')) { click($('.card-reroll__confirm')); return; }
        const card = $('.pick-screen__cards .card');
        const ok = $('.pick-screen__ok');
        want(ok.getAttribute('aria-disabled') === 'true', '挑選：還沒選就能按確定');
        const pending = BATTLE.g.pending.length;
        click(card); await sleep(80);
        want(BATTLE.g.pending.length === pending, '挑選：點一下就送出了');
        want($('.pick-screen__detail').children.length > 0, '挑選：左邊沒有說明');
        await shotOnce('pick');
        click(ok); D.checks.picks++;
        return;
      }
      if (on('.deploy-btn')) {
        const p = BATTLE.g.players[0];
        const best = p.chars.map((c, i) => [c, i]).filter(([c]) => c.alive).sort((x, y) => y[0].hp - x[0].hp)[0];
        click(tcgRoot.querySelector('.field--own .card[data-idx="' + best[1] + '"]')); await sleep(80);
        click($('.deploy-btn')); D.checks.actives++;
        await sleep(300);
        return;
      }
      if (BATTLE.input && S.phase === 'action') { await myTurn(); await sleep(150); return; }
      if ($('.wait-tip').classList.contains('is-on')) await shotOnce('wait');
      if (tcgRoot.querySelector('.field .card.is-dead')) await shotOnce('ko');
    } catch (error) {
      D.fail.push('driver: ' + (error && error.stack || error));
    } finally {
      D.busy = false;
    }
  }
  setInterval(step, 120);
  return 'ok';
})()`;

const started = Date.now();
// 等網頁載入、對局腳本就緒
for (let i = 0; i < 100; i++) {
  await sleep(300);
  try { if (await evaluate('typeof BATTLE !== "undefined" && typeof aiAction === "function" && typeof tcgRoot !== "undefined"')) break; } catch {}
}
console.log(await evaluate(driver));
let state;
const taken = new Set();
const limit = 25 * 60 * 1000;
let lastKey = '';
let lastChange = Date.now();
let lastPrint = 0;
while (Date.now() - started < limit) {
  for (let k = 0; k < 10; k++) {                      // 每 150 毫秒看一次有沒有要截圖
    await sleep(150);
    const hold = await evaluate('__drv.hold || null');
    if (hold) { await shot(hold); taken.add(hold); await evaluate('__drv.hold = null'); }
  }
  state = await evaluate(`JSON.parse(JSON.stringify({done: __drv.done, fail: __drv.fail, checks: __drv.checks, shots: __drv.shots,
    round: BATTLE.g && BATTLE.g.round, enginePhase: BATTLE.g && BATTLE.g.phase, turn: BATTLE.g && BATTLE.g.turn, pending: BATTLE.g ? BATTLE.g.pending.map(p => p.kind + p.who) : [],
    phase: S.phase, input: Boolean(BATTLE.input), hp: BATTLE.g ? BATTLE.g.players.map(p => p.chars.map(c => c.hp)) : null,
    parts: [...tcgRoot.querySelectorAll('.part:not(.is-off)')].map(x => x.dataset.part).filter((v, i, a) => a.indexOf(v) === i).join(',')}))`);
  for (const name of state.shots) if (!taken.has(name)) { taken.add(name); await shot(name); }
  if (state.done) break;
  const key = JSON.stringify([state.checks, state.round, state.enginePhase, state.turn, state.pending, state.phase, state.hp, state.parts]);
  if (key !== lastKey) { lastKey = key; lastChange = Date.now(); }
  if (Date.now() - lastPrint > 20000) { lastPrint = Date.now(); console.log(`${Math.round((Date.now() - started) / 1000)}s`, key); }
  if (Date.now() - lastChange > 90000) {
    console.log('卡住了（90 秒沒有變化）', key);
    await shot('stall');
    state.done = { result: 'stall', key };
    break;
  }
}
if (state && state.done && state.done.result === 'victory') {
  await sleep(400); await shot('victory-goals');
  await sleep(2600); await shot('victory-rewards');
  /* 詳情切換、連點退出只退一次 */
  const toggled = await evaluate(`(() => { const b = tcgRoot.querySelector('.victory'); const v0 = b.dataset.view; tcgRoot.querySelector('.victory__toggle').click(); return [v0, b.dataset.view]; })()`);
  state.toggle = toggled;
  await evaluate(`(() => { const q = tcgRoot.querySelector('.victory .pill--quit'); q.click(); q.click(); tcgRoot.querySelector('.victory .pill--retry').click(); return 1; })()`);
  await sleep(150); await shot('loading');
  await sleep(1500);
  state.after = await evaluate(`({ leaving: tcgRoot.querySelector('.victory').dataset.leaving || null, victoryOn: !tcgRoot.querySelector('.victory').classList.contains('is-off'), loadingOn: !tcgRoot.querySelector('.loading').classList.contains('is-off'), view: stage.dataset.view, phase: S.phase })`);
}
state.seconds = Math.round((Date.now() - started) / 1000);
state.pageErrors = pageErrors;
console.log(JSON.stringify(state, null, 2));
writeFileSync(resolve(outDir, 'result.json'), JSON.stringify(state, null, 2));
ws.close();
chrome.kill();
process.exit(state.done && state.done.result === 'victory' && !state.fail.length && !pageErrors.some(e => e.startsWith('[exception]') || e.startsWith('[error]')) ? 0 : 1);
