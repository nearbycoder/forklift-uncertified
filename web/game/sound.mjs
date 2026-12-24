// Every sound starts as one of the original, edited effects under web/sfx. There
// is no oscillator, music or microphone input. Each has a place in the warehouse
// and is heard from wherever the head is. The echo is a filter worked out from
// the size of the hall; it only ever colours those effects.
export const horns=['horn','duck','airhorn','bike'];
const files=[...horns,'wood','glass','spill','rack','bell','room','motor','motor2','electric','pump','jet','switch','reverse','clink','creak'];
const clip=name=>new URL('../sfx/'+name+'.mp3',import.meta.url);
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
    this.horn=0;
    this.failed=[];
    this.ear=[0,1.5,0];
    this.immersive=false;
  }
  enable() {
    if(!globalThis.AudioContext) return;
    if(!this.ctx) {
      const ctx=this.ctx=new AudioContext({latencyHint:'interactive'});
      this.output=ctx.createGain();
      this.master=ctx.createDynamicsCompressor();
      this.master.threshold.value=-10;
      this.master.ratio.value=6;
      this.master.knee.value=6;
      this.master.attack.value=.005;
      this.master.release.value=.15;
      this.master.connect(this.output);
      this.output.gain.value=this.volume;
      this.output.connect(ctx.destination);
      if(ctx.createMediaStreamDestination){
        this.capture=ctx.createMediaStreamDestination();
        this.output.connect(this.capture);
      }
      const hall=this.hall=ctx.createConvolver(),filter=echo(ctx.sampleRate);
      const picture=ctx.createBuffer(2,filter[0].length,ctx.sampleRate);
      filter.forEach((x,i)=>picture.copyToChannel(x,i));
      hall.buffer=picture;hall.connect(this.master);
      this.loaded=Promise.all(files.map(async name=>{
        try {
          const r=await fetch(clip(name));
          if(!r.ok) throw Error(name);
          this.buffers.set(name,await ctx.decodeAudioData(await r.arrayBuffer()));
        } catch {this.failed.push(name)}
      }));
    }
    if(this.ctx.state!=='running') this.ctx.resume().catch(()=>{});
    return this.loaded;
  }
  setVolume(level) {
    this.volume=clamp(level);
    if(this.output) this.output.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.024);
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
  // Voice, then distance (level and treble), then direction. A share goes round the hall.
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
      // Past a dozen at once nobody can tell where each one is.
      pan.panningModel=loop||this.shots.size<11?'HRTF':'equalpower';
      pan.rolloffFactor=0;this.put(pan,at);
    } else if(side&&ctx.createStereoPanner) {pan=ctx.createStereoPanner();pan.pan.value=side}
    if(pan)amp.connect(pan).connect(this.master);else amp.connect(this.master);
    send.gain.value=wet;amp.connect(send);send.connect(this.hall);
    return {voice,tone,amp,pan,send};
  }
  /** One sound, once. `at` is a place in the warehouse; without it the sound is in the ears. */
  play(name,volume=.6,rate=1,at=null,{dull=20000,gap=.065}={}) {
    if(!this.ctx||this.shots.size>=18||volume<.008||!this.volume) return;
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
    slot.voice.onended=()=>{this.shots.delete(slot);for(const node of [slot.tone,slot.amp,slot.pan,slot.send])node?.disconnect()};
    slot.voice.start();
  }
  /** A sound that carries on. `far` fades it with distance, for someone who has left the truck. */
  loop(name,gain,rate=1,{file=name,at=null,far=false,side=0,dull=20000,from=0}={}) {
    let slot=this.loops.get(name);
    if(!slot) {
      if(!gain||!this.volume) return;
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
    if(Math.abs((slot.level??-10)-gain)>.002) {
      slot.amp.gain.setTargetAtTime(gain,t,.045);
      slot.level=gain;
    }
    if(Math.abs((slot.rate??-1)-rate)>.004) {
      slot.voice.playbackRate.setTargetAtTime(rate,t,.08);
      slot.rate=rate;
    }
  }
  stop() {
    if(!this.ctx) return;
    for(const {voice} of [...this.loops.values(),...this.shots]) voice.stop();
    this.loops.clear();this.shots.clear();this.latest.clear();
    this.wasHorn=this.reversing=this.wasJet=this.wasReplay=false;
    this.lastTape=0;this.history.length=0;this.wasBanks=0;this.wasRecall=0;this.wasSaves=0;this.wasLever=0;
    this.lastLights=undefined;
  }
  silence(room=false) {
    if(!this.ctx) return;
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
      case 7: if(n.code===0) play('wood',.40,.88*rate);else this.play('bell',.61,rate);break;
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
  step(s,catalog) {
    if(!this.ctx) return;
    this.listen(s);
    if(s.cue) this.cue(s.cue,s);
    if(this.immersive&&!s.replaying)this.room(s);
    if(s.paused&&!s.replaying||s.still&&s.replaying||s.result&&!s.replaying&&s.due<0) {
      // In a headset the engine stops and the warehouse carries on.
      this.silence(this.immersive);
      if(this.immersive)this.air(s,1);
      return;
    }
    const speed=Math.abs(s.speed), work=clamp(speed*.22), quiet=s.cam===3&&!this.immersive?.48:1;
    const rate=s.replaying?clamp(s.tapeRate,.46,1.35):1;
    const electric=[1,3,6,7,11].includes(s.vehicle),far=this.immersive&&!!s.foot;
    const on=spot=>({at:onTruck(s,spots[spot]),far});
    const pump=clamp(Math.abs(s.lever)+Math.abs(s.pitch)*.54+Math.abs((this.reach??0)-s.reach)*39);
    // Lifting something heavy drags the engine down before the governor catches it.
    const strain=pump*Math.min(1,s.load/1800)*.09;
    this.air(s,rate);
    this.loop('motor',electric?0:quiet*(.32+work*.24+pump*.06),(.81+work*.63-strain)*rate,on('engine'));
    this.loop('motor2',electric?quiet*(.1+.34*work):0,(.77+work*.68-strain)*rate,on('battery'));
    this.loop('electric',electric?.31*work:0,(.7+work*.57)*rate,on('battery'));
    this.loop('pump',pump*.52*quiet,(.88+Math.min(1,s.load/1800)*.23+pump*.15)*rate,on('mast'));
    this.loop('tyres',clamp(speed*.055,0,.26)*quiet,(.8+speed*.10)*rate,{...on('tyres'),file:'room',dull:640,from:2});
    // A load that is about to leave says so first: glass chatters, everything else creaks.
    const nerve=s.nerve>.05?s.nerve:0,brittle=[1,2,3].includes(catalog?.[s.cargo]?.material);
    const there={at:[s.px,s.py+.7,s.pz],far:true,dull:9000+9000*nerve};
    this.loop('clink',brittle?.10*nerve+.62*nerve*nerve:.12*nerve*nerve,(.86+.34*nerve)*rate,there);
    this.loop('creak',brittle?.16*nerve:.12*nerve+.60*nerve*nerve,(.80+.42*nerve)*rate,there);
    this.reach=s.reach;
    if(s.speed<-.23) {
      this.loop('reverse',.26*quiet,rate,on('alarm'));
    } else if(this.loops.has('reverse')) {
      const slot=this.loops.get('reverse');
      slot.amp.gain.setTargetAtTime(0,this.ctx.currentTime,.015);
      slot.voice.stop(this.ctx.currentTime+.064);
      this.loops.delete('reverse');
    }
    if(s.horn&&!this.wasHorn) this.play(horns[this.horn]??'horn',.66,rate,onTruck(s,spots.horn));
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
    } else {
      for(const n of s.notes){this.impact(n,1,catalog);this.history.push(n)}
      if(this.history.length>1400) this.history.splice(0,this.history.length-1200);
    }
    this.lastTape=s.tapeTime;this.wasReplay=s.replaying;
  }
}
