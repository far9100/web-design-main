/* ============================================================
   七聖召喚：動畫和光效的工具
     · 等待：wait(毫秒)，對局被中斷（放棄、退出）時會自動停下
     · 飛行：flyFrom 讓一個元素從別的位置飛到它現在的位置（FLIP）
     · 光效：sparks 粒子（畫在 canvas）、flash 光團、beam 直光、sweep 掃過畫面的金光
   全部只用瀏覽器內建的功能（Web Animations、canvas 2D、CSS），不需要另外下載任何東西
   ============================================================ */
const tcgRoot = document.querySelector('.tcg');
const flyLayer = tcgRoot.querySelector('.fly-layer');
const fxCanvas = tcgRoot.querySelector('.fx');
const fxContext = fxCanvas.getContext('2d');

/* ------------------------------------------------------------
   等待：每次開新的一局 run 就加 1；舊的那一局還在等的話，醒來時發現 run 變了就丟出 STOP 停下
   ------------------------------------------------------------ */
const STOP = Symbol('stop');
let run = 0;

function wait(ms) {
  const mine = run;
  return new Promise((resolve, reject) => {
    setTimeout(() => (mine === run ? resolve() : reject(STOP)), ms);
  });
}

/* 等某個按鈕被點一下（或 test 回傳 true 的點擊） */
function waitClick(target, test = () => true) {
  const mine = run;
  return new Promise((resolve, reject) => {
    const handler = event => {
      if (mine !== run) { target.removeEventListener('click', handler); reject(STOP); return; }
      if (!test(event)) return;
      target.removeEventListener('click', handler);
      resolve(event);
    };
    target.addEventListener('click', handler);
  });
}

/* 動畫做完（或被取消）都算結束 */
function done(animation) {
  return animation.finished.catch(() => {});
}

/* ------------------------------------------------------------
   位置：舞台上的座標（1920×1080），不受視窗縮放影響
   ------------------------------------------------------------ */
function stageBox(node) {
  const base = tcgRoot.getBoundingClientRect();
  const box = node.getBoundingClientRect();
  const k = base.width / 1920;
  return { x: (box.left - base.left) / k, y: (box.top - base.top) / k, w: box.width / k, h: box.height / k };
}

/* 讓 node 從 from（舞台座標的方框 {x, y, w}）飛到它現在的位置：
   先用 transform 把它挪回 from，再動畫回到原位。寬度不同時會一起縮放 */
