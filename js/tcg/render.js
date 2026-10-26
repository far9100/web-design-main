/* ============================================================
   七聖召喚：依 tcg-data.js 的內容做出畫面上的東西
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

/* 元素圖示：七元素是 wiki 的圖（art/Invokation/tools/fetch_skills.py 下載的 el-*.png），萬能元素 wiki 沒有，用自己畫的 svg */
const elementSrc = element => `icons/tcg/el-${element}.${element === 'omni' ? 'svg' : 'png'}`;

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
      const span = make('span', 'el-txt');
      span.dataset.element = element;
      span.append(colored.endsWith('骰') ? inlineDie(element) : elementIcon(element));
      if (colored.length > 1) span.append(typeset(colored));             // 只寫一個字（【火】）就只有圖示
      fragment.append(span);
    } else if (keyword !== undefined) {
      const span = make('span', TCG.keywords[keyword] ? 'kw' : 'ref');
      span.dataset.keyword = keyword;
      span.append(richText(keyword));
      fragment.append(span);
    } else if (bold !== undefined) {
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

/* 一個技能的「規則解釋」要列出哪些關鍵字（點這個技能說明裡的底線字時打開）：
     技能類別（被動技能、元素爆發…）→ 說明和附註裡的〔關鍵字〕、＊粗體標籤＊（例如「持續回合：」）→
     【X元素傷害】放在最後。只列 keywords 裡有寫說明的；附註自己的標題（例如普世歡騰）已經寫在附註裡，不再列 */
function skillKeywords(skill) {
  const notes = skill.notes || [];
  const titles = notes.map(note => note.title);
  const words = [];
  const damage = [];
  const add = (list, word) => {
    if (TCG.keywords[word] && !titles.includes(word) && !list.includes(word)) list.push(word);
  };
  add(words, SKILL_TYPES[skill.type]);
  for (const text of [skill.text || '', ...notes.map(note => note.text)]) {
    for (const [, colored, keyword, bold] of text.matchAll(RICH)) {
      if (keyword) add(words, keyword);
      else if (bold) add(words, bold.replace(/[：:]$/, ''));
      else if (colored && /元素傷害$/.test(colored)) add(damage, colored);
    }
  }
  return [...words, ...damage];
}

/* ------------------------------------------------------------
   費用徽章（骰子欄的小骰子在 js/tcg/dice.js 的 railDie）
   ------------------------------------------------------------ */
function costBadge([element, count]) {
  const badge = make('span', `cost cost--${element}`);
  make('b', '', badge, String(count));
  return badge;
}

function costRow(cost, className) {
  const row = make('span', className);
  for (const part of cost || []) row.append(costBadge(part));
  return row;
}

/* ------------------------------------------------------------
   卡片：.card > .card__inner > 正面（卡圖、卡框、徽章）＋背面。
   卡圖和卡框照 card-main 的作法，由 js/tcg/card-art.js 的 cardArt 做（tcg-data.js 的 card 指定 art/ 底下的資料夾）
   ------------------------------------------------------------ */
function cardShell(className, width, data) {
  const card = make('div', `card ${className}`);
  if (width) card.style.setProperty('--w', width);
  const inner = make('div', 'card__inner', card);
  const face = make('div', 'card__face', inner);
  make('div', 'card__back', inner);
  if (data) cardArt(card, face, data.card, data.name, width || 164);
  return { card, face };
}

/* 角色牌：左上角生命值、右邊充能格；mark 是中間的標記（打勾） */
function charCard(id, { width, energy = 0, mark = 'check' } = {}) {
  const data = TCG.characters[id];
  const { card, face } = cardShell('card--char', width, data);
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
function actionCard(id, { width, mark } = {}) {
  const data = TCG.cards[id] || { name: id, cost: [['same', 0]] };
  const { card, face } = cardShell('card--action', width, data);
  card.dataset.id = id;
  card.dataset.element = (data.cost && data.cost[0] && ELEMENTS.includes(data.cost[0][0])) ? data.cost[0][0] : 'event';
  const cost = costBadge((data.cost && data.cost[0]) || ['same', 0]);
  cost.classList.add('card__cost');
  if (cost.classList.contains('cost--same')) cost.className = 'cost card__cost';   // 手牌上的「任意」費用是白色的
  face.append(cost);
  if (data.legend) face.append(legendGem('card__legend'));
  if (mark) {
    const img = make('img', 'card__mark', face);
    img.src = `icons/tcg/${mark}.svg`;
    img.alt = '';
  }
  return card;
}

/* 手牌的排序（tcg-data.js 的 sort）：數字小的在左邊，沒寫的排在最後，一樣的維持原本的先後 */
const sortKey = id => (TCG.cards[id] && TCG.cards[id].sort) ?? 999;

function sortHand(ids) {
  return [...ids].sort((a, b) => sortKey(a) - sortKey(b));
}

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
  for (const part of data.cost || []) {
    const badge = costBadge(part);
    if (part[0] === 'same') badge.className = 'cost';
    costs.append(badge);
  }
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

function skillRow(skill, index, data) {
  const row = make('div', 'skill-row');
  row.dataset.index = index;
  const head = make('button', 'skill-row__head', row);
  head.type = 'button';
  const icon = make('img', 'skill-row__icon', head);
  skillIcon(icon, data, skill);                       // wiki 的技能圖示（js/tcg/card-art.js）
  icon.alt = '';
  const main = make('span', 'skill-row__main', head);
  make('span', 'skill-row__name', main, typeset(skill.name));
  if (skill.cost) main.append(costRow(skill.cost, 'skill-row__cost'));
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
  for (const word of words) {
    const rule = make('div', 'rule', sheet);
    rule.dataset.keyword = word;
    const title = make('div', 'rule__title', rule);
    const element = /元素傷害$/.test(word) && elementOf(word);
    if (element) {
      const span = make('span', 'el-txt', title);
      span.dataset.element = element;
      span.append(elementIcon(element), word);
    } else {
      title.append(word);
    }
    richBlock('rule__text', TCG.keywords[word], rule);
  }
  return sheet;
}

/* ------------------------------------------------------------
   名牌：頭像（沒有圖就顯示名字的第一個字）、名字、狀態
   ------------------------------------------------------------ */
function avatar(player, className = 'plate__avatar') {
  const box = make('span', className);
  if (player.avatar && player.avatar.includes('/')) {
    if(TCG.portraits?.[player.avatar]){const img=make('img','',box);img.src=TCG.portraits[player.avatar];img.alt=player.name;return box;}
    const data = characterData(player.avatar);
    const face = make('span', 'plate__portrait', box);
    loadCardDef(player.avatar).then(def => {
      if (def && !def.err && def.bgSrc && def.bgSrc !== 'layers') face.style.backgroundImage = 'url(' + def.bgSrc + ')';
    });
    face.title = data.name;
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
