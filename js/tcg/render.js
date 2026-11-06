/* ============================================================
   七聖召喚：依 data/tcg-data.js 的內容做出畫面上的東西
   （卡片、費用徽章、說明文字、卡牌說明、角色詳情、規則解釋、骰子小圖示）。
   只負責「做出來」，要放在哪裡、什麼時候出現由 js/tcg/phases.js 決定。
   要在 js/parse.js 之後載入（用到它的 typeset 排全形標點）
   ============================================================ */
const ELEMENTS = ['omni', 'cryo', 'hydro', 'pyro', 'electro', 'anemo', 'geo', 'dendro'];
const ELEMENT_CHARS = { 冰: 'cryo', 水: 'hydro', 火: 'pyro', 雷: 'electro', 風: 'anemo', 岩: 'geo', 草: 'dendro' };
const WEAPONS = ['sword', 'claymore', 'polearm', 'bow', 'catalyst'];
const SKILL_TYPES = { normal: '普通攻擊', skill: '元素戰技', burst: '元素爆發', passive: '被動技能' };
const IMAGE_TYPES = ['png', 'jpg', 'webp'];     // 頭像依序找這幾種副檔名（卡圖見 js/tcg/card-art.js）

/* 做一個元素：make('div', 'card card--char', 父元素, '文字') */
function make(tag, className, parent, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.append(text);
  if (parent) parent.append(node);
  return node;
}

/* 圖片：依序試 png、jpg、webp，都找不到就把自己移掉（讓底下的色塊或文字露出來） */
function lookupImage(folder, name, className) {
  const img = make('img', className);
  img.alt = '';
  let tried = 0;
  img.addEventListener('error', () => {
    tried += 1;
    if (tried < IMAGE_TYPES.length) img.src = `${folder}/${name}.${IMAGE_TYPES[tried]}`;
    else img.remove();
  });
  img.src = `${folder}/${name}.${IMAGE_TYPES[0]}`;
  return img;
}

/* 元素圖示：全部是向量。七元素照 wiki 的圖描的，萬能元素是自己畫的 */
const elementSrc = element => `icons/tcg/el-${element}.svg`;

/* 七元素的顏色：原神七元素主題色（萌娘百科「原神/元素」，整理在 https://www.cnblogs.com/Genius-Society/p/17209549.html）。
   附著圖示（js/tcg/battle.js 的 auraIcon）、傷害數字（DAMAGE_TEXT）、攻擊特效（js/tcg/attack-fx.js 的 AFX_EL）都用這一組；物理、穿透不在這裡 */
const ELEMENT_COLORS = {
  pyro: '#ec4923', hydro: '#00bfff', anemo: '#359697', electro: '#945dc4', dendro: '#66ad16', cryo: '#4682b4', geo: '#debd6c',
};

function elementIcon(element) {
  const img = make('img');
  img.src = elementSrc(element);
  img.alt = '';
  return img;
}

/* ------------------------------------------------------------
   說明文字：【水元素傷害】彩色字加圖示、〔關鍵字〕底線、＊粗體＊、[名稱] 白字
   ------------------------------------------------------------ */
const RICH = /【([^】]+)】|〔([^〕]+)〕|＊([^＊]+)＊|\[([^\]]+)\]/g;

function elementOf(text) {
  for (const char of text) if (ELEMENT_CHARS[char]) return ELEMENT_CHARS[char];
  return null;
}

/* 說明文字裡的小骰子（【水元素骰】）：和骰子欄的骰子同一個樣子，縮小到和字一樣高 */
function inlineDie(element) {
  const die = make('span', 'die-icon die-icon--inline');
  die.dataset.element = element;
  die.append(elementIcon(element));
  return die;
}

/* 說明文字、規則解釋裡的元素圖示：元素顏色的圖示（原版），用白色的 el-*.svg 當遮罩、底下塗元素的顏色（css/tcg/panels.css 的 .el-badge） */
function elementBadge(element) {
  const badge = make('span', 'el-badge');
  badge.dataset.element = element;
  return badge;
}

/* 物理傷害的小圖示（icons/tcg/el-physical.svg）：和元素圖示一樣大 */
function physicalIcon() {
  const img = make('img', 'kw__icon');
  img.src = 'icons/tcg/el-physical.svg';
  img.alt = '';
  return img;
}

