/* 行動牌規則。顯示資料在 tcg-data.js；圖源在 docs/ui-assets.json。 */
defineCard('salon-mix',{kind:'event',cost:[['same',0]],play(c,target){const real=CARD_RULES['Invokation/Furina#聖俗雜座'];if(real)real.play(c,target);}});
defineCard('another-moon',{kind:'event',cost:[['any',0]],legend:true,play(c){c.reduceCost(c.random(c.hand));c.addCombat({name:'另一側的霜月',kind:'combat',actionPhaseStart(q){q.reduceCost(q.random(q.hand));}});}});
defineCard('woven-water',{kind:'event',cost:[['any',0]],play(c){c.gainDice(1);}});
defineCard('soothing-water',{kind:'event',cost:[['hydro',1]],play(c){c.heal(2,c.active);for(const ch of c.standby())c.heal(1,ch);}});
defineCard('moon-radiance',{kind:'event',cost:[['any',0]],play(c){c.reduceCost(c.random(c.hand));c.reduceCost(c.deck[0]);}});
defineCard('vanessa',{kind:'event',cost:[['any',3]],play(c){c.gainDice(4);}});
const roundSwitch = (name, fast) => ({name,kind:'combat',duration:1,cost(c,q){if(q.who!==c.me.who||q.kind!=='switch')return;if(fast)q.makeFast(()=>c.remove());else q.reduce(1,()=>c.remove());}});
defineCard('strategize',{kind:'event',cost:TCG.cards.strategize.cost,play(c){c.draw(2);}});
defineCard('bestest',{kind:'event',cost:TCG.cards.bestest.cost,play(c){c.gainDice(2);}});
defineCard('starsigns',{kind:'event',cost:TCG.cards.starsigns.cost,canPlay:c=>c.active.energy<c.active.maxEnergy,play(c){c.gainEnergy(1,c.active);}});
defineCard('leave-it',{kind:'event',cost:TCG.cards['leave-it'].cost,play(c){c.addCombat(roundSwitch('交給我吧！',true));}});
defineCard('changing-shifts',{kind:'event',cost:TCG.cards['changing-shifts'].cost,play(c){c.addCombat(roundSwitch('換班時間',false));}});
function tossUp(c,left=2){c.pick([{name:'選擇要重擲的骰子',reroll:true,left}],(q,o)=>{reroll(q.g,q.me.who,o.values||[]);if(left>1)tossUp(q,left-1);});}
defineCard('toss-up',{kind:'event',cost:TCG.cards['toss-up'].cost,play(c){tossUp(c);}});
const canEat=(c,ch)=>!ch.statuses.some(e=>e.name==='飽腹');
const full=(c,ch)=>addEntity(c.g,c.me,{name:'飽腹',kind:'status',duration:1,text:'本回合不能再食用料理。'},ch);
defineCard('lotus',{kind:'event',cost:TCG.cards.lotus.cost,target:'own',canTarget:canEat,play(c,ch){full(c,ch);addEntity(c.g,c.me,{name:'蓮花酥',kind:'status',duration:1,usage:1,text:'本回合下次受到的傷害-3。',damageReduce(q,d){if(d.target===q.char){d.reduce(3);q.consume();}}},ch);}});
defineCard('sweet-madame',{kind:'event',cost:TCG.cards['sweet-madame'].cost,target:'own',canTarget:(c,ch)=>canEat(c,ch)&&ch.hp<ch.maxHp,play(c,ch){c.heal(1,ch);full(c,ch);}});
defineCard('smoked-chicken',{kind:'event',cost:TCG.cards['smoked-chicken'].cost,target:'own',canTarget:canEat,play(c,ch){full(c,ch);addEntity(c.g,c.me,{name:'北地煙燻雞',kind:'status',duration:1,usage:1,cost(q,r){if(r.char===q.char&&r.kind==='skill'&&r.type==='normal')r.reduce(1,()=>q.consume());}},ch);}});
defineCard('calx',{kind:'event',cost:TCG.cards.calx.cost,canPlay:c=>c.standby().some(ch=>ch.energy>0)&&c.active.energy<c.active.maxEnergy,play(c){for(const ch of c.standby())if(ch.energy>0&&c.active.energy<c.active.maxEnergy){c.loseEnergy(1,ch);c.gainEnergy(1,c.active);}}});
defineCard('quick-knit',{kind:'event',cost:TCG.cards['quick-knit'].cost,canPlay:c=>c.me.summons.length>0,play(c){c.pick(c.me.summons.map(e=>({name:e.name,uid:e.uid})),(q,o)=>{const e=q.me.summons.find(e=>e.uid===o.uid);if(e)q.addUsage(1,e);});}});
defineCard('send-off',{kind:'event',cost:TCG.cards['send-off'].cost,canPlay:c=>c.op.summons.length>0,play(c){c.pick(c.op.summons.map(e=>({name:e.name,uid:e.uid})),(q,o)=>{const e=q.op.summons.find(e=>e.uid===o.uid);if(e){e.usage=Math.max(0,(e.usage||0)-2);if(!e.usage)q.remove(e);else q.touch(e);}});}});
defineCard('guardian',{kind:'event',cost:TCG.cards.guardian.cost,play(c){for(const e of [...c.me.summons,...c.op.summons])c.remove(e);}});
defineCard('liu-su',{kind:'support',cost:TCG.cards['liu-su'].cost,entity:{kind:'support',usage:2,afterSwitch(c,e){if(e.who===c.me.who&&e.to.energy===0&&c.perRound('劉蘇')){c.gainEnergy(1,e.to);c.consume();}}}});
defineCard('liben',{kind:'support',cost:TCG.cards.liben.cost,entity:{kind:'support',vars:{n:0},label:e=>String(e.vars.n),endPhase(c){const n=Math.min(1,3-c.vars.n,c.me.dice.length);c.loseDice(n);c.vars.n+=n;c.touch();},actionPhaseStart(c){if(c.vars.n>=3){c.draw(2);c.gainDice(2);c.remove();}}}});
defineCard('freedom',{kind:'event',cost:TCG.cards.freedom.cost,play(c){c.addCombat({name:'風與自由',kind:'combat',duration:1,afterSkill(q,e){if(e.who===q.me.who)q.switchNext();}});}});
function bloomEntity(upgrade){return {name:upgrade==null?'元素變化：綻放祝福':upgrade===0?'綻放祝福：甘露':'綻放祝佑・蔓生',kind:'support',vars:{cards:0},text:TCG.cards['bloom-blessing'].text,
  rollPhase(c,e){if(e.who===c.me.who){e.fixed.push(rollValue(c.g),rollValue(c.g),rollValue(c.g),rollValue(c.g));}},
  cardPlayed(c,e){if(upgrade!==0||e.who!==c.me.who)return;if(c.me.flags.bloomRound!==c.g.round){c.me.flags.bloomRound=c.g.round;c.vars.cards=0;}if(++c.vars.cards===2)c.addMaxHp(2,c.mostHurt());},
  reaction(c,e){if(e.from!==c.me)return;if(upgrade===1){if(c.perRound('綻放祝佑・蔓生'))c.damage(1,'hydro');return;}if(upgrade!=null||!['bloom','lunarBloom'].includes(e.reaction))return;c.remove();c.pick([{name:'綻放祝福：甘露',id:'bloom-amrita'},{name:'綻放祝佑・蔓生',id:'bloom-overgrow'}],(q,o)=>q.createCard(o.id));}
};}
defineCard('bloom-blessing',{kind:'support',cost:[['any',2]],transfiguration:p=>{const el=new Set(p.chars.map(ch=>ch.element));return el.size===2&&el.has('hydro')&&el.has('dendro');},entity:bloomEntity()});
for(const [id,index,element]of [['bloom-amrita',0,'hydro'],['bloom-overgrow',1,'dendro']]){
 const entity=bloomEntity(index);TCG.cards[id]={name:entity.name,kind:'支援牌',cost:[[element,2]],card:'images/actions/bloom-'+index+'.png',generated:true,text:index===0?'擲骰階段：必定擲出2個水元素骰與2個草元素骰。\n每回合第2次打出卡牌後：我方受傷最多的角色生命值上限+2。':'擲骰階段：必定擲出2個水元素骰與2個草元素骰。\n我方觸發元素反應後：造成1點水元素傷害。（每回合1次）'};entity.text=TCG.cards[id].text;defineCard(id,{kind:'support',cost:[[element,2]],entity});
}
// 正式天賦：裝備並使用對應技能，效果由事件觸發，不再使用「天賦：角色名」佔位。
for(const [id,path,skill] of [['talent-wanderer','Invokation/Wanderer','羽畫 · 風姿華歌'],['talent-kazuha','Invokation/Kaedehara_Kazuha','千早振']]){
 const entity={kind:'equip',slot:'talent'};
 if(id==='talent-wanderer'){
   entity.beforeSkill=(c,e)=>{if(e.char===c.char&&e.charged)c.vars.favored=Boolean(c.status('優風傾姿'));};
   entity.afterSkill=(c,e)=>{if(e.char===c.char&&e.charged&&c.vars.favored)c.vars.ready=true;};
   entity.cost=(c,q)=>{if(q.who===c.me.who&&q.kind==='switch'&&q.from===c.char&&c.vars.ready)q.reduce(1,()=>{c.vars.ready=false;c.damage(1,'anemo');});};
 }else entity.reaction=(c,e)=>{if(e.damage?.by!==c.char||e.reaction!=='swirl')return;const element=e.with;c.addCombat({name:'風物之詩詠：'+element,kind:'combat',usage:2,element,damageBonus(q,d){if(d.from===q.me&&d.element===element&&(d.by||d.summon)){d.add(1);q.consume();}}});};
 defineCard(id,{kind:'equip',cost:TCG.cards[id].cost,combat:true,target:'own',canPlay:c=>c.active.path===path&&!blocked(c.active),canTarget:(c,ch)=>ch===c.active&&ch.path===path,entity,play(c,ch){c.useSkill(skill,ch);}});
}

