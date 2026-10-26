/* ============================================================
   七聖召喚：照規則引擎（js/tcg/engine.js）打一局的畫面
     · 開局前：決定雙方角色（我方是牌組畫面選的出戰牌組、對方隨機三位），載入規則檔和卡圖，開一局
     · 播放引擎記下的 events：傷害數字、治療、元素附著、狀態和召喚物進出、切換角色、抓牌、打牌…
     · 輪到我方：技能鈕、點後臺角色再按「切換角色」、點手牌打出、回合鈕宣布結束；輪到對方：AI（js/tcg/ai.js）
   VS、換牌、選出戰角色、擲骰這些畫面還是 js/tcg/phases.js 的，這裡負責對局本身。
   要在 phases.js 之後載入
   ============================================================ */
const BATTLE = { g: null, view: null, lineup: [[], []], input: null, select: null };

const WEAPON_TAGS = { 單手劍: 'sword', 雙手劍: 'claymore', 長柄武器: 'polearm', 弓: 'bow', 法器: 'catalyst' };
const KIND_NAMES = { event: '事件牌', support: '支援牌', equip: '裝備牌' };
const ELEMENT_COLORS = {
  physical: '#f2f2f2', piercing: '#c9c9c9', cryo: '#9fe8f5', hydro: '#4fb6ff', pyro: '#ff9a5c', electro: '#d49bff',
  anemo: '#7fe6c8', geo: '#f5cc5b', dendro: '#a5dd52',
};
const folderOf = path => path.split('/').pop();

/* ------------------------------------------------------------
   角色：規則檔（js/tcg/chars/<資料夾>.js）＋卡圖和技能說明（art/<路徑>/card.js、skills.js）→ 畫面用的 TCG.characters[路徑]
   ------------------------------------------------------------ */
/* wiki 的說明文字加上標記：元素傷害變成帶圖示的彩色字、穿透傷害可以點開規則解釋 */
function markup(text) {
  // 只處理尚未標記的片段，重複呼叫不產生巢狀括號。
  const words = Object.keys(TCG.keywords).sort((a, b) => b.length - a.length);
  return String(text || '').split(/(【[^】]*】|〔[^〕]*〕|＊[^＊]*＊|\[[^\]]*\])/g).map(part => {
    if (/^[【〔＊\[]/.test(part)) return part;
    let result = '', at = 0;
    while (at < part.length) {
      const elemental = part.slice(at).match(/^[冰水火雷風岩草]元素(傷害|骰)/);
      if (elemental) { result += '【' + elemental[0] + '】'; at += elemental[0].length; continue; }
      const word = words.find(w => part.startsWith(w, at));
      if (word) { result += '〔' + word + '〕'; at += word.length; }
      else result += part[at++];
    }
    return result;
  }).join('');
}

/* 技能說明的第一段是說明，後面空一行的是召喚物、狀態的說明（第一行是名字） */
function splitNotes(text) {
  const [main, ...rest] = (text || '').split(/\n\s*\n/);
  const definitions = rest.map(block => {
    const [title, ...lines] = block.trim().split('\n');
    return { title: title.trim(), text: lines.join('\n') };
  }).filter(note => note.title && note.text);
  for(const note of definitions) if(!TCG.keywords[note.title])TCG.keywords[note.title]=note.text;
  // 技能直接生成的狀態留在技能下；狀態中引用的次級規則放到旁邊的規則面板。
  const notes=definitions.filter(note=>main.includes(note.title)).map(note=>({...note,text:markup(note.text)}));
  return [markup(main.trim()), notes];
}

function fighterData(path, wiki) {
  const rules = CHAR_RULES[path];
  const info = charInfo(path);
  for (const item of wiki) {
    if (!item.title || !item.text || ['normal', 'skill', 'burst', 'passive'].includes(item.kind)) continue;
    if (!TCG.keywords[item.title]) TCG.keywords[item.title] = item.text;
  }
  const index = (CARD_INDEX || []).find(c => c.card === path) || {};
  const nth = {};
  const skills = rules.skills.filter(s => !s.prepared).map(skill => {
    const sameKind = wiki.filter(w => w.kind === skill.type);
    nth[skill.type] = nth[skill.type] || 0;
    const found = wiki.find(w => sameName(w.title, skill.name)) || sameKind[nth[skill.type]];
    nth[skill.type] += 1;
    const [text, notes] = splitNotes(skill.text || (found && found.text) || '');
    // Wiki 將召喚物／狀態定義放在獨立條目，補回技能下方的附註。
    for (const item of wiki) {
      if (!['summon', 'combat-status', 'status', 'event'].includes(item.kind) || !item.text) continue;
      if (!(skill.text || (found && found.text) || '').includes(item.title)) continue;
      if (!notes.some(n => n.title === item.title)) notes.push({ title: item.title, text: markup(item.text) });
    }
    return { name: skill.name, type: skill.type, cost: skill.cost, text, notes };
  });
  return {
    card: path, name: info.name, hp: info.hp, energy: info.energy, element: info.element, skills,
    tags: [info.element, WEAPON_TAGS[info.weapon], ...(index.camp || [])].filter(Boolean),
  };
}

/* 載入一位角色；沒有規則檔就回傳 false */
async function loadFighter(path) {
  if (!CHAR_RULES[path]) await loadScript(`js/tcg/chars/${folderOf(path)}.js`);
  if (!CHAR_RULES[path]) return false;
  const def = await loadCardDef(path);
  TCG.characters[path] = fighterData(path, (def && !def.err && def.skills) || []);
  for (const card of Object.values(CARD_RULES)) {
    if (card.scope !== path || TCG.cards[card.id]) continue;
    TCG.cards[card.id] = { card: card.id, name: card.name, cost: card.cost || [['same', 0]], kind: KIND_NAMES[card.kind] || '', text: markup(card.text || ''), sort: 50 };
  }
  return true;
}

/* ------------------------------------------------------------
   開局：雙方角色、牌組，開一局（beginMatch 會洗牌、各抓 5 張）
   ------------------------------------------------------------ */
function ownLineup() {
  if (FULL_MATCH.enabled) return { chars: [...FULL_MATCH.own], cards: FULL_MATCH.deck.flatMap(([id, n]) => Array(n).fill(id)) };
  const replay = typeof VIDEO_PROFILE !== 'undefined' && VIDEO_PROFILE.enabled;
  const deck = typeof DK !== 'undefined' ? DK.decks[replay ? 3 : DK.active] : null;
  const chars = deck ? deck.characters.filter(Boolean) : [];
  return {
    chars: chars.length === 3 ? chars : ['Invokation/Furina', 'Invokation/Columbina', 'Invokation/Lauma'],
    cards: deck ? deck.actions.flatMap(([id, n]) => Array(n).fill(id)) : [],
  };
}

