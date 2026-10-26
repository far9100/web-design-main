/* ============================================================
   產生 redraw/ 資料夾：為了還原七聖召喚而畫的所有美術，每一樣都有
     · 我畫的樣子（PNG，透明背景；圖檔另外附上 SVG 原檔）
     · 參考影片裡同一個地方的截圖（JPG）
   和一份清單 redraw/清單.html（雙擊就能看）。
     node --experimental-websocket reference/make-redraw.mjs
   需要 Chrome；影片的影格從 reference/frames/hi/ 讀，缺的會用 grab-frames.ps1 從影片補擷取。
   重新執行時：同名的檔案會被覆蓋；上一次產生、這一次沒有再產生的檔案會被刪掉
   （記錄在 reference/redraw-files.json），其他檔案不會動
   ============================================================ */
import { spawn, spawnSync } from 'node:child_process';
import { writeFileSync, readFileSync, mkdirSync, copyFileSync, existsSync, rmSync } from 'node:fs';
import { resolve, dirname, basename, join, relative } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT_DIR = join(ROOT, 'redraw');
const VIDEO = join(ROOT, '原神 2026-10-23 22-23-58.mp4');
const HI = join(ROOT, 'reference', 'frames', 'hi');
const frameFile = t => join(HI, `f_${t.toFixed(1).padStart(5, '0')}.jpg`);
/* 牌組畫面的影片「原神 2026-10-25 01-00-10.mp4」：影格是舞台大小（1920×1080），缺的用 reference/deck-crop.py stage 補（要 opencv） */
const DECK_HI = join(ROOT, 'reference', 'frames-deck', 'stage');
const deckFrameFile = t => join(DECK_HI, `s_${t.toFixed(2).padStart(5, '0')}.png`);
const CONDA_PYTHON = 'C:/Users/fartw/miniconda3/envs/cardgen/python.exe';
const PYTHON = existsSync(CONDA_PYTHON) ? CONDA_PYTHON : 'python';
const fileUrl = p => pathToFileURL(p).href;
const BIG = 900;                    // 寬或高超過這個大小的圖，PNG 存成一倍（其他存成兩倍）
const MANIFEST = join(ROOT, 'reference', 'redraw-files.json');   // 上一次產生了哪些檔案
const written = new Set();

/* 寫進 redraw/ 的檔案都經過這兩個函式，才知道這一次產生了哪些（記錄用 / 分隔的相對路徑） */
const record = file => written.add(relative(OUT_DIR, file).split('\\').join('/'));

function save(file, data) {
  writeFileSync(file, data);
  record(file);
}

function copy(from, to) {
  copyFileSync(from, to);
  record(to);
}

/* ------------------------------------------------------------
   清單的內容
   files：圖檔 [路徑, 預覽的寬, 高, 說明]，預覽的大小是畫面上最大的那個用法
   沒有 files 的是用 CSS 畫的，預覽由下面各個畫面的截圖產生
   ------------------------------------------------------------ */
const GROUPS = {
  1: { dir: '1-背景與大圖', title: '一、背景與大圖' },
  2: { dir: '2-卡片上的圖示', title: '二、卡片上的圖示' },
  3: { dir: '3-按鈕與小圖示', title: '三、按鈕與小圖示' },
  4: { dir: '4-技能與標籤', title: '四、技能與標籤' },
  5: { dir: '5-元素圖示', title: '五、元素圖示' },
  6: { dir: '6-用CSS畫的', title: '六、用 CSS 畫的（沒有圖檔）' },
  7: { dir: '7-骰子', title: '七、骰子' },
  8: { dir: '8-牌組畫面', title: '八、牌組畫面（牌組列表、編輯牌組）' },
};

