// WebXR through Meta's IWER emulator. This proves the session, stereo
// rendering, every hand interaction and the whole of Orientation. It says
// nothing about headset speed or about how any of it feels.
import assert from 'node:assert/strict';
import {after,describe,test} from 'node:test';
import {spot,wear} from './headset.mjs';

const cards=me=>me.page.evaluate(()=>shiftDesk.paper.dealt.length);

describe('a first shift with controllers',()=>{
  let me;
  after(()=>me?.leave());

  test('one click leads straight into Orientation',async()=>{
    me=await wear();await me.enter();
    const s=await me.state();
    assert.equal(s.lessonOn,true);assert.equal(s.lesson,1);assert.equal(s.paused,1,'The engine is off until somebody turns the key');
    assert.ok(s.draws>20&&s.instances>500);
  });

  test('the seat is fitted to the driver and remembered',async()=>{
    await me.press('right','trigger');await me.lesson(2);await me.wait(900);
    await me.measure();await me.lesson(3);
    const s=await me.state(),saved=await me.page.evaluate(()=>[shiftDesk.profile.height,shiftDesk.profile.depth]);
    assert.ok(Math.abs(s.seatUp)>.05&&Math.abs(s.seatUp-saved[0])<.01,`Seat ${s.seatUp}, saved ${saved[0]}`);
    assert.ok(Math.abs(s.seatBack-saved[1])<.01);
  });

  test('key, horn, wheel and levers are all worked by hand',async()=>{
    await me.wait(1200);await me.turnKey();await me.lesson(4);assert.equal((await me.state()).paused,0);
    await me.wait(300);await me.smack();await me.lesson(5);await me.wait(900);
    await me.to('right',spot.rim(0));await me.to('left',spot.rim(Math.PI));await me.close('right');await me.close('left');
    for(const a of [-.4,-.8,-1.1,-.4,.2,.7,1.1]){await me.to('right',spot.rim(a));await me.to('left',spot.rim(Math.PI+a))}
    await me.wait(300);await me.close('right',false);await me.close('left',false);await me.lesson(6);
    await me.to('right',[.45,1.15,-.05]);await me.wait(1200);
    await me.lever('left',spot.drive,-1,()=>shiftDesk.sim.state.z<9.7);await me.lesson(7);await me.wait(1100);
    await me.lever('left',spot.drive,1,()=>shiftDesk.sim.state.z>12.35);await me.lesson(8);await me.wait(1100);
    await me.lever('right',spot.lift,1,()=>shiftDesk.sim.state.lesson>8||shiftDesk.sim.state.meter>=1);await me.lesson(9);
    await me.lever('right',spot.lift,-1,()=>shiftDesk.sim.state.lesson>9||shiftDesk.sim.state.meter>=1);await me.lesson(10);
  });

  test('a box is collected and delivered',async()=>{
    await me.wait(900);
    await me.lever('left',spot.drive,-1,()=>shiftDesk.sim.state.meter>=1&&shiftDesk.sim.state.lesson===10);await me.lesson(11);
    await me.lever('right',spot.lift,1,()=>shiftDesk.sim.state.lift>.42);await me.lesson(12);await me.wait(900);
    await me.lever('left',spot.drive,-1,()=>shiftDesk.sim.state.inside,25000);await me.lesson(13);
    await me.lever('right',spot.lift,-1,()=>shiftDesk.sim.state.lesson>13||shiftDesk.sim.state.meter>=1);await me.lesson(14);
    await me.lever('left',spot.drive,1,()=>shiftDesk.sim.state.delivered>0);await me.lesson(15);
  });

  test('the driver climbs out, walks, throws a pin and climbs back in',async()=>{
    await me.to('right',[.45,1.15,-.05]);await me.wait(1200);await me.out();await me.lesson(16);await me.wait(1100);
    const s=await me.state();assert.ok(s.standY+1.2>1.5,`Eyes ${s.standY+1.2} m from the floor`);
    await me.stick('left',-.38,-.92);await me.until(()=>shiftDesk.sim.state.lesson>16||shiftDesk.sim.state.meter>=1);await me.stick('left',0,0);await me.lesson(17);await me.wait(400);
    await me.page.evaluate(()=>{for(const h of ['left','right'])device.controllers[h].quaternion.set(-.21,0,0,.978)});await me.wait(250);
    assert.equal((await me.state()).near,15);await me.close('right');await me.until(()=>shiftDesk.sim.state.carried>1);await me.wait(500);
    await me.fling('right');await me.lesson(18);await me.wait(1100);
    await me.press('left','y-button');await me.until(()=>!shiftDesk.sim.state.foot);
    await me.until(()=>shiftDesk.session.receipt,null,15000);
    assert.equal(await me.page.evaluate(()=>shiftDesk.profile.trained),true);
  });

  test('a ticket in the time clock starts the first real job',async()=>{
    await me.wait(1300);await me.page.evaluate(()=>shiftDesk.sim.command('center'));await me.wait(200);
    await me.to('right',[-.063,1.507,-.40]);await me.button('right','trigger',1);await me.wait(200);
    await me.to('right',[.2,1.45,-.38]);await me.to('right',[.352,1.72,-.47]);await me.wait(260);await me.button('right','trigger',0);
    await me.until(()=>!shiftDesk.sim.options.lesson&&shiftDesk.started&&!shiftDesk.busy,null,20000);
    await me.wait(500);const s=await me.state();assert.equal(s.mode,0);assert.equal(s.paused,1,'The next job waits for the key');assert.equal(await cards(me),4);
  });

  test('leaving VR returns to a paused desk on the same shift',async()=>{
    await me.page.evaluate(()=>shiftDesk.display.xr.session.end());
    await me.until(()=>!shiftDesk.display.xr&&shiftDesk.desk.visible);
    assert.equal(await me.page.locator('[data-do=resume]').count(),1);assert.deepEqual(me.app.errors,[]);
  });
});

