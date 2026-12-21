import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,makePlayer,join,act,tick,view,newCard,COUNTS,countsForPlayers,comboMatches,REACTION_MS,TURN_MS} from '../game/engine.mjs';
const now=1000000;
function game(n=2){const players=Array.from({length:n},(_,i)=>makePlayer('Player '+i,'token'+i,now)),r=createRoom('ABCDEF123456',players[0],now);for(const p of players.slice(1))join(r,p,now);for(const p of r.players)p.ready=true;act(r,r.host,{type:'start'},now);return r;}
function play(r,p,type,extra={}){const c=newCard(type);p.hand.push(c);act(r,p.id,{type:'play',cards:[c.id],...extra},now);return c;}
function resolve(r){tick(r,now+REACTION_MS+1);}
test('120-card collection and correct paw/non-paw setup for every player count',()=>{assert.equal(Object.values(COUNTS).reduce((a,b)=>a+b),120);for(let n=2;n<=10;n++){const r=game(n),all=[...r.deck,...r.players.flatMap(p=>p.hand)],expected=countsForPlayers(n);assert.equal(r.setup.group,n<=3?'paw':n<=7?'no-paw':'all');for(const [type,count]of Object.entries(expected))assert.equal(all.filter(c=>c.type===type).length,count,`${n} players: ${type}`);for(const p of r.players){assert.equal(p.hand.length,8);assert.ok(p.hand.some(c=>c.type==='defuse'));assert.ok(!p.hand.some(c=>c.type==='exploding'));}assert.equal(r.setup.total,n<=3?44+n-1:n<=7?67+n-1:111+n-1);}});
test('server view never exposes other hands, deck order or player credentials',()=>{const r=game(),v=view(r,r.host,now);assert.equal(v.hand.length,8);assert.ok(!('deck'in v));assert.ok(v.players.every(p=>!('hand'in p)&&!('tokenHash'in p)));assert.ok(!JSON.stringify(v).includes('token0'));});
test('out-of-turn, fabricated cards and duplicate cards rejected',()=>{const r=game(),[a,b]=r.players;assert.throws(()=>act(r,b.id,{type:'draw'},now),/not your turn/);assert.throws(()=>act(r,a.id,{type:'play',cards:['fake']},now),/not in your hand/);assert.throws(()=>act(r,a.id,{type:'play',cards:[a.hand[0].id,a.hand[0].id]},now),/Select one card/);});
test('draw advances turn and only changes own private hand',()=>{const r=game(),a=r.players[0];r.deck.unshift(newCard('skip'));const n=a.hand.length;act(r,a.id,{type:'draw'},now);assert.equal(a.hand.length,n+1);assert.equal(r.turn,r.players[1].id);});
test('Defuse consumed and reinsertion position private and validated',()=>{const r=game(),a=r.players[0],before=a.hand.filter(c=>c.type==='defuse').length;r.deck.unshift(newCard('exploding'));act(r,a.id,{type:'draw'},now);assert.equal(r.pending.kind,'reinsert');assert.equal(a.hand.filter(c=>c.type==='defuse').length,before-1);assert.ok(!('kitten'in view(r,r.players[1].id,now).pending));assert.throws(()=>act(r,a.id,{type:'reinsert',position:-1},now));act(r,a.id,{type:'reinsert',position:0},now);assert.equal(r.deck[0].type,'exploding');assert.equal(r.turn,r.players[1].id);});
test('explosion without Defuse ends game with one winner',()=>{const r=game(),a=r.players[0];a.hand=a.hand.filter(c=>c.type!=='defuse');r.deck.unshift(newCard('exploding'));act(r,a.id,{type:'draw'},now);assert.equal(r.phase,'finished');assert.equal(r.winner,r.players[1].id);assert.equal(a.hand.length,0);});
test('Attack stacks remaining debt; Skip ends only one turn',()=>{const r=game(3),[a,b,c]=r.players;play(r,a,'attack');resolve(r);assert.equal(r.turn,b.id);assert.equal(r.owed,2);play(r,b,'attack');resolve(r);assert.equal(r.turn,c.id);assert.equal(r.owed,4);play(r,c,'skip');resolve(r);assert.equal(r.turn,c.id);assert.equal(r.owed,3);});
test('Nope cancels an action and Nope on Nope restores it',()=>{const r=game(),[a,b]=r.players;play(r,a,'attack');a.hand.push(newCard('nope'));b.hand.push(newCard('nope'));act(r,b.id,{type:'nope'},now);act(r,a.id,{type:'nope'},now);resolve(r);assert.equal(r.turn,b.id);assert.equal(r.owed,2);const r2=game();play(r2,r2.players[0],'skip');r2.players[1].hand.push(newCard('nope'));act(r2,r2.players[1].id,{type:'nope'},now);resolve(r2);assert.equal(r2.turn,r2.host);});
test('all living players passing resolves without waiting',()=>{const r=game(3);play(r,r.players[0],'skip');act(r,r.players[1].id,{type:'pass'},now);assert.ok(r.pending);act(r,r.players[2].id,{type:'pass'},now);assert.equal(r.pending,null);assert.equal(r.turn,r.players[1].id);});
test('future visible only to actor and cleared after draw',()=>{const r=game();play(r,r.players[0],'future');resolve(r);assert.deepEqual(view(r,r.host,now).future.cards,r.deck.slice(0,3).map(({type,art})=>({type,art})));assert.equal(view(r,r.players[1].id,now).future,null);act(r,r.host,{type:'draw'},now);assert.equal(view(r,r.host,now).future,null);});
test('Favor recipient chooses card; others cannot give on their behalf',()=>{const r=game(),[a,b]=r.players;play(r,a,'favor',{target:b.id});resolve(r);assert.equal(r.pending.kind,'favor');assert.throws(()=>act(r,a.id,{type:'give',cardId:b.hand[0].id},now),/Waiting/);const card=b.hand[0];act(r,b.id,{type:'give',cardId:card.id},now);assert.ok(a.hand.some(c=>c.id===card.id));assert.equal(r.turn,a.id);});
test('matching pairs steal and triples name a card',()=>{const r=game(),[a,b]=r.players;for(const count of [2,3]){const cs=Array.from({length:count},()=>newCard('taco'));a.hand.push(...cs);b.hand.push(newCard('skip'));const before=a.hand.length;act(r,a.id,{type:'play',cards:cs.map(c=>c.id),target:b.id,named:'skip'},now);resolve(r);assert.equal(a.hand.length,before-count+1);}});
test('shuffle preserves exact cards and removes cached future',()=>{const r=game(),before=r.deck.map(c=>c.id).sort();r.players[0].future={cards:[]};play(r,r.players[0],'shuffle');resolve(r);assert.deepEqual(r.deck.map(c=>c.id).sort(),before);assert.equal(r.players[0].future,undefined);});
test('timers resolve disconnected turns, Favor and reinsertion',()=>{const r=game();r.deck.unshift(newCard('skip'));assert.equal(tick(r,now+TURN_MS+1),true);assert.equal(r.turn,r.players[1].id);const r2=game();play(r2,r2.players[0],'favor',{target:r2.players[1].id});resolve(r2);tick(r2,r2.pending.expires+1);assert.equal(r2.pending,null);const r3=game();r3.deck.unshift(newCard('exploding'));act(r3,r3.host,{type:'draw'},now);tick(r3,r3.pending.expires+1);assert.equal(r3.pending,null);assert.equal(r3.turn,r3.players[1].id);});
test('room capacity, late join, host start, ready and rematch permissions',()=>{const r=game(10);assert.throws(()=>join(r,makePlayer('Six','six',now),now),/already started/);assert.throws(()=>act(r,r.players[1].id,{type:'rematch'},now),/Only the host/);r.phase='finished';act(r,r.host,{type:'rematch'},now);assert.equal(r.phase,'lobby');assert.throws(()=>join(r,makePlayer('Six','six',now),now),/full/);assert.throws(()=>act(r,r.host,{type:'start'},now),/Everyone/);});
test('100 randomized complete games terminate with unique winner and conserved card identities',()=>{for(let run=0;run<100;run++){const r=game(2+run%9);let t=now;const ids=[...r.deck,...r.players.flatMap(p=>p.hand)].map(c=>c.id).sort();for(let move=0;move<200&&r.phase!=='finished';move++){if(r.pending)tick(r,r.pending.expires+1);else act(r,r.turn,{type:'draw'},t++);const current=[...r.deck,...r.discard,...r.players.flatMap(p=>p.hand),...(r.pending?.kitten?[r.pending.kitten]:[])].map(c=>c.id).sort();assert.deepEqual(current,ids);}assert.equal(r.phase,'finished');assert.equal(r.players.filter(p=>p.alive).length,1);}});
test('Targeted Attack jumps to any other living player, including empty hands, then resumes from target',()=>{const r=game(4),[a,b,c,d]=r.players;c.hand=[];play(r,a,'targeted',{target:c.id});resolve(r);assert.equal(r.turn,c.id);assert.equal(r.owed,2);r.deck.unshift(newCard('skip'),newCard('skip'));act(r,c.id,{type:'draw'},now);act(r,c.id,{type:'draw'},now);assert.equal(r.turn,d.id);});
test('normal and targeted attacks stack remaining debt and cannot target self or eliminated players',()=>{const r=game(4),[a,b,c,d]=r.players;play(r,a,'attack');resolve(r);play(r,b,'targeted',{target:d.id});resolve(r);assert.equal(r.owed,4);play(r,d,'skip');resolve(r);play(r,d,'attack');resolve(r);assert.equal(r.owed,5);assert.equal(r.turn,a.id);assert.throws(()=>play(r,a,'targeted',{target:a.id}),/another living/);c.alive=false;assert.throws(()=>play(r,a,'targeted',{target:c.id}),/another living/);});
test('Nope cancels Targeted Attack, Alter and Bottom before their effects',()=>{for(const type of ['targeted','alter','bottom']){const r=game(),[a,b]=r.players,before=r.deck.map(c=>c.id);play(r,a,type,{target:b.id});b.hand.push(newCard('nope'));act(r,b.id,{type:'nope'},now);resolve(r);assert.equal(r.turn,a.id);assert.equal(r.pending,null);assert.deepEqual(r.deck.map(c=>c.id),before);}});
test('Draw From Bottom draws bottom and ends exactly one attacked turn',()=>{const r=game(),a=r.players[0],bottom=newCard('feral');r.deck.push(bottom);r.owed=3;r.attacked=true;play(r,a,'bottom');resolve(r);assert.ok(a.hand.some(c=>c.id===bottom.id));assert.equal(r.owed,2);assert.equal(r.turn,a.id);});
test('bottom exploding kitten uses Defuse or eliminates normally',()=>{for(const safe of [true,false]){const r=game(),a=r.players[0];a.hand=a.hand.filter(c=>c.type!=='defuse');if(safe)a.hand.push(newCard('defuse'));r.deck.push(newCard('exploding'));play(r,a,'bottom');resolve(r);assert.equal(safe?r.pending.kind:r.phase,safe?'reinsert':'finished');}});
test('Alter the Future is private and enforces exact permutation; leaves remaining deck untouched',()=>{const r=game(),[a,b]=r.players;play(r,a,'alter');resolve(r);const v=view(r,a.id,now),hidden=view(r,b.id,now);assert.equal(v.pending.cards.length,3);assert.ok(!('cards'in hidden.pending));const ids=v.pending.cards.map(c=>c.id),tail=r.deck.slice(3).map(c=>c.id);assert.throws(()=>act(r,b.id,{type:'reorder',order:ids},now),/private/);assert.throws(()=>act(r,a.id,{type:'reorder',order:[ids[0],ids[0],ids[2]]},now),/exactly once/);assert.throws(()=>act(r,a.id,{type:'reorder',order:['fake',...ids.slice(1)]},now));act(r,a.id,{type:'reorder',order:ids.toReversed()},now);assert.deepEqual(r.deck.slice(0,3).map(c=>c.id),ids.toReversed());assert.deepEqual(r.deck.slice(3).map(c=>c.id),tail);assert.equal(r.turn,a.id);assert.equal(r.pending,null);});
test('Alter handles short piles and timeout preserves order',()=>{for(const n of [1,2,3]){const r=game();r.deck=r.deck.slice(0,n);const before=r.deck.map(c=>c.id);play(r,r.players[0],'alter');resolve(r);assert.equal(r.pending.cards.length,n);tick(r,r.pending.expires+1);assert.deepEqual(r.deck.map(c=>c.id),before);assert.equal(r.pending,null);}});
test('Feral substitutes only for matching cats, including pairs and triples of Ferals',()=>{for(const types of [['feral','taco'],['taco','feral','taco'],['feral','feral'],['feral','feral','feral'],['feral','beard','feral']]){assert.ok(comboMatches(types.map(type=>({type}))));const r=game(),[a,b]=r.players,cs=types.map(newCard);a.hand.push(...cs);b.hand.push(newCard('skip'));act(r,a.id,{type:'play',cards:cs.map(c=>c.id),target:b.id,named:'skip'},now);resolve(r);assert.equal(r.pending,null);}for(const types of [['feral','skip'],['feral','attack','attack'],['feral','taco','beard']]){assert.equal(comboMatches(types.map(type=>({type}))),false);}});
test('single Feral is powerless and three-of-kind names an exact card, not a wildcard',()=>{const r=game(),[a,b]=r.players;assert.throws(()=>play(r,a,'feral'),/cats/);b.hand=[newCard('feral')];const cs=Array.from({length:3},()=>newCard('taco'));a.hand.push(...cs);act(r,a.id,{type:'play',cards:cs.map(c=>c.id),target:b.id,named:'beard'},now);resolve(r);assert.equal(b.hand.length,1);});
test('old in-progress games retain original setup until rematch',()=>{const r=game();delete r.edition;delete r.setup;assert.equal(view(r,r.host,now).edition,'original');r.phase='finished';act(r,r.host,{type:'rematch'},now);r.players.forEach(p=>p.ready=true);act(r,r.host,{type:'start'},now);assert.equal(r.edition,'party');});
test('catalogue contains every Party Pack copy with original image files and matching subset counts',async()=>{const {readFile,stat}=await import('node:fs/promises');const cards=JSON.parse(await readFile(new URL('../public/card-data.json',import.meta.url),'utf8'));assert.equal(cards.length,17);assert.equal(cards.reduce((n,c)=>n+c.count,0),120);for(const c of cards){assert.equal(c.count,COUNTS[c.id]);assert.equal(c.paw+c.noPaw,c.count);assert.ok(c.images.length);for(const img of c.images)assert.ok((await stat(new URL('../public'+img,import.meta.url))).size>1000);}});

