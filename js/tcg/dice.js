/* ============================================================
   七聖召喚：3D 骰子（正方體，六面是 1～6 點）
   骰面的圖放在 images/dice/（1.png～6.png，說明見那裡的 放骰子圖的地方.txt），沒放的那面用 images/dice/預設/ 的。
   擲骰：用剛體物理（重力、彈跳、摩擦、滾動、骰子互撞）把整把骰子一直算到全部停下來，
   再把每 1/60 秒的位置和方向變成 WAAPI 的關鍵影格播出來。
   要停在幾點：算完才知道每顆最後是哪一面朝上，再把整顆骰子「哪一面貼哪張圖」轉一下
   （正方體轉 90 度的倍數，形狀完全一樣，所以動作不變，只是朝上的那面換成要的點數）。
   ============================================================ */

/* ------------------------------------------------------------
   骰面的圖：先找 images/dice/<點數>.png、.jpg、.webp、.svg，都沒有就用預設的。開網頁時找一次
   ------------------------------------------------------------ */
const DIE_ART = {};

for (let n = 1; n <= 6; n++) {
  DIE_ART[n] = `images/dice/預設/${n}.svg`;
  const types = ['png', 'jpg', 'webp', 'svg'];
  const next = () => {
    const src = `images/dice/${n}.${types.shift()}`;
    const img = new Image();
    img.onload = () => { DIE_ART[n] = src; };
    img.onerror = () => { if (types.length) next(); };
    img.src = src;
  };
  next();
}

/* 骰子的大小（邊長，px）：擲骰時、重擲骰子的格子裡 */
const DIE_SIZE = { roll: 100, grid: 120 };

/* ------------------------------------------------------------
   幾何：骰子自己的座標和 CSS 一樣，x 往右、y 往下、z 朝畫面外。
   旋轉都用 3×3 矩陣（一列一列），把骰子自己的方向換成舞台上的方向
   ------------------------------------------------------------ */
/* 六個面：n 是面朝外的方向，x 是圖的右方。對面相加是 7，1、2、3 繞著共同的角是逆時針（一般骰子的排法） */
const DIE_FACES = [
  { value: 1, n: [0, 0, 1], x: [1, 0, 0] },
  { value: 2, n: [0, 1, 0], x: [1, 0, 0] },
  { value: 3, n: [1, 0, 0], x: [0, 0, -1] },
  { value: 4, n: [-1, 0, 0], x: [0, 0, 1] },
  { value: 5, n: [0, -1, 0], x: [1, 0, 0] },
  { value: 6, n: [0, 0, -1], x: [-1, 0, 0] },
];

/* 光從畫面上方斜斜地打下來：朝上的面最亮、朝畫面下方的側面最暗，影子落在骰子的下方 */
const LIGHT = normalize([0, -.6, 1]);
const SHADE = .5;                   // 完全背光的面蓋多深的暗色

function normalize(v) {
  const length = Math.hypot(...v);
  return v.map(n => n / length);
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const apply = (m, v) => m.map(row => dot(row, v));                                    // m × v
const applyT = (m, v) => [0, 1, 2].map(j => m[0][j] * v[0] + m[1][j] * v[1] + m[2][j] * v[2]);   // m 的轉置 × v

function multiply(a, b) {
  return a.map(row => [0, 1, 2].map(j => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]));
}

/* 繞 x、y 軸轉 deg 度，和 CSS 的 rotateX／Y 同方向 */
function axisRows(axis, deg) {
  const r = deg * Math.PI / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return axis === 'x' ? [[1, 0, 0], [0, c, -s], [0, s, c]] : [[c, 0, s], [0, 1, 0], [-s, 0, c]];
}

/* 旋轉 rows、再平移 t 的 CSS matrix3d（CSS 是一欄一欄寫） */
function matrixCss(rows, t = [0, 0, 0]) {
  const [a, b, c] = rows;
  return `matrix3d(${[a[0], b[0], c[0], 0, a[1], b[1], c[1], 0, a[2], b[2], c[2], 0, t[0], t[1], t[2], 1].map(n => +n.toFixed(4)).join(',')})`;
}

/* 一個面的 div（正方形，中心在骰子中心）轉到它的位置：先往自己的正面推半個邊長，再轉向 n */
function faceCss(face) {
  const y = cross(face.n, face.x);
  return `${matrixCss([0, 1, 2].map(i => [face.x[i], y[i], face.n[i]]))} translateZ(calc(var(--size) / 2))`;
}

