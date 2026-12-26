// The shipped WebAssembly, without a browser. tests/routes.mjs plays every
// contract; this suite checks the promises the page relies on.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {sites} from '../content/dispatch.mjs';
import {addBills,billLabel,decode,empty,settle,shiftOptions} from '../web/game/progress.mjs';
import {Shift,controls,modes,outcomes} from '../web/game/simulation.mjs';

const wasm=await WebAssembly.compile(readFileSync(new URL('../web/shift.wasm',import.meta.url)));
const json=f=>JSON.parse(readFileSync(new URL('../content/'+f,import.meta.url)));
const fleet=json('fleet.json'),cargo=json('cargo.json');
const run=(options,frames,input={},each)=>{
  const g=new Shift(wasm,options);
  try{Object.assign(g.players[0],input);for(let i=0;i<frames;i++){g.flat(1/90);each?.(g.state,g)}return {...g.state,notes:[]}}finally{g.free()}
};
const wreck={mode:modes.destruction,seed:18,quality:1,limit:86};

test('the same inputs cause the same accident',()=>{
  const a=run(wreck,360,{gas:1}),b=run(wreck,360,{gas:1});
  assert.ok(a.gross>0&&a.racks>0);assert.deepEqual(a,b);
});

test('clocking out from the desk mid-claim closes the replay and ledger',t=>{
  const g=new Shift(wasm,wreck),s=g.flat(0),bills=[];
  t.after(()=>g.free());
  function frame(){g.flat(1/90);addBills(bills,s)}
  g.players[0].gas=1;
  for(let i=0;i<600&&s.due<=0;i++)frame();
  g.clear();g.command('hold',1);frame();
  assert.ok(s.paused&&s.due>s.time&&s.gross>0);
  const first=s.gross;
  g.command('finish');g.command('hold',0);
  for(let i=0;i<540;i++)frame();
  assert.equal(outcomes[s.result],'left');
  assert.ok(s.due<0&&s.saved>0&&!s.replaying);
  assert.ok(s.gross>first,'The rest of the incident is included');
  assert.equal(s.gross,bills.reduce((sum,n)=>sum+n.amount,0));
  assert.equal(s.claims,bills.length);
});

test('frame rate does not change the outcome',()=>{
  const at=hz=>{const g=new Shift(wasm,{...wreck});g.players[0].gas=1;for(let i=0;i<hz*3;i++)g.flat(1/hz);const s={...g.state};g.free();return s};
  const a=at(90),b=at(30);
  assert.ok(Math.abs(a.z-b.z)<.02,`${a.z} and ${b.z}`);assert.equal(a.gross,b.gross);
});

test('slow motion slows the warehouse, never the picture',()=>{
  const g=new Shift(wasm,{...wreck}),at=[];g.players[0].gas=1;
  for(let i=0;i<360;i++){const s=g.flat(1/90);at.push([s.time,s.earX,s.earZ])}g.free();
  const step=at.slice(1).map((p,i)=>Math.hypot(p[1]-at[i][1],p[2]-at[i][2])),from=at.findIndex((p,i)=>i&&p[0]===at[i-1][0]);
  assert.ok(from>0,'Something expensive broke');
  assert.ok(at[from+60][0]-at[from][0]<.32,'Two thirds of a second takes under a third');
  assert.ok(at.at(-1)[0]-at.at(-91)[0]>.95,'Back to full speed afterwards');
  // Physics steps now arrive every third frame. The view still moves on every one.
  const slow=step.slice(from+14,from+50);
  assert.ok(Math.min(...slow)>.8*Math.max(...slow),`Frames moved ${Math.min(...slow)} to ${Math.max(...slow)} m`);
});

test('a full fragment pool survives two slowdowns and returns to normal speed',t=>{
  const g=new Shift(wasm,{...wreck,quality:2,limit:168,surprises:false}),s=g.flat(1/90);
  t.after(()=>g.free());
  g.view.auto=false;g.players[0].gas=1;
  let peak=0,last=-100,spells=0;
  for(let f=0;f<990;f++){
    const before=s.time;
    g.flat(1/90);
    if(s.time===before){if(f-last>90)spells++;last=f}
    assert.ok(Number.isFinite(s.earX+s.earY+s.earZ)&&s.time>=before);
    assert.equal(s.dropped,0);
    peak=Math.max(peak,s.fragments);
  }
  assert.equal(peak,168);assert.equal(spells,2);
  assert.ok(s.racks>=15&&s.broken>=80&&s.saved>0);
  const then=s.time;
  for(let i=0;i<90;i++)g.flat(1/90);
  assert.ok(Math.abs(s.time-then-1)<.001);
});

