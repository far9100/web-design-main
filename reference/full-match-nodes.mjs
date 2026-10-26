// 錄影對照的 8 個節點：每個節點開一次 index.html?profile=full&phase=action，正常速度（不加速）操作，
// 記下操作前後引擎的局面（state-before／after）、截圖、錄下這一段（screencast 影格），最後由
// reference/full-match-compare.py 和錄影的畫面拼成對照圖、做成動圖。
//   node --experimental-websocket reference/full-match-nodes.mjs [輸出資料夾，預設 docs/full-match-compare/raw] [只跑哪幾個，例如 n1,n5]
// 有些節點要先「注入」局面（例如把對方出戰角色的生命值改成 1），注入的內容寫在每個節點的 setup，
// 對照文件會標出「情境注入」，和 reference/full-match-ui.mjs 的整局自然對打分開。
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { openChrome, sleep } from './cdp-lib.mjs';

const [, , outArg = 'docs/full-match-compare/raw', only = ''] = process.argv;
const out = resolve(outArg);
mkdirSync(out, { recursive: true });
const url = pathToFileURL(resolve('index.html')).href + '?profile=full&phase=action&seed=20261025';

/* 網頁裡的小工具：同步畫面、摘要局面、點擊、等待 */
const HELPERS = `(() => {
  const $ = s => tcgRoot.querySelector(s);
  window.H = {
    $, sleep: ms => new Promise(r => setTimeout(r, ms)),
    on: s => { const el = $(s); return Boolean(el && !el.classList.contains('is-off')); },
    click(el) { if (typeof el === 'string') el = $(el); el.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 })); el.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 })); },
    sync() { BATTLE.view = viewOf(BATTLE.g); syncFields(); syncHand(); renderSkills(); markPlayable(); renderRail(); },
    ctx(who, idx) { const p = BATTLE.g.players[who]; return new Ctx(BATTLE.g, p, idx == null ? null : p.chars[idx], null, idx == null ? null : { scope: p.chars[idx].path }); },
    state() {
      const g = BATTLE.g;
      const ent = e => e.name + (e.usage != null ? '×' + e.usage : '') + (e.duration != null ? '（' + e.duration + '回合）' : '');
      return {
        round: g.round, phase: g.phase, turn: g.turn, winner: g.winner, pending: g.pending.map(p => p.kind + p.who),
        players: g.players.map(p => ({
          active: p.active, dice: p.dice.length, hand: p.hand.map(c => (TCG.cards[c.id] ? TCG.cards[c.id].name : CARD_RULES[c.id].name) + (c.reduce ? '↓' + c.reduce : '')),
          chars: p.chars.map(c => ({ name: c.name, hp: c.hp, energy: c.energy, alive: c.alive, aura: c.aura.join(''), statuses: [...c.statuses, ...c.equips].map(ent) })),
          combat: p.combat.filter(e => !e.def.hidden).map(ent), summons: p.summons.map(ent), supports: p.supports.map(ent),
        })),
        stats: g.stats,
      };
    },
    async idle(timeout = 20000) {                    // 等到又輪到我方（或分出勝負）、畫面播完
      const t0 = performance.now();
      while (performance.now() - t0 < timeout) {
        if (BATTLE.g.winner != null) return true;
        if (BATTLE.input && !BATTLE.draft) return true;
        await H.sleep(100);
      }
      return false;
    },
  };
  /* 我方每次 act 之後立刻記下局面（不等畫面、也不等對方回應）：「操作後」的引擎狀態用這個 */
  const realAct = act;
  window.act = act = function (g, who, action) {
    const ok = realAct(g, who, action);
    if (g !== BATTLE.g) return ok;                  // 預覽（previewAction）在複製的局面上也呼叫 act，不算
    if (who === 0 && ok && !H.afterMine && action.type !== 'pick') H.afterMine = H.state();
    if (who === 0 && ok && action.type === 'pick') H.afterPick = H.state();
    return ok;
  };
  return 'ok';
})()`;

