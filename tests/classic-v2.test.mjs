import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../public/app.js',import.meta.url),'utf8');
const fn=source.slice(source.indexOf('function classicV2(){'),source.indexOf('function table(){'));
function render(overrides={},mobile=false){
 const out={};const noop=()=>{};const classes={toggle:noop,add:noop};
 const reaction={classList:classes};
 const board={querySelector:()=>({remove:noop}),insertAdjacentHTML:(_,html)=>out.html=html,classList:classes,style:{setProperty:()=>{}},append:()=>out.overlay=true};
 const footer={replaceChildren:()=>out.docked=true,classList:classes};
 const slots=Array.from({length:overrides.hand?.length??10},()=>({values:{},style:{setProperty(k,v){this.owner.values[k]=v;}}}));slots.forEach(s=>s.style.owner=s);out.slots=slots;
 const hand={style:{setProperty:(_,v)=>out.rows=v},querySelectorAll:s=>s==='.hand-slot'?slots:[]};
 const state={players:['a','b','c','d'].map(id=>({id,name:id,alive:true,count:10})),me:'a',turn:'b',direction:1,owed:1,phase:'playing',hand:Array(10).fill({}),...overrides};
 const app={querySelector:s=>s==='.table-surface'?board:s==='.hand'?hand:s==='.hand-controls'?footer:s==='.hand-label'?{remove:noop}:state.pending?reaction:null};
 vm.runInNewContext(fn+';classicV2();',{app,state,portraits:{face:()=>""},phone:{matches:mobile},phoneTable:()=>out.mobile=true,avatar:()=>'',esc:x=>x});return out;
}
test('Classic V2 includes own seat and follows direction, elimination and extra turns',()=>{
 assert.match(render().html,/a · YOU/);
 assert.match(render().html,/>c<\/strong><span>10 cards<\/span><small class="next-seat">NEXT/);
 assert.match(render({direction:-1}).html,/a · YOU<\/strong><span>10 cards<\/span><small class="next-seat">NEXT/);
 const players=['a','b','c','d'].map(id=>({id,name:id,alive:id!=='c',count:10}));
 assert.match(render({players}).html,/>d<\/strong><span>10 cards<\/span><small class="next-seat">NEXT/);
 assert.match(render({owed:2}).html,/2 turns left/);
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

test('Classic V2 tracks attack debt on just the affected seat through its final turn',()=>{
 for(const owed of [2,4,3,2,1]){
  const turn=owed===4?'c':'a';
  const html=render({turn,attacked:true,owed}).html;
  assert.equal(html.split('class="attack-avatar"').length-1,1);
  const seat=html.split('data-motion-player="'+turn+'"')[1].split('data-motion-player')[0];
  assert.ok(seat.includes('aria-hidden="true">'+owed+'</b>'));
  assert.ok(seat.includes(owed+(owed===1?' turn left':' turns left')));
  assert.ok(seat.includes('10 cards'));
  assert.equal(html.includes('>NEXT<'),owed===1);
 }
 assert.doesNotMatch(render().html,/attack-avatar/);
 assert.doesNotMatch(render({phase:'finished',owed:3,attacked:true}).html,/attack-avatar/);
});
test('phone hands have unique visible positions and stable rows across reactions',()=>{
 for(const length of [1,4,8,10,16,24,40,80,120]){
  const hand=Array(length).fill({});
  const regular=render({hand},true),reaction=render({hand,pending:{kind:'reaction'}},true);
  assert.ok(regular.mobile && reaction.docked);
  assert.equal(regular.rows,reaction.rows);
  const positions=({slots})=>slots.map(({values:v})=>{
   assert.ok(v['--row']>=0 && v['--row']<regular.rows);
   assert.ok(v['--spread']>=0 && v['--spread']<=1);
   return [v['--row'],v['--spread']].join('/');
  });
  assert.equal(new Set(positions(regular)).size,length);
  assert.deepEqual(positions(regular),positions(reaction));
 }
});

test('Nope controls distinguish a defender from another player who can restore the action',()=>{
 const dock=source.slice(source.indexOf('function socialReactionDock('),source.indexOf('function reaction()'));
 function controls(me){
  const buttons={};
  const p={passed:['defender'],lastNopeBy:'defender',effect:'pair',nopes:1,actor:'player',target:'defender'};
  const html=vm.runInNewContext(dock+';socialReactionDock(p,true)',{
   p,state:{me},esc:x=>x,pname:x=>x,avatar:()=>'',my:()=>({alive:true}),
   btn:(label,action,disabled)=>{buttons[action]={label,disabled};return '';}
  });
  assert.match(html,/Canceled/);
  return buttons;
 }
 assert.deepEqual(controls('defender').nope,{label:'Nope played',disabled:true});
 assert.deepEqual(controls('player').nope,{label:'Counter Nope',disabled:false});
 assert.equal(controls('player').pass.label,'Keep canceled');
});

test('multiplayer #room and practice #table both enable feedback on the visible game table',()=>{
 const setup=source.slice(source.indexOf('const tableVisible='),source.indexOf('\n',source.indexOf('const classicMotion=')));
 const context={location:{hash:'#room'},document:{hidden:false},app:{querySelector:selector=>selector==='.table-page'},
  createClassicMotion:options=>options,layoutTheme:'classic2',gentleMotion:true,cardHTML:()=>''};
 const options=vm.runInNewContext(setup+'\nclassicMotion',context);
 for(const hash of ['#room','#table']){
  context.location.hash=hash;
  assert.equal(options.tableVisible(),true);
  assert.equal(options.enabled(),true);
 }
 context.gentleMotion=false;
 assert.equal(options.enabled(),false);
 assert.equal(options.tableVisible(),true);
 context.document.hidden=true;
 assert.equal(options.tableVisible(),false);
 context.document.hidden=false;
 context.app.querySelector=()=>null;
 assert.equal(options.tableVisible(),false);
});
