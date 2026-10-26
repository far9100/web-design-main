import fs from 'node:fs';
import {E,seeded} from './rules-test.mjs';
import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)), '..');let checked=0,skip=0,bad=[];
for(const [path,def]of Object.entries(E.CHAR_RULES)){
 if(!path.startsWith('Invokation/'))continue;
 let wiki;new Function('SKILLS',fs.readFileSync(`${root}/art/${path}/skills.js`,'utf8'))(x=>wiki=x);
 const norm=s=>s.replace(/[\s·・•]/g,'');const nth={};
 for(let i=0;i<def.skills.length;i++){
  const s=def.skills[i];if(s.prepared||s.type==='passive')continue;
  const pool=wiki.filter(w=>w.kind===s.type);const w=wiki.find(w=>norm(w.title)===norm(s.name))||pool[nth[s.type]||0];nth[s.type]=(nth[s.type]||0)+1;
  const m=w&&w.text.match(/^(?:造成|Deals? )(\d+)(?:點| )((?:[冰水火雷風岩草]元素|物理|穿透)傷害|(?:Physical|Piercing|Cryo|Hydro|Pyro|Electro|Anemo|Geo|Dendro) DMG)[。.,，]/);
  if(!m){skip++;continue;}
  const g=E.createGame({players:[{chars:[path,'Test/Dummy','Test/Dummy'],deck:E.GENERIC_DECK},{chars:Array(3).fill('Test/Dummy'),deck:E.GENERIC_DECK}],rand:seeded(1)});
  E.beginMatch(g);E.act(g,0,{type:'active',to:0});E.act(g,1,{type:'active',to:0});E.rollPhase(g);E.startActionPhase(g);g.players[0].dice=Array(15).fill(6);g.players[0].chars[0].energy=g.players[0].chars[0].maxEnergy;E.takeEvents(g);
  if(!E.legalActions(g,0).some(a=>a.type==='skill'&&a.skill===i)){skip++;continue;}
  let d;new E.Ctx(g,g.players[0],g.players[0].chars[0],null,null).equip({name:'oracle',kind:'equip',damageTarget(c,x){if(!d&&x.by===c.char&&x.target===c.oppActive)d={value:x.base,element:x.element};}});
  if(path==='Invokation/Abyss_Lector_Violet_Lightning')g.players[1].chars[0].energy=2;
  E.act(g,0,{type:'skill',skill:i});E.takeEvents(g);
  const elements={'物理傷害':'physical','穿透傷害':'piercing','冰元素傷害':'cryo','水元素傷害':'hydro','火元素傷害':'pyro','雷元素傷害':'electro','風元素傷害':'anemo','岩元素傷害':'geo','草元素傷害':'dendro'};
  const el=elements[m[2]]||m[2].split(' ')[0].toLowerCase();
  // 遊戲改版後和 wiki（art/*/skills.js）不同、以錄影為準的數值：路徑/技能 → [傷害, 元素]（來源寫在角色規則檔的註解）
  const override={'Invokation/Lauma/聖言述詠 · 終宵永眠':[2,'dendro']}[path+'/'+s.name];
  if(override){m[1]=String(override[0]);}
  checked++;if(!d||d.value!==Number(m[1])||d.element!==el)bad.push({path,name:s.name,expected:[Number(m[1]),el],actual:d&&[d.value,d.element],text:w.text});
 }
}
console.log(JSON.stringify({checked,skip,bad},null,2));


assert.equal(checked,382);assert.deepEqual(bad,[]);
