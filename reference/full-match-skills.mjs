// 四位角色技能演出的時間對照：正常速度錄下本專案的技能，和錄影從橫幅出現起算同樣的時間點並排（每 0.25 秒一格，共 3 秒）。
//   node --experimental-websocket reference/full-match-skills.mjs 錄影畫面資料夾 [輸出，預設 docs/full-match-compare]
// 錄影畫面資料夾要有 v-秒數.png（reference/video-frames.mjs 產生，2304x1440）；缺的時間點會自己補抓。
// 對齊點：錄影是技能橫幅第一次出現（亮起的那一團光）的那一格（第五輪用 0.1 秒逐格重找，寫在 SKILLS 的 t0），本專案是 skill 事件開始播放的那一刻。
// 輸出 skill-<id>.png（上排錄影、下排本專案）和 skills.json（每格的時間、本專案命中／扣血的時間點）
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { openChrome, sleep } from './cdp-lib.mjs';

const [, , videoDir, outArg = 'docs/full-match-compare'] = process.argv;
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const STEP = 0.25, COUNT = 13;
const SKILLS = [
  { id: 's1', title: '菈烏瑪 聖言述詠・終宵永眠（元素戰技）', t0: 63.2, who: 0, skill: 1,
    setup: `const g = BATTLE.g; g.players[0].active = 2; g.players[1].active = 0; H.sync();` },
  { id: 's2', title: '芙寧娜 萬眾狂歡（元素爆發）', t0: 192.0, who: 0, skill: 2,
    setup: `const g = BATTLE.g; g.players[0].active = 0; g.players[0].chars[0].energy = g.players[0].chars[0].maxEnergy; g.players[1].active = 0; H.sync();` },
  { id: 's3', title: '雅珂達 秘器・獵人的七道具（元素爆發，對手）', t0: 215.75, who: 1, skill: 2,
    setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[1].chars[0].energy = g.players[1].chars[0].maxEnergy; g.players[0].active = 2; H.sync();` },
  { id: 's4', title: '哥倫比婭 萬古潮汐（元素戰技）', t0: 406.2, who: 0, skill: 1,
    setup: `const g = BATTLE.g; g.players[0].active = 1; g.players[1].active = 0; g.players[1].chars[0].aura = ['dendro']; H.sync();` },
];

const HELPERS = `(() => {
  const $ = s => tcgRoot.querySelector(s);
  window.H = {
    click(el) { if (typeof el === 'string') el = $(el); el.dispatchEvent(new MouseEvent('click', { bubbles: true })); },
    sync() { BATTLE.view = viewOf(BATTLE.g); syncFields(); syncHand(); renderSkills(); markPlayable(); renderRail(); },
    marks: [],
  };
  /* 記下每個事件開始播放的時間（牆上時間，秒），和 screencast 影格的時間對得起來 */
  const real = showEvent;
  window.showEvent = showEvent = function (ev) { H.marks.push({ t: ev.t, who: ev.who, at: Date.now() / 1000, type: ev.type, value: ev.value }); return real(ev); };
  return 'ok';
})()`;

const url = pathToFileURL(resolve('index.html')).href + '?profile=full&phase=action&seed=20261025';
const need = [];
for (const s of SKILLS) for (let k = 0; k < COUNT; k++) { const t = +(s.t0 + k * STEP).toFixed(2); if (!existsSync(resolve(videoDir, `v-${t}.png`))) need.push(t); }
if (need.length) execFileSync('node', ['--experimental-websocket', 'reference/video-frames.mjs', '原神 2026-10-25 18-55-10.mp4', videoDir, need.join(','), '2304x1440'], { stdio: 'inherit' });

const results = [];
for (const s of SKILLS) {
  const p = await openChrome();
  const r = { id: s.id, title: s.title, t0: s.t0 };
  try {
    await p.goto(url);
    await p.until('typeof BATTLE !== "undefined" && BATTLE.input && S.phase === "action"', 60000);
    await sleep(800);
    await p.eval(HELPERS);
    await p.eval(`(() => { ${s.setup} return 1; })()`);
    await sleep(400);
    await p.record();
    if (s.who === 0) {
      await p.eval(`H.click('.skills .skill[data-skill="${s.skill}"]'); 1`);
      await sleep(400);
      await p.eval(`H.click('.draft__go'); 1`);
    } else {
      await p.eval(`H.click('.turn-btn'); 1`);           // 我方宣布結束，換對手：AI 充能滿就放元素爆發
    }
    await p.until(`H.marks.some(m => m.t === 'skill' && m.who === ${s.who})`, 30000);
    await sleep(COUNT * STEP * 1000 + 1500);
    const dir = resolve(out, 'raw', `${s.id}-rec`);
    await p.stop(dir);
    r.marks = await p.eval('H.marks');
    r.errors = p.errors;
  } catch (error) {
    r.failed = String(error && error.message || error);
  }
  p.close();
  results.push(r);
  console.log(s.id, r.failed || 'ok');
}
writeFileSync(resolve(out, 'raw', 'skills-raw.json'), JSON.stringify(results, null, 1));
execFileSync('python', ['reference/full-match-skills.py', videoDir, out, String(STEP), String(COUNT)], { stdio: 'inherit' });
process.exit(results.some(r => r.failed) ? 1 : 0);
