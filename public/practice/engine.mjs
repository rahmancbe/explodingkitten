import {CLASSIC,ZOMBIE_GROUPS,MODES,RECIPES,modeOf,recipeOf,limits} from './modes.mjs';
export {MODES,RECIPES};
// Party Pack counts: [with paw print, without paw print]. Kittens are added separately.
export const GROUPS={defuse:[3,7],attack:[2,3],skip:[4,6],nope:[4,5],favor:[2,4],shuffle:[2,4],future:[3,3],taco:[3,4],potato:[3,4],melon:[3,4],beard:[3,4],rainbow:[3,4],alter:[2,4],bottom:[3,4],feral:[2,4],targeted:[2,3]};
export const COUNTS={exploding:9,...Object.fromEntries(Object.entries(GROUPS).map(([t,n])=>[t,n[0]+n[1]]))};
export const CAT_TYPES=['taco','potato','melon','beard','rainbow','feral','lantern','decat','electro','vampire','zombiecat'];
export function comboMatches(cards){return cards.every(c=>c.type===cards[0].type)||(cards.every(c=>CAT_TYPES.includes(c.type))&&new Set(cards.filter(c=>c.type!=='feral').map(c=>c.type)).size<=1);}
export function countsForPlayers(n){if(!Number.isInteger(n)||n<2||n>10)throw new GameError('A game needs 2–10 players.');return {exploding:n-1,...Object.fromEntries(Object.entries(GROUPS).map(([t,g])=>[t,n<=3?g[0]:n<=7?g[1]:g[0]+g[1]]))};}
export const NAMES = {exploding:'Exploding Kitten',defuse:'Defuse',attack:'Attack',skip:'Skip',nope:'Nope',favor:'Favor',shuffle:'Shuffle',future:'See the Future',taco:'Tacocat',potato:'Hairy Potato Cat',melon:'Cattermelon',beard:'Beard Cat',rainbow:'Rainbow-Ralphing Cat',alter:'Alter the Future',bottom:'Draw From the Bottom',feral:'Feral Cat',targeted:'Targeted Attack'};
Object.assign(NAMES,{zombie:'Zombie Kitten',shuffleNow:'Shuffle NOW',superSkip:'Super Skip',clairvoyance:'Clairvoyance',dig:'Dig Deeper',clone:'Clone',grave:'Grave Robber',attackDead:'Attack of the Dead',feed:'Feed the Dead',lantern:'Cat-O-Lantern',decat:'De-Cat-Ipated',electro:'Electrocat',vampire:'Vampire Cat',zombiecat:'Zombie Cat',imploding:'Imploding Kitten',reverse:'Reverse',personal:'Personal Attack',alterNow:'Alter the Future NOW',share:'Share the Future',swap:'Swap Top and Bottom',streaking:'Streaking Kitten',mark:'Mark',catomic:'Catomic Bomb',bury:'Bury',garbage:'Garbage Collection',takeThat:"I'll Take That",barking:'Barking Kitten',future5:'See the Future (5x)'});
export const REACTION_MS=10000, TURN_MS=60000, CHOICE_MS=90000;
export class GameError extends Error { constructor(message,status=400){super(message);this.status=status;} }
const requireThat=(ok,msg)=>{if(!ok)throw new GameError(msg);};
export function randomInt(max){ const a=new Uint32Array(1); const limit=2**32-(2**32%max); do{crypto.getRandomValues(a);}while(a[0]>=limit);return a[0]%max; }
export function shuffle(deck){for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}return deck;}
export const newCard=type=>({id:crypto.randomUUID(),type,art:randomInt(COUNTS[type]||1)});
// Public cosmetic events contain only already-public actions, never card identities in transit.
function visual(r,kind,actor,now,extra={}){
 r.visuals??=[];
 r.visuals.push({id:crypto.randomUUID(),kind,actor,at:now,...extra});
 r.visuals=r.visuals.slice(-40);
}
const living=r=>r.players.filter(p=>p.alive);
const player=(r,id)=>r.players.find(p=>p.id===id);
export function avatarFor(p){if(Number.isInteger(p.avatarId)&&p.avatarId>=0&&p.avatarId<24)return p.avatarId;let hash=2166136261;for(const c of String(p.accountId||p.id))hash=Math.imul(hash^c.charCodeAt(0),16777619);return (hash>>>0)%20;}
const log=(r,text,now)=>{const matches=r.players.filter(p=>text.startsWith(p.name+' '));const actor=matches.length===1?matches[0]:null;r.log.push({id:crypto.randomUUID(),text,at:now,...(actor?{playerId:actor.id,avatarId:avatarFor(actor)}:{})});r.log=r.log.slice(-60);};
export function makePlayer(name,tokenHash,now){requireThat(typeof name==='string'&&name.trim().length>=1&&name.trim().length<=24,'Use a name with 1–24 characters.');return {id:crypto.randomUUID(),avatarId:randomInt(20),name:name.trim(),tokenHash,hand:[],alive:true,ready:false,seen:now};}
export function createRoom(code,p,now){p.ready=true;return {mode:'party',edition:'party',code,host:p.id,players:[p],phase:'lobby',deck:[],discard:[],pending:null,turn:null,owed:1,attacked:false,turnNumber:0,deadline:0,log:[],chat:[],receipts:[],round:0,created:now};}
const dead=r=>r.players.filter(p=>!p.alive);
const isZombie=r=>modeOf(r)==='zombie';
const nowTypes=['shuffleNow','feed','clairvoyance','alterNow'];
const plain=c=>({type:c.type,art:c.art,...(c.faceUp?{faceUp:true}:{})});
const recipeFlags=r=>modeOf(r)==='recipes'?(recipeOf(r).flags||{}):{};
function seatPlayers(players,first){
 const starter=first==='random'?players[randomInt(players.length)]:players.find(p=>p.id===first);
 requireThat(starter,'Pick a player who is still in the room.');
 const rest=shuffle(players.filter(p=>p!==starter));
 // A rotation of the previous order leaves everyone beside the same people.
 const offset=players.indexOf(starter);
 if(rest.length>1&&rest.every((p,i)=>p===players[(offset+i+1)%players.length])){
  const i=randomInt(rest.length-1)+1;
  [rest[0],rest[i]]=[rest[i],rest[0]];
 }
 return [starter,...rest];
}
function start(r,now,first){const n=r.players.length,m=modeOf(r),limit=limits(r);requireThat(n>=limit.min&&n<=limit.max,`This mode needs ${limit.min}–${limit.max} players.`);requireThat(r.players.every(p=>p.ready),'Everyone must be ready.');
 let counts,handSize=8,guarantee=m==='zombie'?'zombie':'defuse';
 if(m==='party')counts=countsForPlayers(n);
 else if(m==='classic')counts={...CLASSIC,exploding:n-1,defuse:n+Math.min(2,6-n)};
 else if(m==='zombie')counts={exploding:n-1,...Object.fromEntries(Object.entries(ZOMBIE_GROUPS).map(([t,g])=>[t,n===2?g[0]:n===3?g[1]:g[0]+g[1]]))};
 else{const recipe=recipeOf(r),config=recipe.setups[String(n)];requireThat(config,'This recipe does not support this player count.');counts={...config.counts};handSize=config.handSize;guarantee=config.guarantee===false?null:'defuse';}
 if(first!==undefined)r.players=seatPlayers(r.players,first);
 const deck=shuffle(Object.entries(counts).filter(([t])=>!['exploding','imploding'].includes(t)).flatMap(([t,count])=>Array.from({length:count-(t===guarantee?n:0)},()=>newCard(t))));
 for(const p of r.players){p.alive=true;p.hand=guarantee?[newCard(guarantee)]:[];delete p.future;delete p.grave;delete p.barking;delete p.knowledge;p.hand.push(...deck.splice(0,handSize-p.hand.length));}
 deck.push(...Array.from({length:counts.exploding||0},()=>newCard('exploding')),...Array.from({length:counts.imploding||0},()=>newCard('imploding')));
 r.mode=m;r.edition=m;r.direction=1;r.stack=[];r.takeThat={};r.revealed=null;r.removed=[];r.deck=shuffle(deck);r.discard=[];r.phase='playing';r.pending=null;r.turn=r.players[0].id;r.owed=1;r.attacked=false;r.turnNumber=1;r.deadline=now+TURN_MS;r.round++;r.scoring="placement";clearFinalHands(r);r.winner=null;r.visuals=[];r.steals=[];
 r.setup={players:n,group:m==='party'?(n<=3?'paw':n<=7?'no-paw':'all'):m==='zombie'?(n===2?'paw':n===3?'no-paw':'all'):m,total:Object.values(counts).reduce((a,b)=>a+b,0),handSize,counts};
 log(r,`${MODES[m].name}${m==='recipes'?` · ${recipeOf(r).name}`:''} dealt. ${r.players[0].name} goes first.`,now);
}
function clearFutures(r){for(const p of r.players)delete p.future;r.revealed=null;}
function nextPlayer(r,id=r.turn){const i=r.players.findIndex(p=>p.id===id),d=r.direction||1;for(let j=1;j<=r.players.length;j++){const p=r.players[(i+j*d+r.players.length*2)%r.players.length];if(p.alive)return p;}return null;}
function next(r,now){r.turn=nextPlayer(r)?.id??null;r.turnNumber++;r.deadline=now+TURN_MS;}
function endTurn(r,now){clearFutures(r);r.owed--;if(r.owed<=0){r.owed=1;r.attacked=false;next(r,now);}else{r.turnNumber++;r.deadline=now+TURN_MS;}}
// Keep snapshots separate from live cards and the discard pile. A revived
// player leaves the elimination order until their next elimination.
export function placementPoints(count,place){
 return count-place+(place===1?2:0);
}
function finalHands(r){
 const order=r.eliminations||[];
 return r.players.map(p=>{
  const index=order.indexOf(p.id);
  const cards=p.alive||isZombie(r)?p.hand.map(plain):p.exitHand??null;
  const place=p.id===r.winner?1:index<0?null:order.length-index+1;
  const ranked=r.ranking?.length===r.players.length&&r.ranking.every(s=>s.accountId);
  const points=ranked&&r.scoring==='placement'&&place?placementPoints(r.players.length,place):undefined;
  return {id:p.id,name:p.name,avatarId:avatarFor(p),place,cards,points};
 }).sort((a,b)=>(a.place??Infinity)-(b.place??Infinity));
}
function clearFinalHands(r){
 delete r.finalHands;r.eliminations=[];
 for(const p of r.players)delete p.exitHand;
}
function winner(r,now){if(living(r).length===1){r.winner=living(r)[0].id;r.phase='finished';r.finalHands=finalHands(r);r.pending=null;r.stack=[];r.deadline=0;log(r,`${living(r)[0].name} wins!`,now);return true;}return false;}
function finish(r,now,after=null){r.pending=null;if(r.phase==='finished')return;if(after?.kind==='end'){if(player(r,after.player)?.alive&&r.turn===after.player)endTurn(r,now);}else if(after?.kind==='checkPlayers'){const ids=after.ids||[];if(ids.length){checkHeld(r,player(r,ids[0]),now,{kind:'checkPlayers',ids:ids.slice(1)});return;}}else if(after?.kind==='held'){checkHeld(r,player(r,after.player),now,after.then);return;}
 if(r.stack?.length){r.pending=r.stack.pop();r.pending.expires=now+(r.pending.kind==='reaction'?REACTION_MS:CHOICE_MS);}else r.deadline=now+TURN_MS;
}
function eliminate(r,p,kitten,now,after=null){const wasTurn=r.turn===p.id;visual(r,'explode',p.id,now);
 (r.eliminations??=[]).push(p.id);
 if(!isZombie(r))p.exitHand=p.hand.map(plain);
 p.alive=false;delete p.future;if(isZombie(r)){p.grave=kitten;}else{r.discard.push(...p.hand,...(kitten?[kitten]:[]));p.hand=[];}if(p.barking){r.discard.push(p.barking);delete p.barking;}log(r,`${p.name} ${isZombie(r)?'died and kept their hand':'exploded'}.`,now);r.pending=null;if(!winner(r,now)){if(wasTurn){r.owed=1;r.attacked=false;next(r,now);}finish(r,now,after);}}
