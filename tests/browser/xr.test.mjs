// WebXR through Meta's IWER emulator. This proves the session, stereo
// rendering, every hand interaction and the whole of Orientation. It says
// nothing about headset speed or about how any of it feels.
import assert from 'node:assert/strict';
import {after,describe,test} from 'node:test';
import {spot,wear} from './headset.mjs';
import * as abi from '../../web/host/abi.js';

const cards=me=>me.page.evaluate(()=>shiftDesk.paper.dealt.length);

test('a connected controller without either pose cannot drive, honk or keep walking',{timeout:90000},async()=>{
  const me=await wear();
  const mask=(left=3,right=3)=>me.page.evaluate(pair=>window.poses=pair,[left,right]);
  try {
    await me.page.evaluate(()=>{
      Object.assign(shiftDesk.profile,{trained:true,surprises:false});
      shiftDesk.selection={mode:2,site:3,vehicle:0};shiftDesk.stale=true;
    });
    await me.enter();await me.press('right','b-button');
    // Lose the poses only. The same XRInputSource and gamepad keep reporting.
    await me.page.evaluate(()=>{
      const get=XRFrame.prototype.getPose;
      window.poses=[3,3];
      XRFrame.prototype.getPose=function(space,...args){
        for(const source of this.session.inputSources){
          const mask=window.poses[source.handedness==='left'?0:1];
          if(space===source.gripSpace&&!(mask&1)||space===source.targetRaySpace&&!(mask&2))return null;
        }
        return get.call(this,space,...args);
      };
    });
    await me.to('left',spot.rim(Math.PI));await me.close('left');
    await me.to('right',[.68,1.36,-.22]);
    const start=await me.state();assert.equal(start.held,1);
    await mask(0,0);
    await me.button('left','trigger',true);await me.button('right','trigger',true);await me.wait(600);
    const cab=await me.state();
    assert.ok(Math.abs(cab.z-start.z)<.01);assert.equal(cab.horn,0);assert.equal(cab.held,0);
    await me.button('left','trigger',false);await me.button('right','trigger',false);await me.close('left',false);
    await me.press('left','y-button');await mask();await me.wait(500);
    assert.equal((await me.state()).foot,0);
    await me.press('left','y-button');await me.until(()=>shiftDesk.sim.state.foot);await me.wait(500);
    const startZ=(await me.state()).standZ;
    await me.stick('left',0,-1);
    await me.until(z=>shiftDesk.sim.state.standZ<z-.4,startZ);
    const walking=await me.page.evaluate(()=>{window.poses=[0,3];return shiftDesk.sim.state.standZ});
    await me.wait(600);
    const settled=await me.state();
    assert.ok(Math.abs(walking-settled.standZ)<.25);
    await me.wait(550);
    const lost=await me.state();
    const words=[abi.HAND_KIND,abi.HAND_TRACKED,abi.HAND_STICK_Y].map(i=>abi.IN_HANDS+i);
    assert.deepEqual(await me.page.evaluate(ids=>ids.map(i=>shiftDesk.sim.x.input[i]),words),
      [abi.HAND_CONTROLLER,0,-1]);
    assert.ok(Math.abs(settled.standZ-lost.standZ)<.001);
    await mask(2);await me.wait(500);
    const aim=await me.state();
    await mask(1);await me.wait(500);
    assert.ok(lost.standZ-aim.standZ>.3&&aim.standZ-(await me.state()).standZ>.3);
    await me.stick('left',0,0);await mask();
    assert.deepEqual(me.app.errors,[]);
  } finally {await me.leave()}
});