function flyFrom(node, from, { duration = 450, easing = 'cubic-bezier(.3, 0, .2, 1)', delay = 0, rotate = 0, lift = 0 } = {}) {
  const to = stageBox(node);
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  const s = from.w / to.w;
  const keyframes = [
    { transformOrigin: '0 0', transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(${rotate}deg)` },
    { transformOrigin: '0 0', transform: 'none' },
  ];
  if (lift) keyframes.splice(1, 0, { offset: .5, transformOrigin: '0 0', transform: `translate(${dx / 2}px, ${dy / 2 - lift}px) scale(${(s + 1) / 2 * 1.08})` });
  return node.animate(keyframes, { duration, easing, delay, fill: 'backwards' });
}

/* 讓 node 從現在的位置飛到 to（舞台座標的方框），飛完停在那裡 */
function flyTo(node, to, { duration = 450, easing = 'cubic-bezier(.3, 0, .2, 1)', delay = 0, rotate = 0, fade = false } = {}) {
  const from = stageBox(node);
  const s = to.w / from.w;
  const end = { transformOrigin: '0 0', transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${s}) rotate(${rotate}deg)` };
  if (fade) end.opacity = 0;
  return node.animate([{ transformOrigin: '0 0', transform: 'none' }, end], { duration, easing, delay, fill: 'forwards' });
}

/* 以中心點對齊的飛行（可以轉角度）：從 from（舞台座標的方框 {x, y, w, h}）飛到 node 現在的位置。
   rotate 是起點的角度；轉了 90 度時，卡片的寬對上方框的高（例如從橫躺的牌堆飛出來） */
function flyCenter(node, from, { duration = 450, delay = 0, rotate = 0, easing = 'cubic-bezier(.3, 0, .2, 1)' } = {}) {
  const to = stageBox(node);
  const dx = from.x + from.w / 2 - (to.x + to.w / 2);
  const dy = from.y + from.h / 2 - (to.y + to.h / 2);
  const s = (Math.abs(rotate) % 180 === 90 ? from.h : from.w) / to.w;
  return node.animate([
    { transform: `translate(${dx}px, ${dy}px) rotate(${rotate}deg) scale(${s})` },
    { transform: 'none' },
  ], { duration, delay, easing, fill: 'backwards' });
}

/* 反過來：從現在的位置飛到 to 的中心（飛完停在那裡；fade 是一邊飛一邊淡掉） */
function flyCenterTo(node, to, { duration = 450, delay = 0, rotate = 0, fade = false, easing = 'cubic-bezier(.5, 0, .3, 1)' } = {}) {
  const from = stageBox(node);
  const dx = to.x + to.w / 2 - (from.x + from.w / 2);
  const dy = to.y + to.h / 2 - (from.y + from.h / 2);
  const s = (Math.abs(rotate) % 180 === 90 ? to.h : to.w) / from.w;
  const end = { transform: `translate(${dx}px, ${dy}px) rotate(${rotate}deg) scale(${s})` };
  if (fade) end.opacity = 0;
  return node.animate([{ transform: 'none', opacity: 1 }, end], { duration, delay, easing, fill: 'forwards' });
}

/* 在飛行層放一個元素，位置是舞台座標 */
function onFlyLayer(node, x, y) {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  flyLayer.append(node);
  return node;
}

/* 發牌：卡背橫躺著從牌堆滑出 → 邊轉正邊往上飛、半路翻成正面 → 先停在位置上方 lift px → 落下。
   card 已經放在最後的位置；from 是牌堆的方框 {x, y, w, h}（舞台座標）。回傳動畫結束的 Promise */
function dealCard(card, { from, delay = 0, duration = 560, lift = 110 } = {}) {
  const to = stageBox(card);
  const dx = from.x + from.w / 2 - (to.x + to.w / 2);
  const dy = from.y + from.h / 2 - (to.y + to.h / 2);
  const s = from.h / to.w;            // 橫躺著：卡片的寬對上牌堆的高
  const outer = card.animate([
    { transform: `translate(${dx}px, ${dy}px) rotate(-90deg) scale(${s})`, opacity: 0 },
    { transform: `translate(${dx}px, ${dy}px) rotate(-90deg) scale(${s})`, opacity: 1, offset: .04 },
    { transform: `translate(${dx * .72}px, ${dy * .9}px) rotate(-78deg) scale(${s * 1.08})`, offset: .22 },
    { transform: `translate(${dx * .28}px, ${dy * .35 - lift * .7}px) rotate(-22deg) scale(.94)`, offset: .5 },
    { transform: `translate(0, ${-lift}px) rotate(0deg) scale(1)`, offset: .74 },
    { transform: 'none' },
  ], { duration, delay, easing: 'cubic-bezier(.35, .1, .3, 1)', fill: 'backwards' });
  const inner = card.querySelector('.card__inner').animate([
    { transform: 'rotateY(180deg)' },
    { transform: 'rotateY(180deg)', offset: .32 },
    { transform: 'rotateY(0deg)', offset: .64 },
    { transform: 'rotateY(0deg)' },
  ], { duration, delay, fill: 'backwards' });
  return Promise.all([done(outer), done(inner)]);
}

/* 被選中的骰子炸開：一團金光、一圈旋轉的金色光環，四散的光點往上飄 */
function swirl(x, y, scale = 1) {
  flash(x, y, .55 * scale);
  const ring = make('div', 'swirl', tcgRoot);
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.scale = scale;
  ring.addEventListener('animationend', () => ring.remove());
  sparks(x, y, { count: 26, speed: 240, life: .9, size: 3, spread: 30, gravity: -160 });
}

/* 對局失敗：我方名牌的位置炸開，金色光芒往右上散開，橘色光點灑滿左半邊 */
function burst(x, y) {
  glowAt('flash flash--core', x, y);
  const rays = make('div', 'rays', tcgRoot);
  rays.style.left = `${x}px`;
  rays.style.top = `${y}px`;
  rays.addEventListener('animationend', () => rays.remove());
  const glow = make('div', 'burn', tcgRoot);
  glow.addEventListener('animationend', () => glow.remove());
  sparks(x, y, { count: 70, speed: 900, life: 1.4, size: 3.4, color: '255,170,60', spread: 30, angle: [-85, -5] });
  setTimeout(() => sparks(x + 200, y - 260, { count: 50, speed: 260, life: 1.6, size: 2.6, color: '255,190,90', spread: 260, gravity: -40 }), 250);
}

/* 對局失敗前，一道金色的光從左下往右上掃過，整個牌桌同時暗下來 */
function streak() {
  const node = make('div', 'streak', tcgRoot);
  node.addEventListener('animationend', () => node.remove());
  const dusk = make('div', 'dusk', tcgRoot);
  dusk.addEventListener('animationend', () => dusk.remove());
}

/* 卡牌用掉了：從左上往右下斜斜地消失，邊緣化成綠色光點和葉片 */
function dissolve(card, { duration = 500 } = {}) {
  const box = stageBox(card);
  const cut = c => {                  // 留下 x + y ≥ c 的部分（x、y 是 0–100 的百分比）
    if (c <= 100) return `polygon(${c}% 0%, 100% 0%, 100% 100%, 0% 100%, 0% ${c}%)`;
    return `polygon(100% ${c - 100}%, 100% ${c - 100}%, 100% 100%, ${c - 100}% 100%, ${c - 100}% 100%)`;
  };
  const steps = 8;
  for (let i = 0; i <= steps; i++) {
    setTimeout(() => {
      const c = 2 * i / steps;        // 切線 x + y = c（0–2，以卡片的寬高為 1）兩端的點
      const [a, b] = c <= 1 ? [[c, 0], [0, c]] : [[1, c - 1], [c - 1, 1]];
      for (let k = 0; k <= 4; k++) {
        const u = a[0] + (b[0] - a[0]) * k / 4;
        const v = a[1] + (b[1] - a[1]) * k / 4;
        sparks(box.x + box.w * u, box.y + box.h * v, { count: 3, speed: 90, life: .9, size: 2.8, color: '255,226,150', gravity: -60, spread: 8 });
      }
    }, duration * i / steps);
  }
  return done(card.animate([0, 50, 100, 150, 200].map(c => ({ clipPath: cut(c) })), { duration, easing: 'ease-in', fill: 'forwards' }));
}

/* 圓鈕按下去的回饋：一圈淡色的光往外擴散，圖示閃白一下 */
function ripple(button) {
  button.classList.remove('is-rippling');
  void button.offsetWidth;
  button.classList.add('is-rippling');
}

document.addEventListener('animationend', event => {
  if (event.animationName === 'ripple') event.target.closest('.is-rippling')?.classList.remove('is-rippling');
});

/* ------------------------------------------------------------
   光效：DOM 做的光團、直光、掃光（演完自己移掉）
   ------------------------------------------------------------ */
function glowAt(className, x, y, scale = 1) {
  const node = make('div', className, tcgRoot);
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  if (scale !== 1) node.style.scale = scale;
  node.addEventListener('animationend', () => node.remove());
  return node;
}

const flash = (x, y, scale) => glowAt('flash', x, y, scale);
const beam = (x, y, scale) => glowAt('beam', x, y, scale);

function sweep() {
  const node = make('div', 'sweep', tcgRoot);
  node.addEventListener('animationend', () => node.remove());
}

/* ------------------------------------------------------------
   粒子：金色的小光點，畫在整個舞台大小的 canvas 上
   ------------------------------------------------------------ */
const particles = [];
let particleFrame = 0;
let lastTick = 0;

/* 在 (x, y) 噴出一團光點：
     count 數量、speed 初速（px/秒）、life 存活秒數、size 半徑、color 'r,g,b'、
     gravity 往下的加速度（負的往上飄）、spread 出生位置的散開半徑、
     angle 噴出的方向範圍 [從, 到]（度，0 是往右、-90 是往上；不寫就是四面八方） */
function sparks(x, y, { count = 24, speed = 260, life = .8, size = 3, color = '255,222,140', gravity = 0, spread = 0, angle: range } = {}) {
  for (let i = 0; i < count; i++) {
    const angle = range ? (range[0] + Math.random() * (range[1] - range[0])) * Math.PI / 180 : Math.random() * Math.PI * 2;
    const v = speed * (.35 + Math.random() * .65);
    const r = spread * Math.sqrt(Math.random());
    particles.push({
      x: x + Math.cos(angle) * r,
      y: y + Math.sin(angle) * r,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v,
      age: 0,
      life: life * (.6 + Math.random() * .4),
      size: size * (.6 + Math.random() * .8),
      color,
      gravity,
    });
  }
  if (!particleFrame) { lastTick = performance.now(); particleFrame = requestAnimationFrame(tickParticles); }
}

/* 從 (x1, y1) 到 (x2, y2) 一路灑光點（骰子飛到骰子欄時的拖尾） */
function trail(x1, y1, x2, y2, options = {}) {
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    setTimeout(() => sparks(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, { count: 3, speed: 40, life: .5, size: 2.5, ...options }), t * 400);
  }
}