/* 每個節點：video 錄影的秒數；setup 注入（字串，網頁裡執行）；act 操作（Node 這邊，可以在中間截圖） */
const NODES = [
  { id: 'n1', title: '切換角色：確認與支付', video: 87.5,
    setup: '',
    async act(p, snap) {
      await p.eval(`H.click(tcgRoot.querySelector('.field--own .card[data-idx="1"]')); H.click('.switch-btn'); 1`);
      await sleep(500); await snap('before');
      await p.eval(`H.click('.draft__go'); 1`);
    } },
  { id: 'n2', title: '技能確認：選骰與傷害預覽（菈烏瑪 聖言述詠・終宵永眠）', video: 266,
    setup: `const g = BATTLE.g; g.players[0].active = 2; g.players[1].active = 2; g.players[0].dice = [6,5,5,4,3,2,1,1]; H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.skills .skill[data-skill="1"]'); 1`);
      await sleep(600); await snap('before');
      await p.eval(`H.click('.draft__go'); 1`);
    } },
  { id: 'n3', title: '綻放祝福：結算中挑選卡牌（暫停→詳情→確定）', video: 148,
    setup: `const g = BATTLE.g; const c = H.ctx(0, 1); addEntity(g, g.players[0], CARD_RULES['bloom-blessing'].entity, null, { kind: 'support' }); g.players[0].active = 1; g.players[1].chars[0].aura = ['dendro']; takeEvents(g); H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.skills .skill[data-skill="1"]'); 1`);
      await sleep(400);
      await p.eval(`H.click('.draft__go'); 1`);
      await p.until(`H.on('.pick-screen')`, 15000);
      await sleep(500);
      await p.eval(`H.click(tcgRoot.querySelectorAll('.pick-screen__cards .card')[1]); 1`);
      await sleep(400); await snap('before');
      await p.eval(`H.click('.pick-screen__ok'); 1`);
    } },
  { id: 'n4', title: '元素調和：只捨棄手牌，骰子不變', video: 318,
    setup: '',
    async act(p, snap) {
      await p.eval(`(() => { const a = legalActions(BATTLE.g, 0).find(x => x.type === 'tune'); H.click([...tcgRoot.querySelector('.hand').children].find(x => Number(x.dataset.uid) === a.uid)); return 1; })()`);
      await sleep(300);
      await p.eval(`if (BATTLE.draft && BATTLE.draft.action.type !== 'tune') H.click('.draft__tune'); 1`);
      await sleep(500); await snap('before');
      await p.eval(`H.click('.draft__go'); 1`);
    } },
  { id: 'n5', title: '結束階段：多段傷害與治療依序結算（中途挑選時暫停）', video: 238, video2: 148,
    after: "BATTLE.g.round >= 2", afterFrom: 'screen',                 // 回合結束一閃而過（馬上進入下一回合擲骰），所以等到第 2 回合開始
    setup: `const g = BATTLE.g; const me = H.ctx(0, 0); me.summon('沙龍成員'); H.ctx(0, 2).addCombat('霜林聖域'); me.addCombat('普世歡騰');
      H.ctx(1, 0).addCombat('貓貓協同支援機器人'); g.players[1].chars[0].hp = 7; g.players[0].chars[2].hp = 6; takeEvents(g); H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.turn-btn'); 1`);
      await p.until(`BATTLE.g.phase === 'end'`, 20000);
      await sleep(2600); await snap('mid');
      /* 結束階段裡觸發月綻放 → 綻放祝福要挑選（和錄影 02:22 一樣暫停結算）：截一張，選第一張，按確定 */
      for (let k = 0; k < 600; k++) {
        if (await p.eval('BATTLE.g.round >= 2')) break;
        if (await p.eval(`H.on('.pick-screen') && !tcgRoot.querySelector('.pick-screen').classList.contains('is-dice-choice')`)) {
          await sleep(400);
          if (!(await p.eval(`window.__pickShot || false`))) { await p.eval('window.__pickShot = true'); await snap('paused'); }
          await p.eval(`H.click(tcgRoot.querySelector('.pick-screen__cards .card')); 1`);
          await sleep(200);
          await p.eval(`H.click('.pick-screen__ok'); 1`);
        }
        await sleep(100);
      }
    } },
  { id: 'n6', title: '擊倒：紅印、等待對方選擇出戰角色', video: 273.5,
    setup: `const g = BATTLE.g; g.players[1].chars[0].hp = 1; H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.skills .skill[data-skill="0"]'); 1`);
      await sleep(300);
      await p.eval(`H.click('.draft__go'); 1`);
      await p.until(`tcgRoot.querySelector('.wait-tip').classList.contains('is-on')`, 15000);
      await sleep(300); await snap('mid');
    } },
  { id: 'n7', title: '角色詳情：出戰狀態折疊區', video: 334,
    setup: `const g = BATTLE.g; const me = H.ctx(0, 0); me.addCombat('普世歡騰'); me.addCombat('狂歡值'); H.ctx(0, 2).addCombat('霜林聖域', { vars: { damage: 2 } });
      me.addCombat({ name: '另一側的霜月・生效中', kind: 'combat', text: '行動階段開始時：賦予我方隨機1張手牌費用降低。' }); takeEvents(g); H.sync();`,
    async act(p, snap) {
      await p.eval(`(() => { const card = tcgRoot.querySelector('.field--own .card[data-idx="0"]'); card.dispatchEvent(new MouseEvent('click', { bubbles: true })); return 1; })()`);
      await sleep(500);
      await p.eval(`(() => { const head = tcgRoot.querySelector('.status-list__head'); if (head) head.click(); return 1; })()`);
      await sleep(400); await snap('before');
      await p.eval(`closeDetail(); 1`);
    } },
  { id: 'n8', title: '勝利頁：挑戰目標、獎勵、退出', video: 418.3, video2: 420.4,
    setup: `const g = BATTLE.g; const foe = H.ctx(0, 0); for (const i of [1, 2]) foe.damage(99, 'piercing', g.players[1].chars[i]); g.players[1].chars[0].hp = 1; takeEvents(g); H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.skills .skill[data-skill="0"]'); 1`);
      await sleep(300);
      await p.eval(`H.click('.draft__go'); 1`);
      await p.until(`H.on('.victory')`, 20000);
      await sleep(1200); await snap('goals');
      await sleep(2200); await snap('rewards');
    } },
  /* ---------- 和錄影同一個局面的節點（前置條件逐項照錄影畫面設定；看不到的資料寫在 assume） ---------- */
  { id: 'm1', title: '同局面：菈烏瑪戰技 −4 擊倒伊涅芙 → 等待對方選人、對白（04:26–04:36）', video: 266, video2: 276, second: 'mid',
    assume: '錄影看得到：我方芙寧娜10／哥倫比婭8／菈烏瑪5（出戰）；對方雅珂達9／愛諾2／伊涅芙4（出戰、附著水）；我方出戰狀態 另一側的霜月・生效中、普世歡騰1、狂歡值1；對方 銀月之庭0、伊涅芙身上 1 個綠色狀態（判斷為涅朵奇卡的戰鬥計劃）。看不到：雙方手牌、牌庫；骰子用 8 顆數字骰。',
    setup: `const g = BATTLE.g, me = g.players[0], op = g.players[1];
      me.active = 2; op.active = 2;
      [10, 8, 5].forEach((hp, i) => { me.chars[i].hp = hp; }); [9, 2, 4].forEach((hp, i) => { op.chars[i].hp = hp; });
      op.chars[2].aura = ['hydro'];
      H.ctx(0, 0).addCombat('普世歡騰', { duration: 1 }); H.ctx(0, 0).addCombat('狂歡值', { usage: 1 });
      addEntity(g, me, { name: '另一側的霜月・生效中', kind: 'combat', text: '行動階段開始時：賦予我方隨機1張手牌費用降低。' }, null, { kind: 'combat' });
      addEntity(g, op, CARD_RULES['silvermoon-hall'].entity, null, { kind: 'support' });
      addEntity(g, op, { name: '戰鬥計劃', kind: 'status', usage: 1, text: '所附屬角色下次使用技能時少花費1個元素骰。' }, op.chars[2], { kind: 'status' });
      me.dice = [6, 6, 5, 5, 4, 3, 2, 1]; takeEvents(g); H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.skills .skill[data-skill="1"]'); 1`);
      await sleep(700); await snap('before');
      await p.eval(`H.click('.draft__go'); 1`);
      await p.until(`tcgRoot.querySelector('.wait-tip').classList.contains('is-on')`, 20000);
      await sleep(500); await snap('mid');
    } },
  { id: 'm2', title: '同局面：菈烏瑪元素爆發的確認畫面（05:34）', video: 334,
    assume: '錄影看得到：我方芙寧娜9／哥倫比婭7／菈烏瑪1（出戰、充能滿）；芙寧娜、哥倫比婭附著雷；對方只剩雅珂達7（出戰），裝著飾金之夢、暗巷的黠慧；我方出戰狀態 另一側的霜月・生效中、普世歡騰1、霜林聖域2、狂歡值1；對方 銀月之庭1。看不到：手牌、牌庫；骰子用 4 顆。',
    setup: `const g = BATTLE.g, me = g.players[0], op = g.players[1];
      me.active = 2; op.active = 0;
      [9, 7, 1].forEach((hp, i) => { me.chars[i].hp = hp; }); me.chars[2].energy = me.chars[2].maxEnergy;
      me.chars[0].aura = ['electro']; me.chars[1].aura = ['electro'];
      op.chars[0].hp = 7; for (const i of [1, 2]) { op.chars[i].hp = 0; op.chars[i].alive = false; }
      addEntity(g, me, { name: '另一側的霜月・生效中', kind: 'combat', text: '行動階段開始時：賦予我方隨機1張手牌費用降低。' }, null, { kind: 'combat' });
      H.ctx(0, 0).addCombat('普世歡騰', { duration: 1 }); H.ctx(0, 2).addCombat('霜林聖域', { usage: 2 }); H.ctx(0, 0).addCombat('狂歡值', { usage: 1 });
      addEntity(g, op, CARD_RULES['silvermoon-hall'].entity, null, { kind: 'support', usage: 1 });
      addEntity(g, op, CARD_RULES['gilded-dreams'].entity, op.chars[0], { kind: 'equip' }); addEntity(g, op, CARD_RULES['talent-jahoda'].entity, op.chars[0], { kind: 'equip' });
      me.dice = [6, 5, 4, 3]; takeEvents(g); H.sync();`,
    async act(p, snap) {
      await p.eval(`H.click('.skills .skill[data-skill="2"]'); 1`);
      await sleep(700); await snap('before');
      await p.eval(`H.click('.draft__go'); 1`);
    } },
];

