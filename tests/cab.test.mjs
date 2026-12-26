// Drive the shipped game one XR frame at a time. The browser tests exercise
// IWER too, but a busy browser can miss the exact frame the seat moves.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import * as a from '../web/host/abi.js';
import {Shift,controls} from '../web/game/simulation.mjs';
import {advice} from '../web/game/guidance.mjs';

const wasm=await WebAssembly.compile(readFileSync(new URL('../web/shift.wasm',import.meta.url)));
const rim=[-.205,1.13,-.32],lift=[.395,1.01,-.17];

function seated(t,left=false,mode=0){
  const game=new Shift(wasm,{left,mode,surprises:false});
  t.after(()=>game.free());
  const head=[0,1.2,0],hands=[rim,lift],buttons=[0,0];
  const tracked=[a.TRACKED_GRIP,a.TRACKED_GRIP],stickX=[0,0],stickY=[0,0];
  function frame(){
    const b=game.x.input;
    b.fill(0,0,a.IN_WORDS);
    b[a.IN_MODE]=a.MODE_VR;b[a.IN_VIEW_COUNT]=2;
    b.set([...head,0,0,0,1],a.IN_HEAD);
    for(let i=0;i<2;i++){
      const at=a.IN_HANDS+i*a.HAND_STRIDE;
      if(!hands[i])continue;
      const [x,y,z]=hands[i];
      b[at+a.HAND_KIND]=a.HAND_CONTROLLER;b[at+a.HAND_TRACKED]=tracked[i];
      b[at+a.HAND_STICK_X]=stickX[i];b[at+a.HAND_STICK_Y]=stickY[i];
      b[at+a.HAND_BUTTONS]=buttons[i];
      b.set([x,y-.33,z-.20,0,0,0,1],at+a.HAND_GRIP);
    }
    return game.tick(1/90);
  }
  return {game,head,hands,buttons,frame,tracked,stickX,stickY};
}

// The fade is an actual blended sphere around the head in the draw list.
function veil({x:{inst},state:s}){
  const bits=new Uint32Array(inst.buffer,inst.byteOffset,inst.length);
  for(let i=0;i<s.instances*a.INSTANCE_STRIDE;i+=a.INSTANCE_STRIDE){
    if(inst[i]===s.earX&&inst[i+1]===s.earY&&inst[i+2]===s.earZ&&inst[i+a.INST_SCALE]===1)
      return bits[i+a.INST_COLOR]>>>24;
  }
  return 0;
}

for(const left of [false,true])test('center moves the seat under black without steering or lifting, left='+left,t=>{
  const {game,head,hands,buttons,frame}=seated(t,left);
  if(left)hands[1]=[-lift[0],...lift.slice(1)];
  const s=frame();
  buttons.fill(a.BTN_SQUEEZE);frame();assert.equal(s.held,201);
  head[0]=.04;head[2]=.06;
  buttons[left?1:0]|=a.BTN_STICK;
  const fade=[];
  for(let i=0;i<48;i++){
    frame();fade.push(veil(game));
    if(i<16)assert.equal(s.anchorX,0);
    if(i>20)assert.ok(Math.abs(s.anchorX-.04)<.001);
    assert.equal(s.held,201);assert.ok(Math.abs(s.steer)<.001&&Math.abs(s.lever)<.001);
  }
  assert.ok(fade[6]>0&&fade[6]<255);
  assert.equal(fade[16],255);assert.equal(fade[17],255);assert.equal(fade.at(-1),0);
  head[0]+=.45;frame();
  assert.ok(Math.abs(s.earX-s.x-.45)<.001);assert.equal(s.held,201);
  buttons[1]=0;frame();assert.equal(s.held,1);
  hands[0]=null;
  for(let i=0;i<20;i++)assert.equal(frame().held,1);
  for(let i=0;i<20;i++)frame();
  assert.equal(s.held,0,'An absent hand eventually lets go');
});