test('arm swings walk the yard only with both hands free',{timeout:90000},async()=>{
  const me=await wear();
  // Use the warehouse clock so a slow draw cannot skip a whole stroke.
  const swing=()=>me.page.evaluate(async()=>{
    const s=shiftDesk.sim.state,start=s.time,z=s.standZ,h=device.hands;
    let lightest=s.carried;
    while(s.time-start<2.4){
      const reach=.16*Math.cos((s.time-start)*3*Math.PI);
      h.left.position.set(-.29,.65,-.14+reach);h.right.position.set(.29,.65,-.14-reach);
      await new Promise(requestAnimationFrame);
      lightest=Math.min(lightest,s.carried);
    }
    return {distance:z-s.standZ,lightest};
  });
  try {
    await me.page.evaluate(()=>{
      Object.assign(shiftDesk.profile,{trained:true,surprises:false});
      shiftDesk.selection={mode:2,site:3,vehicle:0};shiftDesk.stale=true;
    });
    await me.enter();await me.press('right','b-button');await me.press('left','y-button');
    await me.until(()=>shiftDesk.sim.state.foot);await me.wait(500);
    assert.ok(await me.walk(-5.35,9.63,.2));
    await me.bare();await me.wait(500);
    // Both hands pump across the body, then come back at a different height.
    // A straight stroke followed by a diagonal gesture used to walk 41 cm.
    const drift=await me.page.evaluate(async()=>{
      const s=shiftDesk.sim.state,h=device.hands,start=s.time,x=s.standX,z=s.standZ;
      let far=0;
      while(s.time-start<2.6){
        const t=Math.max(0,Math.min(2,(s.time-start-1.2)/.34));
        const reach=.12*Math.cos(Math.PI*t),rise=t>1?-(.12+reach)*.88:0;
        h.left.position.set(-.29,.71+rise,-.145+reach);
        h.right.position.set(.29,.71-rise,-.145-reach);
        await new Promise(requestAnimationFrame);
        far=Math.max(far,Math.hypot(s.standX-x,s.standZ-z));
      }
      return far;
    });
    assert.ok(drift<.015,'Changing stroke direction moved the driver '+drift+' m');
    const s=await me.state();
    // Pinch the front pin at (-6, .34, 9), then place it out of the path.
    await me.to('right',[-6-s.standX,.67-s.standY,9-s.standZ+.2]);
    await me.close('right');await me.wait(450);
    const held=await swing();
    assert.ok(held.lightest>2 && Math.abs(held.distance)<.04);
    await me.to('right',[1,1,0]);await me.wait(600);await me.close('right',false);await me.wait(550);
    assert.equal((await me.state()).carried,0);
    assert.ok((await swing()).distance>.75,'Walking restarts on fresh strokes');
    assert.deepEqual(me.app.errors,[]);
  } finally {await me.leave()}
});

test('co-op keeps the driver seated until they punch the Switch truck ticket',async()=>{
  const me=await wear();
  const stick=async(hand,speed,until)=>{
    await me.stick(hand,0,speed);
    try {await me.until(until,null,32000)} finally {await me.stick(hand,0,0)}
    await me.wait(500);
  };
  try {
    await me.page.evaluate(()=>{
      Object.assign(shiftDesk.profile,{trained:true,surprises:false});
      shiftDesk.selection={mode:11,site:0,vehicle:0};shiftDesk.stale=true;
    });
    await me.enter();await me.press('right','b-button');
    await stick('left',-1,()=>shiftDesk.sim.state.phase===1);
    await stick('right',-1,()=>shiftDesk.sim.state.lift>.42);
    await stick('left',-1,()=>shiftDesk.sim.state.inside&&shiftDesk.sim.state.pz<.2);
    await stick('right',1,()=>shiftDesk.sim.state.phase===4);
    await stick('left',.5,()=>shiftDesk.sim.state.relay);
    assert.ok(await me.page.evaluate(()=>shiftDesk.sound.radio.used.has('handoff')));
    assert.equal((await me.state()).driver,0);
    await me.press('right','b-button');await me.wait(650);
    assert.equal(await me.page.evaluate(()=>shiftDesk.paper.dealt[4].title),'Switch truck');
    await me.to('right',[0,1.343,-.40]);await me.button('right','trigger',1);await me.wait(200);
    await me.to('right',[.2,1.45,-.38]);await me.to('right',[.352,1.72,-.47]);await me.wait(260);await me.button('right','trigger',0);
    await me.until(()=>shiftDesk.sim.state.driver===1);
    const s=await me.state();
    assert.equal(s.paused,1);assert.equal(s.gross,0);assert.equal(s.relay,1);assert.equal(s.held,0);
    assert.deepEqual(me.app.errors,[]);
  } finally {await me.leave()}
});

