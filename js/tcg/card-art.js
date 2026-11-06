/* ============================================================
   卡圖：照 card-main（C:\Users\fartw\Desktop\card-main）的作法做卡片的正面。
   每張卡一個資料夾 art/<系列>/<角色>/：素材 + card.js（CARD({ name, frame, bg, chara, ... })，設定說明在 docs/cards.js），
   卡框是 images/frames/frame-*.svg，由 js/card/frame.js 畫到畫布上、銀框以上隨角度打光。
   data/tcg-data.js 的角色牌、行動牌用 card: 'invokation/furina' 指定資料夾；沒有寫或找不到圖就顯示帶名字的色塊。
   卡片的大小是 --w（px），這裡的位置全部用百分比算，所以卡片放大縮小、還沒放進畫面時都對。
   要在 data/tcg-data.js、js/card/*.js、js/tcg/render.js 之後載入（用到 make）
   ============================================================ */
const CARD_TIERS = ['bronze', 'silver', 'gold', 'shiny'];   // 由低到高（卡框等級）：銅、銀、金、璀璨（閃耀）；card.js 沒寫的當銀框（角色牌照玩家選的牌面，預設銅框）
const CARD_BG_NAMES = ['background.png', 'background.jpg', 'background.webp', 'bg.png', 'bg.jpg'];
const CARD_CHARA_NAMES = ['role.png', 'role.jpg', 'role.webp', 'chara.png', 'chara.jpg', 'character.png'];

/* 卡片 420×720（和 card.css 的高度一樣），插圖窗 = 卡片內縮一點（x 3..417、y 3..717），
   破框層從卡片上方 40% 裁到插圖窗上緣。WIN_ASPECT = 插圖窗的高 ÷ 寬 */
const CARD_ASPECT = 720 / 420;
const WIN = { left: .714, top: .417, width: 98.571, height: 99.167 };
const WIN_ASPECT = WIN.height * CARD_ASPECT / WIN.width;
const OUT_HEIGHT = 40 + WIN.top;                               // 破框層的高（卡片高度的 %）

const tierOf = def => def && CARD_TIERS.includes(def.frame) ? def.frame : 'silver';
const tierAtLeast = (def, tier) => CARD_TIERS.indexOf(tierOf(def)) >= CARD_TIERS.indexOf(tier);

/* ------------------------------------------------------------
   載入 card.js：用 <script>（直接雙擊打開網頁也能用），card.js 呼叫 CARD(設定)，資料夾由 card.js 自己的位置決定。
   同一個資料夾有 skills.js 的話（tools/fetch-skills.py 從 wiki 下載）也一起載入：SKILLS([...]) 是技能圖示和相關卡牌。
   載入完再依序找背景、角色圖的檔名；結果記在 cardDefs，同一張卡只載入一次。
   path 可以寫「資料夾#名稱」：用那張角色牌 skills.js 裡同名那一項的卡圖（技能生成的事件牌、召喚物⋯），例如 'invokation/furina#聖俗雜座'
   ------------------------------------------------------------ */
const cardDefs = {};       // 'invokation/furina' → Promise（card.js 的設定，多了 dir、bgSrc、charaSrc、skills；失敗是 { err }）
const cardLoaded = {};
const skillsLoaded = {};

const scriptFolder = () => document.currentScript.getAttribute('src').replace(/^art\//, '').replace(/\/[^/]+\.js$/, '');
window.CARD = def => {
  const path = scriptFolder();
  cardLoaded[path] = Object.assign({}, def, { dir: `art/${path}` });
};
window.SKILLS = list => { skillsLoaded[scriptFolder()] = list; };

function loadScript(src) {
  return new Promise(resolve => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = script.onerror = resolve;
    document.head.append(script);
  });
}

/* 名稱比對：不管空白和間隔號（wiki 寫「聖言述詠 · 終宵永眠」、data/tcg-data.js 可能寫「聖言述詠・終宵永眠」） */
const sameName = (a, b) => (a || '').replace(/[\s·・•]/g, '') === (b || '').replace(/[\s·・•]/g, '');

function probeImage(dir, names) {
  return new Promise(resolve => {
    const next = i => {
      if (i >= names.length) return resolve(null);
      const img = new Image();
      img.onload = () => resolve(`${dir}/${names[i]}`);
      img.onerror = () => next(i + 1);
      img.src = `${dir}/${names[i]}`;
    };
    next(0);
  });
}

