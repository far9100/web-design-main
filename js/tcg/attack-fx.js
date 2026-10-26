/* ============================================================
   七聖召喚：攻擊和效果發動的特效（照「原神 2026-10-25 18-55-10.mp4」逐格看的）
     蓄力：卡牌轉向目標（我方的牌上緣、對方的牌下緣對著目標）、往反方向退、放大（63.87、78.47）
     普通攻擊：往前揮，從卡牌中心射出一發元素特效，命中對方卡牌中心（使用者指定的做法；錄影 78.7 是整張牌翻過去）
     元素戰技：蓄力時邊框冒出元素特效 → 整張牌化成元素板、翻轉著丟到目標 → 從半路回來（63.6–64.67、406.8–407.6）
     元素爆發：卡牌不動（卡面裡的動畫不做）→ 白金閃光、原地化成元素板 → 光球繞弧線匯到目標（風）或直接命中（水）→ 泡泡、環
               （217.6–218.9、193.6–194.3）；沒有傷害的爆發：白色光弧、卡牌變白、紋章（334.4–336.4）
     命中：白熱的閃光、放射的光線、衝擊環、元素的碎屑（79.0、64.33、235.33）
     召喚物、狀態：那張牌（狀態的話是角色牌）先亮一團元素光（234.9、246.0），再射出；狀態圖示閃一下金光（235.1）
     角色的效果發動（被動技能）：金色光弧從外面旋進卡牌 → 卡牌一亮 → 金環擴散、邊框金光（48.9–49.9）
   元素八種：物理（白、金）、風、岩、雷、草、水、火、冰（穿透傷害不射，只在目標上閃一下）。
   全部畫在 canvas 上、用疊加混色（看起來是光）；邊框特效畫在卡牌裡面的小 canvas，跟著卡牌一起轉、放大。
   要在 fx.js、render.js 之後載入；battle.js 呼叫 attackWindup／attackRelease／afxImpact…
   ============================================================ */

/* ------------------------------------------------------------
   元素的顏色：core 最亮的中心、main 主色、deep 外圈的深色、num 傷害數字（米白圓盤上看得清楚的顏色）
   ------------------------------------------------------------ */
const AFX_EL = {
  physical: { core: [255, 255, 240], main: [255, 220, 120], deep: [255, 140, 40] },
  pyro: { core: [255, 246, 214], main: [255, 150, 62], deep: [232, 62, 22] },
  hydro: { core: [236, 252, 255], main: [110, 200, 255], deep: [28, 110, 232] },
  electro: { core: [250, 236, 255], main: [204, 138, 255], deep: [118, 46, 222] },
  cryo: { core: [255, 255, 255], main: [178, 238, 255], deep: [76, 176, 236] },
  anemo: { core: [236, 255, 250], main: [122, 242, 212], deep: [26, 168, 138] },
  geo: { core: [255, 248, 222], main: [255, 212, 104], deep: [204, 136, 24] },
  dendro: { core: [246, 255, 226], main: [176, 232, 84], deep: [78, 156, 28] },
};
const AFX_GOLD = { core: [255, 252, 236], main: [255, 220, 130], deep: [236, 160, 40] };
const afxPal = el => AFX_EL[el] || AFX_EL.physical;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mixRgb = (a, b, k) => [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * k));
const rnd = (a, b) => a + Math.random() * (b - a);
const easeOut = k => 1 - Math.pow(1 - k, 3);

/* ------------------------------------------------------------
   畫布：整個舞台大小，在角色牌之上、傷害數字（飛行層）之下。解析度跟著舞台縮放和螢幕的像素比（最多 2 倍）
   ------------------------------------------------------------ */
const afxCanvas = make('canvas', 'afx', tcgRoot);
const afxCtx = afxCanvas.getContext('2d');
let afxRes = 1;

function afxResize() {
  const stageScale = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stage-scale')) || 1;
  afxRes = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * stageScale));
  afxCanvas.width = Math.round(1920 * afxRes);
  afxCanvas.height = Math.round(1080 * afxRes);
}
window.addEventListener('resize', afxResize);
afxResize();

