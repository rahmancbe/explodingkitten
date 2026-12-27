import {getProfile,isOwner,pinHash,seasonStarts} from './profiles.mjs';
const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','x-frame-options':'DENY','referrer-policy':'no-referrer'};
const reply=(data,status=200)=>Response.json(data,{status,headers});
const error=(message,status=400)=>reply({error:message},status);
const idle=15*60000;
const shell=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Club admin · Exploding Kitten Club</title><link rel="stylesheet" href="/admin.css"></head>
<body><header><a class="brand" href="/#lobby"><b>✳</b>Exploding Kitten Club</a><span>Club admin</span><a class="back" href="/#lobby">Back to lobby</a><div id="owner"></div></header>
<div class="layout"><aside><nav></nav><small>Private access · @rahmancbe only</small></aside><main>Loading club…</main></div>
<dialog></dialog><div role="status" id="notice"></div><script type="module" src="/admin.mjs"></script></body></html>`;
export async function handleAdmin(req,env){
 try{
  const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
  const now=Date.now(),me=await getProfile(req,db,now);
  if(!me||!isOwner(me.id))return error('Owner access required.',me?403:401);
  const url=new URL(req.url);
  const q=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql);
  const rows=async(...args)=>(await q(...args).all()).results;
  if(req.method==='GET'){
   if(!url.searchParams.has('data'))return new Response(shell,{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"}});
   const players=await rows('SELECT id,name,username,avatar_id avatarId,photo_key photoKey,created FROM player_accounts ORDER BY name COLLATE NOCASE');
   const results=await rows('SELECT room_code code,round,account_id player,mode,recipe,finished,won,points,place FROM game_results ORDER BY finished DESC');
   // Only project the public seat information. Never serialize raw room state.
   const rooms=(await rows('SELECT code,state,version FROM rooms WHERE expires>? ORDER BY expires DESC',now)).map(row=>{
    const r=JSON.parse(row.state);
    const seats=r.players.map(p=>({id:p.accountId,name:p.name,avatarId:p.avatarId,online:p.seen>now-20000,turn:p.id===r.turn}));
    return {code:row.code,version:row.version,phase:r.phase,mode:r.mode,round:r.round,turn:r.turnNumber,seats,
     abandoned:r.players.every(p=>p.seen<now-idle)};
   });
   const audit=await rows('SELECT l.action,l.detail,l.created,a.username AS actor FROM admin_audit l LEFT JOIN player_accounts a ON a.id=l.actor ORDER BY l.created DESC LIMIT 500');
   return reply({me,players,results,rooms,audit,now,starts:seasonStarts(now)});
  }
  if(req.method!=='POST')return error('Method not allowed.',405);
  if(req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site')return error('Use the club dashboard.',403);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return error('JSON required.',415);
  const raw=await req.text();
  if(raw.length>2048)return error('Request too large.',413);
  const a=JSON.parse(raw);
  if(!a||typeof a.type!=='string')return error('Invalid action.');
  // An atomic batch writes the audit row only if the immediately preceding edit succeeded.
  // A failed precondition violates the NOT NULL guard, rolling back the entire batch.
  const commit=async(action,detail,edit,...rest)=>{
   const log=q('INSERT INTO admin_audit(id,actor,action,detail,created) VALUES(?,?,?,CASE WHEN changes()>0 THEN ? END,?)',crypto.randomUUID(),me.id,action,detail,now);
   await db.batch([edit,log,...rest]);
   return reply({ok:true});
  };
  if(a.type==='close'){
   if(typeof a.code!=='string'||!Number.isInteger(a.version))return error('Select a room.');
   return await commit('Closed room',a.code,q(`UPDATE rooms SET expires=?,version=version+1 WHERE code=? AND version=? AND expires>?
    AND NOT EXISTS (SELECT 1 FROM json_each(rooms.state,'$.players') WHERE coalesce(json_extract(value,'$.seen'),?)>=?)`,now,a.code,a.version,now,now,now-idle));
  }
  if(a.type==='winner'){
   if(typeof a.code!=='string'||!Number.isInteger(a.round)||typeof a.old!=='string'||typeof a.id!=='string'||a.id===a.old)return error('Choose a different winner.');
   const match=await rows('SELECT account_id id,username,won,points,place FROM game_results JOIN player_accounts ON account_id=id WHERE room_code=? AND round=?',a.code,a.round);
   const old=match.find(p=>p.won),next=match.find(p=>p.id===a.id);
   if(!next||old?.id!==a.old)return error('Check the current result.',409);
   return await commit('Corrected winner',a.code+' · Round '+a.round+' · @'+old.username+' → @'+next.username,
    q('UPDATE game_results SET won=0,points=?,place=? WHERE room_code=? AND round=? AND account_id=? AND won=1 AND EXISTS(SELECT 1 FROM game_results WHERE room_code=? AND round=? AND account_id=? AND place IS ?)',next.points,next.place,a.code,a.round,a.old,a.code,a.round,a.id,next.place),
    q('UPDATE game_results SET won=1,points=?,place=? WHERE room_code=? AND round=? AND account_id=?',old.points,old.place,a.code,a.round,a.id));
  }
  if(typeof a.id!=='string'||isOwner(a.id))return error('The owner account is protected.',403);
  const person=await q('SELECT id,username FROM player_accounts WHERE id=?',a.id).first();
  if(!person)return error('Player not found.',404);
  const sessions=q('DELETE FROM player_sessions WHERE account_id=?',person.id);
  if(a.type==='pin'){
   if(typeof a.pin!=='string'||!/^\d{4}$/.test(a.pin))return error('Enter four digits.');
   const salt=crypto.randomUUID().replaceAll('-','');
   return await commit('Reset PIN','@'+person.username,q('UPDATE player_accounts SET salt=?,pin_hash=? WHERE id=?',salt,await pinHash(a.pin,salt),a.id),sessions);
  }
  if(a.type==='merge'){
   if(typeof a.into!=='string'||a.into===a.id||isOwner(a.into))return error('Choose another non-owner profile.');
   const target=await q('SELECT username FROM player_accounts WHERE id=?',a.into).first();
   if(!target)return error('Destination unavailable.',409);
   const conflict=await q(`SELECT 1 FROM game_results a JOIN game_results b USING(room_code,round) WHERE a.account_id=? AND b.account_id=? LIMIT 1`,a.id,a.into).first();
   if(conflict)return error('Both players appear in the same match. Merge blocked.',409);
   await db.batch([
    q('UPDATE game_results SET account_id=? WHERE account_id=?',a.into,a.id),sessions,
    q(`DELETE FROM player_accounts WHERE id=? AND EXISTS(SELECT 1 FROM player_accounts WHERE id=?)
       AND NOT EXISTS(SELECT 1 FROM rooms,json_each(rooms.state,'$.players') p WHERE rooms.expires>? AND json_extract(p.value,'$.accountId')=?)`,a.id,a.into,now,a.id),
    q("INSERT INTO admin_audit(id,actor,action,detail,created) VALUES(?,?,'Merged profiles',CASE WHEN changes()>0 THEN ? END,?)",crypto.randomUUID(),me.id,'@'+person.username+' into @'+target.username,now)
   ]);
   return reply({ok:true});
  }
  return error('Unknown action.');
 }catch(e){
  if(e instanceof SyntaxError)return error('Invalid request.');
  if(/constraint|admin_audit.detail/i.test(e.message))return error('Action blocked. Refresh and check for an active room or conflicting records.',409);
  return error('Unable to complete this request.',500);
 }
}