function loadCardDef(path) {
  if (!path) return Promise.resolve(null);
  if(path.startsWith('images/'))return Promise.resolve({bgSrc:path,frame:'silver',breakOut:false,skills:[],fullFace:true});
  if (cardDefs[path]) return cardDefs[path];
  if (path.includes('#')) {                          // 角色牌 skills.js 裡的相關卡牌、召喚物：銅框，一張圖
    const [base, title] = path.split('#');
    cardDefs[path] = loadCardDef(base).then(owner => {
      const list = (owner && owner.skills) || [];
      /* 先找同名的那一項；召喚物的圖常常掛在技能底下，就找圖的說明（「雷暴雲（普通牌面）」、奧兹／奧茲都算同一個） */
      const plain = text => (text || '').replace(/（[^）]*）$/, '').replace(/兹/g, '茲');
      const item = list.find(s => sameName(s.title, title) && s.imgs);
      const img = item ? item.imgs[0] : list.flatMap(s => s.imgs || []).find(i => sameName(plain(i.desc), plain(title)));
      if (!img) return { err: true };                 // 沒有圖：畫面上是帶名字的色塊
      return { name: title, frame:'silver', breakOut:false, dir: owner.dir, bgSrc: `${owner.dir}/${img.src}`, charaSrc: null, skills: [] };
    });
    return cardDefs[path];
  }
  cardDefs[path] = Promise.all([loadScript(`art/${path}/card.js`), loadScript(`art/${path}/skills.js`)]).then(async () => {
    const def = cardLoaded[path];
    if (!def) { console.warn(`找不到或無法執行 art/${path}/card.js`); return { err: true }; }
    def.skills = (skillsLoaded[path] || []).map(s => Object.assign({}, s, { icon: s.icon && `${def.dir}/${s.icon}` }));
    const [bgSrc, charaSrc] = await Promise.all([
      Array.isArray(def.bg) ? 'layers' : probeImage(def.dir, def.bg ? [def.bg] : CARD_BG_NAMES),
      probeImage(def.dir, def.chara ? [def.chara] : CARD_CHARA_NAMES),
    ]);
    if (!bgSrc) console.warn(`${def.name}：找不到背景圖（${def.dir}）`);
    if (!charaSrc && tierAtLeast(def, 'gold')) console.warn(`${def.name}：金框以上要有去背的角色圖（${def.dir}）`);
    return Object.assign(def, { bgSrc, charaSrc });
  });
  return cardDefs[path];
}

/* 技能圖示：先放自己畫的 icons/tcg/sk-<種類>.svg，角色牌的 skills.js 載入後換成 wiki 的圖示。
   照技能名稱找；找不到（例如 wiki 只有英文頁面）就用同種類的第幾個（第二個元素戰技 → wiki 的第二個元素戰技）。
   data 是 data/tcg-data.js 的角色，skill 是它的一個技能 */
function skillIcon(img, data, skill) {
  img.src = `icons/tcg/sk-${skill.type}.svg`;
  loadCardDef(data && data.card).then(def => {
    const list = (def && def.skills || []).filter(s => s.icon);
    const nth = (data.skills || []).filter(s => s.type === skill.type).indexOf(skill);
    const found = list.find(s => s.kind === skill.type && sameName(s.title, skill.name))
      || list.find(s => sameName(s.title, skill.name))
      || list.filter(s => s.kind === skill.type)[nth];
    if (found) img.src = found.icon;
  });
  return img;
}

/* ------------------------------------------------------------
   卡片正面的卡圖（由後到前）：插圖窗（背景分層、角色）→ 卡框 → 彩虹鍍膜（閃耀）→ 破框的角色上半。
   card 是 .card，face 是 .card__face，width 是卡寬（px，算畫布的解析度用）；
   frame 是指定的卡框（牌面外觀的預覽用），不寫就照 TCG.appearance（玩家選用的牌面，角色牌預設銅框）；
   角色選用了皮膚（TCG.skinArt，js/tcg/decks.js 的外觀分頁）就畫皮膚那一張的卡圖，卡框一樣照玩家選的（皮膚有銅、銀、金、璀璨四種），
   exact 是不換（外觀分頁的縮圖、預覽）。回傳插圖窗
   ------------------------------------------------------------ */
function cardArt(card, face, path, name, width = 164, frame = null, exact = false) {
  if (!exact && TCG.skinArt && TCG.skinArt[path]) {
    frame = frame || TCG.appearance?.[path] || 'bronze';
    path = TCG.skinArt[path];
  }
  const win = make('div', 'card__win', face);
  make('span', 'card__label', win, name);
  const canvas = make('canvas', 'card__frame', face);
  make('div', 'card__foil', face);
  const out = make('div', 'card__out', face);
  const art = { card, win, out, frame: canvas, width, path, def: null, layers: [], charas: [], tier: frame };
  card.dataset.frame = 'silver';
  card._art = art;
  if (path && path.startsWith('images/')) {
    card.classList.add('card--printed');
    win.classList.add('has-art');
    const image = make('img', 'card__printed ready', win);
    image.src = path; image.alt = name || '';
    canvas.remove(); out.remove();
    return win;
  }
  sizeFrame(art);
  paintFrame(art);
  loadCardDef(path).then(def => {
    if (def && !def.err) fillArt(art, def);
  });
  return win;
}