async function setupBattle() {
  BATTLE.openingPlayed=false;
  BATTLE.result = null;
  if(VIDEO_PROFILE.enabled || FULL_MATCH.enabled) diceRandom=seededRandom(DICE_SEED);
  const own = ownLineup();
  const ownOk = await Promise.all(own.chars.map(loadFighter));
  own.chars.forEach((path, i) => { if (!ownOk[i]) console.warn(`${path} 還沒有規則檔（js/tcg/chars/${folderOf(path)}.js）`); });

  /* 對方：隨機三位（還沒有規則檔的跳過） */
  const replay = typeof VIDEO_PROFILE !== 'undefined' && VIDEO_PROFILE.enabled;
  const fixed = replay ? VIDEO_PROFILE.opponent : FULL_MATCH.enabled ? FULL_MATCH.opponent : null;
  const pool = fixed ? [...fixed] : CARD_INDEX.map(c => c.card);
  for (let i = fixed ? 0 : pool.length - 1; i > 0; i--) {
    const j = Math.floor(diceRandom() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const opp = [];
  for (const path of pool) {
    if (opp.length >= 3) break;
    if (!opp.includes(path) && (CHAR_RULES[path] || await loadFighter(path))) {
      if (!TCG.characters[path] || !TCG.characters[path].skills) await loadFighter(path);
      opp.push(path);
    }
  }
  const mine = own.chars.filter((path, i) => ownOk[i]);
  while (mine.length < 3) mine.push(opp[mine.length]);

  // 對手的名稱、肖像照挑戰資料（js/tcg/content.js 的 MATCH_CONFIG），換挑戰時不會留下上一場的
  TCG.players.opp = { name: MATCH_CONFIG.npc.name, avatar: MATCH_CONFIG.npc.avatar || opp[0] };
  BATTLE.lineup = [mine, opp];
  BATTLE.g = createGame({
    players: [
      { name: TCG.players.own.name, chars: mine, deck: own.cards.filter(id => CARD_RULES[id]) },
      { name: TCG.players.opp.name, chars: opp, deck: FULL_MATCH.enabled ? FULL_MATCH.opponentDeck : GENERIC_DECK },
    ],
    first: MATCH.first === 'opp' ? 1 : 0,
    rand: diceRandom,
    dice: MATCH.dice || 8,
  });
  beginMatch(BATTLE.g);
  if (replay) VIDEO_PROFILE.arrange(BATTLE.g);
  takeEvents(BATTLE.g);                 // 起手的 5 張由換牌畫面自己演
  BATTLE.view = viewOf(BATTLE.g);
}

const ownView = () => BATTLE.view.players[0];
const oppView = () => BATTLE.view.players[1];

/* ------------------------------------------------------------
   場上：角色牌（生命值、充能、附著的元素、狀態）、出戰狀態、召喚物、支援
   ------------------------------------------------------------ */
const fieldBox = who => $tcg(who ? '.field--opp' : '.field--own');
const seatCard = (who, idx) => fieldBox(who).children[idx];

function buildFields() {
  for (const who of [0, 1]) {
    fieldBox(who).replaceChildren(...BATTLE.lineup[who].map((path, idx) => {
      const card = charCard(path, { energy: 0 });
      card.dataset.who = who;
      card.dataset.idx = idx;
      const face = card.querySelector('.card__face');
      make('div', 'card__aura', face);
      make('div', 'card__statuses', face);
      make('div', 'card__equips', face);              // 裝備、天賦：沿著卡牌左邊排（03:46、05:34）
      make('div', 'card__tag', face);
      return card;
    }));
  }
}

/* 狀態的圖示（名稱 → 圖）：照錄影的樣子——普世歡騰、狂歡值有專用圖，其他出戰狀態（霜林聖域、另一側的霜月…）是橘色的通用出戰狀態圖示。
   圖是從錄影（03:46、05:28 角色詳情）裁下來的（icons/tcg/status/）；名稱照引擎的實體名稱，換翻譯也找得到 */
const STATUS_ICONS = {
  '普世歡騰': 'icons/tcg/status/universal-revelry.png', '狂歡值': 'icons/tcg/status/revelry-value.png',
  '敏捷切換': 'icons/tcg/status/agile-switch.png',   // 06:22 雅珂達詳情裡的圖示；對照表見 docs/full-match-compare/status-icons.md
};
const COMBAT_ICON = 'icons/tcg/status/combat.png';

/* 狀態的小圖示：有專用圖的用圖，有元素的用元素圖示，沒有的用名字的第一個字；右下角是次數（護盾是護盾值）或持續回合 */
function entityChip(e) {
  const chip = make('span', `chip chip--${e.kind}${e.shield ? ' is-shield' : ''}`);
  chip.dataset.uid = e.uid;
  chip.dataset.name = e.name;
  chip.dataset.scope = e.scope || '';
  const icon = STATUS_ICONS[e.name] || e.icon || (e.kind === 'combat' && !e.shield ? COMBAT_ICON : null);
  if (icon) { chip.classList.add('has-icon'); chip.style.backgroundImage = `url("${icon}")`; }
  else if (e.element && ELEMENTS.includes(e.element)) chip.append(elementIcon(e.element));
  else make('i', 'chip__glyph', chip, [...e.name.replace(/[「」『』“”]/g, '')][0] || '?');
  const n = e.usage != null ? e.usage : e.duration;
  if (n != null) make('b', 'chip__num', chip, String(n));
  if (e.label) make('em', 'chip__label', chip, e.label);
  return chip;
}

/* 角色牌上方附著的元素：錄影（04:26）是有顏色、發光的元素圖示；圖檔是白色的，用網頁裡的 SVG 濾鏡（#tint-元素）上色
   （不用 CSS mask：用 file:// 開網頁時遮罩圖會被當成跨來源擋掉） */
(function tintFilters() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.style.position = 'absolute';
  svg.innerHTML = Object.entries(ELEMENT_COLORS).map(([el, color]) =>
    `<filter id="tint-${el}" color-interpolation-filters="sRGB"><feFlood flood-color="${color}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`).join('');
  document.body.append(svg);
})();

function auraIcon(element) {
  const icon = elementIcon(element);
  icon.className = 'aura-icon';
  icon.style.setProperty('--tint', `url(#tint-${element})`);
  icon.style.setProperty('--el', ELEMENT_COLORS[element] || '#fff');
  return icon;
}

const chipsKey = list => list.map(e => `${e.uid}:${e.usage}:${e.duration}:${e.label}`).join('|');

function syncFields() {
  if (!BATTLE.view) return;
  for (const who of [0, 1]) {
    const pv = BATTLE.view.players[who];
    pv.chars.forEach((cv, idx) => {
      const card = seatCard(who, idx);
      if (!card) return;
      card.querySelector('.card__hp b').textContent = cv.hp;
      card.classList.toggle('is-hurt', cv.hp < cv.maxHp);
      const pips = card.querySelector('.card__energy');
      while (pips.children.length < cv.maxEnergy) make('i', '', pips);
      while (pips.children.length > cv.maxEnergy) pips.lastChild.remove();
      [...pips.children].forEach((pip, i) => {             // 能量：變了的那幾顆才亮起／熄滅（不重播其他角色的）
        const full = i < cv.energy;
        if (pip.classList.contains('is-full') !== full && S.phase === 'action') {
          pip.classList.remove('is-gain', 'is-lose');
          void pip.offsetWidth;
          pip.classList.add(full ? 'is-gain' : 'is-lose');
        }
        pip.classList.toggle('is-full', full);
      });
      card.classList.toggle('is-active', pv.active === idx);
      card.classList.toggle('is-dead', !cv.alive);
      card.classList.toggle('is-frozen', cv.statuses.some(e => e.name === '凍結'));
      const aura = card.querySelector('.card__aura');
      if (aura.dataset.key !== cv.aura.join()) {
        aura.dataset.key = cv.aura.join();
        aura.replaceChildren(...cv.aura.map(auraIcon));
      }
      const box = card.querySelector('.card__statuses');
      if (box.dataset.key !== chipsKey(cv.statuses)) {
        box.dataset.key = chipsKey(cv.statuses);
        box.replaceChildren(...cv.statuses.map(entityChip));
      }
      const gear = card.querySelector('.card__equips');
      if (gear && gear.dataset.key !== chipsKey(cv.equips)) {
        gear.dataset.key = chipsKey(cv.equips);
        gear.replaceChildren(...cv.equips.map(entityChip));
      }
      const tag = card.querySelector('.card__tag');
      tag.textContent = cv.label ? '✦' : '';
      tag.title = cv.label || '';
      tag.setAttribute('aria-label', cv.label || '');
      card.dataset.state = cv.label || '';
    });
    const combat = $tcg(`.combat--${who ? 'opp' : 'own'}`);
    if (combat.dataset.key !== chipsKey(pv.combat)) {
      combat.dataset.key = chipsKey(pv.combat);
      combat.replaceChildren(...pv.combat.map(entityChip));
    }
    combat.style.left = `${[668, 878, 1088][Math.max(0, pv.active)] - 8}px`;
    /* 對方的出戰狀態：貼在對方出戰角色牌的下面（錄影 03:46），角色狀態那一排的再下面 */
    const activeCard = who && seatCard(1, Math.max(0, pv.active));
    if (activeCard) { const b = stageBox(activeCard); combat.style.top = `${Math.round(b.y + b.h + (pv.chars[Math.max(0, pv.active)].statuses.length ? 40 : 10))}px`; }
    syncZone($tcg(`.summons--${who ? 'opp' : 'own'}`), pv.summons, summonCard);
    syncZone($tcg(who ? '.supports--opp' : '.status-zone'), pv.supports, supportCard);
    syncDeco(who, pv);
  }
  S.dice = [...ownView().dice];
  S.oppDice = oppView().dice.length;
  renderCounts();
}

/* 持續場域的裝飾：綁在出戰狀態上（普世歡騰的泡泡、霜林聖域的草葉），狀態沒了就收掉；貼著畫面邊緣，不擋生命值和按鈕 */
const FIELD_DECOS = { '普世歡騰': 'bubbles', '霜林聖域': 'leaves' };

function syncDeco(who, pv) {
  const wanted = new Set(pv.combat.map(e => FIELD_DECOS[e.name]).filter(Boolean));
  for (const kind of new Set(Object.values(FIELD_DECOS))) {
    let node = tcgRoot.querySelector(`.field-deco--${who ? 'opp' : 'own'}.field-deco--${kind}`);
    if (wanted.has(kind) && !node) {
      node = make('div', `field-deco field-deco--${who ? 'opp' : 'own'} field-deco--${kind}`);
      $tcg('.board').after(node);
      requestAnimationFrame(() => node.classList.add('is-on'));
    } else if (!wanted.has(kind) && node) {
      node.classList.remove('is-on');
      setTimeout(() => node.remove(), 600);
    }
  }
}

/* 召喚物、支援：一張張小方牌，右上角是次數；只有進出時重做，次數變了就改數字；離場的淡出 */
function syncZone(box, list, build) {
  const old = new Map([...box.children].map(el => [Number(el.dataset.uid), el]));
  const keep = new Set(list.map(e => e.uid));
  for (const [uid, el] of old) {
    if (keep.has(uid) || !el.isConnected) continue;
    const b = stageBox(el);
    const ghost = onFlyLayer(el.cloneNode(true), b.x, b.y);
    ghost.style.position = 'absolute';
    ghost.style.width = `${b.w}px`;
    done(ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.85)' }], { duration: 380 })).then(() => ghost.remove());
  }
  const nodes = list.map(e => {
    let el = old.get(e.uid);
    if (!el) {
      el = build(e);
      el.dataset.uid = e.uid;
      el.classList.add('is-new');
    } else {
      el.classList.remove('is-new');
    }
    const n = e.usage != null ? e.usage : e.duration;
    el.querySelector('.zone-card__num').textContent = n == null ? '' : n;
    el.querySelector('.zone-card__label').textContent = e.label || '';
    return el;
  });
  if (nodes.length !== box.children.length || nodes.some((el, i) => box.children[i] !== el)) box.replaceChildren(...nodes);
}

/* 實體的卡圖：技能說明裡同名的圖（wiki 的召喚物圖），找不到就是帶名字的色塊 */
function entityArt(e) {
  if (e.scope) return `${e.scope}#${e.name}`;
  for (const path of [...BATTLE.lineup[0], ...BATTLE.lineup[1]]) {
    const def = cardDefs[path] && cardLoaded[path];
    if (def && def.skills && def.skills.some(s => (s.imgs || []).some(i => sameName(i.desc.replace(/（.*）$/, ''), e.name)))) return `${path}#${e.name}`;
  }
  return null;
}

function zoneCard(e, className) {
  const { card, face } = cardShell(`card--zone ${className}`, 124, { card: entityArt(e), name: e.name });
  card.dataset.name = e.name;
  card.dataset.scope = e.scope || '';
  card.dataset.element = e.element || '';
  make('b', 'zone-card__num', face);
  make('em', 'zone-card__label', face);
  return card;
}

const summonCard = e => zoneCard(e, 'card--summon');

function supportCard(e) {
  const id = Object.keys(CARD_RULES).find(key => CARD_RULES[key].entity && CARD_RULES[key].entity.name === e.name);
  const data = id && TCG.cards[id];
  const card = zoneCard(Object.assign({}, e, { scope: null }), 'card--support');
  if (data && data.card) {
    const fresh = cardShell('card--zone card--support', 124, data);
    fresh.card.dataset.name = e.name;
    make('b', 'zone-card__num', fresh.face);
    make('em', 'zone-card__label', fresh.face);
    return fresh.card;
  }
  return card;
}

/* ------------------------------------------------------------
   手牌：照 engine 的手牌（uid）排；回傳新做的牌（由呼叫的地方決定怎麼進來）
   ------------------------------------------------------------ */
function syncHand() {
  const box = $tcg('.hand');
  const list = [...ownView().hand].sort((a, b) => sortKey(a.id) - sortKey(b.id));
  const pool = new Map([...box.children].map(el => [Number(el.dataset.uid), el]));
  const oldLeft = new Map([...box.children].map(el => [el, parseFloat(el.style.left)]));
  const fresh = [];
  list.forEach((card, i) => {
    let el = pool.get(card.uid);
    if (el) pool.delete(card.uid);
    else {
      el = actionCard(card.id);
      el.dataset.uid = card.uid;
      box.append(el);
      fresh.push(el);
    }
    const left = handLeft(i, list.length);
    el.style.left = left + 'px';
    const dx = oldLeft.get(el) - left;
    if (S.phase === 'action' && Number.isFinite(dx) && Math.abs(dx) > 1) el.animate([
      { translate: dx + 'px 0' }, { translate: '0 0' },
    ], { duration: 320, easing: 'cubic-bezier(.3,0,.2,1)' });
    el.style.setProperty('--i', i);
    const cost = el.querySelector('.card__cost b');
    if (cost) cost.textContent = card.cost;
    /* 費用對照：實付和原本的不同時，旁邊用小字標出原本的費用（劃掉） */
    let base = el.querySelector('.card__base');
    if (!base) base = make('s', 'card__base', el);
    base.textContent = card.cost !== card.base ? String(card.base) : '';
    base.hidden = card.cost === card.base;
    el.classList.toggle('is-cheaper', card.reduce > card.raise);
    el.classList.toggle('is-dearer', card.raise > card.reduce);
    el.dataset.shock = card.shock || '';
    let empower = el.querySelector('.card__empower');
    if (!empower) empower = make('span', 'card__empower', el, '賦能');
    empower.hidden = !card.empowered;
    empower.title = '費用改為任意元素骰；目前所有數字骰皆視為萬能骰。';
  });
  pool.forEach(el => el.remove());
  S.hand = list.map(card => card.id);
  renderOppHand(oppView().hand.length);
  markPlayable();
  return fresh;
}

/* 輪到我方時：打得出的手牌外圍金框 */
function markPlayable() {
  const legal = BATTLE.input ? legalActions(BATTLE.g, 0) : [];
  for (const el of $tcg('.hand').children) {
    el.classList.toggle('is-playable', legal.some(a => a.type === 'card' && a.uid === Number(el.dataset.uid)));
  }
}

/* ------------------------------------------------------------
   技能鈕：出戰角色的技能（被動、準備技能放出來的不算）＋特技；不能用的是暗的
   ------------------------------------------------------------ */
function renderSkills() {
  const box = $tcg('.skills');
  box.replaceChildren();
  const g = BATTLE.g;
  if (!g) return;
  const p = g.players[0];
  const ch = activeOf(p);
  if (!ch) return;
  const data = TCG.characters[ch.path];
  const legal = BATTLE.input ? legalActions(g, 0) : [];
  const buttons = [];
  ch.def.skills.forEach((skill, index) => {
    if (!skillShown(g, ch, skill)) return;           // 被動、準備技能、形態不對的（available）不顯示
    const shown = data.skills.find(s => s.name === skill.name) || skill;
    const button = make('button', 'skill');
    button.type = 'button';
    button.dataset.skill = index;
    button.setAttribute('aria-label', skill.name);
    const action = legal.find(a => a.type === 'skill' && a.skill === index);
    button.classList.toggle('is-locked', !action);
    const disc = make('span', 'skill__disc', button);
    const icon = make('img', '', disc);
    skillIcon(icon, data, shown);
    icon.alt = '';
    button.append(costRow(skill.cost, 'skill__cost'));
    if (action && action.dice !== skill.cost.reduce((n, [k, v]) => n + (k === 'energy' ? 0 : v), 0)) {
      make('span', 'skill__real', button, `${action.dice}`);
    }
    buttons.push(button);
  });
  const tech = techniqueOf(ch);
  if (tech) {
    const spec = tech.def.technique;
    const button = make('button', 'skill skill--technique');
    button.type = 'button';
    button.dataset.technique = '1';
    button.setAttribute('aria-label', spec.name);
    button.classList.toggle('is-locked', !legal.some(a => a.type === 'technique'));
    const disc = make('span', 'skill__disc', button);
    make('span', 'skill__glyph', disc, [...spec.name][0]);
    button.append(costRow(spec.cost, 'skill__cost'));
    buttons.unshift(button);
  }
  box.replaceChildren(...buttons);
  markDrafted();
  const bar = $tcg('.switch-btn');
  bar.classList.toggle('is-on', BATTLE.select != null);
}

/* ------------------------------------------------------------
   播放 events
   ------------------------------------------------------------ */
const centerOf = node => {
  const b = stageBox(node);
  return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
};

/* 角色牌上冒出一個字（反應名稱、準備中…）：在原地淡入、停一下、淡出，不往上飄 */
function popText(node, text, className, { dy = 0, duration = 900 } = {}) {
  const { x, y } = centerOf(node);
  const pop = onFlyLayer(make('span', `pop ${className}`, null, text), x, y + dy);
  done(pop.animate([
    { transform: 'translate(-50%, -50%) scale(.7)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(1.08)', opacity: 1, offset: .12 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .25 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .85 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
  ], { duration, easing: 'ease-out' })).then(() => pop.remove());
  return pop;
}

function shake(node) {
  node.animate([
    { translate: '0 0' }, { translate: '-6px 2px' }, { translate: '5px -2px' }, { translate: '-3px 1px' }, { translate: '0 0' },
  ], { duration: 260 });
}

const isOwn = who => who === 0;

/* 傷害數字的顏色（照錄影 79.4、246.9、235.7 的米白圓盤）：物理、穿透是深灰褐，水是淺藍，草是黃綠；其他元素照同樣的深淺 */
const DAMAGE_TEXT = {
  physical: '#5b524a', piercing: '#4f4842', cryo: '#4ab4d8', hydro: '#4d98e6', pyro: '#e8603a', electro: '#a868e0',
  anemo: '#2fb594', geo: '#d6981e', dendro: '#8cc21c',
};

/* 傷害、治療的數字（79.2–80.7）：在命中點出現，先放大到 1.6 倍、0.3 秒後縮回原本大小，停 1 秒左右，原地淡出。
   同一張牌上一個數字還在的話先收掉，不會兩個疊在一起 */
function popBadge(card, text, className) {
  const { x, y } = centerOf(card);
  const key = card.dataset.who + ':' + card.dataset.idx;
  BATTLE.badges = BATTLE.badges || {};
  const old = BATTLE.badges[key];
  if (old && old.isConnected) done(old.animate([{ opacity: getComputedStyle(old).opacity }, { opacity: 0 }], { duration: 120, fill: 'forwards' })).then(() => old.remove());
  const pop = make('span', `pop pop--badge ${className}`, tcgRoot, text);   // 在特效畫布（.afx）之上，不放飛行層
  pop.style.left = `${x}px`;
  pop.style.top = `${y}px`;
  BATTLE.badges[key] = pop;
  /* 命中的白光先亮兩格（約 0.06 秒，錄影 64.334），數字再從白光裡冒出來 */
  done(pop.animate([
    { transform: 'translate(-50%, -50%) scale(.5)', opacity: 0 },
    { transform: 'translate(-50%, -50%) scale(.6)', opacity: 0, offset: .04 },
    { transform: 'translate(-50%, -50%) scale(2.1)', opacity: 1, offset: .09 },   // 錄影 79.07：先放大到 2 倍以上
    { transform: 'translate(-50%, -50%) scale(1.9)', opacity: 1, offset: .22 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .31 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 1, offset: .93 },
    { transform: 'translate(-50%, -50%) scale(1)', opacity: 0 },
  ], { duration: 1550, easing: 'linear' })).then(() => pop.remove());
  return pop;
}

/* 受傷：生命值水滴變紅、左上濺出一滴血（錄影 64.27–64.73；CSS 的 .card.is-hit） */
function hpHit(card) {
  card.classList.remove('is-hit');
  void card.offsetWidth;
  card.classList.add('is-hit');
  clearTimeout(card.hitTimer);
  card.hitTimer = setTimeout(() => card.classList.remove('is-hit'), 900);
}

/* 傷害的特效元素：八種之一；穿透傷害是 null（不射投射物） */
const fxElement = element => (element === 'piercing' ? null : AFX_EL[element] ? element : 'physical');

/* 傷害從哪裡射出來：召喚物、支援是那張牌；角色身上的狀態、裝備、被動是那位角色；出戰狀態是那一方的出戰角色（234.9 霜林聖域從菈烏瑪的牌射出）；
   打出的牌（寶藏瓶…）是那一方的出戰角色。狀態圖示另外閃一下金光 */
function damageOrigin(ev) {
  const src = ev.src;
  const active = who => seatCard(who, Math.max(0, BATTLE.view.players[who].active));
  if (src) {
    const node = actOn(src);
    if (src.zone === 'summon' || src.zone === 'support') return node ? { node, zone: true } : null;
    if (node && (src.zone === 'combat' || src.zone === 'status' || src.zone === 'equip')) afxGlint(node);
    return { node: src.idx != null ? seatCard(src.who, src.idx) : active(src.who) };
  }
  if (!ev.from) return null;
  return { node: ev.from.idx != null ? seatCard(ev.from.who, ev.from.idx) : active(ev.from.who) };
}

/* 召喚物、支援、出戰狀態觸發：那張牌（圖示）抬起來一下；回傳那個元素 */
function actOn(src) {
  if (!src) return null;
  const side = src.who ? 'opp' : 'own';
  const box = src.zone === 'summon' ? $tcg(`.summons--${side}`) : src.zone === 'support' ? $tcg(src.who ? '.supports--opp' : '.status-zone')
    : src.zone === 'combat' ? $tcg(`.combat--${side}`) : null;
  const el = box && [...box.children].find(x => Number(x.dataset.uid) === src.uid);
  if (!el) return null;
  el.classList.remove('is-acting');
  void el.offsetWidth;
  el.classList.add('is-acting');
  setTimeout(() => el.classList.remove('is-acting'), 520);
  return el;
}

/* 上一個技能的卡牌還在回位：等它回來再開始下一個 */
async function settleAttack() {
  const ls = BATTLE.lastSkill;
  if (!ls || !ls.windup) return;
  if (!ls.windup.released) attackFinish(ls.windup);
  await ls.windup.returning;
}

async function showEvent(ev) {
  BATTLE.view = ev.view;
  const card = ev.idx != null && ev.who != null ? seatCard(ev.who, ev.idx) : null;
  switch (ev.t) {
    case 'skill': {
      await settleAttack();
      syncFields();
      if (card) {
        /* 主動技能：橫幅標出技能種類；卡牌蓄力（普通攻擊只有動作，戰技、爆發邊框冒出元素特效），等第一段傷害才射出 */
        const path = BATTLE.lineup[ev.who][ev.idx];
        if (ev.who === 1 && ev.type === 'burst') npcLine('burst');
        showBanner(ev.who ? 'opp' : 'own', path, ev.name, ev.type);
        const hit = ev.hit;
        const el = hit ? fxElement(hit.element) || 'physical' : fxElement(ev.view.players[ev.who].chars[ev.idx].element) || 'physical';
        const target = hit ? seatCard(hit.who, hit.idx) : null;
        const windup = attackWindup(card, target, ev.type, el, path);
        BATTLE.lastSkill = { who: ev.who, idx: ev.idx, type: ev.type, path, el, windup };
        addLog(`${ev.who ? '對方' : '我方'}${ev.view.players[ev.who].chars[ev.idx].name}使用「${ev.name}」`);
        await windup.ready;
        if (!hit) await attackFinish(windup);           // 沒有傷害的技能：蓄力完一亮、回到原位
        return null;
      }
      addLog(`${ev.who ? '對方' : '我方'}${ev.view.players[ev.who].chars[ev.idx].name}使用「${ev.name}」`);
      return wait(300);
    }
    case 'damage': {
      if (!card) { syncFields(); return null; }
      /* 先飛過去，命中時才扣血、跳數字：
           這個技能的第一段：從蓄力中的卡牌揮出去、射出；其他（召喚物、狀態、第二段、擴散…）：來源先亮一下再射出；穿透：不射 */
      const el = fxElement(ev.element);
      const ls = BATTLE.lastSkill;
      const own = ls && ls.windup && !ls.windup.released && ev.from && ev.from.who === ls.who && ev.from.idx === ls.idx && !ev.src;
      const { x, y } = centerOf(card);
      let impacted = false;                             // 投射物命中的那一幀已經接上命中特效
      const moon = !own && el && ev.src && ev.src.zone === 'passive' && afxSig(BATTLE.lineup[ev.src.who][ev.src.idx]).passive === 'moon';
      if (own) { await attackRelease(ls.windup, card, el || ls.el); impacted = true; }
      else if (moon) {                                  // 哥倫比婭被動的追加傷害：目標外圍的月環、上方一團青白閃光（409.6–410.2）
        damageOrigin(ev);
        await afxMoonRing(card);                        // 上方那團青白色的閃光就是命中
        impacted = true;
      } else if (el) {
        const origin = damageOrigin(ev);
        if (origin && origin.node && origin.node !== card) {
          const a = centerOf(origin.node);
          await afxCharge(a.x, a.y, el, origin.zone ? 1.3 : .9);
          await afxProjectile(a, { x, y }, el, { power: .85, dur: .26, curve: .12, onHit: () => afxImpact(x, y, el, .9) });
          impacted = true;
        }
      } else damageOrigin(ev);                          // 穿透：只有來源抬起來、狀態圖示閃一下
      syncFields();
      if (!impacted) { if (el) afxImpact(x, y, el, .85); else afxPierce(x, y); }
      shake(card);
      if (ev.value > 0) hpHit(card);
      const self = ev.from && ev.from.who === ev.who;
      const extra = !self && ev.src && ev.src.zone === 'passive';
      const pop = popBadge(card, `-${ev.value}`, `pop--damage has-shape${extra ? ' is-extra' : ''}${self ? ' is-self' : ''}`);
      if (!self) pop.style.setProperty('--dmg', DAMAGE_TEXT[ev.element] || DAMAGE_TEXT.physical);   // 數字顏色照元素（CSS 的 .pop--damage.has-shape 讀這個變數）
      const note = ev.reaction ? REACTION_NAMES[ev.reaction] : extra || self ? ev.src && ev.src.name : ev.swirl ? '擴散' : '';
      if (note) make('small', 'pop__note', pop, note);
      return wait(el ? 360 : 240);
    }
    case 'reaction':
      if (card) popText(card, ev.name, 'pop--reaction', { dy: -centerOf(card).y + stageBox(card).y - 26, duration: 1300 });   // 牌的上緣，原地出現、原地消失
      return wait(200);
    case 'heal':
      if (card && ev.value && ev.src) {
        const node = actOn(ev.src);
        if (node && (ev.src.zone === 'summon' || ev.src.zone === 'support')) afxZoneGlow(node);
        else if (node) afxGlint(node);
      }
      syncFields();
      if (card && ev.value) {
        const { x, y } = centerOf(card);
        afxHeal(x, y);
        popBadge(card, `+${ev.value}`, 'pop--heal');
      }
      return wait(ev.value ? 360 : 60);
    case 'aura':
      syncFields();
      return wait(180);
    case 'energy':
      syncFields();
      return wait(60);
    case 'defeated':
      syncFields();
      if (card) {
        /* 灰掉、停一下，紅色封印蓋下去（CSS 的 .is-dead；蓋印的動畫只播這一次） */
        const { x, y } = centerOf(card);
        burst(x, y);
        card.classList.add('is-stamping');
        if (ev.who === 1) npcLine('defeated');
        setTimeout(() => card.classList.remove('is-stamping'), 700);
      }
      addLog(`${ev.who ? '對方' : '我方'}${ev.view.players[ev.who].chars[ev.idx].name}被擊倒`);
      return wait(700);
    case 'swap': {                                     // 兩位角色交換位置：牌也換位置
      const box = fieldBox(ev.who);
      const a = box.children[ev.a];
      const b = box.children[ev.b];
      const from = new Map([a, b].map(el => [el, stageBox(el)]));
      const nodes = [...box.children];
      [nodes[ev.a], nodes[ev.b]] = [nodes[ev.b], nodes[ev.a]];
      box.replaceChildren(...nodes);
      nodes.forEach((el, i) => { el.dataset.idx = i; });
      const line = BATTLE.lineup[ev.who];
      [line[ev.a], line[ev.b]] = [line[ev.b], line[ev.a]];
      syncFields();
      for (const el of [a, b]) done(flyFrom(el, from.get(el), { duration: 380 }));
      return wait(420);
    }
    case 'switch':
    case 'active':
      syncFields();
      if (ev.who === 0) renderSkills();
      if (ev.t === 'switch' && !ev.forced) addLog(`${ev.who ? '對方' : '我方'}切換角色：${ev.view.players[ev.who].chars[ev.to].name}`);
      return wait(320);
    case 'entity': {
      syncFields();
      if (ev.op === 'add' && (ev.zone === 'summon' || ev.zone === 'support')) {
        const box = ev.zone === 'summon' ? $tcg(`.summons--${ev.who ? 'opp' : 'own'}`) : $tcg(ev.who ? '.supports--opp' : '.status-zone');
        const el = [...box.children].find(x => Number(x.dataset.uid) === ev.uid);
        if (el) afxArrive(el);
        return wait(380);
      }
      return wait(ev.op === 'update' ? 90 : 160);
    }
    case 'dice':
      syncFields();
      if (ev.who === 0) {
        if (ev.op === 'spend') spendDice(ev.values.length);
        else renderRail(ev.op === 'gain' ? ev.values : []);
        if (ev.op === 'gain') wait(600).then(glowCount).catch(ignoreStop);
        if (ev.op === 'convert') for(const die of [...$tcg('.dice-rail__list').children].slice(0,ev.values.length))die.animate([{filter:'brightness(2.6)',scale:'1.15'},{filter:'none',scale:'1'}],{duration:450});
      }
      return wait(ev.op === 'spend' ? 120 : 200);
    case 'card':
      return showCardEvent(ev);
    case 'banner': {
      syncFields();
      const path = ev.idx != null ? BATTLE.lineup[ev.who][ev.idx] : null;
      if (path) {
        showBanner(ev.who ? 'opp' : 'own', path, ev.name);
        if (card) afxGolden(card);                     // 角色的效果發動：金色光弧旋進卡牌、一亮、金環（48.9–49.9）
      }
      return wait(path ? 900 : 200);
    }
    case 'prepare':
      if (card) popText(card, `準備中：${ev.name}`, 'pop--skill', { dy: isOwn(ev.who) ? -170 : 170 });
      return wait(600);
    case 'declareEnd': {
      syncFields();
      renderPlates(...plateTexts());
      /* 名牌上方的對話框「已宣佈結束」（03:46）：留到這一回合結束 */
      const bubble = make('div', `end-bubble end-bubble--${ev.who ? 'opp' : 'own'}`, tcgRoot, '已宣佈結束');
      bubble.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
      addLog(`${ev.who ? '對方' : '我方'}宣布回合結束`);
      return phaseBar(ev.who ? '對方宣布回合結束' : '我方宣布回合結束', 900);
    }
    case 'phase':
      syncFields();
      if (ev.phase === 'roundOver') tcgRoot.querySelectorAll('.end-bubble').forEach(node => node.remove());
      if (ev.phase === 'end') return phaseBar('結束階段', 900);
      return null;
    case 'log':
      addLog(ev.text);
      return null;
    default:
      syncFields();
      return null;
  }
}

const hexRgb = hex => {
  const n = parseInt((hex || '#ffffff').slice(1), 16);
  return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`;
};

/* 牌的事件：抓牌、生成、打出、捨棄… */
async function showCardEvent(ev) {
  const mine = ev.who === 0;
  const name = TCG.cards[ev.id] ? TCG.cards[ev.id].name : ev.id;
  if (ev.op === 'mill') {                             // 牌庫頂的牌被捨棄：翻開一下就化掉
    syncFields();
    const p = LAYOUT.played;
    const big = onFlyLayer(actionCard(ev.id, { width: p.w }), p.x, p.y);
    big.animate([{ opacity: 0, transform: 'scale(.85)' }, { opacity: 1, transform: 'none' }], { duration: 200 });
    addLog(`${mine ? '我方' : '對方'}捨棄牌庫頂的「${name}」`);
    await wait(450);
    await dissolve(big, { duration: 300 });
    big.remove();
    return;
  }
  if (ev.op === 'tune') {                          // 元素調和（03:04）：牌飛到右邊骰子區化掉，中間一條說明；數字骰不變
    addLog(`${mine ? '我方' : '對方'}元素調和「${name}」`);
    const el = mine ? [...$tcg('.hand').children].find(x => Number(x.dataset.uid) === ev.uid) : null;
    const from = el ? stageBox(el) : deckBox(mine ? 'own' : 'opp');
    syncHand();
    syncFields();
    if (!mine) { renderOppHand(oppView().hand.length); return wait(300); }
    const ghost = onFlyLayer(actionCard(ev.id, { width: from.w }), from.x, from.y);
    phaseBar('元素調和：萬能元素', 900).catch(ignoreStop);
    await done(flyTo(ghost, { x: 1760, y: 480, w: 90 }, { duration: 360, fade: false }));
    await dissolve(ghost, { duration: 260 });
    ghost.remove();
    flash(1800, 540, .8);
    return wait(120);
  }
  if (ev.op === 'transform') {
    addLog((mine ? '我方' : '對方') + '生成支援「' + name + '」');
    const el = mine ? [...$tcg('.hand').children].find(x => Number(x.dataset.uid) === ev.uid) : null;
    const from = el ? stageBox(el) : deckBox(mine ? 'own' : 'opp');
    syncHand();
    const p = LAYOUT.played;
    const big = onFlyLayer(actionCard(ev.id, {width:p.w}), p.x, p.y);
    await done(flyFrom(big, from, {duration:260}));
    await wait(260);
    await done(flyTo(big, {x:260,y:mine?596:190,w:124}, {duration:360}));
    big.remove();
    return;
  }
  if (!mine) {
    syncFields();
    renderOppHand(oppView().hand.length);
    if (ev.op === 'play' || ev.op === 'burn') {
      addLog(`對方打出「${name}」`);
      const p = LAYOUT.playedOpp;
      const big = onFlyLayer(actionCard(ev.id, { width: p.w }), p.x, p.y);
      const light = afxCardLight(big);                 // 110.8–111.7 的金光
      big.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 140 });
      await wait(150);
      await light.reveal();
      await wait(380);                                 // 111.0–111.4
      await light.vanish();
      big.remove();
      if (ev.target) { const t = seatCard(ev.target.who, ev.target.idx); if (t) afxTargetSpark(t); }
      return;
    }
    if (ev.op === 'draw') {
      const backs = [...$tcg('.opp-hand').children];
      const last = backs[backs.length - 1];
      if (last) await done(flyCenter(last, deckBox('opp'), {rotate:-90,duration:380}));
    }
    return wait(60);
  }
  const before = new Map([...$tcg('.hand').children].map(el => [Number(el.dataset.uid), stageBox(el)]));
  if (ev.op === 'play') {
    addLog(`我方打出「${name}」`);
    syncHand();
    syncFields();
    const p = LAYOUT.playedOwn;
    const big = onFlyLayer(actionCard(ev.id, { width: p.w }), p.x, p.y);
    /* 錄影 104.7：白金色的光牌直接出現在左邊（不從手牌飛過去），0.2 秒後露出牌面 */
    const light = afxCardLight(big);                  // 104.7–105.7 的金光
    big.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 140 });
    await wait(160);
    await light.reveal();
    await wait(500);                                  // 牌面停約 0.5 秒（104.9–105.4）
    await light.vanish();
    big.remove();
    if (ev.target) { const t = seatCard(ev.target.who, ev.target.idx); if (t) afxTargetSpark(t); }
    return;
  }
  if (ev.op === 'burn') {
    const p = LAYOUT.played;
    const big = onFlyLayer(actionCard(ev.id, { width: p.w }), p.x, p.y);
    await wait(500);
    await dissolve(big, { duration: 300 });
    big.remove();
    return;
  }
  const fresh = syncHand();
  syncFields();
  if (ev.op === 'draw') {
    for (const el of fresh) {
      el.style.visibility = 'hidden';
      const p = LAYOUT.drawTop;
      const big = onFlyLayer(actionCard(ev.id, {width:p.w}), p.x, p.y);
      await dealCard(big, {from:deckBox('own'),duration:420,lift:0});
      await wait(240);
      await done(flyTo(big, LAYOUT.drawMid, {duration:240}));
      const from = stageBox(big);
      big.remove(); el.style.visibility = '';
      await intoHand(el, from, {duration:300,hover:100,drop:220});
    }
    return;
  }
  if (ev.op === 'create') {
    for (const el of fresh) {
      const c = LAYOUT.center;
      const b = { x: c.x, y: c.y, w: c.w };
      flash(c.x + c.w / 2, c.y + c.w * .86, 1.2);
      await intoHand(el, b, { duration: 300, hover: 120, drop: 220 });
    }
    return;
  }
  if (ev.op === 'discard') {
    const from = before.get(ev.uid);
    if (from) {
      const ghost = onFlyLayer(actionCard(ev.id, { width: from.w }), from.x, from.y);
      await done(ghost.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(-60px)' }], { duration: 380 }));
      ghost.remove();
    }
    return;
  }
  if (ev.op === 'shock' || ev.op === 'cost' || ev.op === 'empower') {
    const el = [...$tcg('.hand').children].find(x => Number(x.dataset.uid) === ev.uid);
    if (el) el.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], { duration: 400 });
    return wait(150);
  }
  return wait(60);
}

async function showDeckBatch(events) {
  const last = events[events.length-1];
  BATTLE.view = last.view;
  const width = LAYOUT.generate.w, gap = LAYOUT.generate.step;
  const x0 = (1920 - (events.length-1)*gap - width)/2;
  const cards = events.map((ev,i)=>onFlyLayer(actionCard(ev.id,{width}),x0+i*gap,LAYOUT.generate.y));
  await Promise.all(cards.map((el,i)=>done(el.animate([{opacity:0,translate:'0 45px',scale:'.85'},{opacity:1,translate:'0 0',scale:'1'}],{duration:260,delay:i*60,fill:'backwards'}))));
  await wait(420);
  cards.forEach(el=>el.classList.add('is-down'));
  await wait(260);
  await Promise.all(cards.map((el,i)=>done(flyCenterTo(el,deckBox(last.who?'opp':'own'),{rotate:-90,duration:420,delay:i*55,fade:true}))));
  cards.forEach(el=>el.remove());
  syncFields();
  addLog((last.who?'對方':'我方')+'將'+events.length+'張「'+(TCG.cards[last.id]?.name||last.id)+'」加入牌庫');
}
/* 同一次抓好幾張（20）：牌從牌庫一張接一張飛出、在中間排成一排停一下，再一起收進手牌（扇形重排）。
   抓2張和戲法倒計時抓4張的節奏不同：張數多的展開得快一點 */
async function showDrawBatch(events) {
  const last = events[events.length - 1];
  BATTLE.view = last.view;
  const fresh = syncHand();
  syncFields();
  const width = LAYOUT.generate.w;
  const gap = Math.min(LAYOUT.generate.step, 1500 / events.length);
  const x0 = (1920 - (events.length - 1) * gap - width) / 2;
  const step = events.length > 2 ? 90 : 160;
  const cards = events.map((ev, i) => onFlyLayer(actionCard(ev.id, { width }), x0 + i * gap, LAYOUT.generate.y));
  for (const el of fresh) el.style.visibility = 'hidden';
  await Promise.all(cards.map((el, i) => dealCard(el, { from: deckBox('own'), delay: i * step, duration: 420, lift: 0 })));
  await wait(events.length > 2 ? 420 : 300);
  const map = new Map(fresh.map(el => [Number(el.dataset.uid), el]));
  await Promise.all(events.map((ev, i) => {
    const el = map.get(ev.uid);
    const from = stageBox(cards[i]);
    cards[i].remove();
    if (!el) return null;
    el.style.visibility = '';
    return wait(i * 50).then(() => intoHand(el, from, { duration: 300, hover: 60, drop: 200 }));
  }));
  for (const el of fresh) el.style.visibility = '';
}

/* 對方一次抓好幾張（19）：牌背一張接一張從對方牌庫飛到對方手牌，最後一起排好；不翻開、不洩漏牌面 */
async function showOppDrawBatch(events) {
  BATTLE.view = events[events.length - 1].view;
  syncFields();
  const count = oppView().hand.length;
  renderOppHand(count);
  const backs = [...$tcg('.opp-hand').children].slice(-events.length);
  backs.forEach(el => { el.style.visibility = 'hidden'; });
  const step = events.length > 2 ? 70 : 120;
  await Promise.all(backs.map((el, i) => wait(i * step).then(() => { el.style.visibility = ''; return done(flyCenter(el, deckBox('opp'), { rotate: -90, duration: 380 })); })));
}

async function playEvents(events) {
  BATTLE.playing = (BATTLE.playing || 0) + 1;     // 正在播放（驗收工具用來判斷一個行動演完了沒）
  try { await playEventsNow(events); } finally { BATTLE.playing -= 1; }
}

async function playEventsNow(events) {
  /* 每個技能找出它的第一段傷害（同一位角色造成、不是召喚物或狀態造成的）：蓄力時就知道要打誰、用哪個元素 */
  events.forEach((ev, i) => {
    if (ev.t !== 'skill') return;
    for (let j = i + 1; j < events.length && events[j].t !== 'skill'; j++) {
      const d = events[j];
      if (d.t === 'damage' && d.from && d.from.who === ev.who && d.from.idx === ev.idx && !d.src) { ev.hit = d; break; }
    }
  });
  // 驗收模式只調整開場演出排序，規則仍依原先的觸發順序運算。
  if (VIDEO_PROFILE.enabled && events.filter(e=>e.t==='banner').length===4 && !BATTLE.openingPlayed) {
    BATTLE.openingPlayed=true;
    const end=events.findIndex(e=>e.t==='phase'&&e.phase==='action');
    const first=events.findIndex(e=>e.t==='banner');
    if(first>=0&&end>first){
      const groups=[];
      for(const ev of events.slice(first,end)){
        if(ev.t==='banner')groups.push([]);
        groups[groups.length-1].push(ev);
      }
      const order=['Invokation/Columbina','Invokation/Lauma','Invokation/Chasca','Invokation/Furina'];
      groups.sort((a,b)=>order.indexOf(BATTLE.lineup[a[0].who][a[0].idx])-order.indexOf(BATTLE.lineup[b[0].who][b[0].idx]));
      events=[...events.slice(0,first),...groups.flat(),...events.slice(end)];
    }
  }
  for (let i=0;i<events.length;i++) {
    const ev=events[i];
    if(ev.t==='card'&&ev.op==='draw'&&ev.who===1&&ev.size>1) {
      const batch=[ev];
      while(events[i+1]?.t==='card'&&events[i+1].op==='draw'&&events[i+1].who===1&&events[i+1].batch===ev.batch)batch.push(events[++i]);
      await showOppDrawBatch(batch);
    } else if(ev.t==='card'&&ev.op==='draw'&&ev.who===0&&ev.size>1) {
      const batch=[ev];
      while(events[i+1]?.t==='card'&&events[i+1].op==='draw'&&events[i+1].who===0&&events[i+1].batch===ev.batch)batch.push(events[++i]);
      if(batch.length>1){await showDrawBatch(batch);continue;}
      await showEvent(ev);
    } else if(ev.t==='card'&&ev.op==='toDeck') {
      const batch=[ev];
      while(events[i+1]?.t==='card'&&events[i+1].op==='toDeck'&&events[i+1].who===ev.who&&events[i+1].id===ev.id)batch.push(events[++i]);
      await showDeckBatch(batch);
    } else await showEvent(ev);
  }
  await settleAttack();             // 攻擊的卡牌回到原位、邊框特效收掉
  syncFields();
  syncHand();
  S.dice = [...ownView().dice];
  renderRail();                     // 用掉的骰子（變白的）這時才收掉
}

/* ------------------------------------------------------------
   說明：狀態小圖示、召喚物、支援（滑鼠移上去）；角色詳情下面列出身上的狀態
   ------------------------------------------------------------ */
/* 狀態的說明：實體有依目前數值寫的說明（view 的 desc）就用那個；固定說明裡的「可用次數／持續回合」那一行拿掉（下面另外列目前的數字，不重複） */
function entityText(name, scope, view) {
  if (view && view.desc) return view.desc;
  return staticText(name, scope).split('\n').filter(line => !/^(可用次數|持續回合)[:：]/.test(line.trim())).join('\n');
}

function staticText(name, scope) {
  try {
    const def = entityDef(name, scope || null);
    return def.text || '';
  } catch (error) {
    const card = Object.values(CARD_RULES).find(c => c.entity && c.entity.name === name);
    return card ? card.text || '' : '';
  }
}

const ZONE_NAMES = { status: '角色狀態', equip: '裝備', combat: '出戰狀態', summon: '召喚物', support: '支援' };

function findEntityView(uid) {
  for (const p of BATTLE.view ? BATTLE.view.players : []) {
    for (const e of [...p.combat, ...p.summons, ...p.supports, ...p.chars.flatMap(c => [...c.statuses, ...c.equips])]) if (e.uid === uid) return e;
  }
  return null;
}

function entityTip(node) {
  const e = findEntityView(Number(node.dataset.uid)) || { name: node.dataset.name, kind: '', scope: node.dataset.scope };
  const tip = make('div', 'sheet card-tip');
  make('div', 'sheet__name', tip, e.name);
  make('div', 'sheet__kind', tip, [ZONE_NAMES[e.kind], e.label].filter(Boolean).join('　'));
  richBlock('card-tip__text', markup(entityText(e.name, e.scope || node.dataset.scope, e)), tip);
  const counts = [e.usage != null ? `${e.shield ? '護盾' : '可用次數'}：${e.usage}` : '', e.duration != null ? `持續回合：${e.duration}` : ''].filter(Boolean);
  if (counts.length) make('div', 'sheet__kind', tip, counts.join('　'));
  return tip;
}

/* 技能鈕的說明：名字、種類、費用、說明（和角色詳情裡展開的一樣） */
function skillTip(button) {
  const tip = make('div', 'sheet card-tip');
  const ch = BATTLE.g && activeOf(BATTLE.g.players[0]);
  if (!ch) return tip;
  if (button.dataset.technique) {
    const tech = techniqueOf(ch);
    const spec = tech ? tech.def.technique : {};
    make('div', 'sheet__name', tip, spec.name || '');
    make('div', 'sheet__kind', tip, '特技');
    richBlock('card-tip__text', markup(spec.text || (tech && tech.def.text) || ''), tip);
    return tip;
  }
  const skill = ch.def.skills[Number(button.dataset.skill)];
  const shown = TCG.characters[ch.path].skills.find(s => s.name === skill.name) || skill;
  make('div', 'sheet__name', tip, skill.name);
  make('div', 'sheet__kind', tip, SKILL_TYPES[skill.type] || '');
  tip.append(costRow(skill.cost, 'card-tip__costs'));
  richBlock('card-tip__text', shown.text || '', tip);
  for (const note of shown.notes || []) {
    make('div', 'sheet__kind', tip, note.title);
    richBlock('card-tip__text', note.text, tip);
  }
  return tip;
}

function appendStatusSheet(sheet, { who, idx }) {
  if (!BATTLE.view || !sheet) return;
  const pv = BATTLE.view.players[who];
  const cv = pv && pv.chars[idx];
  if (!cv) return;
  /* 分成角色狀態、裝備、出戰狀態（陣營出戰狀態只列在出戰角色下面）；每一列點標題展開說明，長的可以捲動 */
  const groups = [['角色狀態', cv.statuses], ['裝備', cv.equips], ['陣營出戰狀態', pv.active === idx ? pv.combat : []]].filter(([, list]) => list.length);
  if (!groups.length) return;
  const box = make('div', 'status-list', sheet);
  for (const [title, list] of groups) {
    make('div', 'status-list__title', box, title);
    for (const e of list) {
      const row = make('div', 'status-list__row', box);
      const head = make('button', 'status-list__head', row);
      head.type = 'button';
      head.append(entityChip(e));
      const n = e.usage != null ? `（${e.shield ? '護盾' : '次數'} ${e.usage}）` : e.duration != null ? `（${e.duration} 回合）` : '';
      make('b', '', head, `${e.name}${n}`);
      make('i', '', head, '▾');
      head.addEventListener('click', event => { event.stopPropagation(); row.classList.toggle('is-open'); });
      richBlock('status-list__text', markup(entityText(e.name, e.scope, e)), row);
    }
  }
}

/* 名牌下面的小字 */
function plateTexts() {
  const g = BATTLE.g;
  /* 選人、挑選優先；一方先宣布結束後另一方可以繼續行動（「已宣布回合結束」／「正在行動」） */
  const text = who => {
    const p = g.players[who];
    const pend = g.pending.find(x => x.who === who);
    if (pend) return pend.kind === 'active' ? '選擇出戰角色…' : '正在挑選';   // 錄影 04:34 的名牌文字
    if (g.phase === 'end') return '結束階段';
    if (p.ended) return '已宣布回合結束';
    if (g.pending.length) return '正在等待…';
    return g.phase === 'action' && g.turn === who ? (g.players[1 - who].ended ? '正在行動（對方已結束）' : '正在行動') : '正在等待…';
  };
  return [text(0), text(1)];
}

/* ------------------------------------------------------------
   輪到我方：等玩家做一個行動（技能、切換、打牌、調和、宣布結束）。
   每個操作都先「預備」：選技能／手牌／切換（要選目標的先選目標）→ 右側的確認面板列出要付的骰子（自動選好，可以換選）
   和預計的結果（敵卡上的紅色數字）→ 按「確認」才交給引擎；「取消」或 Esc 回到原本的樣子（引擎的局面完全沒動過）
   ------------------------------------------------------------ */
function myAction() {
  return new Promise((resolve, reject) => {
    BATTLE.input = { resolve, reject, run };
    BATTLE.select = null;
    BATTLE.target = null;
    BATTLE.draft = null;
    tcgRoot.classList.add('is-my-turn');
    renderSkills();
    markPlayable();
    syncSwitch();
  });
}

function finishInput(action) {
  const input = BATTLE.input;
  if (!input) return;                               // 連點：第二次什麼都不做
  BATTLE.input = null;
  closeDraft();
  BATTLE.select = null;
  clearTargeting();
  tcgRoot.classList.remove('is-my-turn');
  for (const card of tcgRoot.querySelectorAll('.field .card')) card.classList.remove('is-focus');
  syncSwitch();
  renderSkills();
  markPlayable();
  input.resolve(action);
}

function cancelInput() {
  const input = BATTLE.input;
  BATTLE.input = null;
  BATTLE.select = null;
  closeDraft();
  clearTargeting();
  if (input) input.reject(STOP);
}

/* 切換角色的鈕：選了後臺角色時出現在技能鈕左邊，下面是要花幾顆骰子 */
function syncSwitch() {
  const btn = $tcg('.switch-btn');
  const action = BATTLE.input && BATTLE.select != null
    ? legalActions(BATTLE.g, 0).find(a => a.type === 'switch' && a.to === BATTLE.select) : null;
  btn.classList.toggle('is-on', Boolean(BATTLE.input && BATTLE.select != null));
  btn.classList.toggle('is-locked', !action);
  btn.querySelector('.switch-btn__cost').textContent = action ? action.dice : '';
  for (const card of tcgRoot.querySelectorAll('.field--own .card')) card.classList.toggle('is-focus', Number(card.dataset.idx) === BATTLE.select);
}

/* 不能做的時候：畫面中間的橫條說明為什麼（不擋操作） */
function hint(text) {
  if (text) phaseBar(text, 1100).catch(ignoreStop);
}

const SKILL_KIND = { normal: '普通攻擊', skill: '元素戰技', burst: '元素爆發', technique: '特技' };

/* 這個操作的名稱和種類（確認面板的標題） */
function draftLabel(action) {
  const g = BATTLE.g;
  const p = g.players[0];
  if (action.type === 'skill') {
    const skill = activeOf(p).def.skills[action.skill];
    return { kind: SKILL_KIND[skill.type] || '技能', title: skill.name };
  }
  if (action.type === 'technique') return { kind: '特技', title: techniqueOf(activeOf(p)).def.technique.name };
  if (action.type === 'switch') return { kind: '切換角色', title: `切換為「${p.chars[action.to].name}」` };
  const card = p.hand.find(c => c.uid === action.uid);
  const name = card ? (TCG.cards[card.id] ? TCG.cards[card.id].name : CARD_RULES[card.id].name) : '';
  if (action.type === 'tune') return { kind: '元素調和', title: name };
  const target = action.target != null ? (CARD_RULES[card.id].target === 'opp' ? g.players[1] : p).chars[action.target] : null;
  return { kind: '打出手牌', title: target ? `${name} → ${target.name}` : name };
}

/* 原本（沒有減費、加費）的骰子數：技能看費用表，手牌看卡牌的原費用 */
function draftBaseCost(action) {
  const p = BATTLE.g.players[0];
  if (action.type === 'skill') return activeOf(p).def.skills[action.skill].cost.reduce((n, [k, v]) => n + (k === 'energy' || k === 'special' ? 0 : v), 0);
  if (action.type === 'card') { const card = ownView().hand.find(c => c.uid === action.uid); return card ? card.base : null; }
  if (action.type === 'switch') return 1;
  return null;
}

/* 確認畫面（照錄影 01:27、04:26、05:34）：
     左邊固定的說明欄：這個技能／手牌的說明＋我方陣營出戰狀態（目前的數字），下面一小段預計結果——游標移到別處也不會消失
     右邊金棕色的骰子抽屜：要付的骰子自動選好，可以點換；右下圓鈕是「確認」（技能圖示＋費用）
     牌桌上：目標角色牌中間一個大金勾、外圈發光，其他角色變暗；畫面中間一條說明（「將所選角色切換為出戰角色」…）
   need 顆骰子先自動選好（和引擎沒指定時一樣：點數最小的） */
function openDraft(action) {
  const dice = ownView().dice;
  const need = action.type === 'tune' ? 1 : action.dice || 0;
  const order = sortedOrder(dice);                  // 畫面上的順序（點數大的在前）
  BATTLE.draft = { action, need, order, pay: new Set(order.slice(Math.max(0, order.length - need))) };
  hideTip();
  renderDraft();
  showPart('draft', true);
  tcgRoot.classList.add('is-drafting');
  markDrafted();
}

/* 這個操作的目標角色牌和中間那條說明 */
function draftTarget(action, pv) {
  const p = BATTLE.g.players[0];
  if (action.type === 'switch') return { card: seatCard(0, action.to), text: '將所選角色切換為出戰角色' };
  if (action.type === 'tune') return { card: null, text: '元素調和：萬能元素（數字骰不變，只捨棄這張牌）' };
  if (action.type === 'card') {
    const card = p.hand.find(c => c.uid === action.uid);
    const def = card && CARD_RULES[card.id];
    if (action.target != null) return { card: seatCard(def.target === 'opp' ? 1 : 0, action.target), text: def.target === 'opp' ? '對所選的敵方角色生效' : '對所選角色生效' };
    return { card: null, text: '' };
  }
  /* 技能：會打到對方出戰角色就勾對方，沒有傷害（例如菈烏瑪的爆發）就勾我方出戰角色 */
  const hitsFoe = pv && pv.ok && pv.chars.some(x => x.who === 1 && x.damage.length);
  if (hitsFoe) return { card: seatCard(1, BATTLE.g.players[1].active), text: '' };
  return { card: seatCard(0, p.active), text: '對我方出戰角色生效' };
}

function renderDraft() {
  const draft = BATTLE.draft;
  if (!draft) return;
  const box = $tcg('.draft');
  const dice = ownView().dice;
  const { kind, title } = draftLabel(draft.action);
  const pv = draft.action.type === 'tune' ? null : previewAction(BATTLE.g, 0, draft.action);
  renderDraftInfo(box.querySelector('.draft__info'), draft.action, kind, title);
  /* 骰子抽屜 */
  const need = box.querySelector('.draft__need');
  const base = draftBaseCost(draft.action);
  need.replaceChildren(make('b', '', null, `${draft.pay.size}/${draft.need}`));
  if (base != null && base !== draft.need) need.append(make('small', 'draft__base', null, `原本 ${base}`));
  need.classList.toggle('is-short', draft.pay.size !== draft.need);
  box.querySelector('.draft__dice').replaceChildren(...draft.order.map(i => {
    const li = make('li');
    const button = make('button', 'draft__die', li);
    button.type = 'button';
    button.dataset.die = i;
    button.append(railDie(dice[i]));
    button.classList.toggle('is-picked', draft.pay.has(i));
    button.setAttribute('aria-pressed', String(draft.pay.has(i)));
    button.setAttribute('aria-label', `點數 ${dice[i]} 的骰子（萬能）`);
    return li;
  }));
  /* 右下的確認圓鈕：技能是技能圖示，其他是文字；下面是要付幾顆 */
  const go = box.querySelector('.draft__go');
  go.setAttribute('aria-disabled', String(draft.pay.size !== draft.need));
  const disc = go.querySelector('.draft__go-disc');
  disc.replaceChildren();
  const ch = activeOf(BATTLE.g.players[0]);
  if (draft.action.type === 'skill' && ch) {
    const skill = ch.def.skills[draft.action.skill];
    const icon = make('img', '', disc);
    icon.alt = '';
    skillIcon(icon, TCG.characters[ch.path], TCG.characters[ch.path].skills.find(s => s.name === skill.name) || skill);
  } else make('span', 'draft__go-text', disc, draft.action.type === 'tune' ? '元素\n調和' : draft.action.type === 'switch' ? '切換\n角色' : '打出');
  go.querySelector('.draft__go-label').textContent = draft.action.type === 'tune' ? '確認調和' : '確認';
  go.querySelector('.draft__go-cost').textContent = String(draft.need);
  /* 手牌也可以調和（只捨棄這張牌，骰子不變） */
  const tune = box.querySelector('.draft__tune');
  const uid = draft.action.uid != null ? draft.action.uid : null;
  tune.hidden = !(uid != null && draft.action.type === 'card' && legalActions(BATTLE.g, 0).some(a => a.type === 'tune' && a.uid === uid));
  box.querySelector('.draft__note').textContent = draft.action.type === 'tune'
    ? '所有骰子都視為萬能骰：調和只會捨棄這張手牌，骰子的數量和點數不變。（快速行動）'
    : draft.pay.size !== draft.need ? `請選擇 ${draft.need} 顆骰子` : '';
  /* 牌桌：目標的金勾、其他角色變暗、中間的說明 */
  const target = draftTarget(draft.action, pv);
  markTarget(target.card);
  const bar = box.querySelector('.draft__hint');
  bar.textContent = target.text;
  bar.hidden = !target.text;
  renderPreview(pv);
}

/* 左邊的說明欄：這個操作的說明（技能、手牌、切換、調和）＋我方陣營出戰狀態（目前的數字，可以展開）＋預計結果 */
function renderDraftInfo(info, action, kind, title) {
  const head = info.querySelector('.draft__head');
  head.replaceChildren();
  const p = BATTLE.g.players[0];
  const ch = activeOf(p);
  make('div', 'draft__kind', head, kind);
  make('div', 'draft__title', head, title);
  if (action.type === 'skill' && ch) {
    const skill = ch.def.skills[action.skill];
    const shown = TCG.characters[ch.path].skills.find(s => s.name === skill.name) || skill;
    head.append(costRow(skill.cost, 'draft__cost'));
    richBlock('draft__text', shown.text || '', head);
    for (const note of shown.notes || []) {
      make('div', 'draft__note-title', head, note.title);
      richBlock('draft__text', note.text, head);
    }
  } else if (action.type === 'card' || action.type === 'tune') {
    const card = p.hand.find(c => c.uid === action.uid);
    const data = card && TCG.cards[card.id];
    if (data) { head.append(costRow(data.cost || [], 'draft__cost')); richBlock('draft__text', data.text || '', head); }
  } else if (action.type === 'switch') {
    richBlock('draft__text', `將出戰角色切換為${p.chars[action.to].name}。${action.fast ? '（這次切換是快速行動）' : ''}`, head);
  }
  const list = info.querySelector('.draft__status');
  list.replaceChildren();
  const combat = ownView().combat;
  if (combat.length) {
    make('div', 'draft__section', list, '陣營出戰狀態');
    for (const e of combat) {
      const row = make('div', 'status-list__row', list);
      const button = make('button', 'status-list__head', row);
      button.type = 'button';
      button.append(entityChip(e));
      const n = e.usage != null ? `（${e.shield ? '護盾' : '次數'} ${e.usage}）` : e.duration != null ? `（${e.duration} 回合）` : '';
      make('b', '', button, `${e.name}${n}`);
      make('i', '', button, '▾');
      richBlock('status-list__text', markup(entityText(e.name, e.scope, e)), row);
    }
  }
}

/* 預覽：引擎在複製的局面上先做一次（js/tcg/engine.js 的 previewAction），真正的局面和亂數都不動。
   牌桌上照錄影 265.8、293.4：生命值水滴右邊一塊紅色票券形的牌子（血滴＋×、「-4」），寫的是傷害值（愛諾 2 血時寫 -3），
   會擊倒、之後還有挑選也一樣；目標上方的附著換成預覽（renderAuraPreview） */
function renderPreview(pv) {
  clearBadges();
  const draft = BATTLE.draft;
  const list = $tcg('.draft__preview');
  list.replaceChildren();
  if (!draft || draft.action.type === 'tune' || !pv || !pv.ok) return;
  const names = (who, idx) => `${who ? '對方' : '我方'}${BATTLE.view.players[who].chars[idx].name}`;
  for (const x of pv.chars) {
    const card = seatCard(x.who, x.idx);
    const total = x.damage.reduce((n, d) => n + d.value, 0);
    const net = x.heal - total;
    if (card && (total || x.heal)) {                  // 放在卡牌裡（em 單位）：剛換成出戰角色、牌還在往前移的時候也貼著牌
      const badge = make('span', `preview-badge${net > 0 ? ' is-heal' : ''}`, card);
      make('i', 'preview-badge__drop', badge);
      make('b', '', badge, net > 0 ? `+${net}` : `-${-net}`);
    }
    if (card && x.aura) renderAuraPreview(card, x.aura);
    for (const d of x.damage) {
      make('li', 'is-dmg', list, `${names(x.who, x.idx)} −${d.value}${d.piercing ? '（穿透）' : ''}${d.reaction ? `（${REACTION_NAMES[d.reaction]}）` : ''}${d.src ? `［${d.src.name}］` : ''}`);
    }
    if (x.heal) make('li', 'is-heal', list, `${names(x.who, x.idx)} 治療 +${x.heal}`);
    if (x.energy) make('li', '', list, `${names(x.who, x.idx)} 充能 ${x.energy > 0 ? '+' : ''}${x.energy}`);
  }
  for (const e of pv.entities) make('li', '', list, `${e.who ? '對方' : '我方'}生成「${e.name}」`);
  if (pv.hand > 0) make('li', '', list, `手牌 +${pv.hand}`);
  if (pv.needsPick) make('li', '', list, '之後要挑選一張牌：選完才結算的效果沒有列在這裡');
  if (pv.waits.some(x => x.kind === 'active')) make('li', '', list, `${pv.waits.some(x => x.kind === 'active' && x.who === 1) ? '對方' : '我方'}出戰角色被擊倒，要先選新的出戰角色：之後的效果沒有列在這裡`);
  if (pv.uncertain) make('li', '', list, '含隨機效果：結果可能不同');
  if (list.children.length) list.prepend(make('li', 'draft__section', null, '預計結果'));
}

/* 目標上方的元素預覽（錄影 265.8、293.4）：原本的附著圖示換成一個深色半透明的膠囊，裝著會反應的兩個元素（原本的＋打進去的），
   膠囊後面是結算完剩下的附著（265.8 菈烏瑪戰技那次是被動補上的草）；沒有反應就直接列出之後的附著，新的那個閃著 */
function renderAuraPreview(card, aura) {
  if (!aura.react && aura.after.join() === aura.before.join()) return;
  const host = card.querySelector('.card__aura');
  if (!host) return;
  const box = make('div', 'aura-preview');
  host.after(box);
  if (aura.react) {
    const pill = make('span', 'aura-preview__react', box);
    for (const el of aura.react) pill.append(auraIcon(el));
  }
  for (const el of aura.after) {
    const icon = auraIcon(el);
    if (!aura.before.includes(el)) icon.classList.add('is-new');
    box.append(icon);
  }
  card.classList.add('has-aura-preview');
}

function clearBadges() {
  tcgRoot.querySelectorAll('.preview-badge, .aura-preview').forEach(node => node.remove());
  tcgRoot.querySelectorAll('.has-aura-preview').forEach(node => node.classList.remove('has-aura-preview'));
}

/* 目標角色牌：中間一個大金勾、外圈一道亮金色的邊線和光（01:27、04:26）；card 是 null 就全部收掉 */
function markTarget(card) {
  for (const c of tcgRoot.querySelectorAll('.field .card')) {
    c.classList.toggle('is-draft-target', c === card);
    c.classList.toggle('is-draft-dim', Boolean(card) && c !== card);
    const check = c.querySelector('.target-check');
    if (c === card && !check) {
      const face = c.querySelector('.card__face') || c;
      make('span', 'target-ring', face);
      make('span', 'target-check', face);
    } else if (c !== card && check) {
      check.remove();
      c.querySelectorAll('.target-ring').forEach(node => node.remove());
    }
  }
}

/* 預備中的技能鈕、手牌抬起來 */
function markDrafted() {
  const a = BATTLE.draft && BATTLE.draft.action;
  for (const button of $tcg('.skills').children) {
    const on = Boolean(a && ((a.type === 'skill' && !button.dataset.technique && Number(button.dataset.skill) === a.skill) || (a.type === 'technique' && button.dataset.technique)));
    button.classList.toggle('is-drafted', on);
  }
  for (const el of $tcg('.hand').children) el.classList.toggle('is-drafted', Boolean(a && a.uid != null && Number(el.dataset.uid) === a.uid));
}

function closeDraft() {
  BATTLE.draft = null;
  clearBadges();
  markTarget(null);
  showPart('draft', false);
  tcgRoot.classList.remove('is-drafting');
  markDrafted();
}

function clearTargeting() {
  BATTLE.target = null;
  tcgRoot.classList.remove('is-targeting');
  for (const c of tcgRoot.querySelectorAll('.field .card')) c.classList.remove('is-target');
  for (const el of $tcg('.hand').children) if (!BATTLE.draft) el.classList.remove('is-drafted');
}

/* Esc、右上角的 ×：回到還沒預備的樣子；有東西可以取消就回傳 true */
function cancelDraft() {
  if (!BATTLE.draft && !BATTLE.target) return false;
  closeDraft();
  clearTargeting();
  return true;
}

function confirmDraft() {
  const draft = BATTLE.draft;
  if (!draft || !BATTLE.input || draft.pay.size !== draft.need) return;
  const dice = ownView().dice;
  const pay = [...draft.pay].map(i => dice[i]);
  /* 送出前再問一次引擎：目標、費用還有效才送，不然回到預備前 */
  const a0 = draft.action;
  const still = legalActions(BATTLE.g, 0).some(a => a.type === a0.type && (a.skill ?? null) === (a0.skill ?? null) && (a.to ?? null) === (a0.to ?? null)
    && (a.uid ?? null) === (a0.uid ?? null) && (a.target ?? null) === (a0.target ?? null));
  if (!still) { hint(whyNot(BATTLE.g, 0, a0) || '這個操作已經失效'); cancelDraft(); return; }
  finishInput(Object.assign({}, a0, { pay }));
}

/* 點確認畫面裡的東西 */
function clickDraft(event) {
  const draft = BATTLE.draft;
  const die = event.target.closest('.draft__die');
  if (die && draft) {
    const i = Number(die.dataset.die);
    if (draft.pay.has(i)) draft.pay.delete(i);
    else if (draft.pay.size < draft.need) draft.pay.add(i);
    else if (draft.need) {                           // 已經選滿：換掉最早選的那顆
      draft.pay.delete(draft.pay.values().next().value);
      draft.pay.add(i);
    }
    renderDraft();
    return;
  }
  const head = event.target.closest('.status-list__head');
  if (head) { head.parentElement.classList.toggle('is-open'); return; }
  const button = event.target.closest('[data-draft]');
  if (!button || button.getAttribute('aria-disabled') === 'true') return;
  if (button.dataset.draft === 'cancel') cancelDraft();
  else if (button.dataset.draft === 'ok') confirmDraft();
  else if (button.dataset.draft === 'tune' && draft) openDraft({ type: 'tune', uid: draft.action.uid, dice: 1 });
}

/* 調和的拖曳（03:04）：把手牌往右拖到骰子區放開 → 打開調和的確認畫面（和點「元素調和」是同一個草稿）；
   不能調和的牌拖過去會彈回並說明原因。拖動距離太短就當成一般的點擊 */
const TUNE_ZONE_X = 1560;                          // 舞台座標：這條線右邊是骰子區

tcgRoot.addEventListener('pointerdown', event => {
  const input = BATTLE.input;
  if (!input || event.button !== 0) return;
  const hand = event.target.closest('.hand .card');
  if (!hand || BATTLE.target) return;
  const start = { x: event.clientX, y: event.clientY };
  const base = tcgRoot.getBoundingClientRect();
  const k = base.width / 1920;
  let ghost = null;
  const move = e => {
    const dx = (e.clientX - start.x) / k;
    const dy = (e.clientY - start.y) / k;
    if (!ghost && Math.hypot(dx, dy) < 30) return;
    if (!ghost) {
      const b = stageBox(hand);
      ghost = onFlyLayer(actionCard(BATTLE.g.players[0].hand.find(c => c.uid === Number(hand.dataset.uid)).id, { width: b.w }), b.x, b.y);
      ghost.classList.add('tune-ghost');
      hand.classList.add('is-dragging');
      tcgRoot.classList.add('is-tune-dragging');
    }
    ghost.style.translate = `${dx}px ${dy}px`;
    tcgRoot.classList.toggle('is-tune-over', (e.clientX - base.left) / k > TUNE_ZONE_X);
  };
  const up = e => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    if (!ghost) return;
    BATTLE.dragged = true;                           // 這次放開不要再當成點擊
    setTimeout(() => { BATTLE.dragged = false; }, 0);
    const over = (e.clientX - base.left) / k > TUNE_ZONE_X;
    ghost.remove();
    hand.classList.remove('is-dragging');
    tcgRoot.classList.remove('is-tune-dragging', 'is-tune-over');
    if (!over || BATTLE.input !== input) return;
    const uid = Number(hand.dataset.uid);
    const tune = legalActions(BATTLE.g, 0).find(a => a.type === 'tune' && a.uid === uid);
    if (tune) { clearTargeting(); openDraft(tune); }
    else hint(whyNot(BATTLE.g, 0, { type: 'tune', uid }) || '這張牌不能調和');
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
}, true);

tcgRoot.addEventListener('click', event => {
  const input = BATTLE.input;
  if (!input || input.run !== run) return;
  if (BATTLE.dragged) { event.stopPropagation(); return; }   // 剛拖完調和，放開的那一下不算點擊
  if (event.target.closest('.draft')) { event.stopPropagation(); clickDraft(event); return; }
  const legal = legalActions(BATTLE.g, 0);

  /* 選目標中（裝備牌、料理…）：點亮起來的角色牌 → 打開確認面板；點別的地方取消 */
  if (BATTLE.target) {
    const card = event.target.closest('.field .card');
    const uid = BATTLE.target;
    const hit = Boolean(card && card.classList.contains('is-target'));   // 先看點到的是不是亮著的目標，再收掉亮光
    clearTargeting();
    if (hit) {
      event.stopPropagation();
      const action = legal.find(a => a.type === 'card' && a.uid === uid && a.target === Number(card.dataset.idx));
      if (action) openDraft(action);
      return;
    }
    if (!event.target.closest('.hand .card, .skills .skill')) { event.stopPropagation(); return; }
  }

  const skill = event.target.closest('.skills .skill');
  if (skill) {
    const index = Number(skill.dataset.skill);
    const action = skill.dataset.technique ? legal.find(a => a.type === 'technique') : legal.find(a => a.type === 'skill' && a.skill === index);
    if (!action) { hint(skill.dataset.technique ? '目前無法使用特技' : whyNot(BATTLE.g, 0, { type: 'skill', skill: index })); return; }
    /* 已經預備的技能再點一次：保持預備（不會直接送出，免得連點跳過檢查）；要送出請按右下的確認鈕 */
    const d = BATTLE.draft && BATTLE.draft.action;
    if (d && d.type === action.type && (d.skill ?? null) === (action.skill ?? null)) return;
    openDraft(action);
    return;
  }
  if (event.target.closest('.switch-btn')) {
    const action = legal.find(a => a.type === 'switch' && a.to === BATTLE.select);
    if (action) openDraft(action);
    else if (BATTLE.select != null) hint(whyNot(BATTLE.g, 0, { type: 'switch', to: BATTLE.select }));
    return;
  }
  if (event.target.closest('.turn-btn')) return finishInput({ type: 'end' });

  const hand = event.target.closest('.hand .card');
  if (hand) {
    const uid = Number(hand.dataset.uid);
    const options = legal.filter(a => a.type === 'card' && a.uid === uid);
    const tune = legal.find(a => a.type === 'tune' && a.uid === uid);
    if (!options.length) {
      const why = whyNot(BATTLE.g, 0, { type: 'card', uid });
      if (tune) { openDraft(tune); hint(`${why}；可以元素調和`); return; }
      hand.animate([{ translate: '0 0' }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], { duration: 220 });
      hint(why);
      return;
    }
    if (options.length === 1 && options[0].target == null) return openDraft(options[0]);
    /* 要選角色：亮出可以選的角色牌，確認面板先收起來 */
    closeDraft();
    BATTLE.target = uid;
    tcgRoot.classList.add('is-targeting');
    const def = CARD_RULES[BATTLE.g.players[0].hand.find(c => c.uid === uid).id];
    const side = def.target === 'opp' ? '.field--opp' : '.field--own';
    for (const a of options) tcgRoot.querySelector(`${side} .card[data-idx="${a.target}"]`)?.classList.add('is-target');
    hand.classList.add('is-drafted');
    hint('請選擇目標角色');
    return;
  }

  /* 確認面板開著時，點牌桌其他地方不會穿透（不開角色詳情、不選角色），要先取消 */
  if (BATTLE.draft) {
    if (!event.target.closest('[data-act], .tcg-corner')) event.stopPropagation();
    return;
  }

  const own = event.target.closest('.field--own .card');
  if (own) {
    const idx = Number(own.dataset.idx);
    const p = BATTLE.g.players[0];
    BATTLE.select = idx !== p.active && p.chars[idx].alive ? (BATTLE.select === idx ? null : idx) : null;
    syncSwitch();
  }
}, true);

/* 被擊倒後選新的出戰角色（和開局選出戰角色一樣：點角色牌，再按「出戰角色」） */
async function chooseNewActive() {
  const p = BATTLE.g.players[0];
  const box = $tcg('.field--own');
  const deploy = $tcg('.deploy-btn');
  let picked = -1;
  box.classList.add('is-pickable');
  showPart('deploy', true);
  deploy.classList.remove('is-pressed');
  deploy.setAttribute('aria-disabled', 'true');
  const pick = event => {
    const card = event.target.closest('.card');
    if (!card) return;
    const idx = Number(card.dataset.idx);
    if (!p.chars[idx].alive) return;
    picked = idx;
    for (const c of box.children) c.classList.toggle('is-marked', Number(c.dataset.idx) === idx);
    deploy.setAttribute('aria-disabled', 'false');
  };
  box.addEventListener('click', pick);
  phaseBar('請選擇出戰角色', 1400).catch(ignoreStop);
  try {
    await waitClick(deploy, () => picked >= 0);
  } finally {
    box.removeEventListener('click', pick);
    box.classList.remove('is-pickable');
    for (const c of box.children) c.classList.remove('is-marked');
    showPart('deploy', false);
  }
  return { type: 'active', to: picked };
}

/* 挑選：選項排在中間，點一張 */
async function chooseCardReroll(pend) {
  closeDetail();hideTip();
  const box=$tcg('.pick-screen__cards');
  $tcg('.pick-screen').classList.add('is-dice-choice');
  const panel=make('div','card-reroll');
  make('h2','',panel,'選擇要重擲的骰子');
  make('p','',panel,'還可重擲 '+pend.options[0].left+' 次；不選擇即可保留全部骰子');
  const row=make('div','card-reroll__dice',panel);
  const selected=new Set();
  ownView().dice.forEach((value,i)=>{
    const button=make('button','card-reroll__die',row);button.type='button';button.append(railDie(value));button.setAttribute('aria-label','選擇第'+(i+1)+'顆骰子，點數'+value);button.setAttribute('aria-pressed','false');
    button.onclick=()=>{if(selected.has(i))selected.delete(i);else selected.add(i);button.classList.toggle('is-picked',selected.has(i));button.setAttribute('aria-pressed',String(selected.has(i)));};
  });
  const confirm=make('button','card-reroll__confirm',panel,'確定');confirm.type='button';
  box.replaceChildren(panel);showPart('pickScreen',true);
  await waitClick(confirm);showPart('pickScreen',false);
  return {type:'pick',option:0,values:[...selected].map(i=>ownView().dice[i])};
}
/* 挑選卡牌（148.0）：選項排在中間；滑鼠移上去或點一張，左邊出現那張牌的完整說明和規則解釋；
   點一下只是選中，按「確定」才交出去。選項有 id 的先照 id 找牌（不靠中文名稱，免得翻譯不同找錯圖） */
function pickOptionId(option) {
  if (option && typeof option === 'object' && option.id && CARD_RULES[option.id]) return option.id;
  const label = typeof option === 'string' ? option : (option && (option.name || option.id)) || String(option);
  return CARD_RULES[label] ? label : Object.keys(CARD_RULES).find(k => CARD_RULES[k].name === label) || null;
}

function pickDetail(option, scope) {
  const box = $tcg('.pick-screen__detail');
  const id = pickOptionId(option);
  const label = typeof option === 'string' ? option : (option && option.name) || '';
  let tip;
  let text;
  if (id && TCG.cards[id]) {
    tip = cardTip(id);
    text = TCG.cards[id].text || '';
  } else {
    tip = make('div', 'sheet card-tip');
    make('div', 'sheet__name', tip, label);
    text = entityText(label, scope);
    richBlock('card-tip__text', markup(text), tip);
  }
  const words = Object.keys(TCG.keywords).filter(word => String(text).includes(word)).slice(0, 6);
  box.replaceChildren(tip, ...(words.length ? [ruleSheet(words)] : []));
}

async function choosePick(pend) {
  closeDetail();hideTip();
  $tcg('.pick-screen').classList.remove('is-dice-choice');
  if(pend.options[0]?.reroll)return chooseCardReroll(pend);
  /* 錄影 02:22–02:37：角色、手牌、骰子先退場，牌桌上只留選項（總覽）；點一張 → 只留那一張、左邊是說明和規則（聚焦）；
     聚焦時點「其他選項」回到總覽；按「確定」才交給引擎 */
  const screen = $tcg('.pick-screen');
  const box = screen.querySelector('.pick-screen__cards');
  const ok = screen.querySelector('.pick-screen__ok');
  const back = screen.querySelector('.pick-screen__back');
  const scope = pend.ctx && pend.ctx.scope;
  let picked = -1;
  const overview = i => 960 - (pend.options.length * 260) / 2 + i * 260 + 28;
  box.replaceChildren(...pend.options.map((option, i) => {
    const label = typeof option === 'string' ? option : (option && (option.name || option.id)) || String(option);
    const id = pickOptionId(option);
    let card;
    if (id) card = actionCard(id, { width: 204 });
    else card = cardShell('card--pick', 204, { card: scope ? `${scope}#${label}` : null, name: label }).card;   // 不是行動牌（例如挑選召喚物）
    make('span', 'pick-screen__label', card, label);
    card.dataset.option = i;
    card.style.left = `${overview(i)}px`;
    return card;
  }));
  const focus = i => {
    picked = i;
    screen.classList.toggle('is-focus', i >= 0);
    for (const c of box.children) {
      const on = Number(c.dataset.option) === i;
      c.classList.toggle('is-picked', on);
      c.style.left = `${on ? 1080 : overview(Number(c.dataset.option))}px`;   // 聚焦：牌移到右半邊，左邊的說明欄（到 x=800）不會蓋到
    }
    if (i >= 0) pickDetail(pend.options[i], scope);
    else $tcg('.pick-screen__detail').replaceChildren();
    ok.setAttribute('aria-disabled', String(i < 0));
    back.hidden = i < 0 || pend.options.length < 2;
  };
  focus(-1);
  const choose = event => {
    const card = event.target.closest('.card');
    if (card && !(screen.classList.contains('is-focus') && card.classList.contains('is-picked'))) focus(Number(card.dataset.option));
  };
  const unfocus = () => focus(-1);
  box.addEventListener('click', choose);
  back.addEventListener('click', unfocus);
  tcgRoot.classList.add('is-picking');
  showPart('pickScreen', true);
  try {
    await waitClick(ok, () => picked >= 0);
  } finally {
    box.removeEventListener('click', choose);
    back.removeEventListener('click', unfocus);
    showPart('pickScreen', false);
    screen.classList.remove('is-focus');
    tcgRoot.classList.remove('is-picking');
  }
  return { type: 'pick', option: picked };
}