/* 柔光圓點的小圖（每種顏色做一次）：疊加畫出來就是發光 */
const afxSprites = new Map();
function afxGlow(c) {
  const key = c.join();
  let sprite = afxSprites.get(key);
  if (sprite) return sprite;
  sprite = document.createElement('canvas');
  sprite.width = sprite.height = 128;
  const g = sprite.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, rgba(c, 1));
  grad.addColorStop(.22, rgba(c, .62));
  grad.addColorStop(.55, rgba(c, .16));
  grad.addColorStop(1, rgba(c, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  afxSprites.set(key, sprite);
  return sprite;
}

function afxDot(ctx, c, x, y, r, a, sy = 1) {
  if (!(a > .002) || !(r > .2)) return;
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(afxGlow(c), x - r, y - r * sy, r * 2, r * 2 * sy);
}

/* 沿著方向拉長的光（投射物的頭）：ang 方向長 r*elong、寬 r */
function afxBlade(ctx, c, x, y, r, a, ang, elong) {
  if (!(a > .002) || !(r > .2)) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(afxGlow(c), -r * elong, -r, r * 2 * elong, r * 2);
  ctx.restore();
}

/* ------------------------------------------------------------
   時間軸：items 是有自己時間的特效（投射物、命中、金光、邊框…），每幀呼叫 draw(ctx, 經過秒數, dt)，回傳 false 就結束；
   parts 是粒子。沒有東西要畫時停止更新。重開一局時 afxClear 收掉全部（等著命中的 Promise 也一起放掉）
   ------------------------------------------------------------ */
const afxItems = [];
const afxParts = [];
const afxWaiting = new Set();
let afxFrame = 0;
let afxLast = 0;

function afxAdd(item) {
  item.t0 = performance.now();
  afxItems.push(item);
  afxRun();
  return item;
}

function afxEmit(p) {
  afxParts.push(Object.assign({ age: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, rot: 0, vr: 0, a: 1, sy: 1 }, p));
  afxRun();
}

function afxRun() {
  if (afxFrame) return;
  afxLast = performance.now();
  afxFrame = requestAnimationFrame(afxTick);
}

/* 等某個時間點（例如命中）：回傳的 Promise 帶著 done()，時間到由特效呼叫；
   畫面在背景分頁時 requestAnimationFrame 會停，所以另外用 setTimeout 保底 */
function afxPromise(ms) {
  let finish;
  const promise = new Promise(resolve => {
    finish = () => { if (afxWaiting.delete(finish)) resolve(); };
  });
  afxWaiting.add(finish);
  setTimeout(finish, ms + 400);
  promise.done = finish;
  return promise;
}

function afxClear() {
  afxItems.splice(0).forEach(item => item.remove && item.remove());
  afxParts.length = 0;
  [...afxWaiting].forEach(done => done());
  afxCtx.setTransform(1, 0, 0, 1, 0, 0);
  afxCtx.clearRect(0, 0, afxCanvas.width, afxCanvas.height);
  tcgRoot.querySelectorAll('.afx-border').forEach(node => node.remove());
}

function afxTick(now) {
  const dt = Math.min(.05, (now - afxLast) / 1000);
  afxLast = now;
  const ctx = afxCtx;
  ctx.setTransform(afxRes, 0, 0, afxRes, 0, 0);
  ctx.clearRect(0, 0, 1920, 1080);
  ctx.globalCompositeOperation = 'lighter';
  const drawn = new Set();
  for (let pass = 0; pass < 3; pass++) {              // 畫的途中新加的（命中、碎屑…）同一幀接著畫
    for (let i = afxItems.length - 1; i >= 0; i--) {
      const item = afxItems[i];
      if (drawn.has(item)) continue;
      drawn.add(item);
      if (item.draw(ctx, Math.max(0, (now - item.t0) / 1000), dt) === false) {
        afxItems.splice(i, 1);
        if (item.remove) item.remove();
      }
    }
    if (afxItems.every(item => drawn.has(item))) break;
  }
  afxStep(afxParts, dt);
  afxDrawParts(ctx, afxParts);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  afxFrame = afxItems.length || afxParts.length ? requestAnimationFrame(afxTick) : 0;
  if (!afxFrame) ctx.clearRect(0, 0, 1920, 1080);
}

function afxStep(parts, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.age += dt;
    if (p.age >= p.life) { parts.splice(i, 1); continue; }
    p.vx += p.ax * dt;
    p.vy += p.ay * dt;
    if (p.drag) { const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

/* ------------------------------------------------------------
   粒子的樣子
   ------------------------------------------------------------ */
function afxDrawParts(ctx, parts) {
  for (const p of parts) {
    const k = p.age / p.life;
    const fade = p.fadeIn && k < p.fadeIn ? k / p.fadeIn : 1 - Math.max(0, (k - (p.hold || 0)) / (1 - (p.hold || 0)));
    const a = p.a * fade;
    if (a <= .01) continue;
    const s = p.size * (p.grow ? 1 + p.grow * k : 1 - (p.shrink || 0) * k);
    switch (p.kind) {
      case 'dot':
        afxDot(ctx, p.c, p.x, p.y, s, a, p.sy);
        break;
      case 'flame': {                                 // 火焰：拉長的光，越老越紅
        const c = k < .35 ? mixRgb(p.pal.core, p.pal.main, k / .35) : mixRgb(p.pal.main, p.pal.deep, (k - .35) / .65);
        afxDot(ctx, c, p.x, p.y, s, a, 1.7);
        break;
      }
      case 'streak': {                                // 一道細的光痕（沿速度方向拉長）
        const v = Math.hypot(p.vx, p.vy) || 1;
        const len = Math.min(p.len || 60, v * (p.stretch || .05));
        ctx.globalAlpha = Math.min(1, a);
        const x2 = p.x - p.vx / v * len;
        const y2 = p.y - p.vy / v * len;
        const g = ctx.createLinearGradient(p.x, p.y, x2, y2);
        g.addColorStop(0, rgba(p.c, 1));
        g.addColorStop(1, rgba(p.c2 || p.c, 0));
        ctx.strokeStyle = g;
        ctx.lineWidth = s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        afxDot(ctx, p.c, p.x, p.y, s * 2.4, a * .7);
        break;
      }
      case 'leaf':                                    // 草：旋轉飄落的葉子
        afxLeaf(ctx, p.x, p.y, s, p.rot, p.c, a);
        afxDot(ctx, p.c, p.x, p.y, s * 1.6, a * .35);
        break;
      case 'bubble':                                  // 水：泡泡
        ctx.globalAlpha = Math.min(1, a);
        ctx.strokeStyle = rgba(p.c, .9);
        ctx.lineWidth = Math.max(1, s * .16);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = rgba([255, 255, 255], .9);
        ctx.lineWidth = Math.max(1, s * .14);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s * .62, Math.PI * 1.05, Math.PI * 1.45);
        ctx.stroke();
        break;
      case 'drop':                                    // 水：水滴（往速度方向拉長的亮點）
        afxDot(ctx, p.c, p.x, p.y, s, a, 1.5);
        afxDot(ctx, [255, 255, 255], p.x, p.y, s * .4, a);
        break;
      case 'shard':                                   // 冰、岩：轉動的碎片
        afxShard(ctx, p.x, p.y, s, s * (p.thin || .32), p.rot, p.c, p.c2 || p.c, a);
        break;
      case 'star':                                    // 金色、星形的閃光
        afxStar(ctx, p.x, p.y, s, p.rot, p.c, a);
        afxDot(ctx, p.c, p.x, p.y, s * 1.3, a * .4);
        break;
      case 'bolt':                                    // 雷：一小段閃電（每幀重新抖動）
        afxBoltPath(ctx, p.x, p.y, p.x + Math.cos(p.rot) * s, p.y + Math.sin(p.rot) * s, s * .28, p.c, a, 1.4);
        break;
      case 'wisp': {                                  // 風：一小段彎的風痕
        ctx.globalAlpha = Math.min(1, a);
        ctx.lineCap = 'round';
        ctx.strokeStyle = rgba(p.c, .8);
        ctx.lineWidth = Math.max(1, s * .12);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, p.rot, p.rot + (p.span || 2.2));
        ctx.stroke();
        ctx.strokeStyle = rgba([255, 255, 255], .7);
        ctx.lineWidth = Math.max(.6, s * .05);
        ctx.beginPath();
        ctx.arc(p.x, p.y, s, p.rot + .3, p.rot + (p.span || 2.2) * .8);
        ctx.stroke();
        break;
      }
      case 'ring':
        ctx.globalAlpha = Math.min(1, a);
        ctx.strokeStyle = rgba(p.c, 1);
        ctx.lineWidth = Math.max(.8, (p.width || 4) * (1 - k));
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, s, s * (p.sy || 1), 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
    }
  }
}

function afxLeaf(ctx, x, y, s, rot, c, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = Math.min(1, a);
  ctx.fillStyle = rgba(c, .95);
  ctx.beginPath();
  ctx.moveTo(-s, 0);
  ctx.quadraticCurveTo(0, -s * .62, s, 0);
  ctx.quadraticCurveTo(0, s * .62, -s, 0);
  ctx.fill();
  ctx.strokeStyle = rgba([255, 255, 255], .55);
  ctx.lineWidth = Math.max(.6, s * .08);
  ctx.beginPath();
  ctx.moveTo(-s * .8, 0);
  ctx.lineTo(s * .75, 0);
  ctx.stroke();
  ctx.restore();
}

function afxShard(ctx, x, y, len, wid, rot, c1, c2, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = Math.min(1, a);
  const g = ctx.createLinearGradient(-len * .4, 0, len, 0);
  g.addColorStop(0, rgba(c2, .7));
  g.addColorStop(.6, rgba(c1, 1));
  g.addColorStop(1, rgba([255, 255, 255], 1));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(len, 0);
  ctx.lineTo(0, wid);
  ctx.lineTo(-len * .4, 0);
  ctx.lineTo(0, -wid);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function afxStar(ctx, x, y, r, rot, c, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = Math.min(1, a);
  ctx.fillStyle = rgba(c, 1);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 ? r * .2 : r;
    const ang = i * Math.PI / 4;
    ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* 閃電：兩點之間抖動的折線，外面一層粗的主色、裡面一條白的 */
function afxBoltPoints(x1, y1, x2, y2, jag, segs = 8) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const pts = [[x1, y1]];
  for (let i = 1; i < segs; i++) {
    const t = i / segs;
    const off = (Math.random() - .5) * 2 * jag * Math.sin(Math.PI * t);
    pts.push([x1 + dx * t + nx * off, y1 + dy * t + ny * off]);
  }
  pts.push([x2, y2]);
  return pts;
}

function afxBoltPath(ctx, x1, y1, x2, y2, jag, c, a, width = 3) {
  const pts = afxBoltPoints(x1, y1, x2, y2, jag, 6);
  ctx.globalAlpha = Math.min(1, a);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [w, col, al] of [[width * 3.2, c, .35], [width * 1.4, c, .85], [width * .6, [255, 255, 255], 1]]) {
    ctx.strokeStyle = rgba(col, al);
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

/* 放射的一道光：從中心往外，前段粗、尾端尖 */
function afxRay(ctx, x, y, ang, r0, r1, w, c1, c2, a) {
  if (a <= .01 || r1 <= r0) return;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const g = ctx.createLinearGradient(x + cos * r0, y + sin * r0, x + cos * r1, y + sin * r1);
  g.addColorStop(0, rgba(c1, 1));
  g.addColorStop(.3, rgba(c2, .85));
  g.addColorStop(1, rgba(c2, 0));
  ctx.globalAlpha = Math.min(1, a);
  ctx.fillStyle = g;
  const m = r0 + (r1 - r0) * .2;
  const px = -sin * w / 2, py = cos * w / 2;
  ctx.beginPath();
  ctx.moveTo(x + cos * r0, y + sin * r0);
  ctx.lineTo(x + cos * m + px, y + sin * m + py);
  ctx.lineTo(x + cos * r1, y + sin * r1);
  ctx.lineTo(x + cos * m - px, y + sin * m - py);
  ctx.closePath();
  ctx.fill();
}

function afxRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* ------------------------------------------------------------
   各元素的碎屑：命中、蓄力、射出時用（at 中心、n 數量、speed 速度）
   ------------------------------------------------------------ */
function afxDebris(target, x, y, el, { n = 20, speed = 1, spread = 0, dir = null, cone = Math.PI * 2 } = {}) {
  const pal = afxPal(el);
  const emit = p => (target === afxParts ? afxEmit(p) : target.push(Object.assign({ age: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, rot: 0, vr: 0, a: 1, sy: 1 }, p)));
  for (let i = 0; i < n; i++) {
    const ang = dir == null ? rnd(0, Math.PI * 2) : dir + rnd(-cone / 2, cone / 2);
    const v = rnd(.35, 1) * speed;
    const ox = x + Math.cos(ang) * spread * Math.random(), oy = y + Math.sin(ang) * spread * Math.random();
    const vx = Math.cos(ang), vy = Math.sin(ang);
    switch (el) {
      case 'pyro':
        if (i % 3 === 0) emit({ kind: 'flame', pal, x: ox, y: oy, vx: vx * 160 * v, vy: vy * 160 * v - 60, ay: -260, drag: 3, size: rnd(14, 26), shrink: .6, life: rnd(.35, .6) });
        else emit({ kind: 'streak', c: pal.main, c2: pal.deep, x: ox, y: oy, vx: vx * 620 * v, vy: vy * 620 * v, ay: -120, drag: 3.2, size: rnd(1.6, 3), len: 34, life: rnd(.3, .65) });
        break;
      case 'hydro':
        if (i % 3 === 0) emit({ kind: 'bubble', c: pal.main, x: ox, y: oy, vx: vx * 120 * v, vy: vy * 120 * v - 40, ay: -60, drag: 2, size: rnd(4, 9), life: rnd(.5, .9) });
        else emit({ kind: 'drop', c: pal.main, x: ox, y: oy, vx: vx * 520 * v, vy: vy * 520 * v - 120, ay: 1100, drag: 1.5, size: rnd(4, 8), shrink: .5, life: rnd(.4, .75) });
        break;
      case 'electro':
        if (i % 4 === 0) emit({ kind: 'bolt', c: pal.main, x: ox, y: oy, vx: vx * 160 * v, vy: vy * 160 * v, drag: 4, rot: ang, size: rnd(26, 46), life: rnd(.12, .22) });
        else emit({ kind: 'streak', c: pal.core, c2: pal.main, x: ox, y: oy, vx: vx * 780 * v, vy: vy * 780 * v, drag: 4.5, size: rnd(1.4, 2.6), len: 40, life: rnd(.2, .45) });
        break;
      case 'cryo':
        if (i % 2 === 0) emit({ kind: 'shard', c: pal.main, c2: pal.deep, x: ox, y: oy, vx: vx * 420 * v, vy: vy * 420 * v, ay: 300, drag: 2.4, rot: ang, vr: rnd(-6, 6), size: rnd(8, 16), life: rnd(.45, .8) });
        else emit({ kind: 'dot', c: pal.core, x: ox, y: oy, vx: vx * 220 * v, vy: vy * 220 * v, drag: 2, size: rnd(3, 6), life: rnd(.4, .8) });
        break;
      case 'anemo':
        if (i % 2 === 0) emit({ kind: 'wisp', c: pal.main, x: ox, y: oy, vx: vx * 260 * v, vy: vy * 260 * v, drag: 2.5, rot: ang + Math.PI / 2, vr: rnd(5, 9) * (Math.random() < .5 ? 1 : -1), size: rnd(10, 22), grow: .8, life: rnd(.4, .7) });
        else emit({ kind: 'dot', c: pal.main, x: ox, y: oy, vx: vx * 380 * v, vy: vy * 380 * v, drag: 3, size: rnd(3, 6), life: rnd(.35, .6) });
        break;
      case 'geo':
        if (i % 2 === 0) emit({ kind: 'shard', c: pal.main, c2: pal.deep, thin: .55, x: ox, y: oy, vx: vx * 460 * v, vy: vy * 460 * v - 100, ay: 1100, drag: 1.4, rot: ang, vr: rnd(-8, 8), size: rnd(7, 13), life: rnd(.45, .8) });
        else emit({ kind: 'streak', c: pal.main, c2: pal.deep, x: ox, y: oy, vx: vx * 560 * v, vy: vy * 560 * v, drag: 3.4, size: rnd(1.6, 2.8), len: 30, life: rnd(.3, .55) });
        break;
      case 'dendro':
        if (i % 2 === 0) emit({ kind: 'leaf', c: mixRgb(pal.main, pal.deep, Math.random() * .5), x: ox, y: oy, vx: vx * 330 * v, vy: vy * 330 * v, ay: 160, drag: 2.6, rot: rnd(0, 6.3), vr: rnd(-7, 7), size: rnd(6, 11), life: rnd(.5, .95) });
        else emit({ kind: 'dot', c: pal.main, x: ox, y: oy, vx: vx * 260 * v, vy: vy * 260 * v - 40, drag: 2.4, size: rnd(3, 6), life: rnd(.4, .8) });
        break;
      default:                                         // 物理：白金色、橘色的火花（79.1 的橘色光痕）
        if (i % 3 === 0) emit({ kind: 'dot', c: pal.core, x: ox, y: oy, vx: vx * 260 * v, vy: vy * 260 * v, drag: 3, size: rnd(3, 6), life: rnd(.25, .5) });
        else emit({ kind: 'streak', c: [255, 214, 140], c2: pal.deep, x: ox, y: oy, vx: vx * 900 * v, vy: vy * 900 * v, drag: 3.6, size: rnd(2, 3.4), len: 70, life: rnd(.3, .55) });
    }
  }
}

/* ------------------------------------------------------------
   投射物：from → to 微彎的一道，頭是白熱的光團，後面拖著元素色的尾巴，沿路掉該元素的碎屑。
   回傳 Promise：到達目標（命中）的那一刻
   ------------------------------------------------------------ */
function afxProjectile(from, to, el, { power = 1, dur = .24, curve = .1, blade = 1, onHit = null } = {}) {
  const pal = afxPal(el);
  const dx = to.x - from.x, dy = to.y - from.y, dist = Math.hypot(dx, dy) || 1;
  const side = Math.random() < .5 ? -1 : 1;
  const cx = (from.x + to.x) / 2 - dy / dist * dist * curve * side;
  const cy = (from.y + to.y) / 2 + dx / dist * dist * curve * side;
  const at = u => { const v = 1 - u; return [v * v * from.x + 2 * v * u * cx + u * u * to.x, v * v * from.y + 2 * v * u * cy + u * u * to.y]; };
  const hit = afxPromise(dur * 1000);
  let landed = false;
  let lastU = 0;
  afxAdd({
    draw(ctx, t) {
      const k = Math.min(1, t / dur);
      const u = Math.pow(k, 1.35);                    // 越飛越快
      const tail = Math.max(0, u - .42 * (k < 1 ? 1 : Math.max(0, 1 - (t - dur) / .14)));
      if (k >= 1 && !landed) {
        landed = true;
        if (onHit) onHit();
        hit.done();
      }
      if (t > dur + .16) return false;
      /* 尾巴：從尾到頭一段段畫，越接近頭越粗、越亮 */
      const N = 16;
      const pts = Array.from({ length: N + 1 }, (_, i) => at(tail + (u - tail) * i / N));
      ctx.lineCap = 'round';
      if (el === 'electro') {
        for (let b = 0; b < 2; b++) afxBoltPath(ctx, pts[0][0], pts[0][1], pts[N][0], pts[N][1], 18 * power, pal.main, .9, 2.4 * power);
      } else {
        for (let i = 1; i <= N; i++) {
          const s = i / N;
          const fadeOut = k < 1 ? 1 : Math.max(0, 1 - (t - dur) / .16);
          ctx.globalAlpha = Math.pow(s, 1.6) * fadeOut * .55;
          ctx.strokeStyle = rgba(pal.deep, 1);
          ctx.lineWidth = (8 + 44 * Math.pow(s, 1.2)) * power;
          ctx.beginPath();
          ctx.moveTo(pts[i - 1][0], pts[i - 1][1]);
          ctx.lineTo(pts[i][0], pts[i][1]);
          ctx.stroke();
          ctx.globalAlpha = Math.pow(s, 1.4) * fadeOut;
          ctx.strokeStyle = rgba(mixRgb(pal.deep, pal.main, s), 1);
          ctx.lineWidth = (4 + 24 * Math.pow(s, 1.3)) * power;
          ctx.stroke();
          ctx.strokeStyle = rgba(pal.core, 1);
          ctx.lineWidth = (1.5 + 9 * Math.pow(s, 1.5)) * power;
          ctx.stroke();
        }
        if (el === 'anemo') {                          // 風：繞著主線的兩股螺旋
          for (const ph of [0, Math.PI]) {
            ctx.strokeStyle = rgba(pal.main, .9);
            ctx.lineWidth = 2.2 * power;
            ctx.beginPath();
            pts.forEach(([x, y], i) => {
              const nx = -dy / dist, ny = dx / dist;
              const off = Math.sin(i * .9 + t * 40 + ph) * 16 * power * (i / N);
              ctx[i ? 'lineTo' : 'moveTo'](x + nx * off, y + ny * off);
            });
            ctx.globalAlpha = .8;
            ctx.stroke();
          }
        }
      }
      if (k < 1) {
        const [hx, hy] = pts[N];
        const ang = Math.atan2(hy - pts[N - 2][1], hx - pts[N - 2][0]);
        afxDot(ctx, pal.deep, hx, hy, 92 * power, .55);
        afxBlade(ctx, pal.main, hx, hy, 40 * power, .95, ang, 1 + 1.4 * blade);
        afxBlade(ctx, pal.core, hx, hy, 18 * power, 1, ang, 1 + 1.8 * blade);
        /* 沿路掉碎屑 */
        const [px, py] = at(lastU);
        const back = Math.atan2(py - hy, px - hx);
        afxDebris(afxParts, hx, hy, el, { n: 2, speed: .35, spread: 8, dir: back, cone: 1.6 });
        lastU = u;
      }
      return true;
    },
  });
  return hit;
}


/* ------------------------------------------------------------
   命中：白熱閃光、放射的光線、衝擊環、碎屑。power 是大小（元素爆發 1.4、召喚物 .85…）
   ------------------------------------------------------------ */
function afxImpact(x, y, el, power = 1) {
  const pal = afxPal(el);
  const n = Math.round(9 + 5 * power);
  const rays = Array.from({ length: n }, (_, i) => ({
    a: (i / n) * Math.PI * 2 + rnd(-.25, .25), len: rnd(230, 430) * power * (i % 3 ? .72 : 1), w: rnd(30, 54) * power, d: rnd(0, .04),
  }));
  const flares = Array.from({ length: 6 }, () => ({ a: rnd(0, Math.PI * 2), len: rnd(140, 260) * power, w: rnd(10, 18) * power }));
  afxAdd({
    draw(ctx, t) {
      if (t > .7) return false;
      const f = t < .1 ? 1 : Math.max(0, 1 - (t - .1) / .34);
      const g = Math.min(1, t / .22);
      afxDot(ctx, pal.deep, x, y, (240 + 160 * g) * power, .75 * f);
      afxDot(ctx, pal.main, x, y, (170 + 90 * g) * power, f);
      afxDot(ctx, pal.core, x, y, (120 + 40 * g) * power, f);
      afxDot(ctx, [255, 255, 255], x, y, (90 + 20 * g) * power, f);
      afxDot(ctx, [255, 255, 255], x, y, 60 * power, f);
      for (const r of rays) {
        const k = Math.min(1, Math.max(0, (t - r.d) / .05));
        const fade = Math.max(0, 1 - (t - r.d - .05) / .28);
        if (k <= 0) continue;
        afxRay(ctx, x, y, r.a + t * .25, 12 * power, r.len * (.45 + .55 * k) * (1 + .2 * t), r.w * (1 - .55 * t), [255, 255, 255], pal.main, fade);
        afxRay(ctx, x, y, r.a + t * .25, 12 * power, r.len * .7 * (.45 + .55 * k), r.w * .45, [255, 255, 255], pal.core, fade);
      }
      for (const fl of flares) {                      // 外圈幾道細長的元素色火舌（79.07 的橘色光痕）
        const k = Math.min(1, t / .14);
        const fade = Math.max(0, 1 - (t - .06) / .4);
        afxRay(ctx, x + Math.cos(fl.a) * 60 * power * k, y + Math.sin(fl.a) * 60 * power * k, fl.a, 0, fl.len * (.4 + .6 * k), fl.w, pal.main, pal.deep, fade * .9);
      }
      const rk = Math.min(1, t / .45);
      ctx.globalAlpha = .9 * (1 - rk);
      ctx.strokeStyle = rgba(pal.main, 1);
      ctx.lineWidth = (22 * (1 - rk) + 2) * power;
      ctx.beginPath();
      ctx.arc(x, y, (40 + 190 * easeOut(rk)) * power, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = .8 * (1 - rk);
      ctx.strokeStyle = rgba(pal.core, 1);
      ctx.lineWidth = 4 * power;
      ctx.stroke();
      return true;
    },
  });
  afxDebris(afxParts, x, y, el, { n: Math.round(34 * power), speed: 1.25 * power, spread: 30 });
}

/* 穿透傷害：沒有投射物，目標上一團灰白的小閃光 */
function afxPierce(x, y) {
  afxAdd({
    draw(ctx, t) {
      if (t > .3) return false;
      const f = 1 - t / .3;
      afxDot(ctx, [220, 220, 230], x, y, 70 + 60 * t, .6 * f);
      afxDot(ctx, [255, 255, 255], x, y, 26, .9 * f);
      return true;
    },
  });
}

/* 召喚物、狀態發動：那張牌上先亮一團元素光、一圈環，向外濺出一點碎屑（234.93、246.0）。回傳 Promise：可以射出的時候 */
function afxCharge(x, y, el, power = 1) {
  const pal = afxPal(el);
  afxAdd({
    draw(ctx, t) {
      if (t > .42) return false;
      const k = Math.min(1, t / .16);
      const f = t < .2 ? 1 : 1 - (t - .2) / .22;
      afxDot(ctx, pal.deep, x, y, (40 + 60 * k) * power, .6 * f);
      afxDot(ctx, pal.main, x, y, (22 + 30 * k) * power, .9 * f);
      afxDot(ctx, pal.core, x, y, 12 * power, f);
      ctx.globalAlpha = .9 * f;
      ctx.strokeStyle = rgba(pal.main, 1);
      ctx.lineWidth = 3 * power;
      ctx.beginPath();
      ctx.arc(x, y, (14 + 56 * easeOut(Math.min(1, t / .3))) * power, 0, Math.PI * 2);
      ctx.stroke();
      return true;
    },
  });
  afxDebris(afxParts, x, y, el, { n: Math.round(16 * power), speed: .7 * power, spread: 16 });   // 246.0：召喚物上濺開的水花
  return new Promise(resolve => setTimeout(resolve, 170));
}

/* 治療：目標上一團綠光、往上飄的綠色光點和小星 */
function afxHeal(x, y) {
  const c = [150, 255, 140];
  afxAdd({
    draw(ctx, t) {
      if (t > .7) return false;
      const f = t < .15 ? t / .15 : 1 - (t - .15) / .55;
      afxDot(ctx, [90, 220, 110], x, y, 90 + 40 * t, .5 * f);
      afxDot(ctx, [230, 255, 220], x, y, 40, .55 * f);
      return true;
    },
  });
  for (let i = 0; i < 16; i++) {
    afxEmit({ kind: i % 3 ? 'dot' : 'star', c: i % 3 ? c : [230, 255, 210], x: x + rnd(-70, 70), y: y + rnd(-40, 90), vy: rnd(-160, -60), vx: rnd(-20, 20), drag: .6, rot: rnd(0, 1), vr: rnd(-2, 2), size: i % 3 ? rnd(3, 6) : rnd(7, 11), life: rnd(.6, 1), fadeIn: .15 });
  }
}

/* ------------------------------------------------------------
   金光（角色的效果發動，48.9–49.9）：三道金色光弧從外面旋進卡牌（0–0.42 秒）→ 卡牌一亮（0.3–0.8 秒）→
   金環擴散、邊框金光淡出（0.38–1.1 秒），四周散出小星。card 是 DOM 元素
   ------------------------------------------------------------ */
function afxGolden(card) {
  const b = stageBox(card);
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  const arcs = [0, 1, 2].map(i => ({ a0: rnd(0, Math.PI * 2) + i * Math.PI * 2 / 3, spin: rnd(4.4, 5.2), w: rnd(9, 13), r: rnd(.92, 1.08) }));
  const thin = [0, 1].map(i => ({ a0: rnd(0, Math.PI * 2) + i * Math.PI, spin: rnd(3.6, 4.2), w: 4, r: rnd(1.12, 1.25) }));
  const radius = Math.hypot(b.w, b.h) / 2;
  let sparkled = false;
  afxAdd({
    draw(ctx, t) {
      if (t > 1.05) return false;
      const P = AFX_GOLD;
      /* 旋進來的光弧 */
      if (t < .4) {
        const k = Math.min(1, t / .32);
        const e = 1 - Math.pow(1 - k, 2.2);
        const fade = t < .28 ? Math.min(1, t / .05) : Math.max(0, 1 - (t - .28) / .12);
        for (const arc of [...arcs, ...thin]) {
          const R = (radius * 2.1 - radius * 1.05 * e) * arc.r;
          const head = arc.a0 + arc.spin * e;
          const span = 2.1;
          const N = 30;
          ctx.lineCap = 'round';
          for (const [mul, col, al] of [[3.2, P.deep, .28], [1.5, P.main, .8], [.55, P.core, 1]]) {
            for (let i = 1; i <= N; i++) {
              const s1 = i / N;
              const a1 = head - span * (1 - (i - 1) / N), a2 = head - span * (1 - s1);
              ctx.globalAlpha = fade * al * Math.pow(s1, .9);
              ctx.strokeStyle = rgba(col, 1);
              ctx.lineWidth = Math.max(.6, arc.w * mul * Math.pow(s1, 1.1));
              ctx.beginPath();
              ctx.arc(x, y, R * (1 + .12 * (1 - s1)), a1, a2);
              ctx.stroke();
            }
          }
          afxDot(ctx, P.main, x + Math.cos(head) * R, y + Math.sin(head) * R, arc.w * 7, fade * .8);
          afxDot(ctx, P.core, x + Math.cos(head) * R, y + Math.sin(head) * R, arc.w * 3.4, fade);
        }
      }
      /* 卡牌一亮：整張變白金 */
      if (t > .22 && t < .75) {
        const k = (t - .22) / .53;
        const a = k < .2 ? k / .2 : 1 - (k - .2) / .8;
        const g = ctx.createRadialGradient(x, y, 0, x, y, b.h * .7);
        g.addColorStop(0, rgba([255, 255, 255], 1));
        g.addColorStop(.45, rgba(P.core, .95));
        g.addColorStop(1, rgba(P.main, .55));
        ctx.globalAlpha = Math.min(1, a * 1.05);
        ctx.fillStyle = g;
        afxRoundRect(ctx, b.x, b.y, b.w, b.h, b.w * .055);
        ctx.fill();
        afxDot(ctx, P.main, x, y, b.h * 1.05, a * .7);
        afxDot(ctx, P.core, x, y, b.h * .6, a * .6);
      }
      /* 金環擴散、邊框金光 */
      if (t > .3) {
        const k = Math.min(1, (t - .3) / .68);
        const e = easeOut(k);
        const R = radius * (.98 + .5 * e);
        for (const [w, c, al] of [[34 * (1 - k) + 8, P.deep, .3], [12 * (1 - k) + 2, P.main, .95], [3.2 * (1 - k) + 1, P.core, 1]]) {
          ctx.globalAlpha = al * (1 - k);
          ctx.strokeStyle = rgba(c, 1);
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.arc(x, y, R, 0, Math.PI * 2);
          ctx.stroke();
        }
        const bk = Math.min(1, (t - .3) / .72);
        for (const [w, c, al] of [[30, P.deep, .35], [12, P.main, .85], [3.4, P.core, 1]]) {
          ctx.globalAlpha = al * (1 - bk);
          ctx.strokeStyle = rgba(c, 1);
          ctx.lineWidth = w;
          afxRoundRect(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, b.w * .06);
          ctx.stroke();
        }
        if (!sparkled) {
          sparkled = true;
          for (let i = 0; i < 18; i++) {
            const ang = rnd(0, Math.PI * 2);
            afxEmit({ kind: 'star', c: i % 2 ? P.core : P.main, x: x + Math.cos(ang) * radius * rnd(.9, 1.2), y: y + Math.sin(ang) * radius * rnd(.9, 1.2), vx: Math.cos(ang) * rnd(20, 60), vy: Math.sin(ang) * rnd(20, 60) - 20, rot: rnd(0, 1), vr: rnd(-1.5, 1.5), size: rnd(5, 10), life: rnd(.5, .8), fadeIn: .2 });
          }
        }
      }
      return true;
    },
  });
  return new Promise(resolve => setTimeout(resolve, 440));
}

/* 狀態圖示發動：圖示上閃一下金色星光和小環（235.1） */
function afxGlint(node) {
  const b = stageBox(node);
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  afxAdd({
    draw(ctx, t) {
      if (t > .6) return false;
      const k = t / .6;
      const s = Math.sin(Math.PI * Math.min(1, k * 1.4));
      afxStar(ctx, x, y, 26 * s + 2, k * 1.2, AFX_GOLD.core, s);
      afxDot(ctx, AFX_GOLD.main, x, y, 34, .7 * s);
      ctx.globalAlpha = .8 * (1 - k);
      ctx.strokeStyle = rgba(AFX_GOLD.main, 1);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 8 + 34 * easeOut(k), 0, Math.PI * 2);
      ctx.stroke();
      return true;
    },
  });
}

/* 召喚物、支援的效果發動（不是攻擊時）：牌的邊框發出金光 */
function afxZoneGlow(node) {
  const b = stageBox(node);
  afxAdd({
    draw(ctx, t) {
      if (t > .8) return false;
      const a = t < .15 ? t / .15 : 1 - (t - .15) / .65;
      for (const [w, c, al] of [[16, AFX_GOLD.deep, .3], [6, AFX_GOLD.main, .8], [2, AFX_GOLD.core, 1]]) {
        ctx.globalAlpha = al * a;
        ctx.strokeStyle = rgba(c, 1);
        ctx.lineWidth = w;
        afxRoundRect(ctx, b.x - 1, b.y - 1, b.w + 2, b.h + 2, 8);
        ctx.stroke();
      }
      return true;
    },
  });
  for (let i = 0; i < 8; i++) {
    afxEmit({ kind: 'star', c: AFX_GOLD.core, x: b.x + rnd(0, b.w), y: b.y + rnd(0, b.h), vy: rnd(-50, -20), rot: rnd(0, 1), size: rnd(5, 8), life: rnd(.4, .7), fadeIn: .2 });
  }
}

/* ------------------------------------------------------------
   邊框特效（元素戰技、元素爆發的蓄力，63.6–64.0）：卡牌裡面放一張比卡牌大一圈的小 canvas，
   沿著邊框畫元素色的光，從邊框各處冒出該元素的粒子（火焰往上竄、泡泡、電弧、冰晶、風痕、岩片、葉子、白金光線）。
   回傳 { flash() 卡牌化成一團光（射出的那一刻）, stop() 慢慢收掉 }
   ------------------------------------------------------------ */
function afxBorder(card, el, power = 1) {
  const pal = afxPal(el);
  const P = 96;
  const w = card.offsetWidth, h = card.offsetHeight;
  const cv = make('canvas', 'afx-border', card);
  const res = Math.min(2, afxRes * 1.3);              // 卡牌會放大，畫細一點
  cv.width = Math.round((w + P * 2) * res);
  cv.height = Math.round((h + P * 2) * res);
  cv.style.left = `${-P}px`;
  cv.style.top = `${-P}px`;
  cv.style.width = `${w + P * 2}px`;
  cv.style.height = `${h + P * 2}px`;
  const ctx = cv.getContext('2d');
  const parts = [];
  const r = w * .055;
  const per = 2 * (w + h);
  /* 邊框上第 u（0～1）的位置和往外的方向 */
  const edge = u => {
    let d = u * per;
    if (d < w) return { x: P + d, y: P, nx: 0, ny: -1, side: 'top' };
    d -= w;
    if (d < h) return { x: P + w, y: P + d, nx: 1, ny: 0, side: 'right' };
    d -= h;
    if (d < w) return { x: P + w - d, y: P + h, nx: 0, ny: 1, side: 'bottom' };
    d -= w;
    return { x: P, y: P + h - d, nx: -1, ny: 0, side: 'left' };
  };
  const push = p => parts.push(Object.assign({ age: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 0, rot: 0, vr: 0, a: 1, sy: 1 }, p));
  const rate = { physical: 60, pyro: 140, hydro: 55, electro: 46, cryo: 50, anemo: 50, geo: 40, dendro: 52 }[el] || 60;
  let acc = 0;
  let stopAt = null;
  let flashAt = null;
  let arcClock = 0;
  const item = {
    remove() { cv.remove(); },
    draw(_, t, dt) {
      const ramp = Math.min(1, t / .25);
      const out = stopAt == null ? 1 : Math.max(0, 1 - (t - stopAt) / .3);
      if (stopAt != null && out <= 0 && !parts.length) return false;
      const a = Math.max(0, ramp * out * (.86 + .14 * Math.sin(t * 15)));
      ctx.setTransform(res, 0, 0, res, 0, 0);
      ctx.clearRect(0, 0, w + P * 2, h + P * 2);
      ctx.globalCompositeOperation = 'lighter';
      /* 邊框的光：外圈寬的深色、中間主色、裡面一條白 */
      for (const [lw, c, al] of [[34 * power, pal.deep, .26], [14 * power, pal.main, .6], [5 * power, pal.main, 1], [2, pal.core, 1]]) {
        ctx.globalAlpha = al * a;
        ctx.strokeStyle = rgba(c, 1);
        ctx.lineWidth = lw;
        afxRoundRect(ctx, P, P, w, h, r);
        ctx.stroke();
      }
      /* 卡面上一層淡淡的元素色（爆發更明顯） */
      ctx.globalAlpha = a * (.1 + .08 * power);
      ctx.fillStyle = rgba(pal.main, 1);
      afxRoundRect(ctx, P, P, w, h, r);
      ctx.fill();
      /* 射出：整張牌化成一團光 */
      if (flashAt != null && t - flashAt < .4) {
        const k = (t - flashAt) / .4;
        const g = ctx.createRadialGradient(P + w / 2, P + h / 2, 0, P + w / 2, P + h / 2, h * .7);
        g.addColorStop(0, rgba(pal.core, 1));
        g.addColorStop(.7, rgba(pal.main, .7));
        g.addColorStop(1, rgba(pal.deep, .3));
        ctx.globalAlpha = Math.max(0, 1 - k);
        ctx.fillStyle = g;
        afxRoundRect(ctx, P, P, w, h, r);
        ctx.fill();
      }
      /* 從邊框冒出的粒子 */
      if (stopAt == null) {
        acc += rate * power * dt;
        while (acc >= 1) {
          acc -= 1;
          afxBorderParticle(push, edge(Math.random()), el, pal, power);
        }
        if (el === 'electro') {                         // 雷：邊框上跳的電弧
          arcClock -= dt;
          if (arcClock <= 0) {
            arcClock = rnd(.03, .07);
            const u = Math.random();
            const p1 = edge(u), p2 = edge((u + rnd(.04, .1)) % 1);
            push({ kind: 'arc2', c: pal.main, x: p1.x + p1.nx * rnd(2, 10), y: p1.y + p1.ny * rnd(2, 10), x2: p2.x + p2.nx * rnd(2, 14), y2: p2.y + p2.ny * rnd(2, 14), size: 1, life: rnd(.06, .12) });
          }
        }
      }
      afxStep(parts, dt);
      for (const p of parts) if (p.kind === 'arc2') afxBoltPath(ctx, p.x, p.y, p.x2, p.y2, 9 * power, p.c, 1 - p.age / p.life, 1.4 * power);
      afxDrawParts(ctx, parts.filter(p => p.kind !== 'arc2'));
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      return true;
    },
  };
  afxAdd(item);
  return {
    flash() {
      flashAt = (performance.now() - item.t0) / 1000;
      for (let i = 0; i < 26 * power; i++) afxBorderParticle(push, edge(Math.random()), el, pal, power * 1.6);
    },
    stop() { if (stopAt == null) stopAt = (performance.now() - item.t0) / 1000; },
  };
}

/* 從邊框一點冒出的粒子（座標是卡牌裡那張小 canvas 的；e 是邊框上的點和往外的方向） */
function afxBorderParticle(push, e, el, pal, power) {
  const out = rnd(20, 70) * power;
  const tx = -e.ny, ty = e.nx;                        // 沿著邊框的方向
  switch (el) {
    case 'pyro':                                      // 火焰往上竄（卡牌的上方，跟著卡牌轉）
      push({ kind: 'flame', pal, x: e.x + e.nx * rnd(0, 6), y: e.y + e.ny * rnd(0, 6), vx: e.nx * out + rnd(-20, 20), vy: e.ny * out - rnd(70, 150) * power, ay: -120, drag: 1.5, size: rnd(9, 18) * power, shrink: .7, life: rnd(.35, .62) });
      if (Math.random() < .2) push({ kind: 'dot', c: pal.main, x: e.x, y: e.y, vx: e.nx * out * 1.5, vy: -rnd(120, 220), drag: 1, size: rnd(1.5, 3), life: rnd(.4, .8) });
      break;
    case 'hydro':
      if (Math.random() < .5) push({ kind: 'bubble', c: pal.main, x: e.x + e.nx * rnd(2, 12), y: e.y + e.ny * rnd(2, 12), vx: e.nx * out * .6, vy: e.ny * out * .6 - rnd(20, 60), drag: 1, size: rnd(3, 7) * power, life: rnd(.5, .9), fadeIn: .2 });
      else push({ kind: 'dot', c: pal.main, x: e.x, y: e.y, vx: tx * rnd(80, 160) * (Math.random() < .5 ? 1 : -1), vy: ty * rnd(80, 160), drag: 2, size: rnd(8, 14) * power, life: rnd(.3, .55), fadeIn: .3 });
      break;
    case 'electro':
      push({ kind: 'streak', c: pal.core, c2: pal.main, x: e.x, y: e.y, vx: e.nx * rnd(160, 320) + tx * rnd(-80, 80), vy: e.ny * rnd(160, 320) + ty * rnd(-80, 80), drag: 4, size: rnd(1.2, 2.2), len: 18, life: rnd(.12, .26) });
      break;
    case 'cryo':                                      // 冰晶從邊框往外長出來
      if (Math.random() < .6) push({ kind: 'shard', c: pal.main, c2: pal.deep, x: e.x, y: e.y, rot: Math.atan2(e.ny, e.nx) + rnd(-.5, .5), size: rnd(8, 18) * power, grow: .6, fadeIn: .25, hold: .4, life: rnd(.4, .7) });
      else push({ kind: 'dot', c: pal.core, x: e.x, y: e.y, vx: e.nx * out, vy: e.ny * out - 20, drag: 1.5, size: rnd(2, 4), life: rnd(.4, .8) });
      break;
    case 'anemo':                                     // 風痕沿著邊框繞
      push({ kind: 'wisp', c: pal.main, x: e.x + e.nx * rnd(6, 20), y: e.y + e.ny * rnd(6, 20), vx: tx * rnd(140, 260) + e.nx * 30, vy: ty * rnd(140, 260) + e.ny * 30, drag: 1.5, rot: Math.atan2(ty, tx), vr: rnd(4, 8), size: rnd(8, 16) * power, grow: .5, life: rnd(.3, .55), fadeIn: .2 });
      break;
    case 'geo':
      push({ kind: 'shard', c: pal.main, c2: pal.deep, thin: .55, x: e.x + e.nx * rnd(4, 14), y: e.y + e.ny * rnd(4, 14), vx: e.nx * out * .7, vy: e.ny * out * .7 - rnd(20, 50), drag: 1.5, rot: rnd(0, 6.3), vr: rnd(-4, 4), size: rnd(5, 10) * power, life: rnd(.45, .8), fadeIn: .2 });
      break;
    case 'dendro':
      if (Math.random() < .55) push({ kind: 'leaf', c: mixRgb(pal.main, pal.deep, Math.random() * .4), x: e.x, y: e.y, vx: e.nx * out + rnd(-20, 20), vy: e.ny * out - rnd(10, 40), drag: 1.2, rot: rnd(0, 6.3), vr: rnd(-5, 5), size: rnd(5, 9) * power, life: rnd(.5, .9), fadeIn: .15 });
      else push({ kind: 'dot', c: pal.main, x: e.x, y: e.y, vx: e.nx * out * .8, vy: e.ny * out * .8 - 30, drag: 1.5, size: rnd(2, 5), life: rnd(.4, .8) });
      break;
    default:                                          // 物理：白金色的細光往外射
      push({ kind: 'streak', c: [255, 250, 230], c2: pal.deep, x: e.x, y: e.y, vx: e.nx * rnd(150, 300), vy: e.ny * rnd(150, 300), drag: 3, size: rnd(1.2, 2.4), len: 26, life: rnd(.18, .34) });
      if (Math.random() < .15) push({ kind: 'star', c: pal.main, x: e.x + e.nx * 8, y: e.y + e.ny * 8, rot: rnd(0, 1), size: rnd(4, 7), life: rnd(.3, .5), fadeIn: .3 });
  }
}

/* ------------------------------------------------------------
   攻擊者卡牌的動作（第五輪逐格重看：78.2–79.3 普攻、63.4–64.67 和 406.8–407.6 戰技、217.6–218.9 和 192.4–194.3 爆發）
     attackAim：卡牌轉向目標——我方的牌「上緣」、對方的牌「下緣」對著目標（63.87 菈烏瑪往左上打：逆時針約 40°；
                78.47 雅珂達往右下打：逆時針約 45°），並往目標的反方向退
     attackWindup：普攻、戰技：抬起、放大到約 1.5 倍、往後退、轉向目標；戰技同時邊框冒出元素特效。
                   爆發：錄影裡卡牌不動（那段是卡面裡的動畫，照指示不做），只有邊框特效。回傳的 ready 是蓄力完成
     attackRelease：普攻：往目標揮、從卡牌中心射出（使用者指定的做法）；
                    戰技：整張牌化成元素板、翻轉著丟到目標，命中後從半路回來（throwRelease）；
                    爆發：白金閃光 → 原地化成元素板 → 風（和其他元素）兩顆光球繞大弧線匯到目標、水直接命中 → 泡泡、環（burstRelease）。
                    回傳的 Promise 在命中（該跳數字）時 resolve；w.returning 是卡牌回到原位
   ------------------------------------------------------------ */
/* 角色專屬的部分（照錄影）：雅珂達爆發的光球是貓掌（217.8）、菈烏瑪沒有傷害的爆發有鹿角紋章（335.2）、哥倫比婭被動的追加傷害是月環（409.7） */
const AFX_SIG = { Jahoda: { orb: 'paw' }, Lauma: { emblem: 'antler' }, Columbina: { passive: 'moon' } };
const afxSig = path => AFX_SIG[String(path || '').split('/').pop()] || {};

function attackAim(card, target) {
  const a = centerOf(card);
  const own = card.dataset.who !== '1';
  const b = target ? centerOf(target) : { x: a.x, y: a.y + (own ? -300 : 300) };
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const d = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const deg = (own ? Math.atan2(d.x, -d.y) : Math.atan2(-d.x, d.y)) * 180 / Math.PI;   // 順時針為正
  return { a, b, d, len, rot: Math.max(-60, Math.min(60, deg * .9)) };
}

function attackWindup(card, target, kind, el, path) {
  const aim = attackAim(card, target);
  /* hold：到位之後停多久才算蓄力完成（邊框繼續發光）。時間從橫幅亮起算（錄影 63.2）：
     戰技 +0.4 秒開始動、+0.53 秒到位、停到 +0.8 秒，接著化成元素板（+0.87）、命中（+1.13）；
     爆發錄影是卡面裡的動畫 1.3–1.9 秒（不做），這裡只留 1.2 秒的邊框蓄力 */
  const spec = {
    normal: { dur: 420, delay: 0, hold: 0, back: 150, scale: 1.45 },      // 78.27：退到很後面、放大約 1.5 倍
    skill: { dur: 170, delay: 380, hold: 200, back: 140, scale: 1.5 },     // 63.6–63.73 退、轉；64.0 化成元素板
    technique: { dur: 460, delay: 120, hold: 0, back: 100, scale: 1.3 },
    burst: { dur: 1000, delay: 180, hold: 0, back: 0, scale: 1.05, still: true },
  }[kind] || { dur: 460, delay: 120, hold: 0, back: 100, scale: 1.3 };
  const rot = spec.still ? 0 : aim.rot;
  const pose = { translate: `${-aim.d.x * spec.back}px ${-aim.d.y * spec.back}px`, rotate: `${rot}deg`, scale: `${spec.scale}` };
  card.style.zIndex = '25';
  const anim = card.animate([{ translate: '0px 0px', rotate: '0deg', scale: '1' }, pose], { duration: spec.dur, delay: spec.delay, easing: 'cubic-bezier(.2, .8, .3, 1)', fill: 'forwards' });
  const w = { card, aim, d: aim.d, pose, rot, back: spec.back, scale: spec.scale, anim, border: null, el, kind, path, ready: wait(spec.delay + spec.dur + spec.hold) };
  if (kind !== 'normal') w.borderTimer = setTimeout(() => { if (!w.released) w.border = afxBorder(card, el, kind === 'burst' ? 1.3 : 1); }, spec.delay);
  return w;
}

function attackRelease(w, target, el, opts = {}) {
  if (!target) { attackFinish(w); return wait(160); }
  if (w.kind === 'skill') return throwRelease(w, target, el);
  if (w.kind === 'burst') return burstRelease(w, target, el);
  return swingRelease(w, target, el, opts);
}

/* 普攻（和特技）：往目標揮出去（保持對準目標的角度），同時從卡牌中心射出投射物；命中後慢慢回到原位 */
function swingRelease(w, target, el, { power } = {}) {
  const { card, d, pose } = w;
  w.released = true;
  clearTimeout(w.borderTimer);
  if (w.border) w.border.flash();
  const from = centerOf(card);
  const to = centerOf(target);
  const lunge = Math.hypot(to.x - from.x, to.y - from.y) * (w.kind === 'normal' ? .55 : .45);
  const fly = w.kind === 'normal' ? 160 : 240;
  const swing = card.animate([
    pose,
    { translate: `${d.x * lunge}px ${d.y * lunge}px`, rotate: `${w.rot * .6}deg`, scale: '1.15', offset: fly / (fly + 520), easing: 'cubic-bezier(.2, .7, .3, 1)' },
    { translate: '0px 0px', rotate: '0deg', scale: '1' },
  ], { duration: fly + 520, easing: 'cubic-bezier(.5, 0, .9, .5)' });
  w.anim.cancel();
  w.returning = done(swing).then(() => { card.style.zIndex = ''; if (w.border) w.border.stop(); });
  return afxProjectile(from, to, el, {
    power: power || (w.kind === 'normal' ? .95 : 1.05), dur: w.kind === 'normal' ? .16 : .22, curve: .04, blade: w.kind === 'normal' ? .6 : 1,
    onHit: () => afxImpact(to.x, to.y, el, w.kind === 'normal' ? 1.5 : 1.15),   // 普攻的爆光最大（79.0 蓋住兩張牌）
  });
}

/* 元素戰技（64.0–64.67）：整張牌化成元素板（0.07 秒）→ 原位空掉、元素板一邊繞自己的直軸翻轉一邊飛到目標（0.21 秒，
   到的時候是側面的一條）→ 大爆光 → 牌從半路（約 45% 的地方）出現、斜著轉回原位 */
function throwRelease(w, target, el) {
  const { card, aim } = w;
  w.released = true;
  clearTimeout(w.borderTimer);
  if (w.border) w.border.stop();
  const slab = afxSlab(card, el);
  card.classList.add('is-thrown');
  const to = centerOf(target);
  const start = { x: -aim.d.x * w.back, y: -aim.d.y * w.back };
  const end = { x: to.x - aim.a.x, y: to.y - aim.a.y };
  const base = getComputedStyle(card).transform;   // 出戰角色本來就往前移 40px（CSS 的 transform），動畫的 transform 要接在後面
  const pre = base && base !== 'none' ? `${base} ` : '';
  const T0 = 70, T = 210;
  w.anim.cancel();
  const fly = card.animate([
    { translate: `${start.x}px ${start.y}px`, rotate: `${w.rot}deg`, scale: `${w.scale}`, transform: `${pre}perspective(1600px) rotateY(0deg)` },
    { translate: `${end.x}px ${end.y}px`, rotate: `${w.rot}deg`, scale: '.95', transform: `${pre}perspective(1600px) rotateY(-265deg)` },
  ], { duration: T, delay: T0, easing: 'cubic-bezier(.35, 0, .7, .75)', fill: 'both' });   // 64.07→64.27 大致等速、稍微加速
  const hit = afxPromise(T0 + T);
  afxThrowTrail(fly, aim.a, start, end, el, (T0 + T) / 1000, () => {
    afxImpact(to.x, to.y, el, 1.5);
    hit.done();
  });
  w.returning = hit.then(() => {
    slab.remove();
    card.classList.remove('is-thrown');
    fly.cancel();
    const mid = { x: end.x * .45, y: end.y * .45 };
    return done(card.animate([
      { translate: `${mid.x}px ${mid.y}px`, rotate: `${-w.rot * .5}deg`, scale: '1.12', opacity: 0 },
      { translate: `${mid.x * .82}px ${mid.y * .82}px`, rotate: `${-w.rot * .45}deg`, scale: '1.1', opacity: 1, offset: .12 },
      { translate: '0px 0px', rotate: '0deg', scale: '1', opacity: 1 },
    ], { duration: 400, easing: 'cubic-bezier(.25, .7, .3, 1)' }));
  }).then(() => { card.style.zIndex = ''; });
  return hit;
}

/* 元素爆發（217.7–218.9、193.6–194.3）：卡牌原地一團白金閃光、化成半透明的元素板（留到命中之後才淡回卡面）→
   水：攻擊者外面包一顆大水球、同時目標整張被水泡包住再炸開；其他元素：兩顆光球（雅珂達是貓掌）拖著緞帶從兩邊繞大弧線匯到目標 →
   光球＋泡泡 → 爆成帶輻條、星芒的環 */
function burstRelease(w, target, el) {
  const { card } = w;
  w.released = true;
  clearTimeout(w.borderTimer);
  afxFlash(card);
  const slab = afxSlab(card, el, true);
  const from = centerOf(card), to = centerOf(target);
  const hit = afxPromise(1300);
  setTimeout(() => {
    if (el === 'hydro') afxBurstSplash(card, target, () => hit.done());
    else afxBurstOrbs(from, to, el, afxSig(w.path).orb, () => afxBurstBloom(to.x, to.y, el, () => hit.done()));
  }, el === 'hydro' ? 180 : 60);                     // 水：193.67 化成元素板、193.87 才炸開；風：217.8 → 217.87 光球就出發
  w.returning = hit.then(() => wait(380)).then(() => {
    if (w.border) w.border.stop();
    const back = card.animate([w.pose, { translate: '0px 0px', rotate: '0deg', scale: '1' }], { duration: 320, easing: 'ease-out' });
    w.anim.cancel();
    return Promise.all([slab.fade(420), done(back)]);
  }).then(() => { card.style.zIndex = ''; });
  return hit;
}

/* 沒有傷害的技能（召喚、加狀態…）：戰技蓄力完一亮、回到原位；爆發照錄影 334.4–336.4（菈烏瑪）：白色光弧轉進卡牌 → 卡牌變白 →
   有紋章的角色在上方出現大紋章、慢慢淡掉 */
function attackFinish(w) {
  if (w.released) return w.returning;
  w.released = true;
  clearTimeout(w.borderTimer);
  const shown = w.kind === 'burst' ? afxBurstNoHit(w.card, w.el, afxSig(w.path).emblem) : null;
  if (w.border) { if (shown) w.border.stop(); else w.border.flash(); }
  const swing = w.card.animate([w.pose, { translate: '0px 0px', rotate: '0deg', scale: '1' }], { duration: 360, easing: 'cubic-bezier(.3, 0, .2, 1)' });
  w.anim.cancel();
  w.returning = Promise.all([done(swing), shown]).then(() => { w.card.style.zIndex = ''; if (w.border) w.border.stop(); });
  return w.returning;
}

/* ------------------------------------------------------------
   元素板（DOM，跟著卡牌一起動）：卡圖上蓋一層元素色的板子，生命值、充能還在上面（css/tcg/full-match.css 的 .afx-slab）
   ------------------------------------------------------------ */
function afxSlab(card, el, burst = false) {
  const face = card.querySelector('.card__face') || card;
  const node = make('span', `afx-slab afx-slab--${AFX_EL[el] ? el : 'physical'}${burst ? ' is-burst' : ''}`);
  face.insertBefore(node, face.querySelector('.card__hp'));
  const full = burst ? .84 : .96;
  node.animate([{ opacity: 0 }, { opacity: full }], { duration: burst ? 120 : 70, fill: 'forwards' });
  return {
    fade(ms = 300) { return done(node.animate([{ opacity: full }, { opacity: 0 }], { duration: ms, fill: 'forwards' })).then(() => node.remove()); },
    remove() { node.remove(); },
  };
}

/* 丟出去的元素板後面的光痕、沿路的碎屑：位置照卡牌動畫目前的進度算（和合成執行緒上的卡牌同一個時鐘） */
function afxThrowTrail(anim, home, start, end, el, arriveAt, onArrive) {
  const pal = afxPal(el);
  const hist = [];
  let arrived = false;
  afxAdd({
    draw(ctx, t) {
      const tm = anim.effect && anim.effect.getComputedTiming();
      const k = tm && tm.progress != null ? tm.progress : 1;
      const x = home.x + start.x + (end.x - start.x) * k, y = home.y + start.y + (end.y - start.y) * k;
      if (!arrived) {
        if (k > 0) hist.push({ x, y, t });
        if (t >= arriveAt) { arrived = true; onArrive(); }
      }
      while (hist.length && t - hist[0].t > .12) hist.shift();
      if (arrived && !hist.length) return false;
      ctx.lineCap = 'round';
      for (let i = 1; i < hist.length; i++) {
        const q = Math.max(0, 1 - (t - hist[i].t) / .12);
        ctx.beginPath();
        ctx.moveTo(hist[i - 1].x, hist[i - 1].y);
        ctx.lineTo(hist[i].x, hist[i].y);
        ctx.globalAlpha = .5 * q;
        ctx.strokeStyle = rgba(pal.deep, 1);
        ctx.lineWidth = 70 * q;
        ctx.stroke();
        ctx.globalAlpha = .75 * q;
        ctx.strokeStyle = rgba(pal.main, 1);
        ctx.lineWidth = 34 * q;
        ctx.stroke();
        ctx.globalAlpha = q;
        ctx.strokeStyle = rgba(pal.core, 1);
        ctx.lineWidth = 8 * q;
        ctx.stroke();
      }
      if (!arrived && k > 0) {
        afxDot(ctx, pal.main, x, y, 120, .4);
        afxDebris(afxParts, x, y, el, { n: 2, speed: .45, spread: 40 });
      }
      return true;
    },
  });
}

/* 沿著一串點、寬度從 w0 漸變到 w1 的形狀（緞帶、鹿角的枝）：建好路徑，由呼叫的地方填色或描邊；(ox, oy)、s 是位移和縮放；
   ease 大於 1 時前段維持寬、後段才收細 */
function afxTaperPath(ctx, pts, w0, w1, ox = 0, oy = 0, s = 1, ease = 1) {
  const L = [], Rt = [];
  pts.forEach(([x, y], i) => {
    const [x1, y1] = pts[Math.max(0, i - 1)], [x2, y2] = pts[Math.min(pts.length - 1, i + 1)];
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
    const w = (w0 + (w1 - w0) * Math.pow(i / Math.max(1, pts.length - 1), ease)) / 2;
    L.push([x - dy / len * w, y + dx / len * w]);
    Rt.push([x + dy / len * w, y - dx / len * w]);
  });
  ctx.beginPath();
  [...L, ...Rt.reverse()].forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](ox + x * s, oy + y * s));
  ctx.closePath();
}

/* 爆發開始：卡牌上一團白金閃光、一顆四角星（217.667–217.733） */
function afxFlash(card) {
  const b = stageBox(card);
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  afxAdd({
    draw(ctx, t) {
      if (t > .32) return false;
      const a = t < .06 ? t / .06 : Math.max(0, 1 - (t - .06) / .26);
      afxDot(ctx, AFX_GOLD.main, x, y, b.h * 1.1, a * .8);
      afxDot(ctx, AFX_GOLD.core, x, y, b.h * .7, a);
      afxDot(ctx, [255, 255, 255], x, y, b.h * .42, a);
      afxStar(ctx, x, y - b.h * .06, b.w * .5 * (1 + t * 1.5), .2, [255, 255, 255], a * .9);
      return true;
    },
  });
}

/* 貓掌（雅珂達的爆發，217.8–218.13）：大肉球＋四顆小肉球，實心的元素色、亮邊 */
function afxPaw(ctx, x, y, r, rot, pal, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = Math.min(1, a);
  ctx.fillStyle = rgba(mixRgb(pal.main, pal.deep, .45), 1);
  ctx.strokeStyle = rgba(pal.core, 1);
  ctx.lineWidth = r * .12;
  ctx.beginPath();
  ctx.ellipse(0, r * .28, r * .52, r * .42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  for (const [tx, ty, s] of [[-.62, -.22, .2], [-.24, -.56, .22], [.24, -.56, .22], [.62, -.22, .2]]) {
    ctx.beginPath();
    ctx.ellipse(tx * r, ty * r, s * r, s * r * 1.15, tx * .4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  ctx.globalCompositeOperation = 'lighter';
}

/* 爆發的兩顆光球：從攻擊者出發，沿著以「攻擊者–目標」為直徑的橢圓，一顆走一邊，同時到目標（217.8–218.2，約 0.42 秒）；
   後面拖著元素色的緞帶，沿路掉碎屑 */
function afxBurstOrbs(from, to, el, style, onArrive) {
  const pal = afxPal(el);
  const dx = to.x - from.x, dy = to.y - from.y, dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist, uy = dy / dist, vx = -uy, vy = ux;
  const mx = (from.x + to.x) / 2, my = (from.y + to.y) / 2;
  const A = dist / 2, B = Math.max(200, dist * .5);
  const at = (th, s) => [mx + ux * A * Math.cos(th) + vx * B * Math.sin(th) * s, my + uy * A * Math.cos(th) + vy * B * Math.sin(th) * s];
  const DUR = .42;
  let arrived = false;
  afxAdd({
    draw(ctx, t) {
      const k = Math.min(1, t / DUR);
      const e = k < .5 ? 2 * k * k : 1 - Math.pow(2 - 2 * k, 2) / 2;
      if (k >= 1 && !arrived) { arrived = true; onArrive(); }
      if (t > DUR + .3) return false;
      const fade = k < 1 ? 1 : Math.max(0, 1 - (t - DUR) / .3);
      const head = Math.PI * (1 - e);
      const tail = Math.min(Math.PI, head + Math.PI * .75);          // 緞帶一路拖回攻擊者附近（218.0）
      ctx.lineCap = 'round';
      for (const s of [1, -1]) {
        const N = 28;
        const pts = Array.from({ length: N + 1 }, (_, i) => at(tail + (head - tail) * i / N, s));   // 尾 → 頭
        afxTaperPath(ctx, pts, 8, 40);
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = fade * .72;
        ctx.fillStyle = rgba(mixRgb(pal.main, pal.core, .35), 1);
        ctx.fill();
        ctx.restore();
        ctx.globalAlpha = fade * .5;
        ctx.strokeStyle = rgba(pal.core, 1);
        ctx.lineWidth = 2.5;
        ctx.stroke();
        if (k < 1) {
          const [hx, hy] = pts[N];
          const [px, py] = pts[N - 2];
          const ang = Math.atan2(hy - py, hx - px);
          afxDot(ctx, pal.deep, hx, hy, 76, .45);
          afxDot(ctx, pal.main, hx, hy, 44, .8);
          if (style === 'paw') { afxDot(ctx, [255, 255, 255], hx, hy, 52, .55); afxPaw(ctx, hx, hy, 38, ang + Math.PI / 2, pal, 1); }
          else { afxDot(ctx, pal.core, hx, hy, 30, 1); afxDot(ctx, [255, 255, 255], hx, hy, 14, 1); }
          if (Math.random() < .7) afxDebris(afxParts, hx, hy, el, { n: 1, speed: .3, spread: 8 });
        }
      }
      return true;
    },
  });
}

/* 爆發的命中（218.27–218.6）：目標上一顆白黃的光球＋元素色的泡泡長大（0.14 秒）→ 爆成一圈帶輻條的環、往外射的星芒；
   約 0.22 秒時跳數字 */
function afxBurstBloom(x, y, el, onHit) {
  const pal = afxPal(el);
  const stars = Array.from({ length: 7 }, (_, i) => ({ a: (i / 7) * Math.PI * 2 + rnd(-.25, .25), len: rnd(70, 140), s: rnd(18, 28) }));
  let popped = false, hitDone = false;
  afxAdd({
    draw(ctx, t) {
      if (t > 1.15) return false;
      if (t < .2) {                                    // 光球＋泡泡
        const k = Math.min(1, t / .14);
        const f = t < .14 ? 1 : 1 - (t - .14) / .06;
        const R = 100 + 60 * easeOut(k);
        const g = ctx.createRadialGradient(x, y, 0, x, y, R);
        g.addColorStop(0, rgba(pal.main, .3));
        g.addColorStop(.7, rgba(pal.main, .45));
        g.addColorStop(.92, rgba(pal.core, .9));
        g.addColorStop(1, rgba(pal.main, .15));
        ctx.globalAlpha = f;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, R, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = .9 * f;
        ctx.strokeStyle = rgba(pal.core, 1);
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.globalAlpha = f;                           // 左上的反光
        ctx.strokeStyle = rgba([255, 255, 255], 1);
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x, y, R * .8, Math.PI * 1.1, Math.PI * 1.4);
        ctx.stroke();
        afxDot(ctx, [255, 246, 196], x, y, 80 * (.6 + .4 * k), f);
        afxDot(ctx, [255, 255, 255], x, y, 40, f);
      }
      if (t >= .14) {                                  // 爆開：環、輻條、星芒
        if (!popped) { popped = true; afxDebris(afxParts, x, y, el, { n: 30, speed: 1.15, spread: 46 }); }
        const k = Math.min(1, (t - .14) / .55);
        const R = 136 + 120 * easeOut(k);
        const f = 1 - k;
        const haze = Math.max(0, 1 - (t - .14) / .95);  // 爆開後留下的青色霧（218.53–218.9 目標整張被染成青色），用一般混色才染得上去
        const hg = ctx.createRadialGradient(x, y, 0, x, y, 270);
        hg.addColorStop(0, rgba(pal.deep, .5 * haze));
        hg.addColorStop(.6, rgba(pal.deep, .32 * haze));
        hg.addColorStop(1, rgba(pal.deep, 0));
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.fillStyle = hg;
        ctx.fillRect(x - 270, y - 270, 540, 540);
        ctx.restore();
        for (const [lw, c, al] of [[26 * f + 4, pal.deep, .35], [9 * f + 2, pal.main, .85], [2.6, pal.core, 1]]) {
          ctx.globalAlpha = al * f;
          ctx.strokeStyle = rgba(c, 1);
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.arc(x, y, R, 0, Math.PI * 2);
          ctx.stroke();
        }
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2 + k * .5;
          afxRay(ctx, x + Math.cos(a) * (R - 22), y + Math.sin(a) * (R - 22), a, 0, 30 * f + 8, 7, pal.core, pal.main, f);
        }
        for (const s of stars) {
          const r = R * .75 + s.len * easeOut(k);
          afxStar(ctx, x + Math.cos(s.a) * r, y + Math.sin(s.a) * r, s.s * (1 - .4 * k), s.a, [255, 255, 255], f);
          afxRay(ctx, x + Math.cos(s.a) * r, y + Math.sin(s.a) * r, s.a + Math.PI, 0, s.len * .8 * f, 8, [255, 255, 255], pal.main, f * .8);
        }
      }
      if (!hitDone && t >= .16) { hitDone = true; onHit(); }
      return true;
    },
  });
}

/* 水的爆發（芙寧娜，193.87–194.3）：沒有飛行物——攻擊者外面包一顆大水球（左邊一道亮的弦月、往上飄的泡泡），
   同時目標整張被亮白的水泡包住，0.07 秒後炸開成上下的水晶尖刺、水花 */
function afxBurstSplash(card, target, onHit) {
  const pal = afxPal('hydro');
  const a = stageBox(card), b = stageBox(target);
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  const spikes = Array.from({ length: 14 }, (_, i) => ({ a: (i % 2 ? -Math.PI / 2 : Math.PI / 2) + rnd(-.6, .6), len: rnd(200, 360), w: rnd(20, 36) }));
  let burst = false, hitDone = false;
  afxAdd({
    draw(ctx, t) {
      if (t > 1.15) return false;
      /* 攻擊者外面的大水球 */
      const sk = Math.min(1, t / .12), sf = t < .5 ? 1 : Math.max(0, 1 - (t - .5) / .6);
      const R = a.h * (.78 + .1 * easeOut(sk));
      const g = ctx.createRadialGradient(ax, ay, R * .2, ax, ay, R);
      g.addColorStop(0, 'rgba(56, 132, 226, .28)');
      g.addColorStop(.7, 'rgba(70, 150, 236, .42)');
      g.addColorStop(1, 'rgba(120, 196, 255, .6)');
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = sk * sf;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ax, ay, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = .6 * sk * sf;
      ctx.strokeStyle = rgba(pal.main, 1);
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.globalAlpha = sk * sf;
      ctx.strokeStyle = rgba(pal.core, 1);
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ax, ay, R * .92, Math.PI * .62, Math.PI * 1.22);
      ctx.stroke();
      afxStar(ctx, ax - R * 1.02, ay + R * .12, 24 * sk, 0, [255, 255, 255], sk * sf);
      /* 目標：整張被水泡包住 → 炸開 */
      if (t < .3) {                                    // 193.93–194.13：一大團亮的藍白光（比卡牌大）
        const f = t < .08 ? Math.min(1, t / .03) : Math.max(0, 1 - (t - .08) / .22);
        afxDot(ctx, pal.main, bx, by, b.h * 1.45, .6 * f);
        afxDot(ctx, pal.core, bx, by, b.h * 1.1, .85 * f);
        afxDot(ctx, [255, 255, 255], bx, by, b.h * .75, f);
      }
      if (t < .15) {
        const f = t < .08 ? Math.min(1, t / .03) : Math.max(0, 1 - (t - .08) / .07);
        const gg = ctx.createRadialGradient(bx, by, 0, bx, by, b.h * .75);
        gg.addColorStop(0, rgba([255, 255, 255], 1));
        gg.addColorStop(.55, rgba(pal.core, .9));
        gg.addColorStop(1, rgba(pal.main, .35));
        ctx.globalAlpha = f;
        ctx.fillStyle = gg;
        afxRoundRect(ctx, bx - b.w * .72, by - b.h * .6, b.w * 1.44, b.h * 1.2, b.w * .38);
        ctx.fill();
        afxRay(ctx, bx, by, -Math.PI / 2, 0, b.h * .95, 12, [255, 255, 255], pal.core, f);
        afxRay(ctx, bx, by, Math.PI / 2, 0, b.h * .95, 12, [255, 255, 255], pal.core, f);
      }
      if (t >= .08) {
        if (!burst) {
          burst = true;
          afxDebris(afxParts, bx, by, 'hydro', { n: 44, speed: 1.35, spread: 56 });
          for (let i = 0; i < 18; i++) afxEmit({ kind: 'bubble', c: pal.main, x: ax + rnd(-a.w * .7, a.w * .7), y: ay + rnd(-a.h * .3, a.h * .5), vy: rnd(-95, -30), vx: rnd(-15, 15), size: rnd(4, 10), life: rnd(.6, 1.1), fadeIn: .2 });
        }
        const k = Math.min(1, (t - .08) / .62), f = 1 - k;
        afxDot(ctx, pal.main, bx, by, b.h * (.62 + .3 * k), .55 * f);
        afxDot(ctx, pal.core, bx, by, b.h * .3, .7 * f);
        for (const s of spikes) {
          afxRay(ctx, bx, by, s.a, 20, s.len * (.55 + .45 * easeOut(k)), s.w * f + 3, [255, 255, 255], pal.main, f);
        }
        ctx.globalAlpha = .8 * f;
        ctx.strokeStyle = rgba(pal.core, 1);
        ctx.lineWidth = 10 * f + 2;
        ctx.beginPath();
        ctx.ellipse(bx, by, b.w * (.7 + .5 * easeOut(k)), b.h * (.5 + .3 * easeOut(k)), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (!hitDone) { hitDone = true; onHit(); }
      return true;
    },
  });
}

/* 沒有傷害的爆發（菈烏瑪，334.4–336.4）：白色光弧從外面旋進卡牌（0–0.45 秒）→ 卡牌變白、一圈白光（0.35–0.7）→
   上方出現一大片半透明的紋章（菈烏瑪是綠色的鹿角＋中間一彎弦月），約 1.3 秒淡掉。回傳 Promise：紋章亮起來的時候 */
function afxBurstNoHit(card, el, emblem) {
  const b = stageBox(card);
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  const radius = Math.hypot(b.w, b.h) / 2;
  const P = { core: [255, 255, 255], main: [236, 242, 230], deep: [190, 206, 186] };
  const pal = afxPal(el);
  const arcs = [0, 1, 2].map(i => ({ a0: rnd(0, Math.PI * 2) + i * Math.PI * 2 / 3, spin: rnd(4, 4.8), w: rnd(10, 14), r: rnd(.95, 1.1) }));
  let burst = false;
  afxAdd({
    draw(ctx, t) {
      if (t > 1.95) return false;
      if (t < .5) {                                    // 旋進來的白色光弧
        const k = Math.min(1, t / .42);
        const e = 1 - Math.pow(1 - k, 2.2);
        const fade = t < .36 ? Math.min(1, t / .06) : Math.max(0, 1 - (t - .36) / .14);
        for (const arc of arcs) {
          const R = (radius * 2.3 - radius * 1.2 * e) * arc.r;
          const head = arc.a0 + arc.spin * e;
          const N = 26;
          ctx.lineCap = 'round';
          for (const [mul, col, al] of [[3, P.deep, .25], [1.4, P.main, .75], [.5, P.core, 1]]) {
            for (let i = 1; i <= N; i++) {
              const s1 = i / N;
              ctx.globalAlpha = fade * al * s1;
              ctx.strokeStyle = rgba(col, 1);
              ctx.lineWidth = Math.max(.6, arc.w * mul * s1);
              ctx.beginPath();
              ctx.arc(x, y, R * (1 + .1 * (1 - s1)), head - 2.2 * (1 - (i - 1) / N), head - 2.2 * (1 - s1));
              ctx.stroke();
            }
          }
          afxDot(ctx, P.core, x + Math.cos(head) * R, y + Math.sin(head) * R, arc.w * 3.4, fade);
        }
      }
      if (t > .32 && t < .9) {                         // 卡牌變白、一圈白光
        const k = (t - .32) / .58;
        const a = k < .3 ? k / .3 : 1 - (k - .3) / .7;
        ctx.globalAlpha = a * .62;
        ctx.fillStyle = rgba([255, 255, 255], 1);
        afxRoundRect(ctx, b.x, b.y, b.w, b.h, b.w * .055);
        ctx.fill();
        afxDot(ctx, P.main, x, y, b.h * 1.1, a * .55);
        ctx.globalAlpha = a * .8;
        ctx.strokeStyle = rgba(P.core, 1);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(x, y, radius * (1.05 + .25 * k), 0, Math.PI * 2);
        ctx.stroke();
      }
      if (t > .45 && t < 1.05) {                       // 一大團溫暖的白光，蓋過旁邊的牌
        const k = (t - .45) / .6;
        const a = k < .25 ? k / .25 : 1 - (k - .25) / .75;
        afxDot(ctx, [255, 236, 196], x, y - b.h * .08, b.h * 1.9, a * .6);
        afxDot(ctx, [255, 252, 238], x, y - b.h * .08, b.h * 1.05, a * .55);
      }
      if (t > .55 && !burst) {
        burst = true;
        for (let i = 0; i < 18; i++) afxEmit({ kind: 'dot', c: pal.main, x: x + rnd(-260, 260), y: b.y + rnd(-160, 40), vy: rnd(-30, 10), vx: rnd(-20, 20), size: rnd(18, 34), life: rnd(.9, 1.4), fadeIn: .3, a: .35 });
      }
      if (t > .55 && emblem === 'antler') {            // 鹿角紋章（335.2–336.2）
        const k = (t - .55) / 1.3;
        const a = k < .1 ? k / .1 : k < .55 ? 1 : Math.max(0, 1 - (k - .55) / .45);
        afxAntler(ctx, x, b.y - 85, 1 + .04 * k, a);
      } else if (t > .55 && t < 1.6) {                 // 沒有專屬紋章：元素色的光環慢慢擴散
        const k = (t - .55) / 1.05;
        ctx.globalAlpha = (1 - k) * .8;
        ctx.strokeStyle = rgba(pal.main, 1);
        ctx.lineWidth = 8 * (1 - k) + 2;
        ctx.beginPath();
        ctx.arc(x, y, radius * (1.1 + .6 * easeOut(k)), 0, Math.PI * 2);
        ctx.stroke();
      }
      return true;
    },
  });
  return wait(780);
}

/* 菈烏瑪的鹿角紋章（335.3–335.6 放大量的，座標是舞台 px、原點在弦月）：中間一彎弦月，外面一對像豎琴的角圍著，下面一根莖伸進卡牌；
   左右各一枝往外橫掃的主枝，上面幾根往上長的分岔（最中間那對最高、伸到對方牌的高度）；卡牌左邊一道新月形的鉤、右邊一道 Y 形的鉤。
   不太透明的薄荷綠、外圈一層光，枝的中線一道亮線 */
function afxAntler(ctx, cx, cy, s, a) {
  if (a <= .01) return;
  const bez = (p0, p1, p2, p3, n = 22) => Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n, v = 1 - u;
    return [v * v * v * p0[0] + 3 * v * v * u * p1[0] + 3 * v * u * u * p2[0] + u * u * u * p3[0], v * v * v * p0[1] + 3 * v * v * u * p1[1] + 3 * v * u * u * p2[1] + u * u * u * p3[1]];
  });
  const shapes = [
    [bez([0, 175], [0, 132], [0, 96], [0, 54]), 10, 30],                               // 莖
    [bez([-250, 150], [-306, 190], [-292, 272], [-238, 302]), 28, 3],                  // 左邊的新月鉤
    [bez([192, 214], [174, 160], [200, 120], [238, 94]), 24, 3],                       // 右邊的 Y 形鉤
    [bez([188, 168], [170, 150], [156, 130], [148, 112]), 14, 3],
  ];
  for (const m of [1, -1]) {
    const X = v => v * m;
    shapes.push(
      [bez([X(14), 68], [X(94), 60], [X(98), -34], [X(44), -90]), 34, 4],             // 豎琴形的角
      [bez([X(44), 58], [X(150), 58], [X(270), 40], [X(392), 10]), 34, 3],             // 往外橫掃的主枝
      [bez([X(52), -62], [X(64), -132], [X(88), -182], [X(120), -228]), 24, 3],        // 最中間、最高的分岔
      [bez([X(112), 56], [X(128), -20], [X(152), -92], [X(146), -152]), 26, 3],
      [bez([X(196), 50], [X(214), 0], [X(248), -40], [X(264), -90]), 22, 3],
      [bez([X(288), 34], [X(312), 10], [X(346), -6], [X(378), -42]), 18, 2.5],
    );
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = a * .9;
  ctx.fillStyle = 'rgb(168, 244, 218)';
  ctx.shadowColor = 'rgba(70, 214, 160, 1)';
  ctx.shadowBlur = 26 * s * afxRes;                   // shadowBlur 不跟著座標縮放
  for (const [pts, w0, w1] of shapes) { afxTaperPath(ctx, pts, w0, w1, cx, cy, s, 2); ctx.fill(); }
  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'lighter';           // 枝的中線一道亮線
  ctx.globalAlpha = a * .25;
  ctx.strokeStyle = 'rgb(200, 255, 232)';
  ctx.lineCap = 'round';
  for (const [pts, w0, w1] of shapes) {
    ctx.lineWidth = Math.max(1.5, Math.min(w0, w1) * 1.2) * s;
    ctx.beginPath();
    pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](cx + x * s, cy + y * s));
    ctx.stroke();
  }
  /* 中間的弦月 */
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = a * .95;
  ctx.fillStyle = 'rgb(236, 255, 248)';
  ctx.beginPath();
  ctx.arc(cx, cy, 28 * s, 0, Math.PI * 2);
  ctx.moveTo(cx + 34 * s, cy - 9 * s);
  ctx.arc(cx + 12 * s, cy - 9 * s, 22 * s, 0, Math.PI * 2, true);
  ctx.fill('evenodd');
  ctx.restore();
  afxDot(ctx, [140, 240, 200], cx, cy, 80 * s, a * .4);
}

