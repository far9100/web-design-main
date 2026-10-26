"""角色牌拆層的進度整理（配 card-layer-jobs*.py、make-card-base.py、make-card-layers.py、chatgpt-bundle.py）。

  python reference/card-pipeline.py 檢查圖資料夾
      1. 有 src/expand_gen.png、還沒有 base.png（或 expand_gen 比較新）的卡 → make-card-base.py build
      2. 有 base.png 的卡，寫出還沒排過的拆層工作 → reference/.jobs-L-<時間>.json（之後用 chatgpt-bundle.py pack 上傳）
      3. layers.json 列的層和背景都到齊、還沒拆（或有新圖）的卡 → make-card-layers.py，檢查圖存到檢查圖資料夾
      4. 印出每張卡的進度
排過的工作記在 reference/.jobs-*.json（檔名開頭 .jobs-），所以同一則不會排兩次。
"""
import glob
import json
import os
import subprocess
import sys
import time
import importlib.util

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
REF = os.path.join(ROOT, 'reference')
CARDS = os.path.join(ROOT, 'images', 'cards')
PY = sys.executable
ENV = dict(os.environ, PYTHONIOENCODING='utf-8')


def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(REF, name + '.py'))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


A = load('card-layer-jobs')
plans = {}                                            # 卡名 → plan
for mod in [A, load('card-layer-jobs-b'), load('card-layer-jobs-m')]:
    for batch in mod.BATCHES.values():
        plans.update(batch)
listing = {e['name']: e for e in json.load(open(os.path.join(CARDS, 'characters', '清單.json'), encoding='utf8'))}

queued = set()
for f in glob.glob(os.path.join(REF, '.jobs-*.json')):
    if any(k in f for k in ('current', 'inline')):
        continue
    for j in json.load(open(f, encoding='utf8')):
        queued.add(j['d'])

check_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(REF, '.check')
os.makedirs(check_dir, exist_ok=True)
mtime = lambda p: os.path.getmtime(p) if os.path.exists(p) else 0
new_jobs, report = [], []
for name, plan in plans.items():
    path = A.card_path(name)
    folder = os.path.join(CARDS, path)
    src = os.path.join(folder, 'src')
    base = os.path.join(folder, 'base.png')
    if mtime(os.path.join(src, 'expand_gen.png')) > mtime(base):
        r = subprocess.run([PY, os.path.join(REF, 'make-card-base.py'), 'build', path], capture_output=True, text=True, encoding='utf8', env=ENV)
        report.append(f'{name}：做底圖 ' + ' '.join(l.strip() for l in r.stdout.splitlines() if '對齊' in l or '警告' in l or '鏡射' in l))
        if '警告' in r.stdout:
            # 中間和原卡圖差很多（ChatGPT 改了構圖，或拿到別張卡的圖）：不用這張，重排一次擴大
            n = len(glob.glob(os.path.join(src, 'expand_gen_bad*.png'))) + 1
            os.replace(os.path.join(src, 'expand_gen.png'), os.path.join(src, f'expand_gen_bad{n}.png'))
            if os.path.exists(base):
                os.remove(base)
            if n <= 3:
                job = A.build({name: plan}, 'expand', listing, write=False)[0]
                job['d'] = job['d'][:-4] + f'_r{n}.png'
                json.dump([job], open(os.path.join(REF, f'.jobs-X-{time.strftime("%H%M%S")}-{n}-{job["d"]}.json'), 'w', encoding='utf8'), ensure_ascii=False)
                new_jobs.append(job)
                report.append(f'{name}：擴大圖不對，重排第 {n} 次')
            else:
                report.append(f'{name}：擴大圖試了 3 次都不對，要人看')
            continue
    if not os.path.exists(base):
        report.append(f'{name}：等擴大圖')
        continue
    jobs = A.build({name: plan}, 'layers', listing, write=True)
    todo = [j for j in jobs if j['d'] not in queued]
    new_jobs += todo
    have = [j for j in jobs if os.path.exists(os.path.join(src, j['file']))]
    if len(have) < len(jobs):
        report.append(f'{name}：拆層 {len(have)}/{len(jobs)}' + (f'（新排 {len(todo)} 則）' if todo else ''))
        continue
    newest = max(mtime(os.path.join(src, j['file'])) for j in jobs)
    if newest > mtime(os.path.join(folder, 'role.png')) or mtime(os.path.join(folder, 'layers.json')) > mtime(os.path.join(folder, 'role.png')):
        out = os.path.join(check_dir, name + '.png')
        r = subprocess.run([PY, os.path.join(REF, 'make-card-layers.py'), path, '--check', out], capture_output=True, text=True, encoding='utf8', env=ENV)
        bad = [l.strip() for l in r.stdout.splitlines() if '差異 ' in l and float(l.split('差異 ')[1].split('（')[0]) > 25]
        report.append(f'{name}：拆好了' + (f'（對不太準：{"；".join(bad)}）' if bad else '') + ('' if r.returncode == 0 else ' 錯誤：' + r.stderr[-200:]))
    else:
        report.append(f'{name}：拆好了')
if new_jobs:
    out = os.path.join(REF, f'.jobs-L-{time.strftime("%H%M%S")}.json')
    json.dump(new_jobs, open(out, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(f'新排 {len(new_jobs)} 則拆層工作 → {out}')
done = sum(1 for r in report if r.endswith('拆好了') or '拆好了（' in r)
print(f'{done}/{len(plans)} 張拆好')
for r in report:
    print(' ', r)
