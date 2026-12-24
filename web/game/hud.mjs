import {icon,escape,$,$$,label,act,text,timecode,pad} from '../ui.mjs';
import {modes,staff,sites,disruptions} from '../../content/dispatch.mjs';
import {count,usd} from './progress.mjs';
import {advice,angles,cameraNames,jobName,orderLine} from './guidance.mjs';
import {drawMap} from './map.mjs';
import {buffer} from './display.mjs';

function touch(key,name,symbol=''){
  return `<button class="touch-key" data-key="${key}" aria-label="${name}">${symbol?icon(symbol):name}</button>`;
}
function replayPanel(){
  return `<div id="review" hidden>
    <div class="tape-title"><b><i class="pip"></i> Incident replay</b><span id="tape-cost"></span><span class="tape-tag">CCTV / 30</span></div>
    <div class="tape-controls">
      <div class="tape-top flex">
        <span class="eyebrow" id="tape-current"></span>
        <input type="range" min="0" max="1000" step="1" value="0" id="scrub" aria-label="Replay position">
        <span class="eyebrow" id="tape-end"></span>
      </div>
      <div class="tape-bottom flex between">
        <div class="flex">
          ${label('play','Pause replay','pause','Space')}
          <button class="btn secondary" data-action="angle" title="Next camera">${icon('film',17)} <span id="tape-angle"></span></button>
          <button class="btn secondary" data-action="rate" title="Change speed" id="tape-rate"></button>
        </div>
        <div class="flex">
          ${label('photo','Save a screenshot','camera','F8')}
          ${label('record','Record and save a video clip','film')}
          ${label('report','Incident report','checklist')}
          ${act('live','Return','x','primary')}
        </div>
      </div>
    </div>
  </div>`;
}

