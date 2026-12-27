export function createPortraits(tracker,enabled){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const live=new Map();
 let key='';
 function destroy(){for(const {timer} of live.values())clearTimeout(timer);live.clear()}
 function face(p,win=false){
  const id=p.avatarId;
  if(p.photoKey||!Number.isInteger(id)||id<20||id>23)return '';
  const mood=win?'win':live.get(p.id)?.mood||'idle';
  return `<span class="comic-face" aria-hidden="true" data-person="${id}" data-mood="${mood}" style="background-image:url('/api/profile?comic=${id}&view=seat&v=4');--lag:-${(performance.now()/1000+(id-20)*10.8)%43.2}s"></span>`;
 }
 function update(state){
  const round=JSON.stringify([state.code,state.round,state.phase]);
  if(key!==round){destroy();key=round}
  const events=tracker.update(state,enabled()&&!reduced.matches&&state.phase==='playing');
  function react(id,mood){
   const seat=Array.from(document.querySelectorAll('.comic-seat')).find(el=>el.dataset.motionPlayer===id);
   if(!seat)return;
   const set=value=>document.querySelectorAll('.comic-seat').forEach(el=>{
    if(el.dataset.motionPlayer===id)el.querySelector('.comic-face').dataset.mood=value;
   });
   clearTimeout(live.get(id)?.timer);
   set(mood);
   live.set(id,{mood,timer:setTimeout(()=>{live.delete(id);set('idle')},1800)});
  }
  for(const e of events){
   if(e.kind==='transfer'){react(e.actor,'shock');react(e.target,'play')}
   if(e.kind==='attack'){react(e.actor,'play');react(e.target,'shock')}
   if(e.kind==='skip'||e.kind==='nope'||e.kind==='defuse')react(e.actor,'play');
   if(e.kind==='explode')react(e.actor,'shock');
  }
 }
 return {face,update,destroy};
}
