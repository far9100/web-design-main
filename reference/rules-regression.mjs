import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { E, seeded, playMatch } from './rules-test.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
let passed=0,failed=0;
function test(name,fn){try{fn();passed++;console.log('✓ '+name);}catch(e){failed++;console.error('✗ '+name+'\n'+e.stack);}}
const path=n=>'Invokation/'+n;
function game(names=['Aino','Diluc','Fischl']){
 const g=E.createGame({players:[{chars:names.map(path),deck:E.GENERIC_DECK},{chars:Array(3).fill('Test/Dummy'),deck:E.GENERIC_DECK}],rand:seeded(7)});
 E.beginMatch(g);for(const who of [0,1])assert(E.act(g,who,{type:'active',to:0}));E.rollPhase(g);E.startActionPhase(g);
 g.players[0].dice=Array(16).fill(6);E.takeEvents(g);return g;
}
const ctx=(g,i=0)=>new E.Ctx(g,g.players[0],g.players[0].chars[i],null,{scope:g.players[0].chars[i].path});
function cast(g,i){g.turn=0;assert(E.act(g,0,{type:'skill',skill:i}));}
const card=(g,c,name)=>{const x=c.createCard(name);assert(x);return x;};
function play(g,x,target){g.turn=0;assert(E.act(g,0,{type:'card',uid:x.uid,...(target==null?{}:{target})}));}

