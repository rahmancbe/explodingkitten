import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import {readFileSync} from 'node:fs';
import {handleProfile,handleLeaderboard,ensureAvatars} from '../game/profiles.mjs';import {handle} from '../game/api.mjs';import {newCard} from '../game/engine.mjs';
function fixture(){const sql=new DatabaseSync(':memory:');for(const file of ['0000_noisy_leopardon','0001_player_profiles','0002_material_retro_girl','0003_profile_portraits','0005_comic_portraits','0006_ranked_places'])sql.exec(readFileSync(new URL('../drizzle/'+file+'.sql',import.meta.url),'utf8'));const db={withSession(){return this},prepare(query){const stmt=sql.prepare(query);let args=[];return{bind(...a){args=a;return this},async first(){return stmt.get(...args)||null},async all(){return{results:stmt.all(...args)}},execute(){const r=stmt.run(...args);return{meta:{changes:Number(r.changes)}}},async run(){return this.execute()}}},async batch(statements){sql.exec('BEGIN');try{const out=statements.map(s=>s.execute());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};const cookies=[],tokens=Array.from({length:5},()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-',''));
 async function call(i,path,body,extra={}){const req=new Request('https://game.test/api/'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tokens[i],cookie:cookies[i]||'','content-type':'application/json',...extra},...(body?{body:JSON.stringify({requestId:crypto.randomUUID(),...body})}:{})});const r=await(path.startsWith('profile')?handleProfile(req,{DB:db}):path.startsWith('leaderboard')?handleLeaderboard(req,{DB:db}):handle(req,{DB:db},path.split('/')[1]||null));const cookie=r.headers.get('set-cookie');if(cookie)cookies[i]=cookie.split(';')[0];return{status:r.status,data:await r.json(),cookie};}
 async function signup(i,name='Player '+i){const out=await call(i,'profile',{type:'signup',name,pin:'0123',remember:true});assert.equal(out.status,200);return out.data.profile;}
 async function start(n=2,mode='classic'){const profiles=[];for(let i=0;i<n;i++)profiles.push(await signup(i));let s=(await call(0,'rooms',{name:'Ignored'})).data;const code=s.code;s=(await call(0,'rooms/'+code,{type:'settings',mode,recipe:'black-hole-2',revision:s.revision})).data;for(let i=1;i<n;i++){s=(await call(i,'rooms/'+code,{type:'join',name:'Ignored'})).data;s=(await call(i,'rooms/'+code,{type:'ready',ready:true,revision:s.revision})).data;}s=(await call(0,'rooms/'+code,{type:'start',revision:s.revision})).data;assert.equal(s.phase,'playing');return{code,s,profiles};}
 function mutate(code,fn){const r=JSON.parse(sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state);fn(r);sql.prepare('UPDATE rooms SET state=? WHERE code=?').run(JSON.stringify(r),code);return r;}
 return{sql,db,call,signup,start,mutate,cookies,tokens};}

test('signup generates username, salts PIN hash and remembers profile in a secure HttpOnly cookie',async()=>{const f=fixture(),a=await f.call(0,'profile',{type:'signup',name:'Alice',pin:'0123'});assert.equal(a.status,200);assert.equal(a.data.profile.username,'alice');assert.match(a.cookie,/HttpOnly/);assert.match(a.cookie,/SameSite=Strict/);assert.match(a.cookie,/Secure/);assert.match(a.cookie,/Max-Age=2592000/);assert.ok(!JSON.stringify(a.data).includes('pin'));const row=f.sql.prepare('SELECT * FROM player_accounts').get();assert.notEqual(row.pin_hash,'0123');assert.equal(row.pin_hash.length,64);assert.ok(row.salt);assert.deepEqual((await f.call(0,'profile')).data.profile,a.data.profile);const b=await f.signup(1,'Alice B');assert.notEqual(b.username,a.data.profile.username);assert.notEqual(f.sql.prepare('SELECT pin_hash FROM player_accounts WHERE id=?').get(b.id).pin_hash,row.pin_hash);});
test('PIN validation, session-only cookies, logout and expiry work',async()=>{const f=fixture();for(const pin of ['123','12345','abcd',1234])assert.equal((await f.call(0,'profile',{type:'signup',name:'A',pin})).status,400);const a=await f.call(0,'profile',{type:'signup',name:'A',pin:'1234',remember:false});assert.equal(a.status,200);assert.ok(!a.cookie.includes('Max-Age'));const saved=f.cookies[0];await f.call(0,'profile',{type:'logout'});f.cookies[0]=saved;assert.equal((await f.call(0,'profile')).data.profile,null);await f.call(0,'profile',{type:'login',username:a.data.profile.username,pin:'1234'});f.sql.prepare('UPDATE player_sessions SET expires=0').run();assert.equal((await f.call(0,'profile')).data.profile,null);});
test('cross-device login uses generated username; failed PIN attempts are limited account-wide',async()=>{const f=fixture(),p=await f.signup(0);assert.equal((await f.call(1,'profile',{type:'login',username:p.username,pin:'9999'})).status,401);const login=await f.call(1,'profile',{type:'login',username:p.username.toUpperCase(),pin:'0123'});assert.equal(login.data.profile.id,p.id);for(let i=0;i<3;i++)await f.call(2,'profile',{type:'login',username:p.username,pin:'9999'},{'cf-connecting-ip':'203.0.113.'+i});assert.equal((await f.call(3,'profile',{type:'login',username:p.username,pin:'0123'},{'cf-connecting-ip':'198.51.100.1'})).status,429);});
test('duplicate signup retries cannot create duplicate identities; cross-site writes are blocked',async()=>{const f=fixture(),body={type:'signup',name:'A',pin:'0123',requestId:crypto.randomUUID()};const a=await f.call(0,'profile',body);f.cookies[0]='';const b=await f.call(0,'profile',body);assert.equal(a.data.profile.id,b.data.profile.id);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM player_accounts').get().n,1);assert.equal((await f.call(1,'profile',{type:'signup',name:'B',pin:'0123'},{origin:'https://evil.test'})).status,403);});
test('account-linked seats reject bare tokens and reconnect on another device without adding seats',async()=>{const f=fixture(),{code,s,profiles}=await f.start();const original=f.cookies[0];f.cookies[0]='';assert.equal((await f.call(0,'rooms/'+code)).status,401);f.cookies[0]=original;await f.call(2,'profile',{type:'login',username:profiles[0].username,pin:'0123'});const rejoin=await f.call(2,'rooms/'+code,{type:'join'});assert.equal(rejoin.status,200);assert.equal(rejoin.data.me,s.me);assert.equal(rejoin.data.players.length,2);assert.deepEqual(rejoin.data.hand,s.hand);assert.equal((await f.call(0,'rooms/'+code)).status,403);});
test('wins and points are atomically recorded once under concurrent winning draws and reconnects',async()=>{const f=fixture(),{code,s,profiles}=await f.start(3);const first=f.mutate(code,r=>{r.players[0].alive=false;r.eliminations=[r.players[0].id];r.players[0].hand=[];r.turn=r.players[1].id;r.players[1].hand=[];r.deck=[newCard('exploding')];r.pending=null;});const body={type:'draw',revision:s.revision,requestId:crypto.randomUUID()};const results=await Promise.all([f.call(1,'rooms/'+code,body),f.call(1,'rooms/'+code,body)]);assert.ok(results.every(x=>x.status===200));assert.equal(results[0].data.phase,'finished');await f.call(2,'rooms/'+code);assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM game_results').get().n,3);const board=await f.call(2,'leaderboard');assert.equal(board.status,200);assert.equal(board.data.players[0].id,profiles[2].id);assert.equal(board.data.players[0].wins,1);assert.equal(board.data.players[0].points,4);assert.equal(board.data.players[0].games,1);assert.equal(board.data.players[0].winRate,100);
 const history=(await f.call(2,'profile?history=1')).data;
 assert.deepEqual(history.record,{games:1,wins:1,points:4});
 assert.equal(history.games.length,1);
 assert.equal((await f.call(1,'profile?history=1')).data.record.wins,0);
 assert.equal((await f.call(2,'leaderboard?mode=zombie')).data.players.length,0);assert.equal((await f.call(3,'leaderboard')).status,401);assert.ok(!JSON.stringify(board.data).includes('pin_hash'));});
test('host-ended games do not count and fresh rounds still record results',async()=>{const f=fixture(),{code,s}=await f.start();let state=(await f.call(0,'rooms/'+code,{type:'end-game',confirmed:true,revision:s.revision})).data;assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM game_results').get().n,0);state=(await f.call(1,'rooms/'+code,{type:'ready',ready:true,revision:state.revision})).data;state=(await f.call(0,'rooms/'+code,{type:'start',revision:state.revision})).data;f.mutate(code,r=>{r.players[0].hand=[];r.deck=[newCard('exploding')];});const end=await f.call(0,'rooms/'+code,{type:'draw',revision:state.revision});assert.equal(end.data.phase,'finished');assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM game_results WHERE round=2').get().n,2);});
test('legacy anonymous games remain playable and unranked',async()=>{const f=fixture();let s=(await f.call(0,'rooms',{name:'Guest A'})).data,code=s.code;s=(await f.call(1,'rooms/'+code,{type:'join',name:'Guest B'})).data;s=(await f.call(1,'rooms/'+code,{type:'ready',ready:true,revision:s.revision})).data;s=(await f.call(0,'rooms/'+code,{type:'start',revision:s.revision})).data;assert.equal(s.ranked,false);f.mutate(code,r=>{r.players[0].hand=[];r.deck=[newCard('exploding')];});const end=await f.call(0,'rooms/'+code,{type:'draw',revision:s.revision});assert.equal(end.data.phase,'finished');assert.equal(f.sql.prepare('SELECT COUNT(*) AS n FROM game_results').get().n,0);});
test('saving a profile links only an owned lobby seat, not an active-round identity',async()=>{const f=fixture();let s=(await f.call(0,'rooms',{name:'Old name'})).data;const code=s.code;const p=await f.signup(0,'New name');s=(await f.call(0,'rooms/'+code)).data;assert.equal(s.profileLinked,true);assert.equal(s.players[0].name,'New name');assert.equal(f.sql.prepare('SELECT state FROM rooms WHERE code=?').get(code).state.includes(p.id),true);});
test('name-based usernames stay short and editable; custom collisions cannot take over accounts',async()=>{const f=fixture();const first=await f.signup(0,'Rahman');assert.equal(first.username,'rahman');assert.equal((await f.call(1,'profile',{type:'signup',name:'Rahman',pin:'0123'})).status,409);const second=await f.signup(1,'Rahman B');const third=await f.call(2,'profile',{type:'signup',name:'Rahman',username:'R_Cat',pin:'0123'});assert.equal(third.status,409);const collision=await f.call(3,'profile',{type:'signup',name:'Imposter',username:'rahman',pin:'9999'});assert.equal(collision.status,409);assert.match(collision.data.error,/already taken/);assert.equal((await f.call(3,'profile')).data.profile,null);const a=await f.call(0,'rooms',{name:'Rahman'});const b=await f.call(1,'rooms/'+a.data.code,{type:'join'});assert.equal(b.status,200);assert.deepEqual(b.data.players.map(p=>p.name),['Rahman','Rahman B']);});
test('idempotent room creation still requires the linked profile session',async()=>{const f=fixture();await f.signup(0);const body={name:'A',requestId:crypto.randomUUID()};await f.call(0,'rooms',body);f.cookies[0]='';assert.equal((await f.call(0,'rooms',body)).status,401);});

test('existing profiles receive twenty distinct permanent avatars; room and login agree',async()=>{const f=fixture();const p=await f.signup(0);for(let i=1;i<20;i++)f.sql.prepare('INSERT INTO player_accounts(id,username,name,pin_hash,salt,signup_key,created) VALUES (?,?,?,?,?,?,?)').run('legacy'+i,'legacy'+i,'Legacy '+i,'unused','unused','legacy'+i,0);f.sql.prepare('UPDATE player_accounts SET avatar_id=NULL').run();await ensureAvatars(f.db);const before=f.sql.prepare('SELECT id,avatar_id FROM player_accounts ORDER BY id').all();assert.equal(new Set(before.map(p=>p.avatar_id)).size,20);await ensureAvatars(f.db);assert.deepEqual(f.sql.prepare('SELECT id,avatar_id FROM player_accounts ORDER BY id').all(),before);const profile=(await f.call(0,'profile')).data.profile;const room=(await f.call(0,'rooms',{name:'ignored'})).data;assert.equal(room.players[0].avatarId,profile.avatarId);const login=await f.call(1,'profile',{type:'login',username:p.username,pin:'0123'});assert.equal(login.data.profile.avatarId,profile.avatarId);});

test('completed games reopen the same room without losing scores and can start a fresh round',async()=>{const f=fixture(),{code,s}=await f.start();f.mutate(code,r=>{r.players[0].hand=[];r.deck=[newCard('exploding')];});let end=(await f.call(0,'rooms/'+code,{type:'draw',revision:s.revision})).data;assert.equal(end.phase,'finished');const results=f.sql.prepare('SELECT * FROM game_results ORDER BY account_id').all();assert.equal(results.length,2);assert.equal((await f.call(1,'rooms/'+code,{type:'rematch',revision:end.revision})).status,400);let lobby=(await f.call(0,'rooms/'+code,{type:'rematch',revision:end.revision})).data;assert.equal(lobby.phase,'lobby');assert.equal(lobby.code,code);assert.equal(lobby.players.length,2);assert.equal(lobby.winner,null);assert.deepEqual(f.sql.prepare('SELECT * FROM game_results ORDER BY account_id').all(),results);assert.equal((await f.call(1,'rooms/'+code)).data.phase,'lobby');lobby=(await f.call(1,'rooms/'+code,{type:'ready',ready:true,revision:lobby.revision})).data;const next=(await f.call(0,'rooms/'+code,{type:'start',revision:lobby.revision})).data;assert.equal(next.phase,'playing');assert.equal(next.round,2);assert.equal(next.hand.length,8);});

test('PIN change requires current PIN and revokes the other session',async()=>{
 const f=fixture(),p=await f.signup(0);
 const auth=(i,pin)=>f.call(i,'profile',{type:'login',username:p.username,pin});
 assert.equal((await auth(1,'0123')).status,200);
 assert.equal((await f.call(0,'profile',{type:'pin',pin:'1234',next:'4567'})).status,400);
 assert.equal((await f.call(0,'profile',{type:'pin',pin:'0123',next:'4567'})).status,200);
 assert.equal((await f.call(1,'profile')).data.profile,null);
 assert.equal((await auth(1,'0123')).status,401);
 assert.equal((await auth(1,'4567')).data.profile.id,p.id);
});
test('avatar changes follow a player, invalid photos fail, profile history requires sign-in',async()=>{
 const f=fixture(),p=await f.signup(0);
 const room=(await f.call(0,'rooms',{name:p.name})).data;
 assert.equal((await f.call(0,'profile',{type:'portrait',avatarId:4,photo:'bad'})).status,400);
 assert.equal((await f.call(0,'profile',{type:'portrait',avatarId:4})).data.profile.avatarId,4);
 assert.equal((await f.call(0,'rooms/'+room.code)).data.players[0].avatarId,4);
 assert.equal((await handleProfile(new Request('https://game.test/api/profile?history=1'),{DB:f.db})).status,401);
});

import {handleAdmin} from '../game/admin.mjs';
async function adminFixture(){
 const f=fixture(),{sql,db,cookies,signup}=f;
 sql.exec(readFileSync(new URL('../drizzle/0004_club_admin.sql',import.meta.url),'utf8'));
 const owner=await signup(0,'rahmancbe'),other=await signup(1,'rahman'),extra=await signup(2,'Other');
 const id='7ba0207b-6b00-40d0-a32d-5c7883f6b377',former='380d34aa-93ab-4ea4-a717-ac1d698292d7';
 sql.exec('BEGIN; PRAGMA defer_foreign_keys = ON;');
 for(const [account,key] of [[owner,id],[other,former]]){
  sql.prepare("UPDATE player_accounts SET id=?,name='rahman' WHERE id=?").run(key,account.id);
  sql.prepare('UPDATE player_sessions SET account_id=? WHERE account_id=?').run(key,account.id);
  account.id=key;
 }
 sql.exec('COMMIT');
 const admin=(index=0,body,origin='https://game.test')=>handleAdmin(new Request('https://game.test/admin?data=1',{
  method:body?'POST':'GET',headers:{cookie:cookies[index]||'',origin,'content-type':'application/json'},body:body?JSON.stringify(body):undefined
 }),{DB:db});
 return {...f,admin,id,other,extra};
}
test('admin requires the immutable owner account, including reads and mutations',async()=>{
 const {admin,call,id,other}=await adminFixture();
 assert.equal((await call(0,'profile')).data.profile.admin,true);
 assert.equal((await call(1,'profile')).data.profile.admin,undefined);
 assert.equal((await admin(4)).status,401);
 assert.equal((await admin(1)).status,403);
 assert.equal((await admin(2)).status,403);
 const current=await (await admin()).json();
 assert.equal(current.me.username,'rahmancbe');
 assert.equal(current.me.id,id);
 const reset={type:'pin',id:other.id,pin:'5991'};
 assert.equal((await admin(1,reset)).status,403);
 assert.equal((await admin(0,reset,'https://other.test')).status,403);
 assert.equal((await admin(0,{...reset,id})).status,403);
 assert.equal((await admin(0,reset)).status,200);
 assert.equal((await call(1,'profile')).data.profile,null);
 const result=await (await admin()).text();
 assert.doesNotMatch(result,/5991|pin_hash|signup_key|token_hash|salt/);
 assert.match(result,/Reset PIN/);
 await call(0,'profile',{type:'logout'});
 assert.equal((await admin()).status,401);
});
test('correcting results, merging profiles and closing idle rooms are atomic and audited',async()=>{
 const {admin,sql,id,other,extra}=await adminFixture();
 const result=sql.prepare("INSERT INTO game_results VALUES('TEST',1,?,'party',null,?,?,2,1234,null)");
 result.run(id,1,1);result.run(other.id,0,0);
 const change={type:'winner',code:'TEST',round:1,id:other.id,old:id};
 assert.equal((await admin(0,change)).status,200);
 assert.equal((await admin(0,change)).status,409);
 const room={phase:'playing',players:[{accountId:other.id,seen:Date.now(),hand:['secret-card']}],chat:['secret-chat']};
 sql.prepare("INSERT INTO rooms VALUES('R',?,1,?)").run(JSON.stringify(room),Date.now()+60000);
 assert.doesNotMatch(await (await admin()).text(),/secret-card|secret-chat/);
 const close={type:'close',code:'R',version:1},merge={type:'merge',id:other.id,into:extra.id};
 assert.equal((await admin(0,close)).status,409);
 assert.equal((await admin(0,merge)).status,409);
 assert.equal(sql.prepare('SELECT points FROM game_results WHERE account_id=?').get(other.id).points,1);
 room.players[0].seen-=3600000;
 sql.prepare("UPDATE rooms SET state=? WHERE code='R'").run(JSON.stringify(room));
 assert.equal((await admin(0,close)).status,200);
 assert.equal((await admin(0,merge)).status,200);
 const view=await (await admin()).json();
 assert.equal(view.rooms.length,0);
 assert.equal(view.players.length,2);
 assert.equal(view.results.find(x=>x.won).player,extra.id);
 assert.equal(view.audit.length,3);
});

test('personal comics are assigned once and only their owner can reselect them',async()=>{
 const {call,admin}=await adminFixture();
 const owner=await call(0,'profile');
 assert.equal(owner.data.profile.avatarId,23);
 assert.equal(owner.data.profile.comicAvatar,23);
 assert.equal((await call(1,'profile')).data.profile.comicAvatar,undefined);
 const set=(i,avatarId)=>call(i,'profile',{type:'portrait',avatarId});
 assert.equal((await set(1,23)).status,400);
 assert.equal((await set(0,20)).status,400);
 assert.equal((await set(0,4)).status,200);
 await call(0,'profile',{type:'logout'});
 const login=await call(0,'profile',{type:'login',username:'rahmancbe',pin:'0123'});
 assert.equal(login.data.profile.avatarId,4);
 assert.equal((await set(0,23)).data.profile.avatarId,23);
 assert.equal((await (await admin()).json()).me.avatarId,23);
});

import {seasonStarts} from '../game/profiles.mjs';
test('four-player standings agree with final hands and survive winner correction',async()=>{
 const f=await adminFixture(),{sql,admin,call}=f;
 await f.signup(3,'Fourth');sql.prepare("UPDATE player_accounts SET name='Former owner' WHERE username='rahman'").run();
 let s=(await call(0,'rooms',{name:'Host'})).data;
 const path='rooms/'+s.code;
 for(const i of [1,2,3]){
  s=(await call(i,path,{type:'join'})).data;
  s=(await call(i,path,{type:'ready',ready:true,revision:s.revision})).data;
 }
 s=(await call(0,path,{type:'start',revision:s.revision})).data;
 for(const i of [0,1,2]){
  f.mutate(s.code,r=>{r.players[i].hand=[];r.turn=r.players[i].id;r.deck=[newCard('exploding')]});
  s=(await call(i,path,{type:'draw',revision:s.revision})).data;
 }
 assert.deepEqual(s.finalHands.map(h=>h.points),[5,2,1,0]);
 const board=(await call(0,'leaderboard')).data.players;
 assert.deepEqual(board.map(p=>p.points),[5,2,1,0]);
 const result=await admin(0,{type:'winner',code:s.code,round:s.round,id:board[2].id,old:board[0].id});
 assert.equal(result.status,200);
 const changed=sql.prepare('SELECT * FROM game_results ORDER BY place').all();
 assert.deepEqual(changed.map(p=>[p.points,p.won]),[[5,1],[2,0],[1,0],[0,0]]);
 assert.equal(changed[2].account_id,board[0].id);
 assert.equal(changed[0].account_id,board[2].id);
});
test('IST season boundaries, tied champions, legacy totals, averages and streaks',async()=>{
 const {signup,call,sql}=fixture(),a=await signup(0),b=await signup(1);
 const boundary=Date.parse('2027-02-01T00:00:00+05:30');
 assert.equal(seasonStarts(boundary).week,boundary);
 assert.equal(seasonStarts(boundary).month,boundary);
 assert.equal(seasonStarts(boundary-1).month,Date.parse('2027-01-01T00:00:00+05:30'));
 const {month}=seasonStarts(Date.now());
 const add=sql.prepare("INSERT INTO game_results VALUES(?,1,?,'party',null,?,?,4,?,?)");
 for(const p of [a,b])add.run('previous',p.id,1,5,month-100,1);
 add.run('legacy',a.id,1,3,month+1,null);
 add.run('two',a.id,0,2,month+2,2);
 add.run('one',a.id,1,5,month+3,1);
 const board=(await call(0,'leaderboard?period=month')).data;
 assert.equal(board.champions.length,2);
 assert.equal(board.players[0].points,7);
 assert.equal(board.players[0].average,1.5);
 assert.equal((await call(0,'leaderboard?period=previous')).data.players[0].points,5);
 assert.equal((await call(0,'leaderboard?period=all')).data.players[0].points,15);
 assert.equal((await call(0,'leaderboard?period=bad')).status,400);
 const {stats}= (await call(0,'profile?history=1')).data;
 assert.deepEqual(stats,{average:1.33,placed:3,streak:1,best:2});
});
