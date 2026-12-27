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
