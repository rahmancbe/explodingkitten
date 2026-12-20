// Classic V2 effects and shared private hand feedback: disposable, non-interactive overlays. No game state or timers are changed.
export function createVisualTracker(){
 let room=null,round=null,seen=new Set();
 return {update(state,enabled){
  const entries=state.visuals||[],initial=room!==state.code||round!==state.round;
  const fresh=initial?[]:entries.filter(e=>!seen.has(e.id)&&state.serverTime-e.at>=0&&state.serverTime-e.at<7000);
  room=state.code;round=state.round;seen=new Set(entries.map(e=>e.id));
  return enabled&&!initial&&['playing','finished'].includes(state.phase)?fresh.slice(-6):[];
 }};
}
export function createClassicMotion({enabled,cardHTML,motionEnabled,cardName}){
 const tracker=createVisualTracker(),animations=new Set(),timers=new Set();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let layer=null,dead=false;
 const allowed=()=>!dead&&enabled()&&!reduced.matches;
 const rect=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width&&r.height?{x:r.left,y:r.top,w:r.width,h:r.height}:null;};
 function capture(state){
  const seats={};document.querySelectorAll('[data-motion-player]').forEach(el=>seats[el.dataset.motionPlayer]=rect(el));
  const hand={};document.querySelectorAll('.hand-card[data-card]').forEach(el=>hand[el.dataset.card]=rect(el));
  return {seats,hand,cards:state?.hand||[],deck:rect(document.querySelector('.deck-button')),discard:rect(document.querySelector('.discard-pile .card-inspect,.discard-pile .empty-pile')),me:state?.me};
 }
 function clear(){for(const a of animations)a.cancel();animations.clear();for(const t of timers)clearTimeout(t);timers.clear();layer?.remove();layer=null;}
 function check(){if(!allowed())clear();markReceived();}
 function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);if(allowed())fn();},ms);timers.add(id);}
 function node(html,r){if(!r)return null;if(!layer){layer=document.createElement('div');layer.className='classic-motion-layer';layer.setAttribute('aria-hidden','true');document.body.append(layer);}const el=document.createElement('div');el.className='classic-motion-sprite';el.innerHTML=html;Object.assign(el.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'});layer.append(el);return el;}
 function animate(el,frames,duration=500,remove=true){if(!el)return;const a=el.animate(frames,{duration,easing:'ease-in-out',fill:'forwards'});animations.add(a);a.finished.catch(()=>{}).finally(()=>{animations.delete(a);if(remove)el.remove();});}
 function back(){return '<div class="classic-motion-back"><b>EXPLODING<br>KITTENS</b><span>✳</span></div>';}
 function compact(r,width=70){if(!r)return null;const w=Math.min(width,r.w),h=w/0.69;return {x:r.x+(r.w-w)/2,y:r.y+(r.h-h)/2,w,h};}
 function flight(html,from,to,duration=500){if(!from||!to)return;const r=compact(from,Math.min(100,from.w)),end=compact(to,r.w);const el=node(html,r),dx=end.x-r.x,dy=end.y-r.y;animate(el,[{transform:'translate(0,0)',opacity:1},{transform:`translate(${dx*.5}px,${dy*.5-12}px) rotate(-3deg)`,offset:.5,opacity:1},{transform:`translate(${dx}px,${dy}px)`,opacity:.15}],duration);}
 function badge(text,r,color){if(!r)return;const b=node('',{x:r.x,y:r.y+r.h*.65,w:r.w,h:30});const span=document.createElement('span');span.className='classic-motion-badge';span.textContent=text;span.style.background=color;b.append(span);animate(b,[{opacity:0,transform:'translateY(4px)'},{opacity:1,offset:.22},{opacity:1,offset:.75},{opacity:0,transform:'translateY(-4px)'}],750);}
 function ring(r,color){if(!r)return;const el=node('',r);el.classList.add('classic-motion-ring');el.style.borderColor=color;animate(el,[{opacity:0},{opacity:.9,offset:.35},{opacity:0}],650);}
 function fan(r,count=3,reorder=false){if(!r)return;for(let i=0;i<count;i++){const c=compact(r,Math.min(60,r.w*.55)),el=node(back(),c),spread=(i-(count-1)/2)*Math.min(20,r.w/5);animate(el,[{transform:'translateX(0) rotate(0deg)',opacity:0},{transform:`translateX(${spread}px) rotate(${(i-1)*4}deg)`,opacity:1,offset:.3},{transform:`translate(${reorder?-spread:spread}px,${reorder&&i===0?-18:0}px) rotate(0deg)`,opacity:1,offset:.75},{transform:'translateX(0)',opacity:0}],reorder?800:600);}}
 function effect(e,before,state){
  if(!allowed())return;const now=capture(state),seat=id=>now.seats[id]||before.seats[id];const actor=seat(e.actor),target=seat(e.target),deck=now.deck,discard=now.discard;
  switch(e.kind){
   case 'draw':flight(back(),deck,e.actor===state.me?rect(document.querySelector('.hand')):actor);break;
   case 'play':{const c=before.cards.find(c=>c.type===e.cardType),from=e.actor===state.me&&c?before.hand[c.id]:actor;flight(cardHTML(e.cardType),from,discard);break;}
   case 'shuffle':if(deck)for(let i=0;i<3;i++){const el=node(back(),deck);animate(el,[{transform:'translateX(0)'},{transform:`translateX(${i%2?-12:12}px) rotate(${i%2?-3:3}deg)`,offset:.25},{transform:`translateX(${i%2?9:-9}px) rotate(${i%2?2:-2}deg)`,offset:.6},{transform:'translateX(0)',opacity:0}],600);}break;
   case 'transfer':flight(back(),actor,target);break;
   case 'return':flight(back(),actor,deck);break;
   case 'skip':ring(actor,'#67bbed');badge('SKIP',actor,'#82c8f1');ring(target,'#68f4d5');break;
   case 'attack':{if(discard&&target){const dot=node('<span class="classic-motion-dot"></span>',compact(discard,12));const r=compact(target,12),s=compact(discard,12);animate(dot,[{transform:'translate(0,0)',opacity:0},{opacity:1,offset:.2},{transform:`translate(${r.x-s.x}px,${r.y-s.y}px)`,opacity:0}],450);}ring(target,'#e5a75c');badge(`${e.turns} TURN${e.turns===1?'':'S'}`,target,'#edb45d');break;}
   case 'nope':flight(cardHTML('nope'),actor,discard,300);later(()=>badge(e.restored?'RESTORED':'CANCELLED',discard,e.restored?'#94d4a5':'#ee9d92'),220);break;
   case 'future':case 'alter':{fan(deck,e.count||3,e.kind==='alter');if(e.actor===state.me){document.querySelectorAll('.future-cards .approved-card,.future-cards .original-card,.reorder-cards .approved-card,.reorder-cards .original-card').forEach((el,i)=>animate(el,[{transform:`translateY(${8+i*2}px)`,opacity:.65},{transform:'translateY(0)',opacity:1}],350+i*40,false));}break;}
   case 'reverse':document.querySelectorAll('.static-turn-arrows span,.turn-direction').forEach(el=>animate(el,[{opacity:.25},{opacity:1}],450,false));break;
   case 'defuse':ring(actor,'#87d69a');ring(discard,'#87d69a');badge('SAFE',actor,'#94d4a5');break;
   case 'explode':ring(actor,'#ce7b70');badge('OUT',actor,'#da9c92');if(actor)for(let i=0;i<5;i++){const r={x:actor.x+actor.w/2-9,y:actor.y,w:18,h:18},el=node('<span class="classic-motion-smoke"></span>',r);animate(el,[{transform:'translate(0,0) scale(.5)',opacity:.4},{transform:`translate(${(i-2)*11}px,${-24-i*4}px) scale(1.8)`,opacity:0}],750);}break;
  }
 }
 const theftTracker=createVisualTracker();
 let feedback=null,expiry,context;
 // The app rebuilds the hand on sync. Reapply the marker without restarting its timer.
 const received=new Map();
 function markReceived(){
  for(const el of document.querySelectorAll('.hand-card[data-card]')){
   el.classList.toggle('just-received',received.has(el.dataset.card));
  }
 }
 function forgetReceived(){
  for(const timer of received.values())clearTimeout(timer);
  received.clear();
  markReceived();
 }
 function highlight(id){
  clearTimeout(received.get(id));
  received.set(id,setTimeout(()=>{received.delete(id);markReceived();},3500));
  markReceived();
 }
 function dismiss(){clearTimeout(expiry);feedback?.remove();feedback=null;}
 function stolenCards(state,before){
  const key=JSON.stringify([state.code,state.round,state.me]);
  const visible=!dead&&!document.hidden&&location.hash==='#table'&&state.phase==='playing';
  if(!visible||context!==key){dismiss();forgetReceived();}
  const transfers=theftTracker.update({...state,visuals:state.steals},visible&&context===key);
  context=key;
  const messages=[];
  for(const loss of transfers){
   const incoming=loss.taker===state.me;
   const card=(incoming?state.hand:before.cards).find(c=>c.id===loss.cardId);
   if(!card||(!incoming&&loss.owner!==before.me))continue;
   if(!messages.length){
    dismiss();
    feedback=document.createElement('div');
    feedback.className='steal-feedback';
    feedback.setAttribute('role','status');
    document.body.append(feedback);
   }
   if(incoming){
    highlight(card.id);
    messages.push('You received '+cardName(card.type));
    continue;
   }
   const who=state.players.find(p=>p.id===loss.taker)?.name||'Someone';
   messages.push(who+' took '+cardName(card.type));
   const box=before.hand[card.id];
   if(!box||reduced.matches||!motionEnabled())continue;
   const ghost=document.createElement('div');
   ghost.className='stolen-card-ghost';
   ghost.setAttribute('aria-hidden','true');
   ghost.innerHTML=cardHTML(card);
   Object.assign(ghost.style,{left:box.x+'px',top:box.y+'px',width:box.w+'px',height:box.h+'px'});
   feedback.append(ghost);
   ghost.animate([
    {transform:'translateY(0)',opacity:1},
    {transform:'translateY(-10px)',opacity:1,offset:.2},
    {transform:'translateY(-12px)',opacity:1,offset:.55},
    {transform:'translateY(-22px)',opacity:0}
   ],{duration:1450,easing:'ease-out',fill:'forwards'}).finished.then(()=>ghost.remove(),()=>ghost.remove());
  }
  if(messages.length){
   const notice=document.createElement('div');
   notice.className='stolen-card-notice';
   notice.textContent=messages.join(' · ');
   feedback.append(notice);
   expiry=setTimeout(dismiss,3200);
  }
 }
 function accept(state,before){stolenCards(state,before);const events=tracker.update(state,allowed());events.forEach((e,i)=>later(()=>effect(e,before,state),i*140));}
 function reset(){forgetReceived();dismiss();clear();}
 function hidden(){if(document.hidden)reset();}reduced.addEventListener('change',check);document.addEventListener('visibilitychange',hidden);window.addEventListener('resize',clear);window.addEventListener('hashchange',reset);
 return {capture,accept,check,destroy(){dead=true;reset();reduced.removeEventListener('change',check);document.removeEventListener('visibilitychange',hidden);window.removeEventListener('resize',clear);window.removeEventListener('hashchange',reset);}};
}
