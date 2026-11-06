// 卡框照 card-main（C:/Users/fartw/Desktop/card-main/js/card/frame.js）；這裡只多了 frameBitmap 快取，暫存畫布改名 frameScratch（fxCanvas 和 js/tcg/fx.js 撞名）
// ===== 卡框：四種框都是向量圖（images/frames/frame-*.svg），照 HoYoLAB wiki 七聖召喚角色牌的框重畫（tools/draw-frames.py）=====
//   銅、銀：原作的基礎邊框換色；金：動態卡面（Dynamic Skin）的金框；閃耀：流光卡面（Lustrous Skin）的水晶框
// 銀以上每幀依卡片角度替框打光：迎光的一側變亮、背光的一側變暗，一道反光隨傾斜掃過，角度對上的亮點閃一下；
// 變色參考崩壞：星穹鐵道的閃卡：框面切成一格格小方塊（TILE），每格的明暗各自不同，傾斜時一道道明暗流過去、個別方塊閃亮；
// 閃耀的框本身是亮銀帶藍（tint，顏色 SHINY）；閃耀卡的彩虹鍍膜在 index.html（.foil）。
// 銅框只畫圖本身，不隨角度變化（卡框等級見 README）
// 所有效果都只畫在框的像素上：先畫在暫存畫布，用框圖的透明度裁切，再疊到卡框上
const FW = 420, FH = 720;                          // 卡片座標（和原作卡圖一樣大），框圖會縮放到這個大小
const frameImg = n => { const im = new Image(); im.src = 'images/frames/frame-' + n + '.svg'; return im; };
// light：迎光／背光的強度；sheen：掃過的反光強度；glint：亮點強度；glow：亮點外圈的顏色
// tiles：方塊明暗的強度；twinkle：個別方塊閃亮的強度；tint：[框染成的顏色, 強度]（color 混合，保留框原本的明暗）
// shade：背光的一側再壓暗多少（multiply）。卡框沒有；只有骰子的框用（js/tcg/dice.js 的 DIE_BOOST：骰子的框小、又常常很亮，只靠柔光看不出明暗）
// 閃耀框的顏色（色相、飽和度）：亮銀帶藍
const SHINY = { hue: 213, sat: 55 };
const MATERIALS = {
  bronze: { img: frameImg('bronze') },
  silver: { img: frameImg('silver'), light: .8, sheen: .45, glint: 1, glow: '220,232,255', tiles: .5, twinkle: .4 },
  gold: { img: frameImg('gold'), light: .75, sheen: .4, glint: 1, glow: '255,236,170', tiles: .5, twinkle: .4 },
  shiny: { img: frameImg('shiny'), light: .6, sheen: .5, glint: 1.2, glow: '225,238,255', tiles: .45, twinkle: .45, tint: [`hsl(${SHINY.hue},${SHINY.sat}%,76%)`, .85] },
};

// ===== 卡框的方塊 =====
const TILE = 10.5;                                 // 一格的大小（卡片座標；約卡寬的 1/40，和影片裡的方塊差不多大）
const tileHash = (i, j, k) => {                    // 每格固定的亂數 0..1（k 區分不同用途）
  let h = Math.imul(i * 73856093 ^ j * 19349663 ^ k * 83492791, 0x27d4eb2d);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
};
// 明暗帶的相位（0..1 一圈）：沿左上→右下鋪大約半圈；傾斜時慢慢滑過去，傾斜到底約滑過 1/5 圈；閒置時也很慢地流
// （w、h 是框的大小：卡片 FW×FH，骰子的框見 js/tcg/dice.js）
const iriPhase = (x, y, t, v, w = FW, h = FH) => (x * .55 + y * .45) / (w * .55 + h * .45) * .5 + v.px * .2 - v.py * .16 + t * .006;
// 某一格這個角度亮不亮：每格有自己的「朝向」，傾斜到對的角度才亮（0..1），滑鼠不動時也會慢慢換
const tileFacing = (h, t, v, sharp) => Math.max(0, Math.cos(Math.PI * 2 * (h * 3 + v.px * 1.3 - v.py * 1.1 + t * .04)) - sharp) / (1 - sharp);
// 框只在四邊：中間（插圖窗內、離框很遠）的格子不用畫。w×h 是框的大小，[左, 右, 上, 下] 離外緣多遠以內才畫
function frameTiles(w, h, [l, r, top, b]) {
  const out = [];
  for (let j = 0; j * TILE < h; j++) for (let i = 0; i * TILE < w; i++) {
    const x = i * TILE, y = j * TILE;
    if (x > l && x + TILE < w - r && y > top && y + TILE < h - b) continue;
    out.push({ i, j, x, y, cx: x + TILE / 2, cy: y + TILE / 2, h0: tileHash(i, j, 1), h1: tileHash(i, j, 2), h2: tileHash(i, j, 3) });
  }
  return out;
}
const FRAME_TILES = frameTiles(FW, FH, [64, 64, 70, 80]);