/* 正方體轉 90 度倍數的 24 種方向（每一列只有一個 ±1、而且不是鏡像） */
const CUBE_TURNS = [];
for (const [i, j, k] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) {
  for (const sx of [1, -1]) for (const sy of [1, -1]) for (const sz of [1, -1]) {
    const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    m[0][i] = sx;
    m[1][j] = sy;
    m[2][k] = sz;
    if (dot(m[0], cross(m[1], m[2])) > 0) CUBE_TURNS.push(m);
  }
}

/* 停下來時朝上的是骰子自己的哪個方向（world 的 z 換成骰子的座標），就挑一種 90 度倍數的轉法，
   讓 value 那面轉到那裡。同樣朝上有 4 種轉法，隨便挑一種 */
function faceTurn(rows, value, rand = Math.random) {
  const face = DIE_FACES.find(f => f.value === value) || DIE_FACES[0];
  const up = rows[2];
  const options = CUBE_TURNS.filter(turn => dot(apply(turn, face.n), up) > .5);
  return options[Math.floor(rand() * options.length)];
}

/* 正對畫面：value 那面朝向畫面、圖是正的，再往前傾、往右轉一點，看得到下面和右邊的側面 */
const DIE_LEAN = { x: 12, y: -9 };

function straightRows(value) {
  const face = DIE_FACES.find(f => f.value === value) || DIE_FACES[0];
  const rows = [face.x, cross(face.n, face.x), face.n];
  return multiply(axisRows('x', DIE_LEAN.x), multiply(axisRows('y', DIE_LEAN.y), rows));
}

/* 依方向替一個面上明暗：朝光的亮、背光的暗 */
function faceShade(rows, face) {
  return +(SHADE * (1 - Math.max(0, dot(apply(rows, face.n), LIGHT)))).toFixed(3);
}

/* ------------------------------------------------------------
   做骰子
   ------------------------------------------------------------ */
/* 一顆骰子：size 是邊長（px），value 那面正對畫面。
   裡面三片十字交叉的板子是骰子的「肉」：面的四角有圓弧，從縫看進去才不會是空的 */
function makeDie(value, size = DIE_SIZE.grid) {
  const die = make('div', 'die3d');
  die.style.setProperty('--size', `${size}px`);
  const body = make('div', 'die3d__body', die);
  for (let k = 0; k < 3; k++) make('div', `die3d__core die3d__core--${k}`, body);
  for (const face of DIE_FACES) {
    const node = make('div', 'die3d__face', body);
    node.dataset.value = face.value;
    node.style.transform = faceCss(face);
    node.style.backgroundImage = `url("${DIE_ART[face.value]}")`;
    make('i', 'die3d__shade', node);
  }
  turnDie(die, value, straightRows(value));
  return die;
}

/* 把骰子轉到 rows（只有旋轉，記在 die.rows），lift 是往畫面外推多少（擲骰時骰子中心離牌桌的高度） */
function turnDie(die, value, rows, lift = 0) {
  die.dataset.value = value;
  die.rows = rows;
  die.querySelector('.die3d__body').style.transform = matrixCss(rows, [0, 0, lift]);
  die.querySelectorAll('.die3d__shade').forEach((shade, i) => { shade.style.opacity = faceShade(rows, DIE_FACES[i]); });
}

/* 骰子欄的小骰子：直接貼骰面的圖 */
function railDie(value) {
  const die = make('li', 'rail-die');
  die.dataset.value = value;
  die.style.backgroundImage = `url("${DIE_ART[value]}")`;
  return die;
}

/* 把骰子轉正：從 fromRows（例如擲骰停下來的方向）轉到 value 那面正對畫面（飛進 2×4 格子的時候） */
function straightenDie(die, value, fromRows, { duration = 300, delay = 0 } = {}) {
  const rows = straightRows(value);
  turnDie(die, value, rows);
  const timing = { duration, delay, easing: 'cubic-bezier(.3, 0, .2, 1)', fill: 'backwards' };
  const shades = [...die.querySelectorAll('.die3d__shade')].map((shade, i) => done(shade.animate(
    [{ opacity: faceShade(fromRows, DIE_FACES[i]) }, { opacity: faceShade(rows, DIE_FACES[i]) }], timing)));
  return Promise.all([
    done(die.querySelector('.die3d__body').animate([{ transform: matrixCss(fromRows) }, { transform: matrixCss(rows) }], timing)),
    ...shades,
  ]);
}

