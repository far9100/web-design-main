// 從錄影取幾個時間點的畫面（沒有 ffmpeg：用無頭 Chrome 播 <video>、跳到那一秒、截圖）
//   node --experimental-websocket reference/video-frames.mjs 錄影.mp4 輸出資料夾 秒數,秒數,… [寬x高]
// 輸出：輸出資料夾/v-秒數.png（1920×1080，錄影 2304×1440 等比縮放、上下留黑邊）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const [, , video, outDir, list, size = '1920x1080'] = process.argv;   // size 寫 2304x1440 是錄影原尺寸
const [W, H] = size.split('x').map(Number);
mkdirSync(outDir, { recursive: true });
const times = list.split(',').map(Number);
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
  '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required',
  `--window-size=${W},${H}`, '--allow-file-access-from-files', `--remote-debugging-port=${port}`,
  `--user-data-dir=${resolve(tmpdir(), 'tcg-frames-' + port)}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let info;
for (let i = 0; i < 50 && !info; i++) {
  await sleep(200);
  try { info = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {}
}
const ws = new WebSocket(info.webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let id = 0;
const waiting = new Map();
const send = (method, params = {}) => new Promise(r => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
ws.addEventListener('message', ({ data }) => { const m = JSON.parse(data); if (m.id && waiting.has(m.id)) { waiting.get(m.id)(m.result || m.error); waiting.delete(m.id); } });
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
const src = pathToFileURL(resolve(video)).href;
const html = `<style>html,body{margin:0;background:#000;overflow:hidden}video{width:${W}px;height:${H}px;object-fit:contain}</style><video muted preload="auto" src="${src}"></video>`;
const page = resolve(outDir, '_player.html');             // data: 網址讀不到本機檔案，所以寫一個暫時的網頁
writeFileSync(page, html);
await send('Page.navigate', { url: pathToFileURL(page).href });
const evaluate = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;
for (let i = 0; i < 100; i++) { await sleep(200); if (await evaluate('document.querySelector("video") && document.querySelector("video").readyState >= 1')) break; }
console.log('duration', await evaluate('document.querySelector("video").duration'), await evaluate('document.querySelector("video").error && document.querySelector("video").error.code'));
for (const t of times) {
  await evaluate(`new Promise(r => { const v = document.querySelector('video'); v.onseeked = () => requestAnimationFrame(() => requestAnimationFrame(r)); v.currentTime = ${t}; })`);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(resolve(outDir, `v-${t}.png`), Buffer.from(data, 'base64'));
  console.log('frame', t);
}
ws.close();
chrome.kill();
process.exit(0);