TCG.cards['thousand-dreams']={name:'千夜浮夢',card:'images/actions/thousand-dreams.png',kind:'裝備牌',cost:[['any',3]],sort:2,text:'角色造成的傷害+1。\n我方角色引發元素反應時：傷害+1。（每回合至多2次）\n（法器角色才能裝備；角色最多裝備1件武器）'};
defineCard('thousand-dreams',{kind:'equip',cost:[['any',3]],target:'own',canTarget:(c,ch)=>ch.weapon==='法器',entity:{kind:'equip',slot:'weapon',damageBonus(c,d){if(d.by===c.char)d.add(1);if(d.from===c.me&&d.by&&d.reaction&&c.perRound('千夜浮夢',2))d.add(1);}}});
for(let n=0;n<=3;n++){
 const id='countdown-'+n;
 TCG.cards[id]={name:'戲法倒計時：'+n,card:'images/actions/countdown-3.png',kind:'事件牌',cost:[['any',n]],sort:8,generated:n<3,text:'將所有元素骰轉換為萬能元素，抽4張牌。\n從手牌或牌庫捨棄此牌後：將1張費用比此牌少1個元素骰的「戲法倒計時」置於牌庫頂。'};
 defineCard(id,{kind:'event',cost:[['any',n]],play(c){emit(c.g,'dice',{who:c.me.who,op:'convert',values:[...c.me.dice]});c.draw(4);},onDiscard(c){if(n>0)c.createCard('countdown-'+(n-1),'top');}});
}