for(const left of [false,true])test('a missing pose freezes the grip without starting or replaying cab actions, left='+left,t=>{
  const {head,hands,buttons,tracked,stickY,frame}=seated(t,left);
  const drive=left?1:0,lifts=1-drive;
  hands[drive]=[left?.205:-.205,...rim.slice(1)];
  hands[lifts]=[left?-.68:.68,1.36,-.22];
  for(let i=0;i<45;i++)frame(); // Let the suspension settle.
  const s=frame(),z=s.z;
  buttons[drive]=a.BTN_SQUEEZE;frame();
  const holding=left?100:1;
  assert.equal(s.held,holding);
  tracked.fill(0);stickY.fill(-1);
  head[0]=.1;
  buttons[drive]|=a.BTN_STICK|a.BTN_TRIGGER;
  buttons[lifts]=a.BTN_STICK|a.BTN_TRIGGER;
  for(let i=0;i<15;i++){
    frame();
    assert.equal(s.held,holding);assert.equal(s.horn+s.lights,0);
    assert.ok(Math.abs(s.speed)<.001&&s.lift<.095);
  }
  // The wheel stays in hand. Presses that started out of view need a release.
  stickY.fill(0);tracked.fill(a.TRACKED_GRIP);
  for(let i=0;i<32;i++){
    frame();
    assert.equal(s.held,holding);assert.equal(s.horn+s.lights,0);assert.equal(s.anchorX,0);
    assert.ok(Math.abs(s.z-z)<.01);
  }
  buttons[lifts]=0;buttons[drive]=a.BTN_SQUEEZE;frame();
  buttons[lifts]=a.BTN_TRIGGER|a.BTN_STICK;frame();
  assert.equal(s.horn,1);assert.equal(s.lights,1);
  // A long gap cancels the old grip once, even if squeeze is still reported.
  tracked.fill(0);
  for(let i=0;i<40;i++)frame();
  assert.equal(s.held,0);assert.equal(s.horn,0);
  tracked.fill(a.TRACKED_GRIP);frame();
  assert.equal(s.held,0);assert.equal(s.horn,0);assert.equal(s.lights,1);
  buttons.fill(0);frame();buttons[drive]=a.BTN_SQUEEZE;frame();
  assert.equal(s.held,holding);
});

function onFoot(t){
  const {game,buttons,frame,stickY,stickX}=seated(t);
  const s=frame();
  const wait=n=>{for(let i=0;i<n;i++)frame()};
  const hop=()=>{
    buttons[0]=a.BTN_SECONDARY;frame();buttons[0]=0;wait(50);
  };
  hop();assert.equal(s.foot,1);
  const x=s.standX,z=s.standZ;
  const distance=()=>Math.hypot(s.standX-x,s.standZ-z);
  return {s,game,stickX,stickY,wait,hop,distance};
}

for(const transition of ['remounting','leaving VR','recovering'])test('an aimed teleport expires when '+transition,t=>{
  const {game,s,stickY,wait,hop,distance}=onFoot(t);
  stickY[1]=-1;wait(36);
  if(transition==='recovering'){
    game.command('recover');wait(20); // Let go of the stick after the reset.
  }else{
    if(transition==='remounting')hop();
    else game.flat(1/90);
    assert.equal(s.foot,0);
    stickY[1]=0;wait(30);
    game.command('recover');wait(30);
    hop();
  }
  stickY[1]=0;wait(24);
  assert.equal(s.foot,1);
  assert.ok(distance()<.01,'Stale arc moved the driver '+distance()+' m');
  stickY[1]=-1;wait(36);stickY[1]=0;wait(24);
  assert.ok(distance()>2,'A fresh release must still land');
});

test('walking and smooth turns do not resume after returning to the floor',t=>{
  const {game,s,stickX,stickY,wait,hop,distance}=onFoot(t);
  game.view.turning=2;
  const yaw=s.standYaw;
  stickY[0]=-1;stickX[1]=1;wait(40);
  assert.ok(distance()>.5&&Math.abs(s.standYaw-yaw)>.5);
  game.command('hop');wait(1);
  stickY[0]=0;stickX[1]=0;wait(55);assert.equal(s.foot,0);
  hop();assert.equal(s.foot,1);
  assert.ok(distance()<.01);
  assert.ok(Math.abs(s.standYaw-yaw)<.001);
});

test('leaving VR during the fade cancels the pending step out',t=>{
  const {game,buttons,frame}=seated(t);
  const s=frame();
  buttons[0]=a.BTN_SECONDARY;frame();buttons[0]=0;
  assert.equal(s.foot,0);
  game.flat(1/90);
  for(let i=0;i<60;i++)assert.equal(frame().foot,0);
  buttons[0]=a.BTN_SECONDARY;frame();buttons[0]=0;
  for(let i=0;i<50;i++)frame();
  assert.equal(s.foot,1);
});

test('a lost lever hand cannot keep accelerating or finish a timed ignition',t=>{
  const {hands,buttons,tracked,frame}=seated(t);
  hands[0]=[-.405,1.01,-.17];hands[1]=[.345,.899,-.350];
  const s=frame();
  buttons[1]=a.BTN_TRIGGER;
  for(let i=0;i<75;i++)frame();
  assert.ok(s.held>0);assert.equal(s.paused,0);
  tracked[1]=0;
  for(let i=0;i<40;i++)frame();
  assert.equal(s.held,0);assert.equal(s.paused,0);
  buttons[0]=a.BTN_SQUEEZE;frame();
  hands[0]=[-.405,1.01,-.255];
  for(let i=0;i<26;i++)frame();
  const speed=s.speed;
  assert.ok(speed>.5);
  tracked[0]=0;
  for(let i=0;i<15;i++)frame();
  assert.ok(s.held&&s.speed<speed);
  tracked[0]=a.TRACKED_GRIP;
  for(let i=0;i<22;i++)frame();
  assert.ok(s.speed>speed);
});

