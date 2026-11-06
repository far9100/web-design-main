import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { E, seeded, playMatch } from './rules-test.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
let passed=0,failed=0;
function test(name,fn){try{fn();passed++;console.log('✓ '+name);}catch(e){failed++;console.error('✗ '+name+'\n'+e.stack);}}
const path=n=>'invokation/'+n;
function game(names=['aino','diluc','fischl']){
 const g=E.createGame({players:[{chars:names.map(path),deck:E.GENERIC_DECK},{chars:Array(3).fill('Test/Dummy'),deck:E.GENERIC_DECK}],rand:seeded(7)});
 E.beginMatch(g);for(const who of [0,1])assert(E.act(g,who,{type:'active',to:0}));E.rollPhase(g);E.startActionPhase(g);
 g.players[0].dice=Array(16).fill(6);E.takeEvents(g);return g;
}
const ctx=(g,i=0)=>new E.Ctx(g,g.players[0],g.players[0].chars[i],null,{scope:g.players[0].chars[i].path});
/* 直接施放技能：沒有指定骰子就照引擎自己挑的付（js/tcg/engine.js 的 skillPay：普通攻擊湊得出重擊就湊，其他付剛好夠的） */
function cast(g,i){g.turn=0;assert(E.act(g,0,{type:'skill',skill:i}));}
const card=(g,c,name)=>{const x=c.createCard(name);assert(x);return x;};
function play(g,x,target){g.turn=0;assert(E.act(g,0,{type:'card',uid:x.uid,...(target==null?{}:{target})}));}

test('147個角色都有可執行規則',()=>assert.equal(Object.keys(E.CHAR_RULES).filter(x=>x.startsWith('invokation/')).length,147));
test('逐項核對全角色技能費用（含元素與充能）',()=>{
 const bad=[];for(const [p,def]of Object.entries(E.CHAR_RULES)){if(!p.startsWith('invokation/'))continue;
 let wiki;new Function('SKILLS',readFileSync(resolve(root,'art',p,'skills.js'),'utf8'))(x=>wiki=x);
 const norm=s=>s.replace(/[\s·・•]/g,'');const nth={};
 for(const s of def.skills.filter(s=>!s.prepared&&s.type!=='passive')){
 const candidates=wiki.filter(w=>w.kind===s.type||(!w.kind&&s.type==='burst'&&/^元素爆發/.test(w.label||'')));
 const w=wiki.find(w=>norm(w.title)===norm(s.name))||candidates[nth[s.type]||0];nth[s.type]=(nth[s.type]||0)+1;
 // HoYoWiki已知缺漏：哥倫比婭未列3充能、藍硯把2充能誤標為無色骰。
 const corrected = p===path('columbina')&&s.type==='burst' ? [['hydro',3],['energy',3]] : p===path('lan-yan')&&s.type==='burst' ? [['anemo',3],['energy',2]] : w?.cost||[];
 if(w&&JSON.stringify(s.cost||[])!==JSON.stringify(corrected))bad.push(p+'/'+s.name+': '+JSON.stringify(s.cost)+' vs '+JSON.stringify(w.cost));
 }}assert.deepEqual(bad,[]);
});
test('任何點數都能付，只要點數和夠',()=>{const g=game(['diluc','aino','fischl']);g.players[0].dice=[4,4,4];cast(g,1);assert.equal(g.players[0].dice.length,0);assert.equal(g.players[1].chars[0].hp,96);});
test('骰子點數不加減技能的傷害、治療、護盾；血量照 wiki',()=>{
 const use=(name,type,values,setup=()=>{})=>{const g=game([name,'aino','fischl']);const p=g.players[0];const i=p.chars[0].def.skills.findIndex(s=>s.type===type);
  p.chars[0].energy=p.chars[0].maxEnergy;p.dice=[...values,6,6,6];setup(g,p);g.turn=0;const hp=g.players[1].chars[0].hp;
  assert(E.act(g,0,{type:'skill',skill:i,pay:[...values]}));return {g,p,dmg:hp-g.players[1].chars[0].hp};};
 const dmg=(type,values)=>use('diluc',type,values).dmg;
 assert.deepEqual([dmg('normal',[2,2,2]),dmg('normal',[6,6,6]),dmg('skill',[4,4,4]),dmg('skill',[6,6,6]),dmg('burst',[4,4,4,4]),dmg('burst',[6,6,6,6])],[2,2,3,3,8,8]);
 const heal=values=>use('barbara','burst',values,(g,p)=>{for(const ch of p.chars)ch.hp=1;}).p.chars.map(ch=>ch.hp-1);
 assert.deepEqual(heal([4,4,4]),[4,4,4]);assert.deepEqual(heal([6,6,6]),[4,4,4]);
 const shield=values=>use('diona','skill',values).p.combat.find(e=>e.name==='貓爪護盾').usage;
 assert.equal(shield([4,4,4]),1);assert.equal(shield([6,6,6]),1);
 const g=game(['diluc','aino','fischl']);assert.deepEqual(g.players[0].chars.map(ch=>ch.maxHp),[10,10,10]);assert.equal(g.players[1].chars[0].maxHp,99);});
