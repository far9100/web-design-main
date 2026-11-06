# 把元素圖示（icons/tcg/el-*.svg）寫進 css/tcg/panels.css 的 .el-badge 遮罩（data URI）。
# 原因：遮罩圖片要用 CORS 讀取，雙擊 index.html（file://）時外部的 svg 檔讀不到，圖示會整個不見；
# data URI 不受影響（css/tcg/board.css 的遮罩也是這樣寫）。改了 el-*.svg 之後重跑：python tools/el-badge-css.py
import os, re, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CSS = os.path.join(ROOT, 'css', 'tcg', 'panels.css')
COLORS = {                      # 淺 → 深的元素色
  'cryo':    ('#c4f6ff', '#5bc3e6'),
  'hydro':   ('#8fdcff', '#1d97e6'),
  'pyro':    ('#ffbe82', '#ec5523'),
  'electro': ('#e2b8ff', '#9a50e3'),
  'anemo':   ('#a7f7e2', '#2fbf9f'),
  'geo':     ('#ffe69a', '#dba12f'),
  'dendro':  ('#d6f58a', '#6fb526'),
}
BEGIN = '/* el-badge:begin（tools/el-badge-css.py 產生，不要手改） */'
END = '/* el-badge:end */'


def data_uri(name):
  svg = open(os.path.join(ROOT, 'icons', 'tcg', f'el-{name}.svg'), encoding='utf-8').read()
  svg = re.sub(r'<!--.*?-->', '', svg, flags=re.S)
  svg = re.sub(r'\s+', ' ', svg).strip().replace('"', "'")
  return 'data:image/svg+xml,' + urllib.parse.quote(svg, safe=" '=:/.,-()")


lines = [BEGIN]
for name, (hi, lo) in COLORS.items():
  lines.append(f'.el-badge[data-element="{name}"] {{ --el-hi: {hi}; --el-lo: {lo}; '
               f'-webkit-mask-image: url("{data_uri(name)}"); mask-image: url("{data_uri(name)}"); }}')
lines.append(END)

css = open(CSS, encoding='utf-8').read()
block = '\n'.join(lines)
if BEGIN in css:
  css = re.sub(re.escape(BEGIN) + r'.*?' + re.escape(END), lambda m: block, css, flags=re.S)
else:
  css = re.sub(r'(?m)^\.el-badge\[data-element="cryo"\].*\n(?:^\.el-badge\[data-element=.*\n)*', lambda m: block + '\n', css, count=1)
  assert BEGIN in css
open(CSS, 'w', encoding='utf-8', newline='').write(css)
print('ok', len(block))
