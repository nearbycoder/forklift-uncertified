// Where sounds are heard from, and the hall they are heard in.
import assert from 'node:assert/strict';
import {statSync,readFileSync} from 'node:fs';
import {test} from 'node:test';
import {clips,echo,onTruck,turn,Soundscape} from '../web/game/sound.mjs';
import {calls,Radio} from '../web/game/radio.mjs';
import {fragile,orderLine} from '../web/game/guidance.mjs';
import {decode,empty} from '../web/game/progress.mjs';
import {modes} from '../web/game/simulation.mjs';

const near=(a,b,e=1e-6)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<e,`${a} is not ${b}`));

test('a head that turns left hears what was ahead on its right',()=>{
  const q=[0,Math.SQRT1_2,0,Math.SQRT1_2];
  near(turn(q,[0,0,-1]),[-1,0,0]);
  near(turn(q,[1,0,0]),[0,0,-1]);
  near(turn([0,0,0,1],[.2,.3,.4]),[.2,.3,.4]);
});

test('the engine stays behind the driver whichever way the truck faces',()=>{
  const spot=[0,.55,.95],behind=yaw=>{
    const s={x:4,y:0,z:-7,yaw},p=onTruck(s,spot),ahead=turn([0,Math.sin(yaw/2),0,Math.cos(yaw/2)],[0,0,-1]);
    return (p[0]-s.x)*ahead[0]+(p[2]-s.z)*ahead[2];
  };
  for(const yaw of [0,.7,Math.PI/2,-2.4])assert.ok(Math.abs(behind(yaw)+.95)<1e-6);
});

test('the echo is two different ears, arrives after the sound and dies away',()=>{
  const rate=24000,[left,right]=echo(rate),part=(x,a,b)=>{let sum=0;for(let i=a*rate|0;i<b*rate;i++)sum+=x[i]*x[i];return Math.sqrt(sum/((b-a)*rate))};
  assert.equal(left.length,right.length);
  assert.ok(left.every(Number.isFinite)&&right.every(Number.isFinite));
  assert.ok(left.some((x,i)=>x!==right[i]));
  assert.equal(part(left,0,.004),0,'Nothing comes back before the nearest wall does');
  assert.ok(part(left,.05,.3)>4*part(left,.9,1.2));
  assert.ok(part(left,1.5,1.7)<.002,'It ends without a click');
  assert.deepEqual(echo(rate)[0],left,'Every visit hears the same hall');
});

const catalog=JSON.parse(readFileSync(new URL('../content/cargo.json',import.meta.url),'utf8'));
const glass=catalog[0],cardboard=catalog[22];
const lift={phase:1,aligned:1,notes:[]};
const carry={phase:2,lifted:1,engaged:1,dist:7,notes:[]};
const note=(code,extra={})=>({phase:6,total:1,delivered:1,notes:[{kind:7,code}],...extra});

test('all 28 audio URLs point at separate local MP3s, including every caption',()=>{
  assert.equal(clips.size,28);
  assert.equal(new Set([...clips.values()].map(u=>u.href)).size,clips.size);
  for(const key of Object.keys(calls))assert.ok(clips.get(key).pathname.endsWith('/radio/'+key+'.mp3'));
  let bytes=0;
  for(const url of clips.values()){
    assert.match(url.pathname,/\/(sfx|music|radio)\/[a-z0-9-]+\.mp3$/);
    const size=statSync(url).size;assert.ok(size>3000);bytes+=size;
  }
  assert.ok(bytes<1.2*1024*1024,bytes+' bytes of audio');
});

test('old shift records keep master volume and mute, new mix levels survive export',()=>{
  const old=decode({version:1,volume:.42,muted:true,cash:1081});
  assert.deepEqual([old.volume,old.muted,old.cash,old.effects,old.voice,old.music],[.42,true,1081,1,.9,.7]);
  const p={...empty(),music:.3,voice:0,effects:.84};
  assert.deepEqual(decode(JSON.parse(JSON.stringify(p))),p);
  const bad=decode({...p,effects:-1,voice:2,music:NaN});
  assert.deepEqual([bad.effects,bad.voice,bad.music],[0,1,0]);
});

