"""ChatGPT 生圖工作的本機伺服器：瀏覽器裡的 ChatGPT 分頁（跑 reference/chatgpt-worker.js）來這裡領工作、拿要上傳的圖、
把生好的圖送回來，伺服器直接存進那張卡的 src/。這樣不用一張一張下載（Chrome 同一分頁只能自動下載一次）。

  python reference/chatgpt-job-server.py 工作.json [工作.json …]   （工作 JSON 是 card-layer-jobs.py 產生的）

  GET  /next?w=分頁名      領一則工作 → {id, p, images: [網址], name}；沒有了回 {done: true}
  GET  /img?id=&i=         第 i 張要上傳的圖
  POST /result?id=         生好的圖（PNG 內容）→ images/cards/<card>/src/<file>（舊的改名 _old 留著）
  POST /fail?id=&why=      這則失敗（被擋、生成失敗），之後再試，最多 3 次
  GET  /status             進度
  GET  /add?file=工作.json  再加一份工作
進度存在 reference/.job-state.json（已完成的不會再發）。只聽 127.0.0.1；回應帶 CORS 和 Private-Network 標頭，
https://chatgpt.com 的分頁才能連進來。
"""
import json
import os
import sys
import threading
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CARDS = os.path.join(ROOT, 'images', 'cards')
STATE = os.path.join(ROOT, 'reference', '.job-state.json')
PORT = 8799
LEASE = 600                                           # 領走 10 分鐘沒回報就當作沒做，再發給別人
lock = threading.Lock()
jobs = {}                                             # id → job
state = json.load(open(STATE, encoding='utf8')) if os.path.exists(STATE) else {'done': {}, 'fails': {}}
leases = {}                                           # id → (worker, time)


def job_id(j):
    return j['card'] + '|' + j['layer'] + '|' + j['file']


def add(path):
    n = 0
    for j in json.load(open(path, encoding='utf8')):
        jid = job_id(j)
        if jid not in jobs:
            jobs[jid] = j
            n += 1
    return n


def save():
    json.dump(state, open(STATE, 'w', encoding='utf8'), ensure_ascii=False, indent=1)


def ready(j):
    """這則工作要上傳的圖都已經有了（例如 base.png 要等 expand 做完、build 過）"""
    return all(os.path.exists(p) for p in j['images'])


class H(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def head(self, code=200, ctype='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', '*')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()

    def send_json(self, obj):
        self.head()
        self.wfile.write(json.dumps(obj, ensure_ascii=False).encode())

    def do_OPTIONS(self):
        self.head(204)

    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        with lock:
            if u.path == '/next':
                now = time.time()
                for jid, j in jobs.items():
                    if jid in state['done'] or state['fails'].get(jid, 0) >= 3 or not ready(j):
                        continue
                    if jid in leases and now - leases[jid][1] < LEASE:
                        continue
                    leases[jid] = (q.get('w', '?'), now)
                    print(time.strftime('%H:%M:%S'), q.get('w', '?'), '領', jid, flush=True)
                    return self.send_json({'id': jid, 'p': j['p'], 'name': j['d'],
                                           'images': [f'http://127.0.0.1:{PORT}/img?id={urllib.parse.quote(jid)}&i={i}' for i in range(len(j['images']))]})
                waiting = sum(1 for jid in jobs if jid not in state['done'] and state['fails'].get(jid, 0) < 3)
                return self.send_json({'done': waiting == 0, 'wait': waiting})
            if u.path == '/img':
                j = jobs[q['id']]
                data = open(j['images'][int(q['i'])], 'rb').read()
                self.head(ctype='image/png')
                self.wfile.write(data)
                return
            if u.path == '/status':
                left = [jid for jid in jobs if jid not in state['done']]
                return self.send_json({'total': len(jobs), 'done': len(jobs) - len(left), 'leased': len(leases),
                                       'fails': {k: v for k, v in state['fails'].items() if k in jobs and k not in state['done']},
                                       'left': left[:40]})
            if u.path == '/add':
                return self.send_json({'added': add(q['file'])})
        self.head(404)

    def do_POST(self):
        u = urllib.parse.urlparse(self.path)
        q = dict(urllib.parse.parse_qsl(u.query))
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        with lock:
            jid = q.get('id')
            if jid not in jobs:
                return self.head(404)
            j = jobs[jid]
            if u.path == '/result':
                dst = os.path.join(CARDS, j['card'], 'src', j['file'])
                os.makedirs(os.path.dirname(dst), exist_ok=True)
                if os.path.exists(dst):
                    os.replace(dst, dst[:-4] + '_old.png')
                open(dst, 'wb').write(body)
                state['done'][jid] = time.strftime('%H:%M:%S')
                leases.pop(jid, None)
                save()
                print(time.strftime('%H:%M:%S'), '完成', jid, len(body), flush=True)
                return self.send_json({'ok': True})
            if u.path == '/fail':
                state['fails'][jid] = state['fails'].get(jid, 0) + 1
                leases.pop(jid, None)
                save()
                print(time.strftime('%H:%M:%S'), '失敗', jid, q.get('why', ''), flush=True)
                return self.send_json({'ok': True})
        self.head(404)


for path in sys.argv[1:]:
    print('加入', add(path), '則', path)
print(f'http://127.0.0.1:{PORT}  共 {len(jobs)} 則，已完成 {sum(1 for j in jobs if j in state["done"])} 則', flush=True)
ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