function richText(text) {
  const fragment = document.createDocumentFragment();
  let last = 0;
  for (const match of text.matchAll(RICH)) {
    fragment.append(typeset(text.slice(last, match.index)));
    last = match.index + match[0].length;
    const [, colored, keyword, bold, ref] = match;
    if (colored !== undefined) {
      const element = elementOf(colored);
      if (!element) { fragment.append(typeset(match[0])); continue; }   // 例如【被動】：照原樣顯示括號
      if (colored.includes('+')) {                      // 【草元素+水元素】：元素反應，兩個元素圖示（原版），不寫字
        const pair = make('span', 'el-txt el-txt--pair');
        for (const part of colored.split('+')) if (elementOf(part)) pair.append(elementBadge(elementOf(part)));
        fragment.append(pair);
        continue;
      }
      /* 【X元素傷害】有規則解釋（角色的 wiki：附著元素、可發生的元素反應）就是元素顏色的底線字，可以點開（原版） */
      const span = make('span', /元素傷害$/.test(colored) && TCG.keywords[colored] ? 'el-txt kw' : 'el-txt');
      if (span.classList.contains('kw')) span.dataset.keyword = colored;
      span.dataset.element = element;
      span.append(colored.endsWith('骰') ? inlineDie(element) : elementBadge(element));
      if (colored.length > 1) span.append(typeset(colored));             // 只寫一個字（【火】）就只有圖示
      fragment.append(span);
    } else if (keyword !== undefined) {
      const span = make('span', TCG.keywords[keyword] ? 'kw' : 'ref');
      span.dataset.keyword = keyword;
      if (keyword === '物理傷害') span.append(physicalIcon());     // 物理傷害前面也有圖示（原版）
      span.append(richText(keyword));
      fragment.append(span);
    } else if (bold !== undefined) {
      /* ＊可用次數：＊、＊持續回合：＊這種有規則解釋的標籤：和 wiki 說明裡的〔可用次數〕一樣是底線字（可以點），冒號照常 */
      const label = bold.replace(/[：:]$/, '');
      if (label !== bold && TCG.keywords[label]) {
        const span = make('span', 'kw');
        span.dataset.keyword = label;
        span.append(richText(label));
        fragment.append(span, typeset(bold.slice(label.length)));
        continue;
      }
      const b = make('b');
      b.append(richText(bold));
      fragment.append(b);
    } else {
      fragment.append(make('span', 'ref', null, `[${ref}]`));
    }
  }
  fragment.append(typeset(text.slice(last)));
  return fragment;
}

/* 一段說明文字（保留 \n 換行） */
function richBlock(className, text, parent) {
  const block = make('div', `rich ${className}`, parent);
  block.append(richText(text));
  return block;
}

/* 一段說明文字裡的底線字（照出現的順序，不重複）：〔關鍵字〕、＊粗體標籤＊（例如「持續回合：」）、有規則解釋的【X元素傷害】。
   skip 是不列的（例如技能生成的召喚物、狀態：點它們是打開它們自己的說明，不是規則解釋） */
function textKeywords(text, skip = []) {
  const words = [];
  for (const [, colored, keyword, bold] of String(text || '').matchAll(RICH)) {
    const word = keyword || (bold && bold.replace(/[：:]$/, '')) || (colored && /元素傷害$/.test(colored) ? colored : null);
    if (word && TCG.keywords[word] && !skip.includes(word) && !words.includes(word)) words.push(word);
  }
  return words;
}

/* 召喚物、狀態的說明第一行如果是種類（出戰狀態、角色狀態、召喚物…），畫成金色的一行，不當成說明 */
const KIND_LINE = /^(出戰狀態|角色狀態|狀態|召喚物|支援區|支援|裝備|特技|事件牌|天賦)$/;
function splitKind(text) {
  const [first, ...rest] = String(text || '').split('\n');
  return KIND_LINE.test(first.trim()) ? [first.trim(), rest.join('\n')] : ['', String(text || '')];
}

/* 召喚物、狀態的說明卡（點技能說明裡它的名字時打開，原版）：名字、金色的種類、說明（裡面的底線字可以再點開規則解釋） */
function entitySheet(title, text) {
  const sheet = make('div', 'sheet entity-sheet');
  sheet.dataset.entity = title;
  make('div', 'entity-sheet__name', sheet, typeset(title));
  const [kind, body] = splitKind(text);
  if (kind) make('div', 'entity-sheet__kind', sheet, kind);
  richBlock('entity-sheet__text', body, sheet);
  return sheet;
}