const results = [];
for (const node of NODES) {
  if (only && !only.split(',').includes(node.id)) continue;
  const p = await openChrome();
  const result = { id: node.id, title: node.title, video: node.video, video2: node.video2 || null, second: node.second || null, assume: node.assume || null, injected: node.setup.trim() ? node.setup.trim() : null, shots: [], errors: [] };
  try {
    await p.goto(url);
    await p.until('typeof BATTLE !== "undefined" && BATTLE.input && S.phase === "action"', 60000);
    await sleep(800);
    await p.eval(HELPERS);
    if (node.setup.trim()) await p.eval(`(() => { ${node.setup} return 1; })()`);
    await sleep(400);
    result.before = await p.eval('H.state()');
    const snap = async name => { await p.shot(resolve(out, `${node.id}-${name}.png`)); result.shots.push(name); result[name + 'State'] = await p.eval('H.state()'); };
    await p.record();
    const t0 = Date.now();
    await node.act(p, snap);
    /* 「操作後」：我方這個行動演完的那一刻（對方還沒回應）；之後再錄到又輪到我方為止 */
    await sleep(150);
    await p.until(node.after || '!BATTLE.input && !BATTLE.playing || BATTLE.g.winner != null || (BATTLE.input && !BATTLE.draft)', 60000);
    await sleep(300);
    await p.shot(resolve(out, `${node.id}-after.png`));
    result.shots.push('after');
    // 一般節點：我方行動（含之後的挑選）結算完的那一刻；n5 這種「宣布結束後整個結束階段」的，用畫面演完時的局面
    result.after = await p.eval(node.afterFrom === 'screen' ? 'H.state()' : 'H.afterPick || H.afterMine || H.state()');
    result.afterScreen = await p.eval('H.state()');
    if (!node.after) await p.eval('H.idle(25000)');
    await sleep(800);
    result.seconds = (Date.now() - t0) / 1000;
    result.frames = await p.stop(resolve(out, `${node.id}-rec`));
    result.end = await p.eval('H.state()');
  } catch (error) {
    result.failed = String(error && error.message || error);
    try { await p.shot(resolve(out, `${node.id}-error.png`)); } catch {}
  }
  result.errors = p.errors.filter(e => !e.includes('骰子的亂數種子'));
  p.close();
  results.push(result);
  console.log(node.id, result.failed ? '失敗：' + result.failed : 'ok', result.shots.join(','), result.errors.length ? result.errors.slice(0, 3) : '');
}
writeFileSync(resolve(out, 'nodes.json'), JSON.stringify(results, null, 2));
process.exit(results.some(r => r.failed) ? 1 : 0);
