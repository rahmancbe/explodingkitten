(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fallback = [
    ['exploding','Exploding Kitten',4,'danger','#f37965','Defuse it or you’re out.'],['defuse','Defuse',6,'action','#a8d4b2','Disarm a kitten. Return it secretly to the deck.'],['attack','Attack',4,'action','#efc969','End your turn. The next player takes 2 turns.'],['skip','Skip',4,'action','#79c7cc','End 1 turn without drawing a card.'],['nope','Nope',5,'action','#ed8b8a','Cancel an action, except a Kitten or Defuse.'],['favor','Favor',4,'action','#bd9acb','Choose a player. They give you a card.'],['shuffle','Shuffle',4,'action','#95b5d5','Shuffle the draw pile, without looking.'],['future','See the Future',5,'action','#c9a8d5','Peek at the top 3 cards. Keep their order.'],['taco','Taco Cat',4,'cat','#e8c57d','Play a matching pair to steal a random card.'],['potato','Hairy Potato Cat',4,'cat','#c9b5a0','Play a matching pair to steal a random card.'],['melon','Cattermelon',4,'cat','#adcba0','Play a matching pair to steal a random card.'],['beard','Beard Cat',4,'cat','#c3b2a5','Play a matching pair to steal a random card.'],['rainbow','Rainbow-Ralphing Cat',4,'cat','#e5aabd','Play a matching pair to steal a random card.'],['targeted','Targeted Attack',0,'expansion','#dfab63','Choose the player who takes the next 2 turns.'],['alter','Alter the Future',0,'expansion','#b3a4d7','Reorder the top 3 cards in secret.'],['feral','Feral Cat',0,'expansion','#b6bd8c','Use as any Cat Card in a matching combo.'],['back','Card Back',0,'back','#163c2c','One shared back keeps every hand a mystery.']
  ].map(([id,name,count,category,color,rules])=>({id,name,count,category,color,rules,flavor:'A little chaos. A lot of character.',optional:category==='expansion'}));
  const raw = window.CARDS;
  const cards = Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.entries(raw).map(([id,c]) => ({id,...c})) : fallback;
  const catalogue = cards.length ? cards : fallback;
  const byId = Object.fromEntries(catalogue.map(c => [c.id,c]));
  fallback.forEach(c => { if(!byId[c.id]) byId[c.id]=c; });
  let hand = ['defuse','skip','future','attack','nope','taco','taco'];
  let selected = [];
  let discard = 'shuffle';
  let drawCount = 24;
  let activeView = '';
  let galleryFilter = 'all';
  let playerName = 'Mammu';
  let roomReady = true;
  let soundOn = false;
  let turnBusy = false;
  let turnTimer;
  let toastTimer;
  let currentDetail = null;
  let detailFromHand = false;
  let lastFocus;
  let momentTimer;
  function clearMomentTimer() { if(momentTimer) clearInterval(momentTimer); momentTimer=null; }
  const opponents = [{name:'Saru',letter:'S',cards:6,color:'#c7b5d6'},{name:'Arjun',letter:'A',cards:5,color:'#ebc77d'},{name:'Priya',letter:'P',cards:7,color:'#abc7cf'}];
  let activities = [
    {name:'Game night',text:'started. Good luck, kittens.',icon:'star',time:'Just now'},
    {name:'Saru',text:'played <b>See the Future</b>.',icon:'eye',time:'1 minute ago'},
    {name:'Arjun',text:'drew a card. Still alive.',icon:'cards',time:'45 seconds ago'},
    {name:'Priya',text:'played <b>Shuffle</b>.',icon:'shuffle',time:'20 seconds ago'},
    {name:'Your turn',text:'Make it a good one.',icon:'spark',time:'Now',current:true}
  ];
  let chats = [{name:'Saru',letter:'S',color:'#c7b5d6',text:'I trust absolutely none of you.',time:'now'}];
  const icons = {
    cards:'<rect x="7" y="5" width="11" height="15" rx="2"/><path d="m5 16-2-11a2 2 0 0 1 1.7-2.3L14 1"/>',
    invite:'<path d="M9 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4M13 3h8v8m0-8L10 14"/>',
    chat:'<path d="M20 11a8 8 0 0 1-8 8H4l-2 2V11a9 9 0 0 1 18 0Z"/><path d="M6 10h10M6 14h7"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4m-4 4v3"/>',
    eye:'<path d="M2 12s3-6 10-6 10 6 10 6-3 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
    shuffle:'<path d="M3 6h3c5 0 7 12 12 12h3M3 18h3c2 0 4-3 5-6m3-4c1-1 2-2 4-2h3m-4-3 4 3-4 3m0 6 4 3-4 3"/>',
    spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z"/>',
    star:'<path d="m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"/>',
    attack:'<path d="m14 2-9 12h7l-2 8 9-12h-7Z"/>',
    skip:'<path d="m5 5 10 7-10 7Z"/><path d="M19 5v14"/>',
    nope:'<circle cx="12" cy="12" r="8"/><path d="m6 6 12 12"/>',
    defuse:'<path d="m8 3 8 18M16 3 8 21"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/>',
    cat:'<path d="M4 17V5l6 4h4l6-4v12c-4 5-12 5-16 0Z"/><path d="M8 14h1m6 0h1m-5 3 1 1 1-1"/>',
    send:'<path d="m21 3-6 18-4-8-8-4 18-6Z"/><path d="m11 13 5-5"/>',
    users:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 4v2"/>',
    click:'<path d="m7 3 1 15 4-4 4 7 3-2-4-6h6L7 3Z"/>',
    copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 8V3H3v13h5"/>',
    plus:'<path d="M12 5v14M5 12h14"/>'
  };
  const icon = id => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[id] || icons.cat}</svg>`;
  const cardIcon = id => ({exploding:'spark',defuse:'defuse',attack:'attack',targeted:'attack',skip:'skip',nope:'nope',future:'eye',alter:'eye',shuffle:'shuffle',favor:'users'}[id] || 'cat');
  const categoryText = c => c.id === 'exploding' ? 'Danger' : c.id === 'defuse' ? 'Safety' : c.optional || c.category==='expansion' ? 'Expansion' : c.category === 'cat' ? 'Cat combo' : 'Action';
  const shortRule = c => c.rules || '';
  function cardHTML(id) {
    const c = byId[id] || fallback[0];
    if(id==='back') return `<div class="card-back"><img src="assets/cards/back.png" alt="Original patterned card back" onload="this.parentElement.classList.add('has-art')" onerror="this.remove()"><strong>EXPLODING<br>KITTENS</strong><svg class="back-cat" viewBox="0 0 40 40" aria-hidden="true"><path d="M7 29V9l10 7h6l10-7v20c-7 8-19 8-26 0Z"/><path d="m12 23 5 2m11-2-5 2m-5 4 2 2 2-2" stroke="#162a26" stroke-width="2.4" stroke-linecap="round" fill="none"/></svg><small>STAY CURIOUS. STAY ALIVE.</small></div>`;
    return `<div class="game-card" style="--card-color:${esc(c.color || '#c7b981')}"><div class="card-title"><span>${esc(c.name.toUpperCase())}</span>${icon(cardIcon(id))}</div><div class="card-art"><img src="assets/cards/${esc(id)}.png" alt="${esc(c.name)} illustration" onerror="this.classList.add('broken')"></div><div class="card-ability">${esc(c.shortLabel || categoryText(c))}</div><p class="card-rules">${esc(shortRule(c))}</p><div class="card-bottom"><span>${esc(categoryText(c))}</span><span class="card-brand">${c.count?`${c.count}×`:'EK.'}</span></div></div>`;
  }
  function avatar(person, cls='') { return `<span class="avatar ${cls}" style="--avatar:${esc(person.color || '#9de1c1')}">${esc(person.letter || person.name.slice(0,1).toUpperCase())}</span>`; }
  const app = $('#app');
  const modal = $('#modal');
  function toast(message) { const el=$('#toast'); el.textContent=message; el.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove('show'),3600); }
  function openModal(html) { clearMomentTimer(); lastFocus=document.activeElement; $('#modal-content').innerHTML=html; if(!modal.open) modal.showModal(); $('#modal-content .modal-close')?.focus(); }
  function closeModal() { clearMomentTimer(); if(modal.open) modal.close(); currentDetail=null; lastFocus?.focus?.(); }
  function modalShell(title,eyebrow,body,footer='') { return `<div class="modal-inner"><div class="modal-header"><div><p class="eyebrow">${eyebrow}</p><h2>${title}</h2></div><button class="modal-close" data-action="close-modal" aria-label="Close dialog">×</button></div>${body}${footer?`<div class="modal-footer">${footer}</div>`:''}</div>`; }
  function renderActivity() { return `<div class="activity-date">TONIGHT'S LITTLE DISASTERS</div>${activities.slice(-5).map(a=>`<div class="activity-item ${a.current?'is-current':''}"><span class="activity-icon">${icon(a.icon)}</span><div class="activity-copy"><strong>${esc(a.name)}</strong> ${a.text}<time>${esc(a.time)}</time></div></div>`).join('')}`; }
  function chatHTML(c) { return `<div class="chat-message">${avatar(c)}<p><strong>${esc(c.name)}</strong><small>${esc(c.time)}</small><br>${esc(c.text)}</p></div>`; }
  function renderTable() {
    const selectionText = selected.length===2 ? 'A matching pair. Someone’s about to lose a card.' : selected.length ? (byId[hand[selected[0]]]?.rules || '') : 'Play a card or draw to end your turn.';
    app.innerHTML = `<section class="table-page"><div class="room-strip"><div class="room-strip-left"><div><h1>${esc(playerName)}'s table<span style="color:var(--coral)">.</span></h1><div class="room-meta"><span>ROOM XK–729</span><span>4 PLAYERS</span><span>CLASSIC DECK</span></div></div></div><div class="room-strip-right"><span class="connection">Local preview</span><button class="button ghost small-button moments-button" data-action="moments">${icon('spark')}<span class="moments-desktop">Preview moments</span><span class="moments-mobile">Moments</span></button><button class="button ghost small-button sidebar-mobile-button" data-action="activity" aria-label="Activity and chat">${icon('chat')}</button><a class="button secondary small-button" href="#room" aria-label="Invite friends" title="Invite friends">${icon('invite')}<span class="invite-label">Invite friends</span></a></div></div><div class="game-layout"><div class="table-main"><div class="table-surface"><div class="opponents">${opponents.map((p,i)=>`<div class="opponent">${avatar(p)}<div><div class="opponent-name">${esc(p.name)} ${i===0?'<small>HOST’S ALLY?</small>':''}</div><div class="opponent-count">${icon('cards')} ${p.cards} cards</div></div><div class="mini-hand" aria-hidden="true">${Array.from({length:Math.min(p.cards,6)},(_,j)=>`<i style="--rotate:${(j-2)*6}deg"></i>`).join('')}</div></div>`).join('')}</div><div class="table-center"><span class="versus-mark" aria-hidden="true">×</span><div class="pile draw-pile"><button class="deck-button" data-action="draw" aria-label="Draw a card, ${drawCount} cards remaining" ${turnBusy?'disabled':''}>${cardHTML('back')}</button><div class="pile-label">DRAW PILE <strong>${drawCount}</strong></div></div><div class="pile discard-pile"><button style="padding:0;background:transparent" data-card="${discard}" aria-label="Inspect discarded ${esc(byId[discard].name)}">${cardHTML(discard)}</button><div class="pile-label">DISCARD PILE</div></div></div><div class="table-label">${icon('lock')} A PRIVATE LITTLE CHAOS</div><div class="turn-label">TURN <strong>08</strong></div></div><div class="turn-panel"><div class="your-identity">${avatar({name:playerName,color:'#9de1c1'})}<div><div class="your-name">${esc(playerName)} <span>YOU</span></div><div class="your-count">${hand.length} cards in hand</div></div></div><div class="turn-prompt"><h2>${turnBusy?'Saru’s turn':selected.length ? selected.length===2?'Two of a kind':esc(byId[hand[selected[0]]].name) : 'Your turn'}</h2><p>${turnBusy?'A quick opponent turn in this preview.':esc(selectionText)}</p></div><div class="turn-actions">${selected.length ? `<button class="button ghost" data-action="clear-selection">Cancel</button><button class="button light" data-action="play" ${turnBusy?'disabled':''}>${selected.length===2?'Play pair':'Play card'}</button>` : ''}<button class="button draw-button" data-action="draw" ${turnBusy?'disabled':''}>${icon('cards')}Draw a card</button></div></div><div class="hand-wrap"><div class="hand-label">YOUR HAND <span>· ONLY YOU CAN SEE THIS</span></div><div class="hand">${hand.map((id,i)=>`<button class="hand-card ${selected.includes(i)?'selected':''}" style="--rotation:${(i-(hand.length-1)/2)*1.2}deg;--offset:${Math.abs(i-(hand.length-1)/2)*2}px" data-hand="${i}" aria-label="${esc(byId[id].name)}. ${esc(shortRule(byId[id]))}" aria-pressed="${selected.includes(i)}" ${turnBusy?'disabled':''}>${cardHTML(id)}${selected.includes(i)?'<span class="card-selection-dot" aria-hidden="true">✓</span>':''}</button>`).join('')}</div></div><div class="hand-help"><span>${icon('click')} Select a card to play · Double-click to inspect</span><span>${icon('cat')} Two matching cats = one stolen card</span><a href="#cards">Explore the deck</a></div></div><aside class="game-sidebar" aria-label="Activity and chat"><div class="sidebar-tabs"><button class="active" data-action="activity-tab">Activity</button><button data-action="chat-tab">Chat <span class="notification">${chats.length}</span></button></div><div class="activity-body">${renderActivity()}</div><div class="chat-preview">${chatHTML(chats[chats.length-1])}<form class="chat-input" data-chat-form><input aria-label="Message to table in local preview" maxlength="180" placeholder="Say something suspicious…"><button aria-label="Send preview message">${icon('send')}</button></form></div><p class="sidebar-footnote">Interactive design. Cards and players are simulated.</p></aside></div></section>`;
  }
  function renderLobby() {
    app.innerHTML=`<section class="lobby-page"><div class="lobby-hero"><div class="lobby-copy"><p class="eyebrow">A VERY GOOD NIGHT TO NOT EXPLODE</p><h1 class="display">Good friends.<br>Bad decisions.<br><em>Explosive cats.</em></h1><p>Get your people around the table. Keep your cards close. Try to make it to the next turn.</p><div class="lobby-actions"><a class="button" href="#room">Create a private room</a><button class="button secondary" data-action="join">Join a room</button></div><p class="lobby-micro">2–5 friends · One link · A healthy amount of betrayal</p></div><div class="lobby-art" aria-label="Exploding Kitten and Defuse card designs"><span class="hero-spark" aria-hidden="true">✳</span><div class="hero-card one">${cardHTML('exploding')}</div><div class="hero-card two">${cardHTML('defuse')}</div><div class="hero-label">Small cats.<br>Big consequences.</div></div></div><div class="lobby-features"><div class="lobby-feature"><span class="feature-icon">${icon('invite')}</span><div><h2>Your room. Your people.</h2><p>A private invitation flow for the friends you actually want to betray.</p></div></div><div class="lobby-feature"><span class="feature-icon">${icon('cards')}</span><div><h2>Every card has character.</h2><p>A complete classic deck, with fresh illustrations and quick, readable actions.</p></div></div><div class="lobby-feature"><span class="feature-icon">${icon('spark')}</span><div><h2>Simple to join. Hard to trust.</h2><p>Made for browsers, from your big screen to the phone in your hand.</p></div></div></div><div class="lobby-foot"><span>INTERACTIVE DESIGN PREVIEW · Multiplayer connections come next.</span><a href="#cards">Meet the complete card collection</a></div></section>`;
  }
  function renderRoom() {
    app.innerHTML=`<section class="screen waiting-screen"><header class="screen-header waiting-header"><div><p class="eyebrow">YOUR NEXT QUESTIONABLE DECISION</p><h1 class="display">The gang’s almost here.</h1><p>Set the table, invite your friends, and let the chaos begin.</p></div><a href="#lobby" class="button ghost small-button">Back to lobby</a></header><div class="waiting-layout"><div class="room-players-panel"><div class="panel-heading"><h2>Tonight’s suspects</h2><span>4 / 5 seats</span></div><div class="room-player">${avatar({name:playerName,color:'#9de1c1'})}<div class="room-player-name"><strong>${esc(playerName)} <span class="host-tag">HOST</span></strong><small>Your seat at the table</small></div><span class="ready-tag">${roomReady?'READY':'NOT READY'}</span></div>${opponents.map(p=>`<div class="room-player">${avatar(p)}<div class="room-player-name"><strong>${esc(p.name)}</strong><small>Sample player</small></div><span class="ready-tag">READY</span></div>`).join('')}<div class="room-player empty"><span class="avatar">+</span><div class="room-player-name"><strong>One more troublemaker?</strong><small>Open invitation seat</small></div><button data-action="copy-invite">Copy preview link</button></div><div class="room-controls"><button class="button" data-action="start-demo" ${roomReady?'':'disabled'}>Start the table preview</button><button class="button secondary" data-action="toggle-ready">${roomReady?'I’m not ready':'I’m ready'}</button></div></div><aside class="room-settings-panel"><h2>Make it your game</h2><div class="settings-field"><label class="field-label" for="player-name">Your display name</label><input class="text-input" id="player-name" maxlength="20" value="${esc(playerName)}" autocomplete="nickname"></div><div class="settings-field"><label class="field-label" for="deck-select">The deck</label><select id="deck-select" class="text-input settings-select"><option>Classic · 56 cards</option><option>Classic + expansion designs</option></select></div><div class="settings-row"><div>Private room<small>Only people with the invitation</small></div>${icon('lock')}</div><div class="settings-row"><div>Sound effects<small>Subtle cues for dramatic moments</small></div><button class="toggle ${soundOn?'on':''}" data-action="sound" role="switch" aria-checked="${soundOn}" aria-label="Sound effects"><span></span></button></div><div class="invite-box"><label class="field-label">Preview room code</label><div class="invite-code"><strong>XK–729</strong><button data-action="copy-invite" aria-label="Copy room preview link" title="Copy room preview link">${icon('copy')}</button></div><p style="margin-top:12px;margin-bottom:0">This preview link opens the design. Live invitations will connect players when multiplayer is built.</p></div></aside></div><p class="waiting-note">A sample room for reviewing the invitation flow. No messages are sent to these players.</p></section>`;
  }
  function filteredCards() { return catalogue.filter(c=>c.id!=='back' || galleryFilter==='all').filter(c=>galleryFilter==='all' || galleryFilter==='action' && !c.optional && c.category!=='cat' && c.id!=='back' || galleryFilter==='cat' && c.category==='cat' && !c.optional || galleryFilter==='expansion' && (c.optional || c.category==='expansion')); }
  function renderCollection() {
    const items=filteredCards();
    app.innerHTML=`<section class="screen collection-screen"><header class="screen-header"><div><p class="eyebrow">SMALL CARDS. BIG PERSONALITIES.</p><h1 class="display">Meet your survival kit.</h1><p>Every friend, foe, and suspicious little cat in the deck.<br>Pick a card to get a closer look.</p></div><div class="collection-stats"><div><strong>56</strong><span>cards in the classic deck</span></div><div><strong>13</strong><span>original card fronts</span></div><div><strong>+3</strong><span>expansion designs</span></div></div></header><div class="collection-toolbar"><div class="filters" role="group" aria-label="Filter card collection">${[['all','The whole deck'],['action','Action cards'],['cat','Cat cards'],['expansion','Expansions']].map(([id,label])=>`<button class="filter ${galleryFilter===id?'active':''}" data-filter="${id}" aria-pressed="${galleryFilter===id}">${label}</button>`).join('')}</div><div class="collection-download-group"><p>${items.length} designs · Click to inspect</p><a class="button secondary small-button" href="downloads/Exploding-Kittens-Card-Catalogue.pdf" download>Card catalogue PDF</a></div></div><div class="card-grid">${items.map(c=>`<button class="catalogue-card" data-card="${esc(c.id)}" aria-label="Inspect ${esc(c.name)}">${cardHTML(c.id)}<div class="catalogue-caption"><strong>${esc(c.name)}</strong><span class="${c.optional?'expansion-tag':''}">${c.id==='back'?'Shared back':c.optional?'Expansion':`${c.count} in deck`}</span></div></button>`).join('')}</div><div class="collection-note"><strong>One coherent deck.</strong> Each card has its own illustration, a clear ability, and a distinct color and symbol. The three expansion designs are optional additions; they are not included in the classic 56-card count.</div><div class="collection-footer"><span>ORIGINAL ARTWORK · BROWSER-FIRST CARD DESIGN</span><strong>Built for quick glances, little screens, and big betrayals.</strong></div></section>`;
  }
  function render() {
    const route=location.hash.slice(1).split('?')[0] || 'table';
    activeView=['table','lobby','room','cards'].includes(route)?route:'table';
    $$('[data-nav]').forEach(a=>a.classList.toggle('active',a.dataset.nav===(activeView==='room'?'lobby':activeView)));
    ({table:renderTable,lobby:renderLobby,room:renderRoom,cards:renderCollection}[activeView])();
  }
  function inspectCard(id, fromHand=false) {
    const c=byId[id]; if(!c)return;
    currentDetail=id; detailFromHand=fromHand;
    const position=catalogue.findIndex(x=>x.id===id);
    const body=`<div class="detail-layout">${cardHTML(id)}<div class="detail-info" style="--card-color:${esc(c.color)}"><p class="detail-tag">${id==='back'?'SHARED CARD BACK':esc(categoryText(c))}</p><h3>${esc(c.name)}</h3><p>${esc(c.rules)}</p>${c.flavor?`<blockquote>${esc(c.flavor)}</blockquote>`:''}<div class="detail-meta"><span>${c.optional?'Optional expansion':id==='back'?'Every card. Same mystery.':`${c.count} copies in classic deck`}</span><span>${id==='back'?'01 back':`${String(Math.max(0,position)+1).padStart(2,'0')} / 17`}</span></div><div class="detail-download"><a class="button light small-button" href="assets/finished-cards/${esc(id)}.png" download="${esc(id)}.png">Download card PNG</a></div>${fromHand?`<div class="detail-actions"><button class="button light" data-action="select-inspected" data-id="${esc(id)}">Select this card</button><button class="button ghost" data-action="close-modal">Close</button></div>`:''}</div></div><div class="detail-nav"><button data-action="previous-card">Previous card</button><span>Use left / right keys to browse</span><button data-action="next-card">Next card</button></div>`;
    openModal(modalShell('A closer look','THE CARD COLLECTION',body));
  }
  function record(name,text,iconName='cards') {activities.forEach(a=>a.current=false);activities.push({name,text,icon:iconName,time:'Just now',current:true});}
  function selectHand(i) {
    if(turnBusy)return;
    const id=hand[i]; if(!id)return;
    if(selected.includes(i)) selected=selected.filter(x=>x!==i);
    else if(selected.length===1 && byId[id].category==='cat' && hand[selected[0]]===id) selected.push(i);
    else selected=[i];
    renderTable();
  }
  function finishTurn(actionText, turns = 1) {
    selected=[];turnBusy=true;record(playerName,actionText);renderTable();
    clearTimeout(turnTimer);turnTimer=setTimeout(()=>{turnBusy=false;record('Saru',turns===2?'completed two sample turns. Your turn again.':'drew a card in the preview. Your turn again.');opponents[0].cards+=turns;if(activeView==='table')renderTable();},1600);
  }
  function removeSelected() { const ids=selected.map(i=>hand[i]); selected.slice().sort((a,b)=>b-a).forEach(i=>hand.splice(i,1)); selected=[]; if(ids.length)discard=ids[0]; return ids; }
  function draw() {
    if(turnBusy)return;
    const additions=['favor','potato','skip','melon','nope','future'];
    const added=additions[(24-drawCount)%additions.length];
    if(drawCount<=0){toast('The preview deck is empty. Reset it in Settings.');return;}
    hand.push(added); drawCount--;
    toast(`You drew ${byId[added].name}. Your turn ends.`);
    finishTurn(`drew a card. The next player is up.`);
  }
  function targetModal(mode) {
    const title=mode==='attack'?'Pick your next victim.':mode==='pair'?'Two cats. One stolen card.':'A little favor, please.';
    const description=mode==='attack'?'Choose an opponent for this interface preview. The classic Attack passes to the next player; Targeted Attack chooses any player.':mode==='pair'?'Choose a player to take one random card from their hand.':'Choose a player. They decide which card to give you.';
    openModal(modalShell(title,'CHOOSE A PLAYER',`<p class="modal-description">${description}</p><div class="target-list">${opponents.map((p,i)=>`<button class="target-player" data-target="${i}" data-mode="${mode}">${avatar(p)}<strong>${esc(p.name)}</strong><span>${p.cards} cards</span></button>`).join('')}</div><p class="preview-note">This is a local interaction preview with sample players.</p>`));
  }
  function playSelected() {
    if(!selected.length || turnBusy)return;
    const id=hand[selected[0]];
    if(selected.length===2){targetModal('pair');return;}
    if(id==='defuse'){toast('Keep your Defuse. It activates when you draw an Exploding Kitten.');return;}
    if(id==='nope'){toast('No action is pending. Nope can cancel an action, but it cannot replace drawing.');return;}
    if(byId[id].category==='cat'){toast('Select a second matching Cat Card to play a pair.');return;}
    if(id==='future'){
      removeSelected();record(playerName,'peeked at <b>the future</b>.','eye');renderTable();
      openModal(modalShell('A glimpse of the future.','ONLY YOU CAN SEE THESE',`<p class="modal-description">The next three cards, in draw order. Looking does not end your turn.</p><div class="future-cards">${['favor','exploding','potato'].map((x,i)=>`<div class="future-card"><p>${i===0?'Next draw':i===1?'Second':'Third'}</p>${cardHTML(x)}</div>`).join('')}</div>`,`<button class="button light" data-action="close-modal">Back to my turn</button>`));return;
    }
    if(id==='attack'){removeSelected();toast('Attack played. Saru, the next player, takes two turns.');finishTurn('played <b>Attack</b>. Saru takes the next two turns.',2);return;}
    if(id==='favor'){targetModal('favor');return;}
    if(id==='skip'){removeSelected();toast('Skip played. Your turn ends without drawing.');finishTurn('played <b>Skip</b>. No draw needed.');return;}
    if(id==='shuffle'){removeSelected();record(playerName,'shuffled the draw pile.','shuffle');renderTable();toast('Draw pile shuffled in the preview. Your turn continues.');return;}
    removeSelected();record(playerName,`played <b>${esc(byId[id].name)}</b>.`);renderTable();
  }
  function completeTarget(i,mode) {
    const target=opponents[i];if(!target)return;
    removeSelected();closeModal();
    if(mode==='attack'){toast('Attack played. Saru, the next player, takes two turns.');finishTurn('played <b>Attack</b>. Saru takes the next two turns.');return;}
    target.cards=Math.max(0,target.cards-1);hand.push(mode==='pair'?'shuffle':'potato');
    record(playerName,mode==='pair'?`stole a random card from <b>${esc(target.name)}</b>.`:`received a card from <b>${esc(target.name)}</b>.`);
    renderTable();toast(mode==='pair'?`You stole a Shuffle from ${target.name}. Your turn continues.`:`${target.name} gave you a Hairy Potato Cat. Your turn continues.`);
  }

  function showMoments() {
    const items=[['moment-explosion','spark','A very bad draw','Exploding Kitten, Defuse, and secret reinsertion.'],['moment-nope','nope','Not so fast','An action is pending. Play Nope or let it happen.'],['moment-victory','star','Last cat standing','A victory screen and the rematch flow.']];
    openModal(modalShell('Every dramatic little moment.','INTERFACE SCENARIOS',`<p class="modal-description">Jump into a sample state to explore how the full game will feel.</p><div class="moment-options">${items.map(([action,id,title,description])=>`<button class="moment-option" data-action="${action}"><span class="moment-option-icon">${icon(id)}</span><span><strong>${title}</strong><small>${description}</small></span><span class="moment-preview-label">PREVIEW</span></button>`).join('')}</div><p class="preview-note">These local scenarios do not change your sample hand or connect to other players.</p>`));
  }
  function showExplosionMoment() {
    openModal(modalShell('Well. That escalated.','EXPLODING KITTEN · PREVIEW',`<div class="moment-scene explosion-scene"><div class="moment-card">${cardHTML('exploding')}</div><div class="moment-copy"><span class="comic-stamp danger-stamp">YOU DREW A KITTEN!</span><h3>Time to use that Defuse.</h3><p>Without a Defuse, you’re out. Luckily, this sample scenario puts one in your hand.</p><p class="moment-aside">After defusing, choose where the kitten goes back. Nobody else gets to see.</p><button class="button light" data-action="moment-defuse">Play Defuse</button></div></div><p class="preview-note">Sample explosion state. Your actual preview hand stays unchanged.</p>`));
  }
  function showReinsertMoment() {
    const max=drawCount+1;
    openModal(modalShell('A little secret between us.','PRIVATE REINSERTION · PREVIEW',`<div class="reinsert-heading"><span class="moment-option-icon">${icon('lock')}</span><p class="modal-description">The kitten is safe. For now. Put it anywhere in the draw pile without showing the other players.</p></div><form id="reinsert-form"><div class="reinsert-scale"><span>TOP<br><strong>1</strong></span><div class="deck-slots" aria-hidden="true">${Array.from({length:8},()=>'<i></i>').join('')}</div><span>BOTTOM<br><strong>${max}</strong></span></div><label class="field-label" for="reinsert-position">Secret position · 1 is the next card drawn</label><input id="reinsert-position" class="text-input reinsert-input" type="number" min="1" max="${max}" step="1" value="${Math.ceil(max/2)}" required><div class="reinsert-shortcuts"><button type="button" class="button ghost small-button" onclick="document.getElementById('reinsert-position').value=1">Put it on top</button><button type="button" class="button ghost small-button" onclick="document.getElementById('reinsert-position').value=${max}">Put it on the bottom</button></div><p class="preview-note">Only you would see this screen in the multiplayer game. Valid positions: 1–${max}.</p><div class="modal-footer"><button class="button light" type="submit">Return kitten secretly</button></div></form>`));
  }
  function showNopeMoment() {
    openModal(modalShell('Anyone got a Nope?','REACTION WINDOW · PREVIEW',`<div class="pending-action"><div class="pending-avatar">${avatar(opponents[0])}</div><div><strong>Saru played Attack.</strong><p>You would take the next two turns.</p></div><span class="comic-stamp">PENDING</span></div><div class="reaction-timer"><div class="timer-label"><span>Sample reaction window</span><strong id="moment-seconds">8 seconds</strong></div><div class="timer-track"><span id="moment-timer-fill"></span></div></div><div class="moment-scene nope-scene"><div class="moment-card">${cardHTML('nope')}</div><div class="moment-copy"><h3>Object. Loudly.</h3><p>Play Nope to cancel the pending action. Another Nope could cancel yours.</p><p class="moment-aside">Nope never cancels an Exploding Kitten or a Defuse.</p><div class="moment-actions"><button class="button" data-action="moment-play-nope">Play Nope</button><button class="button secondary" data-action="moment-pass">Let it happen</button></div></div></div><p class="preview-note">An eight-second example for reviewing the online reaction design.</p>`));
    let seconds=8;
    momentTimer=setInterval(()=>{seconds--;const label=$('#moment-seconds'),fill=$('#moment-timer-fill');if(!label||!fill){clearMomentTimer();return;}label.textContent=seconds>0?`${seconds} second${seconds===1?'':'s'}`:'Window complete';fill.style.width=`${Math.max(0,seconds)/8*100}%`;if(seconds<=0){clearMomentTimer();resolveNopeMoment(false);}},1000);
  }
  function resolveNopeMoment(cancelled) {
    openModal(modalShell(cancelled?'Absolutely not.':'The Attack stands.',cancelled?'NOPE PLAYED · PREVIEW':'REACTION COMPLETE · PREVIEW',`<div class="reaction-result"><span class="comic-stamp ${cancelled?'danger-stamp':''}">${cancelled?'NOPE!':'TWO TURNS'}</span><h3>${cancelled?'Attack canceled.':'You’re under attack.'}</h3><p>${cancelled?'Saru’s pending Attack is canceled in this scenario. Play returns to the interrupted turn.':'You now owe two turns in this scenario. One Skip would end only one of those turns.'}</p><p class="preview-note">Local scenario only. Your sample table has not changed.</p></div>`,`<button class="button secondary" data-action="moments">Other moments</button><button class="button light" data-action="close-modal">Back to the table</button>`));
  }
  function showVictoryMoment() {
    openModal(modalShell('You lived to gloat.','LAST CAT STANDING · PREVIEW',`<div class="victory-scene"><span class="victory-burst" aria-hidden="true">✳</span><img src="assets/cards/defuse.png" alt="The surviving cat celebrates"><span class="comic-stamp victory-stamp">${esc(playerName.toUpperCase())} WINS!</span><h3>Same friends. One more round?</h3><p>Every other player has exploded. You survived the questionable decisions and the very suspicious cats.</p><div class="victory-result"><span>WINNER</span><strong>${esc(playerName)}</strong><span>Sample result</span></div></div>`,`<button class="button secondary" data-action="close-modal">Back to the table</button><button class="button light" data-action="reset">Preview a rematch</button>`));
  }

  function showRules() {
    openModal(modalShell('Stay in. Don’t explode.','THE VERY SHORT VERSION',`<p class="modal-description">Keep going until you are the last player left.</p><div class="rules-grid"><div class="rule-item"><h3>Play, then draw.</h3><p>On your turn, play zero or more cards. Draw one card to end your turn. You do not discard a card just because you drew.</p></div><div class="rule-item"><h3>Keep a Defuse handy.</h3><p>Draw an Exploding Kitten without a Defuse and you’re out. With a Defuse, secretly return the kitten to the draw pile.</p></div><div class="rule-item"><h3>Some cards end a turn.</h3><p>Skip ends one turn without a draw. Attack ends your turn and passes extra turns to the next player.</p></div><div class="rule-item"><h3>Other cards set you up.</h3><p>See the Future, Shuffle, Favor, and Cat combinations do not end your turn. You still need to draw or play a turn-ending card.</p></div></div><div class="rules-note">Nope cancels an action, including another Nope. It cannot stop an Exploding Kitten, cancel a Defuse, or let you skip drawing.</div>`,`<button class="button light" data-action="close-modal">I’m ready for chaos</button>`));
  }
  function showSettings() {
    openModal(modalShell('Set the mood.','TABLE SETTINGS',`<div class="settings-row"><div>Sound effects<small>A soft tone when you draw or play</small></div><button class="toggle ${soundOn?'on':''}" data-action="sound" role="switch" aria-checked="${soundOn}" aria-label="Sound effects"><span></span></button></div><div class="settings-row"><div>Reduced motion<small>Keep the cards still</small></div><button class="toggle ${document.body.classList.contains('reduced-motion')?'on':''}" data-action="motion" role="switch" aria-checked="${document.body.classList.contains('reduced-motion')}" aria-label="Reduced motion"><span></span></button></div><div class="settings-row"><div>Felt color<small>Your corner of the table</small></div><div class="setting-options"><button class="theme-swatch" style="--swatch:#243a39" data-theme="#243a39" aria-label="Forest felt"></button><button class="theme-swatch" style="--swatch:#29334c" data-theme="#29334c" aria-label="Midnight felt"></button><button class="theme-swatch" style="--swatch:#49343a" data-theme="#49343a" aria-label="Berry felt"></button></div></div><p class="preview-note">This design preview runs locally in your browser. Resetting restores the sample hand and activity.</p>`,`<button class="button secondary" data-action="reset">Reset preview</button><button class="button light" data-action="close-modal">Done</button>`));
  }
  async function copyInvite() {
    const url=new URL(location.href);url.hash='room';
    try{await navigator.clipboard.writeText(url.href);toast('Preview link copied. It opens this sample room.');}catch{openModal(modalShell('Your preview link.','COPY AND SHARE THE DESIGN',`<p class="modal-description">This opens the design preview, not a live multiplayer room.</p><input class="text-input" style="margin-top:20px" value="${esc(url.href)}" readonly aria-label="Preview invitation link" onclick="this.select()">`,`<button class="button light" data-action="close-modal">Done</button>`));}
  }
  function showActivity(showChat=false) {
    openModal(modalShell(showChat?'Suspicious conversation.':'Around the table.',showChat?'LOCAL CHAT PREVIEW':'GAME ACTIVITY',showChat?`<div class="chat-full">${chats.map(chatHTML).join('')}</div><form class="chat-input" data-chat-form><input aria-label="Message to table in local preview" maxlength="180" placeholder="Say something suspicious…"><button aria-label="Send preview message">${icon('send')}</button></form><p class="preview-note">Messages stay in this browser preview.</p>`:`<div class="activity-body" style="padding:4px 0">${renderActivity()}</div><button class="button secondary" data-action="chat-tab">Open chat preview</button>`));
  }
  function sound() { if(!soundOn)return;try{const AudioContext=window.AudioContext||window.webkitAudioContext;const ctx=new AudioContext();const osc=ctx.createOscillator(),gain=ctx.createGain();osc.connect(gain);gain.connect(ctx.destination);osc.frequency.value=470;gain.gain.setValueAtTime(.035,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.13);osc.start();osc.stop(ctx.currentTime+.13);osc.onended=()=>ctx.close();}catch{}}
  document.addEventListener('click',e=>{
    const handEl=e.target.closest('[data-hand]');if(handEl){selectHand(Number(handEl.dataset.hand));return;}
    const card=e.target.closest('[data-card]');if(card){inspectCard(card.dataset.card);return;}
    const filter=e.target.closest('[data-filter]');if(filter){galleryFilter=filter.dataset.filter;renderCollection();return;}
    const target=e.target.closest('[data-target]');if(target){completeTarget(Number(target.dataset.target),target.dataset.mode);sound();return;}
    const theme=e.target.closest('[data-theme]');if(theme){document.documentElement.style.setProperty('--felt',theme.dataset.theme);$$('.theme-swatch').forEach(b=>b.classList.toggle('active',b===theme));toast('Felt color changed.');return;}
    const btn=e.target.closest('[data-action]');if(!btn)return;
    const action=btn.dataset.action;
    if(action==='close-modal'){closeModal();return;}
    if(action==='draw'){draw();sound();}
    else if(action==='play'){playSelected();sound();}
    else if(action==='clear-selection'){selected=[];renderTable();}
    else if(action==='moments')showMoments();
    else if(action==='moment-explosion')showExplosionMoment();
    else if(action==='moment-defuse')showReinsertMoment();
    else if(action==='moment-nope')showNopeMoment();
    else if(action==='moment-play-nope')resolveNopeMoment(true);
    else if(action==='moment-pass')resolveNopeMoment(false);
    else if(action==='moment-victory')showVictoryMoment();
    else if(action==='rules')showRules();
    else if(action==='settings')showSettings();
    else if(action==='copy-invite')copyInvite();
    else if(action==='toggle-ready'){roomReady=!roomReady;renderRoom();}
    else if(action==='start-demo'){location.hash='table';toast('The sample table is ready. Try selecting a card.');}
    else if(action==='sound'){soundOn=!soundOn;$$('[data-action="sound"]').forEach(b=>{b.classList.toggle('on',soundOn);b.setAttribute('aria-checked',String(soundOn));});sound();}
    else if(action==='motion'){document.body.classList.toggle('reduced-motion');btn.classList.toggle('on');btn.setAttribute('aria-checked',String(document.body.classList.contains('reduced-motion')));}
    else if(action==='reset'){clearTimeout(turnTimer);hand=['defuse','skip','future','attack','nope','taco','taco'];selected=[];discard='shuffle';drawCount=24;turnBusy=false;opponents[0].cards=6;opponents[1].cards=5;opponents[2].cards=7;activities=activities.slice(0,4);record('Your turn','Make it a good one.','spark');closeModal();render();toast('Preview reset. Fresh cards, same suspicious friends.');}
    else if(action==='select-inspected'){const index=hand.indexOf(btn.dataset.id);closeModal();if(index!==-1)selectHand(index);}
    else if(action==='next-card'||action==='previous-card'){const i=catalogue.findIndex(c=>c.id===currentDetail);inspectCard(catalogue[(i+(action==='next-card'?1:-1)+catalogue.length)%catalogue.length].id,detailFromHand);}
    else if(action==='activity'||action==='activity-tab')showActivity();
    else if(action==='chat-tab')showActivity(true);
    else if(action==='join')openModal(modalShell('Pull up a seat.','JOIN A PRIVATE ROOM',`<p class="modal-description">Enter a room code to explore the invitation flow.</p><form id="join-form" style="margin-top:20px"><label class="field-label" for="room-code">Preview room code</label><input id="room-code" class="text-input" placeholder="XK–729" maxlength="12" autocomplete="off" required><p class="preview-note">Any code opens the sample room in this design preview.</p><div class="modal-footer"><button type="submit" class="button light">Join preview room</button></div></form>`));
  });
  document.addEventListener('dblclick',e=>{const card=e.target.closest('[data-hand]');if(card){inspectCard(hand[Number(card.dataset.hand)],true);}});
  document.addEventListener('change',e=>{if(e.target.id==='player-name'){const value=e.target.value.trim().slice(0,20);playerName=value||'Mammu';renderRoom();}if(e.target.id==='deck-select'){toast('Deck choice recorded for the design preview.');}});
  document.addEventListener('submit',e=>{
    if(e.target.id==='reinsert-form'){e.preventDefault();const position=Number($('#reinsert-position').value);if(!Number.isInteger(position)||position<1||position>drawCount+1)return;closeModal();toast(`Preview: kitten secretly returned to position ${position} of ${drawCount+1}.`);return;}
    if(e.target.id==='join-form'){e.preventDefault();closeModal();location.hash='room';toast('Welcome to the sample room.');return;}
    if(e.target.matches('[data-chat-form]')){e.preventDefault();const input=e.target.querySelector('input'),text=input.value.trim().slice(0,180);if(!text)return;chats.push({name:playerName,letter:playerName.slice(0,1),color:'#9de1c1',text,time:'now'});input.value='';if(modal.open)showActivity(true);else if(activeView==='table')renderTable();toast('Message added to your local chat preview.');}
  });
  modal.addEventListener('click',e=>{if(e.target===modal){const rect=modal.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)closeModal();}});
  modal.addEventListener('close',()=>{clearMomentTimer();currentDetail=null;});
  document.addEventListener('keydown',e=>{
    if(!modal.open||!currentDetail||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();const i=catalogue.findIndex(c=>c.id===currentDetail);inspectCard(catalogue[(i+(e.key==='ArrowRight'?1:-1)+catalogue.length)%catalogue.length].id,detailFromHand);
  });
  window.addEventListener('hashchange',()=>{closeModal();render();window.scrollTo({top:0,behavior:'instant'});});
  render();
})();