function tickParticles(now) {
  const dt = Math.min(.05, (now - lastTick) / 1000);
  lastTick = now;
  fxContext.clearRect(0, 0, 1920, 1080);
  fxContext.globalCompositeOperation = 'lighter';
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vx *= .94;
    p.vy = p.vy * .94 + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const fade = 1 - p.age / p.life;
    const radius = p.size * 3;
    const glow = fxContext.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
    glow.addColorStop(0, `rgba(255,255,240,${fade})`);
    glow.addColorStop(.25, `rgba(${p.color},${fade * .9})`);
    glow.addColorStop(1, `rgba(${p.color},0)`);
    fxContext.fillStyle = glow;
    fxContext.beginPath();
    fxContext.arc(p.x, p.y, radius, 0, Math.PI * 2);
    fxContext.fill();
  }
  particleFrame = particles.length ? requestAnimationFrame(tickParticles) : 0;
  if (!particleFrame) fxContext.clearRect(0, 0, 1920, 1080);
}

/* 牌桌上偶爾飄過的小光點（影片裡絨布上一閃一閃的白點）：on 開、off 關 */
let moteTimer = 0;
function motes(on) {
  clearInterval(moteTimer);
  if (!on) return;
  moteTimer = setInterval(() => {
    sparks(120 + Math.random() * 1680, 120 + Math.random() * 840, { count: 1, speed: 12, life: 2.2, size: 1.6, color: '235,250,245', gravity: -8 });
  }, 450);
}

