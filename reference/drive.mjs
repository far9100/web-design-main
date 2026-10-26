// 用真實時間操作網頁，照一份步驟表一步一步做，方便把畫面停在某個狀態截圖比對：
//   node --experimental-websocket reference/drive.mjs 網址 步驟.json
// 步驟.json 是一個陣列，每一步是下面其中一種：
//   { "wait": 毫秒 }                                  停一下
//   { "until": "JS 運算式", "timeout": 毫秒 }         等到運算式為真（預設最多等 30 秒）
//   { "eval": "JS 程式" }                             在網頁裡執行（印出回傳值）
//   { "click": "CSS 選擇器" }                         在那個元素的中心點一下（真的滑鼠事件，會觸發 :hover、:active）
//   { "move": "CSS 選擇器" } 或 { "move": [x, y] }    把滑鼠移到那裡（舞台座標）
//   { "drag": [[x1, y1], [x2, y2]], "ms": 毫秒, "hold": 毫秒 }
//                                                     在第一點按下去、先按住 hold 毫秒（預設 0）、用 ms 毫秒（預設 300）
//                                                     拖到第二點放開（拖曳、長按都用這個）；寫 "release": false 就不放開，
//                                                     之後用 { "up": [x, y] } 放開（中間可以截圖）
//   { "key": "Escape" }                               按一個鍵
//   { "shot": "輸出.png" }                            截圖（1920×1080）
//   { "record": "輸出前綴", "ms": 毫秒, "every": 毫秒 }   連續錄影 ms 毫秒（960×540），每隔 every 毫秒
//                                                     （預設 200）存一張「輸出前綴-秒數.jpg」，秒數從開始錄算起；
//                                                     錄的時候網頁照常往下演（不會等），可以和影片的影格對照
// 網頁的 console 訊息和錯誤都會印出來
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const [, , target, planFile] = process.argv;
const [path, query] = target.split('?');
const url = /^(https?|file):/.test(target) ? target : pathToFileURL(resolve(path)).href + (query ? `?${query}` : '');
const plan = JSON.parse(readFileSync(planFile, 'utf8'));
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1920,1080', '--allow-file-access-from-files', `--remote-debugging-port=${port}`,
  `--user-data-dir=${resolve(tmpdir(), 'tcg-drive-' + port)}`, 'about:blank',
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
const send = (method, params = {}) => new Promise(r => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const t0 = Date.now();
const stamp = () => `(${((Date.now() - t0) / 1000).toFixed(1)}s)`;
let recording = null;                 // 錄影中：{ frames: [{ t, data }] }
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.method === 'Page.screencastFrame') {
    send('Page.screencastFrameAck', { sessionId: msg.params.sessionId });
    if (recording) recording.frames.push({ t: msg.params.metadata.timestamp * 1000, data: msg.params.data });
  }
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg.result || msg.error); waiting.delete(msg.id); }
  if (msg.method === 'Runtime.consoleAPICalled') console.log(stamp(), msg.params.args.map(a => a.value ?? a.description).join(' '));
  if (msg.method === 'Runtime.exceptionThrown') console.log(stamp(), '例外：', msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(800);

const evaluate = async expression => {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) console.log(stamp(), '執行失敗：', result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  return result.result?.value;
};
const centerOf = async selector => evaluate(`(() => { const n = document.querySelector(${JSON.stringify(selector)}); if (!n) return null;
  const b = n.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; })()`);
const mouse = async (type, [x, y], buttons) => send('Input.dispatchMouseEvent',
  { type, x, y, button: 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...(buttons === undefined ? {} : { buttons }) });

for (const step of plan) {
  if (step.wait) await sleep(step.wait);
  if (step.until) {
    const limit = Date.now() + (step.timeout || 30000);
    while (!(await evaluate(step.until))) {
      if (Date.now() > limit) { console.log(stamp(), '等不到：', step.until); break; }
      await sleep(60);
    }
  }
  if (step.eval) {
    const value = await evaluate(step.eval);
    if (value !== undefined) console.log(stamp(), '→', typeof value === 'string' ? value : JSON.stringify(value));
  }
  if (step.move) {
    const point = Array.isArray(step.move) ? step.move : await centerOf(step.move);
    if (point) await mouse('mouseMoved', point); else console.log(stamp(), '找不到：', step.move);
  }
  if (step.click) {
    const point = await centerOf(step.click);
    if (!point) { console.log(stamp(), '找不到：', step.click); continue; }
    await mouse('mouseMoved', point);
    await mouse('mousePressed', point);
    await sleep(40);
    await mouse('mouseReleased', point);
  }
  if (step.drag) {
    const [[x1, y1], [x2, y2]] = step.drag;
    const ms = step.ms ?? 300;
    const steps = Math.max(1, Math.round(ms / 16));
    await mouse('mouseMoved', [x1, y1]);
    await mouse('mousePressed', [x1, y1], 1);
    if (step.hold) await sleep(step.hold);
    for (let i = 1; i <= steps; i++) {
      await mouse('mouseMoved', [x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps], 1);
      await sleep(ms / steps);
    }
    if (step.release !== false) await mouse('mouseReleased', [x2, y2], 0);
  }
  if (step.up) await mouse('mouseReleased', step.up, 0);
  if (step.key) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: step.key, code: step.key, windowsVirtualKeyCode: step.key === 'Escape' ? 27 : 0 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: step.key, code: step.key, windowsVirtualKeyCode: step.key === 'Escape' ? 27 : 0 });
  }
  if (step.shot) {
    mkdirSync(dirname(resolve(step.shot)), { recursive: true });
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    writeFileSync(step.shot, Buffer.from(data, 'base64'));
  }
  if (step.record) {
    mkdirSync(dirname(resolve(step.record)), { recursive: true });
    recording = { frames: [] };
    const start = Date.now();
    await send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 960, maxHeight: 540, everyNthFrame: 1 });
    await sleep(step.ms || 2000);
    await send('Page.stopScreencast');
    const frames = recording.frames;
    recording = null;
    const every = step.every || 200;
    const first = frames.length ? frames[0].t : start;
    let saved = 0;
    for (let t = 0; t <= (step.ms || 2000); t += every) {
      // 每個時間點取「那個時間之前最後一張」：畫面沒變的時候瀏覽器不會送新的影格
      let pick = null;
      for (const frame of frames) if (frame.t - first <= t + 1) pick = frame;
      if (!pick) continue;
      writeFileSync(`${step.record}-${(t / 1000).toFixed(1)}.jpg`, Buffer.from(pick.data, 'base64'));
      saved += 1;
    }
    console.log(stamp(), `錄了 ${frames.length} 張，存了 ${saved} 張`);
  }
}
ws.close();
chrome.kill();
process.exit(0);
