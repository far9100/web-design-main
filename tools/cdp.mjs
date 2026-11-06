// 用真實時間跑網頁（無頭 Chrome 的虛擬時間不會推進動畫，所以改用 DevTools Protocol 直接連），
// 印出 console 訊息，並在指定的時間點截圖：
//   node --experimental-websocket tools/cdp.mjs 網址 總秒數 輸出前綴 [截圖秒數,秒數…]
// 例如：node --experimental-websocket tools/cdp.mjs 'index.html?profile=full&phase=vs' 60 out/run 10,20,30
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , target, seconds = '30', prefix = 'shot', times = ''] = process.argv;
const url = /^(https?|file):/.test(target) ? target : pathToFileURL(resolve(target.split('?')[0])).href + (target.includes('?') ? '?' + target.split('?')[1] : '');
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1920,1080', '--allow-file-access-from-files', `--remote-debugging-port=${port}`,
  `--user-data-dir=${resolve(dirname(prefix), '.chrome-profile-' + port)}`, 'about:blank',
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
ws.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg.result || msg.error); waiting.delete(msg.id); }
  if (msg.method === 'Runtime.consoleAPICalled') console.log(`(${((Date.now() - t0) / 1000).toFixed(1)}s)`, msg.params.args.map(a => a.value ?? a.description).join(' '));
  if (msg.method === 'Runtime.exceptionThrown') console.log('例外：', msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });

mkdirSync(dirname(resolve(prefix)), { recursive: true });
const shots = times ? times.split(',').map(Number).sort((a, b) => a - b) : [];
for (const t of shots) {
  await sleep(Math.max(0, t * 1000 - (Date.now() - t0)));
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(`${prefix}-${t}.png`, Buffer.from(data, 'base64'));
}
await sleep(Math.max(0, Number(seconds) * 1000 - (Date.now() - t0)));
ws.close();
chrome.kill();
process.exit(0);
