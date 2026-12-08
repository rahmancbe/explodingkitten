import test from 'node:test';
import assert from 'node:assert/strict';
import {createPractice} from '../public/practice/adapter.mjs';
test('practice is playable, resumes privately, and resets without a server',()=>{
 const saved=new Map();globalThis.sessionStorage={getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)};
 const practice=createPractice();let state=practice.request();assert.equal(state.players.length,4);assert.equal(state.phase,'playing');assert.equal(state.ranked,false);assert.equal(state.hand.length,8);
 const original=state.hand.map(c=>c.id);assert.deepEqual(createPractice(true).request().hand.map(c=>c.id),original);
 state=practice.request({type:'draw'});assert.ok(state.hand.length>=8);assert.ok(state.revision>0);
 state=practice.request({type:'end-game',confirmed:true});assert.equal(state.phase,'lobby');assert.ok(state.players.every(p=>p.ready));
 state=practice.request({type:'start'});assert.equal(state.phase,'playing');assert.equal(state.hand.length,8);
 assert.deepEqual(practice.request({type:'leave'}),{left:true});assert.equal(saved.has('tabletop-practice-state'),false);
});
