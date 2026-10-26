/* ?profile=video 固定陣容與牌序以比對錄影；一般模式保留隨機對手。
   ?profile=full 是「原神 2026-10-25 18-55-10.mp4」那一整局（雅珂達・友好）的驗收情境。
   ?scene=jahoda 切換錄影B的對話場景。 */
const PROFILE_NAME = new URLSearchParams(location.search).get('profile') || '';
const VIDEO_PROFILE={
 enabled:PROFILE_NAME==='video',
 opponent:['Invokation/Chasca','Invokation/Xinyan','Invokation/Sangonomiya_Kokomi'],
 redraw:['fruit-fulfillment','countdown-3','countdown-3','strategize','vanessa'],
 opening:['another-moon','woven-water','soothing-water','moon-radiance','vanessa'],
 arrange(g){
  const p=g.players[0];const all=[...p.hand,...p.deck];p.hand=[];
  for(const id of this.opening){const i=all.findIndex(card=>card.id===id);if(i<0)throw Error('驗收牌庫缺少 '+id);p.hand.push(...all.splice(i,1));}
  p.deck=all;
 },
};
if(VIDEO_PROFILE.enabled){MATCH.first='own';TCG_DECKS.active=3;}

/* 完整對局情境：只固定錄影裡看得到的東西——雙方角色、我方先手、錄影裡確認過的牌（少女易逝的芳顏、繽紛馬卡龍…）放進牌組。
   錄影看不到雙方完整牌組和牌庫順序，所以牌序照種子洗牌，不冒充錄影的資料；對手只放進錄影裡看得到的牌，其餘用通用牌 */
const FULL_MATCH={
 enabled:PROFILE_NAME==='full',
 seed:20261025,
 own:['Invokation/Furina','Invokation/Columbina','Invokation/Lauma'],
 opponent:['Invokation/Jahoda','Invokation/Aino','Invokation/Ineffa'],
 // 對手：錄影裡看得到的 4 張（涅朵奇卡 01:52、銀月之庭 01:56、飾金之夢與暗巷的黠慧 06:22 裝在雅珂達身上）＋通用牌補滿 30 張
 opponentDeck:['netochka','silvermoon-hall','gilded-dreams','talent-jahoda',...NEUTRAL_CARDS.slice(0,13).flatMap(id=>[id,id])],
 deck:[['another-moon',1],['bloom-blessing',1],['fruit-fulfillment',2],['countdown-3',2],['maiden-beauty',2],['rainbow-macarons',2],
  ['woven-water',2],['soothing-water',2],['moon-radiance',2],['vanessa',2],['strategize',2],['bestest',2],['lotus',2],['liu-su',2],['starsigns',2],['calx',2]],   // 白堊之術：錄影 00:28 起手有 2 張（docs/full-match-cards.md）
};
if(FULL_MATCH.enabled)MATCH.first='own';

/* 各挑戰的資料：對手名稱與肖像、標籤、挑戰目標、獎勵。玩家自己的名稱、頭像在 TCG.players.own（和這裡分開，不跟著名字換） */
const MATCH_CONFIGS={
 full:{
  npc:{name:'雅珂達',avatar:'Invokation/Jahoda'},challenge:'雅珂達・友好',
  goals:[
   {text:'贏得勝利',test:r=>r.won},
   {text:'6回合內勝利',test:r=>r.won&&r.round<=6},
   {text:'勝利時，角色被擊倒次數小於2',test:r=>r.won&&r.defeated<2},
  ],
  // 錄影 07:00 的獎勵：雅珂達角色牌×1、天賦牌「暗巷的黠慧」×2（官方圖鑑 11228：「邀請雅珂達決鬥並達成全部挑戰目標」的獎勵；繁中名稱見錄影 06:22）
  // 解鎖條件照圖鑑：角色牌是「在友好對局中獲勝」（11225），天賦是「達成全部挑戰目標」（11228）
  rewards:[{kind:'character',id:'Invokation/Jahoda',name:'雅珂達',count:1,needs:'win'},{kind:'card',id:'talent-jahoda',name:'暗巷的黠慧',image:'images/actions/talent-jahoda.png',count:2,needs:'all'}],
  // 牌桌上的對白：錄影原文（03:34 放元素爆發前、04:36 第1位被擊倒、05:00 第2位被擊倒），頭像 images/avatars/Jahoda-chat.png 也取自錄影
  lines:{burst:['嘿嘿，妳該要小心囉。'],defeated:['哦？很厲害嘛。','嗯…該稍微認真一點了！']},
  chatAvatar:'images/avatars/Jahoda-chat.png',
 },
 video:{npc:{name:'恰斯卡',avatar:'chasca'},challenge:'恰斯卡',goals:[{text:'贏得勝利',test:r=>r.won}],rewards:[]},
 normal:{npc:{name:'挑戰者',avatar:null},challenge:'',goals:[{text:'贏得勝利',test:r=>r.won}],rewards:[]},
};
const MATCH_CONFIG=MATCH_CONFIGS[FULL_MATCH.enabled?'full':VIDEO_PROFILE.enabled?'video':'normal'];

if(typeof stage!=='undefined') stage.dataset.scene = new URLSearchParams(location.search).get("scene") === "jahoda" || FULL_MATCH.enabled ? "jahoda" : "chasca";