TCG.cards['fruit-fulfillment']={name:'盈滿之實',card:'images/actions/fruit-fulfillment.png',kind:'裝備牌',cost:[['same',3]],sort:2,text:'角色造成的傷害+1。入場時：抽2張牌。（法器角色才能裝備；角色最多裝備1件武器）'};
defineCard('fruit-fulfillment',{kind:'equip',cost:[['same',3]],target:'own',canTarget:(c,ch)=>ch.weapon==='法器',entity:{kind:'equip',slot:'weapon',onAdd(c){c.draw(2);},damageBonus(c,d){if(d.by===c.char)d.add(1);}}});

const NEUTRAL_CARDS=['vanessa','strategize','bestest','lotus','liu-su','liben','starsigns','leave-it','changing-shifts','toss-up','sweet-madame','smoked-chicken','calx','quick-knit','send-off','guardian'];
const GENERIC_DECK=NEUTRAL_CARDS.slice(0,15).flatMap(id=>[id,id]);

/* 完整對局（profile=full）錄影裡我方手牌出現的兩張牌：規則照 HoYoWiki 官方圖鑑（7229、5580），卡圖是官方圖（images/actions/）。
   費用：圖鑑的 white 寫成 any、black 寫成 same；所有骰子都當萬能骰，只看顆數 */
TCG.cards['maiden-beauty']={name:'少女易逝的芳顏',card:'images/actions/maiden-beauty.png',kind:'裝備牌',cost:[['any',1]],sort:2,text:'所附屬角色受到聖遺物以外的治療後：治療我方受傷最多的角色1點。（每回合至多2次）\n（角色最多裝備1件聖遺物）'};
defineCard('maiden-beauty',{kind:'equip',cost:[['any',1]],target:'own',entity:{kind:'equip',slot:'artifact',
 afterHeal(c,e){if(e.target!==c.char||(e.source&&e.source.def&&e.source.def.slot==='artifact'))return;if(!c.perRound('少女易逝的芳顏',2))return;c.heal(1,c.mostHurt());}}});
TCG.cards['rainbow-macarons']={name:'繽紛馬卡龍',card:'images/actions/rainbow-macarons.png',kind:'事件牌',cost:[['same',2]],sort:30,text:'治療目標角色1點，該角色接下來3次受到傷害後再治療其1點。\n（每回合每個角色最多食用1次「料理」）'};
defineCard('rainbow-macarons',{kind:'event',cost:[['same',2]],target:'own',canTarget:canEat,play(c,ch){c.heal(1,ch);full(c,ch);
 addEntity(c.g,c.me,{name:'繽紛馬卡龍',kind:'status',usage:3,text:'所附屬角色受到傷害後：治療該角色1點。\n可用次數：3',afterDamage(q,d){if(d.target===q.char&&d.value>0&&q.char.alive){q.heal(1,q.char);q.consume();}}},ch);}});

