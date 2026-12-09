import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function classicV2(){'),source.indexOf('function table(){'));
function render(overrides={}){
 const out={};const noop=()=>{};const classes={toggle:noop,add:noop};
 const reaction={classList:classes};
 const board={querySelector:()=>({remove:noop}),insertAdjacentHTML:(_,html)=>out.html=html,classList:classes,append:()=>out.overlay=true};
 const footer={replaceChildren:()=>out.docked=true,classList:classes};
 const hand={style:{setProperty:(_,v)=>out.rows=v},querySelectorAll:()=>[]};
 const state={players:['a','b','c','d'].map(id=>({id,name:id,alive:true,count:10})),me:'a',turn:'b',direction:1,owed:1,phase:'playing',hand:Array(10).fill({}),...overrides};
 const app={querySelector:s=>s==='.table-surface'?board:s==='.hand'?hand:s==='.hand-controls'?footer:s==='.hand-label'?{remove:noop}:state.pending?reaction:null};
 vm.runInNewContext(fn+';classicV2();',{app,state,avatar:()=>'',esc:x=>x});return out;
}
test('Classic V2 includes own seat and follows direction, elimination and extra turns',()=>{
 assert.match(render().html,/a · YOU/);
 assert.match(render().html,/>c<\/strong><span>10 cards<\/span><small class="next-seat">NEXT/);
 assert.match(render({direction:-1}).html,/a · YOU<\/strong><span>10 cards<\/span><small class="next-seat">NEXT/);
 const players=['a','b','c','d'].map(id=>({id,name:id,alive:id!=='c',count:10}));
 assert.match(render({players}).html,/>d<\/strong><span>10 cards<\/span><small class="next-seat">NEXT/);
 assert.match(render({owed:2}).html,/ANOTHER TURN/);
 assert.doesNotMatch(render({phase:'finished'}).html,/>NEXT</);
});
test('reaction prompts dock without changing hand grid; private choices overlay board',()=>{
 assert.equal(render().rows,2);
 assert.equal(render({pending:{kind:'reaction'}}).rows,2);
 assert.equal(render({pending:{kind:'reaction'}}).docked,true);
 assert.equal(render({pending:{kind:'favor'}}).docked,true);
 assert.equal(render({pending:{kind:'alter'}}).overlay,true);
 assert.equal(render({hand:Array(21).fill({})}).rows,5);
});