test('a moving load takes priority over the lever label, then settles',async()=>{
  const me=await wear();
  try {
    await me.page.evaluate(()=>{Object.assign(shiftDesk.profile,{trained:true,surprises:false});shiftDesk.stale=true});
    await me.enter();await me.press('right','b-button');
    await me.stick('left',0,-1);await me.until(()=>shiftDesk.sim.state.phase===1);await me.stick('left',0,0);
    await me.stick('right',0,-1);await me.until(()=>shiftDesk.sim.state.lift>.51);await me.stick('right',0,0);
    await me.to('right',spot.lift);await me.until(()=>shiftDesk.paper.screen.includes('Lift lever'));
    assert.equal((await me.state()).saves,0);
    await me.stick('left',0,-1);await me.until(()=>shiftDesk.sim.state.speed>2.51);
    await me.stick('left',0,0);await me.button('left','x-button',1);
    await me.until(()=>shiftDesk.paper.screen.includes('LOAD AT RISK'));
    assert.ok(await me.page.evaluate(()=>!shiftDesk.sound.speech&&shiftDesk.sound.track?.level<.05));
    assert.equal((await me.state()).near,2,'The free hand never left the lift lever');
    await me.button('left','x-button',0);
    await me.until(()=>shiftDesk.sim.state.nerve<.23);
    await me.stick('right',1,0);await me.until(()=>shiftDesk.sim.state.tilt>.18);await me.stick('right',0,0);
    await me.until(()=>shiftDesk.paper.screen.includes('Push the red lever gently'));
    await me.stick('right',-1,0);await me.until(()=>shiftDesk.sim.state.tilt<.04);await me.stick('right',0,0);
    await me.until(()=>shiftDesk.paper.screen.includes('Carry to the gold bay'));
    const s=await me.state();
    assert.ok(s.engaged&&s.lifted&&s.load>58&&s.nerve<.24);
    assert.equal(s.gross,0);assert.deepEqual(me.app.errors,[]);
  } finally {await me.leave()}
});

test('leaning around the mast keeps both grips and the free hand gets the label',async()=>{
  const me=await wear();
  try {
    await me.page.evaluate(()=>{shiftDesk.profile.trained=true;shiftDesk.stale=true});
    await me.enter();await me.press('right','b-button');
    await me.to('right',spot.lift);await me.to('left',spot.rim(Math.PI));
    await me.until(()=>shiftDesk.paper.screen.includes('Steering wheel'));
    await me.close('left');await me.close('right');
    await me.page.evaluate(()=>shiftDesk.sim.command('center'));
    await me.wait(420);
    await me.page.evaluate(()=>device.position.set(.43,1.2,0));await me.wait(180);
    const s=await me.state();
    assert.equal(s.held,201);assert.ok(Math.abs(s.anchorX)<.01&&s.earX>.4);
    await me.to('right',[.395,1,-.095]);await me.to('left',spot.rim(Math.PI+.56));
    const b=await me.state();assert.ok(b.steer>.22&&b.lift>s.lift+.12);
    await me.close('left',false);await me.to('left',spot.drive);
    await me.until(()=>shiftDesk.paper.screen.includes('Drive lever'));
    assert.equal((await me.state()).held,200);
    await me.close('right',false);await me.to('right',[.51,1.01,-.17]);
    await me.until(()=>shiftDesk.paper.screen.includes('Tilt lever'));
    await me.lever('right',[.51,1.01,-.17],1,()=>shiftDesk.sim.state.tilt>.06);
    assert.deepEqual(me.app.errors,[]);
  } finally {await me.leave()}
});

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
    await me.until(()=>shiftDesk.paper.screen.includes('Forks in. Lift slowly.')&&shiftDesk.sound.speech?.name==='lift');
    await me.lever('right',spot.lift,1,()=>shiftDesk.sim.state.lift>.42);await me.lesson(12);await me.wait(900);
    await me.lever('left',spot.drive,-1,()=>shiftDesk.sim.state.inside,25000);await me.lesson(13);
    await me.lever('right',spot.lift,-1,()=>shiftDesk.sim.state.lesson>13||shiftDesk.sim.state.meter>=1);await me.lesson(14);
    await me.lever('left',spot.drive,1,()=>shiftDesk.sim.state.delivered>0);await me.lesson(15);
    assert.deepEqual(await me.page.evaluate(()=>[...shiftDesk.sound.radio.used]),['lift','clean']);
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

