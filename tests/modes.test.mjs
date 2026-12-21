import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoom,makePlayer,join,act,tick,view,newCard,RECIPES} from '../game/engine.mjs';
import {CLASSIC,ZOMBIE_GROUPS} from '../game/modes.mjs';
const NOW=1000000;
function lobby(n=3,mode='zombie'){
 const players=Array.from({length:n},(_,i)=>makePlayer(`Mode Player ${i}`,`mode-token-${i}`,NOW));
 const r=createRoom('AABBCCDDEEFF',players[0],NOW);
 for(const p of players.slice(1))join(r,p,NOW);
 act(r,r.host,{type:'settings',mode},NOW);
 return r;
}
function game(n=3,mode='zombie'){
 const r=lobby(n,mode);for(const p of r.players)p.ready=true;act(r,r.host,{type:'start'},NOW);return r;
}
function play(r,p,type,extra={}){const c=newCard(type);p.hand.push(c);act(r,p.id,{type:'play',cards:[c.id],...extra},NOW);return c;}
function resolve(r){assert.equal(r.pending?.kind,'reaction');tick(r,r.pending.expires+1);}
function kill(r,p){r.turn=p.id;r.deck.unshift(newCard('exploding'));act(r,p.id,{type:'draw'},NOW);assert.equal(r.pending.kind,'survive');act(r,p.id,{type:'survive',save:false},NOW);}
function cardCounts(r){return [...r.deck,...r.players.flatMap(p=>p.hand)].reduce((m,c)=>(m[c.type]=(m[c.type]||0)+1,m),{});}