test('重擊：普通攻擊付的骰子點數平均>4（3顆≥13、2顆≥9）；元素戰技、元素爆發不會是重擊',()=>{
 const charged=(type,values)=>{const g=game(['diluc','aino','fischl']);const p=g.players[0];const i=p.chars[0].def.skills.findIndex(s=>s.type===type);
  p.chars[0].energy=p.chars[0].maxEnergy;p.dice=[...values,6,6,6];g.turn=0;E.takeEvents(g);assert(E.act(g,0,{type:'skill',skill:i,pay:[...values]}));
  return E.takeEvents(g).find(e=>e.t==='skill').charged;};
 assert.deepEqual([charged('normal',[2,2,2]),charged('normal',[4,4,4]),charged('normal',[5,4,4]),charged('normal',[6,6,1])],[false,false,true,true]);
 assert.deepEqual([charged('skill',[6,6,6]),charged('burst',[6,6,6,6])],[false,false]);
 assert.deepEqual([E.chargeNeed(3),E.chargeNeed(2),E.chargeNeed(5)],[13,9,21]);assert.deepEqual([E.isChargedPay([]),E.isChargedPay([5,4]),E.isChargedPay([4,4])],[false,true,false]);});
test('重擊時少花費（可莉的爆裂火花）：照原本顆數選、點數夠重擊就把點數最小的退回；不是重擊照付',()=>{
 const run=values=>{const g=game(['klee','aino','fischl']);const p=g.players[0];ctx(g).addStatus('爆裂火花');p.dice=[...values,6,6,6];g.turn=0;
  const skill=p.chars[0].def.skills[0];const a=E.legalActions(g,0).find(x=>x.type==='skill'&&x.skill===0);assert.equal(a.dice,3);assert.equal(E.chargeRefund(g,p,p.chars[0],skill),1);
  const hp=g.players[1].chars[0].hp;assert(E.act(g,0,{type:'skill',skill:0,pay:[...values]}));
  return {left:[...p.dice].sort((x,y)=>x-y),dmg:hp-g.players[1].chars[0].hp,spark:Boolean(ctx(g).status('爆裂火花'))};};
 assert.deepEqual(run([6,6,1]),{left:[1,6,6,6],dmg:2,spark:false});            // 13：重擊，1 點那顆退回，傷害 1+1
 assert.deepEqual(run([4,4,4]),{left:[6,6,6],dmg:1,spark:true});});            // 12：不是重擊，3 顆都付