/* ------------------------------------------------------------
   一局的主迴圈：輪到誰就等誰做一個行動，播放 events；一回合結束就進下一回合；分出勝負就結束
   ------------------------------------------------------------ */
async function battleLoop() {
  const g = BATTLE.g;
  while (g.winner == null) {
    renderPlates(...plateTexts());
    const pend = g.pending[0];
    let who;
    let action;
    if (pend) {
      who = pend.who;
      if (who === 0) action = pend.kind === 'active' ? await chooseNewActive() : await choosePick(pend);
      else {
        /* 對方在選：顯示等待提示，選人期間我方不能出牌（引擎的 legalActions 也是空的） */
        waitTip(pend.kind === 'active' ? '等待對方選擇出戰角色…' : '等待對方挑選…');
        await wait(pend.kind === 'active' ? 1100 : 600);
        waitTip('');
        action = aiAction(g, who);
      }
    } else if (g.phase === 'action') {
      who = g.turn;
      if (who === 0 && BATTLE.lastTurn !== 0) startMyTurn();
      BATTLE.lastTurn = who;
      if (who === 0) action = await myAction();
      else {
        await wait(700);
        action = aiAction(g, who);
      }
    } else if (g.phase === 'roundOver') {
      await nextRound();
      continue;
    } else {
      break;
    }
    /* 某位角色的效果寫錯丟出例外時：記在主控台、宣布回合結束，不要讓整局卡住 */
    let ok = false;
    try {
      ok = Boolean(action) && act(g, who, action);
    } catch (error) {
      console.error('規則出錯：', error);
    }
    if (!ok) {
      console.warn('沒有可以做的事或行動不合法', who, action);
      try {
        if (g.phase === 'action' && g.turn === who && !g.pending.length) act(g, who, { type: 'end' });
        else if (g.pending.length) act(g, g.pending[0].who, aiAction(g, g.pending[0].who));
      } catch (error) {
        console.error('規則出錯：', error);
        break;
      }
    }
    await playEvents(takeEvents(g));
  }
  tcgRoot.classList.remove('is-my-turn');
  if (g.winner === 0) await victory();
  else if (g.winner === 1) await defeat();
  else if (g.winner === -1) await defeat({ title: '對局平手', tips: ['雙方角色同時全部被擊倒'] });   // 同時全滅（例如結束階段的傷害）
}

