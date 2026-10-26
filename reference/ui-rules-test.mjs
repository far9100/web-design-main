import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const E=new Function(['const window={};const location={search:"?profile=video"};const MATCH={};',read('card-index.js'),'const CARD_INDEX=window.CARD_INDEX;',read('tcg-data.js'),read('js/tcg/engine.js'),read('js/tcg/action-cards.js'),read('tcg-decks.js'),read('js/tcg/content.js'),...fs.readdirSync(path.join(root,'js/tcg/chars')).filter(x=>x.endsWith('.js')).map(f=>'{'+read('js/tcg/chars/'+f)+'}'),'return {TCG,TCG_DECKS,VIDEO_PROFILE,CARD_RULES,createGame,beginMatch,redraw,takeEvents,act,rollPhase,startActionPhase,legalActions,Ctx,addEntity,dispatch,cardCost};'].join('\n'))();
let state=1;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
const mine=['Invokation/Furina','Invokation/Columbina','Invokation/Lauma'];const opp=E.VIDEO_PROFILE.opponent;const ownDeck=E.TCG_DECKS.decks[3].actions.flatMap(([id,n])=>Array(n).fill(id));
function game(chars=mine,deck=ownDeck){return E.createGame({players:[{chars,deck},{chars:opp,deck:ownDeck}],first:0,rand,dice:8});}
for(const deck of E.TCG_DECKS.decks.slice(0,4)){
 assert.equal(deck.actions.reduce((n,[,v])=>n+v,0),30);
 for(const[id,n]of deck.actions){assert(E.CARD_RULES[id],id);assert(n<=(E.CARD_RULES[id].legend?1:2));assert(!/golden-star|woven-wind|lyney-hat|moon-proof/.test(id));}
}
for(let i=0;i<100;i++){const g=game();E.beginMatch(g);assert(g.players[0].hand.some(c=>c.id==='another-moon'));assert.equal(g.players[0].hand.length,5);assert.equal(g.players[0].deck.length,25);}
const g=game();E.beginMatch(g);E.VIDEO_PROFILE.arrange(g);assert.deepEqual(g.players[0].hand.map(c=>c.id),E.VIDEO_PROFILE.opening);
const old=g.players[1].hand.slice(-3).map(c=>c.uid);E.redraw(g,1,old);assert.equal(g.players[1].hand.length,5);assert(!g.players[1].hand.some(c=>old.includes(c.uid)));assert.equal(g.players[1].deck.length,25);
E.takeEvents(g);E.act(g,0,{type:'active',to:2});E.act(g,1,{type:'active',to:0});E.rollPhase(g);const dice=[...g.players[0].dice];E.takeEvents(g);E.startActionPhase(g);const events=E.takeEvents(g);
assert.equal(events.filter(e=>e.t==='banner').length,4);
assert.equal(events.filter(e=>e.t==='card'&&e.op==='toDeck'&&e.id==='Invokation/Chasca#追影彈').length,6);
assert(g.players[0].supports.some(e=>e.name==='元素變化：綻放祝福'));
assert.deepEqual(g.players[0].dice,dice);assert.equal(g.players[0].dice.length,8);
assert.equal(events.filter(e=>e.t==='card'&&e.op==='transform').length,1);
assert(g.players[0].hand.some(c=>c.id==='Invokation/Furina#聖俗雜座'));
const count=g.players[0].supports.length;E.startActionPhase(g);assert.equal(g.players[0].supports.length,count);
// 實際天賦出牌：受出戰角色限制，裝備後立刻使用戰技並交出行動。
for(const[id,chars]of [['talent-wanderer',['Invokation/Wanderer',...mine.slice(0,2)]],['talent-kazuha',['Invokation/Kaedehara_Kazuha',...mine.slice(0,2)]]]){
 const t=game(chars,[id,...ownDeck]);E.beginMatch(t);E.act(t,0,{type:'active',to:0});E.act(t,1,{type:'active',to:0});E.rollPhase(t);E.startActionPhase(t);let card=t.players[0].hand.find(c=>c.id===id);if(!card){card=t.players[0].deck.find(c=>c.id===id);t.players[0].deck.splice(t.players[0].deck.indexOf(card),1);t.players[0].hand.push(card);}const action=E.legalActions(t,0).find(a=>a.type==='card'&&a.uid===card.uid);assert(action,id);assert.equal(action.target,0);E.act(t,0,action);assert(t.players[0].chars[0].equips.some(e=>e.def.slot==='talent'));assert(t.players[0].chars[0].energy>=1);assert.equal(t.turn,1);
}
// 任意選骰可重擲兩次；保留的數字骰與骰數不被改成元素資料。
const beforeDice=[...g.players[0].dice];
E.CARD_RULES['toss-up'].play(new E.Ctx(g,g.players[0],g.players[0].chars[g.players[0].active],null,{}));
assert.equal(g.pending[0].options[0].left,2);
E.act(g,0,{type:'pick',option:0,values:[beforeDice[0]]});
assert.equal(g.pending[0].options[0].left,1);
const afterFirst=[...g.players[0].dice];E.act(g,0,{type:'pick',option:0,values:[]});
assert.equal(g.pending.length,0);assert.deepEqual(g.players[0].dice,afterFirst);assert.equal(g.players[0].dice.length,beforeDice.length);
const handBefore=g.players[0].hand.length;const diceBefore=[...g.players[0].dice];
E.CARD_RULES['countdown-3'].play(new E.Ctx(g,g.players[0],g.players[0].chars[g.players[0].active],null,{}));
assert.equal(g.players[0].hand.length,Math.min(10,handBefore+4));assert.deepEqual(g.players[0].dice,diceBefore);
console.log('PASS: 4 legal 30-card decks, 100 opening/legend draws, video fixture, opponent redraw, 4 passive banners, 6-card generation, bloom support conversion, numeric omni dice, both talent cards.');