test('147個角色都有可執行規則',()=>assert.equal(Object.keys(E.CHAR_RULES).filter(x=>x.startsWith('Invokation/')).length,147));
test('逐項核對全角色技能費用（含元素與充能）',()=>{
 const bad=[];for(const [p,def]of Object.entries(E.CHAR_RULES)){if(!p.startsWith('Invokation/'))continue;
 let wiki;new Function('SKILLS',readFileSync(resolve(root,'art',p,'skills.js'),'utf8'))(x=>wiki=x);
 const norm=s=>s.replace(/[\s·・•]/g,'');const nth={};
 for(const s of def.skills.filter(s=>!s.prepared&&s.type!=='passive')){
 const candidates=wiki.filter(w=>w.kind===s.type||(!w.kind&&s.type==='burst'&&/^元素爆發/.test(w.label||'')));
 const w=wiki.find(w=>norm(w.title)===norm(s.name))||candidates[nth[s.type]||0];nth[s.type]=(nth[s.type]||0)+1;
 // HoYoWiki已知缺漏：哥倫比婭未列3充能、藍硯把2充能誤標為無色骰。
 const corrected = p===path('Columbina')&&s.type==='burst' ? [['hydro',3],['energy',3]] : p===path('Lan_Yan')&&s.type==='burst' ? [['anemo',3],['energy',2]] : w?.cost||[];
 if(w&&JSON.stringify(s.cost||[])!==JSON.stringify(corrected))bad.push(p+'/'+s.name+': '+JSON.stringify(s.cost)+' vs '+JSON.stringify(w.cost));
 }}assert.deepEqual(bad,[]);
});
test('所有數字骰可支付不同元素技能費用',()=>{const g=game(['Diluc','Aino','Fischl']);g.players[0].dice=[1,2,3];cast(g,1);assert.equal(g.players[0].dice.length,0);assert.equal(g.players[1].chars[0].hp,96);});
test('費用預覽不消耗減費狀態',()=>{const g=game(['Wayward_Hermetic_Spiritspeaker','Aino','Diluc']);ctx(g).addStatus('戰鬥計劃');for(let i=0;i<3;i++)E.legalActions(g,0);assert.equal(ctx(g).status('戰鬥計劃').usage,1);cast(g,0);assert.equal(g.players[0].dice.length,14);assert.equal(ctx(g).status('戰鬥計劃'),null);});
test('水泡裝給其他角色後確實準備1個行動輪',()=>{const g=game(['Diluc','Hydro_Hilichurl_Rogue','Aino']);const c=ctx(g,1);c.equip('水泡史萊姆',g.players[0].chars[0]);g.turn=0;assert(E.act(g,0,{type:'technique'}));assert.equal(g.players[1].chars[0].hp,99);assert(ctx(g).status('準備技能'));assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(g.players[1].chars[0].hp,98);assert(g.players[1].chars[0].statuses.some(e=>e.name==='水泡圍困'));assert.equal(ctx(g).status('準備技能'),null);});
test('水泡準備期間被強制換下即中斷',()=>{const g=game(['Diluc','Hydro_Hilichurl_Rogue','Aino']);ctx(g,1).equip('水泡史萊姆',g.players[0].chars[0]);assert(E.act(g,0,{type:'technique'}));ctx(g).switchNext();assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(g.players[1].chars[0].hp,99);assert.equal(g.players[0].chars[0].statuses.some(e=>e.name==='準備技能'),false);});
test('準備技能不再獲得充能或觸發使用技能後',()=>{const g=game(['Candace','Aino','Diluc']);const c=ctx(g);c.equip({name:'測試',kind:'equip',afterSkill(c,e){if(e.char===c.char)c.gainDice(1);}});cast(g,1);assert.equal(c.char.energy,1);const dice=c.dice;assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(c.char.energy,1);assert.equal(c.dice,dice);assert.equal(g.players[1].chars[0].hp,96);});
test('賦能觸發愛諾充能，每回合1次',()=>{const g=game();const c=ctx(g);assert(c.empower(c.hand[0]));assert.equal(c.char.energy,1);assert(c.empower(c.hand[1]));assert.equal(c.char.energy,1);assert.equal(c.empower(c.hand[0]),false);});
test('愛諾召喚物存在時賦能改為增加次數',()=>{const g=game();const c=ctx(g);const duck=c.summon('冷靜一下鴨');c.empower(c.hand[0]);assert.equal(duck.usage,3);assert.equal(c.char.energy,0);});
test('有賦能手牌時愛諾戰技造成3水傷',()=>{const g=game();ctx(g).empower(ctx(g).hand[0]);cast(g,1);assert.equal(g.players[1].chars[0].hp,96);assert(ctx(g).find('敏捷切換'));});
test('愛諾天賦可正常打出、施放爆發、反應賦能',()=>{const g=game();const c=ctx(g);const t=card(g,c,'天才之為構造之責任');c.char.energy=2;play(g,t,0);assert.equal(c.char.energy,0);assert(c.find('冷靜一下鴨'));g.players[1].chars[0].aura=['electro'];g.players[0].dice=Array(16).fill(6);cast(g,1);assert(c.hand.some(x=>x.vars.empowered));assert.equal(c.find('冷靜一下鴨').usage,3);assert.equal(g.players[1].chars[0].hp,92);});
test('愛諾天賦充能不足時不可打出',()=>{const g=game();const t=card(g,ctx(g),'天才之為構造之責任');assert.equal(E.legalActions(g,0).some(a=>a.type==='card'&&a.uid===t.uid),false);});
test('希諾寧易傷整個回合多次生效',()=>{const g=game(['Xilonen','Aino','Diluc']);const c=ctx(g);c.enterNightsoul(2);E.dispatch(g,'actionPhaseStart',{},0);const debuff=g.players[1].combat.find(e=>e.name==='受到的岩元素傷害增加');assert(debuff);c.damage(1,'geo');c.damage(1,'geo');assert.equal(g.players[1].chars[0].hp,95);assert.equal(debuff.duration,1);assert(!debuff.removed);g.turn=0;E.act(g,0,{type:'end'});E.act(g,1,{type:'end'});assert(debuff.removed);});
test('浮彩有6種實際強化，沒有自訂治療或生骰',()=>{const d=E.CHAR_RULES[path('Wayward_Hermetic_Spiritspeaker')];assert.equal(Object.keys(d.entities).filter(x=>x.startsWith('浮彩 · ')).length,6);assert(!Object.keys(d.entities).some(x=>/治療|元素骰/.test(x)));});
test('浮彩同時結算護盾、冰傷、分身、抽牌、戰鬥計劃、減費',()=>{const g=game(['Wayward_Hermetic_Spiritspeaker','Aino','Diluc']);const c=ctx(g);for(const key of ['冰凌','多重','實像','支柱','堅冰','迅影'])c.addCombat('浮彩 · '+key);const x=card(g,c,'浮彩');const n=c.hand.length;play(g,x);assert.equal(c.find('護盾').usage,3);assert.equal(g.players[1].chars[0].hp,98);assert.equal(c.find('浮彩分身').vars.damage,1);assert.equal(c.hand.length,n);assert.equal(c.status('戰鬥計劃').usage,1);assert(c.hand.some(x=>x.reduce===1));assert.equal(g.players[0].dice.length,14);});
test('浮彩前4次戰技可選強化，之後僅傷害和入庫',()=>{const g=game(['Wayward_Hermetic_Spiritspeaker','Aino','Diluc']);for(let i=0;i<5;i++){g.players[0].dice=Array(16).fill(6);cast(g,1);if(i<4){assert.equal(g.pending[0].options.length,3);assert(E.act(g,0,{type:'pick',option:0}));}else assert.equal(g.pending.length,0);}});
test('刻晴雷楔切換、免費戰技、充能、附魔，不重複生成',()=>{const g=game(['Aino','Keqing','Diluc']);const c=ctx(g,1);const x=card(g,c,'雷楔');play(g,x);const ch=g.players[0].chars[1];assert.equal(g.players[0].active,1);assert.equal(ch.energy,1);assert.equal(g.players[0].dice.length,13);assert(c.status('雷元素附魔'));assert(!c.hand.some(x=>c.cardName(x)==='雷楔'));});
test('奈芙爾幻戲不獲得充能',()=>{const g=game(['Nefer','Aino','Diluc']);const c=ctx(g);const x=card(g,c,'誑言之核');play(g,x);assert.equal(c.char.energy,0);assert.equal(g.players[1].chars[0].hp,95);});
test('芙寧娜切換形態保留召喚物次數',()=>{const g=game(['Furina','Aino','Diluc']);const c=ctx(g);c.summon('沙龍成員',{usage:3});play(g,c.hand.find(x=>c.cardName(x)==='聖俗雜座'));assert.equal(c.char.vars.form,'芒性');assert.equal(c.find('眾水的歌者').usage,3);assert.equal(c.find('沙龍成員'),null);});
test('若陀龍王汲取後才顯示對應技能',()=>{const g=game(['Azhdaha','Aino','Diluc']);g.players[1].chars[0].aura=['hydro'];cast(g,1);g.turn=0;const legal=E.legalActions(g,0).filter(a=>a.type==='skill').map(a=>ctx(g).char.def.skills[a.skill].name);assert(legal.includes('洪流重斥'));assert(!legal.includes('霜刺破襲'));});
test('女士冰火形態切換後可用技能更新',()=>{const g=game(['La_Signora','Aino','Diluc']);ctx(g).char.energy=2;cast(g,2);g.turn=0;assert.equal(ctx(g).char.element,'pyro');const list=E.legalActions(g,0).filter(a=>a.type==='skill').map(a=>a.skill);assert(list.includes(3));assert(!list.includes(0));});
test('不能以active行動跳過正常切換費用',()=>{const g=game();assert.equal(E.act(g,0,{type:'active',to:1}),false);assert.equal(g.players[0].active,0);});
test('挑選拒絕越界索引且保留待選資料',()=>{const g=game();ctx(g).pick(['a','b'],()=>{});assert.equal(E.act(g,0,{type:'pick',option:99}),false);assert.equal(g.pending.length,1);assert(E.act(g,0,{type:'pick',option:1}));});
test('絲柯克回骰裝備對局不再無限循環（原失敗種子54604）',()=>{const g=playMatch(['Barbara','Chevreuse','Ganyu'].map(path),['Neuvillette','Skirk','Xiao'].map(path),54604);assert(g.winner!==null||g.round===15);});