/* 下一回合：回合橫幅 → 擲骰 → 重擲 → 行動階段 */
async function nextRound() {
  const g = BATTLE.g;
  rollPhase(g);
  takeEvents(g);
  BATTLE.view = viewOf(g);
  hideTip();
  closeDetail();
  await startRound();
  const rolled = await rollDice();
  await chooseReroll(rolled);
  await enterAction();
  await beginActionPhase();
}

/* 行動階段開始：「戰鬥開始時」、「行動階段開始時」的效果 → 名牌、技能鈕這些淡入 → 「行動階段」、先手方的橫條 */
async function beginActionPhase() {
  const g = BATTLE.g;
  startActionPhase(g);
  const events = takeEvents(g);
  await playEvents(events);
  showPart('plates', true);
  showPart('skills', true);
  await wait(200);
  showPart('turnBtn', true);
  showPart('counts', true);
  await phaseBar('行動階段', 800);
  await wait(300);
  const first = g.turn === 0;
  if (first) wait(200).then(startMyTurn).catch(ignoreStop);
  BATTLE.lastTurn = g.turn;          // 這裡已經亮過了，battleLoop 不用再亮一次
  await phaseBar(first ? '我方行動' : '對方行動', 800);
}

/* ------------------------------------------------------------
   對局勝利（418.3–422.5）：和失敗頁分開。挑戰名稱、挑戰目標（用這一局實際的結果判定，不固定 3/3）、
   「詳情」切換目標／獎勵、倒數自動退出；退出、再次挑戰都只能按一次
   ------------------------------------------------------------ */