test('點數和：元素骰每顆4點、其他每顆1點（普攻≥6、戰技≥12、爆發≥16，充能不算）',()=>{const g=game(['diluc','aino','fischl']);const p=g.players[0];const types=()=>E.legalActions(g,0).filter(a=>a.type==='skill').map(a=>p.chars[p.active].def.skills[a.skill].type).sort();
 p.chars[0].energy=p.chars[0].maxEnergy;
 p.dice=[2,2,1,1,1,1];assert.deepEqual(types(),[]);                          // 2+2+1=5 < 6：連普攻都不行
 p.dice=[2,2,2,1,1,1];assert.deepEqual(types(),['normal']);
 p.dice=[6,4,1,1,1,1];assert.deepEqual(types(),['normal']);                  // 6+4+1=11 < 12
 assert.match(E.whyNot(g,0,{type:'skill',skill:1}),/點數和要 ≥ 12（目前最多 11）/);
 p.dice=[6,5,1,1,1,1];assert.deepEqual(types(),['normal','skill']);           // 6+5+1=12；爆發 6+5+1+1=13 < 16
 p.dice=[6,6,3,1,1,1];assert.deepEqual(types(),['burst','normal','skill']);   // 6+6+3+1=16
 assert.deepEqual(E.costMatch([['pyro',1],['same',2]]),1);assert.deepEqual(E.costMatch([['pyro',4],['energy',3]]),4);
 assert.deepEqual([E.payNeed(3,1),E.payNeed(3,3),E.payNeed(4,4),E.payNeed(2,3),E.payNeed(2,0)],[6,12,16,8,2]);});
test('點數和：指定的骰子不夠就整個不做；沒有指定就挑剛好夠的，普通攻擊湊得出重擊就湊',()=>{const g=game(['diluc','aino','fischl']);const p=g.players[0];g.turn=0;
 p.dice=[6,5,4,3,1];assert.equal(E.act(g,0,{type:'skill',skill:1,pay:[6,4,1]}),false);assert.equal(p.dice.length,5);
 assert(E.act(g,0,{type:'skill',skill:1}));assert.deepEqual([...p.dice].sort(),[1,6]);                // 剛好 12 的組合裡留下大點數：付 5、4、3
 assert.deepEqual(E.bestPay([6,6,5,4,3,1],3,3),[5,4,3]);assert.deepEqual(E.bestPay([6,5,4,1,1],3,1),[4,1,1]);assert.deepEqual(E.bestPay([6,5,4,1,1],3,1,13),[6,5,4]);
 assert.deepEqual(E.bestPay([6,6,1,1],3,3),[6,6,1]);assert.equal(E.bestPay([3,3,3,3],3,3),null);
 assert.deepEqual(E.skillPay([6,5,2,2,1],3,1,{type:'normal'}),[6,5,2]);assert.deepEqual(E.skillPay([4,4,2,2,1],3,1,{type:'normal'}),[4,2,1]);
 assert.deepEqual(E.skillPay([6,5,2,2,1],3,3,{type:'skill'}),[6,5,1]);});
test('點數和：減費先扣點數不限的；3 元素減 1 變成 2 顆≥8',()=>{const g=game(['wayward-hermetic-spiritspeaker','aino','diluc']);const p=g.players[0];
 const i=p.chars[0].def.skills.findIndex(s=>s.type==='skill');ctx(g).addStatus('戰鬥計劃');p.dice=[4,4,1,2,3];
 const a=E.legalActions(g,0).find(x=>x.type==='skill'&&x.skill===i);assert(a);assert.equal(a.dice,2);assert.equal(a.match,2);});
test('AI 重擲：1–3 點的重擲，4–6 點的留著',()=>{const g=game(['diluc','aino','fischl']);const p=g.players[0];p.dice=[6,5,4,3,2,1];E.aiReroll(g,0);assert.equal(p.dice.length,6);for(const v of [6,5,4])assert(p.dice.includes(v));});
test('攻擊減費照常生效，少付的顆數照付出去的算',()=>{const g=game(['wayward-hermetic-spiritspeaker','aino','diluc']);ctx(g).addStatus('戰鬥計劃');const p=g.players[0];
 const a=E.legalActions(g,0).find(x=>x.type==='skill'&&x.skill===0);const base=p.chars[0].def.skills[0].cost.reduce((n,[k,v])=>n+(k==='energy'?0:v),0);assert.equal(a.dice,base-1);});
