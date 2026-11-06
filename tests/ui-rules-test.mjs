import assert from 'node:assert/strict';
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const E=new Function(['const window={};const location={search:"?profile=video"};const MATCH={};',read('data/card-index.js'),'const CARD_INDEX=window.CARD_INDEX;',read('data/tcg-data.js'),read('js/tcg/engine.js'),read('js/tcg/action-cards.js'),read('data/tcg-decks.js'),read('js/tcg/content.js'),...fs.readdirSync(path.join(root,'js/tcg/chars')).filter(x=>x.endsWith('.js')).map(f=>'{'+read('js/tcg/chars/'+f)+'}'),'return {TCG,TCG_DECKS,VIDEO_PROFILE,CARD_RULES,createGame,beginMatch,redraw,takeEvents,act,rollPhase,startActionPhase,legalActions,Ctx,addEntity,dispatch,cardCost};'].join('\n'))();
let state=1;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
const mine=['invokation/furina','invokation/columbina','invokation/lauma'];const opp=E.VIDEO_PROFILE.opponent;const ownDeck=E.TCG_DECKS.decks[0].actions.flatMap(([id,n])=>Array(n).fill(id));
function game(chars=mine,deck=ownDeck){return E.createGame({players:[{chars,deck},{chars:opp,deck:ownDeck}],first:0,rand,dice:8});}
// 行動牌全部拿掉：牌組只有角色、行動牌是空的，開局不抓牌，卡牌資料也是空的
for(const deck of E.TCG_DECKS.decks){assert.equal(deck.actions.length,0);}
assert.equal(Object.keys(E.TCG.cards).length,0);
for(let i=0;i<100;i++){const g=game();E.beginMatch(g);assert.equal(g.players[0].hand.length,0);assert.equal(g.players[0].deck.length,0);}
const g=game();E.beginMatch(g);
E.takeEvents(g);E.act(g,0,{type:'active',to:2});E.act(g,1,{type:'active',to:0});E.rollPhase(g);const dice=[...g.players[0].dice];E.takeEvents(g);E.startActionPhase(g);const events=E.takeEvents(g);
assert.equal(events.filter(e=>e.t==='banner').length,4);
// 生成的牌直接使用：恰斯卡的 6 張追影彈各打一次（一張生成同名的那張不再使用），芙寧娜的聖俗雜座直接切換形態
assert.equal(events.filter(e=>e.t==='card'&&e.op==='play'&&e.auto&&e.id==='invokation/chasca#追影彈').length,6);
assert(events.some(e=>e.t==='card'&&e.op==='play'&&e.auto&&e.id==='invokation/furina#聖俗雜座'));
assert(!events.some(e=>e.t==='card'&&['draw','create','toDeck'].includes(e.op)));
assert(g.players.every(p=>!p.hand.length&&!p.deck.length));
assert.deepEqual(g.players[0].dice,dice);assert.equal(g.players[0].dice.length,8);
// 結束階段不抓牌
E.act(g,0,{type:'end'});E.act(g,1,{type:'end'});
assert(!E.takeEvents(g).some(e=>e.t==='card'&&e.op==='draw'));
assert(g.players.every(p=>!p.hand.length));
console.log('PASS: decks have no action cards, no opening/end-phase draws, generated cards auto-played (6 shadow shots, Furina form), 4 passive banners, numeric omni dice.');