/* 背景分層的深度 → 位移、放大（作法同 card-main）：
   depth 0..1：0 = 貼著角色、1 = 最遠；負值 = 比角色更近（配 front: true），往和角色同一邊移；
   depthScale（card.js，預設 .1）：每單位深度放大多少，擴大底圖、各層彼此對齊的卡設 0 */
function depthVars(def, depth) {
  const k = def.depthScale != null ? def.depthScale : .1;
  return { tx: `${(-3.5 * depth).toFixed(2)}%`, ty: `${(2.6 * depth).toFixed(2)}%`, sc: (1 + k * Math.abs(depth)).toFixed(3) };
}

function fillArt(art, def) {
  const { card, win, out } = art;
  // 錄影對局的角色框為金白色；保留牌組頁可自訂的原始框設定。
  if (art.path?.startsWith('invokation/')&&!art.path.includes('#')) def = Object.assign({}, def, {frame:art.tier||TCG.appearance?.[art.path]||'bronze',breakOut:false});
  else if (art.tier) def = Object.assign({}, def, { frame: art.tier });   // 皮膚：照玩家選的卡框（或外觀分頁預覽指定的），不照它自己 card.js 的
  art.def = def;
  card.dataset.frame = tierOf(def);
  card.classList.toggle('no-out', def.breakOut === false);
  if (def.bgSrc) win.classList.add('has-art');
  const specs = def.bgSrc === 'layers' ? def.bg : def.bgSrc ? [{ src: def.bgSrc, depth: 1 }] : [];
  const chara = def.charaSrc ? make('img', 'card__chara', win) : null;
  for (const spec of specs) {
    const kind = spec.src ? 'img' : spec.gen;
    const el = document.createElement(kind === 'img' ? 'img' : 'canvas');
    el.className = 'card__layer';
    const vars = depthVars(def, spec.depth == null ? 1 : spec.depth);
    el.style.setProperty('--tx', vars.tx);
    el.style.setProperty('--ty', vars.ty);
    el.style.setProperty('--sc', vars.sc);
    win.insertBefore(el, spec.front ? null : chara);     // front：疊在角色前面
    const layer = { el, kind, spec };
    art.layers.push(layer);
    if (kind === 'img') {
      el.alt = '';
      el.addEventListener('load', () => { layoutArt(art); el.classList.add('ready'); });
      el.src = spec.src.includes('/') ? spec.src : `${def.dir}/${spec.src}`;
    } else {                                             // 程式繪製的特效：先找這張卡自己的，再找 js/card/ 的共用特效
      layer.fx = (def.effects && def.effects[kind]) || EFFECTS[kind];
      if (!layer.fx) console.warn(`${def.name}：找不到特效「${kind}」`);
    }
  }
  if (chara) {
    art.charas = [chara, make('img', 'card__chara', out)];
    for (const img of art.charas) {
      img.alt = '';
      img.style.setProperty('--rot', `${def.charaRot || 0}deg`);
      img.addEventListener('load', () => { layoutArt(art); img.classList.add('ready'); });
      img.src = def.charaSrc;
    }
  }
  layoutArt(art);
  paintFrame(art);
  liveArts.add(art); artSeen.observe(art.card);          // 三種卡框都會隨角度打光
}

function place(el, left, top, width, height) {
  el.style.left = `${left}%`;
  el.style.top = `${top}%`;
  el.style.width = `${width}%`;
  el.style.height = `${height}%`;
}

