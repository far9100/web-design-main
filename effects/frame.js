// ===== 卡框：四種框都是向量圖（effects/frames/frame_*.svg），照 HoYoLAB wiki 七聖召喚角色牌的框重畫（frames/tools/draw_frames.py）=====
//   銅、銀：原作的基礎邊框換色；金：動態卡面（Dynamic Skin）的金框；閃耀：流光卡面（Lustrous Skin）的水晶框
// 銀以上每幀依卡片角度替框打光：迎光的一側變亮、背光的一側變暗，一道反光隨傾斜掃過，角度對上的亮點閃一下；
// 閃耀再加一層隨角度流動的彩虹。銅框只畫圖本身，不隨角度變化（卡框等級見 README）
// 所有效果都只畫在框的像素上：先畫在暫存畫布，用框圖的透明度裁切，再疊到卡框上
const FW = 420, FH = 720;                          // 卡片座標（和原作卡圖一樣大），框圖會縮放到這個大小
const frameImg = n => { const im = new Image(); im.src = 'effects/frames/frame_' + n + '.svg'; return im; };
// light：迎光／背光的強度；sheen：掃過的反光強度；glint：亮點強度；glow：亮點外圈的顏色；rainbow：彩虹（只有閃耀）
const MATERIALS = {
  bronze: { img: frameImg('bronze') },
  silver: { img: frameImg('silver'), light: .8, sheen: .55, glint: 1, glow: '220,232,255' },
  gold: { img: frameImg('gold'), light: .75, sheen: .5, glint: 1, glow: '255,236,170' },
  shiny: { img: frameImg('shiny'), light: .6, sheen: .6, glint: 1.2, glow: '235,225,255', rainbow: .5 },
};

// 亮點：沿著框（離外緣 2～6）散一圈，再加上四個角的飾物；各有自己的朝向，傾斜到對的角度時閃一下
const GLINTS = (() => {
  let seed = 20261024;
  const R = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const P = 2 * (FW + FH), out = [];
  const add = (x, y, s) => out.push({ x, y, s, nx: (R() - .5) * 1.4, ny: (R() - .5) * 1.4, w: .6 + R(), ph: R() * 40 });
  for (let k = 0; k < 70; k++) {
    let u = R() * P;
    const d = 2 + R() * 4;
    if (u < FW) add(u, d, .7 + R() * .5);
    else if ((u -= FW) < FH) add(FW - d, u, .7 + R() * .5);
    else if ((u -= FH) < FW) add(FW - u, FH - d, .7 + R() * .5);
    else add(d, FH - (u - FW), .7 + R() * .5);
  }
  for (const [x, y] of [[15, 15], [FW - 15, 15], [18, FH - 18], [FW - 18, FH - 18]]) add(x, y, 1.6);
  return out;
})();

function sparkle(g, x, y, r, a, glow) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(.35, `rgba(${glow},${a * .45})`); gr.addColorStop(1, `rgba(${glow},0)`);
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  g.fillStyle = `rgba(255,255,255,${Math.min(1, a)})`;
  for (const [dx, dy, len, wd] of [[1, 0, 1.5, .45], [0, 1, 1.5, .45]]) {
    const L = r * len;
    g.beginPath(); g.moveTo(x - dx * L, y - dy * L); g.lineTo(x - dy * wd, y + dx * wd);
    g.lineTo(x + dx * L, y + dy * L); g.lineTo(x + dy * wd, y - dx * wd); g.closePath(); g.fill();
  }
}

let frameScratch = null;                               // 暫存畫布（和卡框畫布一樣大）
// 在暫存畫布畫 paint(g)，裁成框的形狀，用 mode 疊到卡框畫布 g0 上
function overlay(g0, img, mode, alpha, paint) {
  const cv = g0.canvas;
  if (!frameScratch) frameScratch = document.createElement('canvas');
  if (frameScratch.width !== cv.width || frameScratch.height !== cv.height) { frameScratch.width = cv.width; frameScratch.height = cv.height; }
  const g = frameScratch.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(cv.width / FW, 0, 0, cv.height / FH, 0, 0);
  paint(g);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0, FW, FH);
  g0.save(); g0.setTransform(1, 0, 0, 1, 0, 0);
  g0.globalCompositeOperation = mode; g0.globalAlpha = alpha; g0.drawImage(frameScratch, 0, 0);
  g0.restore();
}

// 畫一張卡框到畫布 cv：t 秒、v = { rx, ry, px, py, hyp }（卡片目前的傾斜）、M = MATERIALS 其中一種
// 回傳是否畫好了（框圖還沒載入時回傳 false，之後要再畫一次）
function drawFrame(cv, t, v, M) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height, img = M.img;
  if (!W || !H) return false;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  if (!img.complete || !img.naturalWidth) return false;
  g.setTransform(W / FW, 0, 0, H / FH, 0, 0);
  g.drawImage(img, 0, 0, FW, FH);
  if (!M.light) return true;                       // 銅框：只有圖

  // 光照到的位置（和插圖上的光澤同一點，見 index.html 的 --mx / --my）
  const lx = (.5 + v.px * .45) * FW, ly = (.5 - v.py * .45) * FH, k = .35 + .65 * v.hyp;
  // 1. 迎光變亮、背光變暗
  overlay(g, img, 'soft-light', M.light, g2 => {
    const gr = g2.createRadialGradient(lx, ly, 0, lx, ly, FH * .95);
    gr.addColorStop(0, `rgba(255,255,255,${.55 + .45 * k})`); gr.addColorStop(.45, 'rgba(128,128,128,0)'); gr.addColorStop(1, `rgba(0,0,0,${.35 + .45 * k})`);
    g2.fillStyle = gr; g2.fillRect(0, 0, FW, FH);
  });
  // 2. 閃耀：彩虹沿對角線分布，隨傾斜流動
  if (M.rainbow) overlay(g, img, 'color', M.rainbow, g2 => {
    const sh = (v.px * .9 + v.py * .7) * FW, gr = g2.createLinearGradient(-FW + sh, 0, FW + sh, FH);
    ['#ff7eb6', '#ffb36b', '#fff17a', '#7dffb0', '#6ed8ff', '#a98bff', '#ff7eb6', '#ffb36b', '#fff17a', '#7dffb0', '#6ed8ff', '#a98bff', '#ff7eb6']
      .forEach((c, i, a) => gr.addColorStop(i / (a.length - 1), c));
    g2.fillStyle = gr; g2.fillRect(0, 0, FW, FH);
  });
  // 3. 一道斜的反光隨傾斜掃過整圈框，加上角度對上的亮點
  overlay(g, img, 'screen', 1, g2 => {
    const ang = 62 * Math.PI / 180, ux = Math.cos(ang), uy = Math.sin(ang), Ls = FW * ux + FH * uy;
    const s0 = (.5 + v.px * 1.1 - v.py * .8) * Ls, hw = .14 * Ls, pk = M.sheen * (.25 + .75 * v.hyp);
    const gr = g2.createLinearGradient(ux * (s0 - hw), uy * (s0 - hw), ux * (s0 + hw), uy * (s0 + hw));
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${pk})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, FW, FH);
    for (const q of GLINTS) {
      // 亮點的朝向和目前的傾斜越接近越亮；滑鼠不動時也會慢慢閃
      const d = Math.hypot(q.nx - v.px, q.ny + v.py), s = Math.max(0, 1 - d / .32) ** 2 * (.7 + .3 * Math.sin(t * q.w + q.ph)) * M.glint;
      if (s > .05) sparkle(g2, q.x, q.y, 9 * q.s * (.4 + .6 * s), s, M.glow);
    }
  });
  return true;
}
