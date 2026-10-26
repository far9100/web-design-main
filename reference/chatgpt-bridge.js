// https://chatgpt.com/robots.txt 這種沒有 CSP 的同網域頁面裡執行：放一個檔案欄位，把 reference/chatgpt-bundle.py pack 打包的
// jobs.json 和圖存進 IndexedDB（lcct2），給 ChatGPT 分頁裡的 chatgpt-worker.js 用；window.lcctExport() 把生好的結果打成一個 tar 下載
// （一個分頁只能自動下載一次，所以每次匯出都開新分頁）。window.lcctStatus() 看進度。
(() => {
  const DB_NAME = 'lcct2';   // 換過一次名字：舊的 lcct 裡有失聯分頁的舊 worker 還在讀
  const open = () => new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => { for (const s of ['jobs', 'images', 'claims', 'results', 'exported']) r.result.createObjectStore(s); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  const all = (db, store) => new Promise(res => {
    const out = {}; const c = db.transaction(store).objectStore(store).openCursor();
    c.onsuccess = () => { const cur = c.result; if (!cur) return res(out); out[cur.key] = cur.value; cur.continue(); };
  });
  const put = (db, store, entries) => new Promise(res => {
    const tx = db.transaction(store, 'readwrite'); const s = tx.objectStore(store);
    for (const [k, v] of entries) s.put(v, k);
    tx.oncomplete = res;
  });
  const del = (db, store, keys) => new Promise(res => {
    const tx = db.transaction(store, 'readwrite'); const s = tx.objectStore(store);
    for (const k of keys) s.delete(k);
    tx.oncomplete = res;
  });

  const input = document.createElement('input');
  input.type = 'file'; input.multiple = true; input.setAttribute('aria-label', 'lcct bundle files');
  input.onchange = async () => {
    const db = await open(); const entries = { jobs: [], images: [] };
    for (const f of input.files) {
      if (f.name === 'jobs.json') for (const j of JSON.parse(await f.text())) entries.jobs.push([j.id, j]);
      else if (f.name.endsWith('.png')) entries.images.push([f.name, f]);
    }
    await put(db, 'jobs', entries.jobs); await put(db, 'images', entries.images);
    document.title = `匯入 ${entries.jobs.length} 則、${entries.images.length} 張`;
  };
  document.body.prepend(input);

  window.lcctStatus = async () => {
    const db = await open();
    const [jobs, images, claims, results, exported] = await Promise.all(['jobs', 'images', 'claims', 'results', 'exported'].map(s => all(db, s)));
    const missing = Object.values(jobs).filter(j => j.images.some(i => !images[i])).map(j => j.id);
    const left = Object.keys(jobs).filter(id => !results[id] && !exported[id]);
    return { jobs: Object.keys(jobs).length, results: Object.keys(results).length, exported: Object.keys(exported).length,
             left: left.length, claimed: Object.keys(claims).filter(id => left.includes(id)).length, missingImages: missing.slice(0, 10),
             fails: Object.entries(results).filter(([, v]) => v.error).map(([k, v]) => k + '：' + v.error) };
  };

  // tar（ustar）：每個檔案 512 位元組的標頭 + 內容補到 512 的倍數，最後兩個空區塊
  function tarHeader(name, size) {
    const h = new Uint8Array(512); const enc = new TextEncoder();
    const w = (s, off, len) => h.set(enc.encode(s).slice(0, len), off);
    const nm = enc.encode(name); h.set(nm.slice(0, 100), 0);
    w('0000644\0', 100, 8); w('0000000\0', 108, 8); w('0000000\0', 116, 8);
    w(size.toString(8).padStart(11, '0') + '\0', 124, 12);
    w(Math.floor(Date.now() / 1000).toString(8).padStart(11, '0') + '\0', 136, 12);
    w('        ', 148, 8); h[156] = 48; w('ustar\0', 257, 6); w('00', 263, 2);
    let sum = 0; for (const b of h) sum += b;
    w(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
    return h;
  }

  window.lcctExport = async (alsoFails = true) => {
    const db = await open(); const results = await all(db, 'results'); const parts = []; const keys = [];
    for (const [id, v] of Object.entries(results)) {
      if (v.error && !alsoFails) continue;
      const data = v.blob ? new Uint8Array(await v.blob.arrayBuffer()) : new TextEncoder().encode(v.error);
      const name = id.replace(/\.png$/, '') + (v.blob ? '.png' : '.err');
      parts.push(tarHeader(name, data.length), data, new Uint8Array((512 - data.length % 512) % 512));
      keys.push(id);
    }
    parts.push(new Uint8Array(1024));
    const blob = new Blob(parts, { type: 'application/x-tar' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'lcct-results-' + Date.now() + '.tar'; document.body.append(a); a.click();
    // 匯出的標成 exported、從 results 拿掉；失敗的也拿掉（之後重新排工作再做）
    await put(db, 'exported', keys.filter(k => results[k].blob).map(k => [k, 1]));
    await del(db, 'results', keys); await del(db, 'claims', keys);
    return { exported: keys.length, file: a.download };
  };

  // 失敗的工作重新開放（拿掉 claims，下一輪 worker 會再領）
  window.lcctRetry = async ids => { const db = await open(); await del(db, 'claims', ids); return ids.length; };
  'bridge ready';
})();