/* ------------------------------------------------------------
   物理：圓角正方體掉在牌桌（z = 0 的平面）上。
   世界座標就是舞台座標：x 往右、y 往下（畫面上），z 是離牌桌的高度（朝鏡頭）。
   骰子的質量當 1；碰撞用「依序衝量」：每一步把所有接觸點的衝量反覆修正幾次，
   讓接觸點不再互相靠近（撞擊時照彈性係數彈開），摩擦力不超過正向力 × 摩擦係數
   ------------------------------------------------------------ */
const PHYSICS = {
  gravity: 4000,        // 重力（px/s²）。照真的 1.6 公分骰子換算是 6 萬：這裡的骰子大顆得多，掉得也慢（影片也是這樣）
  step: 1 / 300,        // 每一步多久（秒）
  ahead: 8,             // 差這麼多（px）就先當作接觸點（只准靠近到剛好碰到），掉得快的骰子才不會陷進桌面
  round: .1,            // 稜角圓弧的半徑（邊長的比例）
  table: { bounce: .32, friction: .5 },   // 牌桌是絨布，彈得低
  dice: { bounce: .5, friction: .25 },
  bounceFrom: 40,       // 撞上去的速度超過這個（px/s）才會彈：不然放著不動的骰子會一直抖
  push: .2,             // 陷進去的部分，每一步推出來幾成
  slop: .5,             // 陷進去這麼多（px）以內不推
  iterations: 8,        // 每一步把衝量修正幾次
  rolling: 1.5,         // 碰著牌桌時，轉速每秒少掉的比例（滾動阻力）
  sleep: { speed: 8, spin: .15, time: .1, wake: 30 },   // 速度、轉速都這麼小且持續這麼久，就當作停了；被撞得比 wake 快就醒過來
};

function quatRows([w, x, y, z]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)],
  ];
}

/* 四元數 q 照角速度 w（世界座標）轉 dt 秒 */
function spinQuat([qw, qx, qy, qz], w, dt) {
  const h = dt / 2;
  const q = [
    qw - h * (w[0] * qx + w[1] * qy + w[2] * qz),
    qx + h * (w[0] * qw + w[1] * qz - w[2] * qy),
    qy + h * (w[1] * qw + w[2] * qx - w[0] * qz),
    qz + h * (w[2] * qw + w[0] * qy - w[1] * qx),
  ];
  const length = Math.hypot(...q);
  return q.map(n => n / length);
}