test('changing trucks and recovering clear both grips under the headset shade',t=>{
  const {game,buttons,frame}=seated(t,false,11);
  const s=frame(),start=s.earX;
  for(const action of ['swap','recover']){
    buttons.fill(a.BTN_SQUEEZE);frame();assert.equal(s.held,201);
    game.command(action);frame();
    assert.equal(s.driver,1);
    assert.ok(s.earX-start>3.8);
    assert.equal(veil(game),255);assert.equal(s.held,0);
    buttons.fill(0);
    for(let i=0;i<25;i++)frame();
    assert.equal(veil(game),0);
  }
});

test('a co-op handoff waits for the headset wearer to choose the other seat',t=>{
  const {game,hands,frame}=seated(t,false,11);
  hands.fill(null);
  const s=frame();
  function drive(input,n,done=()=>false){
    Object.assign(game.players[0],controls(),input);
    for(let i=0;i<n&&!done();i++)frame();
  }
  drive({gas:1},250,()=>s.phase===1);drive({},50);
  drive({rise:1},120,()=>s.lift>.42);drive({},30);
  drive({gas:1},650,()=>s.inside&&s.pz<.2);drive({},60);
  drive({rise:-1},90);drive({gas:-.32},220,()=>s.relay);drive({},15);
  assert.equal(s.relay,1);assert.equal(s.gross,0);
  assert.equal(s.driver,0);assert.equal(s.phase,7);
  assert.ok(Math.abs(s.earX)<.1);
  game.command('swap');frame();
  assert.equal(s.driver,1);assert.equal(veil(game),255);
});

test('a floor-level startup pose never puts the next view through the roof',t=>{
  const {game,head,frame}=seated(t);
  head[1]=0;frame();
  head[1]=1.65;const s=frame();
  assert.ok(Math.abs(s.earY-s.y-1.53)<.001);
  assert.equal(veil(game),255);
  for(let i=0;i<30;i++)frame();
  assert.equal(veil(game),0);
});

test('a glove clears the eyes on the same frame without letting go of the wheel',t=>{
  const {game,head,buttons,frame}=seated(t),s=frame();
  function palms(){
    const b=game.x.inst;
    let n=0;
    for(let i=a.INST_SCALE;i<s.instances*a.INSTANCE_STRIDE;i+=a.INSTANCE_STRIDE){
      if(Math.abs(b[i]-.080)<.0001&&Math.abs(b[i+1]-.029)<.0001&&Math.abs(b[i+2]-.090)<.0001)n++;
    }
    return n;
  }
  buttons.fill(a.BTN_SQUEEZE);frame();
  assert.equal(palms(),2);
  head.splice(0,3,rim[0],rim[1]-.33,rim[2]-.20);frame();
  assert.equal(palms(),1);assert.equal(s.held,201);
  head.splice(0,3,0,1.2,0);frame();
  assert.equal(palms(),2);assert.equal(s.held,201);
});

// A long post can cross an eye while its centre is a metre away. Rotate the
// eye into the drawn box, then measure to its closest point.
function clearance(b,k,s){
  const u=s.earX-b[k],v=s.earY-b[k+1],w=s.earZ-b[k+2];
  const x=-b[k+4],y=-b[k+5],z=-b[k+6],q=b[k+7];
  const i=2*(y*w-z*v),j=2*(z*u-x*w),l=2*(x*v-y*u);
  return Math.hypot(Math.max(0,Math.abs(u+q*i+y*l-z*j)-b[k+8]/2),
    Math.max(0,Math.abs(v+q*j+z*i-x*l)-b[k+9]/2),Math.max(0,Math.abs(w+q*l+x*j-y*i)-b[k+10]/2));
}

for(const left of [false,true])test('the palms wrap outside the wheel and lift knob, left='+left,t=>{
  const {game,hands,buttons,frame}=seated(t,left);
  if(left){hands[0]=[-lift[0],...lift.slice(1)];hands[1]=[-rim[0],...rim.slice(1)]}
  const s=frame();
  buttons.fill(a.BTN_SQUEEZE);
  for(let i=0;i<26;i++)frame();
  assert.equal(s.held,left?102:201);
  const p=game.x.inst,palms=[];
  for(let k=0;k<s.instances*a.INSTANCE_STRIDE;k+=a.INSTANCE_STRIDE){
    if(Math.abs(p[k+8]-.080)<.0001&&Math.abs(p[k+9]-.029)<.0001&&Math.abs(p[k+10]-.090)<.0001)palms.push(k);
  }
  assert.equal(palms.length,2);
  for(const [point,radius] of [[rim,.016],[lift,.041]]){
    const [x,y,z]=point,at={earX:s.earX+(left?-x:x),earY:s.earY-1.53+y,earZ:s.earZ-.20+z};
    const gap=Math.min(...palms.map(k=>clearance(p,k,at)))-radius;
    assert.ok(Math.abs(gap)<.004,'Palm gap at '+point+' was '+gap+' m');
  }
});