function matchResult(g = BATTLE.g) {
  return { won: g.winner === 0, round: g.stats.winRound ?? g.round, defeated: g.stats.defeated[0] };
}

async function victory() {
  tcgRoot.classList.remove('is-my-turn');
  closeDraft();
  waitTip('');
  ['skills', 'turnBtn', 'counts'].forEach(name => showPart(name, false));
  motes(false);
  const plate = stageBox($tcg('.plate--opp .plate__avatar'));
  burst(plate.x + plate.w / 2, plate.y + plate.h / 2);
  await wait(1200);
  S.giveUpAt = performance.now();
  const result = BATTLE.result = matchResult();
  fillVictory(result);
  const box = $tcg('.victory');
  box.dataset.view = 'goals';
  await blackout(() => showPart('victory', true), 100);
  updateVictoryCountdown();
  countdownTimer = setInterval(updateVictoryCountdown, 250);
  await wait(1800);
  if (MATCH_CONFIG.rewards.length && box.dataset.view === 'goals' && !box.dataset.touched) box.dataset.view = 'rewards';
  while (updateVictoryCountdown() > 0) await wait(250);
  leaveVictory('quit');
}

function fillVictory(result) {
  const goals = MATCH_CONFIG.goals.map(goal => ({ text: goal.text, done: Boolean(goal.test(result)) }));
  const box = $tcg('.victory');
  delete box.dataset.touched;
  delete box.dataset.leaving;
  box.querySelector('.victory__sub').textContent = MATCH_CONFIG.challenge || '';
  box.querySelector('.victory__count').textContent = `挑戰目標 ${goals.filter(x => x.done).length}/${goals.length}`;
  box.querySelector('.victory__goals').replaceChildren(...goals.map(x => make('li', x.done ? 'is-done' : 'is-miss', null, x.text)));
  box.querySelector('.victory__toggle').hidden = !MATCH_CONFIG.rewards.length;
  /* 獎勵：每一項照自己的條件（needs：win 獲勝、all 全部目標）。沒有卡冊系統，只記在這台電腦（localStorage），不會發到遊戲帳號；
     已經領過的再贏一次不會重複領 */
  const all = goals.every(x => x.done);
  const earned = r => (r.needs === 'all' ? all : result.won);
  const key = 'tcg-rewards:' + (MATCH_CONFIG.challenge || 'match');
  let claimed = {};
  try { claimed = JSON.parse(localStorage.getItem(key) || '{}') || {}; } catch (error) { claimed = {}; }
  const fresh = [];
  box.querySelector('.victory__reward-list').replaceChildren(...MATCH_CONFIG.rewards.map(r => {
    const item = make('div', 'victory__reward');
    const img = make('img', '', item);
    img.alt = r.name;
    if (r.image) img.src = r.image;
    else loadCardDef(r.id).then(def => { if (def && !def.err && def.bgSrc && def.bgSrc !== 'layers') img.src = def.bgSrc; });
    make('span', '', item, r.name);
    item.title = `${r.name}×${r.count}（${r.needs === 'all' ? '達成全部挑戰目標' : '獲勝'}）`;
    item.append(String(r.count));
    if (!earned(r)) item.classList.add('is-locked');
    else if (claimed[r.id]) item.classList.add('is-claimed');
    else fresh.push(r.id);
    return item;
  }));
  for (const id of fresh) claimed[id] = true;
  try { if (fresh.length) localStorage.setItem(key, JSON.stringify(claimed)); } catch (error) { /* 無痕視窗等：不記錄 */ }
  const locked = MATCH_CONFIG.rewards.filter(r => !earned(r));
  box.querySelector('.victory__note').textContent = [
    locked.length ? `${locked.map(r => r.name).join('、')}：${locked.some(r => r.needs === 'all') ? '達成全部挑戰目標才能獲得' : '獲勝才能獲得'}` : '',
    fresh.length ? '本次獲得（本機紀錄，僅供展示，不會發送到遊戲帳號）' : MATCH_CONFIG.rewards.length && !locked.length ? '已領取過（本機紀錄）' : '',
  ].filter(Boolean).join('　');
  for (const pill of box.querySelectorAll('.pill')) pill.removeAttribute('aria-disabled');
}