const ITEMS = [
  // 一、背景與大圖
  { id: 'board', group: 1, title: '牌桌', files: [['icons/tcg/board.svg', 1920, 1080]],
    size: '1920×1080（整個畫面）',
    use: '所有對局畫面的底：木框、絨布的菱格、中間的紋章、上下兩個金色花飾、四角的小方牌、左右的菱形飾板。',
    note: '牌堆、名牌、角色牌、按鈕都是另外疊上去的，不在這張圖裡。' },
  { id: 'vs-bg', group: 1, title: 'VS 載入畫面的背景', files: [['icons/tcg/vs-bg.svg', 1920, 1080]],
    size: '1920×1080（整個畫面）',
    use: 'VS 載入畫面：中間的暖色光、上方的圓形花窗、兩側的大緞帶、下方的舞臺和貓的剪影。',
    note: '名牌、角色牌、VS 字、下方的提示和元素圖示是另外疊上去的。' },
  { id: 'defeat-deco', group: 1, title: '對局失敗畫面的裝飾', files: [['icons/tcg/defeat-deco.svg', 1920, 1080]],
    size: '1920×1080（整個畫面；只有下方兩側有東西，其他地方是透明的）',
    use: '對局失敗：左下的浪花和貓、右下的浪和斜放的卡牌，疊在模糊、變暗的牌桌上。', note: '' },
  { id: 'plate-own', group: 1, title: 'VS 畫面我方的名牌', files: [['icons/tcg/plate-own.svg', 420, 110]],
    size: '420×110',
    use: 'VS 載入畫面左邊的名牌：頭像外面的兩圈框、左下的捲邊、上下兩段色帶（上面放名字、下面放「正在準備牌局…」）。',
    note: '頭像（圓形 78×78，中心在圖的 70, 55）和字是另外疊上去的。' },
  { id: 'plate-opp', group: 1, title: 'VS 畫面對方的名牌', files: [['icons/tcg/plate-opp.svg', 420, 110]],
    size: '420×110', use: 'VS 載入畫面右邊的名牌，和我方的同一個形狀，換成藍灰色。', note: '' },
  { id: 'confirm-frame', group: 1, title: '確認框的裝飾', files: [['icons/tcg/confirm-frame.svg', 954, 627]],
    size: '954×627（比確認框 906×579 四邊各大 24）',
    use: '「放棄對局」確認框：四角的星形飾角、內側的細框和四角的小方塊、標題下和按鈕上的兩條飾線、中間淡淡的紋章。',
    note: '確認框的米白底色、字和兩顆按鈕是 CSS 畫的（見六）。' },

  // 二、卡片上的圖示
  { id: 'card-back', group: 2, title: '卡背', files: [['icons/tcg/card-back.svg', 206, 354]],
    size: '手牌 164×282、初始手牌 204×351、生成的牌 206×354、上方的對方手牌 165×284（只露出下面一截）、左邊的牌堆 196×172（只露出一部分）',
    use: '所有翻到背面的卡：牌堆（轉 90° 橫放）、對方的手牌、發牌和替換時翻面的卡、洗進對方牌組的卡；牌組畫面的小卡背、缺角色的位置也用這張。',
    note: '同一張圖會被拉伸成上面各種大小（不維持比例），四周的邊框盡量留一點空間。' },
  { id: 'hp', group: 2, title: '生命值', files: [['icons/tcg/hp.svg', 81, 95]],
    size: '場上的角色牌 60×70、角色詳情的大卡 81×95', use: '角色牌左上角的水滴。', note: '數字是另外疊上去的。' },
  { id: 'energy', group: 2, title: '充能格（空的）', files: [['icons/tcg/energy.svg', 32, 32]],
    size: '場上的角色牌 24×24、角色詳情的大卡 32×32',
    use: '角色牌右邊的菱形，充能上限有幾點就由上往下排幾個。', note: '' },
  { id: 'energy-full', group: 2, title: '充能格（滿的）', files: [['icons/tcg/energy-full.svg', 32, 32]],
    size: '和空的充能格一樣', use: '角色牌右邊、已經充能的菱形。',
    note: '影片裡角色都沒有充能，看不到這個樣子；這張是我自己想的。' },
  { id: 'check', group: 2, title: '選出戰角色的打勾', files: [['icons/tcg/check.svg', 100, 100]],
    size: '100×100', use: '選出戰角色時，選到的那張角色牌中間。', note: '' },
  { id: 'replace', group: 2, title: '替換的叉叉', files: [['icons/tcg/replace.svg', 156, 156]],
    size: '156×156', use: '初始手牌：點一下要替換的卡，卡片中間出現紅色叉叉（外面一圈箭頭）。', note: '' },
  { id: 'unmark', group: 2, title: '取消替換',
    files: [['icons/tcg/unmark-core.svg', 187, 187, '中間的三角形（不會轉）'], ['icons/tcg/unmark.svg', 187, 187, '外圍的箭頭（會轉一圈）']],
    size: '187×187（兩張疊在一起）',
    use: '初始手牌：再點一次已經標記的卡，叉叉換成中間的三角形，外圍的金色箭頭轉一下，一起消失。', note: '' },
  { id: 'ring', group: 2, title: '出戰角色的光環', files: [['icons/tcg/ring.svg', 130, 130]],
    size: '130×130', use: '按下「出戰角色」時，選到的角色牌中間轉一圈的金色光環。', note: '' },
  { id: 'legend', group: 2, title: '秘傳卡的寶石', files: [['icons/tcg/legend.svg', 54, 80]],
    size: '初始手牌 54×80、手牌 43×64、卡牌說明 26×39',
    use: '秘傳卡（另一側的霜月）左上角費用的下面，和卡牌說明裡費用的旁邊。', note: '' },

  // 三、按鈕與小圖示
  { id: 'card', group: 3, title: '對話選項的卡牌圖示', files: [['icons/card.svg', 40, 40]], size: '40×40',
    use: '和恰斯卡對話時，「開始「七聖召喚」的對局吧。」選項裡的圖示。',
    note: '這張放在 icons/ 資料夾，不是 icons/tcg/。' },
  { id: 'clock', group: 3, title: '牌局紀錄鈕的圖示', files: [['icons/tcg/clock.svg', 38, 38]], size: '38×38（在 52×52 的圓鈕裡）',
    use: '右上角的時鐘鈕，點了打開牌局紀錄。', note: '米白的圓底和金邊是 CSS 畫的（見六的「圓鈕」）。' },
  { id: 'gear', group: 3, title: '選單鈕的圖示', files: [['icons/tcg/gear.svg', 40, 40]], size: '40×40（在 64×64 的圓鈕裡）',
    use: '右上角的齒輪鈕，點了打開選單。', note: '' },
  { id: 'close', group: 3, title: '關閉鈕的圖示', files: [['icons/tcg/close.svg', 34, 34]], size: '34×34（在 52×52 的圓鈕裡）',
    use: '牌局紀錄右上角的關閉鈕。', note: '' },
  { id: 'turn-cards', group: 3, title: '回合開始的卡牌圖示', files: [['icons/tcg/turn-cards.svg', 76, 76]],
    size: '76×76', use: '回合開始時「我方先攻／回合 1」上方的兩張白色卡牌。', note: '' },
  { id: 'star4', group: 3, title: '四角星', files: [['icons/tcg/star4.svg', 32, 32]],
    size: '「我方先手」標籤 30×30、對局失敗的提示列 22×22、回合鈕下面 22×22、回合開始的金線上 18×18、「我方行動」橫條上 32×32',
    use: '好幾個地方共用的小星星。', note: '對局失敗的提示列、「我方行動」橫條上的星星，程式會把它轉成灰白色。' },
  { id: 'gem', group: 3, title: '名牌旁的水晶', files: [['icons/tcg/gem.svg', 56, 56]], size: '56×56',
    use: '牌桌左上、左下雙方名牌右邊的紫色水晶。', note: '' },
  { id: 'hourglass', group: 3, title: '回合鈕', files: [['icons/tcg/hourglass.svg', 110, 110]], size: '110×110',
    use: '左邊中間的沙漏鈕（宣布回合結束）。', note: '下面那顆金色小星星是四角星（star4.svg）。' },
  { id: 'deploy', group: 3, title: '出戰角色鈕的圖示', files: [['icons/tcg/deploy.svg', 64, 64]], size: '64×64（在 92×92 的橘色圓鈕裡）',
    use: '選出戰角色時，右下角橘色圓鈕裡的人形。', note: '橘色圓鈕和上面的「出戰角色」標籤是 CSS 畫的（見六）。' },
  { id: 'quit', group: 3, title: '叉叉（退出、取消）', files: [['icons/tcg/quit.svg', 26, 26]],
    size: '對局失敗的按鈕 26×26、確認框的「取消」22×22', use: '「退出挑戰」和確認框「取消」按鈕左邊的藍色叉叉。', note: '' },
  { id: 'retry', group: 3, title: '再次挑戰的箭頭', files: [['icons/tcg/retry.svg', 26, 26]], size: '26×26',
    use: '「再次挑戰」按鈕左邊的黃色迴轉箭頭。', note: '' },

  // 四、技能與標籤
  { id: 'skills', group: 4, title: '技能圖示',
    files: [['icons/tcg/sk-normal.svg', 60, 60, '普通攻擊'], ['icons/tcg/sk-skill.svg', 60, 60, '元素戰技'],
            ['icons/tcg/sk-burst.svg', 60, 60, '元素爆發'], ['icons/tcg/sk-passive.svg', 60, 60, '被動技能']],
    size: '右下角的技能鈕 60×60、角色詳情的技能列 40×40、被動技能橫幅右端的徽章 40×40',
    use: '右下角的三顆技能鈕、角色詳情的技能列、被動技能橫幅的徽章。',
    note: '影片裡每個角色的技能圖示都不一樣；我只畫了四種，依技能的種類共用。' },
  { id: 'tags', group: 4, title: '標籤圖示',
    files: [['icons/tcg/tag-weapon.svg', 26, 26, '武器'], ['icons/tcg/tag-faction.svg', 26, 26, '陣營'], ['icons/tcg/tag-card.svg', 26, 26, '行動牌的類別']],
    size: '26×26',
    use: '角色詳情名字下面那排（元素、武器、陣營），和卡牌說明名字下面那排（秘傳、元素共鳴…）。',
    note: '影片裡每種武器、每個陣營、每種類別的圖示都不一樣；我只各畫了一個通用的。元素用的是五的元素圖示。' },

  // 五、元素圖示
  { id: 'elements', group: 5, title: '元素圖示',
    files: [['icons/tcg/el-cryo.svg', 44, 44, '冰'], ['icons/tcg/el-hydro.svg', 44, 44, '水'], ['icons/tcg/el-pyro.svg', 44, 44, '火'],
            ['icons/tcg/el-electro.svg', 44, 44, '雷'], ['icons/tcg/el-anemo.svg', 44, 44, '風'], ['icons/tcg/el-geo.svg', 44, 44, '岩'],
            ['icons/tcg/el-dendro.svg', 44, 44, '草'], ['icons/tcg/el-omni.svg', 44, 44, '萬能']],
    size: 'VS 載入畫面 40×40、說明文字裡約 23×23',
    use: 'VS 載入畫面最下面那排、說明文字裡的元素字和小骰子、角色詳情的元素標籤。',
    note: '用在說明文字裡的小骰子上時，程式會把圖轉成白色（只留形狀），所以形狀比顏色重要。' },

  // 六、用 CSS 畫的
  { id: 'cost', group: 6, title: '費用徽章', size: '手牌上 46×51、技能鈕下面 33×37、卡牌說明裡 32×35、角色詳情的技能列裡 28×30',
    use: '卡片左上角、技能鈕下面、說明面板裡的費用。白色是任意元素、彩色是指定元素、灰色是同色、橘色八角形是充能。',
    note: '數字是另外疊上去的。' },
  { id: 'die-icon', group: 6, title: '說明文字裡的小骰子', size: '和字一樣高（約 23×24）',
    use: '說明文字裡的元素骰（例如【水元素骰】）。右邊骰子欄的骰子改成直接用骰面的圖（七）。', note: '中間的圖示是五的元素圖示（轉成白色）。' },
  { id: 'card-frame', group: 6, title: '卡片的框', size: '角色牌：場上 164×282、角色詳情 222×382；行動牌：手牌 164×282、初始手牌 204×351',
    use: '角色牌的金框（四角有飾角）、行動牌的米白框。',
    note: '中間的色塊是放卡圖的地方（卡圖你之後提供），這裡要重畫的是外框。' },
  { id: 'pill', group: 6, title: '膠囊鈕', size: '確定 344×74、退出挑戰／再次挑戰 424×76',
    use: '初始手牌、重擲骰子的「確定」，對局失敗的「退出挑戰」「再次挑戰」。', note: '左邊圓圈裡的叉叉、箭頭是 quit.svg、retry.svg。' },
  { id: 'round', group: 6, title: '圓鈕', size: '52×52（時鐘、眼睛、關閉）、64×64（齒輪）',
    use: '右上角的圓鈕：米白的底、外圈的金邊；選單開著時齒輪鈕會亮起來，左下多一顆金色小菱形。',
    note: '圓鈕裡的圖示是三的 clock.svg、gear.svg、close.svg。' },
  { id: 'first-tag', group: 6, title: '「我方先手」標籤', size: '約 150×38',
    use: '初始手牌、選出戰角色、重擲骰子時右上角的標籤。', note: '星星是 star4.svg。' },
  { id: 'plate', group: 6, title: '名牌（牌桌上）', size: '400×92（頭像 80×80）',
    use: '牌桌左上（對方）、左下（我方）的名牌：頭像的框、往右淡出的色帶。',
    note: '頭像現在是名字的第一個字（頭像圖你之後提供）；右邊的水晶是 gem.svg。' },
  { id: 'deck', group: 6, title: '牌堆', size: '196×172（左邊被畫面切掉一截）',
    use: '牌桌左邊雙方的牌堆。', note: '最上面那張是卡背（card-back.svg），疊在下面露出邊的兩張是 CSS 畫的。' },
  { id: 'counts', group: 6, title: '骰子數', size: '雙方的六角形 37×41、骰子欄上面的圓 46×46',
    use: '左邊雙方剩下的骰子數（對方藍灰、我方橘色），和右邊骰子欄最上面的數字。', note: '數字是另外疊上去的。' },
  { id: 'skill-btn', group: 6, title: '技能鈕', size: '圓盤 90×90（三顆一排 316×150）',
    use: '右下角的三顆技能鈕：古銅色的圓盤；輪到我方時變亮，充能不夠的元素爆發維持暗的。',
    note: '圓盤裡的圖示是四的技能圖示，下面的是費用徽章。' },
  { id: 'deploy-btn', group: 6, title: '出戰角色鈕', size: '160×160（標籤 160×50、圓鈕 92×92）',
    use: '選出戰角色時右下角的按鈕：上面米白的「出戰角色」標籤、下面橘色的圓鈕；按下去變亮黃色、標籤消失。',
    note: '人形圖示是 deploy.svg。' },
  { id: 'banner', group: 6, title: '被動技能橫幅', size: '我方 520×123、對方 557×123',
    use: '被動技能發動時，名牌旁邊的橫幅：頭像、技能名、「被動技能」、右端的技能徽章；出現時整條亮一下。',
    note: '頭像現在是名字的第一個字；徽章裡的圖示是 sk-passive.svg。' },
  { id: 'bars', group: 6, title: '階段橫條', size: '1720×46',
    use: '畫面中間的橫條：深色的（請選擇初始出戰角色、擲骰階段、行動階段）、淡金色的（我方行動，上面有一顆星）。', note: '' },
  { id: 'turn', group: 6, title: '回合開始', size: '整個畫面（中間的光約 840×240）',
    use: '回合開始：整個畫面變暗，「我方先攻」後面一團橘色的光，下面一條金線。', note: '上面的卡牌圖示是 turn-cards.svg。' },
  { id: 'tooltip', group: 6, title: '卡牌說明', size: '寬 352（高度看內容）',
    use: '滑鼠移到行動牌上時，左上角出現的說明面板。', note: '' },
  { id: 'detail', group: 6, title: '角色詳情和規則解釋', size: '技能面板寬 356、規則解釋寬 356（高度看內容）',
    use: '點角色牌時左邊的大卡和技能面板（技能列可以展開），點說明裡的底線字時旁邊的規則解釋。', note: '' },
  { id: 'menu', group: 6, title: '右上角的選單', size: '425×285（按鈕 383×48）', use: '點齒輪鈕打開的選單。', note: '' },
  { id: 'log', group: 6, title: '牌局紀錄', size: '615×1080（右邊一整條）', use: '點時鐘鈕打開的牌局紀錄。', note: '關閉鈕的圖示是 close.svg。' },
  { id: 'confirm', group: 6, title: '確認框', size: '906×579（按鈕 368×62）',
    use: '「放棄對局」確認框：米白的底、標題和文字、取消和確認兩顆按鈕。', note: '飾角、飾線和中間的紋章是 confirm-frame.svg。' },
  { id: 'defeat-text', group: 6, title: '對局失敗的字和提示列', size: '提示列 910×45',
    use: '對局失敗的標題、兩條提示、倒數的字。', note: '下方的浪花是 defeat-deco.svg，按鈕是膠囊鈕。' },
  { id: 'fx-flare', group: 6, title: '特效：被動技能的光', size: '光環 484×484、光團 396×396',
    use: '被動技能發動時，角色牌上一圈旋轉的金色光環和一團白金色的光。', note: '' },
  { id: 'fx-dice', group: 6, title: '特效：骰子炸開', size: '220×220',
    use: '重擲時，選到的骰子炸成一圈金色光環。', note: '四散的金色光點是程式畫的（沒有圖）。' },
  { id: 'fx-burst', group: 6, title: '特效：對局失敗的爆炸', size: '整個左半邊',
    use: '按下確認放棄後：我方名牌上先亮起一團橘光、往右拉出一道光，接著炸開，金色光芒往右上散開。',
    note: '灑滿左半邊的橘色光點是程式畫的（沒有圖）。' },
  { id: 'fx-streak', group: 6, title: '特效：掃過的金光', size: '380×1700（斜放）',
    use: '按下確認放棄後，從左下往右上掃過畫面的金光。', note: '' },
  { id: 'fx-beam', group: 6, title: '特效：光束', size: '40×300', use: '打出卡牌時，出戰狀態區落下的一道直光。', note: '' },
  { id: 'fx-click', group: 6, title: '特效：點擊的光圈', size: '96×96', use: '每次點擊時，滑鼠的位置出現一圈淡青色的光環。', note: '' },
  { id: 'fx-spot', group: 6, title: '特效：擲骰的聚光燈', size: '800×740', use: '擲骰時，牌桌中間打下來的白光。', note: '' },
  { id: 'fx-felt', group: 6, title: '特效：絨布邊緣的光', size: '1776×904', use: '輪到我方時，絨布的邊緣亮一圈。', note: '' },

  // 七、骰子
  { id: 'dice', group: 7, title: '骰子的六個面',
    files: [1, 2, 3, 4, 5, 6].map(n => [`images/dice/預設/${n}.svg`, 120, 120, `${n} 點`]),
    size: '擲骰時邊長 100、重擲骰子的格子裡 120、右上那一列 92、骰子欄 38',
    use: '正方體骰子的六個面（1～6 點）：擲骰、重擲骰子、右邊的骰子欄都用同一張。選起來要重擲的骰子外圍有金光（程式加的）。',
    note: '圖會被裁成圓角（四角各切掉邊長的 10%）；圖的上方就是那一面的上方（格子裡的骰子會照圖的方向轉正）。',
    replace: '放到 <code>images/dice/</code>，檔名 <code>1.png</code>～<code>6.png</code>（也可以是 jpg、webp、svg），重新整理網頁就會用；預設的圖不用刪。' },

  // 八、牌組畫面（參考影片是「原神 2026-10-25 01-00-10.mp4」）
  { id: 'dk-bg', group: 8, title: '牌組畫面的背景', files: [['icons/tcg/deck-bg.svg', 1920, 1080]],
    size: '1920×1080（整個畫面）', use: '牌組列表、編輯牌組的背景：模糊的桌面（卷軸、書、盒子、籌碼、羽毛筆）。',
    note: '整張圖最後會糊掉，只要顏色和大塊的明暗對就好；牌組列表時大部分被牌組擋住。' },
  { id: 'dk-editor', group: 8, title: '編輯牌組的框', files: [['icons/tcg/deck-editor.svg', 1920, 1080]],
    size: '1920×1080（最上面 0–103、最下面 985 以下透明）',
    use: '編輯牌組：左右的柱子、上下的邊、深藍的底、四角的角飾、左右的綠葉飾板、中間的分隔線和金色小飾件、下半部放卡牌的凹槽。',
    note: '頭像、卡牌、按鈕、字是另外疊上去的。' },
  { id: 'dk-box', group: 8, title: '牌組盒', files: [['icons/tcg/deck-box.svg', 400, 640]],
    size: '400×640（深藍底板 344×556、米色板子 283 寬）',
    use: '牌組列表的每一個牌組：深藍的底板、米色的板子（下緣盾牌形）、板子上的紋飾、下面放名稱的地方和綠色小菱形、左邊的扣環。',
    note: '三張角色牌、小卡背、牌桌小圖、名稱是另外疊上去的；滑鼠移上去或選到時外面一圈金邊是程式加的。' },
  { id: 'dk-mat', group: 8, title: '牌桌小圖的框', files: [['icons/tcg/deck-mat-frame.svg', 214, 136]],
    size: '107×68', use: '牌組盒右下的牌桌小圖：金棕色的框。', note: '框裡面是牌桌的圖（images/boards/，wiki 下載的）。' },
  { id: 'dk-badge', group: 8, title: '出戰中的標記', files: [['icons/tcg/deck-badge.svg', 67, 86]],
    size: '67×86', use: '出戰中的牌組：牌組盒左上角的盾牌和交叉雙劍。', note: '' },
  { id: 'dk-arrow', group: 8, title: '排序的箭頭', files: [['icons/tcg/deck-arrow.svg', 36, 57]],
    size: '36×57', use: '滑鼠停在牌組上一陣子、或長按排序時，牌組兩側的箭頭（右邊的是同一張左右翻轉）。', note: '' },
  { id: 'dk-icons', group: 8, title: '牌組畫面的小圖示',
    files: [['icons/tcg/deck-title.svg', 68, 88, '左上角'], ['icons/tcg/deck-new.svg', 80, 80, '新增牌組'],
            ['icons/tcg/deck-help.svg', 80, 80, '說明'], ['icons/tcg/deck-close-grey.svg', 80, 80, '確認框的關閉'], ['icons/tcg/deck-more.svg', 80, 80, '更多'],
            ['icons/tcg/deck-look.svg', 80, 80, '更改牌組外觀'], ['icons/tcg/deck-mouse.svg', 56, 84, '長按牌組排序'],
            ['icons/tcg/deck-gear.svg', 52, 52, '編輯牌組'], ['icons/tcg/deck-filter.svg', 52, 60, '篩選'],
            ['icons/tcg/deck-rename.svg', 44, 44, '改名'], ['icons/tcg/deck-hint-up.svg', 80, 56, '向上拖動'],
            ['icons/tcg/deck-slot-empty.svg', 110, 110, '沒有角色的頭像']],
    size: '圓鈕裡的圖示 48×48（關閉 64×64）、左上角 34×44、其他見各圖下面的說明',
    use: '左上角的卡片圖示、右上角圓鈕裡的圖示、長按排序前面的滑鼠、膠囊鈕前面的圖示、改名的鉛筆、拖動時的綠色箭頭、沒有角色的頭像。',
    note: '圓鈕的米白底和金邊、膠囊鈕是 CSS 畫的（見下面）。' },
  { id: 'dk-tabs', group: 8, title: '編輯牌組的分頁圖示',
    files: [['icons/tcg/tab-chars-on.svg', 76, 104, '角色牌（選到）'], ['icons/tcg/tab-chars-off.svg', 76, 104, '角色牌（沒選到）'],
            ['icons/tcg/tab-actions-on.svg', 76, 104, '行動牌（選到）'], ['icons/tcg/tab-actions-off.svg', 76, 104, '行動牌（沒選到）']],
    size: '38×52（右上角的張數前面 24×33）',
    use: '編輯牌組上方的兩個分頁；沒選到的那張也用在右上角的「角色牌 3/3」「行動牌 30/30」前面。', note: '' },
  { id: 'dk-round', group: 8, title: '牌組畫面的圓鈕', size: '48×48（關閉 64×64、更改牌組外觀 45×45）',
    use: '右上角的圓鈕：米白的底、外圈的金棕色邊。', note: '裡面的圖示是上面的小圖示。' },
  { id: 'dk-pills', group: 8, title: '牌組畫面的膠囊鈕', size: '編輯牌組／選擇 352×80、篩選 217×55、保存 305×58',
    use: '牌組列表下方的「編輯牌組」「選擇」，編輯牌組下方的「篩選」「保存」（左下角有 F 鍵）；按下去變淡黃色。',
    note: '形狀和對局的膠囊鈕一樣（六）；前面的圖示是上面的小圖示。' },
  { id: 'dk-deck', group: 8, title: '牌組盒疊好的樣子', size: '約 400×700',
    use: '牌組盒疊上三張角色牌、小卡背、牌桌小圖、名稱：平放、抬起（滑鼠移上去或選到，外面一圈金邊）、不能出戰（橫過去的深色帶）。',
    note: '卡圖是 art/ 的卡（卡框照 card-main）；這裡要重畫的是牌組盒上 CSS 加的部分：金邊、深色帶。' },
  { id: 'dk-slot', group: 8, title: '編輯牌組的頭像', size: '直徑 180（框 9px；左上的減號 43×43）',
    use: '編輯牌組上方的三個頭像：金棕色的框（金框以上的卡是亮金色）、左上角紅色的減號；空的位置是深色的圓和兩張卡的圖示。',
    note: '頭像是從卡圖裁出臉的那一塊（位置在 card-index.js）。' },
  { id: 'dk-picked', group: 8, title: '已選', size: '161×276',
    use: '編輯牌組下面那一排：已經在牌組裡的角色牌變暗，下面一條米色的「已選」。', note: '' },
  { id: 'dk-hint', group: 8, title: '向上拖動卡牌以加入牌組', size: '860×50',
    use: '拖動角色牌時畫面中間的提示：深色的長條、兩端的小星芒、上面的綠色箭頭。', note: '綠色箭頭是 deck-hint-up.svg。' },
  { id: 'dk-top', group: 8, title: '編輯牌組上方的分頁和張數', size: 'Q、E 鍵 34×28、分頁的圓 64×64、底線 96×4',
    use: '編輯牌組最上面：Q、E 鍵、選到的分頁的米白圓底和金色底線、行動牌有失效的牌時右上角的黃色驚嘆號、右上角的張數。', note: '' },
  { id: 'dk-acts', group: 8, title: '行動牌分頁', size: '上面的牌 107×183、下面的牌 161×276',
    use: '牌組裡的行動牌（右下角的張數、失效時橫過去的米色帶）、下面的行動牌（下方還能放幾張的小盾牌）、右上的「包含無法出戰的卡牌」。',
    note: '行動牌之後會從玩法裡拿掉，卡面是帶名字的色塊。' },
  { id: 'dk-confirm', group: 8, title: '牌組未達出戰要求', size: '906×579（和放棄對局的確認框一樣）',
    use: '編輯牌組按關閉或保存，而牌組不能出戰時出現的確認框：右上角的關閉、橘色的原因、放棄修改／保存修改。',
    note: '米白的底、按鈕和放棄對局的確認框共用（六的確認框），飾角是 confirm-frame.svg。' },
];

