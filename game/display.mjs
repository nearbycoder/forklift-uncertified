import {createGLRenderer} from '../host/gl/renderer.js';
import {openSession} from '../host/xr/session.js';
import {createXRInput} from '../host/xr/input.js';
import {createQuality} from '../host/xr/adapt.js';
import * as abi from '../host/abi.js';

export function buffer(width,height=width,flip=false) {
  const canvas=document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(flip){ctx.translate(0,height);ctx.scale(1,-1)}
  return ctx;
}
function shadow() {
  const b=buffer(128);
  const g=b.createRadialGradient(64,64,0,64,64,64);
  for(const [pos,a] of [[0,1],[.38,.93],[.66,.63],[.85,.23],[1,0]]) g.addColorStop(pos,'rgba(255,255,255,'+a+')');
  b.fillStyle=g; b.fillRect(0,0,128,128);
  return b.canvas;
}
function unavailable() {
  const b=buffer(192,108,true);
  b.fillStyle='#162631';b.fillRect(0,0,192,108);
  b.fillStyle='#eac348';b.font='bold 15px monospace';b.fillText('CAM 02   OFF',32,58);
  return b.canvas;
}

export class Display {
  static async make(canvas) {
    const r=await createGLRenderer(canvas,{font:new URL('../fonts/atlas.png',import.meta.url).href});
    if(!r) throw new Error('The cab needs WebGL 2. Enable hardware acceleration or try a different browser.');
    return new Display(canvas,r);
  }
  constructor(canvas,renderer) {
    this.canvas=canvas;this.renderer=renderer;this.split=false;this.xr=null;this.mirrorAt=-1;
    this.shade=shadow();this.blank=unavailable();this.operator=null;this.broken=false;this.mirrorVisible=false;
  }
  resize(scale=1,width=this.canvas.clientWidth,height=this.canvas.clientHeight) {
    if(this.xr) return;
    const d=Math.min(devicePixelRatio,1.6,Math.sqrt(3024000/Math.max(1,width*height)))*scale;
    const w=Math.max(2,Math.round(width*d/2)*2),h=Math.max(2,Math.round(height*d/2)*2);
    if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h}
    this.regions=[[0,0,w/2,h],[w/2,0,w/2,h]];
  }
  async prepare(sim) {
    this.renderer.reset();
    this.renderer.shadows=Boolean(this.renderer.drawShadows && sim.options.quality>0 && sim.options.shadows!==false);
    this.mirrorAt=-1;
    this.mirrorVisible=false;
    this.renderer.setTexture(2,this.shade);
    this.renderer.setTexture(3,this.blank);
    sim.ratio=this.canvas.width/this.canvas.height;
    sim.flat(0);
    sim.x.sync(this.renderer);
    this.renderer.prepare(sim.x);
    await this.renderer.ready();
  }
  async enter(sim,{visibility,end}={}) {
    const xr=await openSession({renderer:this.renderer,wants:sim.x.wants,targetHz:sim.x.targetHz,
      onVisibility:visibility,onEnd:()=>{this.xr=null;this.input=null;this.quality=null;end?.()}});
    this.xr=xr; this.input=createXRInput(xr.session,xr.space,xr);
    this.quality=createQuality(xr,this.renderer);
    sim.clear(); sim.view.yaw=sim.view.pitch=0;
    return xr;
  }
  run(sim,dt,now=performance.now(),frame=null) {
    const {renderer:r,xr}=this;
    const pose=xr&&frame?.getViewerPose(xr.space);
    // A tracking gap has no new simulation frame or events to publish.
    if(xr&&!pose)return null;
    const x=sim.x, v=sim.view;
    const split=this.split && !xr && !sim.state.replaying;
    sim.ratio=this.canvas.width/this.canvas.height*(split?.5:1);
    v.clock+=dt;
    const reverse=v.mirror && v.cam===0 && !sim.state.replaying && sim.options.presentation!==1;
    // Draw a read-only pass from the previous pose first. The normal frame
    // that follows then restores the primary matrices and all telemetry.
    if(reverse && (this.mirrorAt<0 || now-this.mirrorAt>(xr?102:66))) {
      sim.flat(0,1); x.sync(r); r.begin(x); r.drawCamera(x);
      this.mirrorAt=now;this.mirrorVisible=true;
    }
    if(xr) {
      this.input.write(frame,pose,x.input);
      x.input[abi.IN_BEAT]=abi.NO_BEAT;
      sim.tick(xr.visible?dt:0);
      x.sync(r);
      this.operator?.(sim,r,now);
      for(let k=0;k<x.out[abi.OUT_EVENTS]*abi.EVENT_STRIDE;k+=abi.EVENT_STRIDE){
        if(x.events[k]===abi.EVENT_HAPTIC) this.input.pulse(x.events[k+1],x.eventFloats[k+2],x.eventFloats[k+3]);
      }
      this.quality.update(now,pose);
      r.begin(x); r.drawXR(x,frame,pose);
    } else {
      sim.flat(dt);x.sync(r);
      if(r.shadows)r.drawShadows(x,()=>sim.flat(0,3));
      r.begin(x);
      if(split) {
        const d=sim.state.driver;
        r.drawFlat(x,this.regions[d]);
        sim.flat(0,2);r.begin(x);r.drawFlat(x,this.regions[1-d]);
      } else r.drawFlat(x);
    }
    return sim.state;
  }
}