describe('a warehouse that answers back',()=>{
  let me,desk;
  after(()=>me?.leave());
  // A point beside the desk: across, up from the floor, and towards the customer.
  const by=(x,y,z)=>[desk[0]+x*Math.cos(desk[2])+z*Math.sin(desk[2]),y,desk[1]-x*Math.sin(desk[2])+z*Math.cos(desk[2])];
  const count=name=>me.page.evaluate(n=>globalThis.seen[n]??0,name);

  test('the lights come on bank by bank and every sound loads',async()=>{
    me=await wear();
    await me.page.evaluate(()=>{
      Object.assign(shiftDesk.profile,{trained:true});shiftDesk.selection={mode:2,site:0,vehicle:0};shiftDesk.stale=true;
      // Counts what happens, and what each hand is made to feel.
      globalThis.seen={};globalThis.felt=[];
      const room=shiftDesk.sound.room;
      shiftDesk.sound.room=function(s){for(const [n,k] of [[1,'five'],[2,'bell'],[3,'wave']])if(s.social===n)seen[k]=(seen[k]??0)+1;(seen.banks??=[]).push(s.banks);return room.call(this,s)};
    });
    await me.enter();await me.until(()=>shiftDesk.sim.state.banks>=5);
    const banks=await me.page.evaluate(()=>seen.banks);
    assert.ok(banks[0]<5&&new Set(banks).size>=3,`Banks went ${[...new Set(banks)]}`);
    await me.page.evaluate(()=>shiftDesk.sound.loaded);
    assert.deepEqual(await me.page.evaluate(()=>shiftDesk.sound.failed),[]);
  });

  test('a hand on the wheel feels the engine, and an empty one does not',async()=>{
    await me.page.evaluate(()=>{const input=shiftDesk.display.input,pulse=input.pulse;input.pulse=function(h,s,ms){felt.push([h,s,ms]);return pulse.call(this,h,s,ms)}});
    await me.press('right','b-button');assert.equal((await me.state()).paused,0);
    await me.to('right',spot.rim(0));await me.to('left',[-.3,1.35,-.05]);await me.close('right');await me.wait(500);
    await me.page.evaluate(()=>{felt.length=0});await me.wait(900);
    const felt=await me.page.evaluate(()=>globalThis.felt);
    assert.ok(felt.filter(f=>f[0]===1).length>=6,`${felt.length} pulses`);
    assert.equal(felt.filter(f=>f[0]===0).length,0);
    assert.ok(felt.every(f=>f[1]>0&&f[1]<=1&&f[2]<=80));
    await me.close('right',false);await me.press('right','b-button');
  });

  test('the colleague waves back, takes a high five and hears the bell',async()=>{
    await me.press('left','y-button');await me.until(()=>shiftDesk.sim.state.foot);await me.wait(500);
    desk=await me.page.evaluate(()=>{let at;shiftDesk.sim.map((k,x,z,yaw)=>{if(k===17)at=[x,z,yaw]});return at});
    const face=async()=>{const s=await me.state();await me.look(Math.atan2(s.earX-desk[0],s.earZ-desk[1])-s.standYaw)};
    const reach=async at=>{const s=await me.state(),c=Math.cos(s.standYaw),n=Math.sin(s.standYaw),d=[at[0]-s.standX,at[1]-s.standY,at[2]-s.standZ],p=[d[0]*c-d[2]*n,d[1],d[0]*n+d[2]*c];await me.to('right',[p[0]-s.anchorX,p[1]-s.anchorY+1.53+s.seatUp,p[2]-s.anchorZ+.2+s.seatBack])};
    let at=by(0,0,2.6);await me.walk(at[0],at[2],.5);at=by(0,0,1.95);await me.walk(at[0],at[2],.2);await face();await me.wait(300);
    await reach(by(.2,1.85,1.6));await me.wait(3000);
    await me.page.evaluate(async yaw=>{
      const p=device.controllers.right.position,x=p.x,z=p.z,c=Math.cos(yaw),n=Math.sin(yaw),end=performance.now()+2600;
      for(const from=performance.now();performance.now()<end;){const a=.16*Math.sin((performance.now()-from)*.011);p.set(x+a*c,p.y,z-a*n);await new Promise(requestAnimationFrame)}
    },desk[2]-(await me.state()).standYaw);
    assert.ok(await count('wave')>0,'Waved back');
    // Walking goes where the head faces.
    await me.look(0);at=by(0,0,1.42);assert.ok(await me.walk(at[0],at[2],.2));await face();await reach(by(-.1,1.62,.75));await me.wait(900);
    for(let x=-.05;x>-.4&&!await count('five');x-=.07)for(const y of [1.5,1.62])if(!await count('five'))await reach(by(x,y,.42));
    assert.ok(await count('five')>0,'High five');
    await reach(by(.17,1.45,.72));await reach(by(.17,1.16,.69));await me.wait(150);
    assert.ok(await count('bell')>0,'Rang');
  });

  test('a loose box is passed from hand to hand by way of both',async()=>{
    await me.look(0);await me.page.evaluate(()=>{for(const h of ['left','right'])device.controllers[h].quaternion.set(0,0,0,1)});
    const box=await me.page.evaluate(()=>{const s=shiftDesk.sim.state;let best;shiftDesk.sim.map((k,x,z)=>{const d=Math.hypot(x-s.standX,z-s.standZ);if(k===13&&(!best||d<best[2]))best=[x,z,d]});return best});
    assert.ok(box,'Something loose to pick up');
    const s=await me.state(),d=Math.hypot(s.standX-box[0],s.standZ-box[1]),k=1.5/d;
    // Round the end of the rack.
    await me.walk(0,s.standZ,.4);assert.ok(await me.walk(box[0]+(s.standX-box[0])*k,box[1]+(s.standZ-box[1])*k,.25));
    await me.to('left',[-.3,1.1,-.1]);await me.to('right',[.25,1.15,-.25]);
    await me.aim('right',[box[0],.6,box[1]]);await me.close('right');await me.wait(700);
    const kg=(await me.state()).carried;assert.ok(kg>1,'Picked up');
    await me.page.evaluate(()=>{const {left:l,right:r}=device.controllers;l.quaternion.copy(r.quaternion);l.position.copy(r.position)});await me.wait(300);
    await me.close('left');await me.wait(300);assert.equal((await me.state()).carried,kg,'Both hands on it weigh it once');
    await me.close('right',false);await me.wait(300);assert.equal((await me.state()).carried,kg,'The left hand still has it');
    await me.close('left',false);await me.wait(200);assert.equal((await me.state()).carried,0);assert.deepEqual(me.app.errors,[]);
  });
});