/* 牌組畫面的影片參考（[x, y, 寬, 高] 是 1920×1080 畫面上的座標，秒數是「原神 2026-10-25 01-00-10.mp4」的時間） */
const DECK_REFS = [
  ['dk-bg', 12.01, [0, 0, 1920, 1080], '牌組列表'],
  ['dk-editor', 34.59, [0, 0, 1920, 1080]],
  ['dk-box', 12.01, [990, 240, 400, 660]],
  ['card-back', 8.17, [1600, 300, 320, 520], '沒有角色的牌組'],
  ['card-back', 12.01, [1240, 590, 140, 200], '牌組盒右下的小卡背'],
  ['dk-mat', 12.01, [1160, 650, 140, 110]],
  ['dk-badge', 12.01, [1460, 240, 100, 110]],
  ['dk-arrow', 21.27, [0, 500, 60, 80]],
  ['dk-icons', 12.01, [40, 10, 240, 70], '左上角'],
  ['dk-icons', 12.01, [1640, 10, 240, 80], '牌組列表右上'],
  ['dk-icons', 34.59, [1720, 10, 160, 80], '編輯牌組右上'],
  ['dk-icons', 34.59, [1580, 180, 210, 50], '更改牌組外觀'],
  ['dk-icons', 12.01, [40, 990, 230, 60], '長按牌組排序'],
  ['dk-icons', 34.59, [130, 25, 160, 45], '改名'],
  ['dk-icons', 44.68, [1320, 270, 60, 60], '確認框的關閉'],
  ['dk-icons', 35.55, [610, 180, 190, 190], '沒有角色的頭像'],
  ['dk-icons', 38.02, [920, 395, 80, 50], '向上拖動'],
  ['dk-tabs', 34.59, [860, 10, 200, 90], '角色牌分頁'],
  ['dk-tabs', 41.9, [860, 10, 200, 90], '行動牌分頁'],
  ['dk-round', 12.01, [1640, 10, 240, 80], '牌組列表'],
  ['dk-round', 34.59, [1720, 10, 160, 80], '編輯牌組'],
  ['dk-pills', 12.01, [590, 965, 770, 110], '編輯牌組、選擇'],
  ['dk-pills', 33.32, [590, 965, 380, 110], '按下去'],
  ['dk-pills', 34.59, [30, 985, 250, 80], '篩選'],
  ['dk-pills', 34.59, [1550, 985, 340, 80], '保存'],
  ['dk-deck', 12.01, [520, 230, 400, 680], '平放'],
  ['dk-deck', 12.01, [1440, 190, 420, 720], '抬起（選到）'],
  ['dk-deck', 8.17, [1580, 230, 340, 680], '不能出戰'],
  ['dk-slot', 34.59, [600, 175, 720, 210]],
  ['dk-slot', 35.55, [600, 175, 720, 210], '空的位置'],
  ['dk-picked', 34.59, [1240, 545, 200, 320]],
  ['dk-hint', 38.02, [520, 395, 880, 90]],
  ['dk-top', 34.59, [800, 10, 920, 100], '角色牌分頁'],
  ['dk-top', 41.9, [800, 10, 320, 100], '行動牌分頁'],
  ['dk-acts', 41.31, [90, 130, 600, 270], '牌組裡的行動牌'],
  ['dk-acts', 41.31, [90, 540, 460, 360], '下面的行動牌'],
  ['dk-acts', 41.31, [1560, 130, 300, 50], '右上'],
  ['dk-confirm', 44.68, [480, 225, 960, 630]],
];

