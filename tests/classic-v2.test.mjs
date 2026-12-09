import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function classicV2(){'),source.indexOf('function table(){'));
function render(overrides={}){
 const out={};const noop=()=>{};const classes={toggle:noop,add:noop};
 const reaction={classList:classes};
 const board={querySelector:()=>({remove:noop}),insertAdjacentHTML:(_,html)=>out.html=html,classList:classes,style:{setProperty:()=>{}},append:()=>out.overlay=true};
 const footer={replaceChildren:()=>out.docked=true,classList:classes};
 const slots=Array.from({length:overrides.hand?.length??10},()=>({values:{},style:{setProperty(k,v){this.owner.values[k]=v;}}}));slots.forEach(s=>s.style.owner=s);out.slots=slots;
 const hand={style:{setProperty:(_,v)=>out.rows=v},querySelectorAll:s=>s==='.hand-slot'?slots:[]};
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
 assert.equal(render({hand:Array(21).fill({})}).rows,3);
});

test('four corner seats and static arrows replace moving paths',()=>{
 const html=render().html;
 for(const corner of ['left:22%;top:85%','left:22%;top:17%','left:78%;top:17%','left:78%;top:85%'])assert.ok(html.includes(corner));
 assert.match(html,/static-turn-arrows/);assert.doesNotMatch(html,/turn-routes|current-route/);
});

test('all 10 cards keep individual visible positions in two overlapping rows',()=>{
 const r=render();assert.equal(r.slots.length,10);assert.equal(r.rows,2);
 assert.deepEqual(Array.from(r.slots,s=>s.values['--row']),[0,0,0,0,0,1,1,1,1,1]);
 assert.deepEqual(Array.from(r.slots.slice(0,5),s=>s.values['--spread']),[0,.25,.5,.75,1]);
 for(const count of [1,9,16,21,40]){const r=render({hand:Array(count).fill({})});assert.equal(r.slots.length,count);for(const s of r.slots){assert.ok(s.values['--spread']>=0&&s.values['--spread']<=1);assert.ok(s.values['--row']<r.rows);}}
});