/* 哥倫比婭被動的追加傷害（409.6–410.2）：目標外圍一大圈藍白的月環（左上一彎粗的新月）、幾道繞著的光線 →
   目標上方一團青白色的閃光。回傳 Promise：閃光（該命中）的時候 */
function afxMoonRing(card) {
  const b = stageBox(card);
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  const M = { core: [240, 252, 255], main: [150, 214, 255], deep: [70, 126, 240] };
  const R = b.h * 1.15;                                // 409.83：環比卡牌大很多，跨過旁邊的牌
  const cy0 = y - b.h * .02;
  const streaks = Array.from({ length: 6 }, (_, i) => ({ a0: -Math.PI * .1 + i * .45 + rnd(-.2, .2), r: R * rnd(.9, 1.25), span: rnd(.8, 1.5) }));
  const hit = afxPromise(560);
  let flashed = false;
  afxAdd({
    draw(ctx, t) {
      if (t > 1.05) return false;
      const fade = t < .7 ? 1 : Math.max(0, 1 - (t - .7) / .35);
      for (const s of streaks) {                       // 繞著的光線（409.7）
        const k = Math.min(1, t / .3);
        const head = s.a0 - 2.4 * easeOut(k);
        ctx.globalAlpha = .85 * fade * (t < .45 ? 1 : Math.max(0, 1 - (t - .45) / .2));
        ctx.strokeStyle = rgba(M.core, 1);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(x, cy0, s.r, head, head + s.span);
        ctx.stroke();
      }
      if (t > .08) {                                   // 月環＋新月（409.77–409.97）
        const k = Math.min(1, (t - .08) / .25);
        const rr = R * (.92 + .08 * easeOut(k));
        for (const [r2, lw, c, al] of [[rr, 22, M.deep, .3], [rr, 6, M.main, .85], [rr, 2, M.core, 1], [rr * 1.08, 2.4, M.main, .6], [rr * .9, 1.6, M.core, .45]]) {
          ctx.globalAlpha = al * k * fade;
          ctx.strokeStyle = rgba(c, 1);
          ctx.lineWidth = lw;
          ctx.beginPath();
          ctx.arc(x, cy0, r2, 0, Math.PI * 2);
          ctx.stroke();
        }
        const mx = x + Math.cos(-2) * rr, my = cy0 + Math.sin(-2) * rr;   // 左上一彎粗的新月（409.83）：開口朝右上
        afxDot(ctx, M.main, mx, my, 120, .5 * k * fade);
        ctx.globalAlpha = .95 * k * fade;
        ctx.fillStyle = rgba(M.core, 1);
        ctx.beginPath();
        ctx.arc(mx, my, 50, 0, Math.PI * 2);
        ctx.moveTo(mx + 26 + 44, my - 12);
        ctx.arc(mx + 26, my - 12, 44, 0, Math.PI * 2, true);
        ctx.fill('evenodd');
      }
      if (t > .5) {                                    // 上方一團青白色的閃光（410.03–410.17）
        if (!flashed) { flashed = true; hit.done(); }
        const k = Math.min(1, (t - .5) / .45);
        const f = k < .2 ? k / .2 : 1 - (k - .2) / .8;
        const fy = b.y - b.h * .3;                     // 閃光在目標上方（410.17：對方的牌在上排時就在畫面頂端）
        afxDot(ctx, M.deep, x, fy, 480, .6 * f);       // 410.1：一大團幾乎全白的光，半徑兩百多 px
        afxDot(ctx, M.main, x, fy, 400, f);
        afxDot(ctx, M.core, x, fy, 330, f);
        afxDot(ctx, [255, 255, 255], x, fy, 280, f);
        afxDot(ctx, [255, 255, 255], x, fy, 180, f);
        afxDot(ctx, [255, 255, 255], x, fy, 100, f);
        afxStar(ctx, x, fy, 220 * (.6 + .4 * f), .1, [255, 255, 255], f);
        for (let i = 0; i < 10; i++) afxRay(ctx, x, fy, i / 10 * Math.PI * 2 + .2, 30, 260 * (.5 + .5 * f), 18, [255, 255, 255], M.main, f * .8);
      }
      return true;
    },
  });
  return hit;
}