test('費用預覽不消耗減費狀態',()=>{const g=game(['wayward-hermetic-spiritspeaker','aino','diluc']);ctx(g).addStatus('戰鬥計劃');for(let i=0;i<3;i++)E.legalActions(g,0);assert.equal(ctx(g).status('戰鬥計劃').usage,1);cast(g,0);assert.equal(g.players[0].dice.length,14);assert.equal(ctx(g).status('戰鬥計劃'),null);});
test('水泡裝給其他角色後確實準備1個行動輪',()=>{const g=game(['diluc','hydro-hilichurl-rogue','aino']);const c=ctx(g,1);c.equip('水泡史萊姆',g.players[0].chars[0]);g.turn=0;assert(E.act(g,0,{type:'technique'}));assert.equal(g.players[1].chars[0].hp,99);assert(ctx(g).status('準備技能'));assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(g.players[1].chars[0].hp,98);assert(g.players[1].chars[0].statuses.some(e=>e.name==='水泡圍困'));assert.equal(ctx(g).status('準備技能'),null);});
test('水泡準備期間被強制換下即中斷',()=>{const g=game(['diluc','hydro-hilichurl-rogue','aino']);ctx(g,1).equip('水泡史萊姆',g.players[0].chars[0]);assert(E.act(g,0,{type:'technique'}));ctx(g).switchNext();assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(g.players[1].chars[0].hp,99);assert.equal(g.players[0].chars[0].statuses.some(e=>e.name==='準備技能'),false);});
test('準備技能不再獲得充能或觸發使用技能後',()=>{const g=game(['candace','aino','diluc']);const c=ctx(g);c.equip({name:'測試',kind:'equip',afterSkill(c,e){if(e.char===c.char)c.gainDice(1);}});cast(g,1);assert.equal(c.char.energy,1);const dice=c.dice;assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(c.char.energy,1);assert.equal(c.dice,dice);assert.equal(g.players[1].chars[0].hp,96);});
test('賦能觸發愛諾充能，每回合1次',()=>{const g=game();const c=ctx(g);assert(c.empower(c.hand[0]));assert.equal(c.char.energy,1);assert(c.empower(c.hand[1]));assert.equal(c.char.energy,1);assert.equal(c.empower(c.hand[0]),false);});
test('愛諾召喚物存在時賦能改為增加次數',()=>{const g=game();const c=ctx(g);const duck=c.summon('冷靜一下鴨');c.empower(c.hand[0]);assert.equal(duck.usage,3);assert.equal(c.char.energy,0);});
test('有賦能手牌時愛諾戰技造成3水傷',()=>{const g=game();ctx(g).empower(ctx(g).hand[0]);cast(g,1);assert.equal(g.players[1].chars[0].hp,96);assert(ctx(g).find('敏捷切換'));});
test('愛諾天賦可正常打出、施放爆發、反應賦能',()=>{const g=game();const c=ctx(g);const t=card(g,c,'天才之為構造之責任');c.char.energy=2;play(g,t,0);assert.equal(c.char.energy,0);assert(c.find('冷靜一下鴨'));g.players[1].chars[0].aura=['electro'];g.players[0].dice=Array(16).fill(6);cast(g,1);assert(c.hand.some(x=>x.vars.empowered));assert.equal(c.find('冷靜一下鴨').usage,3);assert.equal(g.players[1].chars[0].hp,92);});
test('愛諾天賦充能不足時不可打出',()=>{const g=game();const t=card(g,ctx(g),'天才之為構造之責任');assert.equal(E.legalActions(g,0).some(a=>a.type==='card'&&a.uid===t.uid),false);});
test('希諾寧易傷整個回合多次生效',()=>{const g=game(['xilonen','aino','diluc']);const c=ctx(g);c.enterNightsoul(2);E.dispatch(g,'actionPhaseStart',{},0);const debuff=g.players[1].combat.find(e=>e.name==='受到的岩元素傷害增加');assert(debuff);c.damage(1,'geo');c.damage(1,'geo');assert.equal(g.players[1].chars[0].hp,95);assert.equal(debuff.duration,1);assert(!debuff.removed);g.turn=0;E.act(g,0,{type:'end'});E.act(g,1,{type:'end'});assert(debuff.removed);});
test('浮彩有6種實際強化，沒有自訂治療或生骰',()=>{const d=E.CHAR_RULES[path('wayward-hermetic-spiritspeaker')];assert.equal(Object.keys(d.entities).filter(x=>x.startsWith('浮彩 · ')).length,6);assert(!Object.keys(d.entities).some(x=>/治療|元素骰/.test(x)));});
test('浮彩同時結算護盾、冰傷、分身、抽牌、戰鬥計劃、減費',()=>{const g=game(['wayward-hermetic-spiritspeaker','aino','diluc']);const c=ctx(g);for(const key of ['冰凌','多重','實像','支柱','堅冰','迅影'])c.addCombat('浮彩 · '+key);const x=card(g,c,'浮彩');const n=c.hand.length;play(g,x);assert.equal(c.find('護盾').usage,3);assert.equal(g.players[1].chars[0].hp,98);assert.equal(c.find('浮彩分身').vars.damage,1);assert.equal(c.hand.length,n);assert.equal(c.status('戰鬥計劃').usage,1);assert(c.hand.some(x=>x.reduce===1));assert.equal(g.players[0].dice.length,14);});
test('浮彩前4次戰技可選強化，之後僅傷害和入庫',()=>{const g=game(['wayward-hermetic-spiritspeaker','aino','diluc']);for(let i=0;i<5;i++){g.players[0].dice=Array(16).fill(6);cast(g,1);if(i<4){assert.equal(g.pending[0].options.length,3);assert(E.act(g,0,{type:'pick',option:0}));}else assert.equal(g.pending.length,0);}});
test('刻晴雷楔切換、免費戰技、充能、附魔，不重複生成',()=>{const g=game(['aino','keqing','diluc']);const c=ctx(g,1);const x=card(g,c,'雷楔');play(g,x);const ch=g.players[0].chars[1];assert.equal(g.players[0].active,1);assert.equal(ch.energy,1);assert.equal(g.players[0].dice.length,13);assert(c.status('雷元素附魔'));assert(!c.hand.some(x=>c.cardName(x)==='雷楔'));});
test('奈芙爾幻戲不獲得充能',()=>{const g=game(['nefer','aino','diluc']);const c=ctx(g);const x=card(g,c,'誑言之核');play(g,x);assert.equal(c.char.energy,0);assert.equal(g.players[1].chars[0].hp,95);});
test('芙寧娜切換形態保留召喚物次數',()=>{const g=game(['furina','aino','diluc']);const c=ctx(g);c.summon('沙龍成員',{usage:3});play(g,c.hand.find(x=>c.cardName(x)==='聖俗雜座'));assert.equal(c.char.vars.form,'芒性');assert.equal(c.find('眾水的歌者').usage,3);assert.equal(c.find('沙龍成員'),null);});
test('若陀龍王汲取後才顯示對應技能',()=>{const g=game(['azhdaha','aino','diluc']);g.players[1].chars[0].aura=['hydro'];cast(g,1);g.turn=0;const legal=E.legalActions(g,0).filter(a=>a.type==='skill').map(a=>ctx(g).char.def.skills[a.skill].name);assert(legal.includes('洪流重斥'));assert(!legal.includes('霜刺破襲'));});
test('女士冰火形態切換後可用技能更新',()=>{const g=game(['la-signora','aino','diluc']);ctx(g).char.energy=2;cast(g,2);g.turn=0;assert.equal(ctx(g).char.element,'pyro');const list=E.legalActions(g,0).filter(a=>a.type==='skill').map(a=>a.skill);assert(list.includes(3));assert(!list.includes(0));});
test('不能以active行動跳過正常切換費用',()=>{const g=game();assert.equal(E.act(g,0,{type:'active',to:1}),false);assert.equal(g.players[0].active,0);});
test('挑選拒絕越界索引且保留待選資料',()=>{const g=game();ctx(g).pick(['a','b'],()=>{});assert.equal(E.act(g,0,{type:'pick',option:99}),false);assert.equal(g.pending.length,1);assert(E.act(g,0,{type:'pick',option:1}));});
test('絲柯克回骰裝備對局不再無限循環（原失敗種子54604）',()=>{const g=playMatch(['barbara','chevreuse','ganyu'].map(path),['neuvillette','skirk','xiao'].map(path),54604);assert(g.winner!==null||g.round===15);});

