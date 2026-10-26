// ChatGPT 分頁裡跑的生圖迴圈：在 https://chatgpt.com/ 的分頁執行一次，之後自己一直做：
// 從 IndexedDB（lcct2，chatgpt-bridge.js 匯入的）領一則工作 → 開新對話 → 上傳圖 → 填提示詞（確認輸入框裡只有這段字）→ 送出
// → 等圖生好 → 把圖存回 IndexedDB 的 results → 下一則。領工作用 IndexedDB 的交易，好幾個分頁一起跑也不會領到同一則；
// 每則最多試 3 次。沒有工作就每 30 秒看一次。狀態看 window.__lcct；window.__lcct.stop = true 讓它做完這則就停。
(async () => {
  const DB_NAME = 'lcct2';   // 換過一次名字：舊的 lcct 裡有失聯分頁的舊 worker 還在讀
  if (window.__lcct && !window.__lcct.stopped) return 'already running';
  const W = window.__lcct = { name: 'w' + Math.random().toString(36).slice(2, 6), state: 'start', done: 0, setupFails: 0, log: [] };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const log = s => { W.log.push(new Date().toTimeString().slice(0, 8) + ' ' + s); if (W.log.length > 30) W.log.shift(); };
  const until = async (fn, ms, step = 1000) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(step); }
    return null;
  };
  const db = await new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { for (const s of ['jobs', 'images', 'claims', 'results', 'exported']) r.result.createObjectStore(s); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  // 領工作：同一個交易裡找「沒結果、沒匯出、沒被領（或領了超過 12 分鐘）、試不到 3 次、圖都有」的第一則並標成自己的
  async function claim() {
    const tx = db.transaction(['jobs', 'images', 'claims', 'results', 'exported'], 'readwrite');
    const st = n => tx.objectStore(n);
    const [jobs, claims, results, exported, imageKeys] = await Promise.all([
      req(st('jobs').getAll()), req(st('claims').getAllKeys()).then(async ks => {
        const vs = await req(st('claims').getAll()); return Object.fromEntries(ks.map((k, i) => [k, vs[i]])); }),
      req(st('results').getAllKeys()), req(st('exported').getAllKeys()), req(st('images').getAllKeys())]);
    const now = Date.now(), have = new Set(imageKeys), res = new Set(results), exp = new Set(exported);
    jobs.sort((a, b) => a.id < b.id ? -1 : 1);
    const job = jobs.find(j => !res.has(j.id) && !exp.has(j.id) && (j.tries || 0) < 3
      && (!claims[j.id] || now - claims[j.id].t > 720000) && j.images.every(i => have.has(i)));
    if (!job) { const left = jobs.filter(j => !res.has(j.id) && !exp.has(j.id) && (j.tries || 0) < 3).length; tx.abort(); return { left }; }
    st('claims').put({ w: W.name, t: now }, job.id);
    job.tries = (job.tries || 0) + 1;
    st('jobs').put(job, job.id);
    await new Promise(r => { tx.oncomplete = r; });
    const blobs = [];
    for (const k of job.images) blobs.push(await req(db.transaction('images').objectStore('images').get(k)));
    return { job, blobs };
  }
  const saveResult = (id, value) => new Promise(r => {
    const tx = db.transaction('results', 'readwrite'); tx.objectStore('results').put(value, id); tx.oncomplete = r; });

  // 開新對話後頁面上會同時有舊的（藏起來的）和新的輸入框、檔案欄位：只用看得到的輸入框和它同一個表單裡的東西
  const composer = () => [...document.querySelectorAll('#prompt-textarea, [contenteditable=true]')].find(e => e.offsetParent) || null;
  const form = () => { const c = composer(); return (c && c.closest('form')) || document; };
  const fileInput = () => {
    const inputs = [...form().querySelectorAll('input[type=file]')];
    const pick = inputs.find(i => i.accept === 'image/*') || inputs.find(i => (i.accept || '').includes('image')) || inputs[0];
    return pick || [...document.querySelectorAll('input[type=file]')].filter(i => i.accept === 'image/*').pop() || null;
  };
  const attachments = () => form().querySelectorAll('button[aria-label^="移除"]').length;
  // 開新對話後，上一個對話的訊息和圖還藏在頁面裡：只看看得到的訊息，而且圖必須是這則工作開始之後才出現的
  // （之前拿到上一則的圖、存成這一則，卡圖就對錯了）
  const visible = e => e && e.offsetParent !== null && e.getClientRects().length > 0;
  // 生圖的回覆沒有 data-message-author-role，用圖的 alt（「產生的圖片 1」）和畫面上看得到的字判斷
  const pageText = () => { const m = document.querySelector('main'); return m ? m.innerText : ''; };   // innerText 不含藏起來的舊對話
  let seenSrc = new Set();
  const resultImages = () => [...document.querySelectorAll('main img')]
    .filter(i => visible(i) && i.naturalWidth > 500 && !seenSrc.has(i.src) && (i.alt || '').startsWith('產生的圖片'));

  // 開新對話：按看得到的「新對話」鈕（側欄收起來時也有一顆），網頁不會重新載入，腳本照常跑
  async function newChat() {
    if (location.pathname !== '/') {
      const btn = [...document.querySelectorAll('button[aria-label="新對話"], a[aria-label="新對話"], [data-testid=create-new-chat-button]')].find(e => e.offsetParent)
        || [...document.querySelectorAll('button, a')].find(e => e.offsetParent && (e.innerText || '').trim() === '新對話');
      if (!btn) return null;
      btn.click();
      await sleep(2500);
    }
    return until(() => location.pathname === '/' && composer() && fileInput() && attachments() === 0, 30000);
  }

  async function run(job, blobs) {
    seenSrc = new Set([...document.querySelectorAll('img')].map(i => i.src));
    if (!await newChat()) throw new Error('開不了新對話');
    for (const i of document.querySelectorAll('img')) seenSrc.add(i.src);
    const dt = new DataTransfer();
    blobs.forEach((b, i) => dt.items.add(new File([b], `${job.id.replace(/\.png$/, '')}_${i}.png`, { type: 'image/png' })));
    const input = fileInput();
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    if (!await until(() => attachments() >= blobs.length, 30000)) throw new Error('上傳失敗 att=' + attachments());
    await sleep(2000);
    const ed = composer();
    ed.focus(); document.execCommand('selectAll'); document.execCommand('insertText', false, job.p);
    await sleep(800);
    if (ed.innerText.trim() !== job.p) throw new Error('輸入框的字不對');
    const send = await until(() => { const b = [...form().querySelectorAll('button[aria-label="傳送"], [data-testid=send-button]')].find(e => e.offsetParent); return b && !b.disabled && b; }, 30000);
    if (!send) throw new Error('沒有傳送鈕');
    send.click();
    job.sent = true;
    // 送出後網址先是 /c/local-chatgpt:…（ChatGPT 還在建對話），忙的時候要等很久才換成正式的；已經送出了，所以等不到也照樣等圖
    if (!await until(() => location.pathname.startsWith('/c/'), 60000)) throw new Error('沒送出');
    await until(() => !location.pathname.includes('local-chatgpt'), 180000);
    const t0 = Date.now();
    while (Date.now() - t0 < 480000) {
      await sleep(5000);
      // 只看這則提示詞後面的字（ChatGPT 的回覆）；畫面上找不到這則提示詞 = 不是這個對話，先等
      const full = pageText(); const at = full.lastIndexOf(job.p.slice(0, 40));
      if (at < 0) continue;
      const text = full.slice(at + 40);
      if (/內容政策|違反|無法協助|無法生成/.test(text)) throw new Error('被擋：' + text.slice(0, 40));
      if (/圖像生成失敗|生成失敗/.test(text)) throw new Error('生成失敗');
      const imgs = resultImages();
      const busy = /\d+%|正在|勾勒|建立圖像|載入圖像/.test(text) || document.querySelector('[data-testid=stop-button]');
      if (imgs.length && !busy) {
        await sleep(2500);
        const blob = await (await fetch(resultImages()[0].src)).blob();
        if (blob.size < 50000) throw new Error('圖太小 ' + blob.size);
        return blob;
      }
    }
    throw new Error('等太久');
  }

  while (!W.stop) {
    let c;
    try { c = await claim(); } catch (e) { log('領工作出錯 ' + e.message); await sleep(15000); continue; }
    if (!c.job) { W.state = '等工作（剩 ' + c.left + '）'; await sleep(30000); continue; }
    W.job = c.job.id; W.state = '做 ' + c.job.id + '（第 ' + c.job.tries + ' 次）';
    try {
      const blob = await run(c.job, c.blobs);
      await saveResult(c.job.id, { blob, w: W.name, t: Date.now() });
      W.done++; W.setupFails = 0; log('完成 ' + c.job.id + ' ' + blob.size);
    } catch (e) {
      log('失敗 ' + c.job.id + ' ' + e.message);
      if (c.job.sent && c.job.tries >= 3) await saveResult(c.job.id, { error: e.message, w: W.name });
      else await new Promise(r => {
        // 還沒送出就失敗（開新對話、上傳出問題）不算一次，把次數退回去
        const tx = db.transaction(['claims', 'jobs'], 'readwrite');
        tx.objectStore('claims').delete(c.job.id);
        if (!c.job.sent) { const { sent, ...j } = c.job; j.tries--; tx.objectStore('jobs').put(j, j.id); }
        tx.oncomplete = r;
      });
      await sleep(c.job.sent ? 15000 : 30000);
      if (!c.job.sent && ++W.setupFails >= 5) { W.state = '一直開不了新對話，停了'; break; }
    }
    await sleep(20000 + Math.random() * 20000);          // 太密集送出 ChatGPT 會卡住（對話建不起來）
  }
  W.state = '停了'; W.stopped = true;
})();
'started';
