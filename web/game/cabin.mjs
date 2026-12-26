// Printed matter for the cab: job tickets, the notice board, the dispatch
// terminal and the engraved plates. There is no headset menu. Every choice is
// a ticket that a hand carries to the time clock.
import {modes,sites,disruptions} from '../../content/dispatch.mjs';
import {shape,timecode} from '../ui.mjs';
import {modes as M} from './simulation.mjs';
import {coach,explain} from './coach.mjs';
import {advice,angles,jobName,loadRisk,warnDriver} from './guidance.mjs';
import {count,usd} from './progress.mjs';
import {buffer} from './display.mjs';

const ink='#1c232a',paper='#f4e7c4',gold='#ffc329',cyan='#43dfeb',red='#d8492e',green='#4fd18b',pale='#f8f6eb';
const shift={[M.career]:'#e0a020',[M.destruction]:'#d8492e',[M.million]:'#8a5bd1',[M.night]:'#3b62b5',[M.quiet]:'#3c9a78'};
const face='Archivo, sans-serif';
// Work on offer when the driver asks for something else, five to a deck.
const work=[[M.destruction,M.precision,M.million,M.sports,M.rush],[M.tower,M.stack,M.night,M.daily,M.quiet]];

export class Paper {
  constructor(app) {
    this.app=app;this.page=null;this.serial=0;
    this.tickets=buffer(1024,1024,true);this.board=buffer(1024,400,true);
    this.terminal=buffer(640,400,true);this.plates=buffer(1024,384,true);
  }
  reset(){this.sim=null}

