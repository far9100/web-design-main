(async () => {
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
    const r = indexedDB.open('lcct', 1);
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

  const composer = () => document.querySelector('#prompt-textarea, [contenteditable=true]');
  const fileInput = () => [...document.querySelectorAll('input[type=file]')].find(i => (i.accept || '').includes('image') && !i.hasAttribute('capture'))
    || document.querySelector('input[type=file]');
  const attachments = () => document.querySelectorAll('form button[aria-label^="移除"], button[aria-label^="移除"]').length;
  const lastAssistant = () => [...document.querySelectorAll('[data-message-author-role=assistant]')].pop();
  const resultImages = () => [...document.querySelectorAll('main img')]
    .filter(i => i.naturalWidth > 500 && !(i.alt || '').includes('附件') && !i.closest('[data-message-author-role=user]'));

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
    if (!await newChat()) throw new Error('開不了新對話');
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
    const send = await until(() => { const b = document.querySelector('button[aria-label="傳送"], [data-testid=send-button]'); return b && !b.disabled && b; }, 30000);
    if (!send) throw new Error('沒有傳送鈕');
    send.click();
    job.sent = true;
    if (!await until(() => location.pathname.startsWith('/c/') && !location.pathname.includes('local-chatgpt'), 40000)) throw new Error('沒送出');
    const t0 = Date.now();
    while (Date.now() - t0 < 480000) {
      await sleep(5000);
      const a = lastAssistant(); const text = a ? a.innerText : '';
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
    await sleep(4000 + Math.random() * 5000);
  }
  W.state = '停了'; W.stopped = true;
})();