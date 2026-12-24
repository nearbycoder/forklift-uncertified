// Playback only. Every sound starts as one of the original, edited effects
// under web/sfx. No oscillator, generated noise, music or microphone input.
export const horns=['horn','duck','airhorn','bike'];
const files=[...horns,'wood','glass','spill','rack','bell','room','motor','motor2','electric','pump','jet','switch','reverse'];
const clip=name=>new URL('../sfx/'+name+'.mp3',import.meta.url);
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));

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
  source(name,loop=false) {
    const buffer=this.buffers.get(name);
    if(!buffer) return;
    const ctx=this.ctx, voice=ctx.createBufferSource(), amp=ctx.createGain();
    voice.buffer=buffer;voice.loop=loop;
    const pan=ctx.createStereoPanner?.();
    voice.connect(amp);
    if(pan) amp.connect(pan).connect(this.master);
    else amp.connect(this.master);
    return {voice,amp,pan};
  }
  play(name,volume=.6,rate=1,x=0) {
    if(!this.ctx||this.shots.size>=18||volume<.008||!this.volume) return;
    const now=this.ctx.currentTime;
    if(now-(this.latest.get(name)??-1)<.065) return;
    const slot=this.source(name);
    if(!slot) return;
    this.latest.set(name,now);
    slot.voice.playbackRate.value=clamp(rate,.3,1.9);
    slot.amp.gain.value=clamp(volume);
    if(slot.pan) slot.pan.pan.value=clamp(x,-1,1);
    this.shots.add(slot);
    slot.voice.onended=()=>{this.shots.delete(slot); slot.amp.disconnect();slot.pan?.disconnect()};
    slot.voice.start();
  }
  loop(name,gain,rate=1) {
    let slot=this.loops.get(name);
    if(!slot) {
      if(!gain||!this.volume) return;
      slot=this.source(name,true);
      if(!slot) return;
      slot.amp.gain.value=0;
      slot.voice.start();
      this.loops.set(name,slot);
    }
    const t=this.ctx.currentTime;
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
    this.lastTape=0;this.history.length=0;
    this.lastLights=undefined;
  }
  silence() {
    if(!this.ctx) return;
    for(const name of this.loops.keys())this.loop(name,0);
  }
  impact(n,s,rate,catalog) {
    const dx=n.x-s.x,dz=n.z-s.z;
    const side=(dx*Math.cos(s.yaw)-dz*Math.sin(s.yaw))/5;
    const close=clamp(1.3-Math.hypot(dx,dz)*.073,.19,1);
    const pitch=(.92+.03*((n.id+11)%6))*rate;
    switch(n.kind) {
      case 1: this.play('wood',clamp(n.speed*.104,.08,.54)*close,pitch,side);break;
      case 2: this.play('wood',.43*close,pitch*.83,side);break;
      case 3: {
        const material=catalog?.[n.code]?.material;
        this.play(n.code===14?'spill':material===1||material===2?'glass':'wood',.82*close,pitch,side);
        if(material===7) this.play('duck',.66*close,pitch,side);
        break;
      }
      case 4: this.play('rack',.85*close,pitch,side);break;
      case 5: this.play('switch',.22*close,1.25*rate,side);break;
      case 6: this.play('glass',.45*close,pitch,side);this.play('spill',.81*close,rate,side);break;
      case 7: if(n.code===0) this.play('wood',.34,.88*rate);else this.play('bell',.61,rate);break;
      case 9: this.play('switch',.5,rate);break;
      case 10: this.play('switch',.5,rate);break;
      case 11: this.play('jet',.83*close,.84*rate,side);break;
    }
  }
  // Things a hand does in the cab, numbered in game/shift/operator.blood.
  cue(n) {
    switch(n) {
      case 1:this.play('switch',.5,.8);this.play('motor2',.5,.62);break;
      case 2:this.play('switch',.5,.62);break;
      case 3:this.play('switch',.2,1.8);break;
      case 4:this.play('wood',.5,1.35);this.play('bell',.42,1.25);break;
      case 5:this.play('bell',.5,1.12);break;
      case 6:this.play('switch',.4,1.3);break;
      case 7:this.play('switch',.35,.5);break;
      case 8:this.play('duck',.6,1.12);break;
      case 9:this.play('wood',.10,.62+Math.random()*.16);break;
    }
  }
  step(s,catalog) {
    if(!this.ctx) return;
    if(s.cue) this.cue(s.cue);
    if(s.paused&&!s.replaying||s.still&&s.replaying||s.result&&!s.replaying&&s.due<0) {
      this.silence();return;
    }
    const speed=Math.abs(s.speed), work=clamp(speed*.22), quiet=s.cam===3?.48:1;
    const rate=s.replaying?clamp(s.tapeRate,.46,1.35):1;
    const electric=[1,3,6,7,11].includes(s.vehicle);
    this.loop('room',s.power?.28:.086,rate);
    this.loop('motor',electric?0:quiet*(.32+work*.24),(.81+work*.63)*rate);
    this.loop('motor2',electric?quiet*(.1+.34*work):0,(.77+work*.68)*rate);
    this.loop('electric',electric?.31*work:0,(.7+work*.57)*rate);
    const pump=clamp(Math.abs(s.lever)+Math.abs(s.pitch)*.54+Math.abs((this.reach??0)-s.reach)*39);
    this.loop('pump',pump*.52*quiet,(.88+Math.min(1,s.load/1800)*.23+pump*.15)*rate);
    this.reach=s.reach;
    if(s.speed<-.23) {
      this.loop('reverse',.26*quiet,rate);
    } else if(this.loops.has('reverse')) {
      const slot=this.loops.get('reverse');
      slot.amp.gain.setTargetAtTime(0,this.ctx.currentTime,.015);
      slot.voice.stop(this.ctx.currentTime+.064);
      this.loops.delete('reverse');
    }
    if(s.horn&&!this.wasHorn) this.play(horns[this.horn]??'horn',.66,rate);
    if(s.firing&&!this.wasJet) this.play('jet',.72,rate);
    if(this.lastLights!==undefined && s.lights!==this.lastLights) this.play('switch',.45,rate);
    this.wasHorn=s.horn; this.wasJet=s.firing; this.lastLights=s.lights;
    if(s.replaying) {
      const delta=s.tapeTime-this.lastTape;
      if(this.wasReplay && delta>=0 && delta<.25) for(const n of this.history) {
        if(n.time>this.lastTape && n.time<=s.tapeTime) this.impact(n,s,rate,catalog);
      }
    } else {
      for(const n of s.notes){this.impact(n,s,1,catalog);this.history.push(n)}
      if(this.history.length>1400) this.history.splice(0,this.history.length-1200);
    }
    this.lastTape=s.tapeTime;this.wasReplay=s.replaying;
  }
}