test('死生之爐阻止夜魂消耗並消耗對應可用次數',()=>{const g=game(['mavuika','chasca','aino']);const c=ctx(g);const furnace=c.addStatus('死生之爐');const ch=ctx(g,1);ch.enterNightsoul(2);ch.equip('靈槍 · 儀式杖');g.players[0].active=1;assert(E.act(g,0,{type:'technique'}));assert.equal(ch.nightsoul(),2);assert.equal(furnace.usage,1);assert.equal(c.char.vars.spirit,0);g.turn=0;assert(E.act(g,0,{type:'technique'}));assert(furnace.removed);assert.equal(ch.nightsoul(),2);g.turn=0;g.players[0].dice=Array(8).fill(6);assert(E.act(g,0,{type:'technique'}));assert.equal(ch.nightsoul(),1);assert.equal(c.char.vars.spirit,1);});
test('死生之爐普通攻擊加成限定我方且使用次數正確',()=>{const g=game(['mavuika','aino','diluc']);ctx(g).addStatus('死生之爐');cast(g,0);assert.equal(g.players[1].chars[0].hp,96);assert.equal(ctx(g).status('死生之爐').usage,1);assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(ctx(g).status('死生之爐').usage,1);});
test('瑪薇卡滿戰意爆發造成6傷並生成死生之爐',()=>{const g=game(['mavuika','aino','diluc']);ctx(g).char.vars.spirit=6;cast(g,2);assert.equal(g.players[1].chars[0].hp,93);assert(ctx(g).status('死生之爐'));assert.equal(ctx(g).char.vars.spirit,0);});
test('絲柯克兩種爆發及蛇之狡謀消耗',()=>{const g=game(['skirk','aino','diluc']);const c=ctx(g);c.char.vars.serpent=7;cast(g,2);assert.equal(g.players[1].chars[0].hp,92);assert.equal(g.players[1].chars[1].hp,96);assert.equal(c.char.vars.serpent,0);c.addStatus('七相一閃');g.turn=0;assert(E.legalActions(g,0).some(a=>a.type==='skill'&&a.skill===3));assert(!E.legalActions(g,0).some(a=>a.type==='skill'&&a.skill===2));cast(g,3);});
test('哥倫比婭被擊倒後整局月反應轉化仍有效',()=>{const g=game(['columbina','aino','diluc']);const p=g.players[0];const enemy=new E.Ctx(g,g.players[1],g.players[1].chars[0],null,null);enemy.damage(99,'physical',p.chars[0]);assert.equal(p.chars[0].alive,false);assert(E.act(g,0,{type:'active',to:1}));g.players[1].chars[0].aura=['electro'];const d=ctx(g,1).damage(1,'hydro');assert.equal(d.reaction,'lunarCharged');assert(p.summons.some(e=>e.name==='雷暴雲'));});
test('敵方身上的持續傷害仍歸施加方並套用我方增傷',()=>{const g=game(['la-signora','furina','aino']);const c=ctx(g);const target=g.players[1].chars[0];c.addStatus('嚴寒',target);ctx(g,1).addCombat('狂歡值');E.dispatch(g,'endPhase',{},0);assert.equal(target.hp,97);const dmg=E.takeEvents(g).find(e=>e.t==='damage');assert.equal(dmg.from.who,0);});

