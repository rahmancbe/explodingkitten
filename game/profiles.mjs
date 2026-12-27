import {GameError,placementPoints} from './engine.mjs';
const encoder=new TextEncoder(),COOKIE='ek_profile',TTL=30*86400000;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','x-content-type-options':'nosniff'};
const json=(data,status=200,cookie)=>new Response(JSON.stringify(data),{status,headers:{...headers,...(cookie?{'set-cookie':cookie}:{})}});
const fail=(message,status=400)=>{throw new GameError(message,status);};
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export const digest=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const random=()=>crypto.randomUUID().replaceAll('-','');
export function suggestedUsername(name){const slug=name.normalize('NFKD').replace(/[^a-zA-Z0-9]/g,'').toLowerCase().slice(0,16);return slug.length>=3?slug:(slug?slug+'cat':'player');}
// Immutable production account ID. Display names and usernames confer no privileges.
export const isOwner=id=>id==='7ba0207b-6b00-40d0-a32d-5c7883f6b377';
const publicProfile=p=>({id:p.id,...(p.comic_avatar!=null?{comicAvatar:p.comic_avatar}:{}),...(isOwner(p.id)?{admin:true}:{}),username:p.username,name:p.name,avatarId:p.avatar_id??p.avatarId,photoKey:p.photo_key??null});
// Idempotent backfill: shuffle existing profiles once, then preserve their assignments.
// Reserved for the original four account IDs, even if a name is reused.
const comics=['c88dbbb3-60f0-4215-9942-9821e6d2b667','f7044034-67b9-4cf9-8f6f-e0c96fe12ecd','2f0c1210-4983-437f-a54e-bc4adaacaf97','7ba0207b-6b00-40d0-a32d-5c7883f6b377'];
const unassigned='comic_avatar IS NULL AND id IN (?,?,?,?)';
export async function ensureAvatars(db){
 const pending=await db.prepare('SELECT id FROM player_accounts WHERE avatar_id IS NULL OR ('+unassigned+') LIMIT 1').bind(...comics).first();
 if(!pending)return;
 if(comics.includes(pending.id)){
  // Mark the assignment once so future portrait choices survive every sign-in.
  await db.prepare('UPDATE player_accounts SET comic_avatar=CASE id WHEN ? THEN 20 WHEN ? THEN 21 WHEN ? THEN 22 WHEN ? THEN 23 END,avatar_id=CASE id WHEN ? THEN 20 WHEN ? THEN 21 WHEN ? THEN 22 WHEN ? THEN 23 END WHERE '+unassigned).bind(...comics,...comics,...comics).run();
 }
 await db.prepare(`WITH shuffled AS (SELECT id,(ROW_NUMBER() OVER (ORDER BY random())-1)%20 AS avatar FROM player_accounts WHERE avatar_id IS NULL) UPDATE player_accounts SET avatar_id=(SELECT avatar FROM shuffled WHERE shuffled.id=player_accounts.id) WHERE avatar_id IS NULL`).run();}