test('死生之爐阻止夜魂消耗並消耗對應可用次數',()=>{const g=game(['Mavuika','Chasca','Aino']);const c=ctx(g);const furnace=c.addStatus('死生之爐');const ch=ctx(g,1);ch.enterNightsoul(2);ch.equip('靈槍 · 儀式杖');g.players[0].active=1;assert(E.act(g,0,{type:'technique'}));assert.equal(ch.nightsoul(),2);assert.equal(furnace.usage,1);assert.equal(c.char.vars.spirit,0);g.turn=0;assert(E.act(g,0,{type:'technique'}));assert(furnace.removed);assert.equal(ch.nightsoul(),2);g.turn=0;g.players[0].dice=Array(8).fill(6);assert(E.act(g,0,{type:'technique'}));assert.equal(ch.nightsoul(),1);assert.equal(c.char.vars.spirit,1);});
test('死生之爐普通攻擊加成限定我方且使用次數正確',()=>{const g=game(['Mavuika','Aino','Diluc']);ctx(g).addStatus('死生之爐');cast(g,0);assert.equal(g.players[1].chars[0].hp,96);assert.equal(ctx(g).status('死生之爐').usage,1);assert(E.act(g,1,{type:'skill',skill:0}));assert.equal(ctx(g).status('死生之爐').usage,1);});
test('瑪薇卡滿戰意爆發造成6傷並生成死生之爐',()=>{const g=game(['Mavuika','Aino','Diluc']);ctx(g).char.vars.spirit=6;cast(g,2);assert.equal(g.players[1].chars[0].hp,93);assert(ctx(g).status('死生之爐'));assert.equal(ctx(g).char.vars.spirit,0);});
test('絲柯克兩種爆發及蛇之狡謀消耗',()=>{const g=game(['Skirk','Aino','Diluc']);const c=ctx(g);c.char.vars.serpent=7;cast(g,2);assert.equal(g.players[1].chars[0].hp,92);assert.equal(g.players[1].chars[1].hp,96);assert.equal(c.char.vars.serpent,0);c.addStatus('七相一閃');g.turn=0;assert(E.legalActions(g,0).some(a=>a.type==='skill'&&a.skill===3));assert(!E.legalActions(g,0).some(a=>a.type==='skill'&&a.skill===2));cast(g,3);});
test('哥倫比婭被擊倒後整局月反應轉化仍有效',()=>{const g=game(['Columbina','Aino','Diluc']);const p=g.players[0];const enemy=new E.Ctx(g,g.players[1],g.players[1].chars[0],null,null);enemy.damage(99,'physical',p.chars[0]);assert.equal(p.chars[0].alive,false);assert(E.act(g,0,{type:'active',to:1}));g.players[1].chars[0].aura=['electro'];const d=ctx(g,1).damage(1,'hydro');assert.equal(d.reaction,'lunarCharged');assert(p.summons.some(e=>e.name==='雷暴雲'));});
test('敵方身上的持續傷害仍歸施加方並套用我方增傷',()=>{const g=game(['La_Signora','Furina','Aino']);const c=ctx(g);const target=g.players[1].chars[0];c.addStatus('嚴寒',target);ctx(g,1).addCombat('狂歡值');E.dispatch(g,'endPhase',{},0);assert.equal(target.hp,97);const dmg=E.takeEvents(g).find(e=>e.t==='damage');assert.equal(dmg.from.who,0);});