function clearFx() {
  particles.length = 0;
  motes(false);
  fxContext.clearRect(0, 0, 1920, 1080);
  flyLayer.replaceChildren();
  tcgRoot.querySelectorAll('.flash, .beam, .sweep, .swirl, .rays, .burn, .streak, .dusk, .click-ring').forEach(node => node.remove());
}

/* ------------------------------------------------------------
   傾斜卡片（角色詳情的大卡）：跟著滑鼠往那邊傾斜（最多 TILT_MAX 度），作法取自 card-main。
   card-main 的卡在畫面正中，所以拿滑鼠和「畫面中心」比；這張卡在左邊，改成和「卡片中心」比：
   滑鼠在卡片中心 = 不傾斜，離中心約一張卡寬（高）的 0.9 倍就傾斜到最大，再遠也不會更斜。
   滑鼠停著不動 TILT_IDLE 毫秒之後慢慢回正（和 card-main 一樣），回正後就停止每幀更新；
   每幀逼近目標角度，同時設定 --px/--py（分層卡圖位移）、--mx/--my（閃耀卡框的彩虹鍍膜亮點位置）、--hyp（傾斜程度）、
   --shine（彩虹鍍膜的亮度：一動就是 1，停下來後 SHINE_FADE 毫秒內降到 0），
   傾斜量也記在 card._tilt，銀框以上的卡框照它打光（js/tcg/card-art.js）。
   卡片被換掉（不在畫面上）或被藏起來時就不再理會滑鼠
   ------------------------------------------------------------ */
const TILT_MAX = 20;
const TILT_IDLE = 1500;
const SHINE_FADE = 2500;           // 閃耀卡的彩虹鍍膜：一動就亮，停下來後這麼久內慢慢消失（和 card-main 一樣）

function tiltCard(card) {
  card.classList.add('is-tilt');
  const inner = card.querySelector('.card__inner');
  card.prepend(make('div', 'card__shadow'));
  let rx = 0, ry = 0, aimX = 0, aimY = 0, lastMove = -1e9, frame = 0;

  const step = now => {
    let k = Math.max(0, Math.min(1, (now - lastMove - TILT_IDLE) / TILT_IDLE));   // 停著不動多久：0 = 剛動過，1 = 完全回正
    k = k * k * (3 - 2 * k);
    const toX = aimX * (1 - k), toY = aimY * (1 - k);
    rx += (toX - rx) * .1;
    ry += (toY - ry) * .1;
    const settled = k === 1 && Math.abs(rx) + Math.abs(ry) < .02;
    if (settled) rx = ry = 0;
    const px = ry / TILT_MAX, py = rx / TILT_MAX;
    inner.style.transform = rx || ry ? `perspective(60em) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)` : '';
    card.style.setProperty('--px', px.toFixed(3));
    card.style.setProperty('--py', py.toFixed(3));
    card.style.setProperty('--mx', (50 + px * 45).toFixed(2));
    card.style.setProperty('--my', (50 - py * 45).toFixed(2));
    const hyp = Math.min(1, Math.hypot(rx, ry) / TILT_MAX);
    card.style.setProperty('--hyp', hyp.toFixed(3));
    card.style.setProperty('--shine', Math.max(0, 1 - (now - lastMove) / SHINE_FADE).toFixed(3));
    card._tilt = { rx, ry, px, py, hyp };
    frame = settled ? 0 : requestAnimationFrame(step);
  };

  const onMove = event => {
    if (!card.isConnected) { document.removeEventListener('pointermove', onMove); return; }
    if (card.closest('.is-off')) return;             // 詳情面板藏起來了
    const box = card.getBoundingClientRect();        // 舞台有縮放，用畫面上實際的位置和大小來比
    const clamp = v => Math.max(-1, Math.min(1, v));
    const nx = clamp((event.clientX - (box.left + box.width / 2)) / (box.width * .9));
    const ny = clamp((event.clientY - (box.top + box.height / 2)) / (box.height * .9));
    aimY = nx * TILT_MAX;
    aimX = -ny * TILT_MAX;
    lastMove = performance.now();
    if (!frame) frame = requestAnimationFrame(step);
  };
  document.addEventListener('pointermove', onMove);
}
