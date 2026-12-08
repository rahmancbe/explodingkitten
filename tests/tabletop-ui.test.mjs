import test from 'node:test';
import assert from 'node:assert/strict';
import {createChatTracker} from '../public/tabletop-ui.mjs';
import {avatarFor,makePlayer,createRoom,join,act,view} from '../game/engine.mjs';
test('avatars stay consistent across viewers, messages, saved rooms, and profile seats',()=>{
 const a=makePlayer('Alice','a',1000),b=makePlayer('Bob','b',1000);a.accountId='random-account-id';
 const r=createRoom('AVATARS',a,1000);join(r,b,1000);
 act(r,a.id,{type:'chat',text:'Hello'},2000);
 const va=view(r,a.id,2000),vb=view(r,b.id,2000);
 assert.deepEqual(va.players.map(p=>p.avatarId),vb.players.map(p=>p.avatarId));
 assert.equal(va.chat[0].avatarId,va.players[0].avatarId);assert.equal(va.chat[0].playerId,a.id);
 const entry=va.log.find(m=>m.playerId===b.id);assert.equal(entry.avatarId,avatarFor(b));
 const restored=JSON.parse(JSON.stringify(r));assert.equal(avatarFor(restored.players[0]),avatarFor(a));
 const another=makePlayer('Alice','new-session',3000);another.accountId=a.accountId;another.avatarId=a.avatarId;assert.equal(avatarFor(another),avatarFor(a));
 assert.ok(!JSON.stringify(va).includes('random-account-id'));
});
test('unread counts only new remote messages, clears on read, and resets per room',()=>{
 const t=createChatTracker(),old={id:'old',playerId:'other'};
 assert.equal(t.update('room',[old],'me'),0);
 const own={id:'own',playerId:'me'},msg={id:'new',playerId:'other'};
 assert.equal(t.update('room',[old,own,msg],'me'),1);
 assert.equal(t.update('room',[old,own,msg],'me'),1);
 t.read();assert.equal(t.count,0);
 assert.equal(t.update('room',[old,own,msg,{id:'visible',playerId:'other'}],'me',true),0);
 assert.equal(t.update('new-room',[{id:'history',playerId:'other'}],'me'),0);
});