export class Hud {
  constructor(root,catalog,fleet){
    this.root=root;this.catalog=catalog;this.fleet=fleet;this.vr=false;this.lastMap=-1;
    this.lastUI=-1;
    this.mapOpen=true;
    root.innerHTML=`
      <div class="main-hud">
        <button class="load-ticket instrument" data-action="desk" aria-label="Open shift desk">
          <div id="task-heading" class="eyebrow"></div><strong id="task-name"></strong><span id="task-info"></span>
          <div class="task-progress"><i></i></div>
        </button>
        <div class="clockplate" id="clockplate" hidden>${icon('clock',17)}<span id="clock"></span></div>
        <button data-action="report" id="damage" class="instrument">
          <span class="eyebrow"><i class="pip"></i> Property damage</span>
          <b id="loss">$0</b>
          <span class="scores"><i>Precision <strong id="score">0</strong></i><i>Chaos <strong id="chaos">0</strong></i></span>
        </button>
        <div id="chain" hidden></div>
        <nav class="tools instrument" aria-label="Shift controls">
          ${label('pause','Shift menu','pause','Esc')}
          ${label('camera','Change view','camera','V')}
          ${label('reset','Recover vehicle or replace lost shipment','rotate','Backspace')}
          ${label('replay','Replay recent footage','replay','Y')}
          ${label('sound','Mute effects','sound','U')}
          ${label('help','Controls','help','J')}
          <button data-action="xr" class="xr" aria-label="Enter VR">${icon('xr',22)}<b>Enter VR</b></button>
        </nav>
        <section id="directive" class="instrument">
          <button class="move-key" data-action="reset" disabled></button>
          <div class="move-copy"><strong id="instruction"></strong><span id="subtext"></span></div>
          <span id="aim-indicator" hidden>${icon('up',24)}</span>
        </section>
        <div class="instrument" id="radar">
          <button id="map-toggle" class="eyebrow" data-action="map">${icon('map',15)}<span>Bay map</span>${icon('minus',15)}</button>
          <canvas id="map" width="240" height="330" aria-label="Overhead floor map"></canvas>
        </div>
        <section class="instrument" id="gauges">
          <div class="eyebrow"><span id="vehicle-name"></span><span id="gear"></span></div>
          <div class="readout">
            <div><b id="speed"></b><small>km/h</small></div>
            <div><b id="height"></b><small>m lift</small></div>
            <div><b id="weight"></b><small>kg</small></div>
          </div>
          <div id="level"><i></i><mark></mark></div>
          <div class="meters"><span id="tilt-value"></span><span id="mode-label"></span></div>
        </section>
        <div class="actionstrip" id="actions"></div>
        <div class="shortcuts instrument" id="shortcuts"><kbd>WASD</kbd> Drive <kbd>Q E</kbd> Lift <kbd>R F</kbd> Tilt <kbd>Space</kbd> Brake <kbd>H</kbd> Horn</div>
        <div class="radio instrument" id="radio" hidden>
          <img alt="" width="58" height="58" id="speaker"><div><strong id="who"></strong><p id="message"></p></div>
        </div>
        <div id="dispatch-event" class="instrument" hidden></div>
        <div id="split" hidden><span>P1 / WASD · Q E</span><span>P2 / ARROWS · K I</span></div>
        <div id="touch">
          <div class="pad drive"><div class="stick" data-stick="drive" aria-label="Drive and steer"><span>DRIVE</span><i></i></div>
            <div>${touch('Space','Brake')+touch('ShiftLeft','Fine')}</div>
          </div>
          <div class="pad lift"><div>${touch('KeyH','Horn','horn')+touch('KeyX','Special','burst')}</div>
            <div class="stick" data-stick="lift" aria-label="Lift and tilt"><span>LIFT / TILT</span><i></i></div>
          </div>
        </div>
      </div>
      ${replayPanel()}
      <div id="perf" hidden></div>
      <div id="notices" aria-live="polite"></div>`;
    this.el=Object.fromEntries($$('[id]',root).map(node=>[node.id,node]));
    this.move=$('.move-key',root);this.level=$('#level i');this.goal=$('#level mark');this.progress=$('.task-progress i',root);
    this.normal=$('.main-hud',root);
    this.btns=Object.fromEntries($$('[data-action]',root).map(el=>[el.dataset.action,el]));
    this.lastAnnouncement=-8;
    this.visor=buffer(640,400,true);this.panel=buffer(896,648,true);
  }
  connected(vr){
    this.vr=vr;
    this.btns.xr.hidden=!vr;
  }
  open(sim,p){
    const {options:o}=sim;
    this.options=o;
    this.radioUntil=0;this.lastAnnouncement=-8;this.event=0;this.lastGross=0;
    this.lastUI=this.lastMap=this.lastVisor=-1;
    this.el.notices.replaceChildren();
    this.el.radio.hidden=this.el['dispatch-event'].hidden=true;
    this.el.actions.innerHTML=[
      o.mode===9?act('build','Builder','box','primary'):'',
      o.mode===11&&!p.split?act('swap','Switch truck','swap'):'',
      act('clean','Sweep','clean'),
      act('lights','Lights','light'),
      this.fleet[o.vehicle].reach>0?touch('KeyT','Extend')+touch('KeyG','Retract'):''
    ].join('');
    this.el['task-heading'].innerHTML=icon(modes[o.mode].icon,14)+' '+escape(modes[o.mode].name)+' / '+pad(o.site+1);
    this.touch=p.touch||matchMedia('(pointer:coarse)').matches;
    this.root.classList.toggle('touch',this.touch);
    this.root.classList.toggle('southpaw',p.left);
    this.el.split.hidden=!(o.mode===11&&p.split);
    this.root.classList.toggle('duo',!this.el.split.hidden);
    this.el.damage.hidden=o.mode===10;
    this.el.perf.hidden=!p.stats;
    this.el.shortcuts.hidden=!p.hints||this.touch||o.mode===10||o.mode===11;
    this.el.directive.hidden=!p.hints||o.mode===10;
    this.el.radar.hidden=this.touch;
    this.el.gauges.hidden=this.touch;
    this.sound(p);
    this.root.hidden=false;
  }
  sound(p) {
    const b=this.btns.sound;
    const mute=p.muted||!p.volume;
    b.innerHTML=icon(mute?'mute':'sound');b.classList.toggle('active',mute);
    b.title=mute?'Enable effects (U)':'Mute effects (U)';b.setAttribute('aria-label',b.title);
  }
  toggleMap(){
    this.mapOpen=!this.mapOpen;
    this.el.radar.hidden=false;
    this.el.map.hidden=!this.mapOpen;
    $('#map-toggle .icon:last-child').outerHTML=icon(this.mapOpen?'minus':'plus',15);
  }
  announce(index,line,forSeconds=5.1){
    const e=this.el;
    const person=staff[index];
    e.speaker.src='staff/'+index+'.svg';text(e.who,person.name+' / '+person.role);text(e.message,line);
    e.radio.hidden=false;
    this.radioUntil=performance.now()+1000*forSeconds;
  }
  notice(message,type=''){
    const el=document.createElement('div');
    el.textContent=message;el.className='toast '+type;
    this.el.notices.prepend(el);
    while(this.el.notices.childElementCount>3)this.el.notices.lastChild.remove();
    setTimeout(()=>el.remove(),2600);
  }
  activity(s,p){
    const o=this.options;
    for(const n of s.notes){
      if(n.kind===5)this.notice('Cleared '+n.code+' pieces','good');
      if(n.kind===7&&n.code===2)this.notice('Hand-off accepted · Operator 2, you’re up','good');
      if(n.kind===7&&n.code===1)this.notice('Signed for · +'+count(n.amount)+' precision','good');
      if(n.kind===7&&n.code===3)this.notice('Gate cleared · +250 precision','good');
      if(n.kind===10)this.notice('Recovery team has left the building');
    }
    if(s.gross>this.lastGross) {
      this.notice('+'+usd(s.gross-this.lastGross)+' damage','bad');
      this.el.damage.classList.remove('bump');void this.el.damage.offsetWidth;this.el.damage.classList.add('bump');
      if(p.captions&&o.mode!==10&&s.time-this.lastAnnouncement>5.3){
        const speaker=s.gross>1e6?6:sites[o.site].staff;
        this.announce(speaker,staff[speaker].damage);
        this.lastAnnouncement=s.time;
      }
    }
    this.lastGross=s.gross;
    if(this.event!==s.interruption){
      this.event=s.interruption;
      const n=this.el['dispatch-event'];
      n.hidden=!this.event;
      if(this.event) {
        const line=disruptions[this.event-1];
        n.innerHTML=`<b>${icon('warning',17)} ${escape(line[0])}</b><span>${escape(line[1])}</span>`;
      }
    }
  }
  show(sim,p,now,performanceInfo){
    const s=sim.state,o=sim.options,e=this.el;
    if(s.notes.length||this.event!==s.interruption||s.gross!==this.lastGross)this.activity(s,p);
    if(this.lastUI>=0&&now-this.lastUI<36&&!s.signal&&this.replay===s.replaying)return;
    this.lastUI=now;this.replay=s.replaying;
    this.normal.hidden=!!s.replaying;
    e.review.hidden=!s.replaying;
    e.radio.hidden=now>this.radioUntil||!p.captions||o.mode===10;
    if(p.stats)text(e.perf,performanceInfo+' · '+s.draws+' draws · '+count(s.triangles)+' tris · '+s.awake+' awake · '+s.dropped+' dropped');
    if(s.replaying){
      text(e['tape-cost'],usd(s.replayCost));
      text(e['tape-angle'],angles[s.angle]);
      text(e['tape-rate'],s.tapeRate.toFixed(2)+'×');
      text(e['tape-current'],(s.cursor/30).toFixed(2)+'s');
      text(e['tape-end'],((s.frames-1)/30).toFixed(2)+'s');
      if(!e.scrub.matches(':active'))e.scrub.value=String(s.cursor*1000/Math.max(1,s.frames-1));
      if(this.still!==s.still){
        this.btns.play.innerHTML=icon(s.still?'play':'pause');this.still=s.still;
        this.btns.play.setAttribute('aria-label',s.still?'Play replay':'Pause replay');
      }
      return;
    }
    text(e['task-name'],jobName(o,s,this.catalog));
    text(e['task-info'],orderLine(o,s,this.catalog));
    this.progress.style.width=(s.total?100*(s.delivered+(s.phase>=2&&s.phase<=4?.5:0))/s.total:100)+'%';
    text(e.loss,usd(s.gross));
    text(e.chaos,count(s.chaos));text(e.score,count(s.precision));
    e.chain.hidden=s.combo<2;
    if(s.combo>=2)text(e.chain,'×'+s.combo+'  CHAIN REACTION');
    e.clockplate.hidden=!s.deadline;
    if(s.deadline){text(e.clock,timecode(Math.ceil(s.deadline-s.time)));e.clockplate.classList.toggle('urgent',s.deadline-s.time<15)}
    const g=advice(s,o,this.touch?'touch':!e.split.hidden?'second':'keyboard');
    text(this.move,g.key);this.move.disabled=s.phase!==5;this.move.hidden=!g.key;
    text(e.instruction,g.main);text(e.subtext,g.detail);
    const indicator=e['aim-indicator'];
    indicator.hidden=!(s.dist>.4&&(s.total||o.mode===7)&&s.phase!==5);
    if(!indicator.hidden){
      const delta=o.mode===7?Math.atan2((s.ax-s.x),-(s.az-s.z))+s.yaw:Math.atan2(s.cross,s.gap);
      indicator.style.transform='rotate('+delta+'rad)';
    }
    e.directive.classList.toggle('carrying',s.phase>=2&&s.phase<5);
    e.directive.classList.toggle('reissue',s.phase===5);
    if(!e.radar.hidden&&this.mapOpen&&now-this.lastMap>=100){drawMap(e.map,sim);this.lastMap=now}
    text(e['vehicle-name'],this.fleet[s.vehicle].name);
    text(e.gear,s.speed<-.16?'REV':s.speed>.16?'FWD':'N');
    text(e.speed,(Math.abs(s.speed)*3.6).toFixed(1));text(e.height,s.lift.toFixed(2));text(e.weight,count(s.load));
    this.level.style.width=(s.lift/s.maxLift*100)+'%';
    this.goal.style.left=Math.min(99,s.targetHeight/s.maxLift*100)+'%';
    text(e['tilt-value'],(s.tilt*180/Math.PI).toFixed(1)+'° tilt');
    text(e['mode-label'],s.cleaning?'SWEEP ON':s.magnet?'MAGNET':s.firing?'BOOST':cameraNames[s.cam]);
    $('[data-action="clean"]',e.actions)?.classList.toggle('active',!!s.cleaning);
    $('[data-action="lights"]',e.actions)?.classList.toggle('active',!!s.lights);
  }
  // Canvas textures are updated on state changes or at 12 Hz. They are
  // mounted in metres inside the cabin and use the game's normal depth test.
  headset(sim,r,now) {
    const {state:s,options:o}=sim,page=this.vrPage,menu=!!(s.paused||s.result||s.replaying);
    if(now-this.lastVisor<83&&menu===this.menu)return;
    this.menu=menu;this.lastVisor=now;
    const b=menu?this.panel:this.visor,w=b.canvas.width,h=b.canvas.height;
    b.fillStyle='#161b21';b.fillRect(0,0,w,h);
    const put=(str,x,y,size,color='#f8f6eb',span=w-52,weight=750)=>{
      b.font=weight+' '+size+'px Archivo, sans-serif';b.fillStyle=color;
      b.fillText(str,x,y,span);
    };
    const cyan='#43dfeb',gold='#ffc329';
    b.fillStyle=menu?gold:cyan;b.fillRect(0,0,w,9);
    b.textAlign='left';
    if(menu) {
      const report=!!s.result&&!s.replaying;
      put(page?page.title:report?(s.result===1?'SHIPMENT ACCEPTED':'SHIFT REPORT'):s.replaying?'INCIDENT REPLAY':'SHIFT PAUSED',28,75,50,gold);
      put(page?'Pick one. You are qualified for none of them.':usd(s.gross)+' damage     /     '+count(s.precision)+' precision     /     '+(this.pay?.()||count(s.chaos)+' chaos'),28,128,33);
      const buttons=page?page.buttons:report?['Retry shift','Next contract','Last replay','Shift desk','Recenter','Exit VR']:
        s.replaying?['Play / pause','Camera','Rewind','Back to cab','Return to shift','Close replay']:
        ['Resume','Recenter','Recover truck','Replace cargo','End shift','Leave VR'];
      b.textAlign='center';
      buttons.forEach((name,i)=>{
        const x=i%2*w*.5,y=(1+Math.floor(i/2))*h*.25;
        b.fillStyle=i===0?gold:'#2a343f';b.fillRect(x+10,y+9,w*.5-20,h*.25-18);
        put(name,x+w*.25,y+96,38,i===0?'#12171b':'#ffffff',w*.5-36,820);
      });
      r.setTexture(5,b.canvas);
    } else {
      const msg=advice(s,o,'vr');
      put(jobName(o,s,this.catalog),24,62,40,gold);
      put(msg.main,24,127,43);
      put(msg.key+'   /   '+msg.detail,24,171,30,cyan);
      put('LIFT  '+s.lift.toFixed(2)+' m     LOAD  '+count(s.load)+' kg',24,231,36);
      put(o.mode===10?'Quiet shift':usd(s.gross)+' damage   '+(s.deadline?timecode(Math.ceil(s.deadline-s.time)):'×'+s.best+' best'),24,287,37,s.gross?'#ff7882':gold);
      put(s.interruption?disruptions[s.interruption-1][0]:'B   Menu      X   Brake      Y   Sweep',24,340,30);
      put(s.interruption?disruptions[s.interruption-1][1]:'Stick click to recenter   /   Grip wheel to steer',24,380,25,'#a4b4c3');
      r.setTexture(4,b.canvas);
    }
  }
}