test('braking into a level pickup and carrying low never earn a rescue bonus',t=>{
  const g=new Shift(wasm,{surprises:false}),s=g.flat(0);
  t.after(()=>g.free());
  function go(input,n,done=()=>false){
    Object.assign(g.players[0],controls(),input);
    let peak=0;
    for(let i=0;i<n&&!done();i++){g.flat(1/90);peak=Math.max(peak,s.nerve)}
    return peak;
  }
  go({gas:1},400,()=>s.phase===1);
  assert.ok(go({rise:1},90,()=>s.lift>.38)<.2,'The approach was unloaded');
  assert.ok(s.lifted&&s.engaged);
  go({},45);
  assert.ok(go({gas:1},700,()=>s.inside&&s.pz<s.tz+.2)<.62);
  assert.ok(go({},150)<.62);assert.ok(s.inside);
  assert.equal(s.saves,0);assert.equal(s.gross,0);
});

test('a load that nearly leaves is felt coming, and paid for if it stays',()=>{
  const g=new Shift(wasm,{mode:modes.career,surprises:false}),p=g.players[0],s=g.flat(0);
  const go=(input,frames,done=()=>false)=>{Object.assign(p,controls(),input);let peak=0;for(let i=0;i<frames&&!done();i++){g.flat(1/90);peak=Math.max(peak,s.nerve)}return peak};
  assert.equal(go({gas:1},900,()=>s.phase===1),0,'Nothing to lose yet');
  go({},45);go({rise:1},900,()=>s.lift>1.5);go({},90);
  assert.ok(s.nerve<.2,'Sitting still is calm');assert.equal(s.lifted,1);
  const bonus=s.bonus;assert.ok(go({gas:-1,turn:-1},190)<.7);assert.ok(go({gas:1,turn:1},60)>.72,'A hard reversal is not');
  go({gas:.3},300);
  assert.equal(s.saves,1);assert.ok(s.bonus>=bonus+40);assert.equal(s.gross,0);assert.ok(s.nerve<.2);g.free();
});

test('every vehicle boots, drives and lifts within its mast',()=>{
  for(let vehicle=0;vehicle<fleet.length;vehicle++) {
    let from;const s=run({mode:modes.build,layout:1,vehicle},240,{gas:-.5,rise:1},q=>{from??=q.z});
    assert.equal(s.vehicle,vehicle);assert.ok(s.z>from+1,fleet[vehicle].name);
    assert.ok(s.lift>.2&&s.lift<=fleet[vehicle].height+.02,fleet[vehicle].name+' '+s.lift);
  }
});

test('every site boots in every mode with finite telemetry',()=>{
  for(const mode of Object.values(modes))for(let site=0;site<sites.length;site++)
    run({mode,site,seed:7},6,{gas:.4},s=>{for(const [k,v] of Object.entries(s))if(typeof v==='number')assert.ok(Number.isFinite(v),`${k} in ${mode}/${site}`)});
});

test('heavy daily freight comes with a truck that can lift it',()=>{
  let swapped=0;
  for(let i=0;i<120;i++) {
    const d=new Date(Date.UTC(2027,0,1+i*3)).toISOString().slice(0,10),q=run(shiftOptions(empty(),fleet,{mode:modes.daily},d),1);
    assert.ok(fleet[q.vehicle].capacity>=cargo[q.cargo].mass,`${d}: ${cargo[q.cargo].name}`);
    if(cargo[q.cargo].mass>fleet[0].capacity){swapped++;assert.notEqual(q.vehicle,0)}
  }
  assert.ok(swapped>0,'The sample includes freight Old Reliable cannot lift');
});

test('small trucks are swapped before a contract they cannot lift',()=>{
  for(const site of [4,8])for(const vehicle of [6,7]) {
    const s=run(shiftOptions(empty(),fleet,{mode:modes.precision,site,vehicle},'2026-12-24',18),1);
    assert.ok(fleet[s.vehicle].capacity>=cargo[s.cargo].mass+20,`Site ${site}, vehicle ${vehicle}`);
  }
});

test('precision ends on the first claim',()=>{
  let bills=0;const s=run({mode:modes.precision,site:3,vehicle:9},900,{gas:1},q=>{bills+=q.notes.filter(n=>n.amount>0).length});
  if(s.gross)assert.equal(outcomes[s.result],'damage');else assert.equal(bills,0);
});