/* ------------------------------------------------------------
   打出的牌（104.7–105.7、110.8–111.7）：一張白金色的光牌（上方一道光柱）→ 0.25 秒露出牌面、邊框一圈金光 →
   結束時整張再變成白金色 → 只剩金色外框、裡面閃著金點，淡出。el 是飛行層上那張大卡（DOM），每一幀照它的位置畫。
   回傳 { reveal() 露出牌面, vanish() 化成光消失（Promise：白光蓋住後就可以移除 DOM 的時候）}
   ------------------------------------------------------------ */
function afxCardLight(el) {
  const P = AFX_GOLD;
  let revealAt = null, vanishAt = null, hiddenDone = null, sparkled = false;
  const sparks = [];
  const item = afxAdd({
    draw(ctx, t) {
      const b = el.isConnected ? stageBox(el) : item.last;
      if (!b) return false;
      item.last = b;
      const r = b.w * .055;
      /* 白金色蓋住牌面的程度：出現時 1，露出時 1→0，消失時 0→1 */
      let cover = 1;
      if (revealAt != null) cover = Math.max(0, 1 - (t - revealAt) / .25);
      if (vanishAt != null) cover = Math.min(1, (t - vanishAt) / .14);
      const gone = vanishAt != null && t - vanishAt > .14;
      if (gone && !hiddenDone) { el.style.visibility = 'hidden'; hiddenDone = t; }
      if (gone && t - hiddenDone > .5) return false;
      /* 出現時的光柱（104.8）：從上方斜照下來 */
      if (t < .5) {
        const a = t < .1 ? t / .1 : 1 - (t - .1) / .4;
        const g = ctx.createLinearGradient(b.x, b.y - 520, b.x, b.y + b.h * .6);
        g.addColorStop(0, rgba(P.main, 0));
        g.addColorStop(.6, rgba(P.core, .55));
        g.addColorStop(1, rgba([255, 255, 255], 0));
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(b.x + b.w * .15, b.y - 520);
        ctx.lineTo(b.x + b.w * .85, b.y - 520);
        ctx.lineTo(b.x + b.w * 1.05, b.y + b.h * .6);
        ctx.lineTo(b.x - b.w * .05, b.y + b.h * .6);
        ctx.closePath();
        ctx.fill();
      }
      /* 牌面上的白金光 */
      if (!gone && cover > .01) {
        const g = ctx.createRadialGradient(b.x + b.w / 2, b.y + b.h / 2, 0, b.x + b.w / 2, b.y + b.h / 2, b.h * .7);
        g.addColorStop(0, rgba([255, 255, 255], 1));
        g.addColorStop(.55, rgba(P.core, 1));
        g.addColorStop(1, rgba(P.main, .9));
        ctx.globalAlpha = cover;
        ctx.fillStyle = g;
        afxRoundRect(ctx, b.x, b.y, b.w, b.h, r);
        ctx.fill();
        afxDot(ctx, P.main, b.x + b.w / 2, b.y + b.h / 2, b.h * .75, cover * .6);
      }
      /* 邊框的金光（一直都在，慢慢呼吸）；消失之後只剩外框淡出 */
      const settle = revealAt == null ? 1 : Math.max(.3, 1 - Math.max(0, t - revealAt - .25) / .45);
      const edge = gone ? Math.max(0, 1 - (t - hiddenDone) / .45) : vanishAt != null ? 1 : settle * (.85 + .15 * Math.sin(t * 7));
      for (const [w, c, al] of [[28, P.deep, .32], [11, P.main, .8], [3.2, P.core, 1]]) {
        ctx.globalAlpha = al * edge;
        ctx.strokeStyle = rgba(c, 1);
        ctx.lineWidth = w;
        afxRoundRect(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, r);
        ctx.stroke();
      }
      /* 消失：外框裡閃著的金點（105.6） */
      if (gone) {
        if (!sparkled) {
          sparkled = true;
          for (let i = 0; i < 26; i++) sparks.push({ x: b.x + rnd(.08, .92) * b.w, y: b.y + rnd(.06, .94) * b.h, s: rnd(5, 12), d: rnd(0, .25), rot: rnd(0, 1) });
        }
        for (const p of sparks) {
          const k = (t - hiddenDone - p.d) / .35;
          if (k < 0 || k > 1) continue;
          const a = Math.sin(Math.PI * k);
          afxStar(ctx, p.x, p.y - k * 18, p.s * a, p.rot, P.core, a);
          afxDot(ctx, P.main, p.x, p.y - k * 18, p.s * 2.2, a * .5);
        }
      }
      return true;
    },
  });
  return {
    reveal() { revealAt = (performance.now() - item.t0) / 1000; return wait(250); },
    vanish() { vanishAt = (performance.now() - item.t0) / 1000; return wait(160); },
  };
}

