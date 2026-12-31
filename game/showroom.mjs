import {Shift,shiftModule} from './simulation.mjs';
import {Display} from './display.mjs';

let modulePromise;
export function getModule(arrived) {
  return modulePromise??=shiftModule(arrived).catch(e=>{modulePromise=undefined;throw e});
}

// Marketing and the workshop use the actual fleet kit and cockpit meshes.
export class Showroom {
  constructor(canvas,{error,ready}={}) {
    this.canvas=canvas;this.error=error;this.ready=ready;
    this.yaw=2.42;this.pitch=-.237;this.zoom=1.07;this.revision=0;this.show=true;
    this.autoplay=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.resize=new ResizeObserver(()=>this.fit());
    this.resize.observe(canvas);
    this.observer=new IntersectionObserver(entries=>{this.show=entries[0].isIntersecting;this.request()});
    this.observer.observe(canvas);
    canvas.addEventListener('pointerdown',e=>{
      this.drag={x:e.clientX,y:e.clientY,yaw:this.yaw,pitch:this.pitch};
      canvas.setPointerCapture(e.pointerId);this.manual=true;
    });
    canvas.addEventListener('lostpointercapture',()=>{this.drag=null});
    canvas.addEventListener('pointermove',e=>{
      if(!this.drag)return;
      this.yaw=this.drag.yaw-(e.clientX-this.drag.x)*.009;
      this.pitch=Math.max(-.88,Math.min(.024,this.drag.pitch-(e.clientY-this.drag.y)*.007));
      this.request();
    });
    canvas.addEventListener('keydown',e=>{
      if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){
        e.preventDefault();this.manual=true;
        this.yaw+=(e.code==='ArrowLeft'?.2:e.code==='ArrowRight'?-.2:0);
        this.pitch=Math.max(-.88,Math.min(.024,this.pitch+(e.code==='ArrowDown'?.09:e.code==='ArrowUp'?-.09:0)));
        this.request();
      }
    });
    canvas.addEventListener('dblclick',()=>this.home());
    this.frame=now=>{
      this.id=0;
      if(!this.sim||!this.show||this.busy||this.dead)return;
      const gap=now-(this.last??0);
      if(this.drag||gap>31){
        const dt=Math.min(.05,gap*.001);
        if(!this.manual&&this.autoplay)this.yaw+=dt*.175;
        const v=this.sim.view;
        v.yaw=this.yaw;v.pitch=this.pitch;v.zoom=this.zoom;
        this.d.run(this.sim,dt,now);
        this.last=now;
      }
      if(this.autoplay||this.drag)this.request();
    };
  }
  request(){if(!this.id&&!this.dead&&this.show)this.id=requestAnimationFrame(this.frame)}
  fit() {
    this.d?.resize(1);
    this.last=0;this.request();
  }
  home(){this.yaw=2.42;this.pitch=-.237;this.zoom=1.07;this.manual=false;this.last=0;this.request()}
  async select(options) {
    const rev=++this.revision;
    this.busy=true;
    try {
      this.resources??=Promise.all([getModule(),Display.make(this.canvas)]);
      const [mod,d]=await this.resources;
      if(this.dead||rev!==this.revision)return;
      this.d=d;
      if(this.previous)await this.previous;
      if(this.dead||rev!==this.revision)return;
      this.sim?.free();
      this.sim=new Shift(mod,{...options,mode:9,layout:1,presentation:1,quality:1,limit:0,surprises:false});
      this.sim.view.cam=4;
      this.sim.view.mirror=false;
      this.fit();
      this.previous=d.prepare(this.sim);
      await this.previous;
      if(this.dead||rev!==this.revision)return;
      this.busy=false;this.last=0;this.frame(performance.now());
      this.ready?.();
    } catch(e) {if(!this.dead){this.busy=false;this.error?.(e)}}
  }
  destroy(){
    this.dead=true;cancelAnimationFrame(this.id);this.observer.disconnect();this.resize.disconnect();
    this.sim?.free();this.d?.renderer.reset();
    this.d?.renderer.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