test('host end-game requires confirmation, cancels pending actions and starts a clean round',()=>{
 const r=game(3),host=r.players[0],guest=r.players[1],code=r.code,ids=r.players.map(p=>p.id),oldCards=r.players.flatMap(p=>p.hand.map(c=>c.id));
 act(r,host.id,{type:'chat',text:'Keep this chat'},now);play(r,host,'favor',{target:guest.id});
 assert.throws(()=>act(r,guest.id,{type:'end-game',confirmed:true},now),/Only the host/);
 assert.throws(()=>act(r,host.id,{type:'end-game'},now),/Confirm/);assert.equal(r.phase,'playing');assert.ok(r.pending);
 r.stack=[{kind:'reaction'}];r.takeThat={[guest.id]:host.id};guest.grave=newCard('exploding');guest.barking=newCard('barking');guest.future={cards:[]};guest.knowledge={text:'Old secret'};host.alive=false;
 act(r,host.id,{type:'end-game',confirmed:true},now);
 assert.equal(r.phase,'lobby');assert.equal(r.code,code);assert.deepEqual(r.players.map(p=>p.id),ids);assert.equal(r.chat[0].text,'Keep this chat');assert.equal(r.winner,null);assert.equal(r.pending,null);assert.deepEqual(r.stack,[]);assert.deepEqual(r.takeThat,{});assert.equal(r.deadline,null);
 for(const p of r.players){assert.equal(p.hand.length,0);assert.equal(p.alive,true);assert.equal(p.ready,p.id===host.id);for(const k of ['grave','barking','future','knowledge'])assert.equal(p[k],undefined);}
 assert.equal(tick(r,now+TURN_MS*10),false);assert.throws(()=>act(r,guest.id,{type:'give',cardId:'old'},now),/not an active/);assert.throws(()=>act(r,host.id,{type:'start'},now),/Everyone/);
 r.players.forEach(p=>p.ready=true);act(r,host.id,{type:'start'},now);assert.equal(r.phase,'playing');assert.equal(r.round,2);assert.ok(r.players.every(p=>p.hand.length===8));assert.ok(r.players.every(p=>p.hand.every(c=>!oldCards.includes(c.id))));
});
test('only the host can pick the opener; seating changes on every multiplayer start',()=>{
 const r=game(4),host=r.host;
 for(let index=0;index<12;index++){
  act(r,host,{type:'end-game',confirmed:true},now);
  r.players.forEach(p=>p.ready=true);
  const before=r.players.map(p=>p.id),other=before.find(x=>x!==host);
  assert.throws(()=>act(r,other,{type:'start',firstPlayer:other},now));
  assert.throws(()=>act(r,host,{type:'start',firstPlayer:'absent'},now));
  const firstPlayer=index%2?other:'random';
  act(r,host,{type:'start',firstPlayer},now);
  const after=r.players.map(p=>p.id);
  assert.equal(r.host,host);assert.equal(r.turn,after[0]);
  if(index%2)assert.equal(r.turn,other);
  assert.deepEqual(new Set(before),new Set(after));
  assert.ok(!before.every((id,i)=>id===after[(i+after.indexOf(before[0]))%4]));
 }
});

