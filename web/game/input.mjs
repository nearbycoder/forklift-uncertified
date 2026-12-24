import {controls} from './simulation.mjs';
const clamp=(v,a=-1,b=1)=>Math.min(b,Math.max(a,v));
const zone=v=>Math.abs(v)<.155?0:Math.sign(v)*clamp((Math.abs(v)-.155)/.845);
const held=(map,...keys)=>keys.some(k=>map.has(k));
const typing=el=>el?.matches('input,select,textarea,[contenteditable]');
const actions={KeyV:'camera',KeyC:'center',Escape:'pause',KeyP:'pause',Backspace:'reset',
  KeyB:'clean',KeyN:'swap',KeyY:'replay',KeyM:'map',KeyK:'build',KeyL:'lights',
  KeyO:'desk',F8:'photo',KeyU:'switch',KeyJ:'help',KeyI:'report',KeyT:'reach'};
const driving=new Set('KeyW KeyA KeyS KeyD ArrowUp ArrowLeft ArrowDown ArrowRight KeyQ KeyE KeyR KeyF KeyT KeyG Space ShiftLeft ShiftRight KeyH KeyX KeyZ Numpad8 Numpad2 Numpad4 Numpad6 Numpad0 Numpad5 Numpad7 Numpad9 Enter KeyI KeyJ KeyK KeyL Slash Period Comma'.split(' '));

function keyboard(keys,second,team) {
  const on=(...k)=>held(keys,...k);
  const main=(key,arrow)=>on(key)||!team&&on(arrow);
  if(second)return {
    gas:+on('ArrowUp')-on('ArrowDown'),turn:+on('ArrowRight')-on('ArrowLeft'),
    rise:+on('KeyI','Numpad8')-on('KeyK','Numpad2'),tilt:+on('KeyJ','Numpad4')-on('KeyL','Numpad6'),
    extend:+on('Numpad9','Period')-on('Numpad7','Comma'),fine:on('ShiftRight'),brake:on('Enter','Numpad0'),horn:on('Slash','Numpad5')
  };
  return {
    gas:+main('KeyW','ArrowUp')-main('KeyS','ArrowDown'),turn:+main('KeyD','ArrowRight')-main('KeyA','ArrowLeft'),
    rise:+on('KeyE')-on('KeyQ'),tilt:+on('KeyR')-on('KeyF'),extend:+on('KeyT')-on('KeyG'),
    brake:on('Space'),fine:on('ShiftLeft')||!team&&on('ShiftRight'),special:on('KeyX'),horn:on('KeyH'),boost:on('KeyZ')
  };
}
function merge(p,d) {
  for(const k in d) {
    if(typeof d[k]==='boolean') p[k] ||= d[k];
    else if(Math.abs(d[k])>Math.abs(p[k])) p[k]=d[k];
  }
}
function gamepad(p,pad) {
  const down=i=>pad.buttons[i]?.pressed??false;
  const trigger=i=>pad.buttons[i]?.value??0;
  const axis=i=>zone(pad.axes[i]||0);
  const pedals=trigger(7)-trigger(6);
  merge(p,{turn:axis(0),gas:Math.abs(pedals)>.1?pedals:-axis(1),rise:-axis(3),tilt:axis(2),
    extend:+down(13)-down(12),brake:down(0),fine:down(4),horn:down(2),special:down(5),boost:down(10)});
}