  // --- Which tickets are on the rack --------------------------------------
  deck() {
    const {app}=this,{sim}=app,s=sim.state,o=sim.options,r=app.session.receipt;
    const other={title:'Other work',line:'Bad ideas, sorted',icon:'briefcase',color:'#4f7f9e',go:()=>this.turn(0)};
    const school={title:'Orientation',line:'From the top',icon:'certificate',color:green,go:()=>app.begin({lesson:true})};
    const home={title:'Go home',line:'Leave the headset',icon:'warehouse',color:'#8b8577',go:()=>app.display.xr?.session.end()};
    const career=()=>app.begin({mode:M.career,site:app.nextSite()});
    const tailor={title:'Fit the cab',line:'Seat and reach',icon:'gear',color:'#4f7f9e',go:()=>{this.key=null;sim.command('fit')}};
    if(s.fitting&&!o.lesson)return {title:'Make it fit',line:'Hold both hands out as if on a wheel, where it feels right. Then squeeze.',tone:cyan,cards:[]};
    if(s.replaying)return {title:'Incident footage',line:angles[s.angle%3]+'. '+usd(s.replayCost)+' so far.',tone:red,cards:[
      {title:s.still?'Play':'Freeze',line:'The tape',icon:s.still?'play':'pause',color:gold,go:()=>sim.command('play')},
      {title:'Other seat',line:'Fresh angle',icon:'film',color:'#4f7f9e',go:()=>sim.command('angle',(s.angle+1)%3)},
      {title:'Rewind',line:'Relive it',icon:'replay',color:red,go:()=>sim.command('seek',0)},
      {title:'Seen enough',line:'Back to the cab',icon:'back',color:'#8b8577',go:()=>sim.command('live')}]};
    if(this.page!==null&&(s.paused||r)) {
      const next=(this.page+1)%work.length;
      return {title:'Pick a ticket',line:'You are qualified for none of these.',tone:gold,cards:[
        ...work[this.page].map(i=>({title:modes[i].name,line:'Shift type '+(i+1),icon:modes[i].icon,color:shift[i]??'#b5722c',go:()=>app.begin({mode:i,site:app.selection.site},Math.floor(Math.random()*4294967295))})),
        next?{title:'More',line:'It gets worse',icon:'arrow',color:'#8b8577',go:()=>this.turn(next)}:{title:'Back',line:'To the first rack',icon:'back',color:'#8b8577',go:()=>this.turn(null)}]};
    }
    if(o.lesson&&r)return {title:'Certified. Barely.',line:'Take a ticket and drop it in the red clock.',tone:green,cards:[
      {title:'First real job',line:sites[app.nextSite()].name,icon:'forklift',color:gold,go:career},other,{...school,title:'Once more'},home]};
    if(r) {
      const more=r.result===1&&r.mode===M.career&&app.profile.passed.length<sites.length;
      return {title:r.summary,line:usd(r.gross)+' damage.  '+(app.receiptLine()||'')+'.',tone:r.result===1?green:red,cards:[
        more?{title:'Next contract',line:sites[app.nextSite()].name,icon:'arrow',color:gold,go:()=>app.next()}:{title:'Career',line:sites[app.nextSite()].name,icon:'briefcase',color:gold,go:career},
        {title:'Run it back',line:'Same mistakes',icon:'rotate',color:'#b5722c',go:()=>app.retry()},
        s.saved?{title:'Watch replay',line:'Exhibit A',icon:'film',color:red,go:()=>sim.command('replay')}:school,other,home]};
    }
    if(!s.paused||s.result)return {title:'',line:'',cards:[]};
    if(o.lesson) {
      // Newcomers get one thing to look at. A driver who has done this may skip.
      if(s.lesson<=3)return {coach:true,cards:app.profile.trained&&s.lesson===3?[{title:'Skip this',line:'I know forklifts',icon:'skip',color:gold,go:career}]:[]};
      return {title:'Engine off',line:'Turn the key right to carry on.',tone:gold,cards:[{title:'Skip this',line:'I know forklifts',icon:'skip',color:gold,go:career},school,home]};
    }
    const swap={title:'Switch truck',line:'Operator '+(2-s.driver),icon:'swap',color:cyan,go:()=>sim.command('swap')};
    if(s.time<.6)return {title:[M.career,M.precision,M.night].includes(o.mode)?sites[o.site].job:modes[o.mode].name,
      line:'Turn the key to start. Or punch another ticket.',tone:gold,cards:[other,tailor,school,home,...(o.mode===M.team?[swap]:[])]};
    return {title:'On a break',line:'Turn the key to carry on. Or punch a ticket.',tone:gold,cards:[
      {title:'Unstick truck',line:'No questions asked',icon:'rotate',color:gold,go:()=>{sim.command('recover');sim.command('hold',0)}},
      ...(s.total&&s.phase!==6?[{title:'New cargo',line:'$150, off your pay',icon:'box',color:'#b5722c',go:()=>{sim.command('reissue');sim.command('hold',0)}}]:[]),
      {title:'Clock out',line:'Settle the damage',icon:'stop',color:red,go:()=>app.finish()},other,o.mode===M.team?swap:school,home]};
  }
  turn(page){this.page=page}
  /** A ticket went through the clock. */
  punch(index) {
    const card=this.dealt?.[index];
    this.key=null;
    if(!card)return;
    if(!['Other work','More','Back'].includes(card.title))this.page=null;
    card.go();
  }

  // --- Drawing -------------------------------------------------------------
  /** Runs once per headset frame and only repaints what has changed. */
  step(sim,r,now,style) {
    if(this.sim!==sim) {
      this.sim=sim;this.key=this.notice=this.screen=null;this.at=0;
      this.engrave(r);
    }
    const s=sim.state,d=this.deck(),left=!!sim.options.left;
    const key=d.cards.map(c=>c.title+c.line).join('|');
    if(key!==this.key) {
      this.key=key;this.dealt=d.cards;
      if(d.cards.length)this.print(r,d.cards);
      sim.command('deal',d.cards.length,{id:++this.serial});
    }
    const lesson=sim.options.lesson&&!s.result?coach(s,style,left):null;
    this.pin(r,d.title?{...d}:lesson??d);
    if(now-this.at>82){this.at=now;this.dispatch(r,sim,now,lesson)}
  }

