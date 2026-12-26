// The player shell. It owns the current shift, the animation loop and the
// path between the desk, the cab and the headset. Rules live in Blood.
import {Shift,modes as M} from './simulation.mjs';
import {Display} from './display.mjs';
import {Driver} from './input.mjs';
import {Hud} from './hud.mjs';
import {Soundscape} from './sound.mjs';
import {Evidence} from './share.mjs';
import {Desk} from './desk.mjs';
import {getModule} from './showroom.mjs';
import {supportedModes} from '../host/xr/session.js';
import {Paper} from './cabin.mjs';
import {addBills,nextSite,settle,shiftOptions,storage,usd,utcDay} from './progress.mjs';
import {modes,sites,staff} from '../../content/dispatch.mjs';
import {$,text} from '../ui.mjs';

const rates=[.42,1,.18];
const json=async path=>{
  const r=await fetch(new URL('../../content/'+path,import.meta.url));
  if(!r.ok)throw new Error('Dispatch lost '+path+'. Reload to try again.');
  return r.json();
};

class Game {
  constructor() {
    this.canvas=$('#yard');this.box=$('#game');this.last=0;this.token=0;this.fps=0;this.busy=true;
    this.store=storage();this.profile=this.store.read();
    this.sound=new Soundscape();
    this.selection={mode:M.career,site:nextSite(this.profile),vehicle:this.profile.vehicle};
  }

  async boot() {
    const bar=$('#load-bar'),wait=$('#wait');
    const [module,display,catalog,fleet]=await Promise.all([
      getModule((have,of)=>{bar.style.width=(of?12+66*have/of:45)+'%'}),
      Display.make(this.canvas),json('cargo.json'),json('fleet.json')]);
    text(wait,'Inflating the tires…');bar.style.width='84%';
    Object.assign(this,{module,display,catalog,fleet});
    this.hud=new Hud($('#hud'),catalog,fleet);
    this.driver=new Driver(this.canvas,$('#hud'),(a,el)=>this.act(a,el),()=>this.sound.enable());
    this.driver.active=false;
    this.evidence=new Evidence(this.canvas,this.sound,m=>this.flash(m));
    this.desk=new Desk($('#desk'),this);
    this.paper=new Paper(this);
    display.operator=(sim,r,now)=>this.paper.step(sim,r,now,sim.x.input[80]===2||sim.x.input[312]===2?'hands':'pads');
    this.listen();
    this.applyProfile();
    const q=new URLSearchParams(location.search);
    const mode=/^\d{1,2}$/.test(q.get('mode')??'')&&modes[+q.get('mode')]?+q.get('mode'):null;
    if(mode!==null)this.selection.mode=mode;
    if(/^\d{1,2}$/.test(q.get('site')??'')&&sites[+q.get('site')])this.selection.site=+q.get('site');
    if(/^\d{1,2}$/.test(q.get('vehicle')??'')&&fleet[+q.get('vehicle')]&&(mode||this.profile.owned.includes(+q.get('vehicle'))))this.selection.vehicle=+q.get('vehicle');
    if(mode===null&&q.get('site')===null)this.selection.site=nextSite(this.profile);
    await this.load(this.selection);
    bar.style.width='100%';
    $('#load').hidden=true;
    this.desk.open('shifts');
    this.schedule();
    supportedModes().then(({vr})=>{this.vr=vr;this.hud.connected(vr);this.desk.refresh()});
    navigator.xr?.addEventListener?.('devicechange',async()=>{
      this.vr=(await supportedModes()).vr;this.hud.connected(this.vr);this.desk.refresh();
    });
  }