test('若陀龍王四種汲取技能均可實際施放',()=>{for(const [j,el]of ['cryo','hydro','pyro','electro'].entries()){const g=game(['azhdaha','aino','diluc']);g.players[1].chars[0].aura=[el];cast(g,1);g.players[0].dice=Array(16).fill(6);cast(g,j+2);assert.equal(g.players[1].chars[0].hp,92);}});
test('女士火形態三個技能均可實際施放',()=>{for(const i of [3,4,5]){const g=game(['la-signora','aino','diluc']);ctx(g).char.energy=2;cast(g,2);ctx(g).char.energy=2;g.players[0].dice=Array(16).fill(6);cast(g,i);assert(E.takeEvents(g).some(e=>e.t==='skill'&&e.name===ctx(g).char.def.skills[i].name));}});
test('杜林普攻切換後能施放晦暗爆發並在宣告結束觸發',()=>{const g=game(['durin','aino','diluc']);cast(g,0);ctx(g).char.energy=2;cast(g,3);assert(ctx(g).find('晦暗之拒'));g.turn=0;assert(E.act(g,0,{type:'end'}));assert.equal(ctx(g).find('晦暗之拒'),null);assert.equal(g.players[1].chars[0].hp,91);});
test('場力裝置爆發不觸發低重力換人，下次普攻才觸發',()=>{const g=game(['experimental-field-generator','aino','diluc']);ctx(g).char.energy=2;cast(g,2);assert.equal(g.players[0].active,0);g.players[0].dice=Array(16).fill(6);cast(g,0);assert.equal(g.players[0].active,1);assert(ctx(g).status('迴避'));});
test('疾馳準備完成後的回骰在施放者被擊倒後仍保留',()=>{const g=game(['mavuika','aino','diluc']);const c=ctx(g);c.prepare('馳輪車 · 疾馳');g.turn=1;assert(E.act(g,1,{type:'skill',skill:0}));assert(c.find('馳輪車 · 疾馳（生效中）'));new E.Ctx(g,g.players[1],g.players[1].chars[0],null,null).damage(99,'physical',c.char);assert(E.act(g,0,{type:'active',to:1}));g.players[0].dice=[];E.dispatch(g,'actionPhaseStart',{},0);assert.equal(g.players[0].dice.length,2);assert.equal(c.find('馳輪車 · 疾馳（生效中）'),null);});
/* 事件骰子（貼的是裝備貼紙，js/tcg/engine.js 的 EQUIPS）：六面都貼同一張就一定擲到那張 */
function diceGame(own,opp,names=['diluc','aino','fischl']){
 const g=E.createGame({players:[{chars:names.map(path),deck:E.GENERIC_DECK,eventDice:own},{chars:Array(3).fill('Test/Dummy'),deck:E.GENERIC_DECK,eventDice:opp}],rand:seeded(7)});
 E.beginMatch(g);for(const who of [0,1])assert(E.act(g,who,{type:'active',to:0}));E.takeEvents(g);return g;}