/* 影片參考：固定位置的（[x, y, 寬, 高] 是 1920×1080 畫面上的座標）；其他的在下面各個畫面量網頁上的位置 */
const FIXED_REFS = [
  ['board', 33.2, [0, 0, 1920, 1080], '收完手牌、角色牌還沒出現'],
  ['vs-bg', 9.5, [0, 0, 1920, 1080]],
  ['defeat-deco', 117.0, [0, 0, 1920, 1080]],
  ['card-back', 97.6, [234, 360, 222, 372], '生成的牌翻到背面'],
  ['elements', 9.5, [770, 975, 380, 70], 'VS 載入畫面最下面那排'],
  ['cost', 105.5, [630, 950, 660, 130], '手牌上的費用'],
  ['bars', 85.2, [100, 470, 1720, 110], '擲骰階段'],
  ['bars', 105.8, [100, 470, 1720, 110], '我方行動'],
  ['turn', 83.8, [520, 360, 880, 300]],
  ['fx-flare', 94.8, [710, 523, 500, 500], '哥倫比婭的被動技能'],
  ['fx-dice', 90.6, [952, 272, 240, 240]],
  ['fx-burst', 111.4, [0, 836, 700, 244], '爆炸前的橘光'],
  ['fx-burst', 111.6, [0, 216, 900, 864], '爆炸'],
  ['fx-streak', 111.0, [0, 0, 1100, 1080]],
  ['fx-beam', 102.6, [200, 390, 240, 360]],
  ['fx-click', 28.8, [880, 870, 180, 180], '按「確定」的時候'],
  ['fx-spot', 87.6, [540, 90, 820, 760]],
  ['fx-felt', 105.8, [0, 0, 1920, 1080]],
];

/* ------------------------------------------------------------
   Chrome（DevTools Protocol）
   ------------------------------------------------------------ */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 500);
let send;
let chrome;

async function launch() {
  chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1920,1080',
    '--allow-file-access-from-files', `--remote-debugging-port=${port}`,
    `--user-data-dir=${resolve(tmpdir(), 'tcg-redraw-' + port)}`, 'about:blank',
  ], { stdio: 'ignore' });
  let info;
  for (let i = 0; i < 50 && !info; i++) {
    await sleep(200);
    try { info = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {}
  }
  if (!info) throw new Error('連不上 Chrome');
  const ws = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  let id = 0;
  const waiting = new Map();
  send = (method, params = {}) => new Promise(r => { id += 1; waiting.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
  ws.addEventListener('message', ({ data }) => {
    const msg = JSON.parse(data);
    if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg.result || msg.error); waiting.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') console.log('網頁錯誤：', msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  });
  await send('Runtime.enable');
  await send('Page.enable');
}

async function js(expression) {
  const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (result.exceptionDetails) throw new Error(`執行失敗：${result.exceptionDetails.exception?.description || result.exceptionDetails.text}\n${expression.slice(0, 200)}`);
  return result.result?.value;
}

async function until(expression, timeout = 30000) {
  const limit = Date.now() + timeout;
  while (!(await js(`Boolean(${expression})`))) {
    if (Date.now() > limit) throw new Error(`等不到：${expression}`);
    await sleep(80);
  }
}

/* 開一個網頁：兩倍解析度、透明背景（截出來的 PNG 才有透明的地方） */
async function open(url) {
  await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 2, mobile: false });
  await send('Page.navigate', { url });
  // 等到真的換成新的網頁（不然會量到上一個畫面）
  await until(`decodeURI(location.href) === ${JSON.stringify(decodeURI(url))} && document.readyState === 'complete'`);
  await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
}

const clamp = ([x, y, w, h]) => {
  const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y));
  const x1 = Math.min(1920, Math.ceil(x + w)), y1 = Math.min(1080, Math.ceil(y + h));
  return [x0, y0, x1 - x0, y1 - y0];
};

