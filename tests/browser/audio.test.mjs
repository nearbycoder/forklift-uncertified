// Observe decoded sources and the actual mix after the compressor and mute.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {start} from '../chrome.mjs';
import {wear} from './headset.mjs';

const dist=!!process.env.DIST,origin=process.env.ORIGIN??null;
const ready=p=>p.waitForFunction(()=>window.shiftDesk?.desk?.visible&&!shiftDesk.busy,null,{timeout:90000});
async function listen(p){
  await p.evaluate(()=>{
    const audio=shiftDesk.sound,start=AudioBufferSourceNode.prototype.start;
    window.played=[];window.playing=new Map();
    AudioBufferSourceNode.prototype.start=function(...args){
      const name=[...audio.buffers].find(([,b])=>b===this.buffer)?.[0];
      played.push(name);playing.set(this,name);
      this.addEventListener('ended',()=>playing.delete(this));
      return start.apply(this,args);
    };
    const meters=new Map(),samples=new Float32Array(2048);
    window.peak=(bus='out')=>{
      if(!meters.has(bus)){
        const analyser=audio.ctx.createAnalyser();
        (bus==='out'?audio.output:audio.channels[bus]).connect(analyser);
        meters.set(bus,analyser);
      }
      meters.get(bus).getFloatTimeDomainData(samples);
      let max=0;
      for(const value of samples)max=Math.max(max,Math.abs(value));
      return max;
    };
  });
}
const audible=p=>p.waitForFunction(()=>peak()>.003&&peak('music')>.002&&peak('effects')>.002);
const silent=p=>p.waitForFunction(()=>peak()<.00001&&!shiftDesk.sound.speech&&!shiftDesk.sound.track);