export async function roomAvatars(db,r){const ids=r.players.filter(p=>p.accountId).map(p=>p.accountId);if(!ids.length)return;const rows=await db.prepare('SELECT id,avatar_id,photo_key FROM player_accounts WHERE id IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).all();for(const p of r.players){const a=rows.results.find(a=>a.id===p.accountId);if(a){p.avatarId=a.avatar_id;Object.defineProperty(p,'photoKey',{value:a.photo_key,configurable:true,enumerable:false});}}}
function cookieValue(request){const value=request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);return /^[a-f0-9]{64}$/.test(value||'')?value:null;}
function sessionCookie(request,token,remember=true){return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict${new URL(request.url).protocol==='https:'?'; Secure':''}${token?(remember?`; Max-Age=${TTL/1000}`:''):'; Max-Age=0'}`;}
export async function getProfile(request,db,now=Date.now()){
 await ensureAvatars(db);const token=cookieValue(request);if(!token)return null;
 const account=await db.prepare('SELECT a.id,a.username,a.name,a.avatar_id,a.comic_avatar,a.photo_key FROM player_accounts a JOIN player_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires>?').bind(await digest(token),now).first();return account?publicProfile(account):null;
}
export async function pinHash(pin,salt){const key=await crypto.subtle.importKey('raw',encoder.encode(pin),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:100000,hash:'SHA-256'},key,256));}
function equal(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
async function limit(db,key,max,window,now){const r=await db.prepare('INSERT INTO request_limits (key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count').bind(key,now+window,now,now).first();if(r.count>max)fail('Too many attempts. Please wait before trying again.',429);}
async function session(request,db,account,remember,now){const token=random()+random();await db.prepare('INSERT INTO player_sessions(token_hash,account_id,expires) VALUES (?,?,?)').bind(await digest(token),account.id,now+(remember?TTL:86400000)).run();return json({profile:publicProfile(account)},200,sessionCookie(request,token,remember));}
export async function handleProfile(request,env){try{
 const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB,now=Date.now();
 if(request.method==='GET'){
  const me=await getProfile(request,db,now),params=new URL(request.url).searchParams;
  if(params.has('photo')){
   if(!me)fail('Sign in first.',401);
   const key=params.get('photo');
   if(!/^[a-f0-9]{32}$/.test(key))fail('Invalid photo.',400);
   const row=await db.prepare('SELECT photo FROM player_accounts WHERE photo_key=?').bind(key).first();
   if(!row?.photo)fail('Photo unavailable.',404);
   return new Response(Uint8Array.from(atob(row.photo),c=>c.charCodeAt(0)),{headers:{'content-type':'image/jpeg','cache-control':'private, max-age=300','x-content-type-options':'nosniff','cross-origin-resource-policy':'same-origin'}});
  }
  if(params.has('history')){
   if(!me)fail('Sign in first.',401);
   const record=await db.prepare('SELECT count(*) games,coalesce(sum(won),0) wins,coalesce(sum(points),0) points FROM game_results WHERE account_id=?').bind(me.id).first();
   const games=await db.prepare('SELECT mode,recipe,round,won,points,place,player_count,finished FROM game_results WHERE account_id=? ORDER BY finished DESC,room_code,round DESC LIMIT 50').bind(me.id).all();
   const stats=await db.prepare(`WITH runs AS (
     SELECT won,place,SUM(1-won) OVER (ORDER BY finished DESC,room_code,round DESC ROWS UNBOUNDED PRECEDING) AS losses
     FROM game_results WHERE account_id=?
    ), lengths AS (SELECT losses,SUM(won) AS n FROM runs GROUP BY losses)
    SELECT COALESCE(MAX(CASE WHEN losses=0 THEN n END),0) AS streak,COALESCE(MAX(n),0) AS best,
    (SELECT ROUND(AVG(place),2) FROM runs) AS average,(SELECT COUNT(place) FROM runs) AS placed FROM lengths`).bind(me.id).first();
   return json({record,stats,games:games.results});
  }
  return json({profile:me});
 }
 if(request.method!=='POST')fail('Method not allowed.',405);
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin||request.headers.get('sec-fetch-site')==='cross-site')fail('Cross-site requests are not allowed.',403);
 if(!request.headers.get('content-type')?.includes('application/json'))fail('Send JSON.',415);
 const raw=await request.text();if(raw.length>66000)fail('Request is too large.',413);let a;try{a=JSON.parse(raw);}catch{fail('Invalid JSON.');}if(!a||typeof a!=='object'||Array.isArray(a))fail('Invalid request.');
 if(a.type==='logout'){const token=cookieValue(request);if(token)await db.prepare('DELETE FROM player_sessions WHERE token_hash=?').bind(await digest(token)).run();return json({profile:null},200,sessionCookie(request,''));}
 if(a.type==='portrait'||a.type==='pin'){
  const me=await getProfile(request,db,now);if(!me)fail('Sign in first.',401);
  if(a.type==='pin'){
   if(![a.pin,a.next].every(p=>typeof p==='string'&&/^\d{4}$/.test(p)))fail('Enter four digits for each PIN.');
   if(a.pin===a.next)fail('Choose a different PIN.');
   await limit(db,'login:'+await digest(me.username),5,900000,now);
   const row=await db.prepare('SELECT pin_hash,salt FROM player_accounts WHERE id=?').bind(me.id).first();
   if(!equal(await pinHash(a.pin,row.salt),row.pin_hash))fail('Current PIN is incorrect.');
   const salt=random(),hash=await pinHash(a.next,salt);
   const [result]=await db.batch([
    db.prepare('UPDATE player_accounts SET pin_hash=?,salt=? WHERE id=? AND pin_hash=?').bind(hash,salt,me.id,row.pin_hash),
    db.prepare('DELETE FROM player_sessions WHERE account_id=? AND token_hash<>? AND EXISTS(SELECT 1 FROM player_accounts WHERE id=? AND salt=?)').bind(me.id,await digest(cookieValue(request)),me.id,salt)
   ]);
   if(!result.meta.changes)fail('PIN has changed. Sign in again.',409);
  }else{
   await limit(db,'portrait:'+me.id,30,3600000,now);
   const photo=a.photo??null;
   if(!Number.isInteger(a.avatarId)||a.avatarId<0||(a.avatarId>=20&&a.avatarId!==me.comicAvatar))fail('Select an avatar.');
   if(photo!==null){
    if(typeof photo!=='string'||photo.length>65000||!/^\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)||photo.length%4)fail('Choose a smaller photo.');
    const bytes=atob(photo);
    // Canvas exports a 192px baseline JPEG. Reject oversized frames and metadata.
    let pos=2,frame=false;
    while(pos+4<bytes.length&&bytes.charCodeAt(pos)===255){
     const tag=bytes.charCodeAt(pos+1),size=bytes.charCodeAt(pos+2)*256+bytes.charCodeAt(pos+3);
     if(size<2||pos+size+2>bytes.length)break;
     if(tag===218){if(frame&&bytes.endsWith('\xff\xd9'))break;fail('Invalid photo.');}
     if(tag===192){
      if(frame||bytes.slice(pos+5,pos+9)!=='\x00\xc0\x00\xc0')fail('Invalid photo dimensions.');
      frame=true;
     }else if(![224,219,196,221,226].includes(tag))fail('Invalid photo format.');
     pos+=size+2;
    }
    if(!frame||bytes.charCodeAt(pos+1)!==218||!bytes.endsWith('\xff\xd9'))fail('Invalid photo.');
   }
   await db.prepare('UPDATE player_accounts SET avatar_id=?,photo=?,photo_key=? WHERE id=?').bind(a.avatarId,photo,photo?random():null,me.id).run();
  }
  return json({profile:await getProfile(request,db,now)});
 }
 if(!['signup','login'].includes(a.type))fail('Choose sign up or sign in.');
 if(typeof a.pin!=='string'||!/^\d{4}$/.test(a.pin))fail('Enter a four-digit numeric PIN.');
 const ip=await digest(request.headers.get('cf-connecting-ip')||'local');
 await limit(db,`auth-ip:${ip}`,60,3600000,now);
 if(a.type==='signup'){
  const name=typeof a.name==='string'?a.name.trim():'';if(!name||name.length>24)fail('Enter a name with 1–24 characters.');
  const seat=request.headers.get('authorization')?.replace(/^Bearer /,'');if(!/^[a-zA-Z0-9_-]{32,128}$/.test(seat||'')||! /^[a-zA-Z0-9-]{16,80}$/.test(a.requestId||''))fail('Reload and try creating your profile again.');
  const signupKey=await digest(`${seat}:${a.requestId}`),previous=await db.prepare('SELECT * FROM player_accounts WHERE signup_key=?').bind(signupKey).first();
  const current=await getProfile(request,db,now);if(current){if(previous?.id===current.id)return json({profile:publicProfile(current)});fail('You already have a profile. Sign out before creating another.',409);}
  if(previous){if(!equal(await pinHash(a.pin,previous.salt),previous.pin_hash))fail('That signup request has already been used.',409);return session(request,db,previous,a.remember!==false,now);}
  await limit(db,`signup:${ip}`,10,3600000,now);
  const suggested=suggestedUsername(name),requested=typeof a.username==='string'?a.username.trim().toLowerCase():suggested;
  if(!/^[a-z0-9][a-z0-9_]{2,19}$/.test(requested))fail('Username must be 3–20 letters, numbers or underscores, starting with a letter or number.');
  if(await db.prepare('SELECT id FROM player_accounts WHERE username=? OR lower(trim(name))=lower(?)').bind(requested,name).first())fail('Name or username already taken. Sign in to your existing profile or choose a distinct name.',409);
  const id=crypto.randomUUID(),salt=random(),hash=await pinHash(a.pin,salt);
  const chosen=await db.prepare(`WITH RECURSIVE pool(n) AS (SELECT 0 UNION ALL SELECT n+1 FROM pool WHERE n<19) SELECT n FROM pool LEFT JOIN player_accounts a ON a.avatar_id=n GROUP BY n ORDER BY COUNT(a.id),random() LIMIT 1`).first();
  const portrait=Number.isInteger(a.avatarId)&&a.avatarId>=0&&a.avatarId<20?a.avatarId:chosen.n;
  await db.prepare('INSERT OR IGNORE INTO player_accounts(id,username,name,pin_hash,salt,signup_key,created,avatar_id) SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM player_accounts WHERE lower(trim(name))=lower(?))').bind(id,requested,name,hash,salt,signupKey,now,portrait,name).run();
  const saved=await db.prepare('SELECT * FROM player_accounts WHERE signup_key=?').bind(signupKey).first();
  if(!saved)fail('Name or username already taken. Sign in instead.',409);
  if(!equal(await pinHash(a.pin,saved.salt),saved.pin_hash))fail('That signup request has already been used.',409);
  return session(request,db,saved,a.remember!==false,now);
 }
 const username=typeof a.username==='string'?a.username.trim().toLowerCase():'';if(!/^[a-z0-9][a-z0-9_-]{2,30}$/.test(username))fail('Enter your username and four-digit PIN.',401);
 // Account-wide rate limit prevents guessing from multiple IP addresses.
 await limit(db,`login:${await digest(username)}`,5,15*60000,now);
 const account=await db.prepare('SELECT * FROM player_accounts WHERE username=?').bind(username).first();
 const check=await pinHash(a.pin,account?.salt||'unknown-account-dummy-salt');
 if(!account||!equal(check,account.pin_hash))fail('Username or PIN is incorrect.',401);
 return session(request,db,account,a.remember!==false,now);
 }catch(e){if(e instanceof GameError)return json({error:e.message},e.status);console.error('Profile API error',e.message);return json({error:'Could not load your profile. Please try again.'},500);}}

export function resultStatements(db,r,stateJSON,nextVersion,now){
 if(r.phase!=='finished'||!r.ranking||r.ranking.length<2||!r.ranking.every(p=>p.accountId)||new Set(r.ranking.map(p=>p.accountId)).size!==r.ranking.length)return [];
 if(!r.ranking.some(p=>p.playerId===r.winner))return [];
 return r.ranking.map(p=>{
  const won=p.playerId===r.winner?1:0;
  const place=r.scoring==='placement'?r.finalHands.find(h=>h.id===p.playerId)?.place??null:null;
  const points=place?placementPoints(r.ranking.length,place):won*(r.ranking.length-1);
  return db.prepare(`INSERT OR IGNORE INTO game_results(room_code,round,account_id,mode,recipe,won,points,player_count,finished,place)
   SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND version=? AND state=?)`)
   .bind(r.code,r.round,p.accountId,r.mode||'party',r.mode==='recipes'?r.recipe:null,won,points,r.ranking.length,now,place,r.code,nextVersion,stateJSON);
 });
}

// Calendar boundaries in Asia/Kolkata. Monday is the first day of a club week.
export function seasonStarts(now){
 const offset=330*60000,d=new Date(now+offset),y=d.getUTCFullYear(),m=d.getUTCMonth();
 return {week:Date.UTC(y,m,d.getUTCDate()-(d.getUTCDay()+6)%7)-offset,
  month:Date.UTC(y,m,1)-offset,previous:Date.UTC(y,m-1,1)-offset};
}
export async function handleLeaderboard(request,env){try{
 if(request.method!=='GET')fail('Method not allowed.',405);
 const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
 const me=await getProfile(request,db);if(!me)fail('Sign in to view the club leaderboard.',401);
 const params=new URL(request.url).searchParams,mode=params.get('mode')||'all',period=params.get('period')||'month';
 if(!['all','classic','party','zombie','recipes'].includes(mode)||!['week','month','previous','all'].includes(period))fail('Choose a valid leaderboard filter.');
 const starts=seasonStarts(Date.now());
 const filters=[],args=[];
 if(mode!=='all'){filters.push('g.mode=?');args.push(mode)}
 if(period!=='all'){filters.push('g.place IS NOT NULL AND g.finished>=?');args.push(starts[period])}
 if(period==='previous'){filters.push('g.finished<?');args.push(starts.month)}
 const rows=await db.prepare(`SELECT a.id,a.name,a.username,a.avatar_id AS avatarId,a.photo_key AS photoKey,
 COUNT(*) AS games,SUM(g.won) AS wins,SUM(g.points) AS points,ROUND(AVG(g.place),2) AS average
 FROM game_results g JOIN player_accounts a ON a.id=g.account_id
 ${filters.length?'WHERE '+filters.join(' AND '):''} GROUP BY a.id ORDER BY points DESC,wins DESC,a.username LIMIT 100`).bind(...args).all();
 const leaders=await db.prepare(`WITH totals AS (
  SELECT a.name,a.id,SUM(g.points) points,SUM(g.won) wins FROM game_results g JOIN player_accounts a ON a.id=g.account_id
  WHERE g.place IS NOT NULL AND g.finished>=? AND g.finished<? GROUP BY a.id
 ) SELECT * FROM totals WHERE (points,wins)=(SELECT points,wins FROM totals ORDER BY points DESC,wins DESC LIMIT 1) ORDER BY name`).bind(starts.previous,starts.month).all();
 return json({mode,period,champions:leaders.results,players:rows.results.map(p=>({...p,me:p.id===me.id,winRate:Math.round(p.wins/p.games*100)}))});
 }catch(e){if(e instanceof GameError)return json({error:e.message},e.status);console.error('Leaderboard API error',e.message);return json({error:'Could not load the leaderboard.'},500);}}
