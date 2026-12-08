import {GameError} from './engine.mjs';
const encoder=new TextEncoder(),COOKIE='ek_profile',TTL=30*86400000;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','x-content-type-options':'nosniff'};
const json=(data,status=200,cookie)=>new Response(JSON.stringify(data),{status,headers:{...headers,...(cookie?{'set-cookie':cookie}:{})}});
const fail=(message,status=400)=>{throw new GameError(message,status);};
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
export const digest=async value=>hex(await crypto.subtle.digest('SHA-256',encoder.encode(value)));
const random=()=>crypto.randomUUID().replaceAll('-','');
export function suggestedUsername(name){const slug=name.normalize('NFKD').replace(/[^a-zA-Z0-9]/g,'').toLowerCase().slice(0,16);return slug.length>=3?slug:(slug?slug+'cat':'player');}
const publicProfile=p=>({id:p.id,username:p.username,name:p.name,avatarId:p.avatar_id??p.avatarId});
// Idempotent backfill: shuffle existing profiles once, then preserve their assignments.
export async function ensureAvatars(db){if(!await db.prepare('SELECT id FROM player_accounts WHERE avatar_id IS NULL LIMIT 1').first())return;await db.prepare(`WITH shuffled AS (SELECT id,(ROW_NUMBER() OVER (ORDER BY random())-1)%20 AS avatar FROM player_accounts WHERE avatar_id IS NULL) UPDATE player_accounts SET avatar_id=(SELECT avatar FROM shuffled WHERE shuffled.id=player_accounts.id) WHERE avatar_id IS NULL`).run();}
export async function roomAvatars(db,r){const ids=r.players.filter(p=>p.accountId).map(p=>p.accountId);if(!ids.length)return;const rows=await db.prepare('SELECT id,avatar_id FROM player_accounts WHERE id IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).all();for(const p of r.players){const a=rows.results.find(a=>a.id===p.accountId);if(a)p.avatarId=a.avatar_id;}}
function cookieValue(request){const value=request.headers.get('cookie')?.split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1);return /^[a-f0-9]{64}$/.test(value||'')?value:null;}
function sessionCookie(request,token,remember=true){return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict${new URL(request.url).protocol==='https:'?'; Secure':''}${token?(remember?`; Max-Age=${TTL/1000}`:''):'; Max-Age=0'}`;}
export async function getProfile(request,db,now=Date.now()){
 await ensureAvatars(db);const token=cookieValue(request);if(!token)return null;
 const account=await db.prepare('SELECT a.id,a.username,a.name,a.avatar_id FROM player_accounts a JOIN player_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires>?').bind(await digest(token),now).first();return account?publicProfile(account):null;
}
async function pinHash(pin,salt){const key=await crypto.subtle.importKey('raw',encoder.encode(pin),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encoder.encode(salt),iterations:100000,hash:'SHA-256'},key,256));}
function equal(a,b){if(a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
async function limit(db,key,max,window,now){const r=await db.prepare('INSERT INTO request_limits (key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END,expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END RETURNING count').bind(key,now+window,now,now).first();if(r.count>max)fail('Too many attempts. Please wait before trying again.',429);}
async function session(request,db,account,remember,now){const token=random()+random();await db.prepare('INSERT INTO player_sessions(token_hash,account_id,expires) VALUES (?,?,?)').bind(await digest(token),account.id,now+(remember?TTL:86400000)).run();return json({profile:publicProfile(account)},200,sessionCookie(request,token,remember));}
export async function handleProfile(request,env){try{
 const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB,now=Date.now();
 if(request.method==='GET')return json({profile:await getProfile(request,db,now)});
 if(request.method!=='POST')fail('Method not allowed.',405);
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin||request.headers.get('sec-fetch-site')==='cross-site')fail('Cross-site requests are not allowed.',403);
 if(!request.headers.get('content-type')?.includes('application/json'))fail('Send JSON.',415);
 const raw=await request.text();if(raw.length>2048)fail('Request is too large.',413);let a;try{a=JSON.parse(raw);}catch{fail('Invalid JSON.');}if(!a||typeof a!=='object'||Array.isArray(a))fail('Invalid request.');
 if(a.type==='logout'){const token=cookieValue(request);if(token)await db.prepare('DELETE FROM player_sessions WHERE token_hash=?').bind(await digest(token)).run();return json({profile:null},200,sessionCookie(request,''));}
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
  const automatic=!a.username||(a.usernameAuto===true&&requested===suggested);
  const id=crypto.randomUUID(),salt=random(),hash=await pinHash(a.pin,salt);
  const chosen=await db.prepare(`WITH RECURSIVE pool(n) AS (SELECT 0 UNION ALL SELECT n+1 FROM pool WHERE n<19) SELECT n FROM pool LEFT JOIN player_accounts a ON a.avatar_id=n GROUP BY n ORDER BY COUNT(a.id),random() LIMIT 1`).first();
  for(let suffix=1;suffix<=1000;suffix++){
   const username=suffix===1?requested:`${requested.slice(0,16)}${suffix}`;
   await db.prepare('INSERT OR IGNORE INTO player_accounts(id,username,name,pin_hash,salt,signup_key,created,avatar_id) VALUES (?,?,?,?,?,?,?,?)').bind(id,username,name,hash,salt,signupKey,now,chosen.n).run();
   const saved=await db.prepare('SELECT * FROM player_accounts WHERE signup_key=?').bind(signupKey).first();
   if(saved){if(!equal(await pinHash(a.pin,saved.salt),saved.pin_hash))fail('That signup request has already been used.',409);return session(request,db,saved,a.remember!==false,now);}
   if(!automatic)fail('That username is already taken. Choose another username.',409);
  }
  fail('Please choose a different username.',409);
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
 return r.ranking.map(p=>db.prepare('INSERT OR IGNORE INTO game_results(room_code,round,account_id,mode,recipe,won,points,player_count,finished) SELECT ?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE code=? AND version=? AND state=?)').bind(r.code,r.round,p.accountId,r.mode||'party',r.mode==='recipes'?r.recipe:null,p.playerId===r.winner?1:0,p.playerId===r.winner?r.ranking.length-1:0,r.ranking.length,now,r.code,nextVersion,stateJSON));
}
export async function handleLeaderboard(request,env){try{
 if(request.method!=='GET')fail('Method not allowed.',405);const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
 const me=await getProfile(request,db);if(!me)fail('Sign in to view the club leaderboard.',401);
 const mode=new URL(request.url).searchParams.get('mode')||'all';if(!['all','classic','party','zombie','recipes'].includes(mode))fail('Choose a valid game mode.');
 const rows=await db.prepare(`SELECT a.id,a.name,a.username,COUNT(*) AS games,SUM(g.won) AS wins,SUM(g.points) AS points FROM game_results g JOIN player_accounts a ON a.id=g.account_id ${mode==='all'?'':'WHERE g.mode=?'} GROUP BY a.id ORDER BY wins DESC,points DESC,games ASC,a.username LIMIT 100`).bind(...(mode==='all'?[]:[mode])).all();
 return json({mode,players:rows.results.map(p=>({...p,me:p.id===me.id,winRate:Math.round(p.wins/p.games*100)}))});
 }catch(e){if(e instanceof GameError)return json({error:e.message},e.status);console.error('Leaderboard API error',e.message);return json({error:'Could not load the leaderboard.'},500);}}
