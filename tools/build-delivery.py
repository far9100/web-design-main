"""做交付檔：一份 index.html（程式、樣式、圖、字型全部包進去）＋ data/ 裡可以自己改的內容。
  python tools/build-delivery.py [輸出資料夾，預設 桌面/桌上劇團]
作法：
  · 樣式、程式照 index.html 的順序內嵌；data/ 裡要給人改的四個檔（台詞、換句時間、對局、牌組）照樣外部載入
  · 圖檔照原本的路徑放進一張對照表（__A）：點陣圖轉成 WebP，SVG 去掉註解。網頁執行時，設給 img.src、
    style.backgroundImage、setProperty 的路徑會換成表裡的資料；表裡沒有的照原路徑載入（找不到就和原本一樣走 onerror）
  · 打開對局、牌組時才載入的程式（art/ 的 card.js、skills.js，js/tcg/chars/）放進 __JS，由 js/tcg/card-art.js 的 loadScript 執行
  · 字型只留用得到的字（內容裡出現的字＋Big5 常用字），轉成 WOFF2
"""
import base64, io, json, os, re, sys, urllib.parse
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.expanduser('~'), 'Desktop', '桌上劇團')
EDITABLE = ['data/dialogue.js', 'data/timing.js', 'data/tcg-data.js', 'data/tcg-decks.js']
QUALITY = {'art': 78, 'images': 80, 'icons': 85}         # WebP 品質
FONT = 'fonts/noto-sans-tc.ttf'

def read(p): return open(os.path.join(ROOT, p), encoding='utf8').read()
def files(top):
  for root, ds, fs in os.walk(os.path.join(ROOT, top)):
    for f in fs: yield os.path.relpath(os.path.join(root, f), ROOT).replace(os.sep, '/')

# ---------------------------------------------------------------- 圖
def svg_uri(p):
  s = re.sub(r'<!--.*?-->', '', read(p), flags=re.S)
  s = re.sub(r'>\s+<', '><', s).strip()
  return 'data:image/svg+xml,' + urllib.parse.quote(s, safe=" ,;:=/'()-.!*_~?&@+$[]{}|^`")

def raster_uri(p):
  raw = open(os.path.join(ROOT, p), 'rb').read()
  im = Image.open(io.BytesIO(raw))
  if im.mode not in ('RGB', 'RGBA'): im = im.convert('RGBA' if 'transparency' in im.info or im.mode in ('LA', 'PA') else 'RGB')
  if im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] == 255: im = im.convert('RGB')   # 沒用到透明就不存 alpha
  buf = io.BytesIO()
  im.save(buf, 'WEBP', quality=QUALITY.get(p.split('/')[0], 80), method=6)
  data, mime = buf.getvalue(), 'image/webp'
  if len(raw) <= len(data):                                  # 小圖示轉了反而變大：用原檔
    data, mime = raw, 'image/png' if p.endswith('.png') else 'image/jpeg'
  return f'data:{mime};base64,' + base64.b64encode(data).decode()

def main():
  assets = {}
  rasters = []
  for top in ('icons', 'images', 'art'):
    for p in files(top):
      ext = p.rsplit('.', 1)[-1].lower()
      if ext == 'svg': assets[p] = svg_uri(p)
      elif ext in ('png', 'jpg', 'jpeg', 'webp'): rasters.append(p)
  with ProcessPoolExecutor() as pool:                        # 轉 WebP 很慢：分給每個核心
    assets.update(zip(rasters, pool.map(raster_uri, rasters, chunksize=8)))
  print('圖', len(assets), '張')
  build(assets)