test('a second tap by the same player cannot restore a canceled Rainbow-Ralphing Cat steal',()=>{
 for(const byTimeout of [true,false]){
  const r=game(4),[a,b,c,d]=r.players;
  a.hand=[newCard('rainbow'),newCard('rainbow')];
  b.hand=[newCard('nope'),newCard('nope'),newCard('skip')];
  const kept=b.hand.slice(1);
  act(r,a.id,{type:'play',cards:a.hand.map(card=>card.id),target:b.id},now);
  act(r,b.id,{type:'nope'},now);
  act(r,c.id,{type:'pass'},now);
  const before=structuredClone(r);
  assert.throws(()=>act(r,b.id,{type:'nope'},now+1),/own Nope/);
  before.players[1].seen=now+1; // A request updates presence even when rejected.
  assert.deepEqual(r,before);
  assert.equal(view(r,b.id,now).pending.lastNopeBy,b.id);
  if(byTimeout)resolve(r);
  else for(const p of [a,d])act(r,p.id,{type:'pass'},now+2);
  assert.equal(r.pending,null);
  assert.deepEqual(b.hand,kept);
  assert.equal(a.hand.length,0);
  assert.ok(!r.log.some(e=>e.text.includes('stole a random card')));
 }
});
test('the original defender can Nope again after another player counters',()=>{
 const r=game(),[a,b]=r.players;
 a.hand=[newCard('nope')];b.hand=[newCard('nope'),newCard('nope')];
 play(r,a,'attack');
 for(const player of [b,a,b])act(r,player.id,{type:'nope'},now);
 assert.equal(r.pending.nopes,3);
 resolve(r);
 assert.equal(r.turn,a.id);
 assert.equal(r.owed,1);
});

