(async()=>{
'use strict';
if(window.__gameCleanup)window.__gameCleanup();
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const {createPortraits}=await import("/portraits.mjs");
const {createClassicMotion,createVisualTracker}=await import('/classic-motion.mjs');
const {createChatTracker}=await import('/tabletop-ui.mjs');const chatTracker=createChatTracker();let sideTab='activity';
let layoutTheme=localStorage.getItem('tabletop-layout')==='social'?'social':'classic2';
function applyLayout(){if(layoutTheme==='social'&&document.querySelector('.phone-table')){sheet=false;sideTab='activity'}document.querySelector('link[href="/tabletop.css"]').media=layoutTheme==='social'?'all':'not all';document.querySelector('link[href="/classic-layout.css"]').media=layoutTheme!=='social'?'all':'not all';document.querySelector('link[href="/classic-v2.css"]').media=layoutTheme==='classic2'?'all':'not all';document.body.dataset.layout=layoutTheme;}
applyLayout();
let practice=null;let cardTheme=localStorage.getItem('tabletop-card-theme')||'original';let gentleMotion=localStorage.getItem('tabletop-motion')!=='off';
const app=$('#app'),modal=$('#modal');app.addEventListener('keydown',e=>{if(e.target.matches('[data-social-tab]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?'activity':e.key==='End'?'chat':e.target.dataset.socialTab==='chat'?'activity':'chat';document.getElementById(next+'-tab')?.click();}});let stopped=false,state=null,busy=false,polling=false,selected=[],lastRender='',toastTimer,pollTimer,clockTimer,heartbeatAt=0,clockOffset=0,seenFuture=null,alterOrder=[],alterKey='',showCopies=false,catalogMode='party',profile=null,authMode='login',authBusy=false,leaderMode='all',leaderSort='points',leaderPeriod='month',leaderData=null,leaderError='',leaderLoading=false,usernameDraft='',usernameEdited=false;let focusGame=localStorage.getItem('ek-focus-game')!=='false';
const [partyCards,modeCards,config,tintedCards,rebuiltCards]=await Promise.all([fetch('/card-data.json').then(r=>r.json()),fetch('/mode-card-data.json').then(r=>r.json()),fetch('/mode-config.json').then(r=>r.json()),fetch('/tinted-cards.json').then(r=>r.json()),fetch('/rebuilt-cards.json').then(r=>r.json())]);
const catalogs={party:partyCards,classic:partyCards.filter(c=>config.classic[c.id]).map(c=>({...c,count:config.classic[c.id]})),...modeCards};const cards=[...new Map(Object.values(catalogs).flat().map(c=>[c.id,c])).values()];const byId=Object.fromEntries(cards.map(c=>[c.id,c]));const modeName=()=>config.modes[state?.mode||'party'].name;const activeCards=()=>catalogs[location.hash==='#cards'?catalogMode:state?.mode||catalogMode]||partyCards;
let token,room,name;try{token=sessionStorage.getItem('ek-seat')||localStorage.getItem('ek-session');if(!token){token=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');localStorage.setItem('ek-session',token);}room=new URL(location.href).searchParams.get('room')||localStorage.getItem('ek-room')||'';name=localStorage.getItem('ek-name')||'';}catch{app.innerHTML='<p class="loading">Enable browser storage to keep your private player session, then reload.</p>';return;}
const catTypes=['taco','potato','melon','beard','rainbow','feral','lantern','decat','electro','vampire','zombiecat'];
const baseMatches=cs=>cs.every(c=>c.type===cs[0].type)||(cs.every(c=>catTypes.includes(c.type))&&new Set(cs.filter(c=>c.type!=='feral').map(c=>c.type)).size<=1);
const matches=cs=>baseMatches(cs)||(cs.filter(c=>c.type==='clone').length===1&&baseMatches(cs.filter(c=>c.type!=='clone')));
const nowTypes=['shuffleNow','alterNow','feed','clairvoyance'];
const canNow=c=>c&&nowTypes.includes(c.type)&&(my().alive||state.mode==='zombie')&&(!state.pending||state.pending.kind==='reaction'||c.type==='clairvoyance'&&state.pending.actor!==state.me&&(state.pending.kind==='revive'||state.pending.kind==='reinsert'&&state.pending.zombie));
const canChoose=c=>state?.phase==='playing'&&((my().alive&&state.turn===state.me&&!state.pending)||(['favor','contribute'].includes(state.pending?.kind)&&state.pending.target===state.me)||canNow(c));
const setupLabel=n=>n<=3?'Paw-print set · 2–3 players':n<=7?'Non-paw set · 4–7 players':'Both sets · 8–10 players';
const my=()=>state?.players.find(p=>p.id===state.me);const pname=id=>state?.players.find(p=>p.id===id)?.name||'Player';
const cardHTML=(card,size='')=>{const type=typeof card==='string'?card:card.type,c=activeCards().find(c=>c.id===type)||byId[type],art=typeof card==='string'?0:card.art||0;if(!c)return '';const mode=location.hash==='#cards'?catalogMode:state?.mode||catalogMode;const design=cardTheme==='illustrated'?tintedCards[type]:rebuiltCards[type==='exploding'&&mode==='zombie'?'explodingZombie':type];if(design){const [x,y,w,h]=design.rect,[sw,sh]=design.size;return `<span class="approved-card ${size}" role="img" aria-label="${esc(c.name)}" data-card-art="${esc(type)}" data-art-theme="${cardTheme==='illustrated'?'illustrated':'rebuilt'}"><span class="approved-face" style="${cardTheme==='original'?'border-radius:4%;':''}--card-ratio:${w/h};background-image:url('${design.sheet}');background-size:${sw/w*100}% ${sh/h*100}%;background-position:${x/(sw-w)*100}% ${y/(sh-h)*100}%"></span></span>`;}return `<img class="original-card ${size}" src="${esc(c.images[art%c.images.length])}" alt="${esc(c.name)}" loading="lazy" draggable="false">`;};

// Multiplayer keeps #room while playing. Practice uses #table.
const tableVisible=()=>!document.hidden&&!!app.querySelector('.table-page');
const classicMotion=createClassicMotion({tableVisible,enabled:()=>layoutTheme==='classic2'&&gentleMotion&&tableVisible(),cardHTML,motionEnabled:()=>gentleMotion,cardName:type=>activeCards().find(c=>c.id===type)?.name||byId[type]?.name||type});
const avatarTypes=["defuse", "skip", "future", "exploding", "nope", "attack", "alterNow", "taco", "favor", "shuffle", "potato", "melon", "beard", "rainbow", "decat", "bottom", "feral", "targeted", "attackDead", "lantern"];
const portraits=createPortraits(createVisualTracker(),()=>layoutTheme==='classic2'&&gentleMotion);
const avatar=p=>{
 let i=p?.avatarId;
 if(!Number.isInteger(i))i=Array.from(String(p?.id||p?.name)).reduce((a,c)=>a+c.charCodeAt(0),0)%20;
 const picture=/^[a-f0-9]{32}$/.test(p?.photoKey)?'/api/profile?photo='+p.photoKey:i>=20&&i<24?'/api/profile?comic='+i+'&v=4':null;
 if(picture||i<16)return `<span class="avatar cat-avatar" aria-hidden="true" data-avatar="${i}" style="--avatar-image:url('${picture||'/club-avatars.png'}');--avatar-size:${picture?'cover':'400% 400%'};--avatar-position:${picture?'center':(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%'}"></span>`;
 const art=tintedCards[avatarTypes[i%20]],[x,y,w,h]=art.rect,[sw,sh]=art.size,crop=w*.76,cx=x+w*.12,cy=y+h*.27;return `<span class="avatar cat-avatar" aria-hidden="true" data-avatar="${i%20}" style="--avatar-image:url('${art.sheet}');--avatar-size:${sw/crop*100}% ${sh/crop*100}%;--avatar-position:${cx/(sw-crop)*100}% ${cy/(sh-crop)*100}%"></span>`;};
const entryAvatar=m=>{const p=m.playerId?(state.players.find(p=>p.id===m.playerId)||{id:m.playerId,avatarId:m.avatarId}):state.players.find(p=>m.name===p.name)||(m.text?(()=>{const matches=state.players.filter(p=>m.text.startsWith(p.name+' '));return matches.length===1?matches[0]:null;})():null);return p?avatar(p):'<span class="system-avatar" aria-hidden="true">✳</span>';};

const btn=(label,action,disabled=false,cls='')=>`<button class="button ${cls}" data-action="${action}" data-server ${busy||disabled?'disabled':''}>${label}</button>`;
function toast(t){$('#toast').textContent=t;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),5000);}
function status(t,ok=true){$('#connection').textContent=t;$('#connection').className=ok?'live-status':'offline-status';}
function open(title,body){$('#modal-content').innerHTML=`<div class="modal-inner"><div class="modal-header"><h2>${esc(title)}</h2><button class="modal-close" data-action="close" aria-label="Close dialog">×</button></div>${body}</div>`;if(!modal.open)modal.showModal();}
function close(){if(modal.open)modal.close();}
async function request(path,body){if(practice&&path.startsWith('/api/rooms'))return practice.request(body);const options={headers:{'Authorization':`Bearer ${token}`},cache:'no-store'};if(body){options.method='POST';options.headers['Content-Type']='application/json';options.body=JSON.stringify(body);}let response;
 for(let attempt=0;attempt<2;attempt++){try{response=await fetch(path,{...options,signal:AbortSignal.timeout(12000)});break;}catch(e){if(attempt)throw e;}}
 const data=await response.json();if(!response.ok){const e=new Error(data.error||'Request failed.');e.status=response.status;throw e;}return data;
}
function accept(data){if(stopped||data.left)return;if(state&&state.code===data.code&&state.revision>data.revision)return;if(state?.phase!=='lobby'&&data.phase==='lobby'){close();seenFuture=null;}if(state?.code!==data.code||(!state?.pending&&data.pending&&sheet)){sideTab='activity';sheet=false;}chatTracker.update(data.code,data.chat,data.me,sideTab==='chat'&&document.visibilityState==='visible'&&location.hash==='#table');const previousState=state;if(data.phase==='finished'&&previousState?.phase==='playing'){close();selected=[];}const motionBefore=classicMotion.capture(previousState);clockOffset=data.serverTime-Date.now();state=data;
 if(practice&&profile)Object.assign(my(),{avatarId:profile.avatarId,photoKey:profile.photoKey});
 if(previousState?.code===data.code&&data.phase==='playing'){
  if(data.turn===data.me&&(previousState.turn!==data.turn||previousState.turnNumber!==data.turnNumber||previousState.phase!=='playing'))playSound('turn');
  else if(data.discard?.id!==previousState.discard?.id||data.deckCount!==previousState.deckCount)playSound('card');
 }
 if(previousState?.code!==data.code||previousState?.phase!==data.phase)starter='random';
 const key=state.pending?.kind==='alter'&&state.pending.actor===state.me?state.pending.cards.map(c=>c.id).join(','):'';if(key!==alterKey){alterKey=key;alterOrder=state.pending?.cards?.map(c=>c.id)||[];}room=data.code;localStorage.setItem('ek-room',room);rememberRoom();status(practice?'Practice · bots':'Preview · synced');selected=selected.filter(id=>state.hand.some(c=>c.id===id));render();
 if(state.phase==='playing'&&state.future&&state.future.id!==seenFuture){seenFuture=state.future.id;showFuture();}classicMotion.accept(data,motionBefore);portraits.update(data);}
async function sync(){if(polling||!room||stopped)return;polling=true;const syncRoom=room,syncToken=token;try{const heartbeat=state&&Date.now()-heartbeatAt>8000;const data=await request(`/api/rooms/${encodeURIComponent(room)}`,heartbeat?{type:'heartbeat',requestId:crypto.randomUUID()}:null);if(syncRoom!==room||syncToken!==token)return;if(heartbeat)heartbeatAt=Date.now();accept(data);}catch(e){status(e.status===403?'Join to play':'Reconnecting…',false);if(e.status===401&&(state||profile)){profile=null;authMode='login';state=null;render(true);}if(e.status===403||e.status===404){if(state){state=null;toast(e.message);}render();}}finally{polling=false;}}
async function send(action,{endpoint=null}={}){if(busy)return;busy=true;render(true);try{const data=await request(endpoint||`/api/rooms/${room}`,{...action,revision:state?.revision,requestId:crypto.randomUUID()});if(data.left){state=null;room='';localStorage.removeItem('ek-room');history.replaceState(null,'',location.pathname+'#lobby');close();}else{accept(data);if(['play','draw','give','reinsert','nope','start','rematch','end-game','reorder'].includes(action.type))selected=[];}return data;}catch(e){toast(e.message);if(e.status===409)await sync();else if(!e.status)status('Connection lost · retrying',false);}finally{busy=false;render(true);}}
function changeRoomURL(hash='room'){history.replaceState(null,'',`${location.pathname}?room=${encodeURIComponent(room)}#${hash}`);}
function render(force=false){const view=location.hash.slice(1)||'lobby';const fingerprint=JSON.stringify([view,state?.revision,state?.code,state?.players.map(p=>[p.id,p.online,p.avatarId,p.photoKey]),selected,busy,!!state,showCopies,alterOrder,catalogMode,profile,authMode,authBusy,leaderMode,leaderSort,leaderPeriod,leaderData,leaderLoading,leaderError,focusGame,cardTheme,gentleMotion,layoutTheme]);if(!force&&fingerprint===lastRender)return;lastRender=fingerprint;
 const values={};app.querySelectorAll('input,select,textarea').forEach(el=>{if(['room-code','find-card','chat-message','player-name','signup-username','login-username'].includes(el.id))values[el.id]=el.value;});const focused=document.activeElement?.id;const selection=document.activeElement?.selectionStart;const scrolls=[...app.querySelectorAll('.hand,.chat-messages,.live-activity,.reaction-banner')].map(el=>[el.className,el.scrollTop,el.scrollLeft]);
 if(view==='profile')profilePage();else if(view==='leaderboard')leaderboard();else if(view==='cards')collection();else if(!state){lobby(view==='join'||!!room);}else if(state.phase==='finished'&&view==='lobby')finishedLobby();else if(state.phase==='finished'&&state.finalHands?.length)showFinalHands();else if(view==='lobby')lobby(false);else if(state.phase==='lobby')waiting();else table();
 clubHeader(view); classicMotion.check();document.body.classList.toggle('motion-off',!gentleMotion);document.body.classList.toggle('game-focus',!!app.querySelector('.table-page')&&focusGame);
 for(const [id,value]of Object.entries(values)){const el=document.getElementById(id);if(el&&app.contains(el))el.value=value;}if(focused){const el=document.getElementById(focused);el?.focus({preventScroll:true});try{el?.setSelectionRange(selection,selection);}catch{}}for(const [cls,top,left] of scrolls){const el=app.getElementsByClassName(cls)[0];if(el){el.scrollTop=top;el.scrollLeft=left;}}updateClocks();
}
function suggestUsername(value){const slug=value.normalize('NFKD').replace(/[^a-zA-Z0-9]/g,'').toLowerCase().slice(0,16);return slug.length>=3?slug:(slug?slug+'cat':'player');}
let signupAvatar=Math.floor(Math.random()*20),portrait,photoDraft,historyData=null,historyUser='',historyError='',deckPage=0,query='',starter='random',audioBus;
const clubEvents=new AbortController(),listen=(type,fn)=>document.addEventListener(type,fn,{signal:clubEvents.signal});
const choice=(id,label,items,value)=>`<select aria-label="${label}" id="${id}">${items.map(([v,t])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
const packs=()=>Object.entries(config.modes).map(([id,m])=>[id,m.name]);
const soundOn=key=>localStorage.getItem('ek-sound-'+key)==='on';
function wakeSound(){
 if((soundOn('turn')||soundOn('card'))&&window.AudioContext){
  audioBus??=new AudioContext();if(audioBus.state==='suspended')audioBus.resume().catch(()=>{});
 }
}
const phone=matchMedia('(max-width: 760px), (max-height: 500px) and (max-width: 960px) and (pointer: coarse)');
let sheet=false;
phone.addEventListener('change',()=>{sheet=false;sideTab='activity';render(true)},{signal:clubEvents.signal});
function phoneLobby(h){
 const nav=h.querySelector('nav');
 for(const row of app.querySelectorAll('.welcome .recent')){
  const icon=document.createElement('span');
  icon.className='room-art';icon.setAttribute('aria-hidden','true');
  icon.innerHTML=cardHTML(row.firstElementChild.textContent.includes('Zombie')?'zombie':'skip');
  row.prepend(icon);
 }
 const icons=['M3 10L12 3L21 10V21H15V14H9V21H3Z','M9 4H21V20H9Z M6 6L2 7L5 22L12 21','M6 3H18V9A6 6 0 0 1 6 9Z M6 5H2Q2 12 7 12 M18 5H22Q22 12 17 12 M12 15V21 M7 21H17','M16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7 M4 21Q4 14 12 14T20 21'];
 app.querySelector('.welcome>div').append(nav.querySelector('button'));
 nav.insertAdjacentHTML('beforeend','<a href="#profile">Profile</a>');
 [...nav.children].forEach((a,i)=>a.insertAdjacentHTML('afterbegin','<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[i]+'"/></svg>'));
}
function phoneTable(board,footer){
 const page=board.closest('.table-page'),last=state.log.at(-1);
 page.classList.add('phone-table');
 page.querySelector('.hand').setAttribute('aria-label','Your hand. Tap to select or hold to inspect.');
 for(const button of page.querySelectorAll('.hand-card:disabled')){
  const inspectButton=button.nextElementSibling;
  button.disabled=false;
  button.dataset.inspect=inspectButton.dataset.inspect;
  button.dataset.art=inspectButton.dataset.art;
  button.setAttribute('aria-label',inspectButton.getAttribute('aria-label'));
  button.removeAttribute('aria-pressed');
 }
 const you=board.querySelector('[data-motion-player="'+CSS.escape(state.me)+'"] strong');
 if(you&&my().name==='You')you.textContent='You';
 const give=footer.querySelector('[data-action="give"]');
 if(give){
  const banner=give.closest('.reaction-banner'),p=state.pending;
  const recipient=p.kind==='favor'?p.actor:p.destination;
  const prompt=document.createElement('strong');
  prompt.textContent=recipient==='deck'?'Select a card for the deck':'Select a card for '+pname(recipient);
  banner.classList.add('give-prompt');
  banner.replaceChildren(prompt,banner.querySelector('[data-until]'),give);
 }

 const play=footer.querySelector('[data-action="play"]:enabled');
 if(play&&selected.length===1){
  const name=byId[state.hand.find(c=>c.id===selected[0])?.type]?.name;
  if(name&&name.length<=12)play.textContent='Play '+name;
 }
 const menu=page.querySelector('.focus-toggle');
 menu.innerHTML='☰';
 menu.insertAdjacentHTML('beforebegin',`<button class="phone-chat" data-action="phone-chat" aria-label="Chat, ${chatTracker.count} unread"><svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M6 4H18Q22 4 22 8V14Q22 18 18 18H11L5 22V18Q2 18 2 14V8Q2 4 6 4Z"/></svg>${chatTracker.count?'<b>'+chatTracker.count+'</b>':''}</button>`);
 board.insertAdjacentHTML('afterend',`<button class="phone-feed" data-action="phone-feed">${last?entryAvatar(last):''}<span>${esc((last?.text||'Activity').replace('You goes first.', 'You go first.'))}</span> <b>›</b></button>`);
 const aside=page.querySelector('.game-sidebar');
 aside.hidden=!sheet;
 if(sheet){
  aside.insertAdjacentHTML('afterbegin','<button class="sheet-close" aria-label="Close panel" data-action="phone-close">×</button>');
  aside.insertAdjacentHTML('beforebegin','<button class="sheet-shade" aria-label="Dismiss" data-action="phone-close"></button>');
 }
 if(!footer.classList.contains('responding')){
  const prompt=page.querySelector('.turn-prompt');
  prompt.querySelector('p').replaceWith(prompt.querySelector('[data-until]')||'');
  footer.prepend(prompt);
  const draw=footer.querySelector('[data-action="draw"]');
  if(draw)draw.parentNode.prepend(draw);
 }
 const info=board.querySelector('.table-label span');
 if(info)page.querySelector('.phone-feed span:not(.avatar):not(.system-avatar)').textContent=info.textContent;
}

// A tap selects, holding previews. Disabled cards can still be read between turns.
let holdTimer,heldSlot;
listen('pointerdown',e=>{
 const slot=e.target.closest('.phone-table .hand-slot');
 if(!slot||e.target.closest('.inspect-link'))return;
 clearTimeout(holdTimer);
 heldSlot=null;
 holdTimer=setTimeout(()=>{
  if(!slot.isConnected)return;
  heldSlot=slot;
  const card=slot.querySelector('[data-inspect]');
  inspect(card.dataset.inspect,Number(card.dataset.art||0));
 },430);
});
for(const evt of ['pointerup','pointercancel'])listen(evt,()=>clearTimeout(holdTimer));
listen('pointerdown',wakeSound);listen('keydown',wakeSound);
function playSound(key){
 if(!soundOn(key)||!audioBus)return;
 const osc=audioBus.createOscillator(),gain=audioBus.createGain(),t=audioBus.currentTime;
 osc.type='sine';osc.frequency.setValueAtTime(key==='turn'?540:250,t);
 osc.frequency.exponentialRampToValueAtTime(key==='turn'?810:95,t+.07);
 gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.075,t+.008);
 gain.gain.exponentialRampToValueAtTime(.0001,t+(key==='turn'?.32:.09));
 osc.connect(gain).connect(audioBus.destination);osc.start();osc.stop(t+.35);
}
function recent(){
 try{return JSON.parse(localStorage.getItem('ek-recent-'+profile.id)||'[]').filter(r=>/^[A-F0-9]{12}$/.test(r.code)&&r.at>Date.now()-604800000)}catch{return []}
}
function rememberRoom(){
 if(!practice&&profile&&my()?.savedProfile&&/^[A-F0-9]{12}$/.test(room)){
 const list=recent();if(list[0]?.code===room&&list[0].mode===modeName()&&Date.now()-list[0].at<60000)return;
 localStorage.setItem('ek-recent-'+profile.id,JSON.stringify([{code:room,at:Date.now(),mode:modeName()},...list.filter(r=>r.code!==room)].slice(0,4)));
 }
}
function clubHeader(view){
 const game=!!app.querySelector('.table-page');
 document.body.classList.toggle('club',!game);
 let h=$('#club-head');
 if(!h){h=document.createElement('header');h.id='club-head';app.before(h)}
 const compactLobby=phone.matches&&!game&&!!profile&&!!app.querySelector('.welcome');
 document.body.classList.toggle('phone-lobby',compactLobby);
 h.hidden=game;if(game)return;
 if(sheet){sheet=false;sideTab='activity'}
 const tab=['room','join','table'].includes(view)?'lobby':view;
 h.innerHTML=`<a class="club-brand" href="#lobby"><span>✳</span> Exploding Kitten Club</a><nav>${(profile||state?[['lobby','Lobby'],['cards','Cards'],['leaderboard','Leaderboard']]:[['cards','Cards']]).map(([id,label])=>`<a href="#${id}" ${tab===id?'aria-current="page"':''}>${label}</a>`).join('')}<button data-action="rules">How to play</button></nav>${profile?`<a class="account" href="#profile">${avatar(profile)} ${esc(profile.name)} <span>⌄</span></a>`:view==='cards'?'<a href="#profile">Sign in</a>':''}`;
 if(compactLobby)phoneLobby(h);
}
function pinBoxes(id,label,kind='current-password'){
 return `<label for="${id}">${label}</label><div class="pin"><input type="password" inputmode="numeric" autocomplete="${kind}" id="${id}" pattern="[0-9]{4}" maxlength="4" required>${'<i aria-hidden="true"></i>'.repeat(4)}</div>`;
}
function drawPin(el){
 el.value=el.value.replace(/[^0-9]/g,'').slice(0,4);
 el.parentElement.querySelectorAll('i').forEach((n,i)=>{n.textContent=i<el.value.length?'•':'';n.classList.toggle('cursor',i===Math.min(3,el.selectionStart??el.value.length))});
}
for(const evt of ['input','focusin','keyup','click','change'])listen(evt,e=>{if(e.target.matches('.pin input'))drawPin(e.target)});
const art=()=>`<div class="club-art" aria-hidden="true"><div class="felt"></div><div class="cardback"><b>EXPLODING<br>KITTENS</b><span>✳</span></div><div class="front">${cardHTML('skip')}</div></div>`;
function login(){
 const create=authMode==='signup';
 app.innerHTML=`<section class="welcome"><form id="profile-form"><h1>${create?'Create profile':'Welcome back'}</h1>
 ${create?`<button class="quiet pick" data-action="pick" type="button">${avatar({avatarId:signupAvatar})} Choose avatar</button><label for="player-name">Display name</label><input id="player-name" maxlength="24" autocomplete="nickname" value="${esc(name)}" required><label for="signup-username">Username</label><input id="signup-username" required minlength="3" maxlength="20" value="${esc(usernameDraft||suggestUsername(name))}" autocomplete="username">`:`<label for="login-username">Username</label><input id="login-username" autocomplete="username" value="${esc(localStorage.getItem('ek-username'))}" required>`}
 ${pinBoxes('player-pin',create?'Choose a 4-digit PIN':'4-digit PIN',create?'new-password':'current-password')}
 ${rememberField()}<p role="alert" id="login-error"></p><button class="button wide" ${authBusy?'disabled':''}>${create?'Create profile':'Sign in'}</button>
 <p class="switch">${create?'Already registered?':'New here?'} <button type="button" class="quiet" data-action="auth-switch">${create?'Sign in':'Create a profile'}</button></p>
 ${!create?'<button type="button" data-action="practice" class="quiet">Practice with bots</button>':''}</form>${art()}</section>`;
}
function lobby(joining){
 if(!profile&&!state)return login();
 const canEnter=!state||(!practice&&state.phase==='lobby');
 app.innerHTML=`<section class="welcome"><div><h1>Game lobby</h1>
 ${state?`<a class="button wide" href="#${state.phase==='lobby'?'room':'table'}">Return to ${practice?'practice':esc(state.code)}</a>`:''}
 ${canEnter?`<form id="entry-form"><button class="button wide ${state?'secondary':''}" data-entry="create">＋ Create a room</button>
 <div class="split">or</div><label for="room-code">Join a room</label><div class="inline"><input id="room-code" placeholder="Room code or invite link" maxlength="200" value="${joining?esc(room):''}"><button class="button secondary" data-entry="join">Join</button></div></form>
 <button class="quiet practice" data-action="practice">Practice with bots</button>
 ${profile&&recent().some(r=>r.code!==state?.code)?`<h3>Recent rooms</h3>${recent().filter(r=>r.code!==state?.code).slice(0,3).map(r=>`<button class="recent" data-rejoin="${r.code}"><span>${esc(r.mode)}</span> ${r.code} <b>Rejoin</b></button>`).join('')}`:''}`:''}</div>${art()}</section>`;
}
function milestones({record:r,stats:s}){
 if(!s)return '';
 const badges=[
  [r.wins>=1,'First win','Win a ranked game'],
  [s.best>=3,'On fire','Win 3 games in a row'],
  [r.games>=10,'Regular','Play 10 ranked games'],
  [r.wins>=10,'Top cat','Win 10 ranked games'],
  [r.games>=50,'Veteran','Play 50 ranked games']
 ];
 return `<div class="record season-record">
 ${[[s.streak,'Current win streak'],[s.best,'Best win streak'],[s.average??'—','Avg. finish']].map(([n,t])=>`<div><b>${n}</b>${t}</div>`).join('')}</div>
 <small>Average finish uses ${s.placed} ranked rounds with recorded places.</small>
 <h2>Achievements</h2><div class="milestones">${badges.map(([earned,title,description])=>`<div class="${earned?'earned':''}"><b>${earned?'★':'☆'} ${title}</b><small>${description}</small></div>`).join('')}</div>`;
}
function profilePage(){
 if(!profile)return login();
 const data=historyUser===profile.id?historyData:null,r=data?.record;
 app.innerHTML=`<section class="settings"><div class="title"><h1>Profile</h1>${btn('Sign out','logout',state?.phase==='playing','ghost')}</div>
 <div class="row person">${avatar(profile)}<div><strong>${esc(profile.name)}</strong><br><button class="quiet" data-action="copy-username">@${esc(profile.username)} ⧉</button></div><button class="button secondary" data-action="pick">Change avatar</button></div>
 ${profile.admin?'<div class="row"><a class="button secondary" href="/admin">Club admin</a><small>Owner only</small></div>':''}
 <div class="title"><h2>Your record</h2><a href="#leaderboard">Leaderboard</a></div>
 ${r?`<div class="record">${[[r.games,'Games'],[r.wins,'Wins'],[r.points,'Points'],[(r.games?Math.round(100*r.wins/r.games):0)+'%','Win rate']].map(([n,t])=>`<div><b>${n}</b>${t}</div>`).join('')}</div>
 ${milestones(data)}<details><summary>Game history · ranked rounds</summary>${data.games.map(g=>`<div class="row"><span>${new Date(g.finished).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})}</span><span>${esc(config.modes[g.mode]?.name||g.mode)} · ${g.player_count} players</span><b>${g.place?'#'+g.place:g.won?'Won':'Lost'} · +${g.points} pts</b></div>`).join('')||'<p>No ranked rounds yet.</p>'}</details>`:`<p>${esc(historyError||'Loading record…')}</p>`}
 <h2>Preferences</h2>
 <label class="row">Table layout ${choice('pref-layout','Table layout',[['classic2','Classic V2'],['social','Social Tabletop']],layoutTheme)}</label>
 <label class="row">Card style ${choice('pref-cards','Card style',[['original','Rebuilt originals'],['illustrated','Illustrated']],cardTheme)}</label>
 ${[['motion','Gentle motion',gentleMotion],['turn','Turn alerts',soundOn('turn')],['card','Card sounds',soundOn('card')]].map(([id,label,on])=>`<label class="row">${label}<input type="checkbox" role="switch" id="pref-${id}" ${on?'checked':''}></label>`).join('')}
 <button class="quiet practice" data-action="change-pin">Change PIN</button></section>`;
}
async function loadRecord(){
 if(!profile||location.hash!=='#profile')return;
 const id=profile.id;historyError='';
 try{const result=await request('/api/profile?history=1');if(profile?.id!==id)return;historyData=result;historyUser=id}
 catch{historyError='Could not load your record.'}
 if(location.hash==='#profile'&&profile?.id===id)render(true);
}
function leaderboard(){
 if(!profile)return login();
 const rows=leaderData?.mode===leaderMode&&leaderData.period===leaderPeriod?[...leaderData.players].sort((a,b)=>b[leaderSort]-a[leaderSort]||b.wins-a.wins||b.points-a.points||a.username.localeCompare(b.username)):[];
 app.innerHTML=`<section><div class="title"><h1>Leaderboard</h1><div class="inline score-tools">${choice('scores-period','Period',[['week','This week'],['month','This month'],['previous','Last month'],['all','All time']],leaderPeriod)}${choice('scores-mode','Mode',[['all','All modes'],...packs()],leaderMode)}${choice('scores-sort','Ranking',[['wins','Rank by wins'],['points','Rank by points']],leaderSort)}<button data-action="refresh-leaderboard" aria-label="Refresh scores">↻</button></div></div>
 ${leaderData?.champions?.length?`<div class="champion-line">★ Last month’s club champion${leaderData.champions.length>1?'s':''} · <strong>${leaderData.champions.map(p=>esc(p.name)).join(' &amp; ')}</strong> · ${leaderData.champions[0].points} pts</div>`:''}
 <p class="score-caption">${leaderPeriod==='all'?'Lifetime totals include legacy points.':'Placement scoring · India time · Weeks start Monday'}</p>
 ${leaderLoading?'<p>Loading scores…</p>':leaderError?`<p>${esc(leaderError)}</p>`:rows.length?`<div class="scores"><table><thead><tr><th>Rank</th><th>Player</th><th>Points</th><th>Wins</th><th>Games</th><th>Win rate</th><th>Avg. finish</th></tr></thead><tbody>${rows.map((p,i)=>`<tr class="${p.me?'me':''}"><td>${i+1}</td><td>${avatar(p)} ${esc(p.name)}${p.me?' (You)':''}<small class="score-mobile">${p.winRate}% wins · Avg. ${p.average??'—'}</small></td><td><strong>${p.points}</strong></td><td>${p.wins}</td><td>${p.games}</td><td>${p.winRate}%</td><td>${p.average??"—"}</td></tr>`).join('')}</tbody></table></div>`:'<p>No ranked rounds for this period and mode.</p>'}
 <details><summary>How scoring works</summary><p>Earn one point for each player you outlast, plus two more for winning. Four players earn 5, 2, 1 and 0 points in finishing order.</p><p>Most points wins the monthly title across all modes. Wins break ties. Players tied on both share the title. The month resets at midnight in India.</p><p>Everyone needs a saved profile. Practice and host-ended games do not count. Older results count toward lifetime totals and streaks only. Badges do not add points.</p></details></section>`;
}
function waiting(){
 const host=state.me===state.host,waitingFor=state.players.filter(p=>!p.ready),short=state.players.length<state.limits.min;
 if(!state.players.some(p=>p.id===starter))starter='random';
 app.innerHTML=`<section><div class="title"><h1>Waiting room</h1><div class="inline">Room code <strong>${esc(room)}</strong>${practice?'':btn('Copy invite','copy',false,'secondary')}</div></div>
 <div class="two"><div><h2>Players (${state.players.length}/${state.limits.max})</h2>${state.players.map(p=>`<div class="row seat">${avatar(p)}<div>${esc(p.name)}${p.id===state.me?' (You)':''}${p.id===state.host?' · Host':''}<small>${!p.online?'Reconnecting…':!p.savedProfile&&!practice?'Guest · unranked':''}</small></div><span class="${p.ready?'ok':''}">${p.ready?'✓ Ready':'Waiting'}</span>${host&&p.id!==state.me&&!practice?`<button aria-label="Remove ${esc(p.name)}" title="Remove player" data-kick="${p.id}">×</button>`:''}</div>`).join('')}</div>
 <div><h2>Game mode</h2>${packs().map(([id,t],i)=>`<label class="row pack ${id===state.mode?'chosen':''}"><input type="radio" name="pack" value="${id}" ${id===state.mode?'checked':''} ${!host||busy?'disabled':''}><span aria-hidden="true">${['♠','✳','☠','♨'][i]}</span>${esc(t)}</label>`).join('')}
 ${state.mode==='recipes'&&host?choice('recipe','Recipe',config.recipes.map(r=>[r.id,r.name+' · '+r.min+'–'+r.max]),state.recipeInfo.id):''}
 <p class="note">${esc(state.mode==='recipes'?state.recipeInfo.description:config.modes[state.mode].description)}</p>
 ${host?`<label class="row">First turn ${choice('starter','First turn',[['random','Random player'],...state.players.map(p=>[p.id,p.name])],starter)}</label><small>Seats shuffle each round. Changing the mode resets readiness.</small>`:''}</div></div>
 <div class="row actions">${btn(practice?'Exit practice':'Leave room',practice?'exit-practice':'leave',false,'ghost')}<span>${short?'Need '+state.limits.min+' players':waitingFor.length?'Waiting for '+waitingFor.map(p=>esc(p.name)).join(', '):host?'Everyone is ready':'Waiting for the host'}</span>
 ${!host||!my().ready?btn(my().ready?'Not ready':'I’m ready','ready'):''}${host?btn('Start game','start',short||waitingFor.length>0):''}</div>
 ${practice?'':chatPanel()}</section>`;
}
function collection(){
 const list=catalogs[catalogMode].filter(c=>c.name.toLowerCase().includes(query.toLowerCase())),entries=showCopies?list.flatMap(c=>Array.from({length:c.count},(_,i)=>({c,i}))):list.map(c=>({c,i:0})),pages=Math.max(1,Math.ceil(entries.length/4));
 deckPage=Math.max(0,Math.min(deckPage,pages-1));
 app.innerHTML=`<section><div class="title"><h1>Card library</h1><div class="inline">${choice('deck-mode','Card pack',packs(),catalogMode)}<input type="search" id="find-card" value="${esc(query)}" placeholder="Search cards" aria-label="Search cards"></div></div>
 <div class="shelf">${entries.slice(deckPage*4,deckPage*4+4).map(({c,i})=>`<button aria-label="Inspect ${esc(c.name)}" data-inspect="${c.id}" data-art="${i}">${cardHTML({type:c.id,art:i})}</button>`).join('')||'<p>No matching cards.</p>'}</div>
 <div class="row"><button class="quiet" data-action="${showCopies?'card-types':'all-cards'}">${showCopies?'Card types':'Show all copies'}</button><div class="inline">${btn('‹','prev',!deckPage,'ghost')}${deckPage+1} of ${pages}${btn('›','next',deckPage+1>=pages,'ghost')}</div></div>
 <small>Unofficial fan project · Game and artwork © Exploding Kittens · <a href="https://explodi.ng/" target="_blank" rel="noreferrer">Artwork reference</a></small></section>`;
}
function pickAvatar(){
 portrait=profile?.avatarId??signupAvatar;photoDraft=null;
 open('Choose an avatar',`<div class="portraits">${profile?.comicAvatar?`<button data-portrait="${profile.comicAvatar}" aria-label="My animated avatar" aria-pressed="${portrait===profile.comicAvatar&&!profile.photoKey}">${avatar({avatarId:profile.comicAvatar})}</button>`:''}${Array.from({length:20},(_,i)=>`<button data-portrait="${i}" aria-label="Avatar ${i+1}" aria-pressed="${i===portrait&&!profile?.photoKey}">${avatar({avatarId:i})}</button>`).join('')}</div>
 ${profile?`<label class="upload">Upload photo <input type="file" id="photo" accept="image/jpeg,image/png"></label><p>JPG or PNG · up to 5 MB. Visible to signed-in players.</p><div id="crop"></div>`:''}
 <p role="alert" id="portrait-error"></p><div class="inline">${btn('Cancel','close',false,'secondary')}<button class="button" data-action="save-avatar" ${profile?.photoKey?'disabled':''}>Save avatar</button></div>`);
}
async function cropPhoto(file){
 if(!file)return;
 const crop=$('#crop'),warning=$('#portrait-error'),save=$('[data-action="save-avatar"]');
 photoDraft=null;save.disabled=true;warning.textContent='';crop.replaceChildren();
 try{
  if(!['image/jpeg','image/png'].includes(file.type)||file.size>5242880)throw Error('Select a JPG or PNG up to 5 MB.');
  const image=await createImageBitmap(file);
  if(!crop.isConnected||$('#photo').files[0]!==file){image.close();return}
  modal.querySelectorAll('[data-portrait]').forEach(b=>b.setAttribute('aria-pressed','false'));
  crop.innerHTML='<canvas width="192" height="192"></canvas><div>'+['Zoom','Horizontal','Vertical'].map((v,i)=>`<label>${v}<input type="range" min="${i?0:100}" max="${i?100:300}" value="${i?50:100}"></label>`).join('')+'</div>';
  const c=crop.querySelector('canvas'),ctx=c.getContext('2d');
  crop.oninput=()=>{
   const [zoom,x,y]=Array.from(crop.querySelectorAll('input'),n=>n.valueAsNumber),size=Math.min(image.width,image.height)*100/zoom;
   ctx.fillStyle='#fff';ctx.fillRect(0,0,192,192);ctx.drawImage(image,(image.width-size)*x/100,(image.height-size)*y/100,size,size,0,0,192,192);
   photoDraft=c.toDataURL('image/jpeg',.82).split(',')[1];save.disabled=false;
  };crop.oninput();
 }catch(e){warning.textContent=e.message}
}
listen('change',async e=>{
 const {id,value,checked}=e.target;
 if(id==='photo')return cropPhoto(e.target.files[0]);
 if(id==='starter')starter=value;
 if(e.target.name==='pack'||id==='recipe'){
  const mode=id==='recipe'?'recipes':value;
  const recipe=id==='recipe'?value:config.recipes.find(r=>r.max>=state.players.length)?.id;
  await send({type:'settings',mode,recipe});
 }
 if(id==='scores-period'){leaderPeriod=value;await loadLeaderboard()}
 if(id==='scores-mode'){leaderMode=value;await loadLeaderboard()}
 if(id==='scores-sort'){leaderSort=value;render(true)}
 if(id==='deck-mode'){catalogMode=value;deckPage=0;render(true)}
 if(id==='pref-layout'){layoutTheme=value;localStorage.setItem('tabletop-layout',value);applyLayout()}
 if(id==='pref-cards'){cardTheme=value;localStorage.setItem('tabletop-card-theme',value)}
 if(id==='pref-motion'){gentleMotion=checked;localStorage.setItem('tabletop-motion',checked?'on':'off')}
 if(['pref-turn','pref-card'].includes(id)){const key=id.slice(5);localStorage.setItem('ek-sound-'+key,checked?'on':'off');wakeSound();if(checked)playSound(key)}
});
listen('input',e=>{if(e.target.id==='find-card'){query=e.target.value;deckPage=0;render(true)}});
listen('submit',async e=>{
 if(e.target.id!=='pin-change')return;
 e.preventDefault();
 const form=e.target,button=form.querySelector('button');button.disabled=true;
 try{
  if($('#new-pin').value!==$('#again-pin').value)throw Error('The new PINs don’t match.');
  await request('/api/profile',{type:'pin',pin:$('#old-pin').value,next:$('#new-pin').value});
  close();toast('PIN updated. Other devices signed out.');
 }catch(e){form.querySelector('[role=alert]').textContent=e.message}finally{button.disabled=false}
});

function rememberField(){return `<label class="remember-choice"><input id="remember-profile" type="checkbox" checked> Remember me on this browser for 30 days</label>`;}




async function authenticate(){const creating=authMode==='signup',pin=$('#player-pin').value,remember=$('#remember-profile').checked;const body={type:authMode,pin,remember,...(creating?{name:$('#player-name').value.trim(),username:$('#signup-username').value.trim(),avatarId:signupAvatar}:{username:$('#login-username').value.trim()})};authBusy=true;try{const data=await request('/api/profile',{...body,requestId:crypto.randomUUID()});profile=data.profile;historyData=null;historyUser="";name=profile.name;localStorage.setItem('ek-name',name);localStorage.setItem('ek-username',profile.username);return creating;}finally{authBusy=false;}}

let scoreRequest=0;
async function loadLeaderboard(){
 const requestId=++scoreRequest;
 if(!profile){leaderData=null;render(true);return}
 leaderLoading=true;leaderError='';render(true);
 try{
  const data=await request('/api/leaderboard?'+new URLSearchParams({mode:leaderMode,period:leaderPeriod}));
  if(requestId===scoreRequest)leaderData=data;
 }catch(e){if(requestId===scoreRequest)leaderError=e.message}
 finally{if(requestId===scoreRequest){leaderLoading=false;render(true)}}
}


function invitation(){return `${location.origin}/?room=${room}#join`;}
let lastReveal='',revealStarted=0;
function showFinalHands(){
 const key=state.code+'-'+state.round;
 if(lastReveal!==key){lastReveal=key;revealStarted=performance.now()}
 const elapsed=performance.now()-revealStarted;
 const flip=gentleMotion&&elapsed<960;
 const hands=state.finalHands.map(h=>({...h,...state.players.find(p=>p.id===h.id)}));
 const winner=hands.find(p=>p.id===state.winner)||hands[0];
 const host=state.me===state.host;
 const rank=n=>n===1?'Winner':n?n+(['th','st','nd','rd'][n]||'th')+' place':'Eliminated';
 const label=p=>esc(p.name)+(p.id===state.me&&p.name!=='You'?' · You':'');
 const card=(c,i,j)=>`<button class="final-card" style="--delay:${Math.min(600,i*95+j*50)-elapsed}ms" data-inspect="${esc(c.type)}" data-art="${Number(c.art)||0}" aria-label="Inspect ${esc(byId[c.type]?.name||c.type)}">${cardHTML(c)}</button>`;
 app.innerHTML=`<section class="final-screen ${flip?'reveal':''}">
 <div class="result-banner">${layoutTheme==="classic2"&&portraits.face(state.players.find(p=>p.id===winner.id)||winner,true)||avatar(winner)}<div class="result-copy"><h1>${winner.id===state.me?'You win!':esc(winner.name)+' wins!'}</h1>
 <small>${esc(modeName())} · Round ${state.round} · ${state.turnNumber} turns</small></div>
 <div class="result-actions">${host?btn('Play again','return-lobby'):''}<a href="#lobby" class="button secondary">Return to lobby</a></div></div>
 <div class="result-heading"><h2>Final hands</h2><small>Visible to everyone in this room</small></div>
 <div class="result-grid">${hands.map((p,i)=>`<article class="result-player ${p.place===1?'champion':''}">
 <div class="result-player-head">${avatar(p)}<div><strong>${label(p)}</strong>
 <small>${p.cards?p.cards.length+(p.cards.length===1?' card':' cards'):'Hand unavailable'}</small></div><b>${rank(p.place)}${Number.isInteger(p.points)?' · +'+p.points+' pts':''}</b></div>
 <div class="result-cards" style="--count:${Math.max(1,p.cards?.length||0)}">${p.cards?.length?p.cards.map((c,j)=>card(c,i,j)).join(''):p.cards?'No cards left':'No snapshot for this earlier round.'}</div></article>`).join('')}</div>
 <div class="result-note">${state.ranked?'Result saved to the leaderboard. ':''}${host?'':esc(pname(state.host))+' can reopen this room for a rematch.'}</div>
 ${practice?'':chatPanel()}</section>`;
}
function finishedLobby(){app.innerHTML=`<section><h1>Game lobby</h1><h2>${esc(pname(state.winner))} wins!</h2><p>${state.ranked?'The result is saved to the leaderboard.':'Round complete.'}</p><p>${state.me===state.host?'Reopen this room to choose a mode and start a fresh round with the same players.':'Waiting for '+esc(pname(state.host))+' to reopen the room for another round.'}</p><div class="room-buttons">${state.me===state.host?btn('Reopen room','return-lobby'):''}<a class="button secondary" href="#table">View final hands</a>${btn(practice?'Exit practice':'Leave room',practice?'exit-practice':'leave',false,'ghost')}</div>${chatPanel()}</section>`;}

function chatPanel(){return `<section class="live-chat"><h2>Table chat</h2><div class="chat-messages" aria-live="polite">${state.chat.slice(-60).map(m=>`<article class="social-entry">${entryAvatar(m)}<div><strong>${esc(m.name)}</strong><p>${esc(m.text)}</p></div></article>`).join('')||'<p class="muted">Say hello to your friends.</p>'}</div><form id="chat-form" class="chat-input"><input id="chat-message" aria-label="Message to the table" maxlength="300" placeholder="Type a message…" required><button class="button small-button" ${busy?'disabled':''}>Send</button></form></section>`;}
function socialPanel(){return `<section class="social-panel" aria-label="Table conversation"><div class="social-tabs" role="tablist" aria-label="Activity and chat"><button id="activity-tab" role="tab" aria-controls="activity-content" aria-selected="${sideTab==='activity'}" tabindex="${sideTab==='activity'?0:-1}" data-social-tab="activity">Activity</button><button id="chat-tab" role="tab" aria-controls="chat-content" aria-selected="${sideTab==='chat'}" tabindex="${sideTab==='chat'?0:-1}" data-social-tab="chat">Chat ${chatTracker.count?`<span class="unread-badge" role="status" aria-label="${chatTracker.count} unread messages">! <small>${chatTracker.count}</small></span>`:''}</button></div><div id="activity-content" role="tabpanel" aria-labelledby="activity-tab" ${sideTab!=='activity'?'hidden':''}><div class="live-activity" aria-live="polite">${state.log.slice(-60).reverse().map(a=>`<article class="social-entry">${entryAvatar(a)}<p>${esc(a.text)}</p></article>`).join('')||'<p class="muted">The table is ready.</p>'}</div></div><div id="chat-content" role="tabpanel" aria-labelledby="chat-tab" ${sideTab!=='chat'?'hidden':''}>${chatPanel()}</div></section>`;}

function reorderHTML(p){return `<section class="reaction-banner"><strong>${p.actor===state.me?'Alter the Future':esc(pname(p.actor))+' is altering the future.'}</strong><p>${p.actor===state.me?'Arrange these cards in draw order. Only you can see them.':'Waiting for a private reorder.'} <span data-until="${p.expires}"></span></p>${p.actor===state.me?`<div class="reorder-cards">${alterOrder.map((id,i)=>{const c=p.cards.find(c=>c.id===id);return `<div><p>${i===0?'Next draw':`Card ${i+1}`}</p>${cardHTML(c)}<div class="reorder-buttons"><button class="button small-button secondary" data-move="${i}" data-direction="-1" ${i===0?'disabled':''}>Earlier</button><button class="button small-button secondary" data-move="${i}" data-direction="1" ${i===alterOrder.length-1?'disabled':''}>Later</button></div></div>`;}).join('')}</div>${btn('Save secret order','reorder')}`:''}</section>`;}
function socialReactionDock(p,canNope){
 const ownNope=p.lastNopeBy===state.me,canceled=p.nopes%2===1;
 const passed=p.passed.includes(state.me),canReact=my().alive||state.mode==='zombie';
 const effect=({pair:'a matching pair',triple:'three of a kind'})[p.effect]||byId[p.effect]?.name||p.effect;
 return `<section class="reaction-banner action-dock" aria-label="Respond to the played card"><div class="dock-identity">${avatar(my())}<strong>You</strong></div><div class="dock-message"><strong>${canceled?'Canceled · ':p.nopes?'Restored · ':''}${esc(pname(p.actor))} played ${esc(effect)}${p.target?` against ${esc(pname(p.target))}`:''}</strong><p>${ownNope?'Your Nope was played. Waiting for other players.':passed?'Waiting for the other players.':canceled?'A counter-Nope would restore the action.':'Respond before the timer runs out.'}</p></div><div class="dock-clock"><span data-dock-clock data-until="${p.expires}"></span><small>TO RESPOND</small><progress aria-label="Time to respond" max="10000" value="10000" data-progress-until="${p.expires}"></progress></div><div class="dock-actions">${btn(ownNope?'Nope played':canNope?(canceled?'Counter Nope':'Nope!'):canReact?'No Nope card':'Spectating','nope',ownNope||!canNope,'secondary')}${btn(passed?'Waiting':canceled?'Keep canceled':'Let it happen','pass',!canReact||passed)}</div></section>`;
}
function reaction(){const p=state.pending;if(!p)return '';if(!['alter','reaction','favor','reinsert'].includes(p.kind))return modePrompt(p);if(p.kind==='alter')return reorderHTML(p);if(p.kind==='reaction'){const canNope=(my().alive||state.mode==='zombie')&&state.hand.some(c=>c.type==='nope');if(layoutTheme==='social'||layoutTheme==='classic2')return socialReactionDock(p,canNope);return `<section class="reaction-banner"><div><strong>${esc(pname(p.actor))} played ${esc(({pair:'a matching pair',triple:'three of a kind'})[p.effect]||byId[p.effect]?.name)}${p.target?` against ${esc(pname(p.target))}`:''}.</strong><p>${p.nopes%2?'Currently canceled. Another Nope will restore it.':'Action is pending. Play Nope or let it happen.'} <span data-until="${p.expires}"></span></p></div><div class="room-buttons">${btn('Nope!','nope',!canNope)}${btn(p.passed.includes(state.me)?'Passed':'Let it happen','pass',(!my().alive&&state.mode!=='zombie')||p.passed.includes(state.me),'secondary')}</div></section>`;}
 if(p.kind==='favor'){return `<section class="reaction-banner"><strong>${esc(pname(p.target))} must give a card to ${esc(pname(p.actor))}.</strong><p>${p.target===state.me?'Select one card in your hand, then give it.':'Waiting for their choice.'} <span data-until="${p.expires}"></span></p>${p.target===state.me?btn('Give selected card','give',selected.length!==1):''}</section>`;}
 return `<section class="reaction-banner"><strong>${p.actor===state.me?'You':esc(pname(p.actor))} ${p.bury?(p.actor===state.me?'are burying a card':'is burying a card'):p.imploding?(p.actor===state.me?'are returning the face-up Imploding Kitten':'is returning the face-up Imploding Kitten'):p.zombie?'used Zombie Kitten':'used Defuse'}!</strong>${p.actor===state.me?`<p>Choose where to return the card. ${p.imploding?'Its face-up position is public.':'Your choice stays private unless someone played Clairvoyance.'} ${p.remaining>1?`Return ${p.remaining} cards separately.`:''}</p>${p.card?`<div class="dig-preview">${cardHTML(p.card)}</div>`:''}<form id="reinsert-form"><label for="position">Position: 1 is top, ${state.deckCount+1} is bottom</label><input id="position" class="text-input" type="number" min="1" max="${state.deckCount+1}" value="1" required><button class="button" ${busy?'disabled':''}>${p.bury?'Bury card':p.imploding?'Return kitten':'Return kitten secretly'}</button></form>`:'<p>Waiting for the kitten to be returned secretly.</p>'}<span data-until="${p.expires}"></span></section>`;}
function modePrompt(p){const own=p.actor===state.me;let body='Waiting for their choice.';
 if(p.kind==='survive')body=own?`<p>You drew an Exploding Kitten. You may save yourself or choose to die and keep your hand.</p>${btn('Use Zombie Kitten','zombie-save',!p.canSave)} ${p.canClone?btn('Clone Zombie Kitten','zombie-clone'):''} ${btn('Choose to die','zombie-die',false,'secondary')}`:'The player is deciding whether to use a Zombie Kitten.';
 if(p.kind==='revive')body=own?`<form id="revive-form"><label for="revive-player">Bring one dead player back to life</label><select id="revive-player" class="text-input">${state.players.filter(q=>!q.alive).map(q=>`<option value="${q.id}">${esc(q.name)}</option>`).join('')}</select><button class="button">Revive player</button></form>`:'Choosing a player to bring back to life.';
 if(p.kind==='dig')body=own?`<p>Keep this card, or return it to the top and take the next one.</p><div class="dig-preview">${cardHTML(p.card)}</div>${btn('Keep this card','dig-keep')} ${btn('Take the next card','dig-next',false,'secondary')}`:'Privately choosing with Dig Deeper.';
 if(p.kind==='contribute')body=`<p>${esc(pname(p.target))} must choose a card ${p.destination==='deck'?'to shuffle into the draw pile':`to give to ${esc(pname(p.destination))}`}.</p>${p.target===state.me?btn('Give selected card','give',selected.length!==1):''}`;
 if(p.kind==='steal')body=own?`<div class="choice-cards">${p.cards.map(c=>`<button class="card-inspect" data-steal="${c.id}">${cardHTML(c)}</button>`).join('')}</div>`:'Choosing a card.';
 return `<section class="reaction-banner mode-choice ${['dig','steal'].includes(p.kind)?'large-choice':''}"><strong>${esc(pname(p.actor))} · ${esc(({survive:'Explosion',revive:'Revival',dig:'Dig Deeper',contribute:'Card contribution',steal:'Steal a card'})[p.kind]||p.kind)}</strong><div>${body}</div><p data-until="${p.expires}"></p></section>`;
}
// Classic V2 is opt-in; other layouts retain their existing DOM and styles.
function classicV2(){
 const board=app.querySelector('.table-surface'),hand=app.querySelector('.hand'),footer=app.querySelector('.hand-controls');
 const players=state.players,n=players.length,me=players.findIndex(p=>p.id===state.me),current=players.findIndex(p=>p.id===state.turn),dir=state.direction||1;
 let next=null;
 if(state.phase==='playing'&&current>=0){
  if(state.owed>1&&players[current].alive)next=players[current].id;
  else for(let k=1;k<=n;k++){const q=players[(current+k*dir+n*2)%n];if(q.alive){next=q.id;break;}}
 }
 const topCount=Math.ceil(n/2),bottomCount=n-topCount;
 const point=i=>{const seat=(i-me+n)%n;if(seat===0)return [22,85];if(seat<=topCount)return [topCount===1?78:22+(seat-1)*56/(topCount-1),17];return [bottomCount<=1?78:78-(seat-topCount-1)*56/(bottomCount-1),85];};
 const positions=players.map((_,i)=>{
  if(!phone.matches)return point(i);
  const k=(i-me+n)%n,above=k>0&&k<=topCount,cols=above?topCount:bottomCount;
  const index=above?k-1:k===0?0:n-k;
  return [cols===1?(above?78:22):cols===2?22+56*index:100*(index+.5)/cols,above?13:87];
 });
 board.querySelector('.opponents').remove();board.querySelector('.board-heading').remove();
 board.insertAdjacentHTML('afterbegin',`<div class="turn-direction">${dir===-1?'↶ Counterclockwise':'↻ Clockwise'}</div><div class="static-turn-arrows" aria-hidden="true"><span class="arrow-top">${dir===-1?'‹':'›'}</span><span class="arrow-right">${dir===-1?'⌃':'⌄'}</span><span class="arrow-bottom">${dir===-1?'›':'‹'}</span><span class="arrow-left">${dir===-1?'⌄':'⌃'}</span></div><div class="classic-seats" aria-label="Players in clockwise seat order">${players.map((p,i)=>{
  const active=p.id===state.turn&&state.phase==='playing'&&p.alive;
  const debt=active&&attackLabel();
  const face=portraits.face(p);
  const portrait=debt?`<div class="attack-avatar">${face||avatar(p)}<b aria-hidden="true">${state.owed}</b></div>`:face||avatar(p);
  const status=debt?`<small class="attack-left"><span aria-hidden="true">ϟ</span> ${debt}</small>`:active?'<small>ACTIVE</small>':'';
  return `<div data-motion-player="${esc(p.id)}" class="classic-seat${face?" comic-seat":""} ${p.id===state.turn&&state.phase==='playing'?'is-active':''} ${!p.alive?'is-out':''}" style="left:${positions[i][0]}%;top:${positions[i][1]}%">${portrait}<strong>${esc(p.name)}${p.id===state.me?' · YOU':''}</strong><span>${p.count} cards${!p.alive?' · Out':''}</span>${status}${!debt&&p.id===next?'<small class="next-seat">NEXT</small>':''}</div>`;
 }).join('')}</div>`);
 board.classList.toggle('crowded',n>4);board.style.setProperty('--seat-columns',topCount);
 app.querySelector('.hand-label').remove();
 const rows=Math.max(2,Math.ceil(state.hand.length/(phone.matches?Math.max(8,Math.ceil(Math.sqrt(state.hand.length*2))):8))),perRow=Math.ceil(state.hand.length/rows);
 hand.style.setProperty('--classic-rows',rows);
 hand.querySelectorAll('.hand-slot').forEach((slot,i)=>{
  const row=Math.floor(i/perRow),count=Math.min(perRow,state.hand.length-row*perRow),column=i%perRow;
  slot.style.setProperty('--row',row);slot.style.setProperty('--spread',count<=1?(phone.matches ? .5 : 0):column/(count-1));
  slot.style.setProperty('--stack',column+1);
 });
 hand.querySelectorAll('.inspect-link').forEach(b=>{b.textContent='⌕';b.title=b.getAttribute('aria-label');});
 const reaction=app.querySelector('.hand-column>.reaction-banner');
 if(reaction){
  if(['reaction','favor','contribute'].includes(state.pending.kind)){footer.replaceChildren(reaction);footer.classList.add('responding');}
  else {board.append(reaction);reaction.classList.add('classic-choice');}
 }
 if(phone.matches)phoneTable(board,footer);
}
function attackLabel(){
 if(state.phase!=='playing'||!(state.attacked||state.owed>1)||state.owed<1)return '';
 return `${state.owed} turn${state.owed===1?'':'s'} left`;
}
function table(){const debt=layoutTheme==='classic2'&&!state.pending?attackLabel():'';const mine=state.turn===state.me&&my().alive,canPlay=state.phase==='playing'&&mine&&!state.pending,canSelect=canPlay||(['favor','contribute'].includes(state.pending?.kind)&&state.pending.target===state.me);const winner=state.phase==='finished';app.innerHTML=`<section class="table-page"><div class="room-strip"><div class="tabletop-brand"><span class="brand-cat" aria-hidden="true">✳</span><span>Exploding<br>Kitten Club<small>PRIVATE GAME NIGHT</small></span></div><div class="tabletop-room-info"><h1>${winner?`${esc(pname(state.winner))} wins!`:esc(modeName())}</h1><div class="room-meta"><span>${practice?'Practice with bots':'Room Code: '+room}</span><span class="room-player-count">♟ ${state.players.length} Players</span>${state.mode==='recipes'?` · ${esc(state.recipeInfo.name)}`:''}</div></div><div class="room-buttons"><button class="button secondary" data-action="appearance">${cardTheme==='illustrated'?'Illustrated cards':'Rebuilt originals'} ⚙</button>${practice?'<button class="button ghost" data-action="exit-practice">Exit practice</button>':''}<button class="button ghost focus-toggle" data-action="table-menu" aria-label="Open table menu" title="Table menu"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true">${focusGame?'<path d="M4 6h16M4 12h16M4 18h16"/>':'<path d="m6 6 12 12M18 6 6 18"/>'}</svg></button>${practice?'':btn('Copy invitation','copy',false,'secondary')}${!winner&&state.me===state.host?btn('End game','end-game',false,'ghost'):''}${winner&&state.me===state.host?btn('Play again','rematch'):''}${winner?btn('Leave room','leave',false,'ghost'):''}</div></div><div class="game-layout"><div class="table-surface"><h2 class="board-heading">The table</h2><div class="opponents party-opponents">${state.players.filter(p=>p.id!==state.me).map(p=>`<div class="opponent ${p.id===state.turn?'active-player':''} ${!p.alive?'eliminated':''}"><span class="seat-card-fan" aria-hidden="true"><i></i><i></i><i></i></span>${avatar(p)}<div><strong>${esc(p.name)}</strong><div>${!p.alive?(state.mode==='zombie'?`Dead · ${p.count} cards`:'Exploded'):`${p.count} cards`}${!p.online?' · Offline':''}</div>${p.id===state.turn&&p.alive?'<small>PLAYING</small>':''}${p.barking?'<small>BARKING KITTEN</small>':''}${p.takeThat?'<small>DRAW WILL BE STOLEN</small>':''}${p.marked?.map(c=>`<button class="inspect-link" data-inspect="${c.type}" data-art="${c.art}">Marked: ${esc(byId[c.type].name)}</button>`).join('')||''}</div></div>`).join('')}</div><div class="table-center"><div class="pile draw-pile"><button class="deck-button" data-action="draw" data-server aria-label="Draw a card" ${!canPlay||busy?'disabled':''}><div class="card-back live-back"><strong>EXPLODING<br>KITTENS</strong><span>✳</span><small>DRAW IF YOU DARE</small></div></button><div class="pile-label">DRAW PILE <strong>${state.deckCount}</strong></div></div><div class="pile discard-pile">${state.discard?`<button class="card-inspect" data-inspect="${state.discard.type}" data-art="${state.discard.art}">${cardHTML(state.discard)}</button>`:'<div class="empty-pile">No discards yet</div>'}<div class="pile-label">DISCARD PILE</div></div></div><div class="table-label">${state.faceUp?.length?`<span>Face-up Imploding: ${state.faceUp.map(c=>c.position).join(', ')}</span>`:''}TURN ${state.turnNumber} · ${state.direction===-1?'COUNTERCLOCKWISE':'CLOCKWISE'}${state.attacked?` · ${state.owed} TURNS OWED`:''}</div></div><section class="hand-column" aria-label="Your cards and actions"><div class="turn-panel"><div class="your-identity">${avatar(my())}<div><strong>${esc(my().name)} · YOU</strong><p>${my().alive?`${state.hand.length} cards`:state.mode==='zombie'?`${state.hand.length} cards · dead, awaiting revival`:'Spectating · you exploded'}</p></div></div><div class="turn-prompt"><h2>${winner?'Last cat standing':state.pending?'Action in progress':mine?'Your turn':`${esc(pname(state.turn))}’s turn`}${debt?' · '+debt:''}</h2><p>${winner?(state.ranked?'Result saved to the leaderboard. Ready for another round?':'Unranked round. Save profiles before the next game to count results.'):canPlay?(debt?`Draw ${state.owed} card${state.owed===1?'':'s'}, one per turn, or play a card.`:'Play cards, or draw to end one turn.'):'Watch the table. Keep your Nope ready.'} ${!winner&&!state.pending?`<span data-until="${state.deadline}"></span>`:''}</p></div></div>${reaction()}<div class="hand-wrap"><div class="hand-label">YOUR HAND <span>· ${state.hand.length} cards${state.hand.length>8?' · Hover or select to lift a card':''}</span></div><div class="hand" style="--hand-count:${Math.max(1,state.hand.length)};--hand-gaps:${Math.max(1,state.hand.length-1)}">${state.hand.map((c,i)=>`<div class="hand-slot" style="--fan-angle:${Math.max(-6,Math.min(6,(i-(state.hand.length-1)/2)*1.6))}deg;--fan-drop:${Math.min(12,Math.abs(i-(state.hand.length-1)/2)*3)}px"><button class="hand-card ${selected.includes(c.id)?'selected':''}" data-card="${c.id}" aria-label="${esc(byId[c.type].name)}" aria-pressed="${selected.includes(c.id)}" ${!canChoose(c)||busy?'disabled':''}>${cardHTML(c)}${selected.includes(c.id)?'<span class="card-selection-dot">✓</span>':''}</button><button class="inspect-link" data-inspect="${c.type}" data-art="${c.art}" aria-label="Inspect ${esc(byId[c.type].name)}">${esc(byId[c.type].name)}</button></div>`).join('')||'<p class="muted">No cards in hand.</p>'}</div></div><footer class="hand-controls"><div class="hand-help"><strong>${selected.length?`${selected.length} selected`:canPlay?"Choose a card or draw":state.pending?"Resolve the action above":winner?"Round complete":"Waiting for your turn"}</strong><span>Inspect to enlarge · Feral Cat is wild in cat combos.</span></div><div class="turn-actions">${selected.length&&(canPlay||selected.length===1&&canNow(state.hand.find(c=>c.id===selected[0])))?btn(selected.length===1?'Play card':`Play ${selected.length} of a kind`,'play',false,'light'):''}${!selected.length&&canPlay?btn('Play selected','play',true,'light'):''}${winner?btn('Return to lobby','return-lobby'):btn('Draw a card','draw',!canPlay)}${state.future?btn('View future','future',false,'secondary'):''}${state.knowledge?btn('Private note','knowledge',false,'secondary'):''}</div></footer></section><aside class="game-sidebar">${socialPanel()}</aside></div></section>`;const layout=app.querySelector('.game-layout');layout.querySelector('.table-surface').classList.toggle('many-seats',state.players.length>5);app.querySelector('.hand').setAttribute('aria-label','Your hand — hover, focus, or select to lift a card');if(layoutTheme==='classic2')classicV2();
 if(phone.matches)showPhoneChoice(state.pending);
}

// Only the player making a private choice needs a dialog. Keep hand selection
// and timed Nope responses on the table.
function showPhoneChoice(pending){
 if(!pending||pending.actor!==state.me||!['alter','dig','reinsert','revive','survive','steal'].includes(pending.kind))return;
 const banner=app.querySelector('.reaction-banner');
 const dialog=document.createElement('dialog');
 dialog.className='phone-choice';
 banner.classList.remove('classic-choice');
 const title=banner.querySelector('strong');
 title.id='phone-choice-title';
 title.tabIndex=-1;
 title.autofocus=true;
 dialog.setAttribute('aria-labelledby',title.id);
 dialog.addEventListener('cancel',event=>event.preventDefault());
 dialog.append(banner);
 app.append(dialog);
 dialog.showModal();
}


function inspect(type,art=0){const c=(location.hash==='#cards'?catalogs[catalogMode]:activeCards()).find(c=>c.id===type)||byId[type];open(c.name,`<div class="detail-layout">${cardHTML({type,art})}<div><p>${esc(c.rules)}</p><p>${c.count} copies in this mode’s collection.</p><p><a href="${esc(c.source)}" target="_blank" rel="noreferrer">Card source & variants</a></p></div></div>`);}
function showFuture(){if(!state?.future)return;open('Your private glimpse of the future',`<p>Top cards in draw order. The deck has not been reordered.</p><div class="future-cards">${state.future.cards.map((c,i)=>`<div><p>${i===0?'Next draw':`Card ${i+1}`}</p>${cardHTML(c)}</div>`).join('')}</div>`);}
function rules(){const mode=state?.mode||catalogMode,m=config.modes[mode];const setup={classic:'Use the original deck. Give each player one Defuse; shuffle up to two remaining Defuses into the safe deck, removing the others. Deal seven more cards each, then add one fewer Exploding Kitten than players.',party:'Use the paw-print set for 2–3 players, the non-paw set for 4–7, and both for 8–10. Give each player one Defuse; shuffle extra Defuses into the safe deck before dealing seven more cards. Add one fewer Exploding Kitten than players.',zombie:'Use paw-print cards for 2 players, non-paw for 3, and all cards for 4–5. Give everyone one Zombie Kitten; shuffle the extra one into the safe deck for four players. Deal seven more cards each, then add one fewer Exploding Kitten than players.',recipes:'Select a recipe in the lobby. Each has its own deck, starting hand, and player limits. Deal guaranteed Defuses if specified, shuffle extra Defuses into the safe cards, deal the remaining starting cards, then add the recipe’s Exploding and Imploding Kittens.'};open('How to play',`<div class="rules-live"><h3>${esc(m.name)}</h3><p>${esc(setup[mode])}</p>${mode==='recipes'&&state?.recipeInfo?`<p><b>${esc(state.recipeInfo.name)}</b>: ${esc(state.recipeInfo.description)} Starting hand: ${state.recipeInfo.setups[state.players.length]?.handSize||'depends on player count'} cards.</p>`:''}<p>Play as many cards as you wish, then draw to finish one turn. Attack transfers remaining attacked turns plus two; Skip ends one turn, Super Skip ends all owed turns. Be the last living player to win.</p><p>Matching pairs steal randomly from a living player; triples request an exact card. Feral Cat substitutes only for cat cards. Clone can copy the card beneath it, but cannot copy another Clone or be played out of turn.</p>${mode==='zombie'?'<p>After drawing an Exploding Kitten, choose Zombie Kitten or choose to die. Dead players keep their hands, skip their turns, and may play Nope and NOW cards. Using Zombie Kitten must revive one dead player if available; return both explosions separately. Last living player wins immediately.</p>':'<p>Defuse is used automatically to survive an Exploding Kitten, then you secretly choose its position in the deck.</p>'}${mode==='recipes'?'<p>Imploding Kittens return face-up on the first draw and kill on the next; their position is visible. Streaking Kitten lets you hold one explosion, but losing it or receiving an explosion from another player can require Defuse. Barking Kittens cannot be Noped and do not end the acting player’s turn.</p>':''}<p>NOW cards can interrupt before another action resolves. Nope cancels a pending action; another Nope restores it. Explosions and survival cards cannot be Noped.</p><h3>Cards in this mode</h3><ul>${catalogs[mode].map(c=>`<li><b>${esc(c.name)}:</b> ${esc(c.rules)}</li>`).join('')}</ul><p>Online timing (POC house rules): ten seconds to react, 60 seconds per turn, and ninety seconds for choices. Timed-out turns draw; card contributions, revival targets, and return positions are random. Zombie survival defaults to using a Zombie Kitten if available, otherwise death. Dig Deeper keeps its shown card on timeout; future reordering keeps the original order. Updates sync about once per second.</p><a href="${config.rules[mode]}" target="_blank" rel="noreferrer">Official ${esc(m.name)} rules</a></div>`);}

async function copy(){try{await navigator.clipboard.writeText(invitation());toast('Invitation copied. Share it with your friends.');}catch{open('Copy your invitation',`<input class="text-input" readonly value="${esc(invitation())}" aria-label="Invitation link"><p>Select and copy the link above.</p>`);}}
function play(){const chosen=selected.map(id=>state.hand.find(c=>c.id===id));if(!chosen.length)return;const type=chosen[0].type==='clone'&&chosen.length===1?state.discard?.type:chosen[0].type;if(chosen.length===1&&['defuse','zombie','streaking','nope',...catTypes].includes(type)){toast(byId[type].rules);return;}
 if(chosen.length>1||['favor','targeted','mark','takeThat','feed'].includes(type)||type==='barking'&&state.hand.filter(c=>c.type==='barking').length+(my().barking?1:0)>1){const targets=state.players.filter(p=>type==='feed'?!p.alive:p.alive&&p.id!==state.me&&(['targeted','takeThat','barking'].includes(type)||p.count>0));if(!targets.length){toast('No other player has cards to take.');return;}open('Choose a player',`<form id="target-form"><label for="target-player">Player</label><select class="text-input" id="target-player">${targets.map(p=>`<option value="${p.id}">${esc(p.name)} · ${p.count} cards</option>`).join('')}</select>${chosen.length===3?`<label for="named-card">Name the card you want</label><select class="text-input" id="named-card">${activeCards().filter(c=>c.id!=='imploding'&&(c.id!=='exploding'||state.mode==='recipes')).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select>`:''}<button class="button">Play ${chosen.length>1?'combo':esc(byId[type].name)}</button></form>`);}else send({type:'play',cards:selected});}
async function click(event){
 const slot=event.target.closest('.phone-table .hand-slot');
 if(slot&&slot===heldSlot&&modal.open){heldSlot=null;return}
 const el=event.target.closest('button');if(!el)return;
 if(el.dataset.action?.startsWith('phone-')){
  sheet=el.dataset.action!=='phone-close';sideTab=el.dataset.action==='phone-chat'?'chat':'activity';
  if(sideTab==='chat')chatTracker.read();
  render(true);
  const messages=app.querySelector('.chat-messages');
  if(sideTab==='chat'&&messages)messages.scrollTop=messages.scrollHeight;
  return;
 }
 if(el.dataset.rejoin){$('#room-code').value=el.dataset.rejoin;$('#entry-form').requestSubmit($('[data-entry="join"]'));return}
 if(el.dataset.portrait!==undefined){
  portrait=Number(el.dataset.portrait);photoDraft=null;
  modal.querySelectorAll('[data-portrait]').forEach(b=>b.setAttribute('aria-pressed',String(b===el)));
  if($('#crop')){$('#crop').replaceChildren();$('#photo').value='';$('#portrait-error').textContent=''}
  $('[data-action="save-avatar"]').disabled=false;return;
 }
 const op=el.dataset.action;
 if(op==='pick'){pickAvatar();return}
 if(op==='save-avatar'){
  if(!profile){signupAvatar=portrait;$('.pick .avatar').outerHTML=avatar({avatarId:portrait});close();return}
  el.disabled=true;
  try{profile=(await request('/api/profile',{type:'portrait',avatarId:portrait,photo:photoDraft})).profile;close();render(true);toast('Avatar saved.')}
  catch(e){if($('#portrait-error'))$('#portrait-error').textContent=e.message;el.disabled=false}
  return;
 }
 if(op==='change-pin'){
  open('Change PIN',`<form id="pin-change">${pinBoxes('old-pin','Current PIN')}${pinBoxes('new-pin','New PIN','new-password')}${pinBoxes('again-pin','Confirm new PIN','new-password')}<p role="alert"></p><button class="button">Save PIN</button></form>`);return;
 }
 if(op==='next'||op==='prev'){deckPage+=op==='next'?1:-1;render(true);return}
 if(op==='start'){await send({type:'start',firstPlayer:starter});return}
if(el.dataset.socialTab){sideTab=el.dataset.socialTab;if(sideTab==='chat')chatTracker.read();render(true);document.getElementById(sideTab+'-tab')?.focus({preventScroll:true});if(sideTab==='chat'){const messages=app.querySelector('.chat-messages');messages.scrollTop=messages.scrollHeight;}return;}if(el.dataset.steal){await send({type:'steal',cardId:el.dataset.steal});return;}if(el.dataset.modeCatalog){catalogMode=el.dataset.modeCatalog;showCopies=false;render(true);return;}if(el.dataset.move!==undefined){const i=Number(el.dataset.move),j=i+Number(el.dataset.direction);if(j>=0&&j<alterOrder.length){[alterOrder[i],alterOrder[j]]=[alterOrder[j],alterOrder[i]];render(true);}return;}if(el.dataset.inspect){inspect(el.dataset.inspect,Number(el.dataset.art||0));return;}if(el.dataset.card){const id=el.dataset.card,c=state.hand.find(c=>c.id===id);if(selected.includes(id))selected=selected.filter(x=>x!==id);else if(selected.length&&matches([...selected.map(id=>state.hand.find(c=>c.id===id)),c])&&selected.length<3&&!['favor','contribute'].includes(state.pending?.kind))selected.push(id);else selected=[id];render();return;}
 if(el.dataset.leaderMode){leaderMode=el.dataset.leaderMode;await loadLeaderboard();return;}if(el.dataset.leaderSort){leaderSort=el.dataset.leaderSort;render(true);return;} if(el.dataset.kick){await send({type:'kick',target:el.dataset.kick});return;}const action=el.dataset.action;if(!action)return;
 if(action==='appearance'){open('Make this table yours',`<p>Only your view changes. Switch at any time, including during a round.</p><h3>Layout theme</h3><div class="appearance-options"><button class="button ${layoutTheme==='social'?'':'secondary'}" data-action="layout-social" aria-pressed="${layoutTheme==='social'}">Social Tabletop</button><button class="button ${layoutTheme==='classic2'?'':'secondary'}" data-action="layout-classic2" aria-pressed="${layoutTheme==='classic2'}">Classic V2 · turn arrows</button></div><h3>Card artwork</h3><div class="appearance-options"><button class="button ${cardTheme==='original'?'':'secondary'}" data-action="theme-original" aria-pressed="${cardTheme==='original'}">Rebuilt original cards</button><button class="button ${cardTheme==='illustrated'?'':'secondary'}" data-action="theme-illustrated" aria-pressed="${cardTheme==='illustrated'}">Illustrated cards</button><button class="button secondary" data-action="motion" aria-pressed="${gentleMotion}">Gentle animation: ${gentleMotion?'on':'off'}</button></div><p class="muted">Both themes cover all 45 card types. Rebuilt originals use the approved high-quality redraws, including Zombie-mode explosion instructions. Illustrated cards keep their tinted artwork. The full rules include additional conditions and exceptions. Use a card’s inspect control to read its full rules. Reduced-motion device settings are always respected.</p>`);return;}
 if(['layout-social','layout-classic2'].includes(action)){layoutTheme=action.slice(7);localStorage.setItem('tabletop-layout',layoutTheme);applyLayout();close();render(true);return;}
 if(action.startsWith('theme-')){cardTheme=action.slice(6);localStorage.setItem('tabletop-card-theme',cardTheme);close();render(true);return;}
 if(action==='motion'){gentleMotion=!gentleMotion;localStorage.setItem('tabletop-motion',gentleMotion?'on':'off');close();render(true);return;}
 if(action==='practice'){const adapter=await import('/practice/adapter.mjs');practice=adapter.createPractice();sessionStorage.setItem('tabletop-practice','1');state=null;selected=[];accept(practice.request());location.hash='#table';render(true);return;}
 if(action==='exit-practice'){close();practice=null;sessionStorage.removeItem('tabletop-practice');sessionStorage.removeItem('tabletop-practice-state');localStorage.removeItem('ek-room');room='';state=null;selected=[];location.hash='#lobby';render(true);return;}

 if(action==='return-lobby'){if(state?.phase==='finished'&&state.me===state.host){if(!await send({type:'rematch'}))return;}close();location.hash='#room';render(true);return;}
 if(action==='table-menu'){open('Table menu',`<div class="appearance-options"><button class="button" data-action="appearance">Appearance</button><button class="button secondary" data-action="rules">How to play</button>${practice?'<button class="button secondary" data-action="exit-practice">Exit practice</button>':btn('Copy invitation','copy',false,'secondary')}${state?.phase==='playing'&&state.me===state.host?btn('End game','end-game',false,'secondary'):''}${state?.phase==='finished'?btn('Return to lobby','return-lobby'): '<a class="button secondary" href="#lobby">Lobby</a>'}</div>`);return;}if(action==='focus-game'){focusGame=!focusGame;localStorage.setItem('ek-focus-game',String(focusGame));render(true);window.scrollTo({top:0,behavior:'instant'});return;}if(action==='auth-switch'){usernameDraft='';usernameEdited=false;authMode=authMode==='signup'?'login':'signup';render(true);return;}if(action==='refresh-leaderboard'){await loadLeaderboard();return;}if(action==='copy-username'){try{await navigator.clipboard.writeText(profile.username);toast('Username copied.');}catch{toast('Your username: '+profile.username);}return;}if(action==='logout'){try{if(state){if(state.phase==='playing'){toast('Finish this round before signing out.');return;}if(!await send({type:'leave'}))return;}await request('/api/profile',{type:'logout'});profile=null;historyData=null;leaderData=null;room='';state=null;localStorage.removeItem('ek-room');localStorage.removeItem('ek-session');sessionStorage.removeItem('ek-seat');token=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');localStorage.setItem('ek-session',token);authMode='login';usernameDraft='';usernameEdited=false;render(true);}catch(e){toast(e.message);}return;}
 if(action==='knowledge'){open('Your private information',`<p>${esc(state.knowledge.text)}</p><p>This records the position when inserted; later plays may change the deck.</p>`);}else if(action.startsWith('zombie-'))await send({type:'survive',save:action!=='zombie-die',clone:action==='zombie-clone'});else if(action.startsWith('dig-'))await send({type:'dig',keep:action==='dig-keep'});else if(action==='all-cards'||action==='card-types'){deckPage=0;showCopies=action==='all-cards';render(true);}else if(action==='reorder')await send({type:'reorder',order:alterOrder});else if(action==='close')close();else if(action==='rules')rules();else if(action==='copy')copy();else if(action==='future')showFuture();else if(action==='play')play();else if(action==='ready')send({type:'ready',ready:!my().ready});else if(['draw','start','rematch','nope','pass'].includes(action))await send({type:action});else if(action==='give')await send({type:'give',cardId:selected[0]});else if(action==='end-game')open('End this game?',`<p>This ends the current round for everyone, with no winner. Cards and actions will be cleared.</p><p>Your room, players, chat, and selected mode stay. Everyone returns to the lobby to ready up for a fresh game.</p><div class="room-buttons">${btn('Keep playing','close',false,'secondary')}${btn('End game and return to lobby','confirm-end-game')}</div>`);else if(action==='confirm-end-game'){if(await send({type:'end-game',confirmed:true}))close();}else if(action==='leave')open('Leave this room?',`<p>Your seat will be released. You can rejoin while the lobby is open.</p>${btn('Leave room','confirm-leave',false,'secondary')}`);else if(action==='confirm-leave')await send({type:'leave'});else if(action==='other-player')open('Another player on this device',`<p>This tab will use a new player session. The current player’s seat stays available in their original tab. Useful for pass-around testing; use separate devices to keep hands private.</p>${btn('Use a new player session','new-session')}`);else if(action==='new-session'){token=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','');sessionStorage.setItem('ek-seat',token);state=null;name='';close();changeRoomURL('join');render(true);}}
async function submit(event){const f=event.target;if(!['entry-form','chat-form','target-form','reinsert-form','mode-form','revive-form','profile-form'].includes(f.id))return;event.preventDefault();if(busy||authBusy)return;
 if(f.id==='profile-form'){
  const submitter=f.querySelector('.wide');submitter.disabled=true;
  try{await authenticate();if(room)await sync();
   if(location.hash==='#leaderboard')await loadLeaderboard();
   else location.hash=state?'room':room?'join':'lobby';
   render(true);
  }catch(e){if($('#login-error'))$('#login-error').textContent=e.message;else toast(e.message)}
  finally{submitter.disabled=false}return;
 }
 if(f.id==='mode-form'){await send({type:'settings',mode:$('#game-mode').value,recipe:$('#game-recipe').value});return;}if(f.id==='revive-form'){await send({type:'revive',target:$('#revive-player').value});return;}
 if(f.id==='entry-form'){const mode=event.submitter?.dataset.entry;let code=$('#room-code').value.trim();if(mode!=='create'){try{if(code.startsWith('http'))code=new URL(code).searchParams.get('room')||'';}catch{}code=code.replace(/[\s–-]/g,'').toUpperCase();if(!/^[A-F0-9]{12}$/.test(code)){toast('Paste the invitation link or 12-character room code.');return;}}try{if(!profile){location.hash="#profile";return;}name=profile.name;const data=await send(mode==='create'?{name}:{type:'join',name},{endpoint:mode==='create'?'/api/rooms':`/api/rooms/${code}`});if(data?.code){changeRoomURL();render(true);}}catch(e){toast(e.message);render(true);}}

 else if(f.id==='chat-form'){const input=$('#chat-message');const value=input.value;input.value='';await send({type:'chat',text:value});}
 else if(f.id==='target-form'){const target=$('#target-player').value,named=$('#named-card')?.value;close();await send({type:'play',cards:selected,target,named});}
 else{await send({type:'reinsert',position:Number($('#position').value)-1});}}
function updateClocks(){document.querySelectorAll('[data-until]').forEach(el=>{const seconds=Math.max(0,Math.ceil((Number(el.dataset.until)-Date.now()-clockOffset)/1000));el.textContent=(el.closest('.turn-prompt')||el.hasAttribute('data-dock-clock'))?`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:`${seconds}s remaining`;});document.querySelectorAll('[data-progress-until]').forEach(el=>{el.value=Math.max(0,Math.min(10000,Number(el.dataset.progressUntil)-Date.now()-clockOffset));});}
function profileInput(event){if(event.target.id==='signup-username'){usernameEdited=true;usernameDraft=event.target.value;}else if(event.target.id==='player-name'){name=event.target.value;if(!usernameEdited){usernameDraft=suggestUsername(name);const input=$('#signup-username');if(input)input.value=usernameDraft;}}}
function hashChange(){close();render(true);loadRecord();if(location.hash==='#leaderboard')loadLeaderboard();}document.addEventListener('input',profileInput);document.addEventListener('click',click);document.addEventListener('submit',submit);window.addEventListener('hashchange',hashChange);
if(sessionStorage.getItem('tabletop-practice')){const adapter=await import('/practice/adapter.mjs');practice=adapter.createPractice(true);accept(practice.request());}else if(room==='PRACTICE')room='';
try{profile=(await request('/api/profile')).profile;if(profile){name=profile.name;localStorage.setItem('ek-username',profile.username);}}catch(e){toast(e.message);}
render();loadRecord();if(location.hash==='#leaderboard')loadLeaderboard();status(room?'Connecting…':'Ready to play');if(room)await sync();pollTimer=setInterval(sync,900);clockTimer=setInterval(updateClocks,250);
window.__gameCleanup=()=>{stopped=true;clearTimeout(holdTimer);clubEvents.abort();audioBus?.close();$('#club-head')?.remove();document.body.classList.remove('club','phone-lobby');portraits.destroy();classicMotion.destroy();document.body.classList.remove('game-focus');clearInterval(pollTimer);clearInterval(clockTimer);clearTimeout(toastTimer);document.removeEventListener('input',profileInput);document.removeEventListener('click',click);document.removeEventListener('submit',submit);window.removeEventListener('hashchange',hashChange);};
})().catch(e=>{console.error(e);document.querySelector('#app').innerHTML='<p class="loading">Could not load the game. Please reload to try again.</p>';});
