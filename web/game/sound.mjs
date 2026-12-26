// The warehouse is spatial. Dispatch and the score stay clear of its echo.
import {calls,isASMR,Radio} from './radio.mjs';

export const horns=['horn','duck','airhorn','bike'];
const effects=[...horns,'wood','glass','spill','rack','bell','room','motor','motor2','electric','pump','jet','switch','reverse','clink','creak','forks','tilt','secured'];
const music='loading-dock';
export const clips=new Map([...effects,...Object.keys(calls),music].map(name=>{
  const folder=name===music?'music':calls[name]?'radio':'sfx';
  return [name,new URL('../'+folder+'/'+name+'.mp3',import.meta.url)];
}));
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
const HALL=[28,10,40];
// Where the truck makes its noises, in metres from the cab origin. Forward is -Z.
const spots={engine:[0,.55,.95],battery:[0,.35,.7],mast:[0,.95,-.8],alarm:[.35,1.95,1.05],horn:[0,.85,-.95],jet:[0,.8,1.4],tyres:[0,.05,0]};

/** Turns a vector by a quaternion. */
export function turn([i,j,k,w],[x,y,z]) {
  const a=2*(j*z-k*y),b=2*(k*x-i*z),c=2*(i*y-j*x);
  return [x+w*a+j*c-k*b,y+w*b+k*a-i*c,z+w*c+i*b-j*a];
}
/** A point on the truck, in the warehouse. */
export function onTruck(s,[x,y,z]) {
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw);
  return [s.x+x*c+z*n,s.y+y,s.z-x*n+z*c];
}
/** What a hall this size does to a click: a few distinct walls, then a tail that loses its treble first. */
export function echo(rate,[wide,high,deep]=HALL,seconds=1.7) {
  const n=Math.floor(rate*seconds),out=[new Float32Array(n),new Float32Array(n)];
  let seed=20260;
  const random=()=>{seed=seed*48271%2147483647;return seed/1073741823.5-1};
  const from=[1.3,1.1,-2],ear=[-.4,1.6,3];
  for(let axis=0;axis<3;axis++)for(const side of [-1,1]) {
    const size=[wide,high,deep][axis],wall=axis===1?(side>0?high:0):side*size/2;
    const d=[0,1,2].map(k=>(k===axis?2*wall-from[k]:from[k])-ear[k]),far=Math.hypot(...d);
    const at=Math.floor(far/343*rate),pan=clamp(d[0]/far,-1,1);
    if(at<n){out[0][at]+=(1-pan)*4.5/far;out[1][at]+=(1+pan)*4.5/far}
  }
  for(const x of out) {
    let low=0;
    for(let i=0;i<n;i++) {
      const t=i/rate,build=clamp((t-.012)/.05);
      low+=(random()-low)*(.62*Math.exp(-t*2.6)+.05);
      x[i]+=low*build*.34*Math.exp(-t*4.1);
    }
  }
  return out;
}

