"""一輪整理（瀏覽器那邊匯出結果之後跑）：
  1. 「下載」裡的 lcct-results-*.tar 全部解開（chatgpt-bundle.py unpack），tar 搬到 reference/.results/
  2. card-pipeline.py：做底圖、拆層、排新的拆層工作
  3. 新排的工作和 reference/.jobs-R*.json 裡還沒上傳的修圖工作打包到 輸出資料夾（chatgpt-bundle.py pack），印出每次上傳的檔案

  python reference/card-cycle.py 輸出資料夾 [檢查圖資料夾]
"""
import glob
import json
import os
import shutil
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
REF = os.path.join(ROOT, 'reference')
PY = sys.executable
ENV = dict(os.environ, PYTHONIOENCODING='utf-8')
out_dir = sys.argv[1]
check_dir = sys.argv[2] if len(sys.argv) > 2 else os.path.join(REF, '.check')
run = lambda *a: subprocess.run([PY, *a], capture_output=True, text=True, encoding='utf8', env=ENV)

all_jobs = [f for f in glob.glob(os.path.join(REF, '.jobs-*.json')) if 'current' not in f and 'inline' not in f]
os.makedirs(os.path.join(REF, '.results'), exist_ok=True)
for tar in sorted(glob.glob(os.path.join(os.path.expanduser('~'), 'Downloads', 'lcct-results-*.tar'))):
    r = run(os.path.join(REF, 'chatgpt-bundle.py'), 'unpack', tar, *all_jobs)
    print(os.path.basename(tar), r.stdout.strip(), r.stderr[-300:])
    shutil.move(tar, os.path.join(REF, '.results', os.path.basename(tar)))

before = set(glob.glob(os.path.join(REF, '.jobs-L-*.json')))
r = run(os.path.join(REF, 'card-pipeline.py'), check_dir)
print(r.stdout[-6000:], r.stderr[-1000:])
new = sorted(set(glob.glob(os.path.join(REF, '.jobs-L-*.json'))) - before)

# 修圖工作：.jobs-R*.json 裡還沒打包過的（記在 .uploaded.json）
up_path = os.path.join(REF, '.uploaded.json')
uploaded = set(json.load(open(up_path, encoding='utf8'))) if os.path.exists(up_path) else set()
repairs = [f for f in glob.glob(os.path.join(REF, '.jobs-R*.json')) if os.path.basename(f) not in uploaded]
todo = new + repairs
if todo:
    r = run(os.path.join(REF, 'chatgpt-bundle.py'), 'pack', out_dir, *todo)
    print(r.stdout.strip(), r.stderr[-300:])
    for g in json.load(open(os.path.join(out_dir, 'groups.json'), encoding='utf8')):
        print('UPLOAD', json.dumps(g, ensure_ascii=False))
    json.dump(sorted(uploaded | {os.path.basename(f) for f in todo}), open(up_path, 'w', encoding='utf8'))
else:
    print('沒有新工作')