for(const hand of ['right','left','bare'])describe('a lost load, '+(hand==='bare'?'bare-handed':hand+'-handed'),()=>{
  let me;const left=hand==='left',lifts=left?'left':'right',drives=left?'right':'left';
  after(()=>me?.leave());

  test('the red cord brings another without leaving the seat',async()=>{
    me=await wear();
    await me.page.evaluate(left=>{Object.assign(shiftDesk.profile,{trained:true,left});shiftDesk.selection={mode:0,site:0,vehicle:0};shiftDesk.stale=true},left);
    await me.enter();await me.press(lifts,left?'y-button':'b-button');
    await me.stick(drives,0,-1);await me.until(()=>shiftDesk.sim.state.phase===1);await me.stick(drives,0,0);
    await me.stick(lifts,0,-1);await me.until(()=>shiftDesk.sim.state.lift>1.5);
    assert.equal((await me.state()).recall,0,'No cord while the load is fine');
    if(hand==='right')await me.page.evaluate(()=>{
      const app=shiftDesk,frame=app.frame;
      app.frame=function(now,xrFrame){
        frame.call(this,now,xrFrame);
        if(!this.sim.state.notes.some(n=>n.kind===3&&n.combo))return;
        this.frame=frame;
        const before=this.session.bills.length;
        for(let i=0;i<3;i++)frame.call(this,now,{getViewerPose:()=>null});
        window.afterTrackingGap={before,after:this.session.bills.length};
      };
    });
    // Flat out in reverse, into the wall behind.
    await me.stick(lifts,0,0);await me.stick(drives,0,1);await me.until(()=>shiftDesk.sim.state.phase===5,null,25000);await me.stick(drives,0,0);
    await me.until(()=>shiftDesk.sim.state.recall);
    if(hand==='right'){
      const {before,after}=await me.page.evaluate(()=>window.afterTrackingGap);
      assert.ok(before>0);
      assert.equal(after,before,'A missing viewer pose cannot publish the last invoice again');
    }
    if(hand==='bare')await me.bare();
    const x=left?-.205:.205,penalty=(await me.state()).penalty;
    await me.to(lifts,[x,1.655,-.285]);await me.until(()=>shiftDesk.sim.state.near===17);
    await me.close(lifts);await me.to(lifts,[x,1.56,-.285]);await me.until(()=>shiftDesk.sim.state.phase===0);await me.close(lifts,false);
    const s=await me.state();assert.equal(s.rescue,1);assert.ok(s.penalty>penalty,'It is not free');assert.equal(s.result,0);assert.equal(s.recall,0);
    assert.ok(Math.hypot(s.px,s.pz-8)<.1,'The new one is where the first one was');assert.deepEqual(me.app.errors,[]);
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