async function shoot(box, format = 'png') {
  const [x, y, w, h] = box;
  const big = Math.max(w, h) > BIG;
  const { data } = await send('Page.captureScreenshot', {
    format, quality: format === 'jpeg' ? 90 : undefined, fromSurface: true,
    clip: { x, y, width: w, height: h, scale: big ? .5 : 1 },
  });
  return { data, w: big ? w : w * 2, h: big ? h : h * 2 };
}

/* ------------------------------------------------------------
   在 index.html 裡截圖：只留下要的東西，其他都藏起來（透明背景）
   ------------------------------------------------------------ */
const ISO_CSS = `
html.iso, html.iso body { background: transparent !important; }
html.iso .stage * { visibility: hidden !important; transition: none !important; }
html.iso .stage .iso-show, html.iso .stage .iso-show * { visibility: visible !important; }
#iso-box { position: absolute; left: 60px; top: 60px; z-index: 100; display: flex; flex-wrap: wrap; align-items: flex-start; gap: 28px; }
#iso-box > * { position: relative !important; left: auto !important; top: auto !important; right: auto !important; bottom: auto !important; margin: 0 !important; }`;

const HELPER = `(() => {
  if (!document.getElementById('iso-style')) {
    const style = document.createElement('style');
    style.id = 'iso-style';
    style.textContent = ${JSON.stringify(ISO_CSS)};
    document.head.append(style);
  }
  window.__iso = {
    box(style = '') {
      let b = document.getElementById('iso-box');
      if (!b) { b = document.createElement('div'); b.id = 'iso-box'; document.querySelector('.tcg').append(b); }
      b.replaceChildren();
      b.style.cssText = style;
      return b;
    },
    show(sels) {
      document.documentElement.classList.add('iso');
      document.querySelectorAll('.iso-show').forEach(e => e.classList.remove('iso-show'));
      for (const s of sels) document.querySelectorAll(s).forEach(e => e.classList.add('iso-show'));
    },
    off() {
      document.documentElement.classList.remove('iso');
      document.querySelectorAll('.iso-show').forEach(e => e.classList.remove('iso-show'));
    },
    rect(sels, pad = 0) {
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const s of sels) for (const e of document.querySelectorAll(s)) {
        const r = e.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom);
      }
      if (x0 === Infinity) return null;
      const base = document.querySelector('.stage').getBoundingClientRect();
      return [x0 - base.left - pad, y0 - base.top - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad];
    },
    around(sel, w, h, dy = 0) {
      const r = this.rect([sel]);
      if (!r) return null;
      return [r[0] + r[2] / 2 - w / 2, r[1] + r[3] / 2 - h / 2 + dy, w, h];
    },
    pause(el, ms) { for (const a of el.getAnimations({ subtree: true })) { a.pause(); a.currentTime = ms; } },
    tmp(cls, x, y, style = {}) {
      const n = document.createElement('div');
      n.className = cls + ' fx-tmp';
      n.style.left = x + 'px';
      n.style.top = y + 'px';
      Object.assign(n.style, style);
      document.querySelector('.tcg').append(n);
      return n;
    },
    clearTmp() { document.querySelectorAll('.fx-tmp').forEach(n => n.remove()); },
  };
  return 'ok';
})()`;

const R = {};                       // id → { renders: [{ data, w, h, caption }], refs: [{ t, box, caption }] }
const entry = id => (R[id] ??= { renders: [], refs: [] });

/* video 寫 'deck' 是牌組畫面的影片（reference/frames-deck/stage/ 的影格），不寫是對局的影片 */
function ref(id, t, box, caption = '', video = '') {
  if (!box) { console.log(`找不到參考位置：${id} ${caption}`); return; }
  entry(id).refs.push({ t, box: clamp(box), caption, video });
}

const rect = (sels, pad = 0) => js(`__iso.rect(${JSON.stringify(sels)}, ${pad})`);
const around = (sel, w, h, dy = 0) => js(`__iso.around(${JSON.stringify(sel)}, ${w}, ${h}, ${dy})`);

/* 截下 box 這塊，只留 show 裡的東西 */
async function grab(id, caption, box, show) {
  if (!box) { console.log(`找不到要截的東西：${id} ${caption}`); return; }
  await js(`__iso.show(${JSON.stringify(show)})`);
  await sleep(150);
  const shot = await shoot(clamp(box));
  await js('__iso.off()');
  entry(id).renders.push({ ...shot, caption });
}

/* 截下 sel 這個東西（pad 是四周多留的空間） */
async function grabSel(id, caption, sel, pad = 6, show = [sel]) {
  await grab(id, caption, await rect([sel], pad), show);
}

/* 在 #iso-box 裡做一個樣本再截下來：code 是做樣本的程式（box 是 #iso-box） */
async function grabSample(id, caption, code, boxStyle = '', pad = 8) {
  await js(`(() => { const box = __iso.box(${JSON.stringify(boxStyle)}); ${code}; return 'ok'; })()`);
  await sleep(250);
  await grab(id, caption, await rect(['#iso-box'], pad), ['#iso-box']);
  await js(`__iso.box()`);
}

/* ------------------------------------------------------------
   各個畫面：量影片參考的位置、截下用 CSS 畫的部分
   ------------------------------------------------------------ */
const page = phase => fileUrl(join(ROOT, 'index.html')) + (phase ? `?phase=${phase}` : '');

async function openGame(phase, ready, settle = 600) {
  await open(page(phase));
  await until(`typeof S !== 'undefined' && document.querySelector('.tcg')`);
  if (ready) await until(ready, 40000);
  await sleep(settle);
  await js(HELPER);
}

async function dialogScreen() {
  await openGame('', `document.querySelector('.option') && !document.querySelector('.options').classList.contains('options--locked')`);
  ref('card', 1.0, await rect(['.option[data-index="0"] .option__icon'], 10));
}

async function vsScreen() {
  await openGame('vs', `S.phase === 'vs'`, 900);
  ref('plate-own', 9.5, await rect(['.vs__plate--own'], 10));
  ref('plate-opp', 9.5, await rect(['.vs__plate--opp'], 10));
}

async function mulliganScreen() {
  await openGame('mulligan', `S.phase === 'mulligan' && document.querySelectorAll('.mulligan__cards .card').length === 5 && !document.querySelector('.mulligan').classList.contains('is-dealing')`);
  ref('legend', 13.4, await rect(['.mulligan__cards .card[data-slot="0"] .card__legend'], 14));
  ref('star4', 13.4, await rect(['.first-tag img'], 10));
  await grabSel('first-tag', '', '.first-tag', 6);
  ref('first-tag', 13.4, await rect(['.first-tag'], 6));
  await grabSel('pill', '確定', '.mulligan .pill', 6);
  ref('pill', 13.4, await rect(['.mulligan .pill'], 6), '確定');
  ref('card-frame', 13.4, await rect(['.mulligan__cards .card[data-slot="2"]'], 16), '初始手牌的行動牌');
  await js(`document.querySelector('.mulligan__cards .card[data-slot="1"]').click()`);
  await sleep(400);
  ref('replace', 19.0, await rect(['.mulligan__cards .card[data-slot="1"] .card__mark'], 8));
  ref('unmark', 19.6, await around('.mulligan__cards .card[data-slot="1"]', 210, 210));
}

async function pickScreen() {
  await openGame('pick', `S.phase === 'pick'`, 2000);
  await grabSel('deploy-btn', '平常', '.deploy-btn', 10);
  ref('deploy-btn', 78.0, await rect(['.deploy-btn'], 10), '平常');
  ref('deploy', 78.0, await rect(['.deploy-btn__disc'], 10));
  await js(`document.querySelector('.deploy-btn').classList.add('is-pressed')`);
  await sleep(300);
  await grabSel('deploy-btn', '按下去', '.deploy-btn', 10);
  ref('deploy-btn', 82.6, await rect(['.deploy-btn'], 10), '按下去');
  await js(`document.querySelector('.deploy-btn').classList.remove('is-pressed')`);

  await js(`document.querySelector('.field--own .card:nth-child(2)').click()`);
  await sleep(500);
  ref('check', 36.5, await rect(['.field--own .card:nth-child(2) .card__mark'], 12));
  ref('ring', 82.8, await around('.field--own .card:nth-child(3)', 230, 250, -20));

  await js(`(() => { openDetail('furina'); document.querySelectorAll('.char-sheet .skill-row')[3].classList.add('is-open'); showRules(3); return 'ok'; })()`);
  await sleep(500);
  const detail = ['.char-detail > .card', '.char-sheet', '.rule-sheet'];
  await grab('detail', '', await rect(detail, 6), ['.char-detail']);
  ref('detail', 46.0, await rect(detail, 6));
  ref('tags', 46.0, await rect(['.char-sheet .sheet__icons'], 8), '角色詳情');
  ref('skills', 46.0, await rect(['.char-sheet .skill-row__icon'], 8), '角色詳情的技能列');
  await js(`closeDetail()`);
}