def build(assets):

  # ---------------------------------------------------------------- 之後才載入的程式
  lazy = {p: read(p) for top in ('art', 'js/tcg/chars') for p in files(top) if p.endswith('.js')}

  # ---------------------------------------------------------------- 字型：只留用得到的字
  text = ''.join(read(p) for top in ('js', 'css', 'data', 'art') for p in files(top) if p.endswith(('.js', '.css'))) + read('index.html')
  common = bytes(b for hi in range(0xA4, 0xC7) for lo in [*range(0x40, 0x7F), *range(0xA1, 0xFF)] for b in (hi, lo)).decode('big5', 'ignore')
  chars = {c for c in text + common if ord(c) >= 0x20} | {chr(c) for c in range(0x20, 0x7F)}
  font = TTFont(os.path.join(ROOT, FONT))
  opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = ['*']; opts.name_IDs = ['*']
  sub = subset.Subsetter(opts); sub.populate(text=''.join(sorted(chars))); sub.subset(font)
  buf = io.BytesIO(); font.flavor = 'woff2'; font.save(buf)
  assets[FONT] = 'data:font/woff2;base64,' + base64.b64encode(buf.getvalue()).decode()
  print('字型', len(buf.getvalue()) // 1024, 'KB')

  # ---------------------------------------------------------------- 樣式：url() 改成從專案根目錄算的路徑，網頁執行時換成資料
  def css_text(p):
    s = re.sub(r'/\*.*?\*/', '', read(p), flags=re.S)
    base = os.path.dirname(p)
    def fix(m):
      q, u = m.group(1), m.group(2)
      if u.startswith(('data:', 'http', '#')): return m.group(0)
      return f'url({q}{os.path.normpath(os.path.join(base, u)).replace(os.sep, "/")}{q})'
    s = re.sub(r'url\((["\']?)([^"\')]+)\1\)', fix, s)
    s = s.replace(f"url('{FONT}') format('truetype')", f"url('{FONT}') format('woff2')")
    return re.sub(r'\n\s*\n+', '\n', s)

  # ---------------------------------------------------------------- 程式：card-art.js 的 loadScript 先找 __JS
  def js_text(p):
    s = read(p)
    if p == 'js/tcg/card-art.js':
      old = "    const script = document.createElement('script');\n    script.src = src;"
      new = ("    const script = document.createElement('script');\n"
             "    if (window.__JS && src in __JS) { script.dataset.src = src; script.textContent = __JS[src]; document.head.append(script); resolve(); return; }\n"
             "    script.src = src;")
      assert s.count(old) == 1; s = s.replace(old, new)
      old = "document.currentScript.getAttribute('src')"
      assert s.count(old) == 1; s = s.replace(old, "(document.currentScript.getAttribute('src') || document.currentScript.dataset.src)")
    return s

  def inline_js(s): return s.replace('</script', '<\\/script').replace('<!--', '<\\!--')
  def js_json(o): return json.dumps(o, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/').replace('<!--', '<\\!--')

  RUNTIME = r"""(()=>{const A=window.__A,m=v=>typeof v==='string'&&A[v.replace(/^\.\//,'')]||v,
  u=v=>typeof v==='string'&&v.includes('url(')?v.replace(/url\((["']?)([^"')]+)\1\)/g,(s,q,p)=>A[p]?'url("'+A[p]+'")':s):v,
  d=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  Object.defineProperty(HTMLImageElement.prototype,'src',{get:d.get,set(v){d.set.call(this,m(v))},configurable:true});
  const sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(n,v){return sa.call(this,n,n==='src'&&this instanceof HTMLImageElement?m(v):v)};
  const P=CSSStyleDeclaration.prototype,sp=P.setProperty;P.setProperty=function(n,v,p){return sp.call(this,n,u(v),p)};
  const sd=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'style'),W=new WeakMap,BG={backgroundImage:1,background:1};
  Object.defineProperty(HTMLElement.prototype,'style',{configurable:true,set(v){sd.set.call(this,v)},get(){const s=sd.get.call(this);let p=W.get(s);
  if(!p)W.set(s,p=new Proxy(s,{set(t,k,v){t[k]=BG[k]?u(v):v;return true},get(t,k){const v=t[k];return typeof v==='function'?v.bind(t):v}}));return p}});
  window.__css=t=>{const e=document.createElement('style');e.textContent=u(t);document.head.append(e)};
  window.__img=r=>r.querySelectorAll('[data-a]').forEach(e=>{e.src=e.dataset.a;e.removeAttribute('data-a')});})();"""
  FIX_STATIC = "__img(document);document.querySelectorAll('template').forEach(t=>__img(t.content));"

  # ---------------------------------------------------------------- index.html
  html = read('index.html')
  head = f'<script>window.__A={js_json(assets)};window.__JS={js_json(lazy)};\n{RUNTIME}</script>\n'
  html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + head, 1)
  def link(m):
    return f'<script>__css({js_json(css_text(m.group(1)))})</script>'
  html = re.sub(r'<link rel="stylesheet" href="(css/[^"]+)">', link, html)
  first = [True]
  def script(m):
    p = m.group(1)
    pre = ''
    if first[0] and p.startswith(('data/', 'js/')) and 'stage.js' not in p:
      first[0] = False; pre = f'<script>{FIX_STATIC}</script>\n'
    if p in EDITABLE: return pre + m.group(0)
    return pre + f'<script>{inline_js(js_text(p))}</script>'
  html = re.sub(r'<script src="([^"]+)"></script>', script, html)
  html = re.sub(r'(<img\b[^>]*?)\ssrc="([^"]+)"', lambda m: f'{m.group(1)} data-a="{m.group(2)}"' if m.group(2) in assets else m.group(0), html)
  html = re.sub(r'<!--(?!\[).*?-->', '', html, flags=re.S)        # HTML 註解（不影響內嵌程式：上面已經跳脫）
  html = re.sub(r'[ \t]+\n', '\n', html)

  os.makedirs(os.path.join(OUT, 'data'), exist_ok=True)
  open(os.path.join(OUT, 'index.html'), 'w', encoding='utf8', newline='\n').write(html)
  for p in EDITABLE:
    open(os.path.join(OUT, p), 'w', encoding='utf8', newline='\n').write(read(p))
  total = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
  print('寫好', OUT, f'{total / 1048576:.1f} MB')

if __name__ == '__main__':
  main()