function reinsertion(r,p,cards,now,after,extra={}){r.pending={kind:'reinsert',actor:p.id,kitten:cards[0],remaining:cards.slice(1),after,expires:now+CHOICE_MS,...extra};}
function explosion(r,p,card,now,after){log(r,`${p.name} revealed an Exploding Kitten!`,now);
 if(isZombie(r)){r.pending={kind:'survive',actor:p.id,kitten:card,after,expires:now+CHOICE_MS};return;}
 const i=p.hand.findIndex(c=>c.type==='defuse');if(i<0){eliminate(r,p,card,now,after);return;}r.discard.push(...p.hand.splice(i,1));visual(r,'defuse',p.id,now);reinsertion(r,p,[card],now,after);log(r,`${p.name} used Defuse.`,now);
}
function checkHeld(r,p,now,after=null){if(!p?.alive){finish(r,now,after);return;}const kittens=p.hand.filter(c=>c.type==='exploding'),safe=p.hand.filter(c=>c.type==='streaking').length;if(kittens.length>safe){const card=kittens[0];p.hand=p.hand.filter(c=>c.id!==card.id);explosion(r,p,card,now,{kind:'held',player:p.id,then:after});}else finish(r,now,after);}
function receive(r,p,card,now,after){if(card.type==='imploding'){if(card.faceUp){eliminate(r,p,card,now,after);return;}card.faceUp=true;reinsertion(r,p,[card],now,after,{imploding:true});return;}
 p.hand.push(card);checkHeld(r,p,now,after);
}
function deliverDraw(r,p,card,now){const thief=player(r,r.takeThat?.[p.id]);if(thief?.alive){delete r.takeThat[p.id];p.knowledge={id:crypto.randomUUID(),text:`You drew ${NAMES[card.type]} and passed it to ${thief.name}.`,at:now};log(r,`${thief.name} took ${p.name}’s drawn card.`,now);receive(r,thief,card,now,{kind:'end',player:p.id});}else receive(r,p,card,now,{kind:'end',player:p.id});}
function draw(r,p,now,fromBottom=false){requireThat(r.deck.length>0,'The draw pile is empty.');clearFutures(r);const card=fromBottom?r.deck.pop():r.deck.shift();log(r,`${p.name} drew a card${fromBottom?' from the bottom':''}.`,now);visual(r,'draw',p.id,now);deliverDraw(r,p,card,now);}