  listen() {
    $('#hud').addEventListener('click',e=>{
      const el=e.target.closest('[data-action]');
      if(el&&!el.disabled){this.sound.enable();this.act(el.dataset.action,el)}
    });
    $('#hud').addEventListener('input',e=>{if(e.target.id==='scrub')this.sim.command('seek',+e.target.value/1000)});
    // Replay transport owns these keys before the vehicle controls see them.
    window.addEventListener('keydown',e=>{
      if(!this.sim?.state.replaying||this.desk.visible||e.target.matches?.('input,textarea'))return;
      const s=this.sim.state,step=e.shiftKey?.1:.02;
      if(e.code==='Space')this.act('play');
      else if(e.code==='ArrowLeft'||e.code==='ArrowRight')this.sim.command('seek',s.cursor/Math.max(1,s.frames-1)+(e.code==='ArrowLeft'?-step:step));
      else if(e.code==='Escape')this.act('live');
      else return;
      e.preventDefault();e.stopImmediatePropagation();
    },true);
    new ResizeObserver(()=>this.resize()).observe(this.box);
    window.addEventListener('online',()=>this.sound.reconnect());
    // An immersive session owns focus while the mirror window is in the background.
    window.addEventListener('blur',()=>{if(!this.display.xr&&!this.entering)this.sound.focus(false)});
    window.addEventListener('focus',()=>{if(!this.display.xr)this.sound.focus(!document.hidden)});
    document.addEventListener('visibilitychange',()=>{
      if(!this.display.xr)this.sound.focus(!document.hidden&&document.hasFocus());
      if(document.hidden){
        if(this.live&&!this.display.xr&&!this.desk.visible)this.pause();
      }
      this.last=0;
    });
    // A closed tab still pays for its accidents.
    window.addEventListener('pagehide',()=>{this.sound.silence();if(this.live&&this.sim.state.time>4)this.close()});
    this.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault();this.busy=true;
      this.sound.stop();
      this.flash('The graphics driver clocked out. Reload the page to keep your career.');
    });
  }

  applyProfile() {
    const p=this.profile;
    this.sound.setMix(p);this.sound.horn=p.horn;
    this.hud?.sound(p);
    if(!this.sim)return;
    const v=this.sim.view;
    Object.assign(v,{auto:p.auto,vignette:p.vignette,markers:p.markers,mirror:p.mirror,gain:p.gain,height:p.height,depth:p.depth,arms:p.arms,stature:p.stature,turning:p.turning,pace:p.pace});
    this.resize();
  }
  save() {
    if(!this.store.write(this.profile)&&!this.warned){
      this.warned=true;this.flash('This browser is blocking storage. Export your record before you close the tab.');
    }
  }
  resize() {
    if(!this.display||!this.sim)return;
    this.display.resize(this.profile.scale);this.last=0;
  }
  flash(message) {
    text($('#flash'),message);
    clearTimeout(this.flashTimer);
    this.flashTimer=setTimeout(()=>text($('#flash'),''),4300);
  }

  nextSite(){return nextSite(this.profile)}
  get live(){return !!this.started&&!this.session?.receipt}
  get twin(){return this.sim?.options.mode===M.team&&this.profile.split&&!this.hud.touch&&!this.display.xr}

  // Build a shift behind the desk. Nothing starts until begin().
  async load(selection,seed) {
    const turn=this.revision=(this.revision??0)+1;
    this.busy=true;this.sound.stop();
    try {
      const options=shiftOptions(this.profile,this.fleet,selection,utcDay(),seed);
      const sim=new Shift(this.module,options);
      const old=this.sim;
      this.sim=sim;this.driver.sim=sim;this.started=false;this.leaving=false;
      if(!options.lesson)this.selection={mode:options.mode,site:options.site,vehicle:selection.vehicle??this.profile.vehicle};
      this.session={key:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),options:sim.options,bills:[],day:options.day};
      old?.free();
      this.applyProfile();
      this.display.split=this.twin;
      sim.view.cam=1;sim.view.yaw=.72;
      await this.display.prepare(sim);
      if(turn!==this.revision)return false;
      if(options.mode===M.build){
        for(const a of this.profile.workshop)sim.command('place',a.value,a);
        while(sim.pending.length)sim.flat(0);
      }
      sim.command('hold',1);sim.flat(0);
      this.resultAt=0;this.last=0;this.busy=false;
      return true;
    } catch(e) {
      if(turn===this.revision)this.fail(e);
      return false;
    }
  }
  fail(e) {
    console.error(e);
    const load=$('#load');
    load.hidden=false;$('#load-bar').style.width='0';
    text($('#wait'),e.message||'The warehouse did not open. Reload to try again.');
  }

  async begin(selection=this.selection,seed) {
    this.sound.enable();
    const same=!this.started&&!selection.lesson&&!this.sim.options.lesson&&seed===undefined&&['mode','site','vehicle'].every(k=>(selection[k]??this.selection[k])===this.selection[k]);
    if(!same||this.stale) {
      this.flash('');this.stale=false;
      const xr=!!this.display.xr,last=this.sim.state;
      const seat={x:last.anchorX,y:last.anchorY,z:last.anchorZ,yaw:last.facing};
      // The scene is rebuilt behind closed eyelids, and the driver keeps the same seat.
      if(xr){this.sim.command('dark',1);await new Promise(ok=>setTimeout(ok,240))}
      if(!await this.load(selection,seed))return;
      if(xr&&last.anchorY)this.sim.command('seat',0,seat);
    }
    const {sim,profile:p}=this,o=sim.options;
    this.started=true;
    const v=sim.view;
    v.cam=0;v.yaw=v.pitch=0;v.zoom=1;
    this.hud.open(sim,p);
    this.display.split=this.twin;
    this.hud.connected(!!this.vr);
    // In the headset every shift starts with the driver turning the key.
    this.resume(!!this.display.xr);
    if(p.captions&&o.mode!==M.quiet){
      const story=[M.career,M.precision,M.night].includes(o.mode);
      const who=sites[o.site].staff;
      this.hud.announce(who,story?sites[o.site].direction:modes[o.mode].description,8.5);
      this.greeted=false;
    }
    if(o.loaner)this.hud.notice('On loan: '+this.fleet[o.vehicle].name,'good');
  }
  resume(parked=false) {
    this.desk.close();this.paper.page=null;
    this.driver.reset();this.driver.active=true;
    this.sim.command('hold',+parked);
    this.last=0;this.canvas.focus({preventScroll:true});
  }
  pause(tab='shifts') {
    if(this.display.xr)return;
    this.driver.reset();this.driver.active=false;
    this.sim.command('hold',1);
    this.sound.silence();
    this.desk.open(tab);
  }
  async retry(){await this.begin(this.selection,this.sim.options.seed)}
  async next() {
    const {mode,site}=this.selection;
    const upcoming=mode===M.career?nextSite(this.profile):mode===M.daily?site:(site+1)%sites.length;
    await this.begin({...this.selection,site:upcoming},Math.floor(Math.random()*4294967295));
  }
  // End early. Damage already on the ledger is still billed.
  finish(){if(this.live){this.sim.command('finish');this.sim.command('hold',0);this.desk.close();this.hud.root.hidden=false}}

  close() {
    const {session,sim}=this;
    if(!sim||session.receipt)return session?.receipt;
    session.leaving=true;
    const receipt=settle(this.profile,session,sim.state,session.bills,session.day);
    if(this.selection.mode===M.career&&receipt.result===1)this.selection.site=nextSite(this.profile);
    this.save();
    return receipt;
  }
  results() {
    this.close();
    const {lesson}=this.sim.options;
    if(lesson&&this.sim.state.result===1&&!this.profile.trained){this.profile.trained=true;this.save()}
    this.driver.reset();this.driver.active=false;
    if(!this.display.xr)this.desk.open(lesson?'graduate':'receipt');
  }
  async leave(){this.close();await this.load({...this.selection});this.desk.open('shifts')}

  act(action,el) {
    const {sim,profile:p}=this,s=sim?.state;
    if(!s||this.busy)return;
    switch(action) {
      case 'desk':case 'pause':
        if(this.desk.visible){if(this.live)this.resume()}
        else if(s.replaying)sim.command('live');
        else if(this.live)this.pause();
        break;
      case 'help':case 'report':
        if(this.session.receipt){this.act('live');break}
        this.pause(action==='help'?'training':'claims');
        break;
      case 'camera':
        if(s.replaying)return this.act('angle');
        sim.view.cam=(sim.view.cam+1)%4;sim.view.yaw=sim.view.pitch=0;
        break;
      case 'center':sim.view.yaw=sim.view.pitch=0;sim.view.zoom=1;sim.command('center');break;
      case 'reset':sim.command(s.phase===5?'reissue':'recover');break;
      case 'clean':sim.command('clean');break;
      case 'lights':sim.command('lights');break;
      case 'swap':if(sim.options.mode===M.team&&!this.twin)sim.command('swap');break;
      case 'replay':sim.command(s.saved?'replay':'recent');break;
      case 'play':sim.command('play');break;
      case 'live':this.evidence.stop();sim.command('live');break;
      case 'angle':sim.command('angle',(s.angle+1)%4);break;
      case 'rate':sim.command('rate',rates[(rates.findIndex(r=>Math.abs(r-s.tapeRate)<.01)+1)%rates.length]);break;
      case 'photo':this.evidence.still();this.flash('Evidence photo saved');break;
      case 'record':
        this.evidence.record(sim,()=>this.hud.btns.record.classList.remove('active'));
        this.hud.btns.record.classList.toggle('active',!!this.evidence.active);
        break;
      case 'map':this.hud.toggleMap();break;
      case 'build':if(sim.options.mode===M.build)this.pause('builder');break;
      case 'sound':case 'switch':
        p.muted=!p.muted;this.applyProfile();this.save();
        if(!p.muted&&this.hud.soundHint)this.hud.notice(this.hud.soundHint+' Adjust sound in Settings.','levels');
        break;
      case 'xr':this.enter();break;
    }
  }

  async enter() {
    if(this.entering||this.display.xr)return;
    this.entering=true;this.sound.enable();
    try {
      // The browser only honours this request while the click is fresh, so
      // open the headset first and load a different contract inside it.
      const wasLive=this.live;
      await this.display.enter(this.sim,{
        visibility:shown=>{this.sound.focus(shown);if(!shown)this.sim.command('hold',1)},
        end:()=>this.exited()
      });
      this.box.classList.add('immersive');
      this.sound.silence();
      this.sound.focus(this.display.xr.visible!==false);
      this.schedule();
      if(wasLive){this.sim.view.cam=0;this.resume(true)}
      else await this.begin(this.profile.trained?this.selection:{lesson:true});
    } catch(e) {this.flash(e.message||'The headset did not answer.')}
    finally {this.entering=false}
  }
  exited() {
    this.sound.silence();
    this.sound.focus(!document.hidden&&document.hasFocus());
    this.box.classList.remove('immersive');
    this.paper.page=null;
    this.resize();this.schedule();
    if(this.busy)return;
    if(this.live)this.pause();
    else this.desk.open(this.session.receipt?this.sim.options.lesson?'graduate':'receipt':'shifts');
  }

  schedule() {
    const token=++this.token,xr=this.display.xr;
    const target=xr?.session??window;
    this.last=0;
    const tick=(now,frame)=>{
      if(token!==this.token)return;
      target.requestAnimationFrame(tick);
      try {this.frame(now,xr?frame:null)}
      catch(e){this.token++;this.busy=true;this.fail(e)}
    };
    target.requestAnimationFrame(tick);
  }

  frame(now,xrFrame) {
    if(this.busy)return;
    const {display:d,sim,desk,profile:p}=this,xr=!!d.xr;
    // The paused room behind a menu does not need 120 redraws a second.
    if(!xr&&desk.visible&&this.last&&now-this.last<30)return;
    const dt=this.last?Math.min(.078,(now-this.last)/1000):0;
    this.last=now;
    if(dt)this.fps+=(1/dt-this.fps)*.06;
    if(desk.visible&&!this.started)sim.view.yaw+=dt*.055;
    this.driver.poll(sim,this.twin,xr);
    const s=d.run(sim,dt,now,xrFrame);
    if(!s)return;
    addBills(this.session.bills,s);
    this.sound.immersive=xr;
    if(!desk.visible||s.replaying)this.sound.step(s,this.catalog,sim.options.mode,now);
    this.evidence.frame(s);
    if(this.started&&!xr&&!desk.visible)
      this.hud.show(sim,p,now,p.stats?this.fps.toFixed(0)+' fps · '+(d.renderer.stats?.gpu??0).toFixed?.(1)+' ms gpu':'',this.sound.radio.caption);
    if(xr&&s.fitted)this.fit(s);
    if(xr&&s.action>10&&!this.busy)this.paper.punch(s.action-11);
    if(s.signal)desk.signal(s.signal);
    if(!this.started)return;
    if(s.delivered&&!this.greeted&&p.captions&&sim.options.mode!==M.quiet){
      this.greeted=true;const who=sites[sim.options.site].staff;
      this.hud.announce(who,staff[who].success);
    }
    if(s.result&&!this.session.receipt) {
      // Let the pieces land and the cameras finish before accounting arrives.
      if(!this.resultAt){this.resultAt=now;this.driver.active=false}
      else if(!s.replaying&&s.due<=0&&now-this.resultAt>1250)this.results();
    } else if(this.session.receipt&&!desk.visible&&!xr) {
      if(s.replaying)this.reviewing=true;
      else if(this.reviewing||now-(this.askedAt??0)>700){this.reviewing=false;desk.open(sim.options.lesson?'graduate':'receipt')}
    }
  }
  // The driver moved the seat by hand. Keep it, here and for next time.
  fit(s) {
    const p=this.profile,v=this.sim.view;
    p.height=v.height=s.seatUp;p.depth=v.depth=s.seatBack;p.arms=v.arms=s.arms;
    clearTimeout(this.fitTimer);this.fitTimer=setTimeout(()=>this.save(),700);
  }
  // Watch the last incident after the shift, then come back to the paperwork.
  watch(recent=false) {
    this.desk.close();this.askedAt=performance.now();this.reviewing=false;
    this.hud.root.hidden=false;
    this.sim.command(recent?'recent':'replay');
  }
  receiptLine() {
    const r=this.session.receipt;
    return r?'Net pay '+usd(r.net)+'  +'+r.experience+' XP':'';
  }
}

const game=new Game();
globalThis.shiftDesk=game;
game.boot().catch(e=>game.fail(e));
