/* ============================================================
   讀劇本：把 data/dialogue.js 的文字拆成一句一句的台詞和選項；
   排字：把台詞裡的全形標點包成 span，寬度由 css/base.css 調整
   ============================================================ */
/* 全形標點對應的 class（寬度寫在 css/base.css 的 .comma、.bang…） */
const PUNCT = { '，': 'comma', '、': 'comma', '！': 'bang', '？': 'ask', '「': 'lq', '」': 'rq', '（': 'lp' };

/* 劇本裡「名字：台詞」的寫法：冒號前最多 20 個字、不含標點，才當成名字 */
const NAMED = /^([^：:，。！？、…「」]{1,20}?)\s*[：:]\s*(.*)$/;

/* 劇本裡「樣式：」後面可以寫的名稱，對應 .stage 的 data-box */
const BOXES = { '一般': 'plain', '羊皮紙': 'scroll' };

/* 劇本裡的選項：「選項：文字」，或「選項（確定）：文字」這樣在括號裡指定圖示；
   沒寫、或寫了不認得的名稱，就用一般的對話泡泡。
   「選項（對局）」的圖示是卡牌，選了會開始七聖召喚的對局，對局結束後才演它底下的回應；
   「選項（牌組）」的圖示是一般的泡泡，選了會打開牌組列表，關掉後回到同一句的選項 */
const OPTION = /^選項\s*(?:[（(]\s*([^（()）]*?)\s*[）)])?$/;
const OPTION_ICONS = { '確定': 'confirm', '對局': 'card' };
const OPTION_ACTIONS = { '對局': 'match', '牌組': 'decks' };

/* 名字後面括號裡的小字，例如「憂愁的女子（克洛琳德飾）」：羊皮紙樣式會把它放到名字上方的木牌 */
const NOTED = /^(.+?)\s*[（(]([^（()）]+)[）)]$/;

/* 把 data/dialogue.js 的文字拆成台詞清單。
   每句是 { who, text, options, box, deck }；選項是 { text, lines, icon, action }，lines 是選了它才會演的台詞。
   deck 是右上角要顯示的牌組名稱（劇本裡「牌組：」那一行設定，寫「牌組：」不加名稱就是不顯示） */
function parseScript(source) {
  const top = [];
  const blocks = [{ under: -1, lines: top }];   // 由外到內的區塊；under 是開出這個區塊的選項的縮排
  let offered = null;                           // 上一行是選項時記下 { indent, option }
  let who = '';
  let box = 'plain';                            // 目前的對話欄樣式，遇到「樣式：」才換
  let deck = '';                                // 目前右上角的牌組名稱，遇到「牌組：」才換
  for (const raw of source.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    const indent = raw.replace(/\t/g, '    ').search(/\S/);
    if (offered && indent > offered.indent) {
      blocks.push({ under: offered.indent, lines: offered.option.lines });   // 縮排在選項底下：它的回應
    } else {
      while (indent <= blocks[blocks.length - 1].under) blocks.pop();
    }
    offered = null;
    const lines = blocks[blocks.length - 1].lines;
    const named = line.match(NAMED);
    if (named && named[1] === '樣式') {
      box = BOXES[named[2]] || box;             // 不認得的名稱就維持原來的樣式
    } else if (named && named[1] === '牌組') {
      deck = named[2];
    } else if (named && OPTION.test(named[1])) {
      const owner = lines[lines.length - 1];
      if (!owner || !named[2]) continue;        // 前面沒有台詞可以掛，或選項沒有字
      const kind = named[1].match(OPTION)[1];
      const option = { text: named[2], lines: [], icon: OPTION_ICONS[kind] || 'bubble', action: OPTION_ACTIONS[kind] };
      owner.options.push(option);
      offered = { indent, option };
    } else {
      if (named) who = named[1];                // 沒寫名字就沿用上一句的說話者
      lines.push({ who, text: named ? named[2] : line, options: [], box, deck });
    }
  }
  return top;
}

/* 把一段文字裡的全形標點包成 span，其餘照原樣 */
function typeset(text) {
  const fragment = document.createDocumentFragment();
  for (const char of text) {
    if (PUNCT[char]) {
      const mark = document.createElement('span');
      mark.className = PUNCT[char];
      mark.textContent = char;
      fragment.append(mark);
    } else {
      fragment.append(char);
    }
  }
  fragment.normalize();
  return fragment;
}

/* 對話欄用的版本：每個字各包一個 span（.ch），才能一個字一個字出現 */
function typesetChars(text) {
  const fragment = document.createDocumentFragment();
  for (const char of text) {
    const span = document.createElement('span');
    span.className = PUNCT[char] ? `ch ${PUNCT[char]}` : 'ch';
    span.textContent = char;
    fragment.append(span);
  }
  return fragment;
}