/* 事件牌作用在角色上（105.9–106.2）：角色牌邊上冒出兩三顆大的金色四角星、邊框亮一圈金光 */
function afxTargetSpark(card) {
  const b = stageBox(card);
  const stars = Array.from({ length: 3 }, (_, i) => {
    const side = i % 2 ? 1 : 0;
    return { x: b.x + (side ? b.w * rnd(.8, 1.05) : b.w * rnd(-.05, .2)), y: b.y + b.h * rnd(.2, .8), s: rnd(26, 40), d: i * .07 };
  });
  afxAdd({
    draw(ctx, t) {
      if (t > .9) return false;
      for (const st of stars) {
        const k = (t - st.d) / .55;
        if (k < 0 || k > 1) continue;
        const a = Math.sin(Math.PI * Math.min(1, k * 1.3));
        afxDot(ctx, [255, 170, 60], st.x, st.y, st.s * 2.4, a * .7);
        afxStar(ctx, st.x, st.y, st.s * (.6 + .5 * a), k * .8, AFX_GOLD.core, a);
        afxRay(ctx, st.x, st.y, 0, 0, st.s * 2.6 * a, 6, [255, 255, 255], AFX_GOLD.main, a);
        afxRay(ctx, st.x, st.y, Math.PI, 0, st.s * 2.6 * a, 6, [255, 255, 255], AFX_GOLD.main, a);
      }
      const e = t < .2 ? t / .2 : Math.max(0, 1 - (t - .2) / .6);
      for (const [w, c, al] of [[22, AFX_GOLD.deep, .3], [8, AFX_GOLD.main, .8], [2.4, AFX_GOLD.core, 1]]) {
        ctx.globalAlpha = al * e;
        ctx.strokeStyle = rgba(c, 1);
        ctx.lineWidth = w;
        afxRoundRect(ctx, b.x - 2, b.y - 2, b.w + 4, b.h + 4, b.w * .055);
        ctx.stroke();
      }
      return true;
    },
  });
}

