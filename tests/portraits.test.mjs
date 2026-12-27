import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPortraits} from '../public/portraits.mjs';
import {createVisualTracker} from '../public/classic-motion.mjs';
test('Classic portraits follow new actions, ignore replay and respect avatar choices',()=>{
 globalThis.matchMedia=()=>({matches:false});
 const seats=['a','b'].map(motionPlayer=>({dataset:{motionPlayer},querySelector(){return this}}));
 globalThis.document={querySelectorAll:()=>seats};
 const engine=createPortraits(createVisualTracker(),()=>true);
 const s={code:'x',round:1,phase:'playing',serverTime:100,visuals:[]};
 engine.update(s);
 for(const kind of ['transfer','attack','skip','nope','explode']){
  s.visuals.push({kind,actor:'a',target:'b',at:100,id:kind});
  engine.update(s);
  assert.equal(seats[0].dataset.mood,['transfer','explode'].includes(kind)?'shock':'play');
  if(kind==='attack')assert.equal(seats[1].dataset.mood,'shock');
  engine.destroy();seats[0].dataset.mood='idle';engine.update(s);assert.equal(seats[0].dataset.mood,'idle');
 }
 for(let avatarId=20;avatarId<24;avatarId++)assert.match(engine.face({avatarId},true),/data-mood="win"/);
 assert.match(engine.face({avatarId:23,id:'a'}),/data-mood="idle"/);
 assert.equal(engine.face({avatarId:23,photoKey:'photo'}),'');
 assert.equal(engine.face({avatarId:1}),'');
});

test('all four table strips and profile GIFs cover the 27-pose cycle',()=>{
 const css=readFileSync(new URL('../public/classic-v2.css',import.meta.url),'utf8');
 assert.match(css,/background-size:2700% 100%/);
 assert.match(css,/comic-cycle 43\.2s steps\(27,end\)/);
 assert.match(css,/calc\(100% \* var\(--pose\) \/ 26\)/);
 for(const name of ['Charles','Rahman','Ranjith','Vamsi']){
  const asset=ext=>readFileSync(new URL('../game/portraits/'+name+'.'+ext,import.meta.url));
  const strip=asset('webp');
  assert.equal(strip.toString('ascii',12,16),'VP8X');
  assert.equal(strip.readUIntLE(24,3)+1,27*176);
  assert.equal(strip.readUIntLE(27,3)+1,176);
  const controls=asset('gif').toString('latin1').match(/\x21\xf9\x04[\s\S]\xa0\x00/g);
  assert.equal(controls?.length,27,name);
 }
});