function transferred(r,from,to,card,now,stolen=false){
 visual(r,'transfer',from.id,now,{target:to.id});
 // Keep the card reference out of public motion events. Only the two hands involved need it.
 if(stolen){
  const {id,at}=r.visuals.at(-1);
  r.steals=[...(r.steals||[]),{id,at,owner:from.id,taker:to.id,cardId:card.id}].slice(-12);
 }
 from.hand=from.hand.filter(c=>c.id!==card.id);delete card.marked;if(card.type==='exploding'){explosion(r,to,card,now,{kind:'held',player:from.id});}else{to.hand.push(card);checkHeld(r,to,now,{kind:'held',player:from.id});}}
function give(r,target,actor,cardId,now){const c=target.hand.find(c=>c.id===cardId);requireThat(c,'Choose a card from your hand.');log(r,`${target.name} gave ${actor.name} a card.`,now);transferred(r,target,actor,c,now);}
function selectMany(r,actor,targets,destination,now){const queue=targets.filter(p=>p.hand.length).map(p=>p.id);if(!queue.length){if(destination==='deck')shuffle(r.deck);finish(r,now);return;}r.pending={kind:'contribute',actor:actor.id,target:queue[0],queue:queue.slice(1),destination,cards:[],expires:now+CHOICE_MS};}
function attack(r,amount,target,now,personal=false){clearFutures(r);r.owed=(r.attacked?r.owed:0)+amount;r.attacked=true;if(!personal){r.turn=target||nextPlayer(r).id;r.turnNumber++;}r.deadline=now+TURN_MS;}
// Each Nope resets passes to its player alone. Later passes only append.
function lastNopeBy(reaction){return reaction.nopes>0?reaction.passed[0]:null;}
function resolve(r,now){const a=r.pending;if(!a||a.kind!=='reaction')return;r.pending=null;const p=player(r,a.actor),target=player(r,a.target);if(a.nopes%2){log(r,'The action was canceled by Nope.',now);finish(r,now);return;}
 switch(a.effect){
 case 'skip':endTurn(r,now);visual(r,'skip',p.id,now,{target:r.turn});break;
 case 'superSkip':r.owed=1;endTurn(r,now);visual(r,'skip',p.id,now,{target:r.turn});break;
 case 'reverse':r.direction=-(r.direction||1);endTurn(r,now);visual(r,'reverse',p.id,now);break;
 case 'attack':attack(r,2,null,now);visual(r,'attack',p.id,now,{target:r.turn,turns:r.owed});break;
 case 'targeted':attack(r,2,a.target,now);visual(r,'attack',p.id,now,{target:r.turn,turns:r.owed});break;
 case 'personal':attack(r,3,null,now,true);visual(r,'attack',p.id,now,{target:r.turn,turns:r.owed});break;
 case 'attackDead':attack(r,3*dead(r).length,null,now);visual(r,'attack',p.id,now,{target:r.turn,turns:r.owed});break;
 case 'bottom':draw(r,p,now,true);return;
 case 'alter':case 'alterNow':case 'share':visual(r,'future',p.id,now,{count:3});clearFutures(r);r.pending={kind:'alter',actor:p.id,cards:r.deck.slice(0,3),share:a.effect==='share'?nextPlayer(r,p.id)?.id:null,expires:now+CHOICE_MS};return;
 case 'shuffle':case 'shuffleNow':visual(r,'shuffle',p.id,now);shuffle(r.deck);clearFutures(r);log(r,`${p.name} shuffled the draw pile.`,now);break;
 case 'future':case 'future5':visual(r,'future',p.id,now,{count:a.effect==='future5'?5:3});p.future={id:crypto.randomUUID(),cards:r.deck.slice(0,a.effect==='future5'?5:3).map(plain)};break;
 case 'swap':if(r.deck.length>1)[r.deck[0],r.deck[r.deck.length-1]]=[r.deck.at(-1),r.deck[0]];clearFutures(r);break;
 case 'catomic':{const kittens=r.deck.filter(c=>c.type==='exploding');r.deck=[...kittens,...shuffle(r.deck.filter(c=>c.type!=='exploding'))];endTurn(r,now);break;}
 case 'favor':if(target?.alive&&target.hand.length){r.pending={kind:'favor',actor:p.id,target:target.id,expires:now+CHOICE_MS};return;}break;
 case 'pair':if(target?.alive&&target.hand.length){if(recipeFlags(r).pairPeek){r.pending={kind:'steal',actor:p.id,target:target.id,expires:now+CHOICE_MS};return;}const c=target.hand[randomInt(target.hand.length)];log(r,`${p.name} stole a random card from ${target.name}.`,now);transferred(r,target,p,c,now,true);return;}break;
 case 'triple':{const c=target?.hand.find(c=>c.type===a.named);if(c){log(r,`${p.name} took ${NAMES[a.named]} from ${target.name}.`,now);transferred(r,target,p,c,now,true);return;}log(r,`${target.name} did not have ${NAMES[a.named]}.`,now);break;}
 case 'dig':if(r.deck.length>1){r.pending={kind:'dig',actor:p.id,card:r.deck.shift(),expires:now+CHOICE_MS};clearFutures(r);return;}break;
 case 'bury':{const card=r.deck.shift();if(card){reinsertion(r,p,[card],now,{kind:'end',player:p.id},{bury:true});return;}break;}
 case 'grave':selectMany(r,p,dead(r),'deck',now);return;
 case 'feed':selectMany(r,p,living(r).filter(q=>q.id!==p.id),a.target,now);return;
 case 'garbage':selectMany(r,p,living(r),'deck',now);return;
 case 'mark':if(target?.hand.length)target.hand[randomInt(target.hand.length)].marked=true;break;
 case 'takeThat':r.takeThat??={};r.takeThat[a.target]=p.id;break;
 case 'clairvoyance':{const suspended=r.stack?.at(-1);if(suspended){suspended.watchers??=[];if(!suspended.watchers.includes(p.id))suspended.watchers.push(p.id);}break;}
 case 'barking':{const own=p.barking||p.hand.find(c=>c.type==='barking'),other=own?target:r.players.find(q=>q.id!==p.id&&(q.barking||q.hand.some(c=>c.type==='barking')));if(other){const opponentCard=own||other.barking||other.hand.find(c=>c.type==='barking');if(own){p.hand=p.hand.filter(c=>c.id!==own.id);delete p.barking;}else{other.hand=other.hand.filter(c=>c.id!==opponentCard.id);delete other.barking;}r.discard.push(opponentCard);const i=other.hand.findIndex(c=>c.type==='defuse');if(i>=0){r.discard.push(...other.hand.splice(i,1));log(r,`${other.name} defused the Barking Kitten.`,now);}else{eliminate(r,other,null,now);return;}}else{const idx=r.discard.findIndex(c=>c.id===a.cardId);if(idx>=0)p.barking=r.discard.splice(idx,1)[0];}break;}
 }
 finish(r,now);
}
function returnCard(r,p,a,now){const pending=r.pending;requireThat(Number.isInteger(a.position)&&a.position>=0&&a.position<=r.deck.length,'Choose a valid position.');r.deck.splice(a.position,0,pending.kitten);clearFutures(r);for(const id of pending.watchers||[]){const q=player(r,id);q.knowledge={id:crypto.randomUUID(),text:`${p.name} placed an Exploding Kitten at position ${a.position+1} in a ${r.deck.length}-card pile.`,at:now};}log(r,`${p.name} returned a card secretly.`,now);visual(r,'return',p.id,now);if(pending.remaining?.length){pending.kitten=pending.remaining.shift();pending.expires=now+CHOICE_MS;}else finish(r,now,pending.after===undefined?{kind:'end',player:p.id}:pending.after);}
function saveZombie(r,p,a,now){const pending=r.pending;if(!a.save){eliminate(r,p,pending.kitten,now,pending.after);return;}let i=p.hand.findIndex(c=>c.type==='zombie');if(a.clone){requireThat(r.turn===p.id&&r.discard.at(-1)?.type==='zombie','Clone needs a Zombie Kitten on top of the discard pile.');i=p.hand.findIndex(c=>c.type==='clone');}requireThat(i>=0,'You need a Zombie Kitten (or a valid Clone).');r.discard.push(...p.hand.splice(i,1));const d=dead(r);if(d.length){r.pending={...pending,kind:'revive',expires:now+CHOICE_MS};}else reinsertion(r,p,[pending.kitten],now,pending.after,{zombie:true,watchers:[]});log(r,`${p.name} used ${a.clone?'Clone as a ':''}Zombie Kitten.`,now);}
function revive(r,p,id,now){const a=r.pending,q=player(r,id);requireThat(q&&!q.alive&&q.grave,'Choose a dead player.');q.alive=true;r.eliminations=(r.eliminations||[]).filter(pid=>pid!==id);const cards=[a.kitten,q.grave];delete q.grave;log(r,`${p.name} brought ${q.name} back to life.`,now);reinsertion(r,p,cards,now,a.after,{zombie:true,watchers:a.watchers||[]});}
function contribute(r,p,id,now){const a=r.pending,c=p.hand.find(c=>c.id===id);requireThat(c,'Choose a card from your hand.');p.hand=p.hand.filter(x=>x.id!==id);delete c.marked;a.cards.push(c);if(a.queue.length){a.target=a.queue.shift();a.expires=now+CHOICE_MS;return;}if(a.destination==='deck'){r.deck.push(...a.cards);shuffle(r.deck);clearFutures(r);}else player(r,a.destination).hand.push(...a.cards);finish(r,now,{kind:'checkPlayers',ids:r.players.map(q=>q.id)});}
export function tick(r,now){if(r.phase!=='playing')return false;const a=r.pending;if(a){if(now<a.expires)return false;const p=player(r,a.actor);
 if(a.kind==='reaction')resolve(r,now);
 else if(a.kind==='alter'){finish(r,now);log(r,'Future reorder timed out; original order kept.',now);}
 else if(a.kind==='favor'){const t=player(r,a.target);give(r,t,p,t.hand[randomInt(t.hand.length)].id,now);}
 else if(a.kind==='reinsert')returnCard(r,p,{position:randomInt(r.deck.length+1)},now);
 else if(a.kind==='survive')saveZombie(r,p,{save:p.hand.some(c=>c.type==='zombie')},now);
 else if(a.kind==='revive')revive(r,p,dead(r)[randomInt(dead(r).length)].id,now);
 else if(a.kind==='dig')deliverDraw(r,p,a.card,now);
 else if(a.kind==='contribute'){const t=player(r,a.target);contribute(r,t,t.hand[randomInt(t.hand.length)].id,now);}
 else if(a.kind==='steal'){const t=player(r,a.target);transferred(r,t,p,t.hand[randomInt(t.hand.length)],now,true);}
 return true;}
 if(now>=r.deadline){log(r,'Turn timer expired: drawing automatically.',now);draw(r,player(r,r.turn),now);return true;}return false;
}
export function act(r,pid,a,now){const p=player(r,pid);requireThat(p,'You are no longer in this room.');p.seen=now;
 if(a.type==='heartbeat')return;
 if(a.type==='chat'){requireThat(typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=300,'Messages need 1–300 characters.');requireThat(!p.lastChat||now-p.lastChat>=1000,'Please wait a second before sending another message.');p.lastChat=now;r.chat.push({id:crypto.randomUUID(),playerId:p.id,avatarId:avatarFor(p),name:p.name,text:a.text.trim(),at:now});r.chat=r.chat.slice(-60);return;}
 if(a.type==='settings'){requireThat(r.phase==='lobby'&&r.host===pid,'Only the host can change a waiting room.');requireThat(Object.hasOwn(MODES,a.mode),'Choose a valid mode.');const candidate={mode:a.mode,recipe:a.recipe||RECIPES[0]?.id};if(a.mode==='recipes')requireThat(RECIPES.some(x=>x.id===candidate.recipe),'Choose a valid recipe.');const limit=limits(candidate);requireThat(r.players.length<=limit.max,`This mode allows at most ${limit.max} players. Remove extra seats first.`);r.mode=a.mode;r.recipe=candidate.recipe;r.edition=a.mode;for(const q of r.players)q.ready=q.id===r.host;log(r,`${p.name} selected ${MODES[a.mode].name}${a.mode==='recipes'?` · ${recipeOf(r).name}`:''}. Ready up again.`,now);return;}
 if(a.type==='ready'){requireThat(r.phase==='lobby','The game has already started.');p.ready=!!a.ready;return;}
 if(a.type==='start'){requireThat(r.phase==='lobby'&&r.host===pid,'Only the host can start a waiting game.');start(r,now,a.firstPlayer);return;}
 if(a.type==='end-game'||a.type==='rematch'){
 const ending=a.type==='end-game';
 requireThat(r.host===pid, 'Only the host can end or restart the game.');
 requireThat(r.phase===(ending?'playing':'finished'),ending?'There is no active game to end.':'Only the host can open a rematch after the game.');
 if(ending)requireThat(a.confirmed===true,'Confirm that you want to end this game.');
 clearFinalHands(r);r.phase='lobby';r.ranking=null;r.pending=null;r.stack=[];r.deck=[];r.discard=[];r.removed=[];r.takeThat={};r.revealed=[];r.turn=null;r.winner=null;r.deadline=null;r.owed=1;r.attacked=false;r.direction=1;r.turnNumber=0;r.setup=null;
 for(const q of r.players){q.hand=[];q.ready=q.id===pid;q.alive=true;for(const key of ['future','grave','barking','knowledge'])delete q[key];}
 log(r,ending?`${p.name} ended the game. No winner was declared. Ready up for a fresh game.`:`${p.name} opened a rematch. Ready up again.`,now);return;
 }
 if(a.type==='leave'||a.type==='kick'){
 requireThat(r.phase!=='playing','You can leave the table after this game. Close the tab to disconnect; timers keep play moving.');
 const target=a.type==='kick'?a.target:pid;requireThat(a.type==='leave'||(pid===r.host&&target!==pid),'Only the host can remove other players.');
 r.players=r.players.filter(q=>q.id!==target);if(target===r.host)r.host=r.players[0]?.id??null;log(r,`${target===pid?p.name:'A player'} left the room.`,now);return;
 }
 requireThat(r.phase==='playing','You are not an active player.');
 const pending=r.pending;const canReact=p.alive||isZombie(r);
 // NOW cards interrupt an unresolved action; completed choices stay atomic.
 const proposed=a.type==='play'&&Array.isArray(a.cards)&&a.cards.length===1?p.hand.find(c=>c.id===a.cards[0]):null;
 const instant=proposed&&nowTypes.includes(proposed.type)&&canReact;
 const clair=proposed?.type==='clairvoyance'&&['revive','reinsert'].includes(pending?.kind)&&(pending.kind==='revive'||pending.zombie)&&pending.actor!==pid;
 if(pending?.kind==='reaction'&&!instant){
 requireThat(canReact&&(a.type==='nope'||a.type==='pass'),'Wait for the reaction window.');
 if(a.type==='nope'){
  requireThat(lastNopeBy(pending)!==pid,'You cannot counter your own Nope.');
  const i=p.hand.findIndex(c=>c.type==='nope');requireThat(i>=0,'You do not have a Nope.');r.discard.push(...p.hand.splice(i,1));pending.nopes++;visual(r,'nope',p.id,now,{restored:pending.nopes%2===0});pending.passed=[pid];pending.expires=now+REACTION_MS;log(r,`${p.name} played Nope (${pending.nopes%2?'canceled':'restored'}).`,now);}
 else{if(!pending.passed.includes(pid))pending.passed.push(pid);if(r.players.filter(q=>q.alive||isZombie(r)).every(q=>pending.passed.includes(q.id)))resolve(r,now);}return;
 }
 if(pending&&!instant){
 if(pending.kind==='alter'){requireThat(a.type==='reorder'&&pending.actor===pid,'Waiting for a private future reorder.');const ids=pending.cards.map(c=>c.id);requireThat(Array.isArray(a.order)&&a.order.length===ids.length&&new Set(a.order).size===ids.length&&a.order.every(id=>ids.includes(id)),'Use each revealed card exactly once.');r.deck.splice(0,ids.length,...a.order.map(id=>pending.cards.find(c=>c.id===id)));clearFutures(r);if(pending.share){player(r,pending.share).future={id:crypto.randomUUID(),cards:r.deck.slice(0,ids.length).map(plain)};}finish(r,now);visual(r,'alter',p.id,now);log(r,`${p.name} rearranged the future privately.`,now);return;}
 if(pending.kind==='reinsert'){requireThat(a.type==='reinsert'&&pending.actor===pid,'Waiting for the card to be returned.');returnCard(r,p,a,now);return;}
 if(pending.kind==='survive'){requireThat(a.type==='survive'&&pending.actor===pid,'Waiting for the exploding player.');saveZombie(r,p,a,now);return;}
 if(pending.kind==='revive'){requireThat(a.type==='revive'&&pending.actor===pid,'Waiting for a revival.');revive(r,p,a.target,now);return;}
 if(pending.kind==='dig'){requireThat(a.type==='dig'&&pending.actor===pid,'Waiting for Dig Deeper.');const card=a.keep?pending.card:r.deck.shift();if(!a.keep)r.deck.unshift(pending.card);deliverDraw(r,p,card,now);return;}
 if(pending.kind==='contribute'){requireThat(a.type==='give'&&pending.target===pid,'Waiting for a card contribution.');contribute(r,p,a.cardId,now);return;}
 if(pending.kind==='steal'){requireThat(a.type==='steal'&&pending.actor===pid,'Waiting for a card choice.');const t=player(r,pending.target),c=t.hand.find(c=>c.id===a.cardId);requireThat(c,'Choose a shown card.');transferred(r,t,p,c,now,true);return;}
 if(pending.kind==='favor'){requireThat(a.type==='give'&&pending.target===pid,'Waiting for a Favor.');give(r,p,player(r,pending.actor),a.cardId,now);return;}
 throw new GameError('Wait for the action to finish.');
 }
 if(instant&&pending)requireThat(pending.kind==='reaction'||clair,'Wait for the current choice to finish.');
 requireThat((p.alive&&r.turn===pid)||instant,'It is not your turn.');
 if(a.type==='draw'){requireThat(!pending,'Wait for the current action.');draw(r,p,now);return;}
 requireThat(a.type==='play','Unknown action.');requireThat(Array.isArray(a.cards)&&a.cards.length>=1&&a.cards.length<=3&&new Set(a.cards).size===a.cards.length,'Select one card, a pair, or three matching cards.');
 const cards=a.cards.map(id=>p.hand.find(c=>c.id===id));requireThat(cards.every(Boolean),'Those cards are not in your hand.');let effect=cards[0].type;
 if(cards.length>1){const clone=cards.filter(c=>c.type==='clone');const other=cards.filter(c=>c.type!=='clone');requireThat(comboMatches(cards)||(clone.length===1&&other.length>0&&comboMatches(other)),'Match titles; Feral Cat can replace only a Cat Card.');effect=cards.length===2?'pair':'triple';}
 else if(effect==='clone'){const top=r.discard.at(-1);requireThat(top&&top.type!=='clone','Clone needs a non-Clone card beneath it.');effect=top.type;}
 const actions=['skip','attack','favor','shuffle','future','alter','bottom','targeted','superSkip','shuffleNow','feed','grave','attackDead','clairvoyance','dig','reverse','personal','alterNow','share','swap','mark','catomic','bury','garbage','takeThat','barking','future5','exploding'];
 requireThat(cards.length>1||actions.includes(effect),'Use cats in matching combos, Nope during a reaction, and survival cards when you explode.');
 if(['favor','pair','triple','mark'].includes(effect)){const t=player(r,a.target);requireThat(t&&t.id!==pid&&t.alive&&t.hand.length>0,'Choose another living player who has cards.');}
 if(['targeted','takeThat'].includes(effect)){const t=player(r,a.target);requireThat(t&&t.id!==pid&&t.alive,'Choose another living player.');if(effect==='takeThat')requireThat(!r.takeThat?.[a.target],'That player already has an I’ll Take That waiting.');}
 if(effect==='feed')requireThat(player(r,a.target)&&!player(r,a.target).alive,'Choose a dead player.');
 if(['grave','attackDead'].includes(effect))requireThat(dead(r).length>0,'There are no dead players.');
 if(effect==='clairvoyance')requireThat(clair,'Play Clairvoyance while someone is returning Zombie Kitten explosions.');
 if(effect==='bury')requireThat(!r.takeThat?.[pid],"You cannot Bury while I'll Take That is in front of you.");
 if(effect==='barking'&&p.hand.filter(c=>c.type==='barking').length+(p.barking?1:0)>1){const t=player(r,a.target);requireThat(t&&t.alive&&t.id!==pid,'Choose another living player for the Barking pair.');}
 if(effect==='triple')requireThat(Object.hasOwn(NAMES,a.named)&&a.named!=='imploding'&&(a.named!=='exploding'||modeOf(r)==='recipes'),'Name a valid card.');
 p.hand=p.hand.filter(c=>!a.cards.includes(c.id));for(const c of cards)delete c.marked;r.discard.push(...cards);delete p.future;
 if(effect==='exploding'){requireThat(modeOf(r)==='recipes','You cannot play an Exploding Kitten.');r.discard=r.discard.filter(c=>!a.cards.includes(c.id));explosion(r,p,cards[0],now,null);return;}
 visual(r,'play',p.id,now,{cardType:cards[0].type});
 if(pending){r.stack??=[];r.stack.push(pending);}
 r.pending={kind:'reaction',actor:pid,effect,target:a.target??null,named:a.named??null,cardId:cards[0].id,nopes:0,passed:[pid],expires:now+REACTION_MS};
 if(effect==='barking')resolve(r,now);
 log(r,`${p.name} played ${effect==='pair'?'two':effect==='triple'?'three':''} ${NAMES[cards[0].type]}${a.target?` against ${player(r,a.target).name}`:''}.`,now);
}
export function join(r,p,now){const existing=r.players.find(q=>q.tokenHash===p.tokenHash);if(existing){existing.seen=now;return existing;}requireThat(r.phase==='lobby','This game has already started. Ask the host for a rematch.');const max=limits(r).max;requireThat(r.players.length<max,`This room is full (${max} players).`);requireThat(!r.players.some(q=>q.name.toLowerCase()===p.name.toLowerCase()),'That name is already taken in this room.');r.players.push(p);if(!r.host)r.host=p.id;log(r,`${p.name} joined the room.`,now);return p;}
export function view(r,pid,now){const me=player(r,pid);requireThat(me,'You are no longer in this room.');let pending=null;if(r.pending){const a=r.pending;pending={kind:a.kind,actor:a.actor,expires:a.expires,target:a.target??null};if(a.kind==='alter'&&a.actor===pid)pending.cards=a.cards.map(({id,type,art,faceUp})=>({id,type,art,...(faceUp?{faceUp}: {})}));if(a.kind==='reaction')Object.assign(pending,{effect:a.effect,nopes:a.nopes,lastNopeBy:lastNopeBy(a),passed:a.passed,named:a.named});if(a.kind==='dig'&&a.actor===pid)pending.card=a.card;if(a.kind==='reinsert'&&a.bury&&a.actor===pid)pending.card=a.kitten;if(a.kind==='steal'&&a.actor===pid)pending.cards=player(r,a.target).hand;if(a.kind==='reinsert')Object.assign(pending,{zombie:!!a.zombie,bury:!!a.bury,imploding:!!a.imploding,remaining:1+(a.remaining?.length||0)});if(a.kind==='contribute')pending.destination=a.destination;if(a.kind==='survive'&&a.actor===pid)Object.assign(pending,{canSave:me.hand.some(c=>c.type==='zombie'),canClone:r.turn===pid&&r.discard.at(-1)?.type==='zombie'&&me.hand.some(c=>c.type==='clone')});}
 return {ranked:!!r.ranking?.length&&r.ranking.every(p=>p.accountId),profileLinked:!!me.accountId,mode:modeOf(r),recipe:r.recipe??RECIPES[0]?.id,modeInfo:MODES[modeOf(r)],limits:limits(r),recipeInfo:modeOf(r)==='recipes'?recipeOf(r):null,edition:r.edition??'original',setup:r.setup??null,code:r.code,host:r.host,phase:r.phase,me:pid,hand:me.hand,future:me.future??null,knowledge:me.knowledge??null,direction:r.direction||1,players:r.players.map(p=>({id:p.id,name:p.name,avatarId:avatarFor(p),photoKey:p.photoKey,savedProfile:!!p.accountId,ready:p.ready,alive:p.alive,count:p.hand.length,online:now-p.seen<20000,grave:!!p.grave,barking:!!p.barking,takeThat:r.takeThat?.[p.id]??null,marked:p.hand.filter(c=>c.marked).map(plain)})),deckCount:r.deck.length,faceUp:r.deck.flatMap((c,i)=>c.faceUp?[{position:i+1,type:c.type}]:[]),discard:r.discard.slice(-1)[0]??null,pending,turn:r.turn,owed:r.owed,attacked:r.attacked,turnNumber:r.turnNumber,deadline:r.deadline,winner:r.winner??null,...(r.phase==='finished'&&r.winner?{finalHands:r.finalHands??finalHands(r)}:{}),round:r.round,visuals:r.visuals||[],steals:(r.steals||[]).filter(e=>now-e.at<7000&&(e.owner===pid||(e.taker===pid&&me.hand.some(c=>c.id===e.cardId)))),log:r.log,chat:r.chat,serverTime:now};
}