async function rerollScreen() {
  await openGame('reroll', `document.querySelector('.reroll').dataset.step === 'choose'`, 700);
  const dice = ['.reroll__dice .die3d'];
  ref('dice', 88.4, await rect(dice, 24), '重擲骰子（影片是八面體）');
  ref('dice', 90.0, await rect(dice, 24), '選起來要重擲');
}

async function actionScreen() {
  await openGame('action', `document.querySelector('.tcg').classList.contains('is-my-turn')`, 1500);

  // 二、三、四、五的影片參考
  ref('hp', 105.5, await rect(['.field--own .card:nth-child(1) .card__hp'], 10));
  ref('energy', 105.5, await rect(['.field--own .card:nth-child(1) .card__energy'], 10));
  ref('clock', 105.5, await rect(['[data-act="log"]'], 6));
  ref('gear', 105.5, await rect(['[data-act="menu"]'], 6));
  ref('gem', 105.5, await rect(['.plate--own .plate__gem'], 8));
  ref('hourglass', 105.5, await rect(['.turn-btn'], 16));
  ref('elements', 105.5, await rect(['.dice-rail__list'], 6), '骰子欄');
  ref('skills', 107.0, await rect(['.skills'], 8), '技能鈕（菈烏瑪）');

  // 費用徽章、小骰子
  await grabSample('cost', '由左到右：任意元素、水、草、風、同色、充能',
    `for (const [el, n, plain] of [['same', 3, true], ['hydro', 1], ['dendro', 1], ['anemo', 3], ['same', 2], ['energy', 2]]) {
       const b = costBadge([el, n]); if (plain) b.className = 'cost'; box.append(b); }`,
    'font-size: 16px; gap: 14px; align-items: center;');
  ref('cost', 107.0, await rect(['.skills'], 8), '技能鈕下面的費用');
  await grabSample('die-icon', '冰、水、火、雷、風、岩、草、萬能',
    `for (const el of ['cryo', 'hydro', 'pyro', 'electro', 'anemo', 'geo', 'dendro', 'omni']) {
       const die = make('span', 'die-icon'); die.dataset.element = el; die.append(elementIcon(el)); box.append(die); }`,
    'gap: 8px; list-style: none; padding: 0;');

  // 卡片的框（順序和影片參考一樣：行動牌、角色牌）
  await grabSample('card-frame', '行動牌', `box.append(actionCard('soothing-water', { width: 164 }))`, '', 20);
  await grabSel('card-frame', '角色牌', '.field--own .card:nth-child(1)', 20);
  ref('card-frame', 105.5, await rect(['.field--own .card:nth-child(1)'], 20), '場上的角色牌');

  // 圓鈕、選單
  const rounds = ['[data-act="log"]', '[data-act="menu"]'];
  await grab('round', '平常（牌局紀錄、選單）', await rect(rounds, 8), rounds);
  ref('round', 105.5, await rect(rounds, 8), '平常');
  await js(`toggleMenu(true)`);
  await sleep(450);
  await grabSel('round', '選單開著時的齒輪鈕', '[data-act="menu"]', 26);
  ref('round', 108.0, await rect(['[data-act="menu"]'], 26), '選單開著');
  await grabSel('menu', '', '.tcg-menu', 6);
  ref('menu', 108.0, await rect(['.tcg-menu'], 6));
  await js(`toggleMenu(false)`);
  await sleep(350);

  // 名牌、牌堆、骰子數、技能鈕
  await grabSel('plate', '我方', '.plate--own', 8);
  await grabSel('plate', '對方', '.plate--opp', 8);
  ref('plate', 105.5, await rect(['.plate--own'], 8), '我方');
  ref('plate', 105.5, await rect(['.plate--opp'], 8), '對方');
  await grabSel('deck', '', '.deck--own', 8);
  ref('deck', 105.5, await rect(['.deck--own'], 8));
  await grabSample('counts', '對方、我方、骰子欄上面',
    `for (const s of ['.dice-count--opp', '.dice-count--own', '.dice-rail__count']) {
       const c = document.querySelector(s).cloneNode(true); c.classList.remove('part', 'is-off'); box.append(c); }`,
    'gap: 24px; align-items: center;');
  ref('counts', 105.5, await rect(['.dice-count--opp', '.dice-count--own'], 10), '左邊的骰子數');
  ref('counts', 105.5, await rect(['.dice-rail__count'], 10), '骰子欄上面的數字');
  await grabSel('skill-btn', '輪到我方（亮）', '.skills', 10);
  ref('skill-btn', 107.0, await rect(['.skills'], 10), '輪到我方');
  await js(`document.querySelector('.tcg').classList.remove('is-my-turn')`);
  await sleep(400);
  await grabSel('skill-btn', '還沒輪到我方（暗）', '.skills', 10);
  ref('skill-btn', 105.5, await rect(['.skills'], 10), '還沒輪到我方');
  await js(`document.querySelector('.tcg').classList.add('is-my-turn')`);

  // 被動技能橫幅
  // 停在出現後 0.65 秒：亮光已經過了、右端的徽章還在（徽章 0.8 秒時就會消失）
  const banner = async (side, id, skill) => {
    await js(`(() => { showBanner('${side}', '${id}', '${skill}'); clearTimeout(bannerTimers.${side});
      __iso.pause(document.querySelector('.skill-banner--${side}'), 650); return 'ok'; })()`);
    await sleep(200);
  };
  await banner('own', 'columbina', '月兆祝賜・借汝月光');
  await grabSel('banner', '我方', '.skill-banner--own', 26);
  ref('banner', 94.8, await rect(['.skill-banner--own'], 26), '我方');
  ref('skills', 94.8, await rect(['.skill-banner--own .skill-banner__badge'], 8), '被動技能橫幅的徽章');
  await banner('opp', 'chasca', '追影彈');
  await grabSel('banner', '對方', '.skill-banner--opp', 26);
  ref('banner', 97.6, await rect(['.skill-banner--opp'], 26), '對方');
  await js(`document.querySelectorAll('.skill-banner').forEach(b => b.classList.remove('is-on'))`);
  await sleep(300);

  // 階段橫條
  await grabSample('bars', '深色、淡金色',
    `for (const [text, light] of [['擲骰階段', false], ['我方行動', true]]) {
       const bar = document.querySelector('.phase-bar').cloneNode();
       bar.textContent = text; bar.classList.remove('is-on'); bar.classList.toggle('phase-bar--light', light);
       bar.style.cssText = 'opacity: 1; animation: none;'; box.append(bar); }`,
    'flex-direction: column; gap: 70px; padding-top: 50px;', 0);

  // 回合開始
  await js(`(() => { const b = document.querySelector('.turn-banner'); b.querySelector('.turn-banner__title').textContent = '我方先攻';
    b.querySelector('.turn-banner__sub').textContent = '回合 1'; b.classList.remove('is-on'); void b.offsetWidth;
    showPart('turnBanner', true); b.classList.add('is-on'); return 'ok'; })()`);
  await sleep(900);
  ref('turn-cards', 83.8, await rect(['.turn-banner__icon'], 14));
  await grab('turn', '', [520, 360, 880, 300], ['.turn-banner']);
  await js(`showPart('turnBanner', false); document.querySelector('.turn-banner').classList.remove('is-on')`);
  await sleep(350);

  // 說明面板、牌局紀錄、確認框
  for (const [id, t] of [['soothing-water', 15.8], ['another-moon', 18.4]]) {
    await js(`showTip('${id}')`);
    await sleep(300);
    const name = await js(`TCG.cards['${id}'].name`);
    await grabSel('tooltip', name, '.card-tip', 4);
    ref('tooltip', t, await rect(['.card-tip'], 4), name);
    if (t === 15.8) ref('tags', t, await rect(['.card-tip .sheet__icons'], 8), '卡牌說明');
    await js(`hideTip()`);
  }
  await js(`openLog()`);
  await sleep(450);
  await grabSel('log', '', '.game-log', 0);
  ref('log', 80.2, await rect(['.game-log'], 0));
  ref('close', 80.2, await rect(['.game-log__close'], 8));
  await js(`closeLog()`);
  await sleep(350);
  await js(`showPart('confirm', true)`);
  await sleep(450);
  await grabSel('confirm', '', '.confirm__box', 26);
  ref('confirm', 109.5, await rect(['.confirm__box'], 26));
  ref('confirm-frame', 109.5, await rect(['.confirm__frame'], 6));
  await js(`showPart('confirm', false)`);
  await sleep(350);

  // 特效：做出來之後停在最亮的那一刻再截
  const fx = async (id, caption, code, box) => {
    await js(`(() => { ${code}; return 'ok'; })()`);
    await sleep(200);
    await grab(id, caption, box, ['.fx-tmp']);
    await js(`__iso.clearTmp()`);
  };
  // 光環和光團分開截（疊在一起的話光團會把光環蓋住）
  await fx('fx-flare', '金色光環', `__iso.pause(__iso.tmp('swirl', 960, 540, { scale: 2.2 }), 250)`, [710, 290, 500, 500]);
  await fx('fx-flare', '光團', `__iso.pause(__iso.tmp('flash', 960, 540, { scale: 1.1 }), 200)`, [710, 290, 500, 500]);
  await fx('fx-dice', '金色光環', `__iso.pause(__iso.tmp('swirl', 960, 540), 250)`, [850, 430, 220, 220]);
  await fx('fx-dice', '光團', `__iso.pause(__iso.tmp('flash', 960, 540, { scale: .55 }), 200)`, [850, 430, 220, 220]);
  await fx('fx-burst', '爆炸前的橘光', `__iso.pause(__iso.tmp('flash flash--ember', 93, 1016), 200)`, [0, 836, 700, 244]);
  await fx('fx-burst', '爆炸', `__iso.pause(__iso.tmp('rays', 93, 1016), 160); __iso.pause(__iso.tmp('flash flash--core', 93, 1016), 225)`,
    [0, 216, 900, 864]);
  await fx('fx-streak', '', `__iso.pause(__iso.tmp('streak', -360, -260), 180)`, [0, 0, 1100, 1080]);   // 位置和 css/tcg/fx.css 的 .streak 一樣
  await fx('fx-beam', '', `__iso.pause(__iso.tmp('beam', 320, 670), 210)`, [250, 390, 140, 360]);
  await fx('fx-click', '', `__iso.pause(__iso.tmp('click-ring', 960, 540), 100)`, [890, 470, 140, 140]);

  await js(`showPart('diceStage', true); document.querySelector('.dice-stage').classList.add('is-lit')`);
  await sleep(500);
  await grab('fx-spot', '', [540, 90, 820, 760], ['.dice-stage']);
  await js(`document.querySelector('.dice-stage').classList.remove('is-lit'); showPart('diceStage', false)`);
  await js(`(() => { const g = document.querySelector('.board__glow'); g.classList.add('is-on'); __iso.pause(g, 225); return 'ok'; })()`);
  await sleep(200);
  await grab('fx-felt', '', [0, 0, 1920, 1080], ['.board__glow']);
  await js(`document.querySelector('.board__glow').classList.remove('is-on')`);
}