/* 完整對局錄影裡對手用到的牌（docs/full-match-cards.md 有來源與片中時間）：
   涅朵奇卡（10776，01:52 打出）、銀月之庭（9463，01:56 打出）、飾金之夢（4745，06:22 雅珂達的裝備）、
   暗巷的黠慧（11228，雅珂達天賦；06:22 裝備在雅珂達身上，也是勝利獎勵）。規則照 HoYoWiki 英文說明，名稱照錄影／繁中圖鑑 */
TCG.cards['netochka']={name:'涅朵奇卡',card:'images/actions/netochka.png',kind:'支援牌',cost:[['any',1]],sort:20,text:'我方觸發月感電或月綻放反應時：使我方出戰角色附屬戰鬥計劃。（每回合1次）\n\n戰鬥計劃\n所附屬角色下次使用技能時少花費1個元素骰。'};
const battlePlan={name:'戰鬥計劃',kind:'status',usage:1,text:'所附屬角色下次使用技能時少花費1個元素骰。',
  cost(c,q){if(q.kind==='skill'&&q.char===c.char)q.reduce(1,()=>c.consume());}};
defineCard('netochka',{kind:'support',cost:[['any',1]],entity:{name:'涅朵奇卡',kind:'support',text:TCG.cards.netochka.text,
  reaction(c,d){if(d.from!==c.me||!['lunarCharged','lunarBloom'].includes(d.reaction)||!c.active||!c.perRound('涅朵奇卡'))return;c.addStatus(battlePlan,c.active);}}});
TCG.cards['silvermoon-hall']={name:'銀月之庭',card:'images/actions/silvermoon-hall.png',kind:'支援牌',cost:[['any',0]],sort:20,text:'我方的牌被附屬費用降低或賦能時：此牌累積1層。\n行動階段開始時：如果此牌已累積3層，則移除3層，生成1個隨機基礎元素骰。（數字骰模式：得到1顆骰子）'};
defineCard('silvermoon-hall',{kind:'support',cost:[['any',0]],entity:{name:'銀月之庭',kind:'support',usage:0,keep:true,text:TCG.cards['silvermoon-hall'].text,
  cardMarked(c,e){if(e.who===c.me.who&&(e.kind==='reduce'||e.kind==='empower'))c.addUsage(1);},
  actionPhaseStart(c){if(c.usage>=3){c.usage=c.usage-3;c.gainDice(1);}}}});
TCG.cards['gilded-dreams']={name:'飾金之夢',card:'images/actions/gilded-dreams.png',kind:'裝備牌',cost:[['any',3]],sort:2,text:'入場時：生成1個所附屬角色類型的元素骰。如果我方隊伍中存在3種不同元素類型的角色，則改為生成2個。\n所附屬角色為出戰角色期間，敵方受到元素反應傷害後：抓1張牌。（每回合至多2次）\n（角色最多裝備1件聖遺物）'};
defineCard('gilded-dreams',{kind:'equip',cost:[['any',3]],target:'own',entity:{name:'飾金之夢',kind:'equip',slot:'artifact',
  onAdd(c){c.gainDice(new Set(c.chars.map(ch=>ch.element)).size>=3?2:1);},
  afterDamage(c,d){if(d.from===c.me&&d.to===c.op&&d.reaction&&c.isActive&&c.perRound('飾金之夢',2))c.draw(1);}}});
TCG.cards['talent-jahoda']={name:'暗巷的黠慧',card:'images/actions/talent-jahoda.png',kind:'裝備牌',cost:[['anemo',3]],sort:30,requires:'Invokation/Jahoda',
  text:'戰鬥行動：我方出戰角色為雅珂達時，裝備此牌。\n雅珂達裝備此牌後，立刻使用一次奇策・財富分配方案。\n雅珂達切換為出戰角色時：如果敵方手牌數量大於或等於我方，則隨機複製2張對方的手牌。（每回合1次）\n（牌組中包含雅珂達，才能加入牌組）'};
defineCard('talent-jahoda',{kind:'equip',cost:[['anemo',3]],combat:true,target:'own',
  canPlay:c=>c.active&&c.active.path==='Invokation/Jahoda'&&!blocked(c.active),canTarget:(c,ch)=>ch===c.active&&ch.path==='Invokation/Jahoda',
  entity:{name:'暗巷的黠慧',kind:'equip',slot:'talent',
    afterSwitch(c,e){if(e.who!==c.me.who||e.to!==c.char||c.oppHand.length<c.hand.length||!c.perRound('暗巷的黠慧'))return;
      for(const card of c.shuffle([...c.oppHand]).slice(0,2))c.createCard(card.id);}},
  play(c,ch){c.useSkill('奇策・財富分配方案',ch);}});
