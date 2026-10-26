// 特效逐格錄下來和錄影比：在無頭 Chrome 開對局，直接叫規則引擎做一個動作（不經過確認畫面），錄下 screencast 影格。
//   node --experimental-websocket reference/fx-probe.mjs 輸出資料夾 [情境,情境…]
// 情境：normal（對手雅珂達普通攻擊菈烏瑪，對照 78.2）、skill（菈烏瑪元素戰技打雅珂達，對照 63.4）、burst（芙寧娜元素爆發，對照 192.4）、
//       golden（哥倫比婭的金光，對照 48.9）、summon（沙龍成員的結束階段，對照 245.9）、status（霜林聖域的結束階段，對照 234.8）、
//       play（我方打出繽紛馬卡龍，對照 104.6）、oppplay（對手打出涅朵奇卡，對照 110.7）、
//       elements（八種元素的投射物＋命中，一張一張排）、borders（八種元素的邊框特效）、
//       第五輪：skill2（哥倫比婭戰技打雅珂達，對照 406.8）、jburst（雅珂達元素爆發打菈烏瑪，對照 217.6）、
//       lburst（菈烏瑪沒有傷害的元素爆發，對照 334.4）、moon（菈烏瑪戰技引起月綻放→哥倫比婭被動的月環，對照 409.3）、
//       throws／bursts（八種元素的戰技丟牌、爆發，一張一張排）
// 每個情境輸出 <情境>/0001.jpg… 和 frames.json（每格的秒數，screencast 的時間戳＝牆上時鐘）；
// marks.json 是網頁裡技能橫幅出現的那一刻（同一個時鐘），fx-report.py 用它精確對齊（不用看亮度猜）
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openChrome, sleep } from './cdp-lib.mjs';

const [, , outArg, only = 'normal,skill,burst,golden,summon,status,elements,borders'] = process.argv;
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const url = pathToFileURL(resolve('index.html')).href + '?profile=full&phase=action&seed=20261025';

const SETUP = `(() => {
  window.__marks = [];
  const banner = showBanner;                       // 記下橫幅出現的那一刻（和 screencast 同樣是牆上時鐘的秒數）
  showBanner = function (...args) { window.__marks.push({ k: 'banner', t: (performance.timeOrigin + performance.now()) / 1000 }); return banner.apply(this, args); };
  window.P = {
    ctx(who, idx) { const p = BATTLE.g.players[who]; return new Ctx(BATTLE.g, p, idx == null ? null : p.chars[idx], null, idx == null ? null : { scope: p.chars[idx].path }); },
    sync() { BATTLE.view = viewOf(BATTLE.g); syncFields(); syncHand(); renderSkills(); },
    async run(fn) { takeEvents(BATTLE.g); fn(); await playEvents(takeEvents(BATTLE.g)); return 1; },
  };
  return 1;
})()`;

