// WebXR through Meta's IWER emulator. This proves the session, stereo
// rendering, input mapping and menus. It says nothing about headset speed.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {after,before,test} from 'node:test';
import {start} from '../chrome.mjs';

const iwer=createRequire(import.meta.url).resolve('iwer/build/iwer.min.js');
let app,page;
const state=()=>page.evaluate(()=>({...shiftDesk.sim.state,notes:0,xr:!!shiftDesk.display.xr,mode:shiftDesk.sim.options.mode,page:shiftDesk.hud.vrPage?.index??null,receipt:shiftDesk.session.receipt}));
const pad=(hand,change,ms=300)=>page.evaluate(async([hand,change,ms])=>{
  const c=device.controllers[hand];
  for(const [k,v] of Object.entries(change.buttons??{}))c.updateButtonValue(k,v);
  if(change.stick)c.updateAxes('thumbstick',...change.stick);
  if(change.at)c.position.set(...change.at);
  await new Promise(ok=>setTimeout(ok,ms));
},[hand,change,ms]);
const press=async(hand,button)=>{await pad(hand,{buttons:{[button]:1}},160);await pad(hand,{buttons:{[button]:0}},260)};

before(async()=>{
  app=await start({width:1280,height:720});page=app.page;
  await page.addInitScript({path:iwer});
  await page.addInitScript(()=>{
    const d=window.device=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:true});
    d.installRuntime({forceInstall:true});d.position.set(0,1.2,0);
    d.controllers.left.position.set(-.3,.9,-.3);d.controllers.right.position.set(.3,.9,-.3);
  });
  await page.goto(app.origin+'/play.html');
  await page.waitForFunction(()=>window.shiftDesk?.vr&&shiftDesk.desk.visible,null,{timeout:60000});
});
after(()=>app?.close());

test('the desk starts an immersive session in one click',async()=>{
  await page.click('[data-do=xr]');
  await page.waitForFunction(()=>shiftDesk.display.xr&&shiftDesk.started&&shiftDesk.sim.state.time>.4,null,{timeout:20000});
  const s=await state();
  assert.equal(s.xr,true);assert.equal(s.paused,0);
  assert.ok(s.draws>20&&s.instances>500);
});

test('the left stick drives and the right stick lifts',async()=>{
  const from=await state();
  await pad('left',{stick:[0,-1]},900);await pad('left',{stick:[0,0]},400);
  await pad('right',{stick:[0,-1]},900);await pad('right',{stick:[0,0]},300);
  const to=await state();
  assert.ok(to.z<from.z-.4,`Truck moved ${from.z-to.z} m`);
  assert.ok(to.lift>from.lift+.2,`Forks rose ${to.lift-from.lift} m`);
});

// Put a tracked grip, or a bare hand's pinch, at a point in the cab.
// Points are metres from the cab origin and assume a freshly centred seat.
const touch=(kind,hand,at)=>page.evaluate(async([kind,hand,at])=>{
  const wait=()=>new Promise(ok=>setTimeout(ok,120));
  const b=()=>shiftDesk.sim.x.input,base=80+232*(hand==='left'?0:1);
  const where=()=>kind==='hands'?[0,1,2].map(i=>(b()[base+32+4*8+i]+b()[base+32+9*8+i])/2):[...b().slice(base+8,base+11)];
  const seat=[0,1.53,.2],head=device.position,want=[head.x+at[0]-seat[0],head.y+at[1]-seat[1],head.z+at[2]-seat[2]];
  const c=device[kind][hand];
  for(let i=0;i<4;i++){
    const now=where();
    c.position.set(c.position.x+want[0]-now[0],c.position.y+want[1]-now[1],c.position.z+want[2]-now[2]);
    await wait();
  }
  return Math.hypot(...where().map((x,i)=>x-want[i]));
},[kind,hand,at]);
const rim=angle=>[.205*Math.cos(angle),1.13-.205*Math.sin(angle)*Math.sin(.65),-.32+.205*Math.sin(angle)*Math.cos(.65)];

test('gripping the wheel steers and letting go releases it',async()=>{
  await pad('left',{buttons:{thumbstick:1}},160);await pad('left',{buttons:{thumbstick:0}},200);
  assert.ok(await touch('controllers','right',rim(0))<.02);
  await pad('right',{buttons:{squeeze:1}},200);
  await touch('controllers','right',rim(.65));
  assert.ok(Math.abs((await state()).steer-.5)<.12,`Steer ${(await state()).steer}`);
  await touch('controllers','right',rim(-.65));
  assert.ok((await state()).steer<-.35);
  await pad('right',{buttons:{squeeze:0}},900);
  assert.ok(Math.abs((await state()).steer)<.1);
});

test('gripping the lift lever raises the forks',async()=>{
  const from=await state();
  await touch('controllers','right',[.395,1.01,-.17]);
  await pad('right',{buttons:{squeeze:1}},150);
  await touch('controllers','right',[.395,1.01,-.09]);await pad('right',{},500);
  const up=await state();
  assert.ok(up.lift>from.lift+.25,`Forks rose ${up.lift-from.lift} m`);
  await pad('right',{buttons:{squeeze:0}},500);
  const rest=await state();await pad('right',{},400);
  assert.ok(Math.abs((await state()).lift-rest.lift)<.01,'The lever returns to neutral');
});

test('bare hands can pinch the pedal pads',async()=>{
  const from=await state();
  await page.evaluate(()=>{device.primaryInputMode='hand'});
  await page.waitForFunction(()=>shiftDesk.sim.x.input[80]===2,null,{timeout:5000});
  assert.ok(await touch('hands','left',[-.365,.901,.015])<.03);
  await page.evaluate(()=>device.hands.left.updatePinchValue(1));await pad('left',{},900);
  const to=await state();
  await page.evaluate(()=>device.hands.left.updatePinchValue(0));await pad('left',{},300);
  await page.evaluate(()=>{device.primaryInputMode='controller'});await pad('left',{},400);
  assert.ok(to.speed<-.2||to.z>from.z+.2,`Reverse pad: speed ${to.speed}, moved ${to.z-from.z} m`);
});

test('B opens the pause panel and closes it again',async()=>{
  await press('right','b-button');assert.equal((await state()).paused,1);
  await press('right','b-button');assert.equal((await state()).paused,0);
});

test('a finished shift is settled and offers more work without leaving VR',async()=>{
  await page.evaluate(()=>shiftDesk.sim.command('finish'));
  await page.waitForFunction(()=>shiftDesk.session.receipt,null,{timeout:15000});
  assert.match(await page.evaluate(()=>shiftDesk.receiptLine()),/^Net pay \$/);
  // Panel buttons arrive as action numbers. 14 is "More shifts".
  await page.evaluate(()=>shiftDesk.headset(14));
  assert.equal((await state()).page,0);
  await page.evaluate(()=>shiftDesk.headset(12));
  await page.waitForFunction(()=>shiftDesk.started&&!shiftDesk.busy&&shiftDesk.sim.options.mode===2&&shiftDesk.sim.state.time>.2,null,{timeout:20000});
  assert.equal((await state()).xr,true);
});

test('leaving VR returns to a paused desk on the same shift',async()=>{
  await page.evaluate(()=>shiftDesk.display.xr.session.end());
  await page.waitForFunction(()=>!shiftDesk.display.xr&&shiftDesk.desk.visible);
  assert.equal(await page.locator('[data-do=resume]').count(),1);
  assert.deepEqual(app.errors,[]);
});
