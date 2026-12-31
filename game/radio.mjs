import {fragile,warnDriver} from './guidance.mjs';
import {modes} from './simulation.mjs';

// Orientation borrows the quiet warehouse for its single training box.
export const isASMR=(s,mode)=>mode===modes.quiet&&!s.lesson;

// Reading time in milliseconds, including a breath between calls. No queued
// speech. These captions work even if the browser has no audio device.
export const calls={
  lift:['Forks in. Lift slowly.',2380],
  fragile:['Fragile load. Easy on the turns.',3020],
  handoff:['Handoff confirmed.',2090],
  clean:['Clean delivery.',1580],
  dents:['No dents. That’s new.',2420]
};

export class Radio {
  constructor(){this.used=new Set();this.current='';this.until=0}
  get caption(){return calls[this.current]?.[0]??''}
  hush(){this.current=''}

  // Only the delivery judge can confirm a handoff or a clean drop. A gate,
  // a lifted pallet and a completed contract all have different note codes.
  read(s,spec,mode,now) {
    if(now>=this.until)this.hush();
    if(isASMR(s,mode)||s.paused||s.replaying||s.foot||s.phase===5||s.notes.some(n=>n.kind===10)){
      this.hush();return;
    }
    const accepted=s.notes.find(n=>n.kind===7&&n.code>0&&n.code<3);
    if(accepted){
      if(accepted.code===2)return this.say('handoff',now);
      if(!s.gross&&!s.claims&&!s.penalty)return this.say(s.delivered<s.total?'dents':'clean',now);
    }
    if(s.result)return;
    if(s.horn||warnDriver(s)||s.interruption||s.speed<-.23){
      if(this.current==='lift'||this.current==='fragile')this.hush();
      return;
    }
    if(this.current==='lift'&&s.phase===0||this.current==='fragile'&&!s.engaged)this.hush();
    if(now<this.until||s.nerve>.24)return;
    if(s.phase===1&&!s.lifted&&(s.aligned||s.engaged)&&(!s.lesson||s.lesson===11))return this.say('lift',now);
    if(s.phase===2&&s.lifted&&s.engaged&&!s.backing&&s.dist>3&&fragile(spec))return this.say('fragile',now);
  }
  say(name,now){
    if(this.used.has(name))return;
    this.used.add(name);
    this.until=now+calls[name][1];
    this.current=name;
    return name;
  }
}