  print(r,cards) {
    const b=this.tickets;
    b.fillStyle=paper;b.fillRect(0,0,1024,1024);
    cards.forEach((c,i)=>{
      const x=i%3*320,y=Math.floor(i/3)*428.6,w=320,h=428.6;
      b.save();b.translate(x,y);b.beginPath();b.rect(0,0,w,h);b.clip();
      b.fillStyle=paper;b.fillRect(0,0,w,h);
      b.fillStyle=c.color;b.fillRect(0,0,w,116);
      // Punch holes along the stub, and the ruled lines nobody fills in.
      b.fillStyle='#3a3226';
      for(let n=0;n<7;n++){b.beginPath();b.arc(34+n*42,131,5,0,7);b.fill()}
      b.save();b.translate(w/2-45,13);b.scale(3.75,3.75);
      b.strokeStyle=b.fillStyle='#fffaf0';b.lineWidth=2.1;b.lineCap=b.lineJoin='round';
      const path=new Path2D(shape(c.icon));
      if(['play','stop','pause'].includes(c.icon))b.fill(path);b.stroke(path);b.restore();
      const after=lines(b,c.title,w-30,66,52,2);
      after.forEach((line,n)=>put(b,line,w/2,200+n*60,after.size,ink,w-28,850,'center'));
      const small=lines(b,c.line,w-34,37,31,2,700);
      small.forEach((line,n)=>put(b,line,w/2,200+after.length*60+n*38-12,small.size,'#5d4c2f',w-30,700,'center'));
      
      b.restore();
      b.strokeStyle='#cbb98c';b.lineWidth=3;b.strokeRect(x+1.5,y+1.5,w-3,h-3);
    });
    b.fillStyle='#f3efe2';b.fillRect(0,896,384,128);
    put(b,'PUNCH IN HERE',192,952,42,red,350,900,'center');
    put(b,'Drop ticket in the slot',192,998,29,ink,350,700,'center');
    r.setTexture(5,b.canvas);
  }

  pin(r,d) {
    const note=JSON.stringify([d.title,d.detail??d.line,d.step,d.done,Math.round((d.meter??0)*40)]);
    if(note===this.notice)return;
    this.notice=note;
    const b=this.board,w=1024,h=400,tone=d.step?(d.done?green:gold):d.tone??gold;
    b.fillStyle='#151b21';b.fillRect(0,0,w,h);
    b.fillStyle=tone;b.fillRect(0,0,w,12);
    if(d.step) {
      put(b,'STEP '+d.step+' OF '+d.of,40,70,34,'#9fb0be',500,750);
      b.fillStyle='#2b3640';b.fillRect(310,46,674,22);
      b.fillStyle=tone;b.fillRect(310,46,674*Math.min(1,d.meter),22);
    }
    const top=d.step?172:120;
    const title=lines(b,d.title??'',w-80,86,62,d.step?1:2,850);
    title.forEach((line,i)=>put(b,line,40,top+i*84,title.size,tone,w-80,850));
    const text=lines(b,d.detail??d.line??'',w-80,52,42,2,650);
    text.forEach((line,i)=>put(b,line,40,top+(title.length-1)*84+84+i*60,text.size,pale,w-80,650));
    r.setTexture(6,b.canvas);
  }