test('leaning into a collapse clears the posts and whole bills from both eyes',t=>{
  const game=new Shift(wasm,{mode:2,quality:0,limit:36,seed:18,surprises:false});
  t.after(()=>game.free());
  const paint=c=>[c>>16&255,c>>8&255,c&255].reduce((sum,x,i)=>sum+(Math.round(x*x/255)<<(i*8)),0);
  const iron=paint(0x38628a),red=paint(0x9c0f22);
  let posts=0,bills=0,postGap=Infinity,billGap=Infinity;
  for(let f=0;f<400;f++){
    const b=game.x.input,y=f<180?1.2:1.62,z=f<180?0:-.34;
    b.fill(0,0,a.IN_WORDS);b[a.IN_MODE]=a.MODE_VR;b[a.IN_VIEW_COUNT]=2;b[a.IN_REFRESH_HZ]=90;
    b.set([0,y,z,0,0,0,1],a.IN_HEAD);
    for(let eye=0;eye<2;eye++){
      const at=a.IN_VIEWS+eye*a.VIEW_STRIDE;
      b.set([1,0,0,0,0,1,0,0,0,0,1,0,eye?-.032:.032,-y,-z,1],at);
      b.set([.9,0,0,0,0,.9,0,0,0,0,-1.001,-1,0,0,-.066,0],at+16);
    }
    const s=game.tick(1/90);game.players[0].gas=1;
    if(!s.racks)continue;
    const p=game.x.inst,bits=new Uint32Array(p.buffer,p.byteOffset,p.length);
    for(let k=0;k<s.instances*a.INSTANCE_STRIDE;k+=a.INSTANCE_STRIDE){
      const c=bits[k+a.INST_COLOR]&0xffffff;
      if(c===iron&&Math.abs(p[k+9]-1.87)<.001){posts++;postGap=Math.min(postGap,clearance(p,k,s))}
      if(c===red&&p[k+10]<.05){bills++;billGap=Math.min(billGap,clearance(p,k,s))}
    }
  }
  assert.ok(posts>10&&bills>10,'The rest of the collapse and the invoices are still visible');
  assert.ok(postGap>=.28,'Closest upright was '+postGap+' m away');
  assert.ok(billGap>=.89,'Closest price was '+billGap+' m away');
});

test('fitting waits for both hands to be tracked for the whole squeeze',t=>{
  const {game,hands,buttons,frame}=seated(t);
  hands[1]=[.205,1.13,-.32];game.command('fit');frame();
  buttons.fill(a.BTN_SQUEEZE);frame();
  hands[1]=null;
  for(let i=0;i<24;i++)assert.equal(frame().fitting,1);
  hands[1]=[.205,1.13,-.32];
  for(let i=0;i<25;i++)frame();
  assert.equal(game.state.fitting,0);
});

test('the pickup cue catches a raised tip before it strikes a fragile pallet',t=>{
  const game=new Shift(wasm,{surprises:false}),s=game.flat(0);
  t.after(()=>game.free());
  const go=(input,n,done=()=>false)=>{
    Object.assign(game.players[0],controls(),input);
    for(let i=0;i<n&&!done();i++)game.flat(1/90);
  };
  go({tilt:1},24);go({},35);
  assert.ok(s.tilt>.09&&s.lift<.1);
  const hint=style=>advice(s,game.options,style);
  assert.equal(hint('keyboard').key,'F');assert.equal(hint('touch').key,'TILT ←');
  assert.match(hint('touch').detail,/LIFT \/ TILT left/);
  assert.match(advice({...s,tilt:-.1},game.options,'touch').detail,/LIFT \/ TILT right/);
  assert.match(hint('vr').detail,/Push the red lever/);
  go({tilt:-1},35,()=>s.tilt<.03);go({},35);
  assert.equal(hint('keyboard').key,'W');
  assert.match(advice({...s,cross:.21},game.options).main,/Line up/);
  assert.match(advice({...s,alignment:.958},game.options).main,/Square up/);
  go({gas:1},300,()=>s.aligned);go({},45);go({rise:1},55);
  assert.equal(s.lifted,1);assert.equal(s.gross,0);
});