const six=id=>Array(6).fill(id);
const rollStickers=(own,opp,setup=()=>{})=>{const g=diceGame(own,opp);E.rollPhase(g);setup(g);E.startActionPhase(g);return g;};
test('事件骰子：兩顆各六面一起擲、全空白的也擲（擲到空白面沒有效果）、重擲只換選到的那顆',()=>{
 const g=diceGame([six(null),['gamblers-earrings','instructors-cap',null,null,'gilded-dreams',null]],[six('gamblers-earrings'),six('instructors-cap')]);
 assert.equal(g.players[0].eventDice.length,2);assert.equal(g.players[1].eventDice.length,2);
 E.rollPhase(g);const ev=E.takeEvents(g).filter(e=>e.t==='eventDice');assert.deepEqual(ev.map(e=>e.who),[0,1]);assert(g.players[0].eventDice.every(d=>d.face>=0&&d.face<6));
 assert(g.players[1].eventDice.every(d=>d.face>=0&&d.face<6));const keep=g.players[1].eventDice[0].face;
 assert.equal(E.rerollEventDice(g,1,[1]).length,1);assert.equal(g.players[1].eventDice[0].face,keep);
 const re=E.takeEvents(g).find(e=>e.t==='eventDice');assert.equal(re.op,'reroll');assert.deepEqual(re.dice,[1]);});
