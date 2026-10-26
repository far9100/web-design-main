"""ChatGPT 生圖工作的打包／解包（配 reference/chatgpt-bridge.js、reference/chatgpt-worker.js）。
ChatGPT 的網頁不能連本機（CSP、區域網路權限），所以工作和圖都放進瀏覽器裡 chatgpt.com 的 IndexedDB：

  python reference/chatgpt-bundle.py pack 輸出資料夾 工作.json [工作.json …]
      → 輸出資料夾/jobs.json（{id, p, images: [檔名]}）和要上傳的圖（同一張圖只放一份，檔名是它的路徑雜湊）
        用 bridge 頁面的檔案欄位把整個資料夾的檔案上傳進去（每次上傳合計 10MB 以內，分幾次傳）
  python reference/chatgpt-bundle.py unpack 結果.tar 工作.json [工作.json …]
      → bridge 匯出的 tar：<id>.png 是生好的圖，搬到 images/cards/<card>/src/<file>（舊的改名 _old）；
        <id>.err 是失敗原因，印出來
工作 JSON 是 reference/card-layer-jobs.py 產生的；id 用下載檔名（d），每則都不一樣。
"""
import hashlib
import json
import os
import shutil
import sys
import tarfile

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')


def load_jobs(paths):
    out = []
    for p in paths:
        out += json.load(open(p, encoding='utf8'))
    return out


def pack(dest, paths):
    os.makedirs(dest, exist_ok=True)
    for f in os.listdir(dest):
        os.remove(os.path.join(dest, f))
    jobs, names = [], {}
    for j in load_jobs(paths):
        imgs = []
        for src in j['images']:
            src = os.path.normpath(src)
            if src not in names:
                names[src] = hashlib.md5(src.encode()).hexdigest()[:12] + '.png'
                shutil.copy(src, os.path.join(dest, names[src]))
            imgs.append(names[src])
        jobs.append({'id': j['d'], 'p': j['p'], 'images': imgs})
    json.dump(jobs, open(os.path.join(dest, 'jobs.json'), 'w', encoding='utf8'), ensure_ascii=False)
    # 分組：每組合計 6MB 以內（file_upload 一次上限 10MB，傳輸時會變大），jobs.json 放第一組
    files = ['jobs.json'] + sorted(set(names.values()))
    groups, cur, size = [], [], 0
    for f in files:
        s = os.path.getsize(os.path.join(dest, f))
        if cur and size + s > 6e6:
            groups.append(cur)
            cur, size = [], 0
        cur.append(os.path.abspath(os.path.join(dest, f)))
        size += s
    groups.append(cur)
    json.dump(groups, open(os.path.join(dest, 'groups.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(f'{len(jobs)} 則工作、{len(names)} 張圖 → {dest}（分 {len(groups)} 次上傳，清單在 groups.json）')


def unpack(tar, paths):
    jobs = {j['d']: j for j in load_jobs(paths)}
    ok, bad = 0, []
    # 收過的圖的雜湊：同一張圖出現第二次 = worker 拿到別的對話的圖（舊版 worker 的錯），不收，當成失敗
    hpath = os.path.join(ROOT, 'reference', '.hashes.json')
    hashes = json.load(open(hpath, encoding='utf8')) if os.path.exists(hpath) else {}
    with tarfile.open(tar) as t:
        for m in t.getmembers():
            stem, ext = os.path.splitext(m.name)
            jid = stem + '.png'                       # 工作 id 是下載檔名（…png），tar 裡失敗的是 .err
            if jid not in jobs:
                print('  不認得', m.name)
                continue
            data = t.extractfile(m).read()
            if ext == '.err':
                bad.append(f"{jid}：{data.decode('utf8', 'replace')}")
                continue
            h = hashlib.md5(data).hexdigest()
            if hashes.get(h, jid) != jid:
                bad.append(f'{jid}：和 {hashes[h]} 是同一張圖，不收')
                continue
            hashes[h] = jid
            j = jobs[jid]
            dst = os.path.join(CARDS, j['card'], 'src', j['file'])
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if os.path.exists(dst):
                os.replace(dst, dst[:-4] + '_old.png')
            open(dst, 'wb').write(data)
            ok += 1
    json.dump(hashes, open(hpath, 'w', encoding='utf8'), ensure_ascii=False)
    print(f'收到 {ok} 張')
    for b in bad:
        print('  失敗', b)


if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'pack':
        pack(sys.argv[2], sys.argv[3:])
    else:
        unpack(sys.argv[2], sys.argv[3:])