test('one unlocked mix follows pause, mute, focus and restarts, and keeps the saved faders',{timeout:120000},async()=>{
  const app=await start({dist,origin,width:960,height:600}),p=app.page;
  try{
    await p.goto(app.origin+'/play.html');await ready(p);
    assert.deepEqual(await p.evaluate(()=>[!!shiftDesk.sound.ctx,performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.mp3')).length]),[false,0]);
    await listen(p);
    await p.click('[data-do=start]');await p.evaluate(()=>shiftDesk.sound.loaded);
    const bank=await p.evaluate(()=>{
      const {failed,buffers}=shiftDesk.sound;
      let bytesAt48k=0;
      for(const [name,b] of buffers){
        bytesAt48k+=b.duration*48000*b.numberOfChannels*4;
        let max=0;
        for(let c=0;c<b.numberOfChannels;c++)for(const v of b.getChannelData(c))max=Math.max(max,Math.abs(v));
        if(!(max>.01&&max<1))throw Error(name+' decoded peak '+max);
      }
      return {count:buffers.size,failed,bytesAt48k,seconds:buffers.get('loading-dock').duration};
    });
    assert.deepEqual(bank.failed,[]);assert.equal(bank.count,28);
    assert.ok(bank.bytesAt48k<30*1024*1024&&Math.abs(bank.seconds-38.4)<.01,JSON.stringify(bank));
    await audible(p);
    await p.keyboard.down('s');
    try{
      await p.waitForFunction(()=>shiftDesk.sound.loops.has('reverse'));
      const [pan,music]=await p.evaluate(()=>[shiftDesk.sound.loops.get('reverse').pan.panningModel,shiftDesk.sound.track.level]);
      assert.equal(pan,'equalpower');assert.ok(music<.05);
    }finally{await p.keyboard.up('s')}
    await p.waitForFunction(()=>!shiftDesk.sound.loops.has('reverse'));
    const count=await p.evaluate(()=>{
      // Even a full rack collapse leaves one voice available for a real honk.
      const a=shiftDesk.sound;
      for(let i=0;i<24;i++)a.play('rack',.01,1,null,{gap:0});
      return a.shots.size;
    });
    assert.equal(count,17);
    await p.keyboard.down('h');
    try{
      await p.waitForFunction(()=>played.includes('horn'));
      assert.ok(await p.evaluate(()=>shiftDesk.sound.shots.size<=18));
    }finally{await p.keyboard.up('h')}
    await p.keyboard.press('u');await silent(p);
    await p.keyboard.press('u');await audible(p);
    await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await silent(p);
    await p.evaluate(()=>window.dispatchEvent(new Event('focus')));await audible(p);
    await p.keyboard.press('Escape');await silent(p);
    await p.click('[data-do=tab][data-tab=settings]');
    for(const key of ['effects','music','voice'])await p.locator('[data-set='+key+']').press('Home');
    await p.click('[data-do=resume]');
    await p.waitForFunction(()=>shiftDesk.sim.state.time>.5&&peak()<.00001);
    await p.keyboard.press('u');
    assert.match(await p.getAttribute('[data-action=sound]','aria-label'),/^Unmute.*levels are zero/);
    await p.keyboard.press('u');
    assert.match(await p.innerText('#notices'),/All sound levels are zero.*Settings/);
    await p.keyboard.press('Escape');await p.click('[data-do=tab][data-tab=settings]');
    await p.locator('[data-set=volume]').press('Home');await p.click('[data-do=resume]');
    assert.match(await p.getAttribute('[data-action=sound]','aria-label'),/^Mute.*Master volume is zero/);
    assert.equal(await p.locator('#notices .levels').count(),0);
    await p.reload();await ready(p);
    assert.deepEqual(await p.evaluate(()=>{const p=shiftDesk.profile;return [p.effects,p.voice,p.music,p.muted]}),[0,0,0,false]);
    await listen(p);await p.click('[data-do=tab][data-tab=settings]');
    for(const key of ['volume','effects','music'])await p.locator('[data-set='+key+']').press('End');
    await p.click('[data-do=tab][data-tab=shifts]');await p.click('[data-do=start]');await audible(p);
    for(let i=0;i<2;i++)await p.evaluate(()=>shiftDesk.retry());
    await audible(p);
    await p.waitForFunction(()=>[...playing.values()].filter(k=>k==='loading-dock').length===1);
    assert.equal(await p.evaluate(()=>[...playing.values()].filter(k=>k==='motor').length),1);
    await p.keyboard.down('w');
    try{await p.waitForFunction(()=>shiftDesk.sim.state.phase===1)}finally{await p.keyboard.up('w')}
    await p.waitForFunction(()=>!document.querySelector('#dispatch-caption').hidden);
    assert.equal(await p.innerText('#spoken'),'Forks in. Lift slowly.');
    assert.deepEqual(await p.evaluate(()=>[played.includes('forks'),played.includes('lift'),peak('voice')]),[true,false,0]);
    assert.deepEqual(app.errors,[]);
  }finally{await app.close()}
});

test('late audio recovery never repeats the instruction or delays the truck',{timeout:90000},async()=>{
  const app=await start({dist,origin}),p=app.page;
  try{
    await p.route('**/radio/lift.mp3',r=>r.fulfill({status:200,contentType:'audio/mpeg',body:'incomplete'}));
    await p.goto(app.origin+'/play.html');await ready(p);await listen(p);
    await p.click('[data-do=start]');await p.evaluate(()=>shiftDesk.sound.loaded);
    assert.deepEqual(await p.evaluate(()=>shiftDesk.sound.failed),['lift']);
    await p.keyboard.down('w');
    try{await p.waitForFunction(()=>shiftDesk.sim.state.phase===1)}finally{await p.keyboard.up('w')}
    assert.equal(await p.evaluate(()=>shiftDesk.sound.radio.caption),'Forks in. Lift slowly.');
    await p.unroute('**/radio/lift.mp3');
    await p.evaluate(()=>{dispatchEvent(new Event('online'));return shiftDesk.sound.loaded});
    await p.waitForFunction(()=>shiftDesk.sound.buffers.has('lift')&&shiftDesk.sim.state.speed<.05);
    assert.deepEqual(await p.evaluate(()=>[played.includes('lift'),played.includes('forks'),shiftDesk.sound.failed]),[false,true,[]]);
    assert.deepEqual(app.errors,[]);
  }finally{await app.close()}
});

test('a phone with no audio output still gets the full order, caption and shift clock',{timeout:90000},async()=>{
  const app=await start({dist,origin,width:568,height:320,mobile:true}),p=app.page;
  try{
    await p.addInitScript(()=>{window.AudioContext=class {constructor(){throw new Error('No output')}}});
    await p.goto(app.origin+'/play.html?mode=4');await ready(p);
    await p.tap('[data-do=start]');await p.waitForFunction(()=>shiftDesk.live&&shiftDesk.hud.touch);
    await p.keyboard.down('w');
    try{await p.waitForFunction(()=>shiftDesk.sim.state.phase===1)}finally{await p.keyboard.up('w')}
    await p.waitForFunction(()=>!document.querySelector('#dispatch-caption').hidden);
    assert.equal(await p.innerText('#spoken'),'Forks in. Lift slowly.');
    assert.match(await p.innerText('#clockplate'),/^\d\d:\d\d$/);
    assert.ok(await p.evaluate(()=>{
      const caption=document.querySelector('#dispatch-caption'),r=caption.getBoundingClientRect();
      const fits=selector=>{
        const box=document.querySelector(selector).getBoundingClientRect();
        return box.width&&box.height&&(r.right<=box.left||r.left>=box.right||r.top>=box.bottom||r.bottom<=box.top);
      };
      return !shiftDesk.sound.ctx&&caption.scrollWidth<=caption.clientWidth+1&&
        ['#clockplate','.load-ticket','[data-stick=drive]','[data-stick=lift]'].every(fits);
    }));
    await p.keyboard.down('e');
    try{await p.waitForFunction(()=>shiftDesk.sim.state.lifted)}finally{await p.keyboard.up('e')}
    assert.deepEqual(app.errors,[]);
  }finally{await app.close()}
});

test('the headset key, dispatch screen and session exit share the same mix',{timeout:120000},async()=>{
  const me=await wear(),p=me.page;
  try{
    await p.evaluate(()=>{shiftDesk.profile.trained=true;shiftDesk.stale=true});
    await listen(p);await me.enter();await p.evaluate(()=>shiftDesk.sound.loaded);
    assert.equal(await p.evaluate(()=>played.includes('loading-dock')),false);
    await me.press('right','b-button');await audible(p);
    await me.stick('left',0,-1);
    try{await me.until(()=>shiftDesk.sim.state.phase===1,null,30000)}finally{await me.stick('left',0,0)}
    await me.until(()=>shiftDesk.paper.screen.includes('Forks in. Lift slowly.')&&peak('voice')>.01);
    assert.ok(await p.evaluate(()=>shiftDesk.sound.track.level<.1));
    await me.press('right','b-button');
    await me.until(()=>shiftDesk.sim.state.paused&&!shiftDesk.sound.track&&!shiftDesk.sound.speech);
    await p.evaluate(()=>shiftDesk.display.xr.session.end());
    await me.until(()=>!shiftDesk.display.xr&&shiftDesk.desk.visible);await silent(p);
    assert.equal(await p.evaluate(()=>played.filter(k=>k==='loading-dock').length),1);
    assert.deepEqual(me.app.errors,[]);
  }finally{await me.leave()}
});