export class Soundscape {
  constructor() {
    this.buffers=new Map();
    this.loops=new Map();
    this.shots=new Set();
    this.latest=new Map();
    this.history=[];
    this.volume=.76;
    this.mix={effects:1,voice:.9,music:.7};
    this.radio=new Radio();
    this.focused=true;
    this.horn=0;
    this.failed=[];
    this.ear=[0,1.5,0];
    this.immersive=false;
  }
  enable() {
    if(!globalThis.AudioContext||!this.focused)return;
    if(!this.ctx) {
      try {this.ctx=new AudioContext({latencyHint:'interactive'})}
      catch {return} // Browser policy or an unavailable output device.
      const ctx=this.ctx;
      this.output=ctx.createGain();
      this.master=ctx.createDynamicsCompressor();
      this.master.threshold.value=-10;
      this.master.ratio.value=6;
      this.master.knee.value=6;
      this.master.attack.value=.005;
      this.master.release.value=.15;
      this.master.connect(this.output);
      this.channels={};
      for(const [name,gain] of Object.entries(this.mix)){
        const channel=this.channels[name]=ctx.createGain();
        channel.gain.value=gain;channel.connect(this.master);
      }
      this.output.gain.value=this.volume;
      this.output.connect(ctx.destination);
      if(ctx.createMediaStreamDestination){
        this.capture=ctx.createMediaStreamDestination();
        this.output.connect(this.capture);
      }
      const hall=this.hall=ctx.createConvolver(),filter=echo(ctx.sampleRate);
      const picture=ctx.createBuffer(2,filter[0].length,ctx.sampleRate);
      filter.forEach((x,i)=>picture.copyToChannel(x,i));
      hall.buffer=picture;hall.connect(this.channels.effects);
      this.load([...clips.keys()]);
    }
    if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
    return this.loaded;
  }
  load(names) {
    // A missing file costs just that sound. Nothing schedules an old event
    // when its download finishes.
    this.loaded=Promise.all(names.map(async name=>{
      try {
        const r=await fetch(clips.get(name));
        if(!r.ok)throw Error(name);
        this.buffers.set(name,await this.ctx.decodeAudioData(await r.arrayBuffer()));
      } catch {this.failed.push(name)}
    }));
  }
  reconnect(){
    if(this.failed.length)this.load(this.failed.splice(0));
  }
  setMix(p) {
    this.volume=p.muted?0:clamp(p.volume);
    for(const name of Object.keys(this.mix)){
      const level=this.mix[name]=clamp(p[name]);
      this.channels?.[name].gain.setTargetAtTime(level,this.ctx.currentTime,.008);
    }
    if(!this.volume||!this.mix.voice)this.cutVoice();
    if(!this.volume||!this.mix.effects)this.stopShots();
    if(!this.volume||!this.mix.music)this.pauseMusic();
    this.output?.gain.setTargetAtTime(this.focused?this.volume:0,this.ctx.currentTime,.008);
  }
  focus(shown) {
    this.focused=shown;
    if(!shown)this.silence();
    this.output?.gain.setTargetAtTime(shown?this.volume:0,this.ctx.currentTime,.008);
    if(shown&&this.ctx?.state==='suspended')this.ctx.resume().catch(()=>{});
  }
  /** Puts the ears where the head is. */
  listen(s) {
    const q=[s.earI,s.earJ,s.earK,s.earW],ears=this.ctx.listener;
    if(!(Math.hypot(...q)>.5))return;
    this.ear=[s.earX,s.earY,s.earZ];
    const ahead=turn(q,[0,0,-1]),up=turn(q,[0,1,0]);
    if(ears.positionX) {
      ears.positionX.value=this.ear[0];ears.positionY.value=this.ear[1];ears.positionZ.value=this.ear[2];
      ears.forwardX.value=ahead[0];ears.forwardY.value=ahead[1];ears.forwardZ.value=ahead[2];
      ears.upX.value=up[0];ears.upY.value=up[1];ears.upZ.value=up[2];
    } else {ears.setPosition(...this.ear);ears.setOrientation(...ahead,...up)}
  }
  far(at){return Math.hypot(at[0]-this.ear[0],at[1]-this.ear[1],at[2]-this.ear[2])}
  put(pan,at) {
    if(pan.positionX){pan.positionX.value=at[0];pan.positionY.value=at[1];pan.positionZ.value=at[2]}
    else pan.setPosition(...at);
  }
  // Distance (level and treble), then direction. A share goes round the hall.
  source(name,{loop=false,at=null,side=0,echo:wet=.1}={}) {
    const buffer=this.buffers.get(name);
    if(!buffer) return;
    const ctx=this.ctx, voice=ctx.createBufferSource(), amp=ctx.createGain(), send=ctx.createGain();
    voice.buffer=buffer;voice.loop=loop;
    const tone=ctx.createBiquadFilter();tone.type='lowpass';tone.frequency.value=20000;tone.Q.value=.3;
    voice.connect(tone);tone.connect(amp);
    let pan=null;
    if(at) {
      pan=ctx.createPanner();
      // The alarm's two HRTF channels nearly cancel on a mono phone speaker.
      // Keep directional headphone cues in XR and cap costly impact panners.
      const binaural=name==='reverse'?this.immersive:loop||this.shots.size<11;
      pan.panningModel=binaural?'HRTF':'equalpower';
      pan.rolloffFactor=0;this.put(pan,at);
    } else if(side&&ctx.createStereoPanner) {pan=ctx.createStereoPanner();pan.pan.value=side}
    if(pan)amp.connect(pan).connect(this.channels.effects);else amp.connect(this.channels.effects);
    send.gain.value=wet;amp.connect(send);send.connect(this.hall);
    const slot={name,voice,tone,amp,pan,send};
    voice.onended=()=>{this.shots.delete(slot);for(const node of [voice,tone,amp,pan,send])node?.disconnect()};
    return slot;
  }
  /** One sound, once. `at` is a place in the warehouse; without it the sound is in the ears. */
  play(name,volume=.6,rate=1,at=null,{dull=20000,gap=.065,horn=false}={}) {
    // A collapsing aisle can fill every slot. Keep the last one for the driver.
    if(this.ctx?.state!=='running'||!this.focused||this.shots.size>=(horn?18:17)||volume<.008||!this.volume||!this.mix.effects)return;
    const now=this.ctx.currentTime;
    if(now-(this.latest.get(name)??-1)<gap) return;
    const d=at?this.far(at):0;
    const slot=this.source(name,{at,echo:at?clamp(.13+d*.028,0,.55):.05});
    if(!slot) return;
    this.latest.set(name,now);
    slot.voice.playbackRate.value=clamp(rate,.3,1.9);
    slot.tone.frequency.value=Math.min(dull,20000/(1+d*.10));
    slot.amp.gain.value=clamp(volume/(1+.10*Math.max(0,d-1.6)));
    this.shots.add(slot);
    slot.voice.start();
  }
  /** A sound that carries on. `far` fades it with distance, for someone who has left the truck. */
  loop(name,gain,rate=1,{file=name,at=null,far=false,side=0,dull=20000,from=0}={}) {
    if(gain<.001)gain=0;
    let slot=this.loops.get(name);
    if(!slot) {
      if(!gain||!this.volume||!this.mix.effects) return;
      slot=this.source(file,{loop:true,at,side,echo:at?.07:0});
      if(!slot) return;
      slot.amp.gain.value=0;
      slot.voice.start(0,from);
      this.loops.set(name,slot);
    }
    const t=this.ctx.currentTime;
    if(at) {
      this.put(slot.pan,at);
      const d=far?this.far(at):0;
      gain/=1+.42*Math.max(0,d-1.4);
      dull=Math.min(dull,20000/(1+d*.22));
      const wet=clamp(.07+d*.05,0,.6);
      if(Math.abs((slot.wet??-1)-wet)>.01){slot.send.gain.setTargetAtTime(wet,t,.1);slot.wet=wet}
    }
    if(Math.abs((slot.dull??20000)-dull)>50){slot.tone.frequency.setTargetAtTime(dull,t,.09);slot.dull=dull}
    if(Math.abs((slot.level??-10)-gain)>.002||!gain&&slot.level) {
      slot.amp.gain.setTargetAtTime(gain,t,.045);
      slot.level=gain;
    }
    if(Math.abs((slot.rate??-1)-rate)>.004) {
      slot.voice.playbackRate.setTargetAtTime(rate,t,.08);
      slot.rate=rate;
    }
  }
  // Keep one music transport and one radio channel independent of the
  // eighteen spatial impact voices. Neither follows the replay speed.
  dry(name,channel,from=0) {
    const buffer=this.buffers.get(name);
    if(!buffer||!this.volume||!this.mix[channel])return;
    const ctx=this.ctx,voice=ctx.createBufferSource(),amp=ctx.createGain();
    voice.buffer=buffer;voice.loop=channel==='music';
    amp.gain.value=0;
    voice.connect(amp).connect(this.channels[channel]);
    voice.onended=()=>{
      if(this.speech?.voice===voice)this.speech=null;
      voice.disconnect();amp.disconnect();
    };
    voice.start(0,from);
    return {voice,amp,name,start:ctx.currentTime-from};
  }
  retire(slot) {
    if(!slot)return;
    const at=this.ctx.currentTime;
    slot.amp.gain.setTargetAtTime(0,at,.005);
    slot.voice.stop(at+.032);
  }
  cutVoice(){this.retire(this.speech);this.speech=null}
  stopShots(){
    for(const slot of this.shots)this.retire(slot);
    this.shots.clear();
  }
  pauseMusic() {
    if(!this.track)return;
    this.offset=(this.ctx.currentTime-this.track.start)%this.track.voice.buffer.duration;
    this.retire(this.track);this.track=null;
  }
  stopAlarm(){
    const slot=this.loops.get('reverse');
    if(!slot)return;
    this.retire(slot);this.loops.delete('reverse');
  }
  score(level) {
    if(!level){this.pauseMusic();return}
    const track=this.track??=this.dry(music,'music',this.offset);
    if(track&&level!==track.level){
      track.amp.gain.setTargetAtTime(level,this.ctx.currentTime,level<track.level?.025:.24);
      track.level=level;
    }
  }
  stop() {
    this.radio=new Radio();
    this.cutVoice();this.pauseMusic();this.offset=0;
    for(const slot of [...this.loops.values(),...this.shots])this.retire(slot);
    this.loops.clear();this.shots.clear();this.latest.clear();
    this.forks=this.parked=false;this.reach=undefined;
    this.wasHorn=this.reversing=this.wasJet=this.wasReplay=false;
    this.lastTape=0;this.history.length=0;this.wasBanks=0;this.wasRecall=0;this.wasSaves=0;this.wasLever=0;
    this.lastLights=undefined;
  }
  silence() {
    this.radio.hush();this.cutVoice();this.stopShots();this.idle();
  }
  idle(room=false) {
    this.pauseMusic();this.stopAlarm();
    for(const name of this.loops.keys())if(!room||!name.startsWith('room'))this.loop(name,0);
  }
  // The hall itself: one recording heard twice, out of step, so it comes from all round.
  air(s,rate) {
    const level=s.power?.17:.05;
    this.loop('room left',level,rate,{file:'room',side:-.85});
    this.loop('room right',level,rate*.94,{file:'room',side:.85,from:4.1});
  }
  impact(n,rate,catalog) {
    const at=[n.x,n.y,n.z],pitch=(.92+.03*((n.id+11)%6))*rate;
    const play=(name,volume,speed=pitch,options)=>this.play(name,volume,speed,at,options);
    switch(n.kind) {
      case 1: play('wood',clamp(n.speed*.115,.08,.62));if(n.speed>3.2)play('rack',clamp((n.speed-3)*.07,0,.24),1.5*rate,{dull:1500});break;
      case 2: play('wood',.48,pitch*.83);break;
      case 3: {
        const material=catalog?.[n.code]?.material;
        play(n.code===14?'spill':material===1||material===2?'glass':'wood',.9);
        if(material===7) play('duck',.72);
        break;
      }
      case 4: play('rack',.95);play('wood',.5,.5*rate,{dull:700});break;
      case 5: play('switch',.24,1.25*rate);break;
      case 6: play('glass',.5);play('spill',.88,rate);break;
      case 7:
        if(n.code===0){
          if(this.buffers.has('secured'))play('secured',.59,rate);
          else play('wood',.40,.88*rate);
        }else this.play('bell',.61,rate);
        break;
      case 9: this.play('switch',.5,rate);break;
      case 10: this.play('switch',.5,rate);break;
      case 11: play('jet',.95,.84*rate);break;
    }
  }
  // Things a hand does in the cab, numbered in game/shift/operator.blood.
  cue(n,s) {
    const at=this.immersive&&(s.cueX||s.cueY||s.cueZ)?[s.cueX,s.cueY,s.cueZ]:null;
    switch(n) {
      case 1:this.play('switch',.5,.8,at);this.play('motor2',.5,.62,at&&onTruck(s,spots.engine));break;
      case 2:this.play('switch',.5,.62,at);break;
      case 3:this.play('switch',.2,1.8,at);break;
      case 4:this.play('wood',.5,1.35,at);this.play('bell',.42,1.25,at);break;
      case 5:this.play('bell',.5,1.12,at);break;
      case 6:this.play('switch',.4,1.3,at);break;
      case 7:this.play('switch',.35,.5,at);break;
      case 8:this.play('duck',.6,1.12,at);break;
      case 9:this.foot=!this.foot;this.play('wood',.20,(this.foot?.60:.67)+Math.random()*.08,at,{dull:820});break;
    }
  }
  // What the room and the people in it did this frame.
  room(s) {
    if(s.banks>(this.wasBanks??0)&&s.banks<6)this.play('switch',.85,.42,[0,8.4,21-6.6*s.banks],{gap:0});
    this.wasBanks=s.banks;
    const hand=this.ear.map((x,i)=>x+turn([s.earI,s.earJ,s.earK,s.earW],[0,-.1,-.6])[i]);
    if(s.social===1){this.play('wood',.75,1.85,hand,{gap:0});this.play('bell',.18,1.5,hand)}
    if(s.recall&&!this.wasRecall){const cord=onTruck(s,[0,1.66,-.285]);this.play('switch',.45,.55,cord,{gap:0});this.play('bell',.34,.66,cord,{gap:0})}
    this.wasRecall=s.recall;
    if(s.saves>(this.wasSaves??0))this.play('bell',.36,1.42,onTruck(s,[0,1.7,-1.5]),{gap:0});
    this.wasSaves=s.saves;
    if(s.social===2)this.play('bell',.7,1.18,hand,{gap:0});
  }
  step(s,catalog,mode,now) {
    if(!this.focused)return;
    const call=this.radio.read(s,catalog?.[s.cargo],mode,now);
    const forks=s.phase===1&&(s.aligned||s.engaged)&&!s.lifted;
    const entered=!s.replaying&&forks&&!this.forks;
    if(!s.replaying)this.forks=forks;
    if(this.ctx?.state!=='running')return;
    const parked=s.replaying?!!s.still:!!s.paused;
    if(parked&&!this.parked||!!s.replaying!==!!this.wasReplay)this.stopShots();
    this.parked=parked;
    if(!this.radio.current||call)this.cutVoice();
    if(call)this.speech=this.dry(call,'voice');
    if(this.speech){
      // Normal acceleration can light two bars. Ease down between words
      // without cutting a call short. Urgent instructions take over outright.
      const level=!s.result&&(s.nerve>.44||s.speed<-.23)?.48:.75;
      if(level!==this.speech.level){
        this.speech.amp.gain.setTargetAtTime(level,this.ctx.currentTime,call?.008:.035);
        this.speech.level=level;
      }
    }
    this.listen(s);
    if(s.cue) this.cue(s.cue,s);
    if(this.immersive&&!s.replaying)this.room(s);
    // The final signature and engine shutdown can share a physics frame.
    if(!s.replaying&&!parked){
      for(const n of s.notes){this.impact(n,1,catalog);this.history.push(n)}
      if(this.history.length>1400)this.history.splice(0,this.history.length-1200);
    }
    if(parked||s.result&&!s.replaying&&s.due<0) {
      // In a headset the engine stops and the warehouse carries on.
      this.idle(this.immersive);
      if(this.immersive)this.air(s,1);
      this.wasReplay=s.replaying;this.lastTape=s.tapeTime;
      return;
    }
    const alert=s.speed<-.23||s.horn||s.nerve>.24||s.interruption;
    this.score(isASMR(s,mode)||s.replaying||s.result?0:alert?.032:this.speech?.066:.255);
    if(entered)this.play('forks',.49,1.22,[s.px,s.py+.1,s.pz],{gap:.65});
    const speed=Math.abs(s.speed), work=clamp(speed*.22), quiet=s.cam===3&&!this.immersive?.48:1;
    const machinery=quiet*(this.speech?.64:1);
    const rate=s.replaying?clamp(s.tapeRate,.46,1.35):1;
    const electric=[1,3,6,7,11].includes(s.vehicle),far=this.immersive&&!!s.foot;
    const on=spot=>({at:onTruck(s,spots[spot]),far});
    const tilt=Math.abs(s.pitch);
    const pump=clamp(Math.abs(s.lever)+tilt*(this.buffers.has('tilt')?.19:.54)+Math.abs((this.reach??s.reach)-s.reach)*39);
    // Lifting something heavy drags the engine down before the governor catches it.
    const strain=pump*Math.min(1,s.load/1800)*.09;
    this.air(s,rate);
    this.loop('motor',electric?0:machinery*(.32+work*.24+pump*.06),(.81+work*.63-strain)*rate,on('engine'));
    this.loop('motor2',electric?machinery*(.1+.34*work):0,(.77+work*.68-strain)*rate,on('battery'));
    this.loop('electric',electric?.31*work*machinery:0,(.7+work*.57)*rate,on('battery'));
    this.loop('pump',pump*.52*machinery,(.88+Math.min(1,s.load/1800)*.23+pump*.15)*rate,on('mast'));
    this.loop('tilt',tilt*.48*machinery,(s.pitch<0?.86:1.09)*rate,on('mast'));
    this.loop('tyres',clamp(speed*.055,0,.26)*machinery,(.8+speed*.10)*rate,{...on('tyres'),file:'room',dull:640,from:2});
    // A load that is about to leave says so first: glass chatters, everything else creaks.
    const nerve=s.nerve>.05?s.nerve:0,brittle=[1,2,3].includes(catalog?.[s.cargo]?.material);
    const there={at:[s.px,s.py+.7,s.pz],far:true,dull:9000+9000*nerve};
    this.loop('clink',brittle?.10*nerve+.62*nerve*nerve:.12*nerve*nerve,(.86+.34*nerve)*rate,there);
    this.loop('creak',brittle?.16*nerve:.12*nerve+.60*nerve*nerve,(.80+.42*nerve)*rate,there);
    this.reach=s.reach;
    if(s.speed<-.23)this.loop('reverse',.26*quiet,rate,on('alarm'));
    else this.stopAlarm();
    if(s.horn&&!this.wasHorn)this.play(horns[this.horn]??'horn',.66,rate,onTruck(s,spots.horn),{horn:true});
    if(s.firing&&!this.wasJet) this.play('jet',.72,rate,onTruck(s,spots.jet));
    if(this.lastLights!==undefined && s.lights!==this.lastLights) this.play('switch',.45,rate,onTruck(s,[.3,1,-.4]));
    if(s.knock>0) {
      const top=onTruck(s,[0,1+s.lift*.6,-.8]);
      this.play('wood',.35+s.knock*.5,.46,top,{dull:1500});this.play('switch',.35,.42,top);
    }
    const lever=Math.sign(Math.round(s.lever*4));
    if(this.immersive&&lever!==(this.wasLever??0))this.play('switch',.13,lever?1.55:1.2,onTruck(s,[.395,1,-.17]));
    this.wasLever=lever;
    this.wasHorn=s.horn; this.wasJet=s.firing; this.lastLights=s.lights;
    if(s.replaying) {
      const delta=s.tapeTime-this.lastTape;
      if(this.wasReplay && delta>=0 && delta<.25) for(const n of this.history) {
        if(n.time>this.lastTape && n.time<=s.tapeTime) this.impact(n,rate,catalog);
      }
    }
    this.lastTape=s.tapeTime;this.wasReplay=s.replaying;
  }
}