test('normal turns expire at exactly 60 seconds and renew for the next player',()=>{
 const r=game(),first=r.turn;
 r.deck.unshift(newCard('skip'));
 assert.equal(r.deadline,now+60000);
 assert.equal(tick(r,now+59999),false);
 assert.equal(r.turn,first);
 assert.equal(tick(r,now+60000),true);
 assert.notEqual(r.turn,first);
 assert.equal(r.deadline,now+120000);
});

test('all final hands appear only after victory, survive departures and clear on rematch',()=>{
 const r=game(10);
 for(const p of r.players)p.hand=[newCard('taco'),newCard('skip')];
 const expected=r.players.map(p=>p.hand.map(({type,art})=>({type,art})));
 for(let i=0;i<9;i++){
  const p=r.players[i];r.turn=p.id;
  r.deck.unshift(newCard('exploding'));
  act(r,p.id,{type:'draw'},now);
  if(i<8)for(const q of r.players){
   const state=view(r,q.id,now);
   assert.equal(state.finalHands,undefined);
   assert.ok(state.players.every(seat=>!seat.exitHand&&!seat.hand));
  }
 }
 const hands=view(r,r.host,now).finalHands;
 assert.deepEqual(hands.map(h=>h.place),[1,2,3,4,5,6,7,8,9,10]);
 assert.deepEqual(hands.map(h=>h.cards),expected.reverse());
 for(const p of r.players)assert.deepEqual(view(r,p.id,now).finalHands,hands);
 act(r,r.winner,{type:'leave'},now);
 assert.deepEqual(view(r,r.host,now).finalHands,hands);
 act(r,r.host,{type:'rematch'},now);
 assert.equal(view(r,r.host,now).finalHands,undefined);
 assert.ok(r.players.every(p=>!p.exitHand));
});
test('ending a round early never reveals hands',()=>{
 const r=game(3);
 act(r,r.host,{type:'end-game',confirmed:true},now);
 assert.equal(view(r,r.host,now).finalHands,undefined);
});
