// 生圖迴圈（取代 chatgpt-worker.js）：在 https://chatgpt.com/robots.txt 這種同網域、沒有 CSP 的頁面執行。
// 頁面裡放 N 個 ChatGPT 的 iframe，每個 iframe 一個 worker：每則工作都把 iframe 重新載入（全新的頁面，
// 不會像在 ChatGPT 頁面裡開新對話那樣，畫面停在上一個對話、拿到上一張圖）→ 上傳圖 → 填提示詞（確認輸入框只有這段字）
// → 送出 → 等圖 → 存回 IndexedDB lcct2 的 results。工作的領取、重試規則和 chatgpt-worker.js 一樣。
//   window.lcctFrames(2)       開 2 個 worker；window.__lcctW 看每個的狀態；window.__lcctStop = true 做完手上的就停
(() => {
  const DB_NAME = 'lcct2';
  // 背景分頁的 setTimeout 五分鐘後會被壓到一分鐘才醒一次，等待都會變成一分鐘；Web Worker 裡的計時器不受影響，用它來等
  const timer = new Worker(URL.createObjectURL(new Blob(['onmessage = e => setTimeout(() => postMessage(e.data.id), e.data.ms)'], { type: 'text/javascript' })));
  const waiting = new Map(); let nextId = 0;
  timer.onmessage = e => { const r = waiting.get(e.data); waiting.delete(e.data); if (r) r(); };
  const sleep = ms => new Promise(r => { const id = nextId++; waiting.set(id, r); timer.postMessage({ id, ms }); });
  const until = async (fn, ms, step = 1000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { let v; try { v = fn(); } catch (e) { v = null; } if (v) return v; await sleep(step); } return null; };
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const openDb = () => new Promise((res, rej) => { const r = indexedDB.open(DB_NAME, 1); r.onupgradeneeded = () => { for (const s of ['jobs', 'images', 'claims', 'results', 'exported']) r.result.createObjectStore(s); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function claim(db, name) {
    const tx = db.transaction(['jobs', 'images', 'claims', 'results', 'exported'], 'readwrite');
    const st = n => tx.objectStore(n);
    const [jobs, ckeys, cvals, results, exported, imageKeys] = await Promise.all([req(st('jobs').getAll()), req(st('claims').getAllKeys()), req(st('claims').getAll()), req(st('results').getAllKeys()), req(st('exported').getAllKeys()), req(st('images').getAllKeys())]);
    const claims = Object.fromEntries(ckeys.map((k, i) => [k, cvals[i]]));
    const now = Date.now(), have = new Set(imageKeys), res = new Set(results), exp = new Set(exported);
    jobs.sort((a, b) => a.id < b.id ? -1 : 1);
    const job = jobs.find(j => !res.has(j.id) && !exp.has(j.id) && (j.tries || 0) < 3 && (!claims[j.id] || now - claims[j.id].t > 900000) && j.images.every(i => have.has(i)));
    if (!job) { const left = jobs.filter(j => !res.has(j.id) && !exp.has(j.id) && (j.tries || 0) < 3).length; tx.abort(); return { left }; }
    st('claims').put({ w: name, t: now }, job.id);
    job.tries = (job.tries || 0) + 1;
    st('jobs').put(job, job.id);
    await new Promise(r => { tx.oncomplete = r; });
    const blobs = [];
    for (const k of job.images) blobs.push(await req(db.transaction('images').objectStore('images').get(k)));
    return { job, blobs };
  }
  const put = (db, store, key, value) => new Promise(r => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(value, key); tx.oncomplete = r; });
  const del = (db, store, key) => new Promise(r => { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(key); tx.oncomplete = r; });

  async function run(frame, job, blobs, W) {
    // 全新載入 ChatGPT 首頁
    frame.src = 'https://chatgpt.com/?lcct=' + Date.now();
    await sleep(3000);
    const doc = () => frame.contentDocument;
    const composer = () => doc().querySelector('#prompt-textarea, [contenteditable=true]');
    const form = () => (composer() && composer().closest('form')) || doc();
    const fileInput = () => { const ins = [...form().querySelectorAll('input[type=file]')]; return ins.find(i => i.accept === 'image/*') || ins.find(i => (i.accept || '').includes('image')) || ins[0]; };
    const attachments = () => form().querySelectorAll('button[aria-label^="移除"]').length;
    if (!await until(() => doc().readyState === 'complete' && frame.contentWindow.location.pathname === '/' && composer() && fileInput(), 40000)) throw new Error('ChatGPT 載不起來');
    await sleep(1500);
    const win = frame.contentWindow;
    const dt = new win.DataTransfer();
    blobs.forEach((b, i) => dt.items.add(new win.File([b], job.id.replace(/\.png$/, '') + '_' + i + '.png', { type: 'image/png' })));
    const input = fileInput(); input.files = dt.files; input.dispatchEvent(new win.Event('change', { bubbles: true }));
    if (!await until(() => attachments() >= blobs.length, 40000)) throw new Error('上傳失敗 att=' + attachments());
    await sleep(2000);
    const ed = composer(); ed.focus(); doc().execCommand('selectAll'); doc().execCommand('insertText', false, job.p);
    await sleep(800);
    if (ed.innerText.trim() !== job.p) throw new Error('輸入框的字不對');
    const send = await until(() => { const b = form().querySelector('button[aria-label="傳送"], [data-testid=send-button]'); return b && !b.disabled && b; }, 30000);
    if (!send) throw new Error('沒有傳送鈕');
    send.click();
    job.sent = true;
    W.state = '等圖 ' + job.id;
    if (!await until(() => win.location.pathname.startsWith('/c/'), 60000)) throw new Error('沒送出');
    const t0 = Date.now();
    while (Date.now() - t0 < 540000) {
      await sleep(5000);
      const text = (doc().querySelector('main') || doc().body).innerText;
      const at = text.lastIndexOf(job.p.slice(0, 40));
      const tail = at < 0 ? '' : text.slice(at + 40);
      if (/內容政策|違反|無法協助|無法生成/.test(tail)) throw new Error('被擋：' + tail.slice(0, 40));
      if (/圖像生成失敗|生成失敗/.test(tail)) throw new Error('生成失敗');
      const imgs = [...doc().querySelectorAll('main img')].filter(i => i.naturalWidth > 500 && (i.alt || '').startsWith('產生的圖片'));
      const busy = /\d+%|正在|勾勒|建立圖像|載入圖像/.test(tail) || doc().querySelector('[data-testid=stop-button]');
      if (imgs.length && !busy) {
        await sleep(2500);
        const img = [...doc().querySelectorAll('main img')].filter(i => i.naturalWidth > 500 && (i.alt || '').startsWith('產生的圖片'))[0];
        const blob = await (await win.fetch(img.src)).blob();
        if (blob.size < 50000) throw new Error('圖太小 ' + blob.size);
        return blob;
      }
    }
    throw new Error('等太久');
  }

  async function worker(k, db) {
    const W = window.__lcctW[k] = { name: 'f' + k + Math.random().toString(36).slice(2, 5), state: 'start', done: 0, setupFails: 0, log: [] };
    const log = s => { W.log.push(new Date().toTimeString().slice(0, 8) + ' ' + s); if (W.log.length > 30) W.log.shift(); };
    const frame = document.createElement('iframe');
    frame.style.cssText = 'width:900px;height:900px;border:1px solid #888;margin:4px';
    document.body.append(frame);
    await sleep(k * 25000);                              // 錯開，不要同時送出
    while (!window.__lcctStop) {
      let c;
      try { c = await claim(db, W.name); } catch (e) { log('領工作出錯 ' + e.message); await sleep(15000); continue; }
      if (!c.job) { W.state = '等工作（剩 ' + c.left + '）'; await sleep(30000); continue; }
      W.job = c.job.id; W.state = '做 ' + c.job.id + '（第 ' + c.job.tries + ' 次）';
      try {
        const blob = await run(frame, c.job, c.blobs, W);
        await put(db, 'results', c.job.id, { blob, w: W.name, t: Date.now() });
        W.done++; W.setupFails = 0; log('完成 ' + c.job.id + ' ' + blob.size);
      } catch (e) {
        log('失敗 ' + c.job.id + ' ' + e.message);
        if (c.job.sent && c.job.tries >= 3) await put(db, 'results', c.job.id, { error: e.message, w: W.name });
        else {
          await del(db, 'claims', c.job.id);
          if (!c.job.sent) { const { sent, ...j } = c.job; j.tries--; await put(db, 'jobs', j.id, j); }
        }
        if (!c.job.sent && ++W.setupFails >= 5) { W.state = '一直準備不好，停了'; break; }
        await sleep(15000);
      }
      await sleep(15000 + Math.random() * 15000);
    }
    W.state = W.state.startsWith('一直') ? W.state : '停了';
    frame.src = 'about:blank';
  }

  window.lcctFrames = async n => {
    window.__lcctW = window.__lcctW || {}; window.__lcctStop = false;
    const db = await openDb();
    for (let k = 0; k < n; k++) worker(k, db);
    return 'started ' + n;
  };
})();
'frame worker ready';
