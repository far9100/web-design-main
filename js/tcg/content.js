/* ?profile=video 固定陣容與牌序以比對錄影；一般模式保留隨機對手。
   ?profile=full 是「原神 2026-10-25 18-55-10.mp4」那一整局（雅珂達・友好）的驗收情境。
   ?scene=jahoda 切換錄影B的對話場景。 */
const PROFILE_NAME = new URLSearchParams(location.search).get('profile') || '';
const VIDEO_PROFILE={
 enabled:PROFILE_NAME==='video',
 opponent:['invokation/chasca','invokation/xinyan','invokation/sangonomiya-kokomi'],
 // 行動牌、抓牌都拿掉了：開局手牌和重抽不用再排
};
if(VIDEO_PROFILE.enabled){MATCH.first='own';TCG_DECKS.active=0;}

/* 完整對局情境：只固定錄影裡看得到的東西——雙方角色、我方先手、行動牌已經全部拿掉。
   錄影看不到雙方完整牌組和牌庫順序，所以牌序照種子洗牌，不冒充錄影的資料；對手只放進錄影裡看得到的牌，其餘用通用牌 */
const FULL_MATCH={
 enabled:PROFILE_NAME==='full',
 seed:20261025,
 own:['invokation/furina','invokation/columbina','invokation/lauma'],
 opponent:['invokation/jahoda','invokation/aino','invokation/ineffa'],
 // 行動牌全部拿掉：雙方牌組都是空的
 opponentDeck:[],
 deck:[],
};
if(FULL_MATCH.enabled)MATCH.first='own';

/* 暫時拿掉的角色（2026-10-29）：行動牌、抓牌拿掉之後技能效果受影響的角色。
   牌組編輯、預設牌組、隨機對手、video／full 情境的固定陣容都不會出現（js/tcg/battle.js、js/tcg/decks.js 會跳過） */
const HIDDEN_CHARACTERS=[
 // 生成的牌改成直接使用，效果和原本不同
 'invokation/chasca','invokation/keqing','invokation/jahoda','invokation/guardian-of-apep-s-oasis','invokation/navia','invokation/consecrated-fanged-beast','invokation/consecrated-flying-serpent','invokation/consecrated-horned-crocodile','invokation/consecrated-scorpion','invokation/furina','invokation/chevreuse','invokation/nefer','invokation/skirk','invokation/illuga','invokation/sigewinne','invokation/wayward-hermetic-spiritspeaker','invokation/escoffier','invokation/yumemizuki-mizuki','invokation/columbina','invokation/xianyun','invokation/eremite-floral-ring-dancer','invokation/eremite-scorching-loremaster','invokation/hydro-hilichurl-rogue',
 // 抽牌、手牌相關的效果失效
 'invokation/freminet','invokation/lauma','invokation/aino','invokation/flins','invokation/ineffa','invokation/kaveh','invokation/xilonen','invokation/mavuika','invokation/black-serpent-knight-windcutter','invokation/yelan','invokation/millennial-pearl-seahorse','invokation/kirara','invokation/fatui-electro-cicin-mage','invokation/all-devouring-narwhal','invokation/xinyan','invokation/lord-of-eroded-primal-fire',
 // 條件變成永遠成立、天賦牌沒了、只靠打出料理
 'invokation/yun-jin','invokation/wanderer','invokation/kaedehara-kazuha','invokation/gluttonous-yumkasaur-mountain-king',
];
const isAllowedCharacter=path=>Boolean(path)&&!HIDDEN_CHARACTERS.includes(path);
window.CARD_INDEX=(window.CARD_INDEX||[]).filter(entry=>isAllowedCharacter(entry.card));

/* 各挑戰的資料：對手名稱與肖像、標籤、挑戰目標、獎勵。玩家自己的名稱、頭像在 TCG.players.own（和這裡分開，不跟著名字換） */
const MATCH_CONFIGS={
 full:{
  npc:{name:'雅珂達',avatar:'invokation/jahoda'},challenge:'雅珂達・友好',
  // test：分出勝負後判定；progress：對局中「挑戰目標」視窗（js/tcg/goals.js）的進度 [目前, 目標]；fail：還沒結束就已經不可能達成
  goals:[
   {text:'贏得勝利',test:r=>r.won,progress:r=>[r.won?1:0,1]},
   {text:'6回合內勝利',test:r=>r.won&&r.round<=6,progress:r=>[Math.min(r.round,6),6],fail:r=>r.round>6},
   {text:'勝利時，角色被擊倒次數小於2',test:r=>r.won&&r.defeated<2,progress:r=>[Math.min(r.defeated,2),2],fail:r=>r.defeated>=2},
  ],
  // 錄影 07:00 的獎勵：雅珂達角色牌×1（解鎖條件照圖鑑：在友好對局中獲勝，11225）；天賦牌「暗巷的黠慧」隨行動牌一起拿掉了
  rewards:[{kind:'character',id:'invokation/jahoda',name:'雅珂達',count:1,needs:'win'}],
  // 牌桌上的對白：錄影原文（03:34 放元素爆發前、04:36 第1位被擊倒、05:00 第2位被擊倒），頭像 images/avatars/jahoda-chat.png 也取自錄影
  lines:{burst:['嘿嘿，妳該要小心囉。'],defeated:['哦？很厲害嘛。','嗯…該稍微認真一點了！']},
  chatAvatar:'images/avatars/jahoda-chat.png',
 },
 video:{npc:{name:'恰斯卡',avatar:'invokation/chasca'},challenge:'恰斯卡',goals:[{text:'贏得勝利',test:r=>r.won,progress:r=>[r.won?1:0,1]}],rewards:[]},
 normal:{npc:{name:'挑戰者',avatar:null},challenge:'',goals:[{text:'贏得勝利',test:r=>r.won,progress:r=>[r.won?1:0,1]}],rewards:[]},
};
const MATCH_CONFIG=MATCH_CONFIGS[FULL_MATCH.enabled?'full':VIDEO_PROFILE.enabled?'video':'normal'];

if(typeof stage!=='undefined') stage.dataset.scene = new URLSearchParams(location.search).get("scene") === "jahoda" || FULL_MATCH.enabled ? "jahoda" : "chasca";