test('事件骰子擲到裝備：擲骰階段就撕下來（那一面變空白），進入行動階段時入場，先手方先，比行動階段開始還早',()=>{
 const g=rollStickers([six('gamblers-earrings')],[six('instructors-cap')]);const ev=E.takeEvents(g);
 assert.equal(g.players[0].eventDice[0].faces.filter(Boolean).length,5);assert.equal(g.players[1].eventDice[0].faces.filter(Boolean).length,5);
 const order=ev.filter(e=>e.t==='equipEnter'||e.t==='phase').map(e=>e.t==='equipEnter'?e.who+':'+e.name:e.phase);
 assert.deepEqual(order,['0:賭徒的耳環','1:教官的帽子','action']);assert.equal(g.players[0].dice.length,8);});
test('貼紙上限：武器、聖遺物最多 2 面，天賦 1 面（兩顆合計）；超過、或這副牌組用不了就不能出戰',()=>{
 const chars=['diluc','aino','fischl'].map(path),one=id=>[id,null,null,null,null,null];
 assert.equal(E.eventDiceProblem([six(null),six(null)],chars),'');assert.equal(E.eventDiceProblem([one('gamblers-earrings'),one('gamblers-earrings')],chars),'');
 assert.equal(E.eventDiceProblem([['gamblers-earrings','gamblers-earrings',null,null,null,null],one('gamblers-earrings')],chars),'「賭徒的耳環」最多只能貼2面');
 assert.equal(E.eventDiceProblem([one('magic-guide')],chars),'牌組中包含無法出戰的卡牌');
 assert.deepEqual(E.copyEventDice([['supply','gamblers-earrings']]),[one(null).map((x,k)=>k===1?'gamblers-earrings':null),six(null)]);
 for(const [id,s]of Object.entries(E.EQUIPS))assert.equal(s.max,s.kind==='talent'?1:2,id);});
test('AI 重擲朝上是空白面的事件骰子（擲到的貼紙已經撕下來裝上，那一面也是空白）',()=>{
 const g=diceGame([six('gamblers-earrings'),six(null)],null);E.rollPhase(g);E.takeEvents(g);const p=g.players[0];assert.equal(p.equipQueue.length,1);
 E.aiReroll(g,0);const ev=E.takeEvents(g);assert.deepEqual(ev.find(e=>e.t==='eventDice').dice,[0,1]);
 assert(p.chars.some(ch=>ch.equips.some(e=>e.name==='賭徒的耳環')));assert.equal(p.equipQueue.length,0);});
test('雙方都有事件骰子的 AI 對局打得完',()=>{for(const seed of [3,11,29]){const g=playMatch(['diluc','aino','fischl'].map(path),['furina','lauma','chasca'].map(path),seed);assert(g.winner!==null||g.round===15);}});
console.log(`\n${passed} passed; ${failed} failed`);process.exitCode=failed?1:0;