/* 版面：插圖窗的寬 = 1、高 = WIN_ASPECT，算好再換成百分比 */
function layoutArt(art) {
  const { def, layers } = art;
  if (!def) return;
  const A = WIN_ASPECT;
  // 背景：所有分層共用同一個定位（以第一張載入完成的圖片尺寸為準；只有程式層時用 bgSize）
  const ref = layers.find(l => l.kind === 'img' && l.el.naturalWidth);
  const [nw, nh] = ref ? [ref.el.naturalWidth, ref.el.naturalHeight] : (def.bgSize || [0, 0]);
  if (nw && nh) {
    const s = Math.max(1 / nw, A / nh) * (def.bgScale || 1);
    const [fx, fy] = def.bgFocus || [.5, .5];
    const w = nw * s, h = nh * s;
    const left = Math.min(0, Math.max(1 - w, .5 - fx * w));     // 永遠蓋滿插圖窗
    const top = Math.min(0, Math.max(A - h, A / 2 - fy * h));
    const px = Math.round(art.width * canvasScale() * WIN.width / 100);   // 插圖窗寬幾個畫布像素
    for (const l of layers) {
      place(l.el, (left + (l.spec.x || 0) * w) * 100, (top + (l.spec.y || 0) * h) / A * 100, w * 100, h / A * 100);
      if (l.kind === 'img') continue;
      l.el.width = Math.round(w * px);
      l.el.height = Math.round(h * px);
      l.nw = nw;
      l.nh = nh;
      if (l.fx && !l.inited) {                                 // view = 插圖窗在背景圖座標上的範圍
        l.inited = true;
        if (l.fx.init) l.fx.init(l, [-left / s, -top / s, 1 / s, A / s]);
      }
    }
  }
  const [chIn, chOut] = art.charas;
  if (chIn && chIn.naturalWidth) {
    const h = A * (def.charaScale || 1), w = h * chIn.naturalWidth / chIn.naturalHeight;
    const left = (1 - w) / 2 + (def.charaX || 0);
    const top = (def.charaAnchor === 'bottom' ? A - h : 0) + (def.charaY || 0) * A;
    place(chIn, left * 100, top / A * 100, w * 100, h / A * 100);
    const k = WIN.height / OUT_HEIGHT;                         // 插圖窗的高 ÷ 破框層的高；破框層的底邊 = 插圖窗上緣
    place(chOut, left * 100, 100 + top / A * 100 * k, w * 100, h / A * 100 * k);
  }
}

/* ------------------------------------------------------------
   卡框：銅框畫一次就好；銀框以上每幀依傾斜角度打光，粒子特效也每幀重畫（下面的 artLoop）。
   畫布的解析度 = 卡寬 × 舞台縮放 × 螢幕像素比（至少 1.5 倍，免得框線糊掉）
   ------------------------------------------------------------ */
const REST = { rx: 0, ry: 0, px: 0, py: 0, hyp: 0 };
const liveArts = new Set();

function canvasScale() {
  const stage = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--stage-scale')) || 1;
  return Math.min(3, Math.max(1.5, stage * (window.devicePixelRatio || 1)));
}

function sizeFrame(art) {
  const k = canvasScale();
  art.frame.width = Math.round(art.width * k);
  art.frame.height = Math.round(art.width * CARD_ASPECT * k);
}

/* 畫一次（靜止的樣子）；框圖還沒載入就等它載入再畫 */
function paintFrame(art) {
  const M = MATERIALS[art.card.dataset.frame];
  if (!drawFrame(art.frame, 0, REST, M)) M.img.addEventListener('load', () => paintFrame(art), { once: true });
}

/* 捲到外面、看不到的卡不畫（例如牌組卡池） */
const artSeen = new IntersectionObserver(entries => {
  for (const e of entries) if (e.target._art) e.target._art.visible = e.isIntersecting;
});

/* 銀框以上：每幀重畫卡框和粒子。卡片離開畫面兩秒就不再理會（被換掉了）。
   沒在傾斜的卡，同材質、同大小畫出來都一樣：每幀只畫第一張，其他的直接複製 */
function artLoop(now) {
  requestAnimationFrame(artLoop);
  const rest = new Map();
  for (const art of liveArts) {
    if (!art.card.isConnected) {
      art.gone = art.gone || now;
      if (now - art.gone > 2000) { liveArts.delete(art); artSeen.unobserve(art.card); }
      continue;
    }
    art.gone = 0;
    if (art.visible === false || art.card.closest('.is-off')) continue;
    const tilt = art.card._tilt, cv = art.frame, M = MATERIALS[art.card.dataset.frame];
    if (!tilt || (tilt.rx === 0 && tilt.ry === 0)) {
      const key = art.card.dataset.frame + cv.width + 'x' + cv.height, done = rest.get(key);
      if (done) {
        const g = cv.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
        g.clearRect(0, 0, cv.width, cv.height); g.drawImage(done, 0, 0);
      } else if (drawFrame(cv, now / 1000, REST, M)) rest.set(key, cv);
    } else drawFrame(cv, now / 1000, tilt, M);
    for (const l of art.layers) if (l.inited && l.el.width) l.fx.draw(l, now / 1000);
  }
}
requestAnimationFrame(artLoop);

/* 舞台縮放變了：畫布跟著換解析度，銅框重畫一次 */
window.addEventListener('resize', () => {
  for (const card of document.querySelectorAll('.card')) {
    if (!card._art) continue;
    sizeFrame(card._art);
    layoutArt(card._art);
    paintFrame(card._art);
  }
});