/* 畫面上一段說明（技能列、狀態列、卡牌說明…）裡的底線字，要列進「規則解釋」的順序：
   照出現的順序、不重複，【X元素傷害】放在最後（原版）。只列 keywords 裡有寫說明的 */
function keywordsIn(node) {
  const words = [];
  const damage = [];
  for (const kw of node.querySelectorAll('.kw')) {
    const word = kw.dataset.keyword;
    if (!word || !TCG.keywords[word] || words.includes(word) || damage.includes(word)) continue;
    (/元素傷害$/.test(word) ? damage : words).push(word);
  }
  return [...words, ...damage];
}

/* ------------------------------------------------------------
   費用徽章（骰子欄的小骰子在 js/tcg/dice.js 的 railDie）
   ------------------------------------------------------------ */
/* 骰子只有一種（數字骰，沒有元素）：費用裡的元素骰、相同、任意都是骰子，畫成一個灰色的費用，數字是加起來的顆數
   （例如普通攻擊 [元素 1, 相同 2] 是一個灰色的 3）。充能這類不是骰子的費用照舊另外畫。
   付的骰子點數和要夠（js/tcg/engine.js 的 payNeed：原本的元素骰每顆算 4 點、其他每顆 1 點），標在灰色費用的下面「≥ 點數和」 */
const MATCH_ELEMENTS = ['cryo', 'hydro', 'pyro', 'electro', 'anemo', 'geo', 'dendro'];
const DICE_KINDS = [...MATCH_ELEMENTS, 'same', 'any', 'omni'];
function mergedCost(cost) {
  const parts = Array.isArray(cost) ? cost : [];
  const dice = parts.filter(([kind]) => DICE_KINDS.includes(kind));
  const rest = parts.filter(([kind]) => !DICE_KINDS.includes(kind));
  return dice.length ? [['same', dice.reduce((n, [, v]) => n + v, 0)], ...rest] : rest;
}

function costBadge([element, count], total) {
  const badge = make('span', `cost cost--${element}`);
  make('b', '', badge, String(count));
  if (total != null) {
    badge.classList.add('is-match');
    make('i', 'cost__sum', badge, `≥${total}`);
    badge.title = `付的 ${count} 顆骰子點數和要 ≥ ${total}`;
  }
  return badge;
}

/* 整個費用要的點數和；沒有元素骰（點數不限）就是 null */
function costTotal(cost) {
  const parts = (Array.isArray(cost) ? cost : []).filter(([kind]) => kind !== 'energy' && kind !== 'special');
  const element = parts.reduce((n, [kind, v]) => n + (MATCH_ELEMENTS.includes(kind) ? v : 0), 0);
  const count = parts.reduce((n, [, v]) => n + v, 0);
  if (element <= 0) return null;
  return typeof payNeed === 'function' ? payNeed(count, element) : element * 4 + (count - element);
}
/* 一整個費用的徽章：骰子合併成一個灰色的（下面標點數和），後面接充能等其他費用 */
function costBadges(cost) {
  const total = costTotal(cost);
  return mergedCost(cost).map(([kind, count]) => costBadge([kind, count], kind === 'same' ? total : null));
}

function costRow(cost, className) {
  const row = make('span', className);
  const parts = Array.isArray(cost) ? cost : [];       // 被動技能的 cost 是規則鉤子（函式），不是費用
  row.append(...costBadges(parts));
  return row;
}

/* ------------------------------------------------------------
   卡片：.card > .card__inner > 正面（卡圖、卡框、徽章）＋背面。
   卡圖和卡框照 card-main 的作法，由 js/tcg/card-art.js 的 cardArt 做（data/tcg-data.js 的 card 指定 art/ 底下的資料夾）
   ------------------------------------------------------------ */
function cardShell(className, width, data) {
  const card = make('div', `card ${className}`);
  if (width) card.style.setProperty('--w', width);
  const inner = make('div', 'card__inner', card);
  const face = make('div', 'card__face', inner);
  make('div', 'card__back', inner);
  if (data) cardArt(card, face, data.card, data.name, width || 164, data.frame, data.exactArt);
  return { card, face };
}