describe('bare hands',()=>{
  let me;
  after(()=>me?.leave());

  test('a pinch settles, fits and starts the truck',async()=>{
    me=await wear();await me.bare();await me.enter();
    assert.equal(await me.page.evaluate(()=>shiftDesk.sim.x.input[80]),2);
    await me.close('right');await me.close('right',false);await me.lesson(2);await me.wait(900);
    await me.measure();await me.lesson(3);await me.wait(1200);await me.turnKey();await me.lesson(4);assert.equal((await me.state()).paused,0);
  });

  test('hands smack the horn, turn the wheel and drive',async()=>{
    await me.wait(400);await me.smack();await me.lesson(5);await me.wait(900);
    await me.to('left',spot.rim(Math.PI));await me.to('right',spot.rim(0));await me.close('left');await me.close('right');
    for(const a of [-.4,-.8,-1.1,-.4,.2,.7,1.1]){await me.to('left',spot.rim(Math.PI+a));await me.to('right',spot.rim(a))}
    await me.wait(300);await me.close('left',false);await me.close('right',false);await me.lesson(6);await me.wait(1200);
    const from=(await me.state()).z;await me.lever('left',spot.drive,-1,()=>shiftDesk.sim.state.z<9.7);
    assert.ok((await me.state()).z<from-1);assert.deepEqual(me.app.errors,[]);
  });
});