// 亮點：沿著框（離外緣 2～6）散一圈，再加上四個角的飾物（corners）；各有自己的朝向，傾斜到對的角度時閃一下
function frameGlints(FW, FH, corners) {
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
  for (const [x, y] of corners) add(x, y, 1.6);
  return out;
}
const GLINTS = frameGlints(FW, FH, [[15, 15], [FW - 15, 15], [18, FH - 18], [FW - 18, FH - 18]]);

// 框的形狀：大小、方塊、亮點。卡片用這個；骰子的框（正方形）在 js/tcg/dice.js 另外做一份（DIE_FRAME_GEO）。
// tilesOf(M) 有寫的話，方塊改用它回傳的（例如只留框上真的有像素的格子，少畫一點）
const CARD_FRAME_GEO = { w: FW, h: FH, tiles: FRAME_TILES, glints: GLINTS };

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

// 框圖先點陣化成 W×H 的畫布存起來：SVG 每次 drawImage 都要重新點陣化，每幀每張卡畫好幾次會把 GPU 塞滿
// （card-main 沒有這段；牌桌上同時有很多張卡，這裡要省）
function frameBitmap(M, W, H) {
  const key = W + 'x' + H;
  M.cache = M.cache || new Map();
  let cv = M.cache.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    cv.getContext('2d').drawImage(M.img, 0, 0, W, H);
    M.cache.set(key, cv);
  }
  return cv;
}

let frameScratch = null;                               // 暫存畫布（和卡框畫布一樣大）
// 在暫存畫布畫 paint(g)，裁成框的形狀（img 是 frameBitmap 點陣化好的框圖），用 mode 疊到卡框畫布 g0 上
function overlay(g0, img, mode, alpha, paint, geo = CARD_FRAME_GEO) {
  const cv = g0.canvas;
  if (!frameScratch) frameScratch = document.createElement('canvas');
  if (frameScratch.width !== cv.width || frameScratch.height !== cv.height) { frameScratch.width = cv.width; frameScratch.height = cv.height; }
  const g = frameScratch.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(cv.width / geo.w, 0, 0, cv.height / geo.h, 0, 0);
  paint(g);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0);
  g0.save(); g0.setTransform(1, 0, 0, 1, 0, 0);
  g0.globalCompositeOperation = mode; g0.globalAlpha = alpha; g0.drawImage(frameScratch, 0, 0);
  g0.restore();
}