/* 角色牌：左上角生命值、右邊充能格；mark 是中間的標記（打勾）；frame 是指定的卡框（不寫就照玩家選用的牌面）；
   exact：照角色自己的卡圖畫，不換成選用的皮膚（外觀分頁的預覽） */
function charCard(id, { width, energy = 0, mark = 'check', frame = null, exact = false } = {}) {
  const data = TCG.characters[id];
  const { card, face } = cardShell('card--char', width, frame || exact ? Object.assign({}, data, { frame, exactArt: exact }) : data);
  card.dataset.id = id;
  card.dataset.element = data.element;
  const hp = make('span', 'card__hp', face);
  make('b', '', hp, String(data.hp));
  const pips = make('span', 'card__energy', face);
  for (let i = 0; i < data.energy; i++) make('i', i < energy ? 'is-full' : '', pips);
  if (mark) {
    const img = make('img', 'card__mark', face);
    img.src = `icons/tcg/${mark}.svg`;
    img.alt = '';
  }
  return card;
}

/* 秘傳卡的菱形寶石 */
function legendGem(className) {
  const img = make('img', className);
  img.src = 'icons/tcg/legend.svg';
  img.alt = '';
  return img;
}

/* 行動牌：左上角的費用（只顯示第一組），秘傳卡的費用下面多一顆寶石 */
function actionCard(id, { width } = {}) {
  const data = TCG.cards[id] || { name: id, cost: [['same', 0]] };
  const { card, face } = cardShell('card--action', width, data);
  card.dataset.id = id;
  card.dataset.element = (data.cost && data.cost[0] && ELEMENTS.includes(data.cost[0][0])) ? data.cost[0][0] : 'event';
  const cost = costBadges(data.cost)[0] || costBadge(['same', 0], null);   // 骰子合併成一個灰色的費用（見 mergedCost）
  cost.classList.add('card__cost');
  face.append(cost);
  if (data.legend) face.append(legendGem('card__legend'));
  return card;
}

/* 手牌的排序（data/tcg-data.js 的 sort）：數字小的在左邊，沒寫的排在最後，一樣的維持原本的先後（js/tcg/battle.js 的手牌） */
const sortKey = id => (TCG.cards[id] && TCG.cards[id].sort) ?? 999;

function backCard(width) {
  return cardShell('card--back', width).card;
}

/* ------------------------------------------------------------
   卡牌說明（滑鼠移到行動牌上時）
   ------------------------------------------------------------ */
function cardTip(id) {
  const data = TCG.cards[id];
  const tip = make('div', 'sheet card-tip');
  if (!data) return tip;
  make('div', 'sheet__name', tip, data.name);
  const icons = make('div', 'sheet__icons', tip);
  for (const name of data.icons || []) {
    const img = make('img', '', icons);
    img.src = 'icons/tcg/tag-card.svg';
    img.alt = '';
    img.dataset.tag = name;
  }
  const costs = make('div', 'card-tip__costs', tip);
  costs.append(...costBadges(data.cost));             // 骰子合併成一個灰色的費用（見 mergedCost）
  if (data.legend) costs.append(legendGem('card-tip__legend'));
  make('div', 'sheet__kind', tip, data.kind || '');
  richBlock('card-tip__text', data.text || '', tip);
  return tip;
}

/* ------------------------------------------------------------
   角色詳情：名字、標籤、技能列（點一下展開說明）
   ------------------------------------------------------------ */
function tagIcon(tag) {
  const img = make('img');
  img.alt = '';
  if (ELEMENTS.includes(tag)) {
    img.src = elementSrc(tag);
    img.className = 'is-element';
  } else {
    const key = WEAPONS.includes(tag) ? tag : ({ '蒙德': 'mondstadt', '璃月': 'liyue', '稻妻': 'inazuma', '須彌': 'sumeru', '楓丹': 'fontaine', '納塔': 'natlan', '挪德卡萊': 'nodkrai', 'Nod-Krai': 'nodkrai', 'Fontaine': 'fontaine', '愚人眾': 'fatui' })[tag] || 'faction';
    img.src = 'icons/tcg/tag-' + key + '.svg';
    img.title = tag;
  }
  return img;
}

