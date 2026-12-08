import {createRoom,makePlayer,join,act,view,tick} from './engine.mjs';
// An isolated browser-only game. This module never contacts multiplayer storage.
export function createPractice(restore=false){
 let room,revision=0,nextBot=Date.now()+2500;
 if(restore){try{const saved=JSON.parse(sessionStorage.getItem('tabletop-practice-state'));room=saved.room;revision=saved.revision;}catch{}}
 if(!room){const now=Date.now(),human=makePlayer('You','practice-you',now);room=createRoom('PRACTICE',human,now);for(const name of ['Milo · bot','Luna · bot','Cleo · bot']){const bot=makePlayer(name,name,now);join(room,bot,now);bot.ready=true;}act(room,human.id,{type:'start'},now);}
 const human=room.players[0].id;
 function request(action){const now=Date.now();for(const player of room.players)player.seen=now;
  if(action){if(action.type==='leave'){sessionStorage.removeItem('tabletop-practice');sessionStorage.removeItem('tabletop-practice-state');return {left:true};}act(room,human,action,now);if(['rematch','end-game','settings'].includes(action.type))for(const p of room.players)p.ready=true;revision++;nextBot=now+2200;}
  if(tick(room,now))revision++;
  if(room.phase==='playing'&&now>=nextBot){const pending=room.pending;
   if(pending?.kind==='reaction'){for(const p of room.players.filter(p=>p.id!==human&&p.alive)){if(room.pending?.kind==='reaction'&&!room.pending.passed.includes(p.id)){act(room,p.id,{type:'pass'},now);revision++;}}}
   else if(pending&&(pending.target||pending.actor)!==human){pending.expires=now;if(tick(room,now))revision++;}
   else if(!pending&&room.turn!==human){const bot=room.players.find(p=>p.id===room.turn);const safe=bot.hand.find(c=>['skip','attack','shuffle'].includes(c.type));if(safe&&Math.random()<.55)act(room,bot.id,{type:'play',cards:[safe.id]},now);else act(room,bot.id,{type:'draw'},now);revision++;}
   nextBot=now+2200;
  }
  sessionStorage.setItem('tabletop-practice-state',JSON.stringify({room,revision}));return {...view(room,human,now),revision};
 }
 return {request};
}