test('若陀龍王四種汲取技能均可實際施放',()=>{for(const [j,el]of ['cryo','hydro','pyro','electro'].entries()){const g=game(['Azhdaha','Aino','Diluc']);g.players[1].chars[0].aura=[el];cast(g,1);g.players[0].dice=Array(16).fill(6);cast(g,j+2);assert.equal(g.players[1].chars[0].hp,92);}});
test('女士火形態三個技能均可實際施放',()=>{for(const i of [3,4,5]){const g=game(['La_Signora','Aino','Diluc']);ctx(g).char.energy=2;cast(g,2);ctx(g).char.energy=2;g.players[0].dice=Array(16).fill(6);cast(g,i);assert(E.takeEvents(g).some(e=>e.t==='skill'&&e.name===ctx(g).char.def.skills[i].name));}});
test('杜林普攻切換後能施放晦暗爆發並在宣告結束觸發',()=>{const g=game(['Durin','Aino','Diluc']);cast(g,0);ctx(g).char.energy=2;cast(g,3);assert(ctx(g).find('晦暗之拒'));g.turn=0;assert(E.act(g,0,{type:'end'}));assert.equal(ctx(g).find('晦暗之拒'),null);assert.equal(g.players[1].chars[0].hp,91);});
test('場力裝置爆發不觸發低重力換人，下次普攻才觸發',()=>{const g=game(['Experimental_Field_Generator','Aino','Diluc']);ctx(g).char.energy=2;cast(g,2);assert.equal(g.players[0].active,0);g.players[0].dice=Array(16).fill(6);cast(g,0);assert.equal(g.players[0].active,1);assert(ctx(g).status('迴避'));});
test('疾馳準備完成後的回骰在施放者被擊倒後仍保留',()=>{const g=game(['Mavuika','Aino','Diluc']);const c=ctx(g);c.prepare('馳輪車 · 疾馳');g.turn=1;assert(E.act(g,1,{type:'skill',skill:0}));assert(c.find('馳輪車 · 疾馳（生效中）'));new E.Ctx(g,g.players[1],g.players[1].chars[0],null,null).damage(99,'physical',c.char);assert(E.act(g,0,{type:'active',to:1}));g.players[0].dice=[];E.dispatch(g,'actionPhaseStart',{},0);assert.equal(g.players[0].dice.length,2);assert.equal(c.find('馳輪車 · 疾馳（生效中）'),null);});
console.log(`\n${passed} passed; ${failed} failed`);process.exitCode=failed?1:0;