/* 召喚物、支援出現在牌區（112.0–112.2）：一團金光、往外擴的金環、邊框金光、往上飄的金點 */
function afxArrive(node) {
  const b = stageBox(node);
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  afxAdd({
    draw(ctx, t) {
      if (t > .7) return false;
      const f = Math.max(0, 1 - t / .35);
      afxDot(ctx, AFX_GOLD.main, x, y, 120 * (1 + t), .9 * f);
      afxDot(ctx, AFX_GOLD.core, x, y, 70, f);
      afxDot(ctx, [255, 255, 255], x, y, 40, f);
      const rk = Math.min(1, t / .5);
      ctx.globalAlpha = .9 * (1 - rk);
      ctx.strokeStyle = rgba(AFX_GOLD.main, 1);
      ctx.lineWidth = 10 * (1 - rk) + 1.5;
      ctx.beginPath();
      ctx.arc(x, y, 20 + 110 * easeOut(rk), 0, Math.PI * 2);
      ctx.stroke();
      const e = t < .15 ? t / .15 : Math.max(0, 1 - (t - .15) / .55);
      for (const [w, c, al] of [[16, AFX_GOLD.deep, .3], [6, AFX_GOLD.main, .85], [2, AFX_GOLD.core, 1]]) {
        ctx.globalAlpha = al * e;
        ctx.strokeStyle = rgba(c, 1);
        ctx.lineWidth = w;
        afxRoundRect(ctx, b.x - 1, b.y - 1, b.w + 2, b.h + 2, 8);
        ctx.stroke();
      }
      return true;
    },
  });
  for (let i = 0; i < 14; i++) afxEmit({ kind: 'star', c: AFX_GOLD.core, x: x + rnd(-b.w / 2, b.w / 2), y: y + rnd(-b.h / 2, b.h / 2), vy: rnd(-70, -25), rot: rnd(0, 1), size: rnd(5, 9), life: rnd(.45, .8), fadeIn: .2 });
}