async function defeatScreen() {
  await openGame('defeat', `document.querySelector('.defeat').classList.contains('is-full')`, 800);
  ref('quit', 117.0, await rect(['.pill--quit .pill__icon'], 6));
  ref('retry', 117.0, await rect(['.pill--retry .pill__icon'], 6));
  const pills = ['.defeat .pill--quit', '.defeat .pill--retry'];
  await grab('pill', '退出挑戰／再次挑戰', await rect(pills, 6), pills);
  ref('pill', 117.0, await rect(pills, 6), '退出挑戰／再次挑戰');
  const text = ['.defeat__title', '.defeat__tips', '.defeat__count'];
  await grab('defeat-text', '', await rect(text, 10), text);
  ref('defeat-text', 117.0, await rect(text, 10));
}

/* 牌組列表、編輯牌組（js/tcg/decks.js；網址 ?decks=list、?decks=edit&deck=第幾組） */
async function decksScreen() {
  const deckPage = query => fileUrl(join(ROOT, 'index.html')) + query;
  const ready = screen => `typeof DK !== 'undefined' && document.querySelector('${screen}').classList.contains('is-on') && !DK.busy`;
  await open(deckPage('?decks=list'));
  await until(ready('.deck-list'), 40000);
  await sleep(1500);                                 // 等卡圖載入
  await js(HELPER);
  const rounds = ['.deck-list .deck-round'];
  await grab('dk-round', '牌組列表右上', await rect(rounds, 8), rounds);
  const pills = ['.deck-list .pill'];
  await grab('dk-pills', '編輯牌組、選擇', await rect(pills, 6), pills);
  // 牌組盒本身是 0×0 的定位點，範圍用裡面的東西量
  for (const [i, caption] of [[1, '平放'], [3, '抬起（選到）'], [4, '不能出戰']]) {
    await grab('dk-deck', caption, await rect([`.dbox[data-index="${i}"] > *`], 10), [`.dbox[data-index="${i}"]`]);
  }

  await open(deckPage('?decks=edit&deck=0'));
  await until(ready('.deck-edit'), 40000);
  await sleep(1500);
  await js(HELPER);
  const editRounds = ['.deck-edit .deck-round--more', '.deck-edit .deck-round--close'];
  await grab('dk-round', '編輯牌組右上', await rect(editRounds, 8), editRounds);
  await grabSel('dk-round', '更改牌組外觀', '.deck-round--look', 8);
  await grabSel('dk-pills', '篩選', '.pill--filter', 6);
  await grabSel('dk-pills', '保存', '.pill--save', 8);
  await grab('dk-slot', '', await rect(['.deck-slot'], 10), ['.deck-slot']);
  await grab('dk-picked', '', await rect(['.deck-pool__card.is-picked'], 4), ['.deck-pool__card.is-picked']);
  const top = ['.deck-key', '.deck-tab', '.deck-tabs__line', '.deck-count'];
  await grab('dk-top', '角色牌分頁', await rect(top, 8), top);
  await js(`document.querySelector('.deck-hint').classList.add('is-on')`);
  await sleep(300);
  await grabSel('dk-hint', '', '.deck-hint', 8);
  await js(`document.querySelector('.deck-hint').classList.remove('is-on')`);
  // 拿掉流浪者：他的天賦牌失效，行動牌分頁右上角出現驚嘆號
  await js(`removeDeckCharacter(0)`);
  await sleep(400);
  await grab('dk-slot', '空的位置', await rect(['.deck-slot'], 10), ['.deck-slot']);
  await js(`setDeckTab('actions')`);
  await sleep(800);
  await grab('dk-top', '行動牌分頁（有失效的牌）', await rect(top, 8), top);
  await grab('dk-acts', '牌組裡的行動牌', await rect(['.deck-acts .card'], 12), ['.deck-acts .card']);
  const lower = ['.deck-pool__card:nth-child(-n+3)'];
  await grab('dk-acts', '下面的行動牌', await rect(lower, 30), lower);
  await grabSel('dk-acts', '右上', '.deck-warn', 6);
  await js(`setDeckTab('chars')`);
  await sleep(300);
  await js(`askDeckSave()`);
  await sleep(500);
  await grabSel('dk-confirm', '', '.deck-confirm .confirm__box', 26);
  await js(`hideDeckDialog()`);
}

/* ------------------------------------------------------------
   圖檔的預覽、影片的截圖（用一個空白網頁畫）
   ------------------------------------------------------------ */
async function openBlank() {
  const file = join(tmpdir(), `tcg-redraw-${port}.html`);
  writeFileSync(file, '<!DOCTYPE html><html><body style="margin:0;background:transparent"><div id="r"></div></body></html>');
  await open(fileUrl(file));
}

async function renderSvg(path, w, h) {
  const url = fileUrl(join(ROOT, path));
  await js(`(async () => { const d = document.getElementById('r'); d.style.cssText = 'position:absolute;left:0;top:0';
    d.innerHTML = '<img id="i" style="display:block;width:${w}px;height:${h}px">';
    const i = document.getElementById('i'); i.src = ${JSON.stringify(url)}; await i.decode(); return 'ok'; })()`);
  await sleep(100);
  return shoot([0, 0, w, h]);
}

/* 影片的一塊：對局的影片裡遊戲畫面在 (96,54)–(1824,1026)，舞台座標 = (影片座標 − (96,54)) ÷ 0.9；
   牌組畫面的影格已經是舞台大小 */
async function renderRef({ t, box, video }) {
  const [x, y, w, h] = box;
  const url = fileUrl(video === 'deck' ? deckFrameFile(t) : frameFile(t));
  const place = video === 'deck' ? `${-x}px ${-y}px / 1920px 1080px` : `${-(x + 96 / .9)}px ${-(y + 60)}px / ${1920 / .9}px ${1080 / .9}px`;
  await js(`(async () => { const d = document.getElementById('r'); d.replaceChildren();
    d.style.cssText = 'position:absolute;left:0;top:0;width:${w}px;height:${h}px;background:url("${url}") ${place} no-repeat';
    const i = new Image(); i.src = ${JSON.stringify(url)}; await i.decode(); return 'ok'; })()`);
  await sleep(100);
  return shoot([0, 0, w, h], 'jpeg');
}