// Project the actual cab controls through the Blood camera matrices. The
// mouse can grab the rim and both levers even after changing seat position.
function projected(sim,local,rect) {
  const b=sim.x.input, s=sim.state;
  const c=Math.cos(s.yaw),n=Math.sin(s.yaw);
  const x=s.x+c*local[0]+n*local[2],y=s.y+local[1],z=s.z-n*local[0]+c*local[2];
  const row=k=>b[16+k]*x+b[20+k]*y+b[24+k]*z+b[28+k];
  const d=-row(2);
  if(d<.02)return null;
  return [(1+b[32]*row(0)/d)*rect.width*.5+rect.left,(1-b[37]*row(1)/d)*rect.height*.5+rect.top,rect.height*.5*b[37]/d];
}
function pick(sim,rect,x,y) {
  if(sim.view.cam!==0||sim.state.replaying)return null;
  const hand=sim.options.left?-1:1;
  let best=null,score=1;
  for(const [key,xyz,r] of [['horn',[0,1.168,-.291],.067],['lights',[-.399*hand,1.035,-.435],.055],
    ['rise',[.395*hand,1.015,-.17],.066],['tilt',[.51*hand,1.015,-.17],.066]]){
    const pt=projected(sim,xyz,rect);if(!pt)continue;
    const d=Math.hypot(pt[0]-x,pt[1]-y)/(pt[2]*r);
    if(d<score){best={key};score=d}
  }
  if(best)return best;
  const hub=projected(sim,[0,1.13,-.32],rect);
  if(!hub)return null;
  const radius=Math.hypot(x-hub[0],(y-hub[1])*1.16)/hub[2];
  return radius>.068&&radius<.27?{key:'turn',hub,theta:Math.atan2(y-hub[1],x-hub[0]),steer:sim.state.steer}:null;
}