/* 技能名照原版的寫法顯示：規則檔照 wiki 寫成「取景 · 冰點構圖法」（點的前後有空格），畫面上不留空格（「取景·冰點構圖法」，
   和卡牌說明裡寫的一樣）。規則裡會用名字找技能（s.name === skill.name），所以只改顯示，不改資料 */
function skillTitle(name) {
  return String(name || '').replace(/\s*([·・])\s*/g, '$1');
}

function skillRow(skill, index, data) {
  const row = make('div', 'skill-row');
  row.dataset.index = index;
  row.dataset.type = skill.type;                      // 元素爆發的圖示框不一樣（css/tcg/panels.css）
  const head = make('button', 'skill-row__head', row);
  head.type = 'button';
  const icon = make('img', 'skill-row__icon', head);
  skillIcon(icon, data, skill);                       // wiki 的技能圖示（js/tcg/card-art.js）
  icon.alt = '';
  const main = make('span', 'skill-row__main', head);
  make('span', 'skill-row__name', main, typeset(skillTitle(skill.name)));
  if (Array.isArray(skill.cost)) main.append(costRow(skill.cost, 'skill-row__cost'));
  make('span', 'skill-row__chev', head);

  const body = make('div', 'skill-row__body', row);
  const type = make('button', 'skill-row__type kw', body, SKILL_TYPES[skill.type]);
  type.type = 'button';
  type.dataset.keyword = SKILL_TYPES[skill.type];
  richBlock('skill-row__text', skill.text || '', body);
  for (const note of skill.notes || []) {
    const box = make('div', 'note', body);
    make('div', 'note__title', box, note.title);
    richBlock('note__text', note.text, box);
  }
  return row;
}

function charSheet(id) {
  const data = TCG.characters[id];
  const sheet = make('div', 'sheet char-sheet');
  make('div', 'sheet__name', sheet, data.name);
  const tags = make('div', 'sheet__icons', sheet);
  for (const tag of data.tags || []) tags.append(tagIcon(tag));
  data.skills.forEach((skill, i) => sheet.append(skillRow(skill, i, data)));
  return sheet;
}

/* 規則解釋：標題列＋每個關鍵字一段 */
function ruleSheet(words) {
  const sheet = make('div', 'sheet rule-sheet');
  make('div', 'rule-sheet__head', sheet, '規則解釋');
  for (const word of words) sheet.append(ruleEntry(word));
  return sheet;
}

/* 規則解釋的一段：名字（X元素傷害前面有元素圖示、物理傷害有小圖示）、種類（狀態、召喚物才有）、說明 */
function ruleEntry(word) {
  const rule = make('div', 'rule');
  rule.dataset.keyword = word;
  const title = make('div', 'rule__title', rule);
  const element = /元素傷害$/.test(word) && elementOf(word);
  if (element) {
    const span = make('span', 'el-txt', title);
    span.dataset.element = element;
    span.append(elementBadge(element), word);
  } else {
    if (word === '物理傷害') title.append(physicalIcon());
    title.append(word);
  }
  const [kind, body] = splitKind(TCG.keywords[word]);   // 護盾、凍結這種是狀態：第一行是種類
  if (kind) make('div', 'rule__kind', rule, kind);
  richBlock('rule__text', body, rule);
  return rule;
}

/* 點了底線字：規則解釋裡標亮那個字的那一段，捲到看得到（規則解釋要已經放進畫面）。
   還沒有那一段就加進來：放在 after（點到的字所在的那一段）後面，沒給就放最後。回傳那一段 */
function focusRule(sheet, word, after = null) {
  if (!TCG.keywords[word]) return null;
  let rule = [...sheet.querySelectorAll('.rule')].find(r => r.dataset.keyword === word);
  if (!rule) {
    rule = ruleEntry(word);
    if (after && after.parentElement === sheet) after.after(rule);
    else sheet.append(rule);
  }
  sheet.querySelectorAll('.rule.is-focus').forEach(r => r.classList.remove('is-focus', 'is-flash'));
  rule.classList.add('is-focus');
  void rule.offsetWidth;                                // 同一段再點一次也重新閃一下
  rule.classList.add('is-flash');
  sheet.dataset.focus = word;
  /* 捲動：上緣不要被固定在上面的「規則解釋」標題列蓋住；比看得到的範圍高的話對齊上緣 */
  const head = sheet.querySelector('.rule-sheet__head');
  const top = rule.offsetTop - (head ? head.offsetHeight : 0) - 6;
  const bottom = rule.offsetTop + rule.offsetHeight - sheet.clientHeight + 6;
  if (sheet.scrollTop > top) sheet.scrollTop = top;
  else if (sheet.scrollTop < bottom) sheet.scrollTop = Math.min(top, bottom);
  return rule;
}