test('mode changes are host-only, lobby-only, and reset guest readiness',()=>{
 const r=lobby(3,'party'),[a,b,c]=r.players;b.ready=c.ready=true;
 assert.throws(()=>act(r,b.id,{type:'settings',mode:'classic'},NOW),/host/);
 assert.throws(()=>act(r,a.id,{type:'settings',mode:'invented'},NOW),/valid mode/);
 act(r,a.id,{type:'settings',mode:'classic'},NOW);
 assert.equal(r.mode,'classic');assert.equal(a.ready,true);assert.equal(b.ready,false);assert.equal(c.ready,false);
 assert.throws(()=>act(r,a.id,{type:'start'},NOW),/ready/);
 b.ready=c.ready=true;act(r,a.id,{type:'start'},NOW);
 assert.throws(()=>act(r,a.id,{type:'settings',mode:'zombie'},NOW),/waiting room/);
});
test('mode capacity applies to settings and subsequent joins without dropping seats',()=>{
 const r=lobby(6,'party');assert.throws(()=>act(r,r.host,{type:'settings',mode:'zombie'},NOW),/at most 5/);assert.equal(r.mode,'party');assert.equal(r.players.length,6);
 const z=lobby(5);assert.throws(()=>join(z,makePlayer('Extra','extra',NOW),NOW),/full/);
 const c=lobby(5,'classic');assert.throws(()=>join(c,makePlayer('Extra','extra',NOW),NOW),/full/);
});
test('Classic setup uses original counts, capped spare Defuses, and safe eight-card hands for 2–5',()=>{
 assert.equal(Object.values(CLASSIC).reduce((a,b)=>a+b),56);
 for(let n=2;n<=5;n++){
  const r=game(n,'classic'),counts=cardCounts(r);
  assert.deepEqual(counts,{...CLASSIC,exploding:n-1,defuse:n+Math.min(2,6-n)});
  for(const p of r.players){assert.equal(p.hand.length,8);assert.ok(p.hand.some(c=>c.type==='defuse'));assert.ok(!p.hand.some(c=>c.type==='exploding'));}
  assert.equal(r.setup.total,Object.values(counts).reduce((a,b)=>a+b));assert.equal(view(r,r.host,NOW).limits.max,5);
 }
});
test('Zombie setup selects paw for two, non-paw for three, both for four/five',()=>{
 for(let n=2;n<=5;n++){
  const r=game(n),counts=cardCounts(r),expected={exploding:n-1,...Object.fromEntries(Object.entries(ZOMBIE_GROUPS).map(([t,g])=>[t,n===2?g[0]:n===3?g[1]:g[0]+g[1]]))};
  for(const [type,num] of Object.entries(expected))assert.equal(counts[type]||0,num,`${n} players ${type}`);
  assert.equal(r.setup.group,n===2?'paw':n===3?'no-paw':'all');assert.equal(r.setup.total,(n===2?24:n===3?33:57)+n-1);
  for(const p of r.players){assert.equal(p.hand.length,8);assert.ok(p.hand.some(c=>c.type==='zombie'));assert.ok(!p.hand.some(c=>c.type==='exploding'));}
 }
});
test('Zombie explosion lets player choose death even with a Zombie Kitten, retaining the entire hand',()=>{
 const r=game(),p=r.players[0],ids=p.hand.map(c=>c.id);kill(r,p);
 assert.equal(p.alive,false);assert.equal(p.grave.type,'exploding');assert.deepEqual(p.hand.map(c=>c.id),ids);assert.equal(r.phase,'playing');
 assert.throws(()=>act(r,p.id,{type:'draw'},NOW),/turn/);assert.equal(view(r,p.id,NOW).hand.length,8);
});
test('dead Zombie players may Nope but cannot play ordinary actions',()=>{
 const r=game(),[a,b,c]=r.players;kill(r,a);r.turn=b.id;play(r,b,'attack');a.hand.push(newCard('nope'));
 act(r,a.id,{type:'nope'},NOW);assert.equal(r.pending.nopes,1);resolve(r);assert.equal(r.turn,b.id);
 assert.throws(()=>play(r,a,'skip'),/turn/);
});
test('Zombie revival chooses a dead player and privately reinserts both kittens before ending one turn',()=>{
 const r=game(4),[a,b,c,d]=r.players;kill(r,a);const oldHand=a.hand.map(c=>c.id),first=a.grave.id;r.turn=b.id;r.owed=2;r.attacked=true;
 const drawn=newCard('exploding');r.deck.unshift(drawn);act(r,b.id,{type:'draw'},NOW);act(r,b.id,{type:'survive',save:true},NOW);
 assert.equal(r.pending.kind,'revive');assert.throws(()=>act(r,b.id,{type:'revive',target:c.id},NOW),/dead player/);
 act(r,b.id,{type:'revive',target:a.id},NOW);assert.equal(a.alive,true);assert.equal(a.grave,undefined);assert.deepEqual(a.hand.map(c=>c.id),oldHand);
 assert.equal(view(r,c.id,NOW).pending.remaining,2);assert.ok(!JSON.stringify(view(r,c.id,NOW).pending).includes(drawn.id));
 act(r,b.id,{type:'reinsert',position:0},NOW);assert.equal(r.pending.kind,'reinsert');assert.equal(r.owed,2);
 act(r,b.id,{type:'reinsert',position:1},NOW);assert.equal(r.pending,null);assert.equal(r.turn,b.id);assert.equal(r.owed,1);assert.equal(r.deck[0].id,drawn.id);assert.equal(r.deck[1].id,first);
});
test('Clone can save as a Zombie Kitten only on own turn with Zombie Kitten atop discard',()=>{
 for(const ownTurn of [true,false])for(const correctTop of [true,false]){
  const r=game(),[a,b]=r.players;a.hand=[newCard('clone')];r.turn=ownTurn?a.id:b.id;r.discard=[newCard(correctTop?'zombie':'skip')];r.pending={kind:'survive',actor:a.id,kitten:newCard('exploding'),after:{kind:'end',player:a.id},expires:NOW+1000};
  if(ownTurn&&correctTop){act(r,a.id,{type:'survive',save:true,clone:true},NOW);assert.equal(r.pending.kind,'reinsert');assert.equal(r.discard.at(-1).type,'clone');}
  else assert.throws(()=>act(r,a.id,{type:'survive',save:true,clone:true},NOW),/Clone needs/);
 }
});
test('Clone cannot copy Clone or act as a NOW card out of turn',()=>{
 const r=game(),[a,b]=r.players;r.discard=[newCard('clone')];assert.throws(()=>play(r,a,'clone'),/non-Clone/);
 r.discard=[newCard('shuffleNow')];assert.throws(()=>play(r,b,'clone'),/turn/);
});
test('Dig Deeper privately reveals one card and choosing second returns first untouched',()=>{
 const r=game(),[a,b]=r.players,first=newCard('exploding'),second=newCard('skip'),tail=newCard('favor');r.deck=[first,second,tail];play(r,a,'dig');resolve(r);
 assert.equal(view(r,a.id,NOW).pending.card.id,first.id);assert.ok(!('card'in view(r,b.id,NOW).pending));
 assert.throws(()=>act(r,b.id,{type:'dig',keep:true},NOW),/Waiting/);act(r,a.id,{type:'dig',keep:false},NOW);
 assert.ok(a.hand.some(c=>c.id===second.id));assert.deepEqual(r.deck.map(c=>c.id),[first.id,tail.id]);assert.equal(r.turn,b.id);
});
test('Dig Deeper keeping an Exploding Kitten opens the ordinary survival decision',()=>{
 const r=game(),a=r.players[0],first=newCard('exploding');r.deck=[first,newCard('skip')];play(r,a,'dig');resolve(r);act(r,a.id,{type:'dig',keep:true},NOW);assert.equal(r.pending.kind,'survive');assert.equal(r.pending.kitten.id,first.id);
});
test('Dig Deeper with only one card has no effect',()=>{
 const r=game(),[a,b]=r.players,last=newCard('skip');r.deck=[last];play(r,a,'dig');resolve(r);
 assert.ok(!a.hand.some(c=>c.id===last.id));assert.deepEqual(r.deck,[last]);assert.equal(r.turn,a.id);assert.equal(r.pending,null);
});
test('Feed the Dead collects privately from every other living player, including when played while dead',()=>{
 const r=game(4),[a,b,c,d]=r.players;kill(r,a);r.turn=b.id;const before=a.hand.length;const gifts=[b,c,d].map(p=>({p,card:p.hand[0]}));play(r,a,'feed',{target:a.id});resolve(r);
 assert.equal(r.pending.kind,'contribute');assert.equal(r.pending.destination,a.id);
 for(const {p,card} of gifts){assert.equal(r.pending.target,p.id);assert.ok(!('cards'in view(r,a.id,NOW).pending));act(r,p.id,{type:'give',cardId:card.id},NOW);}
 assert.equal(a.hand.length,before+3);assert.ok(gifts.every(({card})=>a.hand.some(c=>c.id===card.id)));assert.equal(r.turn,b.id);assert.equal(r.pending,null);
});
test('Grave Robber collects one chosen card from each dead player, then shuffles them into deck',()=>{
 const r=game(4),[a,b,c,d]=r.players;kill(r,a);kill(r,b);r.turn=c.id;const n=r.deck.length,gifts=[a,b].map(p=>({p,card:p.hand[0]}));play(r,c,'grave');resolve(r);
 for(const {p,card}of gifts){assert.equal(r.pending.target,p.id);act(r,p.id,{type:'give',cardId:card.id},NOW);}
 assert.equal(r.deck.length,n+2);assert.ok(gifts.every(({card})=>r.deck.some(c=>c.id===card.id)));assert.equal(r.turn,c.id);
});
test('NOW interruption preserves and resumes the original reaction without changing turn',()=>{
 const r=game(),[a,b,c]=r.players;play(r,a,'attack');const original=r.pending;play(r,b,'shuffleNow');assert.equal(r.stack.length,1);assert.equal(r.pending.effect,'shuffleNow');resolve(r);assert.equal(r.pending,original);assert.equal(r.turn,a.id);resolve(r);assert.equal(r.turn,b.id);assert.equal(r.owed,2);assert.equal(r.stack.length,0);
});
test('NOW interruption can itself be Noped and still resume the prior action',()=>{
 const r=game(),[a,b,c]=r.players;play(r,a,'skip');const original=r.pending,before=r.deck.map(c=>c.id);play(r,b,'shuffleNow');c.hand.push(newCard('nope'));act(r,c.id,{type:'nope'},NOW);resolve(r);assert.equal(r.pending,original);assert.deepEqual(r.deck.map(c=>c.id),before);resolve(r);assert.equal(r.turn,b.id);
});
test('Clairvoyance observes only its own private reinsertion positions and resumes the pending choice',()=>{
 const r=game(),[a,b,c]=r.players;r.deck.unshift(newCard('exploding'));act(r,a.id,{type:'draw'},NOW);act(r,a.id,{type:'survive',save:true},NOW);const insertion=r.pending;play(r,b,'clairvoyance');resolve(r);assert.equal(r.pending,insertion);act(r,a.id,{type:'reinsert',position:2},NOW);
 assert.match(view(r,b.id,NOW).knowledge.text,/position 3/);assert.equal(view(r,c.id,NOW).knowledge,null);assert.equal(view(r,a.id,NOW).knowledge,null);
});
test('Zombie projections never expose hidden deck, another hand, contributions, or suspended actions',()=>{
 const r=game(),[a,b,c]=r.players;play(r,a,'dig');resolve(r);const v=view(r,b.id,NOW),serialized=JSON.stringify(v);
 assert.ok(!('deck'in v));assert.ok(!('stack'in v));assert.ok(!('card'in v.pending));assert.ok(v.players.every(p=>!('hand'in p)&&!('tokenHash'in p)));
 assert.ok(!serialized.includes(a.tokenHash));assert.ok(!serialized.includes(r.pending.card.id));assert.ok(!serialized.includes(a.hand[0].id));
});
test('Zombie disconnected-choice timers complete games while conserving every card identity',()=>{
 for(let run=0;run<40;run++){
  const r=game(2+run%4),original=[...r.deck,...r.players.flatMap(p=>p.hand)].map(c=>c.id).sort();
  for(let move=0;move<300&&r.phase!=='finished';move++){
   if(r.pending)tick(r,r.pending.expires+1);else act(r,r.turn,{type:'draw'},NOW+move);
   const pending=r.pending;
   const held=[...(pending?.kitten?[pending.kitten]:[]),...(pending?.remaining||[]),...(pending?.kind==='dig'?[pending.card]:[]),...(pending?.kind==='contribute'?pending.cards:[])];
   const actual=[...r.deck,...r.discard,...r.players.flatMap(p=>[...p.hand,...(p.grave?[p.grave]:[])]),...held].map(c=>c.id).sort();
   assert.deepEqual(actual,original,`run ${run}, move ${move}, ${pending?.kind||'turn'}`);
  }
  assert.equal(r.phase,'finished');assert.equal(r.players.filter(p=>p.alive).length,1);
 }
});
test('Attack of the Dead stacks three turns per dead player; Super Skip clears every owed turn',()=>{
 const r=game(5),[a,b,c,d,e]=r.players;kill(r,a);kill(r,b);r.turn=c.id;r.owed=2;r.attacked=true;play(r,c,'attackDead');resolve(r);assert.equal(r.turn,d.id);assert.equal(r.owed,8);play(r,d,'superSkip');resolve(r);assert.equal(r.turn,e.id);assert.equal(r.owed,1);assert.equal(r.attacked,false);
 const fresh=game();assert.throws(()=>play(fresh,fresh.players[0],'attackDead'),/no dead/);
});