export class Driver {
  constructor(canvas,ui,dispatch,enable) {
    this.canvas=canvas;this.ui=ui;this.dispatch=dispatch;this.enable=enable;
    this.keys=new Set();this.touches=new Map();this.pointers=new Map();this.padButtons=0;
    this.active=true;
    const keydown=e=>{
      if(typing(e.target)||e.altKey||e.ctrlKey||e.metaKey)return;
      if(!this.active&&e.code!=='Escape')return;
      if(e.code==='Space'&&e.target.tagName==='BUTTON'&&e.target.matches(':focus-visible'))return;
      const split=this.sim?.options.mode===11&&this.split;
      const action=actions[e.code];
      if(e.repeat&&(action||driving.has(e.code))){e.preventDefault();return}
      if(action&&action!=='reach'&&!(split&&['KeyI','KeyJ','KeyK','KeyL'].includes(e.code))){
        e.preventDefault();enable();dispatch(action);return;
      }
      if(driving.has(e.code)){e.preventDefault();this.keys.add(e.code);enable()}
    };
    window.addEventListener('keydown',keydown);
    window.addEventListener('keyup',e=>this.keys.delete(e.code));
    window.addEventListener('blur',()=>this.reset());
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('pointerdown',e=>{
      if(!this.active||!this.sim)return;
      enable();canvas.setPointerCapture(e.pointerId);
      const {clientX:x,clientY:y}=e;
      const hit=(!this.split&&e.button===0)?pick(this.sim,canvas.getBoundingClientRect(),x,y):null;
      if(hit?.key==='lights'){dispatch('lights');return}
      const v=this.sim.view;
      this.pointers.set(e.pointerId,{x,y,kind:hit?.key||'look',...hit,yaw:v.yaw,pitch:v.pitch,value:hit?.key==='horn'?true:0});
      canvas.classList.add('drag');
    });
    canvas.addEventListener('pointermove',e=>{
      const p=this.pointers.get(e.pointerId);
      if(!this.sim||!this.active)return;
      const {clientX:x,clientY:y}=e;
      if(!p) {
        if(e.pointerType==='mouse'&&!this.split)canvas.classList.toggle('grab',!!pick(this.sim,canvas.getBoundingClientRect(),x,y));
        return;
      }
      if(p.kind==='look'){
        const v=this.sim.view;
        const flip=v.cam===1||v.cam===2?1:-1;
        v.yaw=p.yaw+flip*(x-p.x)*.0053;
        v.pitch=clamp(p.pitch-(y-p.y)*.0048,-1.03,1.2);
      } else if(p.kind==='turn'){
        const angle=Math.atan2(y-p.hub[1],x-p.hub[0])-p.theta;
        p.value=clamp(p.steer+Math.atan2(Math.sin(angle),Math.cos(angle))/1.43);
      } else if(p.kind!=='horn')p.value=clamp((y-p.y)/68);
    });
    canvas.addEventListener('wheel',e=>{
      if(!this.active||!this.sim)return;
      e.preventDefault();
      const v=this.sim.view;
      if(v.cam===0&&!this.sim.state.replaying)v.depth=clamp(v.depth+e.deltaY*.0006,-.14,.20);
      else v.zoom=clamp(v.zoom+e.deltaY*.00096,.52,1.82);
    },{passive:false});
    canvas.addEventListener('dblclick',()=>dispatch('center'));
    ui.addEventListener('pointerdown',e=>{
      const t=e.target.closest('[data-key],[data-stick]');
      if(!t||!this.active)return;
      e.preventDefault();enable();t.setPointerCapture(e.pointerId);
      t.classList.add('held');
      this.touches.set(e.pointerId,t);
      if(t.dataset.stick)this.moveStick(t,e);
      else this.keys.add(t.dataset.key);
    });
    ui.addEventListener('pointermove',e=>{
      const el=this.touches.get(e.pointerId);if(el?.dataset.stick)this.moveStick(el,e);
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,e=>{
      const t=this.touches.get(e.pointerId);
      if(t){
        t.classList.remove('held');this.keys.delete(t.dataset.key);
        t.style.removeProperty('--x');t.style.removeProperty('--y');
        this.touches.delete(e.pointerId);
      }
      this.pointers.delete(e.pointerId);if(!this.pointers.size)canvas.classList.remove('drag');
    });
  }
  moveStick(t,e) {
    const rect=t.getBoundingClientRect();
    let x=(e.clientX-rect.left-rect.width/2)/(rect.width*.39);
    let y=(e.clientY-rect.top-rect.height/2)/(rect.height*.39);
    const rad=Math.max(1,Math.hypot(x,y));
    x/=rad;y/=rad;
    t.axes=[zone(x),zone(y)];
    t.style.setProperty('--x',x*32+'%');t.style.setProperty('--y',y*32+'%');
  }
  reset(){
    this.keys.clear();this.pointers.clear();
    for(const t of this.touches.values()){
      t.classList.remove('held');t.style.removeProperty('--x');t.style.removeProperty('--y')
    }
    this.touches.clear();
    this.canvas.classList.remove('drag','grab');
    this.sim?.clear();
  }
  poll(sim,split=false,xr=false) {
    this.sim=sim;this.split=split;
    sim.clear();
    if(!this.active||xr)return;
    const i=split?0:sim.state.driver;
    const p=sim.players[i];
    Object.assign(p,keyboard(this.keys,false,split));
    if(split)Object.assign(sim.players[1],keyboard(this.keys,true,true));
    const pads=navigator.getGamepads?.();
    if(pads){
      let n=0,buttons=0;
      for(const pad of pads)if(pad?.connected&&pad.mapping==='standard'){
        const at=split&&n===0&&pads.length>=1?1-n:i;
        gamepad(sim.players[at],pad);
        for(const j of [1,3,8,9,11])if(pad.buttons[j]?.pressed)buttons|=1<<j;
        n++;
        if(!split||n===2)break;
      }
      for(const [idx,action] of [[1,'reset'],[3,'camera'],[8,'swap'],[9,'pause'],[11,'center']]){
        if(buttons&1<<idx&&!(this.padButtons&1<<idx))this.dispatch(action);
      }
      this.padButtons=buttons;
    }
    for(const ctrl of this.pointers.values()) if(ctrl.kind!=='look')p[ctrl.kind]=ctrl.value;
    for(const t of this.touches.values()) if(t.axes) {
      if(t.dataset.stick==='drive'){p.gas=-t.axes[1];p.turn=t.axes[0]}
      else {p.rise=-t.axes[1];p.tilt=t.axes[0]}
    }
    if(sim.view.cam===3) {
      const z=sim.view.walk;
      z[0]=p.turn;z[2]=-p.gas;
      const l=Math.max(1,Math.hypot(z[0],z[2]));z[0]/=l;z[2]/=l;
    }
  }
}