function toggleVictoryView() {
  const box = $tcg('.victory');
  box.dataset.touched = '1';
  box.dataset.view = box.dataset.view === 'goals' ? 'rewards' : 'goals';
}

function updateVictoryCountdown() {
  const left = Math.max(0, 999 - Math.floor((performance.now() - S.giveUpAt) / 1000));
  $tcg('.victory__countdown').textContent = `${left}秒後自動退出`;
  return left;
}

/* 退出／再次挑戰：只算第一次（連點、倒數同時到都不會開兩局） */
function leaveVictory(how) {
  const box = $tcg('.victory');
  if (box.dataset.leaving) return;
  box.dataset.leaving = how;
  clearInterval(countdownTimer);
  for (const pill of box.querySelectorAll('.pill')) pill.setAttribute('aria-disabled', 'true');
  if (how === 'retry') restartMatch();
  else quitWithLoading().catch(ignoreStop);
}

/* 等待對方選擇時，牌桌中間的提示 */
function waitTip(text) {
  const tip = $tcg('.wait-tip');
  tip.textContent = text;
  tip.classList.toggle('is-on', Boolean(text));
}

/* 對手的台詞（挑戰資料的 lines）：牌桌左上的對白氣泡（錄影 03:34、04:36、05:00 的位置），同時寫進牌局紀錄。
   每種情況照順序各說一次，說完就不再重複；氣泡停 2.8 秒，不擋中間的等待提示和選人 */
