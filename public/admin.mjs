const $=s=>document.querySelector(s),main=$('main'),dialog=$('dialog');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const sections=['Overview','Players','Match history','Leaderboard','Rooms','Audit log'];
const icons=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M15 21v-2a6 5 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 4q7 3 0 7M18 15q4 1 3 6','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2','M6 3h12v6a6 6 0 0 1-12 0z M6 5H2q0 7 5 7M18 5h4q0 7-5 7M12 15v6M7 21h10','M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5','M5 2h14v20H5zM9 7h6M9 12h6M9 17h3'];
const icon=i=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>`;
const key=i=>sections[i].toLowerCase().replace(' ','-');
const date=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
const mode=m=>({party:'Party Pack',classic:'Classic',recipes:'Recipes for Disaster',zombie:'Zombie Kittens'}[m]||'Game');
let data,days="month",section=0,matches,ranked,people,online,art={},timer,loading=false,writing=false;
function avatar(p){
 const i=Number.isInteger(p.avatarId)?p.avatarId:0;
 let style='background-image:url(/club-avatars.png);background-size:400% 400%;background-position:'+(i%4)*100/3+'% '+Math.floor(i/4)*100/3+'%';
 const tile=art[['feral','targeted','attackDead','lantern'][i-16]];
 if(tile){
  const [x,y,w,h]=tile.rect,[sw,sh]=tile.size,c=w*.76;
  style='background-image:url('+tile.sheet+');background-size:'+sw/c*100+'% '+sh/c*100+'%;background-position:'+(x+w*.12)/(sw-c)*100+'% '+(y+h*.27)/(sh-c)*100+'%';
 }
 if(i>=20&&i<24)style='background-image:url(/api/profile?comic='+i+'&v=3);background-size:cover';
 if(/^[a-f0-9]{32}$/.test(p.photoKey))style='background-image:url(/api/profile?photo='+p.photoKey+');background-size:cover';
 return `<i class="avatar" style="${esc(style)}"></i>`;
}
const who=p=>`<span class="who">${avatar(p)}${esc(p.name)}</span>`;
const action=(label,cmd,id='')=>`<button data-cmd="${cmd}" data-id="${esc(id)}">${label}</button>`;
const panel=(title,body,link='')=>`<section><div class="line"><h2>${title}</h2>${link}</div>${body}</section>`;
const table=(labels,rows)=>rows.length?`<div class="scroll"><table><thead><tr>${labels.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`:'<p class="empty">No records for this view.</p>';
function summarize(){
 const map=new Map();
 people=new Map(data.players.map(p=>[p.id,{...p,games:0,wins:0,points:0}]));
 online=new Set(data.rooms.flatMap(r=>r.seats.filter(s=>s.online&&s.id).map(s=>s.id)));
 for(const g of data.results){
  if(typeof days==='string'){
   if(!g.place||g.finished<data.starts[days]||(days==='previous'&&g.finished>=data.starts.month))continue;
  }else if(days&&g.finished<data.now-days*86400000)continue;
  const p=people.get(g.player);if(!p)continue;
  p.games++;p.wins+=g.won;p.points+=g.points;
  const id=g.code+'-'+g.round;
  if(!map.has(id))map.set(id,{...g,players:[],id});
  const m=map.get(id);m.players.push(p);if(g.won)m.winner=p;
 }
 matches=[...map.values()];
 ranked=[...people.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.username.localeCompare(b.username));
}
const rate=p=>p.games?Math.round(1000*p.wins/p.games)/10:0;
function players(){
 return table(['Player','Games','Wins','Win rate',...(section===1?['Username','Actions']:[])],ranked.map(p=>[who(p),p.games,p.wins,`<div class="rate">${rate(p)}% <meter min="0" max="100" value="${rate(p)}"></meter></div>`,...(section===1?['@'+esc(p.username),p.id===data.me.id?'Owner':action('Reset PIN','pin',p.id)+' '+action('Merge','merge',p.id)]:[])]));
}
function historyList(){
 return table(['Played','Pack','Winner','Players','Round',''],(section===0?matches.slice(0,4):matches).map(m=>[date(m.finished),mode(m.mode),m.winner?who(m.winner):'—',m.players.length,m.round,action('Details','details',m.id)]));
}
function roomCard(r){
 if(!r)return '<div class="empty">No games in progress</div>';
 const turn=r.seats.find(p=>p.turn);
 return `<div class="felt"><div class="who"><span class="deck">✳</span><div><strong>${mode(r.mode)}</strong><br>${r.phase==='playing'?'Turn '+r.turn:esc(r.phase)} · ${r.seats.length} players</div></div><div class="seats">${r.seats.map(s=>avatar(people.get(s.id)||s)).join('')}${turn&&r.phase==='playing'?esc(turn.name)+'’s turn':''}</div>${action('View room','room',r.code)}</div>`;
}
function overview(){
 const live=data.rooms.filter(r=>r.phase==='playing'&&!r.abandoned);
 const metric=(label,n,text)=>`<section><span>${label}</span><strong>${n}</strong><small>${text}</small></section>`;
 return `<div class="metrics">${metric('Players',people.size,online.size+' at tables')}${metric('Games played',matches.length,'Ranked games')}${metric('Active rooms',live.length,'In progress')}</div>
 <div class="split">${panel('Players',players(),'<a href="#players">Manage players ›</a>')}${panel('Live room',roomCard(live[0]),'<a href="#rooms">Rooms ›</a>')}</div>
 ${panel('Recent matches',historyList(),'<a href="#match-history">View all ›</a>')}`;
}
function display(){
 if(!data)return;
 section=Math.max(0,sections.findIndex((s,i)=>location.hash==='#'+key(i)));
 summarize();
 $('#owner').innerHTML=who(data.me)+'<small>Owner only</small>';
 $('nav').innerHTML=sections.map((s,i)=>`<a href="#${key(i)}" ${i===section?'aria-current="page"':''}>${icon(i)}${s}</a>`).join('');
 const subtitles=[new Date(data.now).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}),'All profiles · Match totals reflect the selected period','Select a match to inspect or correct the result','Ranked by points, then wins','Rooms can be closed after 15 minutes without a connected player.','Latest 500 administrative changes'];
 const controls=section<=3?`<select id="period" aria-label="Time range">${['month','week','previous',30,90,0].map(d=>`<option value="${d}" ${days===d?'selected':''}>${({month:'This month',week:'This week',previous:'Last month'})[d]||(d?'Last '+d+' days':'All time')}</option>`).join('')}</select>`:'';
 const views=[overview,()=>panel('Player accounts',players()),()=>panel('Ranked matches',historyList()),()=>panel('Standings',table(['Rank','Player','Games','Wins','Points','Win rate'],ranked.filter(p=>p.games).map((p,i)=>[i+1,who(p),p.games,p.wins,p.points,rate(p)+'%'])),'<a href="#match-history">Correct a result ›</a>'),
 ()=>panel('Rooms',table(['Room','Pack','Status','Seats','Connected',''],data.rooms.map(r=>[esc(r.code),mode(r.mode),r.abandoned?'Idle':esc(r.phase),r.seats.length,r.seats.filter(s=>s.online).length,action('View room','room',r.code)]))),
 ()=>panel('Audit log',table(['When','Owner','Action','Details'],data.audit.map(a=>[date(a.created),a.actor?'@'+esc(a.actor):'Former owner',esc(a.action),esc(a.detail)])))];
 main.innerHTML=`<div class="line title"><div><h1>${sections[section]}</h1><small>${subtitles[section]}</small></div><div class="tools">${controls}${action('Refresh','refresh')}${action('Export CSV','export')}</div></div>${views[section]()}`;
}
function notify(t){$('#notice').textContent=t;clearTimeout(timer);timer=setTimeout(()=>$('#notice').textContent='',4000)}
async function load(){
 if(loading||writing||dialog.open)return;
 loading=true;
 try{
  const res=await fetch('/admin?data=1',{cache:'no-store'});
  if([401,403].includes(res.status)){data=null;location.replace('/#profile');return}
  if(!res.ok)throw Error();
  const latest=await res.json();
  if(!dialog.open){data=latest;display()}
 }catch{notify('Unable to refresh. Please try again.');if(!data)main.innerHTML=action('Try again','refresh')}
 finally{loading=false}
}
function show(title,body,submit='',task={}){
 dialog.innerHTML=`<form><div class="line"><h2>${title}</h2><button type="button" data-cmd="cancel" aria-label="Close">×</button></div>${body}<p role="alert"></p>${submit?'<button class="confirm">'+submit+'</button>':''}</form>`;
 dialog.showModal();
 dialog.querySelector('form').onsubmit=async e=>{
  e.preventDefault();if(writing||!submit)return;
  const payload={...task,...Object.fromEntries(new FormData(e.target))};
  if(payload.type==='pin'&&payload.pin!==payload.repeat){dialog.querySelector('[role=alert]').textContent='PINs must match.';return}
  delete payload.repeat;
  writing=true;
  try{
   const res=await fetch('/admin',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
   if(!res.ok)throw Error((await res.json()).error);
   dialog.close();notify('Saved to the audit log.');
  }catch(err){dialog.querySelector('[role=alert]').textContent=err.message}
  finally{writing=false;if(!dialog.open)load()}
 };
}
const options=list=>list.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} (@${esc(p.username)})</option>`).join('');
function inspect(cmd,id){
 const p=people.get(id);
 if(cmd==='pin')show('Reset PIN for @'+esc(p.username),`<p>This signs the player out on all devices.</p>${['pin','repeat'].map((name,i)=>`<label>${i?'Confirm PIN':'New four-digit PIN'}<input name="${name}" type="password" autocomplete="new-password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required></label>`).join('')}`,'Reset PIN',{type:cmd,id});
 if(cmd==='merge')show('Merge @'+esc(p.username),`<p>This permanently removes @${esc(p.username)} and moves all results to the account below. Close any rooms containing the duplicate first.</p><label>Account to keep<select name="into" required><option value="">Choose player</option>${options(ranked.filter(x=>x.id!==id&&x.id!==data.me.id))}</select></label><label><input type="checkbox" required> I understand this cannot be undone.</label>`,'Merge profiles',{type:cmd,id});
 if(cmd==='details'){
  const m=matches.find(x=>x.id===id);
  show(mode(m.mode)+' · Round '+m.round,`<p>${date(m.finished)} · ${esc(m.code)} ${esc(m.recipe)}</p>${table(['Player','Place','Points'],data.results.filter(x=>x.code===m.code&&x.round===m.round).map(x=>[who(people.get(x.player)),x.place??"—",x.points]))}${m.winner?`<p>Winner: ${esc(m.winner.name)}</p><label>Correct winner<select name="id" required><option value="">Choose a different winner</option>${options(m.players.filter(p=>p!==m.winner))}</select></label><small>Swaps the two players’ results and updates their points.</small>`:''}`,m.winner?'Save correction':'',{type:'winner',code:m.code,round:m.round,old:m.winner?.id});
 }
 if(cmd==='room'){
  const r=data.rooms.find(r=>r.code===id);
  show(mode(r.mode)+' · '+esc(id),`<p>${esc(r.phase)} · Round ${r.round}</p>${table(['Player','Status'],r.seats.map(p=>[who(people.get(p.id)||p),p.online?'Connected':'Away']))}${r.abandoned?'<label><input type="checkbox" required> End access to this idle room permanently. Completed results are kept.</label>':'<p>This room had recent activity.</p>'}`,r.abandoned?'Close room':'',{type:'close',code:r.code,version:r.version});
 }
}
function download(){
 let rows;
 if(section===2)rows=[['Finished','Pack','Room','Round','Winner','Players'],...matches.map(m=>[new Date(m.finished).toISOString(),mode(m.mode),m.code,m.round,m.winner?.name,m.players.map(p=>p.name).join(' / ')])];
 else if(section===4)rows=[['Room','Pack','Phase','Seats'],...data.rooms.map(r=>[r.code,mode(r.mode),r.phase,r.seats.length])];
 else if(section===5)rows=[['Time','Action','Detail'],...data.audit.map(a=>[new Date(a.created).toISOString(),a.action,a.detail])];
 else rows=[['Player','Username','Games','Wins','Points','Win rate'],...ranked.filter(p=>section!==3||p.games).map(p=>[p.name,p.username,p.games,p.wins,p.points,rate(p)+'%'])];
 const cell=v=>'"'+String(v??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"';
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv'}));a.download='club-'+key(section)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-cmd]');if(!btn||writing)return;
 const {cmd,id}=btn.dataset;
 if(cmd==='cancel')dialog.close();else if(cmd==='refresh')load();else if(cmd==='export')download();else inspect(cmd,id);
});
dialog.onclose=()=>dialog.replaceChildren();
document.onchange=e=>{if(e.target.id==='period'){days=Number.isNaN(Number(e.target.value))?e.target.value:Number(e.target.value);display()}};
window.onhashchange=()=>{dialog.close();display();window.scrollTo(0,0)};
window.onpageshow=e=>{if(e.persisted)location.reload()};
document.onvisibilitychange=()=>{if(!document.hidden)load()};
setInterval(()=>{if(!document.hidden&&[0,4].includes(section)&&!document.activeElement?.matches('button,select'))load()},20000);
art=await fetch('/tinted-cards.json').then(r=>r.json()).catch(()=>({}));
load();
