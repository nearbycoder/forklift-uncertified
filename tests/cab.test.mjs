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
  function frame(){
    const b=game.x.input;
    b.fill(0,0,a.IN_WORDS);
    b[a.IN_MODE]=a.MODE_VR;b[a.IN_VIEW_COUNT]=2;
    b.set([...head,0,0,0,1],a.IN_HEAD);
    for(let i=0;i<2;i++){
      const at=a.IN_HANDS+i*a.HAND_STRIDE;
      if(!hands[i])continue;
      const [x,y,z]=hands[i];
      b[at+a.HAND_KIND]=a.HAND_CONTROLLER;b[at+a.HAND_TRACKED]=a.TRACKED_GRIP;
      b[at+a.HAND_BUTTONS]=buttons[i];
      b.set([x,y-.33,z-.20,0,0,0,1],at+a.HAND_GRIP);
    }
    return game.tick(1/90);
  }
  return {game,head,hands,buttons,frame};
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
  assert.match(hint('vr').detail,/Push the red lever/);
  go({tilt:-1},35,()=>s.tilt<.03);go({},35);
  assert.equal(hint('keyboard').key,'W');
  assert.match(advice({...s,cross:.21},game.options).main,/Line up/);
  assert.match(advice({...s,alignment:.958},game.options).main,/Square up/);
  go({gas:1},300,()=>s.aligned);go({},45);go({rise:1},55);
  assert.equal(s.lifted,1);assert.equal(s.gross,0);
});