function npcLine(kind) {
  const lines = MATCH_CONFIG.lines && MATCH_CONFIG.lines[kind];
  BATTLE.lineAt = BATTLE.lineAt || {};
  const n = BATTLE.lineAt[kind] || 0;
  if (!lines || n >= lines.length) return;
  BATTLE.lineAt[kind] = n + 1;
  const text = lines[n];
  addLog(`${MATCH_CONFIG.npc.name}：${text}`);
  tcgRoot.querySelectorAll('.npc-bubble').forEach(node => node.remove());
  const bubble = make('div', 'npc-bubble', tcgRoot);
  if (MATCH_CONFIG.chatAvatar) { const img = make('img', 'npc-bubble__face', bubble); img.src = MATCH_CONFIG.chatAvatar; img.alt = MATCH_CONFIG.npc.name; }
  make('p', 'npc-bubble__text', bubble, text);
  bubble.animate([{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }], { duration: 220 });
  setTimeout(() => done(bubble.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' })).then(() => bubble.remove()), 4500);   // 擊倒後還有別的事件要播，停久一點才看得到（04:36 錄影對白停約 4 秒）
}

/* 重開、退出時收掉這個檔案自己加的東西（js/tcg/phases.js 的 resetMatch 呼叫） */
function resetBattleUi() {
  BATTLE.draft = null;
  BATTLE.target = null;
  BATTLE.lineAt = {};
  clearBadges();
  tcgRoot.classList.remove('is-drafting', 'is-targeting');
  tcgRoot.querySelectorAll('.field-deco, .end-bubble, .npc-bubble, .pop--badge').forEach(node => node.remove());
  afxClear();                                          // 攻擊、金光的特效（js/tcg/attack-fx.js）
  BATTLE.lastSkill = null;
  BATTLE.badges = {};
  waitTip('');
  const box = $tcg('.victory');
  delete box.dataset.leaving;
  delete box.dataset.touched;
  $tcg('.pick-screen__detail').replaceChildren();
}

/* 重擲：把選到的那幾顆（點數）交給引擎重擲，回傳新的點數（和選的順序一樣） */
function rerollValues(values) {
  const fresh = reroll(BATTLE.g, 0, values);
  takeEvents(BATTLE.g);
  BATTLE.view = viewOf(BATTLE.g);
  return fresh;
}