/* 先轉 b 再轉 a */
function quatMultiply([aw, ax, ay, az], [bw, bx, by, bz]) {
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

/* 隨機的方向（每個方向機率一樣） */
function randomQuat(rand) {
  const [u, v, w] = [rand(), rand(), rand()];
  const a = Math.sqrt(1 - u);
  const b = Math.sqrt(u);
  return [a * Math.sin(2 * Math.PI * v), a * Math.cos(2 * Math.PI * v), b * Math.sin(2 * Math.PI * w), b * Math.cos(2 * Math.PI * w)];
}

/* 內核（去掉圓角後的小正方體，半邊長 a）十二條稜線上、兩端以外的點，每條切成 parts 段 */
function edgePoints(a, parts) {
  const points = [];
  for (let k = 0; k < 3; k++) for (const u of [-a, a]) for (const v of [-a, a]) for (let m = 1; m < parts; m++) {
    const p = [0, 0, 0];
    p[k] = -a + 2 * a * m / parts;
    p[(k + 1) % 3] = u;
    p[(k + 2) % 3] = v;
    points.push(p);
  }
  return points;
}

const transpose = m => [0, 1, 2].map(j => m.map(row => row[j]));

/* A 內核上的點（角和稜線上的點，各帶著半徑 r 的圓弧）碰到 B（內核半邊長 a，外面也包著半徑 r）的地方。
   接觸點太多算得慢、效果也一樣，所以最多留 4 個：最深的那個，再依序挑離已經挑的最遠的。
   每個接觸點 { i: A, j: B, n（從 B 指向 A）, depth（陷進去多深，負的是還差多少）, at } 加到 out */
function pairContacts(A, B, i, j, samples, a, r, out) {
  const t = applyT(B.R, sub(A.p, B.p));          // A 的中心換成 B 的座標
  const ahead = 2 * r + PHYSICS.ahead;
  const ball = a * Math.sqrt(3) + ahead;         // 先用包住 A 的球粗略檢查：碰不到 B 就不用一點一點算
  if (t.reduce((sum, n) => sum + Math.max(0, Math.abs(n) - a) ** 2, 0) > ball * ball) return;
  const M = multiply(transpose(B.R), A.R);       // A 的方向換成 B 的座標
  const reach = ahead * ahead;
  const hits = [];
  for (const s of samples) {
    const lx = M[0][0] * s[0] + M[0][1] * s[1] + M[0][2] * s[2] + t[0];
    const ly = M[1][0] * s[0] + M[1][1] * s[1] + M[1][2] * s[2] + t[1];
    const lz = M[2][0] * s[0] + M[2][1] * s[1] + M[2][2] * s[2] + t[2];
    const nx = Math.max(-a, Math.min(a, lx));
    const ny = Math.max(-a, Math.min(a, ly));
    const nz = Math.max(-a, Math.min(a, lz));
    const d2 = (lx - nx) ** 2 + (ly - ny) ** 2 + (lz - nz) ** 2;
    if (d2 <= reach) hits.push({ l: [lx, ly, lz], near: [nx, ny, nz], dist: Math.sqrt(d2) });
  }
  if (!hits.length) return;
  let deepest = hits[0];
  for (const hit of hits) if (hit.dist < deepest.dist) deepest = hit;
  const kept = [deepest];
  while (kept.length < 4) {
    let far = null;
    let farthest = r * r;                         // 離已經挑的都要超過 r 才算另一個點
    for (const hit of hits) {
      let gap = Infinity;
      for (const k of kept) gap = Math.min(gap, (k.l[0] - hit.l[0]) ** 2 + (k.l[1] - hit.l[1]) ** 2 + (k.l[2] - hit.l[2]) ** 2);
      if (gap > farthest) { far = hit; farthest = gap; }
    }
    if (!far) break;
    kept.push(far);
  }
  for (const hit of kept) {
    let normal = scale(sub(hit.l, hit.near), 1 / hit.dist);
    let depth = 2 * r - hit.dist;
    if (hit.dist < 1e-6) {          // 點跑進內核裡面了：往最近的那一面推出去
      let k = 0;
      for (let m = 1; m < 3; m++) if (Math.abs(hit.l[m]) > Math.abs(hit.l[k])) k = m;
      normal = [0, 0, 0];
      normal[k] = hit.l[k] < 0 ? -1 : 1;
      depth = 2 * r + a - Math.abs(hit.l[k]);
    }
    const at = scale(add(apply(B.R, hit.l), apply(B.R, hit.near)), .5);
    out.push({ i, j, n: apply(B.R, normal), depth, at: add(B.p, at) });
  }
}

const pointVelocity = (b, at) => add(b.v, cross(b.w, sub(at, b.p)));

/* 接觸點上 A 相對 B 的速度在 row.d 方向的分量（w × r 在 d 上的分量 = w · (r × d)，r × d 先算好放在 row.a、row.b） */
function speedAlong(c, row) {
  let speed = dot(c.A.v, row.d) + dot(c.A.w, row.a);
  if (c.B) speed -= dot(c.B.v, row.d) + dot(c.B.w, row.b);
  return speed;
}

/* 沿著 row.d 推 amount 的衝量：A 往正的方向、B 往反方向 */
function nudge(c, row, amount) {
  for (let k = 0; k < 3; k++) {
    c.A.v[k] += c.mA * amount * row.d[k];
    c.A.w[k] += c.iA * amount * row.a[k];
    if (!c.B) continue;
    c.B.v[k] -= c.mB * amount * row.d[k];
    c.B.w[k] -= c.iB * amount * row.b[k];
  }
}

/* 一步裡所有接觸點的衝量：c.i 被往 +n 推、c.j 被往 −n 推（c.j 是 −1 的話是牌桌，不會動；停住的骰子也不會動） */
function solveContacts(bodies, contacts, invI) {
  const P = PHYSICS;
  for (const c of contacts) {
    c.A = bodies[c.i];
    c.B = c.j >= 0 ? bodies[c.j] : null;
    c.mA = c.A.asleep ? 0 : 1;
    c.iA = c.A.asleep ? 0 : invI;
    c.mB = c.B && !c.B.asleep ? 1 : 0;
    c.iB = c.B && !c.B.asleep ? invI : 0;
    const rA = sub(c.at, c.A.p);
    const rB = c.B ? sub(c.at, c.B.p) : [0, 0, 0];
    const t1 = normalize(cross(c.n, Math.abs(c.n[0]) < .9 ? [1, 0, 0] : [0, 1, 0]));
    /* 三個方向：正向、兩個切線方向（摩擦）。k 是這個方向推 1 單位的衝量，速度改變多少的倒數 */
    c.rows = [c.n, t1, cross(c.n, t1)].map(d => {
      const ra = cross(rA, d);
      const rb = cross(rB, d);
      return { d, a: ra, b: rb, k: c.mA + c.mB + c.iA * dot(ra, ra) + c.iB * dot(rb, rb), j: 0 };
    });
    const material = c.B ? P.dice : P.table;
    c.mu = material.friction;
    const vn = speedAlong(c, c.rows[0]);
    /* 還沒碰到（差 −depth）：這一步最多只能靠近到剛好碰到；碰到了：照彈性係數彈開，陷進去的慢慢推出來 */
    c.bias = c.depth < 0 ? c.depth / P.step
      : Math.max(vn < -P.bounceFrom ? -material.bounce * vn : 0, P.push / P.step * Math.max(0, c.depth - P.slop));
  }

  for (let round = 0; round < P.iterations; round++) {
    for (const c of contacts) {
      const [n, t1, t2] = c.rows;
      const jn = Math.max(0, n.j + (c.bias - speedAlong(c, n)) / n.k);
      nudge(c, n, jn - n.j);
      n.j = jn;
      const limit = c.mu * jn;
      for (const t of [t1, t2]) {
        const jt = Math.max(-limit, Math.min(limit, t.j - speedAlong(c, t) / t.k));
        nudge(c, t, jt - t.j);
        t.j = jt;
      }
    }
  }
}

/* 把幾乎平躺的骰子擺正（最接近朝上的那一面剛好朝上、剛好貼著牌桌） */
function settleDie(b, h) {
  let k = 0;
  for (let m = 1; m < 3; m++) if (Math.abs(b.R[2][m]) > Math.abs(b.R[2][k])) k = m;
  const u = scale([b.R[0][k], b.R[1][k], b.R[2][k]], Math.sign(b.R[2][k]));
  const axis = cross(u, [0, 0, 1]);
  const s = Math.hypot(...axis);
  if (s > 1e-9) {
    const half = Math.atan2(s, u[2]) / 2;
    b.q = quatMultiply([Math.cos(half), ...scale(axis, Math.sin(half) / s)], b.q);
    b.R = quatRows(b.q);
  }
  b.p[2] = h;
}

/* 一把骰子從 starts（每顆的 { p 位置, v 速度, q 方向, w 角速度 }）一直算到全部停下來（最多 limit 秒）。
   回傳每顆骰子的 { frames（每 1/60 秒的 { p, R }，停下來就結束）, time（幾秒停下來）, flat（是不是平躺在牌桌上）} */
function simulateDice(starts, size, limit = 3) {
  const P = PHYSICS;
  const dt = P.step;
  const h = size / 2;
  const r = size * P.round;
  const a = h - r;
  const invI = 6 / (size * size);   // 質量是 1 的正方體，轉動慣量是 邊長²/6，各個方向都一樣
  const corners = [];
  for (const x of [-a, a]) for (const y of [-a, a]) for (const z of [-a, a]) corners.push([x, y, z]);
  const samples = [...corners, ...edgePoints(a, Math.ceil(2 * a / (1.5 * r)))];   // 稜線上每隔不到 1.5r 一個點
  const reach = 2 * (a * Math.sqrt(3) + r) + 2;
  const perFrame = Math.round(1 / 60 / dt);
  const bodies = starts.map(s => ({ p: [...s.p], v: [...s.v], q: [...s.q], w: [...s.w], R: quatRows(s.q), asleep: false, still: 0, stopped: 0, flat: true }));
  const frames = bodies.map(b => [{ p: [...b.p], R: b.R }]);

  let step = 0;
  while (step * dt < limit && !bodies.every(b => b.asleep)) {
    for (const b of bodies) if (!b.asleep) b.v[2] -= P.gravity * dt;

    /* 骰子和骰子 */
    const contacts = [];
    for (let i = 0; i < bodies.length; i++) {
      for (let j = i + 1; j < bodies.length; j++) {
        const A = bodies[i];
        const B = bodies[j];
        if ((A.asleep && B.asleep) || Math.hypot(...sub(A.p, B.p)) > reach) continue;
        pairContacts(A, B, i, j, samples, a, r, contacts);
        pairContacts(B, A, j, i, samples, a, r, contacts);
      }
    }
    for (const c of contacts) {     // 停住的骰子被撞到就醒過來
      const A = bodies[c.i];
      const B = bodies[c.j];
      if (A.asleep !== B.asleep && -dot(sub(pointVelocity(A, c.at), pointVelocity(B, c.at)), c.n) > P.sleep.wake) {
        for (const b of [A, B]) Object.assign(b, { asleep: false, still: 0 });
      }
    }

    /* 骰子和牌桌：內核八個角的圓弧最低點 */
    bodies.forEach((b, i) => {
      b.onTable = false;
      if (b.asleep) return;
      for (const corner of corners) {
        const at = add(b.p, apply(b.R, corner));
        const depth = r - at[2];
        if (depth < -PHYSICS.ahead) continue;
        contacts.push({ i, j: -1, n: [0, 0, 1], at: [at[0], at[1], at[2] - r], depth });
        b.onTable = true;
      }
    });

    solveContacts(bodies, contacts, invI);

    step += 1;
    for (const b of bodies) {
      if (b.asleep) continue;
      if (b.onTable) b.w = scale(b.w, Math.max(0, 1 - P.rolling * dt));
      b.p = add(b.p, scale(b.v, dt));
      b.q = spinQuat(b.q, b.w, dt);
      b.R = quatRows(b.q);
      const slow = Math.hypot(...b.v) < P.sleep.speed && Math.hypot(...b.w) < P.sleep.spin;
      b.still = slow ? b.still + dt : 0;
      const flat = b.onTable && Math.max(...b.R[2].map(Math.abs)) > .999;
      if (b.still >= P.sleep.time && (flat || b.still > .4)) {   // 斜靠著或疊在別顆上的，等久一點也當作停了（這把會重丟）
        if (flat) settleDie(b, h);
        Object.assign(b, { asleep: true, v: [0, 0, 0], w: [0, 0, 0], stopped: step, flat });
      }
    }
    if (step % perFrame === 0) bodies.forEach((b, i) => frames[i].push({ p: [...b.p], R: b.R }));
  }

  if (step % perFrame) bodies.forEach((b, i) => frames[i].push({ p: [...b.p], R: b.R }));
  return bodies.map((b, i) => {
    const last = b.asleep ? Math.min(frames[i].length - 1, Math.ceil(b.stopped / perFrame)) : frames[i].length - 1;
    return { frames: frames[i].slice(0, last + 1), time: last / 60, flat: b.asleep && b.flat && Math.abs(b.p[2] - h) < 1 };
  });
}

/* ------------------------------------------------------------
   亂數：種子是開網頁的時間，所以每次開都不一樣。點數和丟出去的動作都用這一個，
   同一個種子、同樣的操作，擲出來就完全一樣：網址加 ?seed=數字 可以指定（這次的種子印在主控台）
   ------------------------------------------------------------ */
const DICE_SEED = Number(new URLSearchParams(location.search).get('seed')) || ({ video: 42, full: 20261025 }[new URLSearchParams(location.search).get('profile')] || Date.now());
console.info(`骰子的亂數種子：${DICE_SEED}（網址加 ?seed=${DICE_SEED} 可以重現）`);

/* mulberry32：很小的 32 位元亂數產生器，每次回傳 0～1 */
function seededRandom(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let diceRandom = seededRandom(DICE_SEED);

/* 擲 count 顆骰子的點數（每顆 1～6） */
const randomDice = count => Array.from({ length: count }, () => 1 + Math.floor(diceRandom() * 6));

/* ------------------------------------------------------------
   丟一把
   ------------------------------------------------------------ */
/* 骰子從哪上方掉下來（area）、停下來的位置不能超出哪裡（bounds）：舞台座標的橢圓 { x, y, rx, ry }，
   聚光燈的中心在 (950, 470) */
const ROLL_AREA = { x: 950, y: 420, rx: 200, ry: 130 };
const ROLL_BOUNDS = { x: 950, y: 470, rx: 390, ry: 350 };

/* 一開始在 area 上方的空中（高度是邊長的 2.5～4.5 倍），往畫面下方、往桌面丟，各自亂轉。
   彼此離得夠遠、一開始不會卡在一起；擠不下就把範圍慢慢放大 */
function throwStarts(count, size, area, rand) {
  const starts = [];
  let spread = 1;
  for (let tries = 1; starts.length < count; tries++) {
    if (tries % 50 === 0) spread *= 1.1;
    const angle = rand() * Math.PI * 2;
    const k = Math.sqrt(rand()) * spread;
    const p = [area.x + Math.cos(angle) * k * area.rx, area.y + Math.sin(angle) * k * area.ry, size * (2.5 + rand() * 2)];
    if (starts.some(s => Math.hypot(...sub(s.p, p)) < size * 1.7)) continue;
    const heading = Math.PI / 2 + (rand() - .5) * 1.6;
    const speed = size * (.5 + rand() * 3);
    const axis = normalize([rand() - .5, rand() - .5, rand() - .5]);
    starts.push({
      p, q: randomQuat(rand), w: scale(axis, 8 + rand() * 14),
      v: [Math.cos(heading) * speed, Math.sin(heading) * speed, -size * (1 + rand() * 3)],
    });
  }
  return starts;
}

/* 算一把：values 是每顆要停在幾點。
   牌桌到處都一樣，所以整把骰子可以平移：算完把停下來的那一群移到 bounds 的中間。
   播放速度也可以快慢一點（等於重力差一點點，看不出來），讓最後一顆停下來的時間落在 settle [最早, 最晚] 秒之間。
   這樣還是不好看（斜靠在別顆上、疊在別顆上、有骰子停在 bounds 外面、時間差太多）就重丟，
   最多試 12 次，都不行就用最好的那次。回傳每顆的 { frames, turn, pace（播放時間要乘多少）} */
function planRoll(values, { size, area, bounds, settle: [early, late], rand = diceRandom }) {
  let best = null;
  for (let attempt = 0; attempt < 12 && !(best && best.bad === 0); attempt++) {
    const dice = simulateDice(throwStarts(values.length, size, area, rand), size, late * 1.25 + .3);
    const end = Math.max(...dice.map(d => d.time));
    const pace = end < early ? early / end : end > late ? late / end : 1;
    const rests = dice.map(d => d.frames[d.frames.length - 1].p);
    const middle = k => (Math.min(...rests.map(p => p[k])) + Math.max(...rests.map(p => p[k]))) / 2;
    const shift = [bounds.x - middle(0), bounds.y - middle(1)];
    let bad = pace < .8 || pace > 1.25 ? 1 : 0;
    dice.forEach((d, i) => {
      if (((rests[i][0] + shift[0] - bounds.x) / bounds.rx) ** 2 + ((rests[i][1] + shift[1] - bounds.y) / bounds.ry) ** 2 > 1) bad += 1;
      if (!d.flat) bad += 5;
    });
    if (!best || bad < best.bad) best = { dice, bad, pace, shift };
  }
  const { dice, pace, shift } = best;
  return dice.map((d, i) => ({
    frames: d.frames.map(f => ({ p: [f.p[0] + shift[0], f.p[1] + shift[1], f.p[2]], R: f.R })),
    turn: faceTurn(d.frames[d.frames.length - 1].R, values[i], rand),
    pace,
  }));
}

/* 擲骰的場地：.dice-stage 裡一層影子、一層骰子（所有骰子共用一個透視，像從牌桌正上方看） */
function diceWorld(stage) {
  if (!stage.querySelector('.dice-world')) {
    make('div', 'dice-shadows', stage);
    make('div', 'dice-world', stage);
  }
  return { world: stage.querySelector('.dice-world'), shadows: stage.querySelector('.dice-shadows') };
}

/* 影子：一份只有六個深色面的骰子，跟著骰子一起動，再沿著光線斜斜地壓到牌桌上
   （.dice-shadows 整層一起半透明，所以影子重疊的地方不會更黑） */
function makeShadow(size) {
  const shadow = make('div', 'die3d-shadow');
  shadow.style.setProperty('--size', `${size}px`);
  shadow.style.transform = `matrix3d(1,0,0,0,0,1,0,0,${+(-LIGHT[0] / LIGHT[2]).toFixed(4)},${+(-LIGHT[1] / LIGHT[2]).toFixed(4)},1,0,0,0,0,1)`;
  const body = make('div', 'die3d-shadow__body', shadow);
  for (const face of DIE_FACES) make('i', '', body).style.transform = faceCss(face);
  return shadow;
}

/* 在 stage（.dice-stage）丟出 values 這幾顆骰子。整段物理先算好（在黑畫面的時候算，算的那一下卡頓看不到），
   骰子先擺在第一格的樣子；回傳 { dice, play }，play() 開始播、回傳全部停下來的 Promise。
   settle 是最後一顆停下來的時間（秒）要落在哪裡 */
function prepareRoll(stage, values, { size = DIE_SIZE.roll, area = ROLL_AREA, bounds = ROLL_BOUNDS, settle = [1.4, 1.8] } = {}) {
  const { world, shadows } = diceWorld(stage);
  const plans = planRoll(values, { size, area, bounds, settle });
  const dice = plans.map((plan, i) => {
    const rest = plan.frames[plan.frames.length - 1];
    const die = makeDie(values[i], size);
    const shadow = makeShadow(size);
    for (const node of [die, shadow]) {
      node.style.left = `${rest.p[0]}px`;
      node.style.top = `${rest.p[1]}px`;
    }
    /* 每一格：骰子的變形（位置從停下來的地方算）、每一面的明暗 */
    const turned = plan.frames.map(f => multiply(f.R, plan.turn));
    const moves = plan.frames.map((f, k) => ({ transform: matrixCss(turned[k], [f.p[0] - rest.p[0], f.p[1] - rest.p[1], f.p[2]]) }));
    const shades = DIE_FACES.map(face => turned.map(rows => ({ opacity: faceShade(rows, face) })));
    die.roll = { moves, shades, shadow, rows: turned[turned.length - 1], lift: rest.p[2], pace: plan.pace };
    showRollFrame(die, 0);
    world.append(die);
    shadows.append(shadow);
    return die;
  });
  return { dice, play: () => Promise.all(dice.map(playRoll)) };
}

/* 擺成第 k 格的樣子（播之前先停在第一格） */
function showRollFrame(die, k) {
  const { moves, shades, shadow } = die.roll;
  die.querySelector('.die3d__body').style.transform = moves[k].transform;
  shadow.firstChild.style.transform = moves[k].transform;
  die.querySelectorAll('.die3d__shade').forEach((node, i) => { node.style.opacity = shades[i][k].opacity; });
}

function playRoll(die) {
  const { moves, shades, shadow, rows, lift, pace } = die.roll;
  const timing = { duration: Math.max(1, (moves.length - 1) * 1000 / 60 * pace) };
  showRollFrame(die, moves.length - 1);
  const animations = [
    die.querySelector('.die3d__body').animate(moves, timing),
    shadow.firstChild.animate(moves, timing),
    ...[...die.querySelectorAll('.die3d__shade')].map((node, i) => node.animate(shades[i], timing)),
  ];
  return Promise.all(animations.map(done)).then(() => turnDie(die, die.dataset.value, rows, lift));
}

/* 擲骰停下來的骰子，看起來在畫面上的方框（舞台座標）：骰子頂面離牌桌一個邊長高，透視會把它放大、往外推一點，
   從這裡飛到別的地方才不會跳一下 */
function rolledBox(die) {
  const box = stageBox(die);
  const world = die.closest('.dice-world');
  if (!world) return box;
  const style = getComputedStyle(world);
  const [ox, oy] = style.perspectiveOrigin.split(' ').map(parseFloat);
  const k = parseFloat(style.perspective) / (parseFloat(style.perspective) - box.w);
  const cx = ox + (box.x + box.w / 2 - ox) * k;
  const cy = oy + (box.y + box.h / 2 - oy) * k;
  return { x: cx - box.w * k / 2, y: cy - box.h * k / 2, w: box.w * k, h: box.h * k };
}