/* ------------------------------------------------------------
   名牌：頭像（沒有圖就顯示名字的第一個字）、名字、狀態
   ------------------------------------------------------------ */
/* 角色頭像：直接從卡圖裁出臉的那一塊，不另外畫（臉的位置在 data/card-index.js 的 face：[中心 x, 中心 y, 臉寬]，
   卡圖寬、高的比例）。圓的直徑 = 臉寬 × FACE_ZOOM（和 tools/make-card-index.py 的 ZOOM 一樣）。
   大小、位置都用百分比，所以牌組編輯的大圓、名牌、技能橫幅的小圓都用同一套。回傳 loadCardDef 的 Promise */
const FACE_ZOOM = 2.2;
const ART_RATIO = 720 / 420;                  // 卡圖的高 ÷ 寬
let faceOf = null;

function faceCrop(el, card) {
  if (!faceOf) faceOf = Object.fromEntries((window.CARD_INDEX || []).map(entry => [entry.card, entry.face]));
  const [cx, cy, fw] = faceOf[card] || [.5, .3, .3];
  const kx = 1 / (fw * FACE_ZOOM);            // 卡圖的寬是圓的幾倍
  const ky = kx * ART_RATIO;                  // 卡圖的高是圓的幾倍
  const at = (c, k) => (k === 1 ? 50 : (.5 - c * k) / (1 - k) * 100);   // 讓卡圖上的 c 落在圓心的 background-position
  el.style.backgroundRepeat = 'no-repeat';
  el.style.backgroundSize = `${kx * 100}% auto`;
  el.style.backgroundPosition = `${at(cx, kx)}% ${at(cy, ky)}%`;
  el.style.backgroundImage = `url("art/${card}/background.png")`;
  return loadCardDef(card).then(def => {
    if (def && !def.err && def.bgSrc && def.bgSrc !== 'layers') el.style.backgroundImage = `url("${def.bgSrc}")`;
    return def;
  });
}

function avatar(player, className = 'plate__avatar') {
  const box = make('span', className);
  if (player.avatar && player.avatar.includes('/')) {
    const face = make('span', 'plate__portrait', box);
    faceCrop(face, player.avatar);
    face.title = player.name;
  } else {box.append(lookupImage('images/avatars', player.avatar, ''));make('span','',box,[...player.name][0]);}
  return box;
}

function fillPlate(plate, player, status) {
  plate.replaceChildren(avatar(player));
  const text = make('span', 'plate__text', plate);
  make('div', 'plate__name', text, player.name);
  make('div', 'plate__status', text, status);
  if (plate.classList.contains('plate')) {
    const gem = make('img', 'plate__gem', plate);
    gem.src = 'icons/tcg/gem.svg';
    gem.alt = '';
  }
}

/* 技能的橫幅內容：頭像、技能名、技能種類（被動技能、普通攻擊、元素戰技、元素爆發）、右端的技能徽章 */
function fillBanner(banner, id, skill, type = 'passive') {
  const data = TCG.characters[id] || { name: id };
  banner.replaceChildren(avatar({ name: data.name, avatar: id }));
  const text = make('span', 'skill-banner__text', banner);
  make('div', 'skill-banner__name', text, typeset(skill || ''));
  make('div', 'skill-banner__type', text, SKILL_TYPES[type] || (type === 'technique' ? '特技' : '被動技能'));
  banner.dataset.type = type;
  const badge = make('span', 'skill-banner__badge', banner);
  const icon = make('img', '', badge);
  skillIcon(icon, data, (data.skills || []).find(s => s.name === skill) || { type, name: skill });
  icon.alt = '';
}

/* 牌局紀錄的一列：字包在一個 span 裡（列是 grid，不包的話全形標點的 span 會變成另一格） */
function logRow(text) {
  const row = make('li', 'game-log__row');
  make('span', '', row, typeset(text));
  return row;
}