test('a tilted glassware crash bills the wall and the lost load once, through a replacement and reload',t=>{
  const options={mode:modes.career,site:0,vehicle:0,seed:18,surprises:false};
  const g=new Shift(wasm,options),s=g.flat(0),bills=[];
  t.after(()=>g.free());
  g.view.auto=false;
  function drive(input,n,done=()=>false){
    Object.assign(g.players[0],controls(),input);
    for(let i=0;i<n&&!done();i++){g.flat(1/90);addBills(bills,s)}
  }
  drive({gas:1},260,()=>s.phase===1);drive({},45);
  drive({rise:1},260,()=>s.lift>1.5);drive({},45);
  drive({tilt:1},30);drive({},36);
  assert.ok(s.tilt>.08&&s.engaged);
  drive({gas:-1},800,()=>s.phase===5);drive({},90);
  assert.equal(s.phase,5);
  assert.deepEqual(bills.map(b=>billLabel(b,cargo)),['Warehouse repairs','Antique Glassware']);
  assert.equal(bills[1].amount,cargo[0].cost);
  assert.equal(s.claims,2);
  const gross=s.gross;
  assert.equal(gross,bills[0].amount+bills[1].amount);
  g.map(kind=>assert.ok(kind>0));
  g.command('reissue');g.command('reissue');drive({},145);
  assert.equal(s.rescue,1);assert.equal(s.penalty,150);
  assert.equal(s.gross,gross);assert.equal(s.phase,0);
  drive({gas:1},260,()=>s.phase===1);drive({},45);
  drive({rise:1},48);drive({},45);
  assert.ok(s.engaged&&s.lifted&&s.load>58);
  g.command('finish');drive({},1);
  const p=empty();
  settle(p,{key:'breakage',options:g.options},s,bills);
  const [report]=decode(JSON.parse(JSON.stringify(p))).history;
  assert.equal(report.gross,gross);
  assert.deepEqual(report.bills,bills);
});

test('replays record, seek, change angle and return to the same shift',()=>{
  const g=new Shift(wasm,{...wreck});g.view.auto=false;g.players[0].gas=1;
  try {
    for(let i=0;i<600&&!g.state.saved;i++)g.flat(1/90);
    Object.assign(g.players[0],{gas:0});
    assert.ok(g.state.saved>0);
    const before={x:g.state.x,z:g.state.z,gross:g.state.gross,time:g.state.time};
    g.command('replay');g.flat(1/90);assert.equal(g.state.replaying,1);assert.ok(g.state.frames>30);
    g.command('seek',.5);g.flat(0);assert.ok(Math.abs(g.state.cursor/g.state.frames-.5)<.05);
    g.command('angle',2);g.flat(0);assert.equal(g.state.angle,2);
    for(let i=0;i<30;i++)g.flat(1/90);
    g.command('live');g.flat(0);
    assert.equal(g.state.replaying,0);
    for(const k of Object.keys(before))assert.equal(g.state[k],before[k],k);
  } finally {g.free()}
});

test('the sandbox places, limits and undoes pieces',()=>{
  const g=new Shift(wasm,{mode:modes.build,layout:1});
  try {
    const live=()=>{let n=0;g.map(()=>n++);return n};
    g.flat(0);const start=live();
    g.command('place',1,{id:0,x:4,y:0,z:-3,yaw:0});g.flat(0);assert.equal(g.state.signal,1);assert.ok(live()>start);
    g.command('undo');g.flat(0);assert.equal(g.state.signal,3);assert.equal(live(),start);
    let refused=0;for(let i=0;i<100;i++){g.command('place',5,{x:-9+i%10*2,y:0,z:-15+Math.floor(i/10)*2.6,yaw:0});g.flat(0);refused+=g.state.signal===2}
    assert.ok(refused>=10,'The floor has a limit');
  } finally {g.free()}
});

test('a long shift keeps memory bounded',()=>{
  const g=new Shift(wasm,{...wreck,quality:2,limit:200});
  try {
    g.players[0].gas=1;for(let i=0;i<600;i++)g.flat(1/90);
    const early=g.x.buffer.byteLength;
    for(let i=0;i<5400;i++){g.players[0].gas=Math.sin(i/70);g.players[0].turn=Math.cos(i/110);g.flat(1/90)}
    assert.ok(g.x.buffer.byteLength<=early*1.5,`${early} then ${g.x.buffer.byteLength}`);
  } finally {g.free()}
});