function recipeGame(recipe=RECIPES[0],n=recipe.min){
 const r=lobby(n,'party');act(r,r.host,{type:'settings',mode:'recipes',recipe:recipe.id},NOW);r.players.forEach(p=>p.ready=true);act(r,r.host,{type:'start'},NOW);return r;
}
test('all 13 recipes start at every supported player count with exact inventory and safe starting hands',()=>{
 assert.equal(RECIPES.length,13);
 for(const recipe of RECIPES)for(let n=recipe.min;n<=recipe.max;n++){
  const r=recipeGame(recipe,n),config=recipe.setups[n],counts=cardCounts(r);
  for(const [type,count]of Object.entries(config.counts))assert.equal(counts[type]||0,count,`${recipe.id}/${n}/${type}`);
  assert.equal(Object.values(counts).reduce((a,b)=>a+b,0),Object.values(config.counts).reduce((a,b)=>a+b,0));
  for(const p of r.players){assert.equal(p.hand.length,config.handSize,`${recipe.id}/${n} hand`);assert.ok(!p.hand.some(c=>['exploding','imploding'].includes(c.type)));if(config.guarantee!==false)assert.ok(p.hand.some(c=>c.type==='defuse'));}
 }
});
test('Recipes Reverse ends one attacked turn, Super Skip ends all, and Personal Attack stacks',()=>{
 const r=recipeGame(),a=r.players[0];r.owed=4;r.attacked=true;play(r,a,'reverse');resolve(r);assert.equal(r.direction,-1);assert.equal(r.owed,3);assert.equal(r.turn,a.id);
 play(r,a,'personal');resolve(r);assert.equal(r.owed,6);assert.equal(r.turn,a.id);play(r,a,'superSkip');resolve(r);assert.equal(r.owed,1);assert.equal(r.attacked,false);assert.equal(r.turn,r.players.at(-1).id);
 const r2=recipeGame();play(r2,r2.players[0],'personal');resolve(r2);assert.equal(r2.owed,3);
});
test('Imploding Kitten first draw flips and reinserts; face-up draw defeats Defuse',()=>{
 const r=recipeGame(),[a,b]=r.players,c=newCard('imploding');r.deck.unshift(c);const defuses=a.hand.filter(c=>c.type==='defuse').length;
 act(r,a.id,{type:'draw'},NOW);assert.equal(r.pending.kind,'reinsert');assert.equal(r.pending.imploding,true);assert.equal(c.faceUp,true);assert.equal(a.hand.filter(c=>c.type==='defuse').length,defuses);
 act(r,a.id,{type:'reinsert',position:0},NOW);assert.deepEqual(view(r,b.id,NOW).faceUp,[{position:1,type:'imploding'}]);b.hand.push(newCard('defuse'));act(r,b.id,{type:'draw'},NOW);assert.equal(b.alive,false);assert.equal(r.phase,'finished');assert.ok(r.discard.some(x=>x.id===c.id));
});
test('Streaking Kitten holds one drawn explosion safely; losing it immediately triggers that explosion',()=>{
 const r=recipeGame(),[a,b]=r.players,streak=newCard('streaking'),kitten=newCard('exploding');a.hand=[streak];b.hand=[newCard('defuse')];r.deck.unshift(kitten);act(r,a.id,{type:'draw'},NOW);assert.equal(a.alive,true);assert.equal(r.pending,null);assert.ok(a.hand.includes(kitten));
 play(r,b,'favor',{target:a.id});resolve(r);act(r,a.id,{type:'give',cardId:streak.id},NOW);assert.equal(a.alive,false);assert.ok(b.hand.includes(streak));
});
test('giving an Exploding Kitten explodes recipient even when recipient has a Streaking Kitten',()=>{
 const r=recipeGame(),[a,b]=r.players,kitten=newCard('exploding');a.hand=[newCard('streaking')];b.hand=[kitten,newCard('streaking')];play(r,a,'favor',{target:b.id});resolve(r);act(r,b.id,{type:'give',cardId:kitten.id},NOW);assert.equal(a.alive,false);
});
test('Barking pair resolves immediately without Nope and own pair chooses its victim',()=>{
 const r=recipeGame(RECIPES[0],3),[a,b,c]=r.players,one=newCard('barking'),two=newCard('barking');a.hand=[one,two];b.hand=[newCard('nope')];c.hand=[newCard('defuse')];
 assert.throws(()=>act(r,a.id,{type:'play',cards:[one.id]},NOW),/Choose another living/);
 act(r,a.id,{type:'play',cards:[one.id],target:b.id},NOW);assert.equal(b.alive,false);assert.equal(c.alive,true);assert.equal(r.pending,null);assert.equal(r.discard.filter(c=>c.type==='barking').length,2);assert.throws(()=>act(r,c.id,{type:'nope'},NOW));
});
test('Barking Kitten waits face up then finds counterpart and consumes only the victim Defuse',()=>{
 const r=recipeGame(),[a,b]=r.players;a.hand=[];b.hand=[];const first=play(r,a,'barking');assert.equal(a.barking.id,first.id);assert.equal(r.pending,null);r.turn=b.id;a.hand=[newCard('defuse')];play(r,b,'barking');assert.equal(a.alive,true);assert.equal(a.hand.length,0);assert.equal(a.barking,undefined);assert.equal(r.discard.filter(c=>c.type==='barking').length,2);
});
test('Garbage Collection requires one private contribution from every living player including actor',()=>{
 const r=recipeGame(RECIPES[0],3),[a,b,c]=r.players;for(const p of r.players)p.hand=[newCard('skip')];const gifts=r.players.map(p=>p.hand[0]),before=r.deck.length;play(r,a,'garbage');resolve(r);
 for(let i=0;i<3;i++){assert.equal(r.pending.target,r.players[i].id);assert.ok(!JSON.stringify(view(r,r.players[(i+1)%3].id,NOW).pending).includes(gifts[i].id));act(r,r.players[i].id,{type:'give',cardId:gifts[i].id},NOW);}
 assert.equal(r.deck.length,before+3);assert.ok(gifts.every(c=>r.deck.includes(c)));assert.equal(r.pending,null);assert.equal(r.turn,a.id);
});
test('I’ll Take That routes a stolen explosive through thief survival and completes drawer turn',()=>{
 const r=recipeGame(RECIPES[0],3),[a,b,c]=r.players;a.hand=[newCard('defuse')];play(r,a,'takeThat',{target:b.id});resolve(r);r.turn=b.id;const kitten=newCard('exploding');r.deck.unshift(kitten);act(r,b.id,{type:'draw'},NOW);assert.equal(r.pending.actor,a.id);assert.equal(r.pending.kind,'reinsert');assert.equal(r.takeThat[b.id],undefined);act(r,a.id,{type:'reinsert',position:r.deck.length},NOW);assert.equal(r.turn,c.id);assert.ok(!b.hand.includes(kitten));
});
test('Bury is prohibited under I’ll Take That; otherwise moves a card secretly without activating it',()=>{
 const r=recipeGame(),[a,b]=r.players;play(r,a,'takeThat',{target:b.id});resolve(r);r.turn=b.id;assert.throws(()=>play(r,b,'bury'),/cannot Bury/);delete r.takeThat[b.id];const kitten=newCard('imploding');r.deck.unshift(kitten);play(r,b,'bury');resolve(r);assert.equal(r.pending.bury,true);assert.equal(kitten.faceUp,undefined);assert.ok(!JSON.stringify(view(r,a.id,NOW).pending).includes(kitten.id));act(r,b.id,{type:'reinsert',position:0},NOW);assert.equal(r.deck[0].id,kitten.id);assert.equal(r.turn,a.id);
});
test('Mark publicly exposes only marked card face, not hand identities or unmarked cards',()=>{
 const r=recipeGame(RECIPES[0],3),[a,b,c]=r.players;b.hand=[newCard('skip')];play(r,a,'mark',{target:b.id});resolve(r);const marked=b.hand[0];b.hand.push(newCard('future'));const v=view(r,c.id,NOW),publicB=v.players.find(p=>p.id===b.id);assert.deepEqual(publicB.marked,[{type:marked.type,art:marked.art}]);assert.ok(!JSON.stringify(v).includes(marked.id));assert.ok(!JSON.stringify(v).includes(b.hand[1].id));assert.equal(publicB.hand,undefined);
});
test('all 13 recipes finish with draw/choice timeouts while conserving every card identity',()=>{
 for(const recipe of RECIPES)for(let n=recipe.min;n<=recipe.max;n++)for(let run=0;run<3;run++){
  const r=recipeGame(recipe,n),ids=[...r.deck,...r.players.flatMap(p=>p.hand)].map(c=>c.id).sort();
  for(let move=0;move<500&&r.phase!=='finished';move++){
   if(r.pending)tick(r,r.pending.expires+1);else act(r,r.turn,{type:'draw'},NOW+move);
   const cards=[...r.deck,...r.discard,...r.players.flatMap(p=>[...p.hand,...(p.barking?[p.barking]:[])]),...(r.removed||[]),...(r.pending?.kitten?[r.pending.kitten,...(r.pending.remaining||[])]:[])];assert.deepEqual(cards.map(c=>c.id).sort(),ids,`${recipe.id}/${n} move ${move}`);
  }
  assert.equal(r.phase,'finished',`${recipe.id}/${n}`);assert.equal(r.players.filter(p=>p.alive).length,1);
 }
});

test('final standings ignore reversed Zombie deaths and reflect cards actually retained',()=>{
 const r=game(4),[a,b,c,d]=r.players;
 kill(r,a);r.turn=b.id;r.deck.unshift(newCard('exploding'));
 act(r,b.id,{type:'draw'},NOW);act(r,b.id,{type:'survive',save:true},NOW);
 act(r,b.id,{type:'revive',target:a.id},NOW);
 for(let i=0;i<2;i++)act(r,b.id,{type:'reinsert',position:0},NOW);
 kill(r,c);kill(r,d);
 assert.equal(view(r,a.id,NOW).finalHands,undefined);
 c.hand=[newCard('skip')];
 kill(r,a);
 const hands=view(r,a.id,NOW).finalHands;
 assert.deepEqual(hands.map(h=>h.id),[b.id,a.id,d.id,c.id]);
 assert.deepEqual(hands.map(h=>h.place),[1,2,3,4]);
 assert.deepEqual(hands[3].cards.map(x=>x.type),['skip']);
});