for(const left of [false,true])describe(left?'a left-handed yard':'the yard on foot',()=>{
  let me,hand=left?'left':'right';
  after(()=>me?.leave());

  test('sticks still drive once the key is on',async()=>{
    me=await wear();
    await me.page.evaluate(left=>{Object.assign(shiftDesk.profile,{trained:true,left});shiftDesk.selection={mode:2,site:3,vehicle:0};shiftDesk.stale=true},left);
    await me.enter();let s=await me.state();assert.equal(s.paused,1);
    // B, or Y on the left hand of a left-handed cab, turns the key.
    await me.press(left?'left':'right',left?'y-button':'b-button');assert.equal((await me.state()).paused,0);
    const drives=left?'right':'left',lifts=left?'left':'right';
    await me.stick(drives,0,-1);await me.wait(700);await me.stick(drives,0,0);await me.stick(lifts,0,-1);await me.wait(700);await me.stick(lifts,0,0);await me.wait(700);
    const now=await me.state();assert.ok(now.z<s.z-.3,`Moved ${s.z-now.z} m`);assert.ok(now.lift>s.lift+.15,`Rose ${now.lift-s.lift} m`);
  });

  if(!left)test('the seat handle moves the seat and the setting is kept',async()=>{
    const from=await me.state();await me.to('right',spot.seat);assert.equal((await me.state()).near,14);await me.close('right');
    await me.page.evaluate(()=>{const p=device.controllers.right.position;p.set(p.x,p.y+.09,p.z)});await me.until(up=>shiftDesk.sim.state.seatUp>up,from.seatUp+.05);await me.close('right',false);await me.wait(700);
    const s=await me.state();assert.ok(s.seatUp>from.seatUp+.04,`Seat rose ${s.seatUp-from.seatUp} m`);
    assert.ok(Math.abs(await me.page.evaluate(()=>shiftDesk.profile.height)-s.seatUp)<.01);
  });

  test('walking stops at racks, turning snaps and teleporting lands',async()=>{
    await me.press(left?'right':'left',left?'b-button':'y-button');await me.until(()=>shiftDesk.sim.state.foot);await me.wait(500);
    await me.to('left',[-.25,1.15,-.25]);await me.to('right',[.25,1.15,-.25]);
    let s=await me.state();const yaw=s.standYaw;
    await me.stick('right',1,0);await me.wait(150);await me.stick('right',0,0);await me.wait(250);
    assert.ok(Math.abs(Math.abs((await me.state()).standYaw-yaw)-Math.PI/6)<.02);
    await me.stick('right',-1,0);await me.wait(150);await me.stick('right',0,0);await me.wait(250);
    await me.aim('right',[s.standX+(left?1.2:-1.2),0,s.standZ+.6]);await me.stick('right',0,-1);await me.wait(400);await me.stick('right',0,0);await me.wait(400);
    const t=await me.state();assert.ok(Math.hypot(t.standX-s.standX,t.standZ-s.standZ)>.4,'Teleport');
    // The front rack stands at x -1.39, z 3, and is 1.45 m deep.
    await me.walk(-1.39,5);await me.stick('left',0,-1);await me.wait(1500);await me.stick('left',0,0);await me.wait(100);
    s=await me.state();assert.ok(s.standZ>3.85&&s.standZ<4.3,`Stopped at z ${s.standZ}`);
  });

  test('a pin can be picked up and thrown',async()=>{
    await me.page.evaluate(h=>device.controllers[h].quaternion.set(-.5,0,0,.866),left?'right':'left');
    assert.ok(await me.walk(-4.4,10.4));await me.aim(hand,[-6,.7,9]);await me.close(hand);await me.wait(600);
    assert.ok(Math.abs((await me.state()).carried-2.1)<.01);await me.fling(hand);assert.equal((await me.state()).carried,0);
  });

  test('ending the shift outside puts the driver back in the seat with new tickets',async()=>{
    await me.page.evaluate(()=>shiftDesk.sim.command('finish'));
    await me.until(()=>shiftDesk.session.receipt&&!shiftDesk.sim.state.foot,null,15000);await me.wait(400);
    assert.match(await me.page.evaluate(()=>shiftDesk.receiptLine()),/^Net pay \$/);
    assert.ok(await cards(me)>=4);assert.deepEqual(me.app.errors,[]);
  });
});