// 畫一張卡框到畫布 cv：t 秒、v = { rx, ry, px, py, hyp }（卡片目前的傾斜）、M = MATERIALS 其中一種
// geo 是框的形狀（預設是卡片；骰子傳 js/tcg/dice.js 的 DIE_FRAME_GEO）
// 回傳是否畫好了（框圖還沒載入時回傳 false，之後要再畫一次）
function drawFrame(cv, t, v, M, geo = CARD_FRAME_GEO) {
  const FW = geo.w, FH = geo.h, tiles = geo.tilesOf ? geo.tilesOf(M) : geo.tiles;
  const g = cv.getContext('2d'), W = cv.width, H = cv.height;
  if (!W || !H) return false;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
  if (!M.img.complete || !M.img.naturalWidth) return false;
  const img = frameBitmap(M, W, H);
  g.drawImage(img, 0, 0);
  if (!M.light) return true;                       // 銅框：只有圖
  g.setTransform(W / FW, 0, 0, H / FH, 0, 0);

  // 光照到的位置（和插圖上的光澤同一點，見 index.html 的 --mx / --my）
  const lx = (.5 + v.px * .45) * FW, ly = (.5 - v.py * .45) * FH, k = .35 + .65 * v.hyp;
  // 1. 迎光變亮、背光變暗
  overlay(g, img, 'soft-light', M.light, g2 => {
    const gr = g2.createRadialGradient(lx, ly, 0, lx, ly, FH * .95);
    gr.addColorStop(0, `rgba(255,255,255,${.55 + .45 * k})`); gr.addColorStop(.45, 'rgba(128,128,128,0)'); gr.addColorStop(1, `rgba(0,0,0,${.35 + .45 * k})`);
    g2.fillStyle = gr; g2.fillRect(0, 0, FW, FH);
  }, geo);
  // 1b. 背光的一側再壓暗（只有設了 shade 的框：骰子）：離光越遠越暗；正對畫面時光在正中間，四邊幾乎不變
  if (M.shade) overlay(g, img, 'multiply', M.shade * k, g2 => {
    const gr = g2.createRadialGradient(lx, ly, 0, lx, ly, Math.max(FW, FH) * 1.15);
    gr.addColorStop(0, '#fff'); gr.addColorStop(.3, '#fff'); gr.addColorStop(1, '#000');
    g2.fillStyle = gr; g2.fillRect(0, 0, FW, FH);
  }, geo);
  // 2. 閃耀：整個框染成亮銀帶藍（只換色相、飽和度，明暗照舊）
  if (M.tint) overlay(g, img, 'color', M.tint[1], g2 => { g2.fillStyle = M.tint[0]; g2.fillRect(0, 0, FW, FH); }, geo);
  // 3. 方塊：相鄰的格子一深一淺（棋盤格），一道道明暗隨傾斜滑過去（soft-light 灰階）
  if (M.tiles) overlay(g, img, 'soft-light', M.tiles, g2 => {
    for (const q of tiles) {
      const band = .5 + .5 * Math.sin(Math.PI * 2 * iriPhase(q.cx, q.cy, t, v, FW, FH) * 1.5);     // 一道道明暗隨傾斜滑過去
      const L = 40 + band * 25 + ((q.i + q.j) & 1 ? 4 : -4) + (q.h1 - .5) * 8;
      g2.fillStyle = `hsl(0,0%,${L}%)`;
      g2.fillRect(q.x, q.y, TILE + .5, TILE + .5);
    }
  }, geo);
  // 4. 一道斜的反光隨傾斜掃過整圈框，加上角度對上的亮點
  overlay(g, img, 'screen', 1, g2 => {
    const ang = 62 * Math.PI / 180, ux = Math.cos(ang), uy = Math.sin(ang), Ls = FW * ux + FH * uy;
    const s0 = (.5 + v.px * 1.1 - v.py * .8) * Ls, hw = .14 * Ls, pk = M.sheen * (.25 + .75 * v.hyp);
    const gr = g2.createLinearGradient(ux * (s0 - hw), uy * (s0 - hw), ux * (s0 + hw), uy * (s0 + hw));
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, `rgba(255,255,255,${pk})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g2.fillStyle = gr; g2.fillRect(0, 0, FW, FH);
    // 角度對上的方塊整格亮起來
    if (M.twinkle) for (const q of tiles) {
      const s = tileFacing(q.h2, t, v, .9) * M.twinkle;
      if (s < .03) continue;
      g2.fillStyle = `rgba(${M.glow},${s})`;
      g2.fillRect(q.x, q.y, TILE + .5, TILE + .5);
    }
    for (const q of geo.glints) {
      // 亮點的朝向和目前的傾斜越接近越亮；滑鼠不動時也會慢慢閃
      const d = Math.hypot(q.nx - v.px, q.ny + v.py), s = Math.max(0, 1 - d / .32) ** 2 * (.7 + .3 * Math.sin(t * q.w + q.ph)) * M.glint;
      if (s > .05) sparkle(g2, q.x, q.y, 9 * q.s * (.4 + .6 * s), s, M.glow);
    }
  }, geo);
  return true;
}
