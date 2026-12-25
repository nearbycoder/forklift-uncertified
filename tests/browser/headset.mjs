// A person in an emulated Quest 3: a head, two hands and the things they do.
// Cab points are metres from the cab origin with the seat where it left the factory.
import {createRequire} from 'node:module';
import {start} from '../chrome.mjs';

const iwer=createRequire(import.meta.url).resolve('iwer/build/iwer.min.js');
/** Where hands go in the cab. */
export const spot={
  key:[.345,.899,-.350],horn:[0,1.17,-.31],lift:[.395,1.01,-.17],drive:[-.405,1.01,-.17],bar:[-.6,1.1,-.02],seat:[.318,.915,.075],
  rim:a=>[.205*Math.cos(a),1.13-.205*Math.sin(a)*Math.sin(.65),-.32+.205*Math.sin(a)*Math.cos(.65)],
};

export async function wear(options={}) {
  const app=await start({width:1280,height:720,dist:!!process.env.DIST,...options}),{page}=app;
  await page.addInitScript({path:iwer});
  await page.addInitScript(()=>{
    const d=window.device=new IWER.XRDevice(IWER.metaQuest3,{stereoEnabled:true});
    d.installRuntime({forceInstall:true});d.position.set(0,1.2,0);
    d.controllers.left.position.set(-.3,.85,-.25);d.controllers.right.position.set(.3,.85,-.25);
  });
  await page.goto(app.origin+'/play.html');
  await page.waitForFunction(()=>window.shiftDesk?.vr&&shiftDesk.desk.visible,null,{timeout:60000});
  // Clock time, and enough frames for the game to have noticed.
  const wait=ms=>page.evaluate(async ms=>{
    const end=performance.now()+ms;
    for(let n=0;n<ms/33||performance.now()<end;n++)await new Promise(requestAnimationFrame);
  },ms);
  const until=(f,arg,timeout=12000)=>page.waitForFunction(f,arg,{timeout});
  const me={
    app,page,wait,until,kind:'controllers',
    state:()=>page.evaluate(()=>({...shiftDesk.sim.state,notes:0,receipt:shiftDesk.session.receipt,lessonOn:!!shiftDesk.sim.options.lesson,mode:shiftDesk.sim.options.mode})),
    /** Starts from the page, as a player does. */
    async enter(){await page.click('[data-do=xr]');await until(()=>shiftDesk.display.xr&&shiftDesk.started&&!shiftDesk.busy);await wait(1200)},
    async bare(){me.kind='hands';await page.evaluate(()=>{device.primaryInputMode='hand'});await wait(200)},
    button:(hand,name,on)=>page.evaluate(([h,b,v])=>device.controllers[h].updateButtonValue(b,v),[hand,name,on?1:0]),
    async press(hand,name){await me.button(hand,name,1);await wait(130);await me.button(hand,name,0);await wait(200)},
    async close(hand,on=true){
      if(me.kind==='hands')await page.evaluate(([h,v])=>device.hands[h].updatePinchValue(v),[hand,on?1:0]);else await me.button(hand,'squeeze',on);
      await wait(150);
    },
    stick:(hand,x,y)=>page.evaluate(([h,x,y])=>device.controllers[h].updateAxes('thumbstick',x,y),[hand,x,y]),
    look:(yaw,pitch=0)=>page.evaluate(([y,p])=>{const c=Math.cos(p/2),t=Math.sin(p/2),a=Math.cos(y/2),b=Math.sin(y/2);device.quaternion.set(t*a,b*c,-b*t,a*c)},[yaw,pitch]),
    roll:(hand,a)=>page.evaluate(([h,a])=>device.controllers[h].quaternion.set(0,0,Math.sin(a/2),Math.cos(a/2)),[hand,a]),
    /** Moves a tracked grip, or a bare hand's pinch, to a point in the cab. Returns how far off it ended. */
    to:(hand,at)=>page.evaluate(async([kind,hand,at])=>{
      const pause=async()=>{const end=performance.now()+60;for(let n=0;n<3||performance.now()<end;n++)await new Promise(requestAnimationFrame)},b=()=>shiftDesk.sim.x.input,base=80+232*(hand==='left'?0:1);
      const where=()=>kind==='hands'?[0,1,2].map(i=>(b()[base+32+4*8+i]+b()[base+32+9*8+i])/2):[...b().slice(base+8,base+11)];
      const s=shiftDesk.sim.state,want=[s.anchorX+at[0],s.anchorY+at[1]-1.53-s.seatUp,s.anchorZ+at[2]-.2-s.seatBack],c=device[kind][hand];
      for(let i=0;i<4;i++){await pause();const n=where();c.position.set(c.position.x+want[0]-n[0],c.position.y+want[1]-n[1],c.position.z+want[2]-n[2])}
      await pause();return Math.hypot(...where().map((x,i)=>x-want[i]));
    },[me.kind,hand,at]),
    /** Points a controller at a place in the warehouse. */
    async aim(hand,to){
      await page.evaluate(([hand,to])=>{
        const s=shiftDesk.sim.state,c=device.controllers[hand],p=c.position,co=Math.cos(s.standYaw),si=Math.sin(s.standYaw);
        const d=[to[0]-s.standX-p.x*co-p.z*si,to[1]-s.standY-p.y,to[2]-s.standZ+p.x*si-p.z*co];
        const yaw=(Math.atan2(-d[0],-d[2])-s.standYaw)/2,pitch=Math.atan2(d[1],Math.hypot(d[0],d[2]))/2;
        const a=Math.sin(yaw),b=Math.cos(yaw),e=Math.sin(pitch),f=Math.cos(pitch);c.quaternion.set(b*e,a*f,-a*e,b*f);
      },[hand,to]);await wait(180);
    },
    /** Swings a hand forward and up, and lets go on the way. */
    async fling(hand){
      await page.evaluate(async([kind,hand])=>{
        const c=device[kind][hand],p=c.position,frame=()=>new Promise(requestAnimationFrame);
        const open=()=>kind==='hands'?c.updatePinchValue(0):c.updateButtonValue('squeeze',0);
        for(let i=0;i<12;i++){p.set(p.x,p.y+.010,p.z-.038);await frame()}open();
        for(let i=0;i<5;i++){p.set(p.x,p.y,p.z-.02);await frame()}
      },[me.kind,hand]);await wait(300);
    },
    /** Holds a lever over until the page says stop. */
    async lever(hand,at,dir,stop,timeout=15000){
      await me.to(hand,at);await me.close(hand);await me.to(hand,[at[0],at[1]-.01,at[2]+.085*dir]);
      try{await until(stop,null,timeout)}finally{await me.close(hand,false)}
      await wait(200);
    },
    /** Fails with the name of the step that never came. */
    async lesson(n){
      await until(n=>shiftDesk.sim.state.lesson>=n,n).catch(async()=>{const s=await me.state();throw Error(`Orientation stayed on step ${s.lesson} (${s.meter}) and never reached ${n}`)});
    },
    async turnKey(){
      await me.to('right',spot.key);
      if(me.kind==='hands'){await me.close('right');await wait(1400);await me.close('right',false);return}
      await me.roll('right',0);await me.button('right','trigger',1);await wait(200);await me.roll('right',-.9);await wait(200);await me.button('right','trigger',0);await me.roll('right',0);
    },
    /** Both hands out, then closed: the seat goes where the arms are. */
    async measure(){
      await me.to('left',[-.2,1.24,-.20]);await me.to('right',[.2,1.24,-.20]);
      const shut=on=>me.kind==='hands'?Promise.all([me.close('left',on),me.close('right',on)]):Promise.all([me.button('left','trigger',on),me.button('right','trigger',on)]);
      await shut(true);await wait(450);await shut(false);
    },
    async smack(){await me.to('right',[0,1.34,-.15]);await me.to('right',spot.horn);await wait(120);await me.to('right',[.25,1.3,-.1])},
    /** Climbs out by the safety bar. */
    async out(){
      await me.to('left',spot.bar);await me.close('left');await me.to('left',[spot.bar[0],spot.bar[1]+.1,spot.bar[2]]);await me.to('left',[spot.bar[0],spot.bar[1]+.19,spot.bar[2]]);
      await me.close('left',false);await until(()=>shiftDesk.sim.state.foot);await wait(500);
      await me.to('left',[-.25,1.15,-.25]);await me.to('right',[.25,1.15,-.25]);
    },
    /** Walks to a point with the stick. */
    async walk(x,z,near=.35){
      for(let i=0;i<14;i++){
        const s=await me.state(),dx=x-s.standX,dz=z-s.standZ,l=Math.hypot(dx,dz);if(l<near)return true;
        const c=Math.cos(s.standYaw),n=Math.sin(s.standYaw);
        await me.stick('left',(dx*c-dz*n)/l,(dx*n+dz*c)/l);await wait(Math.min(1500,l/1.8*850));await me.stick('left',0,0);await wait(100);
      }
      return false;
    },
    leave:()=>app.close(),
  };
  return me;
}