/* ------------------------------------------------------------
   清單
   ------------------------------------------------------------ */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const safe = s => s.replace(/[\\/:*?"<>|]/g, '_');
const view = (w, h) => Math.min(w, w / h > 3 ? 1000 : 520);

function figure(src, w, h, caption, checker) {
  return `<figure><a href="${esc(src)}"><img src="${esc(src)}" width="${view(w, h)}" alt=""${checker ? ' class="checker"' : ''}></a>${caption ? `<figcaption>${esc(caption)}</figcaption>` : ''}</figure>`;
}

function buildHtml(sections) {
  return `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>七聖召喚：要重畫的美術</title>
<style>
  body { margin: 0; background: #f4f1ea; color: #2c2f36; font: 16px/1.65 "Microsoft JhengHei", "PingFang TC", "Noto Sans TC", sans-serif; }
  main { max-width: 1100px; margin: 0 auto; padding: 32px 16px 80px; }
  h1 { margin: 0 0 6px; font-size: 30px; }
  h2 { margin: 52px 0 10px; padding-bottom: 6px; border-bottom: 2px solid #d8cfbd; font-size: 23px; }
  .lead { margin: 0 0 18px; color: #555; }
  .howto { padding: 4px 20px; border-radius: 10px; background: #fff; border: 1px solid #e2dccf; }
  .howto li { margin: 6px 0; }
  .toc { columns: 2 260px; margin: 12px 0 0; padding-left: 20px; }
  .item { margin: 16px 0; padding: 16px 18px; border-radius: 10px; background: #fff; border: 1px solid #e2dccf; }
  .item h3 { margin: 0 0 12px; font-size: 19px; }
  .item h3 .num { margin-right: 10px; color: #a08a66; }
  .item h3 small { margin-left: 10px; font-size: 13px; font-weight: normal; color: #888; }
  .shots { display: flex; flex-wrap: wrap; gap: 22px 36px; }
  .label { margin-bottom: 6px; font-size: 13px; color: #a08a66; }
  .row { display: flex; flex-wrap: wrap; gap: 14px; align-items: flex-start; }
  figure { margin: 0; }
  figure img { display: block; max-width: 100%; height: auto; border-radius: 4px; }
  .checker { background: repeating-conic-gradient(#8d9299 0 25%, #7d828a 0 50%) 0 0 / 16px 16px; }
  figcaption { margin-top: 4px; font-size: 13px; color: #777; }
  dl { display: grid; grid-template-columns: 7em 1fr; gap: 4px 12px; margin: 14px 0 0; }
  dt { color: #888; }
  dd { margin: 0; }
  code { padding: 0 4px; border-radius: 4px; background: #f1ede4; font-size: 14px; }
  .none { font-size: 14px; color: #999; }
</style>
</head>
<body>
<main>
<h1>七聖召喚：要重畫的美術</h1>
<p class="lead">為了還原七聖召喚的對局，我畫的所有圖都在這個資料夾裡。每一樣都附上「我畫的」和「影片裡的樣子」，可以對照著重畫。</p>
<section class="howto">
  <ul>
    <li><b>一～五是圖檔</b>：每個資料夾裡有 SVG 原檔和 PNG。畫好之後存成同樣的檔名、放回 <code>icons/tcg/</code>（覆蓋原本的檔案），重新整理網頁就會換成你畫的。畫成 PNG 的話跟我說一聲，我把程式改成讀 PNG。</li>
    <li><b>六是用 CSS 畫的</b>：沒有圖檔可以直接換。畫好之後跟我說要換哪一個，我把那個部分改成用你的圖。</li>
    <li><b>大小</b>：「我畫的」PNG 是畫面上大小的兩倍（很大的圖是一倍）；SVG 是向量圖，可以輸出成任何大小。說明裡的大小都是 1920×1080 畫面上的 px。建議保留透明背景。</li>
    <li><b>影片裡的樣子</b>：參考影片同一個地方的截圖，放大過，會有點糊；說明裡的秒數是影片的時間（一～七是對局的影片，八是牌組畫面的影片「原神 2026-10-25 01-00-10.mp4」）。</li>
    <li><b>不在這裡的</b>：卡圖在 <code>art/</code>（照 card-main 的作法，見 <code>cards.js</code>）、頭像放 <code>images/avatars/</code>（資料夾裡有檔名的說明）。牌桌上飄的小光點、爆炸和骰子炸開時四散的光點是程式畫的，沒有圖。</li>
    <li>這個資料夾是程式產生的，重新產生時同名的檔案會被蓋掉；你畫的圖請存在別的地方。</li>
  </ul>
  <ol class="toc">${sections.map(s => `<li><a href="#g${s.group}">${esc(s.title.replace(/^.、/, ''))}</a>（${s.items.length}）</li>`).join('')}</ol>
</section>
${sections.map(s => `
<h2 id="g${s.group}">${esc(s.title)}</h2>
${s.items.map(item => `
<article class="item" id="${item.id}">
  <h3><span class="num">${item.label}</span>${esc(item.title)}${item.fileNames ? `<small>${esc(item.fileNames)}</small>` : ''}</h3>
  <div class="shots">
    <div><div class="label">我畫的</div><div class="row">${item.renders.map(r => figure(r.src, r.w, r.h, r.caption, true)).join('')}</div></div>
    <div><div class="label">影片裡的樣子</div><div class="row">${item.refs.length ? item.refs.map(r => figure(r.src, r.w, r.h, r.caption, false)).join('') : '<p class="none">影片裡沒有出現</p>'}</div></div>
  </div>
  <dl>
    <dt>畫面上的大小</dt><dd>${esc(item.size)}</dd>
    <dt>用在哪裡</dt><dd>${esc(item.use)}</dd>
    <dt>換掉的方法</dt><dd>${item.replace}</dd>
    ${item.note ? `<dt>備註</dt><dd>${esc(item.note)}</dd>` : ''}
  </dl>
</article>`).join('')}`).join('')}
</main>
</body>
</html>
`;
}

/* ------------------------------------------------------------
   開始
   ------------------------------------------------------------ */
for (const [id, t, box, caption] of FIXED_REFS) ref(id, t, box, caption);
for (const [id, t, box, caption] of DECK_REFS) ref(id, t, box, caption, 'deck');

try {
  await launch();
  for (const screen of [dialogScreen, vsScreen, mulliganScreen, pickScreen, rerollScreen, actionScreen, defeatScreen, decksScreen]) {
    console.log('截圖：', screen.name);
    await screen();
  }

  /* 缺的影片影格先補擷取 */
  const times = [...new Set(Object.values(R).flatMap(r => r.refs.filter(x => !x.video).map(x => x.t)))];
  const missing = times.filter(t => !existsSync(frameFile(t)));
  if (missing.length) {
    console.log('從影片補擷取影格：', missing.join(', '));
    spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(ROOT, 'reference', 'grab-frames.ps1'),
      '-video', VIDEO, '-outDir', HI, '-times', missing.map(t => t.toFixed(1)).join(','), '-w', '1920', '-h', '1080'], { stdio: 'inherit' });
  }
  const deckTimes = [...new Set(Object.values(R).flatMap(r => r.refs.filter(x => x.video === 'deck').map(x => x.t)))];
  const deckMissing = deckTimes.filter(t => !existsSync(deckFrameFile(t)));
  if (deckMissing.length) {
    console.log('從牌組畫面的影片補擷取影格：', deckMissing.join(', '));
    spawnSync(PYTHON, [join(ROOT, 'reference', 'deck-crop.py'), 'stage', ...deckMissing.map(t => t.toFixed(2))], { stdio: 'inherit' });
  }

  await openBlank();
  const sections = [];
  for (const [g, group] of Object.entries(GROUPS)) {
    const dir = join(OUT_DIR, group.dir);
    mkdirSync(dir, { recursive: true });
    const items = ITEMS.filter(item => item.group === Number(g));
    const section = { group: g, title: group.title, items: [] };
    for (const [n, item] of items.entries()) {
      const res = R[item.id] ?? { renders: [], refs: [] };
      const out = { ...item, label: `${g}-${n + 1}`, renders: [], refs: [] };
      let prefix;
      if (item.files) {
        prefix = item.files.length === 1 ? basename(item.files[0][0], '.svg') : item.title;
        for (const [path, w, h, caption] of item.files) {
          const base = basename(path, '.svg');
          copy(join(ROOT, path), join(dir, `${base}.svg`));
          const shot = await renderSvg(path, w, h);
          save(join(dir, `${base}.png`), Buffer.from(shot.data, 'base64'));
          out.renders.push({ src: `${group.dir}/${base}.png`, w: shot.w, h: shot.h, caption: caption ?? '' });
        }
        out.fileNames = item.files.map(f => basename(f[0])).join('、');
        out.replace = item.replace ?? item.files.map(f => `存成 <code>${esc(f[0])}</code>`).join('<br>') + '（覆蓋原本的檔案）';
      } else {
        prefix = safe(`${String(n + 1).padStart(2, '0')}-${item.title}`);
        res.renders.forEach((r, i) => {
          const name = `${prefix}${res.renders.length > 1 ? `-${i + 1}` : ''}.png`;
          save(join(dir, name), Buffer.from(r.data, 'base64'));
          out.renders.push({ src: `${group.dir}/${name}`, w: r.w, h: r.h, caption: r.caption });
        });
        out.replace = '沒有圖檔；畫好之後跟我說，我把這個部分改成用你的圖。';
      }
      for (const [i, r] of res.refs.entries()) {
        const name = safe(`${prefix}-影片${res.refs.length > 1 ? `-${i + 1}` : ''}.jpg`);
        const shot = await renderRef(r);
        save(join(dir, name), Buffer.from(shot.data, 'base64'));
        const when = r.video === 'deck' ? `牌組影片 ${r.t.toFixed(2)} 秒` : `影片 ${r.t.toFixed(1)} 秒`;
        out.refs.push({ src: `${group.dir}/${name}`, w: shot.w, h: shot.h, caption: `${when}${r.caption ? `：${r.caption}` : ''}` });
      }
      if (!out.renders.length) console.log('沒有預覽：', item.id);
      section.items.push(out);
    }
    sections.push(section);
  }
  save(join(OUT_DIR, '清單.html'), buildHtml(sections));

  /* 上一次產生、這一次沒有再產生的檔案：刪掉（只刪記錄裡有的，你自己放進來的檔案不會動） */
  const before = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : [];
  for (const file of before) {
    if (!written.has(file) && existsSync(join(OUT_DIR, file))) {
      rmSync(join(OUT_DIR, file));
      console.log('刪掉舊的：', file);
    }
  }
  writeFileSync(MANIFEST, `${JSON.stringify([...written].sort(), null, 1)}\n`);
  console.log(`完成：${written.size} 個檔案，清單在`, join(OUT_DIR, '清單.html'));
} finally {
  chrome?.kill();
}
process.exit(0);
