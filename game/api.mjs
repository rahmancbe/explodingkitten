import {getProfile,resultStatements,roomAvatars} from './profiles.mjs';
import {GameError,makePlayer,createRoom,join,act,tick,view} from './engine.mjs';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store, private','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const fail=(m,s=400)=>{throw new GameError(m,s);};
const seatName=(r,account,ownId)=>r.players.some(p=>p.id!==ownId&&p.name.toLowerCase()===account.name.toLowerCase())?account.username:account.name;
async function rate(db,key,now,max){const row=await db.prepare('INSERT INTO request_limits (key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END RETURNING count').bind(key,now+3600000,now,now).first();if(row.count>max)fail('Too many requests. Please try again later.',429);}
export async function handle(request,env,code=null){try{
 if(!env.DB)return json({error:'The game database is not ready yet.'},503);
 const db=env.DB.withSession?env.DB.withSession('first-primary'):env.DB;
 const now=Date.now(),url=new URL(request.url);
 if(request.method!=='GET'&&request.method!=='POST')return json({error:'Method not allowed'},405);
 const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
 if(!token||! /^[a-zA-Z0-9_-]{32,128}$/.test(token))fail('Your player session is missing. Please reload.',401);
 const tokenHash=await hash(token);
 const account=await getProfile(request,db,now);
 let body={};
 if(request.method==='POST'){
  const origin=request.headers.get('origin');if(origin&&origin!==url.origin)fail('Cross-site requests are not allowed.',403);
  if(!request.headers.get('content-type')?.includes('application/json'))fail('Send JSON.',415);
  const text=await request.text();if(text.length>4096)fail('Request is too large.',413);try{body=JSON.parse(text);}catch{fail('Invalid JSON.');}
  if(!body||typeof body!=='object'||Array.isArray(body))fail('Invalid request.');
  if(typeof body.requestId!=='string'||! /^[a-zA-Z0-9-]{16,80}$/.test(body.requestId))fail('Missing request ID.');
 }
 if(!code){
  if(request.method!=='POST')fail('Room code required.',404);
  const identity=await hash(`${tokenHash}:${body.requestId}`);code=identity.slice(0,12).toUpperCase();
  const previous=await db.prepare('SELECT state,version FROM rooms WHERE code=? AND expires>?').bind(code,now).first();
  if(previous){const r=JSON.parse(previous.state),p=r.players.find(p=>p.tokenHash===tokenHash);if(p){if(p.accountId&&p.accountId!==account?.id)fail('Sign in to the profile that owns this seat.',401);await roomAvatars(db,r);return json({...view(r,p.id,now),revision:r.revision??0});}}
  await rate(db,`create:${await hash(request.headers.get('cf-connecting-ip')||tokenHash)}`,now,30);
  const p=makePlayer(account?.name||body.name,tokenHash,now);if(account){p.accountId=account.id;p.avatarId=account.avatarId;};const r=createRoom(code,p,now);r.revision=1;
  await db.prepare('INSERT INTO rooms(code,state,version,expires) VALUES (?,?,0,?)').bind(code,JSON.stringify(r),now+7*86400000).run();
  // Bounded opportunistic expiry cleanup; never exposes or lists other rooms.
  await db.batch([db.prepare('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires<? LIMIT 10)').bind(now),db.prepare('DELETE FROM request_limits WHERE key IN (SELECT key FROM request_limits WHERE expires<? LIMIT 20)').bind(now)]);
  await roomAvatars(db,r);return json({...view(r,p.id,now),revision:r.revision},201);
 }
 code=code.toUpperCase();if(!/^[A-F0-9]{12}$/.test(code))fail('Use the 12-character room code.',404);
 for(let retry=0;retry<16;retry++){
  const row=await db.prepare('SELECT state,version FROM rooms WHERE code=? AND expires>?').bind(code,now).first();if(!row)fail('Room not found or expired. Check the invitation code.',404);
  const r=JSON.parse(row.state);await roomAvatars(db,r);let p=r.players.find(p=>p.tokenHash===tokenHash);
  if(body.type!=='join'&&!p)fail('Join this room first.',403);
  if(p?.accountId&&p.accountId!==account?.id)fail('Sign in to the profile that owns this seat.',401);
  let dirty=false;
  if(p&&!p.accountId&&account&&r.phase==='lobby'){if(r.players.some(q=>q.accountId===account.id))fail('This profile already has a seat in the room.',409);p.accountId=account.id;p.name=seatName(r,account,p.id);dirty=true;r.revision=(r.revision??0)+1;}
  if(p&&tick(r,now)){dirty=true;r.revision=(r.revision??0)+1;}
  if(request.method==='POST'){
   const receipt=`${tokenHash}:${body.requestId}`;
   if(!r.receipts.includes(receipt)){
    if(body.type==='join'){
     const owned=account&&r.players.find(q=>q.accountId===account.id);
     if(owned){if(p&&p.id!==owned.id)fail('This profile already has a seat in the room.',409);p=owned;p.tokenHash=tokenHash;p.seen=now;}
     else{const seat=makePlayer(account?seatName(r,account):body.name,tokenHash,now);if(account){seat.accountId=account.id;seat.avatarId=account.avatarId;};p=join(r,seat,now);}
    }
    else {if(body.type!=='heartbeat'&&body.type!=='chat'&&body.revision!==r.revision)fail('The table changed. Review the latest state and try again.',409);act(r,p.id,body,now);if(body.type==='start')r.ranking=r.players.map(q=>({playerId:q.id,accountId:q.accountId||null}));}
    if(body.type!=='heartbeat')r.revision=(r.revision??0)+1;
    r.receipts.push(receipt);r.receipts=r.receipts.slice(-160);dirty=true;
   }
  }
  if(dirty){const stateJSON=JSON.stringify(r);const update=db.prepare('UPDATE rooms SET state=?,version=version+1,expires=? WHERE code=? AND version=?').bind(stateJSON,now+7*86400000,code,row.version);
   // D1 batch is atomic; the exact saved state guards results when a CAS loses.
   const results=await db.batch([update,...resultStatements(db,r,stateJSON,row.version+1,now)]);if(!results[0].meta.changes)continue;
  }
  if(body.type==='leave')return json({left:true});
  await roomAvatars(db,r);return json({...view(r,p.id,now),revision:r.revision??0});
 }
 return json({error:'The room is busy. Please try again.'},409);
 }catch(e){if(e instanceof GameError)return json({error:e.message},e.status);console.error('Game API error',e.message);return json({error:'The server could not complete that action. Reconnecting…'},500);}}