  dispatch(r,sim,now,lesson) {
    // A name plate for two seconds, then back to the job.
    const s=sim.state,o=sim.options;
    if(s.near!==this.near){this.near=s.near;this.nearAt=now}
    const warning=!lesson&&warnDriver(s);
    const urgent=warning&&loadRisk(s)===3;
    const hint=!warning&&now-this.nearAt<2300?explain(s.near,s):null;
    const msg=s.result&&!hint?{main:'Shift over',detail:'Take a job ticket and drop it in the red clock.'}:s.paused&&!hint?{main:'Engine off',detail:'Grab the red key and twist right.'}:advice(s,o,'vr');
    if(s.foot&&!hint&&!s.result)Object.assign(msg,s.heavy?{main:'Too heavy',detail:'That is what the forklift is for.'}:s.carried?{main:'Carrying '+count(s.carried)+' kg',detail:'Swing and let go to throw it.'}:{main:'On foot',detail:'Look around. The truck will wait.'});
    const alert=s.interruption&&!warning&&!hint&&!s.result?disruptions[s.interruption-1]:null;
    const caption=this.app.profile.captions&&!warning&&!alert&&this.app.sound.radio.caption;
    const top=caption|| (warning?(urgent?'LOAD AT RISK':'CHECK TILT'):hint?'THIS IS THE':lesson?'ORIENTATION':alert?'DISPATCH':jobName(o,s,this.app.catalog));
    const [main,detail]=hint??(lesson?[lesson.title,lesson.detail]:alert??[msg.main,msg.detail]);
    const load=s.foot?s.carried:s.load;
    const foot=[s.foot?'Off truck':'Forks '+s.lift.toFixed(1)+' m',load>(s.foot?0:60)?count(load)+' kg':'No load',o.mode===M.quiet?'':usd(s.gross)+(o.mode===M.destruction?'':' damage')];
    const clock=s.deadline?timecode(Math.ceil(s.deadline-s.time)):'';
    const key=[top,main,detail,...foot,clock].join('|');
    if(key===this.screen)return;
    this.screen=key;
    const b=this.terminal,w=640,h=400,tone=urgent?'#ff7882':hint?cyan:alert?red:gold;
    b.fillStyle='#10181e';b.fillRect(0,0,w,h);
    b.fillStyle=tone;b.fillRect(0,0,w,8);
    put(b,top,26,54,31,caption?cyan:'#9fb0be',clock?420:w-52,750);
    if(clock)put(b,clock,w-26,56,40,s.deadline-s.time<15?'#ff7882':pale,180,850,'right');
    const title=lines(b,main,w-52,56,44,2,850);
    title.forEach((line,i)=>put(b,line,26,122+i*56,title.size,tone,w-52,850));
    const body=lines(b,detail,w-52,36,31,3,650);
    body.forEach((line,i)=>put(b,line,26,122+title.length*56-4+i*42,body.size,pale,w-52,650));
    b.fillStyle='#233039';b.fillRect(0,h-62,w,62);
    put(b,foot[0],26,h-20,30,pale,180,750);
    put(b,foot[1],w/2-16,h-20,30,pale,170,750,'center');
    put(b,foot[2],w-26,h-20,30,s.gross?'#ff7882':green,240,750,'right');
    r.setTexture(4,b.canvas);
  }

  engrave(r) {
    const b=this.plates;
    b.fillStyle='#11171c';b.fillRect(0,0,1024,384);
    const names=[['DRIVE','push go / pull back','#37d67a'],['LIFT','pull up / push down','#ffb31b'],['TILT','pull back / push over','#ff5364'],['IGNITION','off            on','#ffffff'],
      ['','',''],['','',''],['REACH','push out / pull in','#b58cff'],['','','']];
    names.forEach(([name,line,color],i)=>{
      if(!name)return;
      const x=i%4*256,y=Math.floor(i/4)*96;
      put(b,name,x+128,y+50,46,color,240,900,'center');put(b,line,x+128,y+82,25,'#d6dfe4',240,700,'center');
    });
    ['SWEEP','SPECIAL','SEAT'].forEach((name,i)=>{
      b.fillStyle=['#35c8dc','#ff8b1b','#d8dde0'][i];b.fillRect(i*256,192,256,96);
      put(b,name,i*256+128,258,54,'#11171c',236,900,'center');
    });
    [['LIFT TO EXIT','#ffbd15'],['SEAT','#ffffff'],['NEW CARGO','#ffbd15']].forEach(([name,color],i)=>{put(b,name,i*256+128,350,i===1?54:40,color,240,900,'center')});
    r.setTexture(7,b.canvas);
  }
}

function put(b,text,x,y,size,color,span,weight=750,align='left') {
  b.font=weight+' '+size+'px '+face;b.fillStyle=color;b.textAlign=align;b.fillText(text,x,y,span);
}
/** Break text into at most `most` lines, shrinking from `size` to `least` first. */
export function lines(b,text,span,size,least,most,weight=850) {
  const words=String(text).split(' ');
  for(let at=size;;at-=2) {
    b.font=weight+' '+at+'px '+face;
    const out=[];
    for(const word of words) {
      const last=out.at(-1);
      if(last!==undefined&&b.measureText(last+' '+word).width<=span)out[out.length-1]=last+' '+word;
      else out.push(word);
    }
    if(out.length<=most||at<=least){out.length=Math.min(out.length,most);return Object.assign(out,{size:at})}
  }
}