const SCENES = {
  normal: { secs: 2.6, setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[0].active = 2; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 1; g.players[1].dice = [6,6,6,6,6,6,6,6]; act(g, 1, { type: 'skill', skill: 0 }); })` },
  skill: { secs: 2.6, setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[0].active = 2; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 0; g.players[0].dice = [6,6,6,6,6,6,6,6]; act(g, 0, { type: 'skill', skill: 1 }); })` },
  burst: { secs: 3.8, setup: `const g = BATTLE.g; g.players[1].active = 1; g.players[0].active = 0; g.players[0].chars[0].energy = g.players[0].chars[0].maxEnergy; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 0; g.players[0].dice = [6,6,6,6,6,6,6,6]; act(g, 0, { type: 'skill', skill: 2 }); })` },
  golden: { secs: 1.6, setup: ``, run: `(async () => { await afxGolden(seatCard(0, 1)); await new Promise(r => setTimeout(r, 900)); return 1; })()` },
  summon: { secs: 3.4, setup: `const g = BATTLE.g; g.players[1].active = 2; g.players[0].active = 2; P.ctx(0, 0).summon('沙龍成員'); P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; const e = g.players[0].summons[0]; P.ctx(0, 0).triggerEntity(e, 'endPhase'); })` },
  play: { secs: 2.6, setup: `const g = BATTLE.g; g.players[0].chars[0].hp = 6; P.ctx(0, 0).createCard('rainbow-macarons'); takeEvents(g); P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 0; g.players[0].dice = [6,6,6,6,6,6,6,6]; const c = g.players[0].hand.find(x => x.id === 'rainbow-macarons'); act(g, 0, { type: 'card', uid: c.uid, target: 0 }); })` },
  oppplay: { secs: 2.8, setup: `const g = BATTLE.g; P.ctx(1, 0).createCard('netochka'); takeEvents(g); P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 1; g.players[1].dice = [6,6,6,6,6,6,6,6]; const c = g.players[1].hand.find(x => x.id === 'netochka'); act(g, 1, { type: 'card', uid: c.uid }); })` },
  skill2: { secs: 2.6, setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[0].active = 1; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 0; g.players[0].dice = [6,6,6,6,6,6,6,6]; act(g, 0, { type: 'skill', skill: 1 }); })` },
  jburst: { secs: 3.8, setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[0].active = 2; g.players[1].chars[0].energy = g.players[1].chars[0].maxEnergy; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 1; g.players[1].dice = [6,6,6,6,6,6,6,6]; act(g, 1, { type: 'skill', skill: 2 }); })` },
  lburst: { secs: 4.6, setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[0].active = 2; g.players[0].chars[2].energy = g.players[0].chars[2].maxEnergy; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 0; g.players[0].dice = [6,6,6,6,6,6,6,6]; act(g, 0, { type: 'skill', skill: 2 }); })` },
  moon: { secs: 4, setup: `const g = BATTLE.g; g.players[1].active = 0; g.players[0].active = 2; g.players[1].chars[0].aura = ['hydro']; P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; g.turn = 0; g.players[0].dice = [6,6,6,6,6,6,6,6]; act(g, 0, { type: 'skill', skill: 1 }); })` },
  moonfx: { secs: 1.6, setup: `const g = BATTLE.g; g.players[1].active = 0; P.sync();`,
    run: `(async () => { const t = seatCard(1, 0); await afxMoonRing(t); hpHit(t); popBadge(t, '-1', 'pop--damage has-shape').style.setProperty('--dmg', DAMAGE_TEXT.dendro); await new Promise(r => setTimeout(r, 900)); return 1; })()` },
  status: { secs: 2.4, setup: `const g = BATTLE.g; g.players[1].active = 2; g.players[0].active = 2; P.ctx(0, 2).addCombat('霜林聖域', { vars: { damage: 2 } }); P.sync();`,
    run: `P.run(() => { const g = BATTLE.g; const e = g.players[0].combat.find(x => x.name === '霜林聖域'); P.ctx(0, 2).triggerEntity(e, 'endPhase'); })` },
};

async function record(p, name, runExpr, secs) {
  await p.eval('(() => { window.__marks = []; return 1; })()');
  await p.record();
  const t0 = Date.now();
  await p.eval(runExpr);
  const left = secs * 1000 - (Date.now() - t0);
  if (left > 0) await sleep(left);
  const n = await p.stop(resolve(out, name));
  writeFileSync(resolve(out, name, 'marks.json'), await p.eval('JSON.stringify(window.__marks || [])'));
  console.log(name, n, 'frames');
}

for (const name of only.split(',')) {
  const p = await openChrome();
  try {
    await p.goto(url);
    await p.until('typeof BATTLE !== "undefined" && BATTLE.input && S.phase === "action"', 60000);
    await sleep(900);
    await p.eval(SETUP);
    if (SCENES[name]) {
      if (SCENES[name].setup) await p.eval(`(() => { ${SCENES[name].setup} return 1; })()`);
      await sleep(500);
      await record(p, name, SCENES[name].run, SCENES[name].secs);
    } else if (name === 'elements') {
      /* 八種元素：從我方中間的牌射到對方中間的牌，一種一張截圖序列 */
      for (const el of ['physical', 'pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro']) {
        await record(p, `el-${el}`, `(async () => { const a = centerOf(seatCard(0, 1)), b = centerOf(seatCard(1, 1)); await afxProjectile(a, b, '${el}', { power: 1.1, dur: .26 }); afxImpact(b.x, b.y, '${el}', 1.1); popBadge(seatCard(1, 1), '-2', 'pop--damage has-shape').style.setProperty('--dmg', DAMAGE_TEXT['${el}']); return 1; })()`, 1.2);
        await sleep(1600);
      }
    } else if (name === 'throws' || name === 'bursts') {
      /* 八種元素：我方中間的牌對對方中間的牌放戰技（丟牌）或爆發，一種一段 */
      const kind = name === 'throws' ? 'skill' : 'burst';
      for (const el of ['physical', 'pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro']) {
        await record(p, `${kind}-${el}`, `(async () => { const t = seatCard(1, 1); const w = attackWindup(seatCard(0, 1), t, '${kind}', '${el}', ''); await w.ready; await attackRelease(w, t, '${el}'); popBadge(t, '-3', 'pop--damage has-shape').style.setProperty('--dmg', DAMAGE_TEXT['${el}']); await w.returning; return 1; })()`, kind === 'skill' ? 1.9 : 2.4);
        await sleep(900);
      }
    } else if (name === 'borders') {
      for (const el of ['physical', 'pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro']) {
        await p.eval(`(async () => { window.__w = attackWindup(seatCard(0, 1), seatCard(1, 1), 'burst', '${el}'); return 1; })()`);
        await sleep(900);
        await p.shot(resolve(out, `border-${el}.png`));
        await p.eval(`(async () => { await attackFinish(window.__w); return 1; })()`);
        await sleep(700);
      }
      console.log('borders done');
    }
  } catch (error) {
    console.log(name, 'failed', error.message);
  }
  if (p.errors.length) console.log(name, 'errors', p.errors.slice(0, 5));
  p.close();
}
process.exit(0);
