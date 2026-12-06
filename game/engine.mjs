// Party Pack counts: [with paw print, without paw print]. Kittens are added separately.
export const GROUPS={defuse:[3,7],attack:[2,3],skip:[4,6],nope:[4,5],favor:[2,4],shuffle:[2,4],future:[3,3],taco:[3,4],potato:[3,4],melon:[3,4],beard:[3,4],rainbow:[3,4],alter:[2,4],bottom:[3,4],feral:[2,4],targeted:[2,3]};
export const COUNTS={exploding:9,...Object.fromEntries(Object.entries(GROUPS).map(([t,n])=>[t,n[0]+n[1]]))};
export const CAT_TYPES=['taco','potato','melon','beard','rainbow','feral'];
export function comboMatches(cards){return cards.every(c=>c.type===cards[0].type)||(cards.every(c=>CAT_TYPES.includes(c.type))&&new Set(cards.filter(c=>c.type!=='feral').map(c=>c.type)).size<=1);}
export function countsForPlayers(n){if(!Number.isInteger(n)||n<2||n>10)throw new GameError('A game needs 2–10 players.');return {exploding:n-1,...Object.fromEntries(Object.entries(GROUPS).map(([t,g])=>[t,n<=3?g[0]:n<=7?g[1]:g[0]+g[1]]))};}
export const NAMES = {exploding:'Exploding Kitten',defuse:'Defuse',attack:'Attack',skip:'Skip',nope:'Nope',favor:'Favor',shuffle:'Shuffle',future:'See the Future',taco:'Tacocat',potato:'Hairy Potato Cat',melon:'Cattermelon',beard:'Beard Cat',rainbow:'Rainbow-Ralphing Cat',alter:'Alter the Future',bottom:'Draw From the Bottom',feral:'Feral Cat',targeted:'Targeted Attack'};
export const REACTION_MS=10000, TURN_MS=120000, CHOICE_MS=90000;
export class GameError extends Error { constructor(message,status=400){super(message);this.status=status;} }
const requireThat=(ok,msg)=>{if(!ok)throw new GameError(msg);};
export function randomInt(max){ const a=new Uint32Array(1); const limit=2**32-(2**32%max); do{crypto.getRandomValues(a);}while(a[0]>=limit);return a[0]%max; }
export function shuffle(deck){for(let i=deck.length-1;i>0;i--){const j=randomInt(i+1);[deck[i],deck[j]]=[deck[j],deck[i]];}return deck;}
export const newCard=type=>({id:crypto.randomUUID(),type,art:randomInt(COUNTS[type]||1)});
const living=r=>r.players.filter(p=>p.alive);
const player=(r,id)=>r.players.find(p=>p.id===id);
const log=(r,text,now)=>{r.log.push({id:crypto.randomUUID(),text,at:now});r.log=r.log.slice(-60);};
export function makePlayer(name,tokenHash,now){requireThat(typeof name==='string'&&name.trim().length>=1&&name.trim().length<=24,'Use a name with 1–24 characters.');return {id:crypto.randomUUID(),name:name.trim(),tokenHash,hand:[],alive:true,ready:false,seen:now};}
export function createRoom(code,p,now){p.ready=true;return {edition:'party',code,host:p.id,players:[p],phase:'lobby',deck:[],discard:[],pending:null,turn:null,owed:1,attacked:false,turnNumber:0,deadline:0,log:[],chat:[],receipts:[],round:0,created:now};}
function start(r,now){const n=r.players.length,counts=countsForPlayers(n);requireThat(r.players.every(p=>p.ready),'Everyone must be ready.');
 // Extra Defuses go into the deck BEFORE the seven random cards are dealt.
 const deck=shuffle(Object.entries(counts).filter(([t])=>t!=='exploding').flatMap(([t,count])=>Array.from({length:t==='defuse'?count-n:count},()=>newCard(t))));
 for(const p of r.players){p.alive=true;p.hand=[newCard('defuse'),...deck.splice(0,7)];delete p.future;}
 deck.push(...Array.from({length:n-1},()=>newCard('exploding')));
 r.edition='party';r.setup={players:n,group:n<=3?'paw':n<=7?'no-paw':'all',total:Object.values(counts).reduce((a,b)=>a+b,0)};
 r.deck=shuffle(deck);r.discard=[];r.phase='playing';r.pending=null;r.turn=r.players[0].id;r.owed=1;r.attacked=false;r.turnNumber=1;r.deadline=now+TURN_MS;r.round++;r.winner=null;log(r,'Party Pack dealt. Game on!',now);
}
function clearFutures(r){for(const p of r.players)delete p.future;}
function next(r,now){const i=r.players.findIndex(p=>p.id===r.turn);for(let j=1;j<=r.players.length;j++){const p=r.players[(i+j)%r.players.length];if(p.alive){r.turn=p.id;break;}}r.turnNumber++;r.deadline=now+TURN_MS;}
function endTurn(r,now){clearFutures(r);r.owed--;if(r.owed<=0){r.owed=1;r.attacked=false;next(r,now);}else{r.turnNumber++;r.deadline=now+TURN_MS;}}
function winner(r,now){if(living(r).length===1){r.winner=living(r)[0].id;r.phase='finished';r.pending=null;r.deadline=0;log(r,`${living(r)[0].name} wins!`,now);return true;}return false;}
function eliminate(r,p,kitten,now){p.alive=false;r.discard.push(...p.hand,...(kitten?[kitten]:[]));p.hand=[];delete p.future;r.pending=null;log(r,`${p.name} exploded.`,now);if(!winner(r,now)){r.owed=1;r.attacked=false;next(r,now);}}
function draw(r,p,now,fromBottom=false){requireThat(r.deck.length>0,'The draw pile is empty.');clearFutures(r);const card=fromBottom?r.deck.pop():r.deck.shift();log(r,`${p.name} drew a card${fromBottom?' from the bottom':''}.`,now);
 if(card.type!=='exploding'){p.hand.push(card);endTurn(r,now);return;}
 log(r,`${p.name} drew an Exploding Kitten!`,now);
 const defuse=p.hand.findIndex(c=>c.type==='defuse');
 if(defuse<0){eliminate(r,p,card,now);return;}
 r.discard.push(...p.hand.splice(defuse,1));r.pending={kind:'reinsert',actor:p.id,kitten:card,expires:now+CHOICE_MS};log(r,`${p.name} used Defuse and is choosing a secret position.`,now);
}
function give(r,target,actor,cardId,now){const i=target.hand.findIndex(c=>c.id===cardId);requireThat(i>=0,'Choose a card from your hand.');actor.hand.push(...target.hand.splice(i,1));log(r,`${target.name} gave ${actor.name} a card.`,now);r.pending=null;r.deadline=now+TURN_MS;}
function resolve(r,now){const a=r.pending;if(!a||a.kind!=='reaction')return;r.pending=null;r.deadline=now+TURN_MS;
 if(a.nopes%2){log(r,'The action was canceled by Nope.',now);return;}
 const p=player(r,a.actor),target=player(r,a.target);
 switch(a.effect){
 case 'skip':endTurn(r,now);break;
 case 'targeted':
 case 'attack':r.owed=r.attacked?r.owed+2:2;r.attacked=true;clearFutures(r);if(a.effect==='targeted'){r.turn=a.target;r.turnNumber++;r.deadline=now+TURN_MS;}else next(r,now);break;
 case 'bottom':draw(r,p,now,true);break;
 case 'alter':clearFutures(r);r.pending={kind:'alter',actor:p.id,cards:r.deck.slice(0,3),expires:now+CHOICE_MS};break;
 case 'shuffle':shuffle(r.deck);clearFutures(r);log(r,`${p.name} shuffled the draw pile.`,now);break;
 case 'future':p.future={id:crypto.randomUUID(),cards:r.deck.slice(0,3).map(c=>({type:c.type,art:c.art}))};break;
 case 'favor':if(target?.alive&&target.hand.length)r.pending={kind:'favor',actor:p.id,target:target.id,expires:now+CHOICE_MS};else log(r,'No card could be given.',now);break;
 case 'pair':if(target?.alive&&target.hand.length){p.hand.push(...target.hand.splice(randomInt(target.hand.length),1));log(r,`${p.name} stole a random card from ${target.name}.`,now);}break;
 case 'triple':{const i=target?.hand.findIndex(c=>c.type===a.named)??-1;if(i>=0){p.hand.push(...target.hand.splice(i,1));log(r,`${p.name} took ${NAMES[a.named]} from ${target.name}.`,now);}else log(r,`${target.name} did not have ${NAMES[a.named]}.`,now);break;}
 }
}
export function tick(r,now){if(r.phase!=='playing')return false;const a=r.pending;if(a){if(now<a.expires)return false;
 if(a.kind==='reaction')resolve(r,now);
 else if(a.kind==='alter'){r.pending=null;r.deadline=now+TURN_MS;log(r,'Alter the Future timed out; the original order was kept.',now);}
 else if(a.kind==='favor'){const t=player(r,a.target);give(r,t,player(r,a.actor),t.hand[randomInt(t.hand.length)].id,now);}
 else if(a.kind==='reinsert'){r.deck.splice(randomInt(r.deck.length+1),0,a.kitten);r.pending=null;endTurn(r,now);log(r,'The kitten was returned to a random secret position after the timer expired.',now);}
 return true;}
 if(now>=r.deadline){log(r,'Turn timer expired: drawing automatically.',now);draw(r,player(r,r.turn),now);return true;}return false;
}
export function act(r,pid,a,now){const p=player(r,pid);requireThat(p,'You are no longer in this room.');p.seen=now;
 if(a.type==='heartbeat')return;
 if(a.type==='chat'){requireThat(typeof a.text==='string'&&a.text.trim().length>0&&a.text.length<=300,'Messages need 1–300 characters.');requireThat(!p.lastChat||now-p.lastChat>=1000,'Please wait a second before sending another message.');p.lastChat=now;r.chat.push({id:crypto.randomUUID(),name:p.name,text:a.text.trim(),at:now});r.chat=r.chat.slice(-60);return;}
 if(a.type==='ready'){requireThat(r.phase==='lobby','The game has already started.');p.ready=!!a.ready;return;}
 if(a.type==='start'){requireThat(r.phase==='lobby'&&r.host===pid,'Only the host can start a waiting game.');start(r,now);return;}
 if(a.type==='rematch'){requireThat(r.phase==='finished'&&r.host===pid,'Only the host can open a rematch after the game.');r.phase='lobby';r.pending=null;r.deck=[];r.discard=[];r.turn=null;r.winner=null;for(const q of r.players){q.hand=[];q.ready=q.id===pid;q.alive=true;delete q.future;}return;}
 if(a.type==='leave'||a.type==='kick'){
 requireThat(r.phase!=='playing','You can leave the table after this game. Close the tab to disconnect; timers keep play moving.');
 const target=a.type==='kick'?a.target:pid;requireThat(a.type==='leave'||(pid===r.host&&target!==pid),'Only the host can remove other players.');
 r.players=r.players.filter(q=>q.id!==target);if(target===r.host)r.host=r.players[0]?.id??null;log(r,`${target===pid?p.name:'A player'} left the room.`,now);return;
 }
 requireThat(r.phase==='playing'&&p.alive,'You are not an active player.');
 const pending=r.pending;
 if(pending?.kind==='reaction'){
 requireThat(a.type==='nope'||a.type==='pass','Wait for the reaction window.');
 if(a.type==='nope'){const i=p.hand.findIndex(c=>c.type==='nope');requireThat(i>=0,'You do not have a Nope.');r.discard.push(...p.hand.splice(i,1));pending.nopes++;pending.passed=[pid];pending.expires=now+REACTION_MS;log(r,`${p.name} played Nope (${pending.nopes%2?'canceled':'restored'}).`,now);}
 else{if(!pending.passed.includes(pid))pending.passed.push(pid);if(living(r).every(q=>pending.passed.includes(q.id)))resolve(r,now);}
 return;
 }
 if(pending?.kind==='alter'){requireThat(a.type==='reorder'&&pending.actor===pid,'Waiting for a private future reorder.');const ids=pending.cards.map(c=>c.id);requireThat(Array.isArray(a.order)&&a.order.length===ids.length&&new Set(a.order).size===ids.length&&a.order.every(id=>ids.includes(id)),'Use each revealed card exactly once.');r.deck.splice(0,ids.length,...a.order.map(id=>pending.cards.find(c=>c.id===id)));clearFutures(r);r.pending=null;r.deadline=now+TURN_MS;log(r,`${p.name} rearranged the future privately.`,now);return;}
 if(pending?.kind==='reinsert'){requireThat(a.type==='reinsert'&&pending.actor===pid,'Waiting for the kitten to be returned.');requireThat(Number.isInteger(a.position)&&a.position>=0&&a.position<=r.deck.length,'Choose a valid position.');r.deck.splice(a.position,0,pending.kitten);r.pending=null;log(r,`${p.name} returned the kitten secretly.`,now);endTurn(r,now);return;}
 if(pending?.kind==='favor'){requireThat(a.type==='give'&&pending.target===pid,'Waiting for a Favor.');give(r,p,player(r,pending.actor),a.cardId,now);return;}
 requireThat(r.turn===pid,'It is not your turn.');
 if(a.type==='draw'){draw(r,p,now);return;}
 requireThat(a.type==='play','Unknown action.');
 requireThat(Array.isArray(a.cards)&&a.cards.length>=1&&a.cards.length<=3&&new Set(a.cards).size===a.cards.length,'Select one card, a pair, or three matching cards.');
 const cards=a.cards.map(id=>p.hand.find(c=>c.id===id));requireThat(cards.every(Boolean),'Those cards are not in your hand.');
 let effect=cards[0].type;
 if(cards.length>1){requireThat(comboMatches(cards),'Match titles; Feral Cat can replace only a Cat Card.');effect=cards.length===2?'pair':'triple';}
 else requireThat(['skip','attack','favor','shuffle','future','alter','bottom','targeted'].includes(effect),'Use cats in matching combos, Nope during a reaction, and Defuse when you explode.');
 if(['favor','pair','triple'].includes(effect)){const t=player(r,a.target);requireThat(t&&t.id!==pid&&t.alive&&t.hand.length>0,'Choose another living player who has cards.');}
 if(effect==='targeted'){const t=player(r,a.target);requireThat(t&&t.id!==pid&&t.alive,'Choose another living player.');}
 if(effect==='triple')requireThat(Object.hasOwn(COUNTS,a.named)&&a.named!=='exploding','Name a valid card.');
 p.hand=p.hand.filter(c=>!a.cards.includes(c.id));r.discard.push(...cards);delete p.future;
 r.pending={kind:'reaction',actor:pid,effect,target:a.target??null,named:a.named??null,nopes:0,passed:[pid],expires:now+REACTION_MS};
 log(r,`${p.name} played ${effect==='pair'?'two':effect==='triple'?'three':''} ${NAMES[cards[0].type]}${a.target?` against ${player(r,a.target).name}`:''}.`,now);
}
export function join(r,p,now){const existing=r.players.find(q=>q.tokenHash===p.tokenHash);if(existing){existing.seen=now;return existing;}requireThat(r.phase==='lobby','This game has already started. Ask the host for a rematch.');requireThat(r.players.length<10,'This room is full (10 players).');requireThat(!r.players.some(q=>q.name.toLowerCase()===p.name.toLowerCase()),'That name is already taken in this room.');r.players.push(p);if(!r.host)r.host=p.id;log(r,`${p.name} joined the room.`,now);return p;}
export function view(r,pid,now){const me=player(r,pid);requireThat(me,'You are no longer in this room.');let pending=null;if(r.pending){const a=r.pending;pending={kind:a.kind,actor:a.actor,expires:a.expires,target:a.target??null};if(a.kind==='alter'&&a.actor===pid)pending.cards=a.cards.map(({id,type,art})=>({id,type,art}));if(a.kind==='reaction')Object.assign(pending,{effect:a.effect,nopes:a.nopes,passed:a.passed,named:a.named});}
 return {edition:r.edition??'original',setup:r.setup??null,code:r.code,host:r.host,phase:r.phase,me:pid,hand:me.hand,future:me.future??null,players:r.players.map(p=>({id:p.id,name:p.name,ready:p.ready,alive:p.alive,count:p.hand.length,online:now-p.seen<20000})),deckCount:r.deck.length,discard:r.discard.slice(-1)[0]??null,pending,turn:r.turn,owed:r.owed,attacked:r.attacked,turnNumber:r.turnNumber,deadline:r.deadline,winner:r.winner??null,round:r.round,log:r.log,chat:r.chat,serverTime:now};
}