test('ticket and dispatcher agree on fragile cargo across the entire manifest',()=>{
  assert.ok(fragile(glass)&&fragile(catalog[2])&&!fragile(cardboard));
  for(const [cargo,spec] of catalog.entries()){
    const expected=spec.fragility<=2;
    assert.equal(orderLine({mode:0},{cargo,total:1},catalog).includes('FRAGILE'),expected,spec.name);
    assert.equal(new Radio().read(carry,spec,0,0),expected?'fragile':undefined,spec.name);
  }
});

test('the first aligned lift and safe carry get one call each, with a gap even on a slow phone',()=>{
  const r=new Radio(),read=(s,t)=>r.read(s,glass,0,t);
  assert.equal(read({...lift,lesson:10},10),undefined);
  assert.equal(read({...lift,lesson:11},20),'lift');
  assert.equal(read({...carry,nerve:.54},1090),undefined);
  assert.equal(r.caption,'Forks in. Lift slowly.','Ordinary acceleration leaves the instruction intact');
  assert.equal(read(carry,2050),undefined);
  assert.equal(r.caption,'Forks in. Lift slowly.');
  assert.equal(read(carry,2550),'fragile');
  assert.equal(read(carry,3500),undefined);
  assert.equal(read({...carry,nerve:.8},3800),undefined);
  assert.equal(r.caption,'');
  assert.equal(read(lift,8000),undefined);
  assert.equal(read(carry,11000),undefined);
  assert.equal(r.caption,'');
});

test('Orientation uses the quiet warehouse but still coaches the training box',()=>{
  const r=new Radio(),read=(s,t)=>r.read(s,cardboard,modes.quiet,t);
  assert.equal(read({...lift,lesson:10},0),undefined);
  assert.equal(read({...lift,lesson:11},1500),'lift');
  assert.equal(read({...carry,lesson:12},5000),undefined);
  assert.equal(read(note(1,{lesson:14}),11000),'clean');
});

test('dispatch stays off the air during hazards, replay, engine off and ASMR',()=>{
  for(const extra of [{speed:-1},{horn:1},{interruption:3},{nerve:.7},{phase:5},{foot:1},{paused:1},{replaying:1},{notes:[{kind:10}]}]){
    const r=new Radio();r.read(lift,glass,0,0);
    assert.equal(r.read({...carry,...extra},glass,0,800),undefined);
    assert.equal(r.caption,'');
  }
  for(const state of [lift,carry,note(1),note(2)])assert.equal(new Radio().read(state,glass,modes.quiet,0),undefined);
  for(const extra of [{backing:1},{engaged:0},{lifted:0},{dist:1.4}])assert.equal(new Radio().read({...carry,...extra},glass,0,0),undefined);
});

test('only signed clean drops get praise, including a final signature on the shutdown frame',()=>{
  const r=new Radio(),read=(s,t)=>r.read(s,glass,0,t);
  for(const s of [note(0),note(3),note(1,{gross:50}),note(1,{claims:1}),note(1,{penalty:150}),note(1,{replaying:1})])
    assert.equal(read(s,0),undefined);
  assert.equal(read(note(2),1000),'handoff');
  assert.equal(read(note(2),1200),undefined);
  assert.equal(read(note(1,{total:2}),5000),'dents');
  assert.equal(read(note(1,{result:1,speed:-3.6,due:-1}),10000),'clean');
  assert.equal(r.caption,'Clean delivery.');
});

test('captions and new shifts still work if Web Audio is unavailable',()=>{
  const a=new Soundscape();
  a.setMix({...empty(),muted:true});a.enable();
  a.step(lift,catalog,0,50);
  assert.equal(a.radio.caption,'Forks in. Lift slowly.');
  a.focus(false);assert.equal(a.radio.caption,'');
  a.focus(true);a.step(lift,catalog,0,4000);
  assert.equal(a.radio.caption,'');
  a.stop();a.step(lift,catalog,0,5000);assert.equal(a.radio.caption,'Forks in. Lift slowly.');
});
