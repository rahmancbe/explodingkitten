import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,makePlayer,join,act,tick,view,newCard,REACTION_MS} from '../game/engine.mjs';
import {createVisualTracker} from '../public/classic-motion.mjs';
const now=1000000;
function game(){const p=makePlayer('A','a',now),r=createRoom('TEST',p,now);for(const name of ['B','C']){const q=makePlayer(name,name,now);q.ready=true;join(r,q,now);}act(r,p.id,{type:'start'},now);return r;}
function play(r,type,target){const c=newCard(type);r.players[0].hand.push(c);act(r,r.host,{type:'play',cards:[c.id],target},now);}
const resolve=r=>tick(r,now+REACTION_MS+1);
test('effects wait for resolution and cancelled actions emit no success animation',()=>{
 for(const type of ['attack','skip','shuffle','future','alter']){const r=game();play(r,type);assert.deepEqual(r.visuals.map(e=>e.kind),['play']);const q=r.players[1];q.hand.push(newCard('nope'));act(r,q.id,{type:'nope'},now);resolve(r);assert.deepEqual(r.visuals.map(e=>e.kind),['play','nope']);assert.equal(r.visuals.at(-1).restored,false);}
 const r=game();play(r,'targeted',r.players[2].id);resolve(r);assert.deepEqual(r.visuals.at(-1).target,r.players[2].id);assert.equal(r.visuals.at(-1).turns,2);
});
test('private draw, transfer, future and reinsertion data never enter visual events',()=>{
 const r=game();r.deck.unshift(newCard('exploding'));act(r,r.host,{type:'draw'},now);assert.deepEqual(r.visuals.map(e=>e.kind),['draw','defuse']);act(r,r.host,{type:'reinsert',position:0},now);assert.equal(r.visuals.at(-1).kind,'return');
 const f=game();play(f,'favor',f.players[1].id);resolve(f);const secret=f.players[1].hand[0];act(f,f.players[1].id,{type:'give',cardId:secret.id},now);const transfer=f.visuals.at(-1);assert.equal(transfer.kind,'transfer');assert.equal(transfer.actor,f.players[1].id);assert.equal(transfer.target,f.host);assert.equal(transfer.cardType,undefined);assert.ok(!JSON.stringify(transfer).includes(secret.id));
 const future=game();play(future,'future');resolve(future);const v=view(future,future.players[1].id,now+REACTION_MS+1);assert.equal(v.future,null);assert.equal(v.visuals.at(-1).count,3);assert.equal(v.visuals.at(-1).cards,undefined);
 for(const room of [r,f,future])for(const event of room.visuals)assert.ok(Object.keys(event).every(k=>['id','kind','actor','at','target','cardType','count','turns','restored'].includes(k)));
});
test('Nope restoration, skips, reorder, elimination and legacy rooms emit correct events',()=>{
 const r=game();delete r.visuals;play(r,'skip');r.players[1].hand.push(newCard('nope'));r.players[0].hand.push(newCard('nope'));act(r,r.players[1].id,{type:'nope'},now);act(r,r.host,{type:'nope'},now);assert.equal(r.visuals.at(-1).restored,true);resolve(r);assert.equal(r.visuals.at(-1).kind,'skip');
 const a=game();play(a,'alter');resolve(a);act(a,a.host,{type:'reorder',order:a.pending.cards.map(c=>c.id).reverse()},now);assert.equal(a.visuals.at(-1).kind,'alter');
 const x=game();x.players[0].hand=[];x.deck.unshift(newCard('exploding'));act(x,x.host,{type:'draw'},now);assert.equal(x.visuals.at(-1).kind,'explode');
});
test('tracker skips old events, duplicate polls, reconnects, room/round changes and disabled layouts',()=>{
 const tracker=createVisualTracker(),s={code:'A',round:1,phase:'playing',serverTime:100,visuals:[]};assert.deepEqual(tracker.update(s,true),[]);
 const e={id:'1',at:101,kind:'shuffle'};s.serverTime=101;s.visuals=[e];assert.deepEqual(tracker.update(s,true),[e]);assert.deepEqual(tracker.update(s,true),[]);
 s.visuals.push({id:'2',at:101});assert.deepEqual(tracker.update(s,false),[]);assert.deepEqual(tracker.update(s,true),[]);
 s.visuals.push({id:'3',at:101});s.serverTime=9000;assert.deepEqual(tracker.update(s,true),[]);
 s.round++;assert.deepEqual(tracker.update(s,true),[]);s.code='B';assert.deepEqual(tracker.update(s,true),[]);
 const fresh=createVisualTracker();assert.deepEqual(fresh.update(s,true),[]);
});

test('a resolved pair identifies the exact lost card privately, once, and expires',()=>{
 for(const cancel of [false,true]){
  const r=game(),a=r.players[0],b=r.players[1],c=r.players[2];
  const pair=[newCard('taco'),newCard('taco')],nope=newCard('nope');
  a.hand.push(...pair);b.hand.push(nope);
  const prior=[...b.hand],end=now+REACTION_MS+1;
  act(r,a.id,{type:'play',cards:pair.map(x=>x.id),target:b.id},now);
  assert.deepEqual(view(r,b.id,now).steals,[]);
  if(cancel)act(r,b.id,{type:'nope'},now);
  resolve(r);
  const losses=view(r,b.id,end).steals;
  const received=view(r,a.id,end).steals;
  assert.deepEqual(received,losses);
  assert.deepEqual(view(r,c.id,end).steals,[]);
  if(cancel){assert.deepEqual(losses,[]);continue;}
  const lost=prior.find(x=>!b.hand.some(y=>y.id===x.id));
  assert.equal(losses.length,1);
  assert.equal(losses[0].cardId,lost.id);
  assert.equal(losses[0].taker,a.id);
  assert.ok(a.hand.some(card=>card.id===received[0].cardId));
  assert.deepEqual(view(r,a.id,end+7000).steals,[]);
  a.hand=a.hand.filter(card=>card.id!==lost.id);
  assert.deepEqual(view(r,a.id,end+1).steals,[]);
  assert.ok(!JSON.stringify(view(r,c.id,end)).includes(lost.id));
  assert.deepEqual(view(r,b.id,end+7000).steals,[]);
 }
});
