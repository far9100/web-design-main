// 無頭 Chrome 的小工具（reference/full-match-nodes.mjs 用）：開網頁、執行 JS、截圖、錄影（screencast 的影格）
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function openChrome({ width = 1920, height = 1080 } = {}) {
  const port = 9300 + Math.floor(Math.random() * 500);
  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--autoplay-policy=no-user-gesture-required',
    `--window-size=${width},${height}`, '--allow-file-access-from-files', `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(tmpdir(), 'tcg-cdp-' + port)}`, 'about:blank',
  ], { stdio: 'ignore' });
  let info;
  for (let i = 0; i < 50 && !info; i++) {
    await sleep(200);
    try { info = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {}
  }
  if (!info) { chrome.kill(); throw new Error('連不上 Chrome'); }
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0;
  const waiting = new Map();
  const errors = [];
  const frames = [];
  let recording = null;
  const send = (method, params = {}) => new Promise(r => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg.result || msg.error); waiting.delete(msg.id); }
    if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) errors.push(`[${msg.params.type}] ` + msg.params.args.map(a => a.value ?? a.description).join(' '));
    if (msg.method === 'Runtime.exceptionThrown') errors.push('[exception] ' + (msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text));
    if (msg.method === 'Page.screencastFrame') {
      send('Page.screencastFrameAck', { sessionId: msg.params.sessionId });
      if (recording) recording.push({ t: msg.params.metadata.timestamp, data: msg.params.data });
    }
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const page = {
    send, errors,
    async goto(url) { await send('Page.navigate', { url }); },
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result && r.result.value;
    },
    async until(expr, timeout = 30000) {
      const t0 = Date.now();
      while (Date.now() - t0 < timeout) { try { if (await page.eval(expr)) return true; } catch {} await sleep(100); }
      throw new Error('等不到：' + expr);
    },
    async shot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(file, Buffer.from(data, 'base64'));
    },
    /* 錄影：開始收 screencast 的影格（960 寬、JPEG），stop 時把影格寫成資料夾裡的 0001.jpg… 和 frames.json（每格的秒數） */
    async record() {
      recording = [];
      await send('Page.startScreencast', { format: 'jpeg', quality: 72, maxWidth: 960, maxHeight: 540, everyNthFrame: 1 });
    },
    async stop(dir) {
      await send('Page.stopScreencast');
      const list = recording || [];
      recording = null;
      mkdirSync(dir, { recursive: true });
      list.forEach((f, i) => writeFileSync(resolve(dir, String(i + 1).padStart(4, '0') + '.jpg'), Buffer.from(f.data, 'base64')));
      writeFileSync(resolve(dir, 'frames.json'), JSON.stringify(list.map(f => f.t)));
      return list.length;
    },
    close() { ws.close(); chrome.kill(); },
  };
  return page;
}
